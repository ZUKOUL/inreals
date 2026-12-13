import { z } from 'zod';
import { check } from './db.mjs';

const text = z.string().trim().min(1).max(4000);
const lines = z.array(text).max(25);
const seconds = z.number().min(0).max(180);

export const Analysis = z.strictObject({
  language: text,
  durationSec: seconds.nullable(),
  observations: lines,
  hooks: lines,
  cta: text.nullable(),
  limitations: lines,
  evidence: lines,
  segments: z
    .array(
      z.strictObject({
        startSec: seconds,
        endSec: seconds,
        visual: text,
        audio: text,
        text: text,
        confidence: z.number().min(0).max(1),
      })
    )
    .max(40),
  format: z.strictObject({
    name: text,
    mechanism: text,
    structure: lines.min(1),
    pace: text,
    shots: lines,
    proof: lines,
  }),
});
export const Variant = z.strictObject({
  type: z.enum(['principal', 'hook', 'court']),
  hook: text,
  script: text,
  cta: text,
  durationSec: seconds.positive(),
  storyboard: lines.min(1),
  visualPrompt: text,
  editing: text,
});
export const Pack = z.strictObject({
  rationale: text,
  variants: z.array(Variant).length(3),
  evidence: lines,
  warnings: lines,
});

// Providers support different JSON Schema subsets. Validate all constraints again locally.
export function schemaFor(schema) {
  return JSON.parse(
    JSON.stringify(z.toJSONSchema(schema), (key, value) =>
      [
        '$schema',
        'minimum',
        'maximum',
        'exclusiveMinimum',
        'minLength',
        'maxLength',
        'minItems',
        'maxItems',
      ].includes(key)
        ? undefined
        : value
    )
  );
}
export function validateAnalysis(data, video) {
  const a = Analysis.parse(data);
  if (video) {
    check(a.durationSec && a.segments.length && a.hooks.length, 'Analyse vidéo incomplète.');
    let last = 0;
    for (const s of a.segments) {
      check(
        s.startSec >= last && s.endSec > s.startSec && s.endSec <= a.durationSec,
        'Horodatages incohérents.'
      );
      last = s.startSec;
    }
  } else {
    check(
      a.durationSec === null && !a.segments.length && !a.format.shots.length,
      'Un texte ne fournit pas de plans ni de durée.'
    );
    a.limitations.push('Aucune image ni piste audio examinée.');
  }
  return a;
}
export function review(data, transcript) {
  const pack = Pack.parse(data);
  check(
    new Set(pack.variants.map((v) => v.type)).size === 3 &&
      new Set(pack.variants.map((v) => v.hook)).size === 3,
    'Trois variantes distinctes sont requises.'
  );
  const normalized = (value) =>
    value
      .toLocaleLowerCase('fr')
      .replace(/[^\p{L}\p{N}]+/gu, ' ')
      .trim();
  const original = normalized(transcript || '');
  for (const v of pack.variants) {
    const script = normalized([v.hook, v.script, v.cta].join(' '));
    if (original) {
      const words = script.split(' ');
      for (let i = 0; i + 10 <= words.length; i++) {
        check(
          !original.includes(words.slice(i, i + 10).join(' ')),
          'Passage trop proche de la transcription.'
        );
      }
    }
    check(
      !/revenus? garantis?|gains? garantis?|argent garanti|deviens riche/.test(script),
      'Promesse de gains interdite.'
    );
  }
  return pack;
}
