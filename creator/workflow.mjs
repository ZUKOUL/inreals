import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { z } from 'zod';
import { atomic, check, hash, id, now, paris, Problem } from './db.mjs';
import { avatar, modality } from './library.mjs';
import { Analysis, Pack, Variant, review, validateAnalysis } from './contracts.mjs';
import { analyst, demoAnalysis, demoPack, version, writer } from './agents.mjs';
import { configuration, cost, estimate, generate } from './providers.mjs';

const request = z.strictObject({
  source: z.string(),
  mode: z.enum(['demo', 'live']),
  objective: z.string().trim().min(1).max(400),
  product: z.string().trim().min(1).max(140),
  approved: z.boolean().default(false),
});
const parseRun = (r) => ({
  ...r,
  context: JSON.parse(r.context),
  analysis: JSON.parse(r.analysis),
  pack: JSON.parse(r.pack),
});
const demo = { name: 'local', model: 'templates-v1', input: 0, output: 0 };

export function workflow(db, directory, { env = process.env, fetcher = fetch } = {}) {
  const config = configuration(env);
  const routes = (mode) => (mode === 'demo' ? [demo, demo] : [config.gemini, config.writer]);
  const get = (key) => {
    const row = db.prepare('SELECT * FROM runs WHERE id=?').get(key);
    check(row, 'Exécution inconnue.', 404);
    return parseRun(row);
  };
  function budget() {
    const day = paris();
    const sums = db
      .prepare(
        `SELECT coalesce(sum(CASE WHEN day=? THEN micros END),0) today,
      coalesce(sum(micros),0) month FROM calls WHERE substr(day,1,7)=?`
      )
      .get(day, day.slice(0, 7));
    return { ...sums, daily: config.daily, monthly: config.monthly };
  }
  function status() {
    const { live, gemini, writer } = config;
    return {
      live,
      budget: budget(),
      models: live ? [gemini.model, writer.model] : [],
      reserve: live ? estimate(gemini, true) + estimate(writer) : 0,
      textReserve: live ? estimate(gemini) + estimate(writer) : 0,
    };
  }
  function enough(amount) {
    const b = budget();
    check(
      b.today + amount <= b.daily && b.month + amount <= b.monthly,
      'Budget estimé dépassé. Aucun nouvel appel.',
      409,
      'BUDGET'
    );
  }
  function authorize(mode, approved) {
    if (mode === 'demo') return;
    check(
      config.live && env.STUDIO_LIVE === 'true',
      'Activer et configurer le mode réel côté serveur.',
      403,
      'DISABLED'
    );
    check(approved === true, 'Confirme le coût et l’envoi au fournisseur.', 403, 'APPROVAL');
  }
  const sourceFor = (key) => {
    const source = db.prepare('SELECT * FROM sources WHERE id=?').get(key);
    check(source, 'Référence introuvable.', 404);
    check(
      modality(source) !== 'link',
      'Ajoute un fichier autorisé ou une transcription pour ce lien.',
      422,
      'MEDIA_REQUIRED'
    );
    return source;
  };
  function start(body) {
    const args = request.parse(body);
    const source = sourceFor(args.source);
    authorize(args.mode, args.approved);
    const context = {
      avatar: avatar(db, source.avatar),
      product: args.product,
      objective: args.objective,
      notes: db
        .prepare('SELECT * FROM memories WHERE avatar=? ORDER BY confidence DESC,created DESC LIMIT 8')
        .all(source.avatar),
      metrics: db
        .prepare(
          `SELECT platform,hours,views,likes,sales,observed FROM snapshots WHERE avatar=? AND competitor IS NULL
        ORDER BY observed DESC LIMIT 5`
        )
        .all(source.avatar),
      routes: routes(args.mode).map((p) => [p.name, p.model]),
    };
    const fingerprint = hash(JSON.stringify([version, source.id, context, args.mode]));
    const hit = db.prepare('SELECT id FROM runs WHERE fingerprint=?').get(fingerprint);
    if (hit) return { id: hit.id, cached: true };
    const key = id();
    db.prepare(
      `INSERT INTO runs(id,source,fingerprint,context,mode,version,status,stage,created,updated)
      VALUES (?,?,?,?,?,?,'queued','analysis',?,?)`
    ).run(key, source.id, fingerprint, JSON.stringify(context), args.mode, version, now(), now());
    schedule();
    return { id: key, cached: false };
  }
  function retry(key, approved) {
    const run = get(key);
    authorize(run.mode, approved);
    check(
      run.status === 'failed' && run.attempts < 3,
      'Relance indisponible ou limite de trois essais atteinte.',
      409
    );
    check(
      run.version === version &&
        JSON.stringify(run.context.routes) === JSON.stringify(routes(run.mode).map((p) => [p.name, p.model])),
      'Le modèle ou la version a changé. Crée une nouvelle exécution.',
      409
    );
    db.prepare("UPDATE runs SET attempts=attempts+1,status='queued',error=NULL,updated=? WHERE id=?").run(
      now(),
      key
    );
    schedule();
  }
  function edit(key, data) {
    const run = get(key);
    check(run.status === 'done', 'Brouillon indisponible.', 409);
    const variant = Variant.parse(data);
    const pack = {
      ...run.pack,
      variants: run.pack.variants.map((v) => (v.type === variant.type ? variant : v)),
    };
    review(pack, sourceFor(run.source).transcript);
    db.prepare('UPDATE runs SET pack=?,updated=? WHERE id=?').run(JSON.stringify(pack), now(), key);
  }

  let active;
  function cancel(key) {
    const current = get(key);
    check(['queued', 'running'].includes(current.status), 'Exécution déjà terminée.', 409);
    db.prepare("UPDATE runs SET status='failed',error='Annulée',updated=? WHERE id=?").run(now(), key);
    if (active?.id === key) active.controller.abort();
  }
  async function step(run, stage, provider, media, prompt, simulate, validate) {
    const key = id();
    const reserve = estimate(provider, Boolean(media));
    const real = run.mode === 'live';
    atomic(db, () => {
      if (real) {
        authorize(run.mode, true);
        enough(reserve + (stage === 'analysis' ? estimate(config.writer) : 0));
        check(
          db
            .prepare("SELECT count(*) n FROM calls WHERE provider!='local' AND created>=?")
            .get(new Date(Date.now() - 60000).toISOString()).n < 10,
          'Dix appels par minute maximum.',
          429,
          'RATE'
        );
      }
      db.prepare(
        `INSERT INTO calls(id,run,stage,provider,model,day,created,status,micros)
        VALUES(?,?,?,?,?,?,?,'running',?)`
      ).run(key, run.id, stage, provider.name, provider.model, paris(), now(), reserve);
    });
    let micros = reserve;
    let input = real ? null : 0;
    let output = input;
    const began = Date.now();
    const finish = (state, error = null) =>
      db
        .prepare('UPDATE calls SET status=?,error=?,micros=?,input=?,output=?,ms=? WHERE id=?')
        .run(state, error, micros, input, output, Date.now() - began, key);
    const signal = AbortSignal.any([active.controller.signal, AbortSignal.timeout(90000)]);
    try {
      let value;
      if (real) {
        const response = await generate(
          provider,
          prompt,
          stage === 'analysis' ? Analysis : Pack,
          media,
          signal,
          fetcher
        );
        if ([response.input, response.output].every((v) => Number.isSafeInteger(v) && v >= 0 && v < 1e8)) {
          ({ input, output } = response);
          micros = cost(provider, response);
        }
        check(response.text, 'Le fournisseur n’a pas rendu de contenu complet.', 502, 'EMPTY');
        value = JSON.parse(response.text);
      } else value = simulate();
      signal.throwIfAborted();
      const result = validate(value);
      finish('done');
      return result;
    } catch (error) {
      // Keep the reservation when a request may have been billed but no usage was returned.
      const failure = signal.aborted
        ? new Problem(502, 'Délai dépassé ou annulation.', 'ABORT')
        : error instanceof Problem
          ? error
          : error instanceof z.ZodError || error instanceof SyntaxError
            ? new Problem(502, 'Format de réponse invalide.', 'SCHEMA')
            : new Problem(502, 'Connexion au fournisseur impossible.', 'NETWORK');
      finish('failed', failure.code);
      throw failure;
    }
  }

  async function execute(run) {
    const s = sourceFor(run.source);
    const kind = modality(s);
    const live = run.mode === 'live';
    const [reader, copywriter] = routes(run.mode);
    if (!run.analysis) {
      let media;
      if (live && kind === 'file')
        media = { inlineData: { mimeType: s.mime, data: await readFile(join(directory, s.id), 'base64') } };
      if (live && kind === 'youtube') media = { fileData: { fileUri: s.url } };
      active.controller.signal.throwIfAborted();
      run.analysis = await step(
        run,
        'analysis',
        reader,
        media,
        analyst(s, kind),
        () => demoAnalysis(s),
        (v) => validateAnalysis(v, Boolean(media))
      );
      db.prepare("UPDATE runs SET analysis=?,stage='writing',updated=? WHERE id=?").run(
        JSON.stringify(run.analysis),
        now(),
        run.id
      );
    }
    const pack = await step(
      run,
      'writing',
      copywriter,
      null,
      writer(run.context, run.analysis),
      () => demoPack(run.context),
      (v) => review(v, s.transcript)
    );
    db.prepare("UPDATE runs SET pack=?,status='done',stage='review',updated=? WHERE id=?").run(
      JSON.stringify(pack),
      now(),
      run.id
    );
  }

  let pending,
    draining,
    stopped = false;
  function schedule() {
    if (stopped || active || pending || !db.prepare("SELECT 1 FROM runs WHERE status='queued' LIMIT 1").get())
      return;
    pending = setImmediate(() => {
      pending = null;
      draining = drain();
    });
  }
  async function stop() {
    stopped = true;
    clearImmediate(pending);
    active?.controller.abort();
    await draining;
  }
  async function drain() {
    if (active) return;
    const row = db.prepare("SELECT * FROM runs WHERE status='queued' ORDER BY rowid LIMIT 1").get();
    if (!row) return;
    active = { id: row.id, controller: new AbortController() };
    db.prepare("UPDATE runs SET status='running',updated=? WHERE id=?").run(now(), row.id);
    try {
      await execute(parseRun(row));
    } catch (e) {
      const message = e instanceof Problem ? e.message : 'Étape interrompue. Vérifie la source et réessaie.';
      db.prepare("UPDATE runs SET status='failed',error=?,updated=? WHERE id=? AND status='running'").run(
        message,
        now(),
        row.id
      );
    } finally {
      active = null;
      schedule();
    }
  }
  // Single local worker. An unconfirmed remote call is never replayed on startup.
  db.exec("UPDATE calls SET status='failed',error='INTERRUPTED' WHERE status='running'");
  db.exec(
    "UPDATE runs SET status='failed',error='Serveur redémarré. Vérifie le coût avant de relancer.' WHERE status IN ('queued','running')"
  );
  async function settle() {
    while (pending || draining || active) {
      if (draining) await draining;
      else await new Promise(resolve=>setImmediate(resolve));
    }
  }
  return { start, retry, edit, get, cancel, status, stop, settle };
}
