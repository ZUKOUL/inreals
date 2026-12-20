import { z } from 'zod';
import { check, id, now } from './db.mjs';
import { avatar, addSource, social } from './library.mjs';
import { thumbnail } from './tracking.mjs';
import { editorial } from './editorial.mjs';
import { categoryLabel } from './capture-catalog.mjs';

const key = z.uuid();
const text = (n) => z.string().trim().max(n);
const required = (n) => text(n).min(1);
const point = z.object({ x: z.number().min(-100000).max(100000), y: z.number().min(-100000).max(100000) });
const keys = z.array(key).min(1).max(250);
const item = z.discriminatedUnion('type', [
  z.object({ type: z.literal('url'), url: required(1000) }),
  z.object({ type: z.literal('source'), id: key }),
  z.object({ type: z.literal('creative'), id: key }),
  z.object({ type: z.literal('note'), title: required(160), note: required(6000) }),
]);
const metrics = z.object({
  duration: z.number().positive().max(86400).optional(),
  views: z.number().int().nonnegative().optional(),
});
const report = metrics.extend({
  title: text(160).optional(),
  thumb: thumbnail.optional(),
  transcript: text(20000).default(''),
  summary: text(1400).optional(),
  hook: text(500).optional(),
  script: text(1500).optional(),
  variants: text(2100).optional(),
  segments: z.array(z.object({time:z.number().min(0).max(180),body:text(800)})).max(150).optional(),
  translation: text(20000).optional(),
  prompt: text(1600).optional(),
  format: text(60).optional(),
  video: z.boolean().optional(),
  warnings: z.array(text(250)).max(10).default([]),
  samples: z
    .array(z.object({ time: z.number().nonnegative().max(180), label: text(60), text: text(500).optional() }))
    .max(5)
    .default([]),
  shots: z
    .array(z.object({ kind: z.enum(['Photo', 'Vidéo']), direction: required(400) }))
    .max(5)
    .default([]),
});
const mode = z.enum(['analyse', 'ask', 'draft']);
const actions = z.discriminatedUnion('action', [
  z.object({ action: z.literal('detail'), id: key }),
  point.extend({
    action: z.literal('add'),
    items: z.array(item).min(1).max(100),
    columns: z.number().int().min(1).max(12),
  }),
  z.object({
    action: z.literal('move'),
    points: z
      .array(point.extend({ id: key }))
      .min(1)
      .max(250),
  }),
  z.object({ action: z.literal('group'), ids: keys, label: text(65) }),
  z.object({ action: z.literal('remove'), ids: keys }),
  z.object({ action: z.literal('note'), id: key, note: required(6000), title: required(160) }),
  metrics.extend({
    action: z.literal('preview'),
    id: key,
    title: text(160).optional(),
    thumb: thumbnail.optional(),
  }),
  z.object({ action: z.literal('context'), ids: keys.max(8), mode, question: text(1200) }),
  z.object({
    action: z.literal('result'),
    id: key,
    mode,
    question: text(1200),
    job: key,
    output: z.unknown(),
  }),
  z.object({ action: z.literal('idea'), job: key, id: key }),
]);

export function boardState(db) {
  return db
    .prepare(
      `SELECT b.id,b.avatar,b.source,b.creative,b.title,b.note,b.thumb,b.x,b.y,b.cluster,b.label,b.metrics,
    json_extract(b.analysis,'$.format') AS format, b.analysis!='{}' AS analysed,
    (SELECT count(*) FROM board_answers a WHERE a.card=b.id) AS replies
    FROM board_cards b ORDER BY b.rowid`
    )
    .all()
    .map(({ metrics, ...b }) => ({ ...b, ...JSON.parse(metrics) }));
}
function get(db, who, identifier) {
  const row = db.prepare('SELECT * FROM board_cards WHERE id=? AND avatar=?').get(identifier, who);
  check(row, 'Carte absente de ce tableau.', 404);
  return row;
}
export function boardDetail(db, identifier) {
  const b = db
    .prepare(
      `SELECT b.*,s.transcript,s.url,s.platform,c.url AS archive,c.details,c.kind
    FROM board_cards b LEFT JOIN sources s ON s.id=b.source AND s.avatar=b.avatar
    LEFT JOIN creatives c ON c.id=b.creative AND c.avatar=b.avatar WHERE b.id=?`
    )
    .get(identifier);
  check(b, 'Carte introuvable.', 404);
  const production = b.source && db.prepare('SELECT result FROM productions WHERE source=?').get(b.source);
  const p = JSON.parse(production?.result || '{}');
  const analysis = JSON.parse(b.analysis);
  const capture = db.prepare(`SELECT c.url,e.goal,e.format,e.notes,e.preset,p.label FROM capture_links l
    JOIN capture_entries e ON e.stamp=l.stamp JOIN captures c ON c.id=e.capture
    LEFT JOIN capture_presets p ON p.code=e.preset
    WHERE l.board=? AND l.avatar=? ORDER BY e.captured DESC LIMIT 1`).get(identifier,b.avatar);
  const detail = JSON.parse(b.details || '{}');
  return {
    ...b,
    url: b.url || b.archive,
    metrics: JSON.parse(b.metrics),
    analysis,
    transcript: b.transcript || analysis.transcript || '',
    translation: analysis.translation || p.translation || '',
    scripts: p.scripts || [],
    format: capture?.format || analysis.format || p.format || detail.format || '',
    video: analysis.video || p.video,
    capture:capture?.url,
    context: [detail.hook, detail.notes, detail.cta, detail.review, capture?.label || categoryLabel(capture?.preset), capture?.goal, capture?.format, capture?.notes].filter(Boolean).join('\n'),
    answers: db.prepare('SELECT * FROM board_answers WHERE card=? ORDER BY rowid DESC').all(identifier),
  };
}
function add(db, who, entry, x, y) {
  let source, creative;
  if (entry.type === 'url') {
    const { url, platform } = social(entry.url);
    source = db
      .prepare('SELECT * FROM sources WHERE avatar=? AND url=? ORDER BY rowid DESC LIMIT 1')
      .get(who, url);
    if (!source) {
      const identifier = addSource(db, { avatar: who, url, title: url.slice(0, 160) });
      source = { id: identifier, title: platform, url };
    }
  }
  if (entry.type === 'creative') {
    creative = db.prepare('SELECT * FROM creatives WHERE avatar=? AND id=?').get(who, entry.id);
    check(creative, 'Contenu absent de cet avatar.', 404);
  }
  if (entry.type === 'source' || creative?.source) {
    source = db
      .prepare('SELECT * FROM sources WHERE avatar=? AND id=?')
      .get(who, creative?.source || entry.id);
    check(source, 'Source absente de cet avatar.', 404);
  }
  if (!creative && source)
    creative = db
      .prepare('SELECT * FROM creatives WHERE avatar=? AND source=? ORDER BY rowid DESC LIMIT 1')
      .get(who, source.id);
  const prior = db
    .prepare('SELECT id FROM board_cards WHERE avatar=? AND (source=? OR creative=?)')
    .get(who, source?.id || null, creative?.id || null);
  if (prior) return prior.id;
  const identifier = id();
  const name = entry.title || creative?.title || source.title;
  db.prepare(
    'INSERT INTO board_cards(id,avatar,source,creative,title,note,thumb,x,y) VALUES(?,?,?,?,?,?,?,?,?)'
  ).run(
    identifier,
    who,
    source?.id || null,
    creative?.id || null,
    name,
    entry.note || '',
    creative?.thumb || '',
    x,
    y
  );
  return identifier;
}
function saveMeta(db, b, d) {
  const m = JSON.parse(b.metrics);
  for (const name of ['views', 'duration']) if (d[name] != null) m[name] = d[name];
  const title = d.title && !d.title.startsWith('https://') ? d.title : b.title;
  db.prepare('UPDATE board_cards SET thumb=?,title=?,metrics=? WHERE id=?').run(
    d.thumb || b.thumb,
    title,
    JSON.stringify(m),
    b.id
  );
  if (b.source)
    db.prepare("UPDATE sources SET title=? WHERE id=? AND title LIKE 'https://%'").run(title, b.source);
}
function input(db, profile, d) {
  const rows = [...new Set(d.ids)].map((k) => {
    get(db, profile.id, k);
    return boardDetail(db, k);
  });
  const primary = rows[0];
  const analyse = d.mode === 'analyse';
  if (analyse) check(primary.source, 'Sélectionne une vidéo ou une transcription comme source principale.');
  if (d.mode === 'draft')
    check(
      primary.transcript || primary.note || primary.analysis.summary || primary.context,
      'Analyse d’abord la carte principale.'
    );
  if (d.mode === 'ask') check(d.question, 'Saisis une question.');
  if (!analyse) {
    const missing = rows.find((b) => !b.transcript && !b.note && !b.context && !b.analysis.samples?.length);
    check(
      !missing,
      'Analyse d’abord la carte « ' + (missing?.title || '').slice(0, 60) + ' » ou ajoute une transcription.'
    );
  }
  const references = rows.map((b) => {
    const description = [
      b.title,
      b.transcript && 'Paroles originales · ' + b.transcript,
      b.note,
      b.context,
      ...(b.analysis.samples || []).map(
        (s) => 'Image (estimation et OCR) · ' + [s.time, s.label, s.text].filter(Boolean).join(' · ')
      ),
    ];
    return description.filter(Boolean).join('\n').slice(0, 10000);
  });
  const notes = db
    .prepare(
      'SELECT kind,body,confidence FROM memories WHERE avatar=? ORDER BY confidence DESC,created DESC LIMIT 8'
    )
    .all(profile.id);
  const duration = primary.metrics.duration;
  return {
    source: primary.source,
    board: d.mode,
    profile,
    notes,
    question: d.question,
    ...(primary.capture ? { capture:primary.capture, brief:primary.context.slice(0,2400) } : {}),
    url: analyse && !(primary.capture && primary.transcript) ? primary.url : null,
    transcript: primary.transcript,
    title: primary.title,
    ...(duration > 0 && duration <= 180 ? { duration } : {}),
    references: analyse ? [] : references,
    translation: primary.translation,
  };
}
export function board(db, raw) {
  const { avatar: who, ...value } = z
    .object({ avatar: required(64) })
    .passthrough()
    .parse(raw);
  const profile = avatar(db, who);
  const d = actions.parse(value);
  if (d.action === 'add') {
    const ids = d.items.map((entry, i) =>
      add(db, who, entry, d.x + (i % d.columns) * 194, d.y + Math.floor(i / d.columns) * 272)
    );
    return { ids: [...new Set(ids)] };
  }
  if (d.action === 'move') {
    for (const pos of d.points) {
      get(db, who, pos.id);
      db.prepare('UPDATE board_cards SET x=?,y=? WHERE id=?').run(pos.x, pos.y, pos.id);
    }
    return {};
  }
  if (d.action === 'context') return input(db, profile, d);
  if (d.action === 'group' || d.action === 'remove') {
    const group = d.label ? id() : null;
    for (const key of d.ids) {
      get(db, who, key);
      if (d.action === 'remove') db.prepare('DELETE FROM board_cards WHERE id=?').run(key);
      else db.prepare('UPDATE board_cards SET cluster=?,label=? WHERE id=?').run(group, d.label, key);
    }
    return {};
  }
  const b = get(db, who, d.id);
  if (d.action === 'detail') return boardDetail(db, b.id);
  if (d.action === 'note') {
    check(b.note, 'Cette carte n’est pas une note.');
    db.prepare('UPDATE board_cards SET title=?,note=? WHERE id=?').run(d.title, d.note, b.id);
    return {};
  }
  if (d.action === 'preview') {
    saveMeta(db, b, d);
    return {};
  }
  if (d.action === 'result') {
    if (d.mode === 'analyse') {
      const output = report.parse(d.output);
      check(
        b.source && (output.summary || output.transcript || output.samples.length),
        'Aucun résultat disponible.'
      );
      saveMeta(db, b, output);
      if (output.transcript)
        db.prepare("UPDATE sources SET transcript=? WHERE id=? AND coalesce(transcript,'')=''").run(
          output.transcript,
          b.source
        );
      const { title, thumb, transcript, ...data } = output;
      db.prepare('UPDATE board_cards SET analysis=? WHERE id=?').run(JSON.stringify(data), b.id);
    } else {
      const answer = required(4000).parse(d.output?.answer);
      db.prepare(
        'INSERT INTO board_answers(job,card,kind,question,answer,created) VALUES(?,?,?,?,?,?) ON CONFLICT(job) DO NOTHING'
      ).run(d.job, b.id, d.mode, d.question, answer, now());
    }
    return {};
  }
  const answer = db.prepare('SELECT * FROM board_answers WHERE job=? AND card=?').get(d.job, b.id);
  check(answer, 'Réponse introuvable.', 404);
  if (answer.idea) return { id: answer.idea };
  const source = boardDetail(db, b.id);
  const timeline = (source.analysis.shots || [])
    .map((shot, i) => i + 1 + ' · ' + shot.kind + ' · ' + shot.direction)
    .join('\n');
  const { id: idea } = editorial(db, {
    avatar: who,
    action: 'save',
    title: ('Déclinaison · ' + b.title).slice(0, 160),
    fields: {
      source: source.url || '',
      thumb: b.thumb,
      format: source.format,
      adaptation: answer.answer,
      timeline,
      status: 'writing',
      count: source.analysis.shots?.length || null,
    },
  });
  db.prepare('UPDATE board_answers SET idea=? WHERE job=?').run(idea, d.job);
  return { id: idea };
}
