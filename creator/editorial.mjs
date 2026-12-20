import { existsSync, readFileSync } from 'node:fs';
import { z } from 'zod';
import { check, id, now, paris } from './db.mjs';
import { avatar, checkCompetitor } from './library.mjs';
import { addTask, record } from './planner.mjs';
import { changeDetail } from './desk.mjs';
import { importLeads, thumbnail, url } from './tracking.mjs';

const seedFile = new URL('./editorial-seed.json', import.meta.url);
const goals = [
  'Découverte', 'Fidélisation', 'Expertise', 'Proximité', 'Preuve', 'Conversion',
  'Acquisition', 'Identification', 'Confiance',
];
const text = (max = 160) => z.string().trim().max(max);
const key = text(64).min(1);
const title = text().min(1);
const result = z.strictObject({
  views: z.number().int().nonnegative().nullable(),
  actions: z.number().int().nonnegative().nullable(),
  notes: text(1000),
});
const fields = z
  .strictObject({
    goal: z.enum(['', ...goals]),
    format: text(),
    source: url,
    thumb: thumbnail,
    hook: text(500),
    timeline: text(4000),
    count: z.number().int().min(1).max(999).nullable(),
    sound: text(300),
    cta: text(500),
    adaptation: text(4000),
    scenes: z.array(z.number().int().positive()).max(50),
    status: z.enum(['idea', 'writing', 'shoot', 'edit', 'ready', 'published']),
    h24: result,
    d7: result,
  })
  .partial();
const actions = z.discriminatedUnion('action', [
  z.strictObject({ action: z.literal('import'), both: z.boolean().default(false) }),
  z.strictObject({
    action: z.literal('channel'),
    id: key.optional(),
    name: text(80).min(1),
    role: text(),
    cadence: text(80),
    primary_ref: text(64),
    secondary_ref: text(64),
  }),
  z.strictObject({
    action: z.literal('save'),
    id: key.optional(),
    title,
    channel: text(64).optional(),
    fields: fields.default({}),
  }),
  z.strictObject({ action: z.literal('duplicate'), id: key }),
  z.strictObject({
    action: z.literal('series'),
    type: z.enum(['episode', 'variant']),
    number: z.number().int().min(1).max(5),
  }),
  z.strictObject({
    action: z.literal('shot'),
    id: key,
    captured: z.boolean().optional(),
    thumb: thumbnail.optional(),
    url: url.optional(),
    notes: text(2000).optional(),
    rights: z.enum(['unknown', 'own', 'licensed', 'blocked']).optional(),
  }),
  z.strictObject({ action: z.literal('plan'), id: key, day: z.iso.date() }),
]);

function getSet(db, who) {
  const row = db.prepare('SELECT data FROM editorial_sets WHERE avatar=?').get(who);
  return row && JSON.parse(row.data);
}
function getIdea(db, who, identifier) {
  const row = db.prepare('SELECT * FROM ideas WHERE avatar=? AND id=?').get(who, identifier);
  check(row, 'Idée introuvable pour cet avatar.', 404);
  return { ...row, fields: JSON.parse(row.fields) };
}
function getChannel(db, who, identifier) {
  const row = db.prepare('SELECT * FROM channels WHERE avatar=? AND id=?').get(who, identifier);
  check(row, 'Compte introuvable pour cet avatar.', 404);
  return row;
}
function createIdea(db, who, name, channel, values = {}, slot = null, parent = null) {
  const identifier = id();
  db.prepare('INSERT INTO ideas VALUES(?,?,?,?,?,?,?,?)').run(
    identifier,
    who,
    channel || null,
    title.parse(name),
    now(),
    parent,
    slot,
    JSON.stringify({ status: 'idea', ...fields.parse(values) })
  );
  return { id: identifier };
}
function importSet(db, who, seed) {
  check(['lio', 'chanel'].includes(who), 'Ce fichier concerne Jahseh et Chanel.');
  avatar(db, who);
  if (getSet(db, who)) return false;
  const { comptes, idees, scenes, episodes, hooks } = seed[who];
  const leads = seed.veille.filter((x) => x.avatar === who).map((lead) =>
    who === 'lio' && lead.branding === 'Référence principale de Lio'
      ? { ...lead, branding: 'Référence principale de Jahseh' } : lead
  );
  const refs = importLeads(db, who, leads);
  const channels = new Map();
  for (const c of comptes) {
    const channel = db.prepare('SELECT id FROM channels WHERE avatar=? AND name=?').get(who, c.nom);
    const identifier = channel?.id || id();
    if (!channel)
      db.prepare('INSERT INTO channels VALUES(?,?,?,?,?,?,NULL)').run(
        identifier,
        who,
        c.nom,
        c.role,
        c.rythme,
        refs.get(c.reference) || null
      );
    channels.set(c.nom, identifier);
  }
  const task = addTask(
    db,
    { avatar: who, title: 'Produire les scènes 1 et 2', minutes: 30, priority: 9 },
    paris(),
    {
      key: 'shoot/' + who,
      action: 'studio',
      evidence: who,
      reason: scenes
        .slice(0, 2)
        .map((s) => s.titre)
        .join(' · '),
      deliverable: '10 photos et 4 vidéos. Renseigner les droits de chaque prise.',
    }
  );
  db.prepare('UPDATE tasks SET position=(SELECT min(position)-1 FROM tasks WHERE day=?) WHERE id=?').run(
    paris(),
    task
  );
  for (const scene of scenes) {
    for (const [kind, labels] of [
      ['photo', scene.photos],
      ['video', scene.videos],
    ]) {
      for (const label of labels) {
        const step = scene.numero <= 2 ? id() : null;
        if (step)
          db.prepare('INSERT INTO steps(id,task,title) VALUES(?,?,?)').run(
            step,
            task,
            scene.numero + ' · ' + (kind === 'photo' ? 'Photo' : 'Vidéo') + ' · ' + label
          );
        db.prepare('INSERT INTO shots(id,avatar,scene,label,kind,step) VALUES(?,?,?,?,?,?)').run(
          id(),
          who,
          scene.numero,
          label,
          kind,
          step
        );
      }
    }
  }
  // The list shows newest entries first. Keep the file's order within the batch.
  for (const item of [...idees].reverse()) {
    const channel = channels.get(item.compte);
    check(channel, 'Compte de départ introuvable.');
    const values = {
      goal: item.objectif,
      format: item.format,
      source: item.source,
      timeline: item.notes,
      scenes: item.plans.split(',').map(Number),
    };
    const slot = item.objectif === 'Fidélisation' ? 'episode-1' : null;
    const match = db
      .prepare('SELECT id FROM ideas WHERE avatar=? AND title=? COLLATE NOCASE')
      .get(who, item.titre);
    if (!match) createIdea(db, who, item.titre, channel, values, slot);
  }
  db.prepare('INSERT INTO editorial_sets VALUES(?,?,?)').run(
    who,
    now(),
    JSON.stringify({
      goals: seed.objectifs,
      references: seed.references,
      episodes,
      hooks,
      series: idees.find((x) => x.objectif === 'Fidélisation').titre.split(' · ')[0],
      scenes: scenes.map(({ numero, titre }) => ({ number: numero, title: titre })),
      leads: leads.map((x) => ({ ...x, competitor: refs.get(x.handle) })),
    })
  );
  return true;
}
function schedule(db, who, d) {
  const idea = getIdea(db, who, d.id);
  check(d.day >= paris(), 'Choisis une date à partir d’aujourd’hui.');
  const prior = db
    .prepare(
      `SELECT t.* FROM editorial_plans p JOIN tasks t ON t.id=p.task
    WHERE p.idea=? AND t.avatar=? AND t.status!='reject'`
    )
    .get(idea.id, who);
  if (prior) {
    if (d.day === prior.day) return { task: prior.id };
    check(!prior.locked && prior.status === 'open', 'Tâche terminée ou verrouillée.', 409);
    db.prepare(
      'UPDATE tasks SET day=?,position=(SELECT coalesce(max(position),0)+1 FROM tasks WHERE day=?) WHERE id=?'
    ).run(d.day, d.day, prior.id);
    record(db, prior.id, paris(), 'edit', prior.day + ' → ' + d.day);
    return { task: prior.id };
  }
  const channel = idea.channel ? getChannel(db, who, idea.channel) : null;
  const refs = [channel?.primary_ref, channel?.secondary_ref]
    .filter(Boolean)
    .map((k) => db.prepare('SELECT name,url FROM competitors WHERE avatar=? AND id=?').get(who, k))
    .filter(Boolean);
  const { h24, d7, ...info } = idea.fields;
  const brief = { ...info, channel: channel?.name, refs };
  const task = addTask(db, { avatar: who, title: idea.title, minutes: 20 }, d.day, {
    key: 'idea/' + idea.id + '/' + id(),
    action: 'studio',
    evidence: idea.id,
    reason: [channel?.name, info.goal, info.format].filter(Boolean).join(' · ') || 'Idée du Content Studio',
    deliverable: 'Préparer le contenu et vérifier les droits avant diffusion.',
  });
  db.prepare('INSERT INTO editorial_plans VALUES(?,?,?)').run(task, idea.id, JSON.stringify(brief));
  for (const step of [
    'Valider l’accroche et le déroulé',
    'Réunir les prises et vérifier les droits',
    'Finaliser le contenu et son appel à l’action',
  ])
    db.prepare('INSERT INTO steps(id,task,title) VALUES(?,?,?)').run(id(), task, step);
  return { task };
}
export function editorial(db, raw) {
  const { avatar: who, ...input } = z.object({ avatar: key }).passthrough().parse(raw);
  avatar(db, who);
  const d = actions.parse(input);
  if (d.action === 'import') {
    check(existsSync(seedFile), 'Fichier de départ absent du serveur.', 404);
    const seed = JSON.parse(readFileSync(seedFile, 'utf8'));
    return { added: (d.both ? ['lio', 'chanel'] : [who]).filter((a) => importSet(db, a, seed)) };
  }
  if (d.action === 'channel') {
    if (d.id) getChannel(db, who, d.id);
    for (const ref of [d.primary_ref, d.secondary_ref]) if (ref) checkCompetitor(db, ref, who);
    check(!d.primary_ref || d.primary_ref !== d.secondary_ref, 'Choisis deux références différentes.');
    const identifier = d.id || id();
    check(
      !db.prepare('SELECT 1 FROM channels WHERE avatar=? AND name=? AND id<>?').get(who, d.name, identifier),
      'Nom de compte déjà utilisé.',
      409
    );
    const values = [d.name, d.role, d.cadence, d.primary_ref || null, d.secondary_ref || null];
    if (d.id)
      db.prepare('UPDATE channels SET name=?,role=?,cadence=?,primary_ref=?,secondary_ref=? WHERE id=?').run(
        ...values,
        identifier
      );
    else db.prepare('INSERT INTO channels VALUES(?,?,?,?,?,?,?)').run(identifier, who, ...values);
    return { id: identifier };
  }
  if (d.action === 'shot') {
    const shot = db
      .prepare(
        'SELECT shots.*,steps.task,steps.done FROM shots LEFT JOIN steps ON step=steps.id WHERE shots.id=? AND avatar=?'
      )
      .get(d.id, who);
    check(shot, 'Prise introuvable pour cet avatar.', 404);
    if (shot.step && d.captured !== undefined && d.captured !== !!shot.done)
      changeDetail(db, shot.task, { action: 'toggle', step: shot.step, checked: d.captured });
    db.prepare('UPDATE shots SET captured=?,url=?,thumb=?,notes=?,rights=? WHERE id=?').run(
      Number(d.captured ?? shot.captured),
      d.url ?? shot.url,
      d.thumb ?? shot.thumb,
      d.notes ?? shot.notes,
      d.rights ?? shot.rights,
      d.id
    );
    return { id: d.id };
  }
  if (d.action === 'plan') return schedule(db, who, d);
  if (d.action === 'save') {
    const prior = d.id ? getIdea(db, who, d.id) : null;
    if (d.channel) getChannel(db, who, d.channel);
    const values = { ...prior?.fields, ...d.fields };
    if (values.scenes?.length) {
      const scenes = getSet(db, who)?.scenes || [];
      check(
        values.scenes.every((n) => scenes.some((s) => s.number === n)),
        'Scène introuvable pour cet avatar.'
      );
      values.scenes = [...new Set(values.scenes)];
    }
    const channel = d.channel === undefined ? prior?.channel : d.channel;
    if (!prior) return createIdea(db, who, d.title, channel, values);
    db.prepare('UPDATE ideas SET title=?,channel=?,fields=? WHERE id=?').run(
      d.title,
      channel || null,
      JSON.stringify(values),
      d.id
    );
    return { id: d.id };
  }
  if (d.action === 'duplicate') {
    const item = getIdea(db, who, d.id);
    const { h24, d7, ...values } = item.fields;
    return createIdea(
      db,
      who,
      ('Déclinaison · ' + item.title).slice(0, 160),
      item.channel,
      { ...values, status: 'idea' },
      null,
      item.id
    );
  }
  const set = getSet(db, who);
  check(set, 'Importe d’abord la série.');
  const slot = d.type + '-' + d.number;
  const find = (s) => db.prepare('SELECT id FROM ideas WHERE avatar=? AND slot=?').get(who, s);
  const prior = find(slot);
  if (prior) return { id: prior.id };
  const first = find('episode-1');
  const base = first ? getIdea(db, who, first.id) : null;
  if (d.type === 'variant') {
    check(base, 'Ouvre d’abord le premier épisode.');
    const { h24, d7, ...values } = base.fields;
    return createIdea(
      db,
      who,
      set.series + ' · Variante ' + d.number,
      base.channel,
      { ...values, status: 'idea', hook: set.hooks[d.number - 1] },
      slot,
      base.id
    );
  }
  const { goal = 'Fidélisation', format = '', source = '' } = base?.fields || {};
  return createIdea(db, who, set.episodes[d.number - 1], base?.channel, { goal, format, source }, slot);
}

export function editorialState(db) {
  const all = (sql) => db.prepare(sql).all();
  return {
    available: existsSync(seedFile),
    goals,
    sets: all('SELECT * FROM editorial_sets').map(({ data, ...row }) => ({ ...row, ...JSON.parse(data) })),
    channels: all('SELECT * FROM channels ORDER BY rowid'),
    ideas: all('SELECT * FROM ideas ORDER BY rowid DESC').map(({ fields, ...row }) => ({
      ...row,
      ...JSON.parse(fields),
    })),
    shots: all('SELECT * FROM shots ORDER BY rowid').map((row) => ({ ...row, captured: !!row.captured })),
    plans: all(`SELECT p.* FROM editorial_plans p JOIN tasks t ON p.task=t.id WHERE t.status!='reject'`).map(
      ({ brief, ...p }) => ({ ...p, ...JSON.parse(brief) })
    ),
  };
}
