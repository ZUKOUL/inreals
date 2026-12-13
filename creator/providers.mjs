import { check, Problem } from './db.mjs';
import { schemaFor } from './contracts.mjs';

function registry(env, name, prefix, capabilities) {
  const key = env[prefix + '_API_KEY']?.trim();
  const model = env[prefix + '_MODEL'];
  const input = Number(env[prefix + '_INPUT_EUR_MTOK']);
  const output = Number(env[prefix + '_OUTPUT_EUR_MTOK']);
  const ready = Boolean(
    key &&
    model &&
    /^[\w.-]{2,100}$/.test(model) &&
    [input, output].every((p) => Number.isFinite(p) && p > 0 && p < 10000)
  );
  return { name, key, model, input, output, capabilities, ready };
}

export function configuration(env = process.env) {
  const gemini = registry(env, 'gemini', 'GEMINI', ['analyzeMedia', 'generateStructured']);
  const providers = new Map([
    ['gemini', gemini],
    ['openai', registry(env, 'openai', 'OPENAI', ['generateStructured'])],
    ['anthropic', registry(env, 'anthropic', 'ANTHROPIC', ['generateStructured'])],
  ]);
  const writer = providers.get(env.STUDIO_WRITER || 'gemini');
  const daily = Math.floor(Number(env.STUDIO_DAILY_EUR || 0) * 1e6);
  const monthly = Math.floor(Number(env.STUDIO_MONTHLY_EUR || 0) * 1e6);
  const live =
    env.STUDIO_LIVE === 'true' &&
    Boolean(gemini.ready && writer?.ready && [daily, monthly].every((v) => Number.isSafeInteger(v) && v > 0));
  return { live, daily, monthly, gemini, writer };
}

export const maxTokens = 5000;
export function estimate(provider, video = false) {
  // Reserve for a full response and a conservative input allowance, in micro-euros.
  return Math.ceil(provider.input * (video ? 180000 : 65000) + provider.output * maxTokens);
}
export function cost(provider, usage) {
  return Math.ceil(provider.input * usage.input + provider.output * usage.output);
}

async function post(fetcher, url, headers, payload, signal) {
  const response = await fetcher(url, {
    method: 'POST',
    headers: { 'content-type': 'application/json', ...headers },
    body: JSON.stringify(payload),
    signal,
    redirect: 'error',
  });
  if (!response.ok)
    throw new Problem(
      502,
      'Fournisseur indisponible (HTTP ' + response.status + ').',
      'HTTP_' + response.status
    );
  return response.json();
}
const adapters = {
  async gemini({ p, system, input, media, schema, send }) {
    const reply = await send(
      'https://generativelanguage.googleapis.com/v1beta/models/' + p.model + ':generateContent',
      { 'x-goog-api-key': p.key },
      {
        systemInstruction: { parts: [{ text: system }] },
        contents: [
          {
            role: 'user',
            parts: [...(media ? [{ ...media, videoMetadata: { endOffset: '180s' } }] : []), { text: input }],
          },
        ],
        generationConfig: {
          responseMimeType: 'application/json',
          responseJsonSchema: schema,
          maxOutputTokens: maxTokens,
        },
      }
    );
    const usage = reply.usageMetadata;
    const candidate = reply.candidates?.[0];
    return {
      text:
        candidate?.finishReason === 'STOP' &&
        candidate.content?.parts
          ?.filter((t) => !t.thought)
          .map((t) => t.text)
          .join(''),
      input: usage?.promptTokenCount,
      output: usage?.totalTokenCount - usage?.promptTokenCount,
    };
  },
  async openai({ p, system, input, schema, send }) {
    const reply = await send(
      'https://api.openai.com/v1/responses',
      { Authorization: 'Bearer ' + p.key },
      {
        model: p.model,
        store: false,
        instructions: system,
        input,
        max_output_tokens: maxTokens,
        text: { format: { type: 'json_schema', name: 'script_pack', strict: true, schema } },
      }
    );
    return {
      text:
        reply.status === 'completed' &&
        reply.output?.flatMap((t) => t.content || []).find((t) => t.type === 'output_text')?.text,
      input: reply.usage?.input_tokens,
      output: reply.usage?.output_tokens,
    };
  },
  async anthropic({ p, system, input, schema, send }) {
    const reply = await send(
      'https://api.anthropic.com/v1/messages',
      { 'x-api-key': p.key, 'anthropic-version': '2023-06-01' },
      {
        model: p.model,
        system,
        max_tokens: maxTokens,
        messages: [{ role: 'user', content: input }],
        output_config: { format: { type: 'json_schema', schema } },
      }
    );
    return {
      text: reply.stop_reason === 'end_turn' && reply.content?.find((t) => t.type === 'text')?.text,
      input: reply.usage?.input_tokens,
      output: reply.usage?.output_tokens,
    };
  },
};
export async function generate(p, prompt, contract, media, signal, fetcher = fetch) {
  check(
    p?.ready && p.capabilities.includes(media ? 'analyzeMedia' : 'generateStructured'),
    'Modèle incompatible ou absent.',
    503
  );
  const schema = schemaFor(contract);
  check(
    Buffer.byteLength(JSON.stringify([prompt, schema])) < 60000,
    'Contexte trop long. Réduis le texte ou les notes.'
  );
  const send = (url, headers, body) => post(fetcher, url, headers, body, signal);
  return adapters[p.name]({ p, ...prompt, schema, media, send });
}
