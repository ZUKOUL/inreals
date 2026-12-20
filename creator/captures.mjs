import { z } from 'zod';
import { atomic, check, hash, id, now } from './db.mjs';
import { firstTikTok, inspectTikTok } from './tiktok.mjs';
import { editorial } from './editorial.mjs';
import { addSource, social } from './library.mjs';
import { board } from './board.mjs';

const defaults = [
  ['lio_journal', 'Jahseh · Journal', 'lio', 'TikTok 1, Instagram 1', 'Fidélisation', 'Facecam'],
  ['lio_clip', 'Jahseh · Clip sans visage', 'lio', 'TikTok 2, Instagram 2', 'Découverte', 'Texte sur B-roll'],
  ['lio_edit', 'Jahseh · Montage', 'lio', 'TikTok 3', 'Découverte', 'Montage'],
  ['lio_demo', 'Jahseh · Démo', 'lio', 'Instagram 1', 'Expertise', 'Capture écran'],
  ['chanel_journal', 'Chanel · Une heure après le travail', 'chanel', 'TikTok', 'Fidélisation', 'Journal'],
  ['chanel_pov', 'Chanel · Situation vécue', 'chanel', 'TikTok', 'Proximité', 'Facecam'],
  ['chanel_demo', 'Chanel · Tuto sans visage', 'chanel', 'Instagram', 'Expertise', 'Voix off'],
  ['chanel_offer', 'Chanel · Vente ou objection', 'chanel', 'Instagram', 'Conversion', ''],
  ['both_format', 'Les deux · Structure à adapter', 'both', '', '', ''],
  ['both_ad', 'Les deux · Offre à étudier', 'both', '', 'Conversion', ''],
  ['both_inbox', 'Les deux · À trier', 'both', '', '', ''],
  ['ad_review', 'Publicité · Offre à étudier', 'self', '', 'Conversion', ''],
  ['inbox', 'À trier', 'self', '', '', ''],
].map(([code, label, avatar, account, goal, format]) => ({ code, label, avatar, account, goal, format }));
const goals = ['', 'Découverte', 'Fidélisation', 'Expertise', 'Proximité', 'Preuve', 'Conversion'];
const text = (n) => z.string().trim().max(n);
const code = z.enum(defaults.map((p) => p.code));
const detail = { account: text(100), goal: z.enum(goals), format: text(80) };
const stamp = z.string().length(64);
const input = z.discriminatedUnion('action', [
  z.strictObject({
    action: z.literal('import'),
    journal: text(400000).min(1),
    inbox: z.boolean().default(false),
  }),
  z.strictObject({
    action: z.literal('save'),
    url: text(5000),
    preset: text(90).min(1),
    capture_id: text(120).optional(),
  }),
  z.strictObject({
    action: z.literal('edit'),
    stamp,
    preset: code,
    ...detail,
    kind: z.enum(['unknown', 'organic', 'inspiration', 'ad']),
    notes: text(2000),
    transcript: text(20000),
  }),
  z.strictObject({
    action: z.literal('preset'),
    code,
    label: text(85)
      .min(1)
      .regex(/^[^|\r\n]+$/),
    ...detail,
  }),
  z.strictObject({ action: z.literal('preview'), id: z.uuid() }),
  z.strictObject({ action: z.literal('retry'), id: z.uuid() }),
  z.strictObject({ action: z.enum(['board', 'idea']), stamp, avatar: z.enum(['self', 'lio', 'chanel']) }),
]);

function presets(db) {
  const read = db.prepare('SELECT * FROM capture_presets WHERE code=?');
  return defaults.map((p) => ({ ...p, original: p.label, ...read.get(p.code) }));
}
export function capturesState(db) {
  const entries = db.prepare('SELECT * FROM capture_entries ORDER BY captured DESC,rowid DESC').all();
  const links = Map.groupBy(db.prepare('SELECT * FROM capture_links').all(), (l) => l.stamp);
  for (const entry of entries) entry.links = links.get(entry.stamp) || [];
  const byID = Map.groupBy(entries, (e) => e.capture);
  const cards = db
    .prepare('SELECT * FROM captures')
    .all()
    .map((row) => ({ ...row, entries: byID.get(row.id) || [] }))
    .sort((a, b) => b.entries[0].captured.localeCompare(a.entries[0].captured));
  return { presets: presets(db), goals, cards };
}
// Earlier shortcuts keep working. Hash the original journal line unchanged.
function findPreset(all, label) {
  const key = label.replace(/^(Lio|Jace) · /, 'Jahseh · ').replace(/^jahseh_/, 'lio_');
  return all.find((p) => p.code === key || p.original === key) || all.find((p) => p.label === label);
}
function write(db, all, link, label, date, key, inbox = false) {
  const match = findPreset(all, label);
  const p = match || (inbox && all.find((p) => p.code === 'inbox'));
  check(link && p, 'Lien TikTok ou classement invalide.', 400);
  const at = new Date(date);
  check(
    Number.isFinite(at.getTime()) && /^\d{4}-\d\d-\d\dT\d\d:\d\d/.test(date),
    'Date de capture invalide.',
    400,
  );
  const captured = at.toISOString();
  const fingerprint = hash(JSON.stringify(key ? ['id', key] : [captured, link.original, label]));
  const known = db.prepare('SELECT * FROM capture_entries WHERE stamp=?').get(fingerprint);
  if (known) {
    check(
      known.original === link.original && known.initial === p.code,
      'Identifiant de capture déjà utilisé.',
      409,
    );
    return { duplicate: true, unchanged: true, id: known.capture, label: p.label };
  }
  const old = db
    .prepare(
      'SELECT capture AS id FROM capture_entries WHERE original=? UNION ALL SELECT id FROM captures WHERE identity=? LIMIT 1',
    )
    .get(link.original, link.identity);
  const identifier = old?.id || id();
  if (!old)
    db.prepare('INSERT INTO captures(id,identity,url) VALUES(?,?,?)').run(
      identifier,
      link.identity,
      link.url,
    );
  db.prepare(
    'INSERT INTO capture_entries(stamp,capture,captured,original,initial,preset,account,goal,format,kind) VALUES(?,?,?,?,?,?,?,?,?,?)',
  ).run(
    fingerprint,
    identifier,
    captured,
    link.original,
    p.code,
    p.code,
    p.account,
    p.goal,
    p.format,
    ['both_ad', 'ad_review'].includes(p.code) ? 'inspiration' : 'unknown',
  );
  return { duplicate: !!old, id: identifier, label: p.label, state: 'saved' };
}
function importLines(db, all, d) {
  const lines = d.journal
    .split(/\r?\n/)
    .map((x) => x.trim())
    .filter(Boolean);
  check(lines.length <= 2000, 'Importe au maximum 2 000 lignes par lot.');
  const result = { added: 0, grouped: 0, skipped: 0, invalid: [] };
  lines.forEach((line, i) => {
    const parts = line.split('|').map((x) => x.trim());
    const [date, label, raw] = parts;
    const link = raw && firstTikTok(raw);
    if (
      parts.length !== 3 ||
      !link ||
      !Number.isFinite(Date.parse(date)) ||
      !/^\d{4}-\d\d-\d\dT\d\d:\d\d/.test(date) ||
      (!d.inbox && !findPreset(all, label))
    ) {
      result.invalid.push(i + 1);
      return;
    }
    const saved = write(db, all, link, label, date, null, d.inbox);
    result[saved.unchanged ? 'skipped' : saved.duplicate ? 'grouped' : 'added']++;
  });
  return result;
}
function lookup(db, key) {
  const card = db.prepare('SELECT * FROM captures WHERE id=?').get(key);
  check(card, 'Capture introuvable.', 404);
  return card;
}
async function preview(db, key, request) {
  const card = lookup(db, key);
  if (card.state !== 'saved') return { id: key, state: card.state };
  const info = await inspectTikTok(card.url, request);
  return atomic(db, () => {
    const current = db.prepare('SELECT * FROM captures WHERE id=?').get(key);
    if (!current || current.state !== 'saved') return { id: key };
    const target = db.prepare('SELECT * FROM captures WHERE identity=? AND id!=?').get(info.identity, key);
    if (target) {
      db.prepare('UPDATE capture_entries SET capture=? WHERE capture=?').run(target.id, key);
      db.prepare('DELETE FROM captures WHERE id=?').run(key);
      if (target.state === 'ready' || info.state !== 'ready') return { id: target.id, merged: true };
    }
    const identifier = target?.id || key;
    db.prepare(
      'UPDATE captures SET identity=?,url=?,state=?,attempts=attempts+1,title=?,author=?,image=?,checked=? WHERE id=?',
    ).run(
      info.identity,
      info.url,
      info.state,
      info.title || '',
      info.author || '',
      info.image || '',
      now(),
      identifier,
    );
    return { id: identifier, state: info.state, merged: !!target };
  });
}
function transfer(db, d, all, entry) {
  const card = lookup(db, entry.capture);
  const preset = all.find((p) => p.code === entry.preset);
  check(
    preset.avatar === 'both' ? ['lio', 'chanel'].includes(d.avatar) : preset.avatar === d.avatar,
    'Classement incompatible avec le profil.',
    403,
  );
  db.prepare('INSERT OR IGNORE INTO capture_links(stamp,avatar) VALUES(?,?)').run(entry.stamp, d.avatar);
  const title = (card.title || preset.label).slice(0, 150);
  const prior = db
    .prepare(
      "SELECT e.* FROM capture_entries e WHERE capture=? AND preset=? AND stamp!=? AND transcript!='' ORDER BY captured DESC LIMIT 1",
    )
    .get(card.id, entry.preset, d.stamp);
  if (d.action === 'idea') {
    const existing = db
      .prepare('SELECT idea FROM capture_links WHERE stamp=? AND avatar=?')
      .get(d.stamp, d.avatar);
    if (existing.idea) return { id: existing.idea };
    const channel = db
      .prepare('SELECT id FROM channels WHERE avatar=? AND name=?')
      .get(d.avatar, entry.account);
    const result = editorial(db, {
      avatar: d.avatar,
      action: 'save',
      title,
      channel: channel?.id,
      fields: {
        source: card.url,
        goal: entry.goal,
        format: entry.format,
        adaptation: entry.notes,
      },
    });
    db.prepare('UPDATE capture_links SET idea=? WHERE stamp=? AND avatar=?').run(
      result.id,
      d.stamp,
      d.avatar,
    );
    return result;
  }
  const transcript = entry.transcript || prior?.transcript || '';
  const found = db
    .prepare('SELECT * FROM sources WHERE avatar=? AND url=? ORDER BY transcript IS NOT NULL DESC LIMIT 1')
    .get(d.avatar, social(card.url).url);
  const source =
    found && (!transcript || found.transcript === transcript)
      ? found.id
      : addSource(db, { avatar: d.avatar, url: card.url, title, transcript });
  const result = board(db, {
    avatar: d.avatar,
    action: 'add',
    items: [{ type: 'source', id: source }],
    x: 70,
    y: db.prepare('SELECT coalesce(max(y)+280,100) y FROM board_cards WHERE avatar=?').get(d.avatar).y,
    columns: 1,
  });
  db.prepare('UPDATE capture_links SET board=? WHERE stamp=? AND avatar=?').run(
    result.ids[0],
    d.stamp,
    d.avatar,
  );
  return { source, id: result.ids[0] };
}
export async function captures(db, raw, request) {
  const d = input.parse(raw);
  if (d.action === 'preview') return preview(db, d.id, request);
  return atomic(db, () => {
    const all = presets(db);
    if (d.action === 'save') return write(db, all, firstTikTok(d.url), d.preset, now(), d.capture_id);
    if (d.action === 'import') return importLines(db, all, d);
    if (d.action === 'preset') {
      check(
        !findPreset(
          all.filter((p) => p.code !== d.code),
          d.label,
        ),
        'Ce libellé est déjà utilisé.',
      );
      db.prepare(
        'INSERT OR REPLACE INTO capture_presets(code,label,account,goal,format) VALUES(?,?,?,?,?)',
      ).run(d.code, d.label, d.account, d.goal, d.format);
      return {};
    }
    if (d.action === 'retry') {
      const card = lookup(db, d.id);
      check(
        card.attempts < 3 && ['unavailable', 'error', 'missing'].includes(card.state),
        'Nouvel essai indisponible.',
      );
      db.prepare("UPDATE captures SET state='saved' WHERE id=?").run(d.id);
      return {};
    }
    const entry = db.prepare('SELECT * FROM capture_entries WHERE stamp=?').get(d.stamp);
    check(entry, 'Classement introuvable.', 404);
    if (d.action === 'edit') {
      if (entry.preset !== d.preset) db.prepare('DELETE FROM capture_links WHERE stamp=?').run(d.stamp);
      db.prepare(
        'UPDATE capture_entries SET preset=?,account=?,goal=?,format=?,kind=?,notes=?,transcript=?,edited=? WHERE stamp=?',
      ).run(d.preset, d.account, d.goal, d.format, d.kind, d.notes, d.transcript, now(), d.stamp);
      return {};
    }
    return transfer(db, d, all, entry);
  });
}
