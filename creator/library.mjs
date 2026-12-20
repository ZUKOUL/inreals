import { z } from 'zod';
import { check, hash, id, now } from './db.mjs';

const line = (max = 200) => z.string().trim().min(1).max(max);
const profile = z.strictObject({
  name: line(50),
  audience: line(1500),
  tone: line(1000),
  niche: line(),
  rules: line(2000),
  product: line(140),
});
const note = z.strictObject({
  avatar: line(),
  kind: z.enum(['fait', 'hypothèse', 'objection', 'règle']),
  body: line(2000),
  origin: line(250),
  confidence: z.number().int().min(0).max(100),
});
const account = z.strictObject({ avatar: line(), name: line(100), url: line(1000) });
const source = z.strictObject({
  avatar: line(),
  competitor: z.string().optional(),
  title: line(160),
  url: z.string().trim().max(1000).default(''),
  transcript: z.string().trim().max(20000).default(''),
  authorized: z.literal(true).optional(),
  profileUrl: line(1000).optional(),
});
export function avatar(db, key) {
  const row = db.prepare('SELECT * FROM avatars WHERE id=?').get(key);
  check(row, 'Avatar introuvable.', 404);
  return row;
}
export function saveProfile(db, key, data) {
  const a = profile.parse(data);
  if (key) avatar(db, key);
  const target = key || id();
  db.prepare(
    `INSERT INTO avatars VALUES (?,?,?,?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET
    name=excluded.name,audience=excluded.audience,tone=excluded.tone,niche=excluded.niche,
    rules=excluded.rules,product=excluded.product,updated=excluded.updated`
  ).run(target, a.name, a.audience, a.tone, a.niche, a.rules, a.product, now());
  return target;
}
export function remember(db, data) {
  const n = note.parse(data);
  avatar(db, n.avatar);
  db.prepare('INSERT INTO memories VALUES (?,?,?,?,?,?,?)').run(
    id(),
    n.avatar,
    n.kind,
    n.body,
    n.origin,
    n.confidence,
    now()
  );
}
export function social(raw, profile = false) {
  const u = URL.canParse(raw) ? new URL(raw) : null;
  check(
    u && u.protocol === 'https:' && !u.port && !u.username && !u.password,
    'Utilise un lien HTTPS public.'
  );
  const host = u.hostname.replace(/^(www|m)\./, '');
  const platform = new Map([
    ['youtube.com', 'YouTube'],
    ['youtu.be', 'YouTube'],
    ['tiktok.com', 'TikTok'],
    ['vm.tiktok.com', 'TikTok'],
    ['vt.tiktok.com', 'TikTok'],
    ['instagram.com', 'Instagram'],
  ]).get(host);
  if(profile&&host==='facebook.com'&&/^\/[\w.-]+\/?$/.test(u.pathname)){
    return {platform:'Facebook',url:'https://www.facebook.com'+u.pathname.replace(/\/$/,'')};
  }
  check(platform, 'Seuls YouTube, TikTok et Instagram sont pris en charge.');
  const path = u.pathname.replace(/\/$/, '');
  if (profile) {
    const valid =
      host === 'youtube.com'
        ? /^\/(?:@|channel\/|user\/|c\/)[a-zA-Z0-9._%-]+$/
        : host === 'tiktok.com'
          ? /^\/@[\w.-]+$/
          : host === 'instagram.com'
            ? /^\/[\w.]+$/
            : null;
    check(valid?.test(path), 'Saisis l’adresse du profil public, sans lien vidéo.');
  } else if (platform === 'YouTube') {
    const video =
      host === 'youtu.be'
        ? path.slice(1)
        : path === '/watch'
          ? u.searchParams.get('v')
          : path.match(/^\/shorts\/([\w-]+)$/)?.[1];
    check(video && /^[\w-]{11}$/.test(video), 'Lien YouTube ou Shorts invalide.');
    return { platform, url: 'https://www.youtube.com/watch?v=' + video };
  } else {
    const valid =
      host === 'instagram.com'
        ? /^\/(?:reel|reels|p|share(?:\/reel)?)\/[\w-]+$/
        : host === 'tiktok.com'
          ? /^\/(?:@[\w.-]+\/video\/\d+|t\/[\w-]+)$/
          : /^\/[\w-]+$/;
    check(valid.test(path), 'Lien TikTok ou Reels invalide.');
  }
  return { platform, url: 'https://' + host + path };
}

export function follow(db, data) {
  const c = account.parse(data);
  avatar(db, c.avatar);
  const { platform, url } = social(c.url, true);
  db.prepare('INSERT INTO competitors VALUES (?,?,?,?,?,?)').run(
    id(),
    c.avatar,
    c.name,
    platform,
    url,
    now()
  );
}
export function checkCompetitor(db, key, owner, platform) {
  if (!key) return;
  const row = db.prepare('SELECT * FROM competitors WHERE id=? AND avatar=?').get(key, owner);
  check(
    row && (!platform || row.platform === platform),
    'Compte incompatible avec cet avatar ou cette plateforme.'
  );
}

// Only accept short ISO BMFF movies. Inspect box boundaries, not filenames.
export function inspectMovie(buffer, mime) {
  check(['video/mp4', 'video/quicktime'].includes(mime), 'Utilise un MP4 ou MOV.', 415);
  function* boxes(data, type) {
    for (let i = 0; i + 8 <= data.length; ) {
      const field = data.readUInt32BE(i);
      const header = field === 1 ? 16 : 8;
      if (i + header > data.length) return;
      const size = field === 1 ? Number(data.readBigUInt64BE(i + 8)) : field || data.length - i;
      if (size < header || size > data.length - i) return;
      if (data.toString('latin1', i + 4, i + 8) === type) yield data.subarray(i + header, i + size);
      i += size;
    }
  }
  const box = (data, type) => data && boxes(data, type).next().value;
  const movie = box(buffer, 'moov');
  const header = box(movie, 'mvhd');
  let video = false;
  if (movie)
    for (const track of boxes(movie, 'trak')) {
      const handler = box(box(track, 'mdia'), 'hdlr');
      if (handler?.toString('latin1', 8, 12) === 'vide') {
        video = true;
        break;
      }
    }
  check(
    buffer.toString('latin1', 4, 8) === 'ftyp' &&
      header?.length >= 32 &&
      header[0] <= 1 &&
      box(buffer, 'mdat')?.length &&
      video,
    'Conteneur vidéo non reconnu. Exporte un MP4 non fragmenté.',
    415
  );
  const scale = header.readUInt32BE(header[0] === 1 ? 20 : 12);
  const duration = (header[0] === 1 ? Number(header.readBigUInt64BE(24)) : header.readUInt32BE(16)) / scale;
  check(duration > 0 && duration <= 180, 'La durée doit être comprise entre 0 et 180 secondes.');
  return duration;
}

export function addSource(db, data, file) {
  const s = source.parse(data);
  avatar(db, s.avatar);
  check(s.url || s.transcript || file, 'Ajoute une URL, une transcription ou une vidéo.');
  const { platform, url } = s.url ? social(s.url) : {};
  if(s.profileUrl&&!s.competitor){
    const author=social(s.profileUrl,true);
    check(author.platform===platform,'Compte différent de la plateforme vidéo.');
    const lookup=()=>db.prepare('SELECT id FROM competitors WHERE avatar=? AND url=?').get(s.avatar,author.url);
    if(!lookup())follow(db,{avatar:s.avatar,name:new URL(author.url).pathname.slice(1).slice(0,100),url:author.url});
    s.competitor=lookup().id;
  }
  checkCompetitor(db, s.competitor, s.avatar, platform);
  const digest = hash(JSON.stringify([s.competitor || null, url, s.transcript, file?.hash]));
  const existing = db.prepare('SELECT id FROM sources WHERE avatar=? AND digest=?').get(s.avatar, digest);
  if (existing) return existing.id;
  // Enrich a saved link without leaving an unusable duplicate in the library.
  if (url && (file || s.transcript)) {
    const link = db
      .prepare(
        'SELECT id FROM sources WHERE avatar=? AND competitor IS ? AND url=? AND mime IS NULL AND transcript IS NULL'
      )
      .get(s.avatar, s.competitor || null, url);
    if (link) {
      db.prepare('UPDATE sources SET title=?,transcript=?,mime=?,digest=?,consentAt=? WHERE id=?').run(
        s.title,
        s.transcript || null,
        file?.mime || null,
        digest,
        now(),
        link.id
      );
      return link.id;
    }
  }
  const key = id();
  db.prepare('INSERT INTO sources VALUES (?,?,?,?,?,?,?,?,?,?)').run(
    key,
    s.avatar,
    s.competitor || null,
    s.title,
    platform || (file ? 'Fichier' : 'Texte'),
    url || null,
    s.transcript || null,
    file?.mime || null,
    digest,
    now()
  );
  return key;
}

export function modality(s) {
  if (s.mime) return 'file';
  if (s.transcript) return 'text';
  if (s.platform === 'YouTube') return 'youtube';
  return 'link';
}
