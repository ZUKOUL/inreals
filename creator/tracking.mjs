import { z } from 'zod';
import { check, id, now, paris } from './db.mjs';
import { addSource, avatar, checkCompetitor, follow, social } from './library.mjs';
import { addTask, record } from './planner.mjs';

const str = (n = 160) => z.string().trim().max(n);
const counter = z.number().int().nonnegative().nullable();
export const url = str(1000).refine((raw) => {
  if (!raw) return true;
  if (!URL.canParse(raw)) return false;
  const u = new URL(raw);
  return u.protocol === 'https:' && !u.username && !u.password && !u.port && u.hostname.includes('.');
}, 'Adresse HTTPS requise');
export const thumbnail = z.union([
  z.literal(''),
  str(15000).regex(/^data:image\/jpeg;base64,\/9j\/[a-zA-Z0-9+/]+=*$/),
  url,
]);
const origin = z.enum(['Manuel', 'Public', 'Public + manuel', 'Foreplay', 'Studio', 'Mac']);
const brand = z
  .object({
    market: str(60),
    website: url,
    profileSite: url,
    pageId: str(30).regex(/^\d*$/),
    followers: counter,
    bio: str(650),
    style: str(500),
    offer: str(400),
    portrait: thumbnail,
    watch: z.boolean(),
    research: str(1000),
    unverified: z.boolean(),
    origin,
  })
  .partial();
const details = z
  .object({
    hook: str(500),
    format: str(60),
    group: str(100),
    landing: url,
    notes: str(1000),
    review: str(3000),
    published: z.union([z.literal(''), z.iso.date(), str(4).regex(/^\d{4}$/)]),
    start: z.union([z.literal(''), z.iso.date()]),
    end: z.union([z.literal(''), z.iso.date()]),
    status: z.enum(['active', 'ended', 'unknown']),
    duration: z.number().positive().max(86400).nullable(),
    cta: str(160),
    owner: z.boolean(),
  })
  .partial();
const numbers = z.object({ views: counter, likes: counter, comments: counter, shares: counter }).partial();
const page = z
  .object({
    url: url.min(1),
    title: str(),
    description: str(650),
    headline: str(),
    color: str(32),
    thumb: thumbnail,
    products: z.array(z.object({ name: str(), price: str(32), currency: str(10), url })).max(24),
    links: z.array(z.object({ label: str(100), url: url.min(1) })).max(30),
    origin,
  })
  .partial()
  .required({ url: true });
const key = z.string().min(1).max(64);
const input = z.discriminatedUnion('action', [
  z.object({ action: z.literal('brand'), competitor: key.optional(), name: str(100), url, brand }),
  z.object({ action: z.literal('page'), competitor: key, page }),
  z.object({
    action: z.literal('save'),
    competitor: key.or(z.literal('')).optional(),
    url: url.min(1),
    kind: z.enum(['organic', 'ad']),
    title: str(),
    thumb: thumbnail.optional(),
    details,
    numbers,
    origin,
    day: z.iso.date().optional(),
  }),
  z.object({
    action: z.literal('update'),
    id: key,
    details,
    numbers,
    origin,
    thumb: thumbnail.optional(),
    title: str().optional(),
  }),
  z.object({ action: z.literal('plan'), ids: z.array(key).min(1).max(250), day: z.iso.date() }),
  z.object({ action: z.literal('forget'), id: key }),
]);

function readCreative(db, who, identifier) {
  const row = db.prepare('SELECT * FROM creatives WHERE avatar=? AND id=?').get(who, identifier);
  check(row, 'Contenu absent de cet avatar.', 404);
  return row;
}
function schedule(db, who, row, day) {
  check(day >= paris(), 'Choisis une date à partir d’aujourd’hui.');
  const evidence = row.source || row.id;
  const prior = db
    .prepare(
      "SELECT * FROM tasks WHERE avatar=? AND evidence=? AND (planKey LIKE 'video/%' OR planKey LIKE 'creative/%') AND status='open'"
    )
    .get(who, evidence);
  if (prior) {
    if (prior.day !== day) {
      check(!prior.locked, 'Cette tâche est verrouillée.', 409);
      db.prepare(
        'UPDATE tasks SET day=?,position=(SELECT COALESCE(max(position),0)+1 FROM tasks WHERE day=?) WHERE id=?'
      ).run(day, day, prior.id);
      record(db, prior.id, paris(), 'edit', prior.day + ' → ' + day);
    }
    return prior.id;
  }
  return addTask(db, { avatar: who, title: ('Adapter · ' + row.title).slice(0, 160), minutes: 20 }, day, {
    key: (row.source ? 'video/' : 'creative/') + evidence + '/' + id(),
    evidence,
    reason: 'Inspiration · ' + row.url,
    action: row.source ? 'studio' : 'tracking',
    deliverable: 'Un contenu original adapté à ton public',
  });
}

function media(raw, kind) {
  const u = new URL(raw);
  if (
    kind === 'ad' &&
    /^(www\.)?facebook\.com$/.test(u.hostname) &&
    /^\/ads\/library\/?$/.test(u.pathname) &&
    /^\d+$/.test(u.searchParams.get('id') || '')
  ) {
    return { platform: 'Meta', url: 'https://www.facebook.com/ads/library/?id=' + u.searchParams.get('id') };
  }
  return social(raw);
}
function logReading(db, row, edit) {
  const previous = JSON.parse(row.details);
  const fields = { ...previous, ...edit.details };
  if (row.kind === 'ad' && edit.details.status) fields.statusChecked = paris();
  check(
    (!fields.start || fields.start <= paris()) && (!fields.end || fields.end <= paris()),
    'Une observation de diffusion doit être passée ou datée du jour.'
  );
  check(!fields.end || !fields.start || fields.end >= fields.start, 'La fin précède le début de diffusion.');
  check(!(fields.status === 'active' && fields.end), 'Retire la date de fin pour une annonce active.');
  const changed = Object.fromEntries(
    Object.keys(edit.details)
      .filter((k) => fields[k] !== previous[k] && k !== 'review')
      .map((k) => [k, fields[k]])
  );
  const title = edit.title || row.title;
  if (title !== row.title) changed.title = title;
  db.prepare('UPDATE creatives SET title=?,thumb=?,details=? WHERE id=?').run(
    title,
    edit.thumb ?? row.thumb,
    JSON.stringify(fields),
    row.id
  );
  if (
    edit.action === 'save' ||
    Object.keys(changed).length ||
    Object.keys(edit.numbers).length ||
    edit.details.review ||
    previous.statusChecked !== fields.statusChecked
  ) {
    db.prepare('INSERT INTO readings VALUES(?,?,?)').run(
      row.id,
      now(),
      JSON.stringify({
        ...edit.numbers,
        origin: edit.origin,
        changes: changed,
        review: !!edit.details.review,
      })
    );
  }
}
export function track(db, raw) {
  const who = key.parse(raw.avatar);
  avatar(db, who);
  const d = input.parse(raw);
  if (d.competitor) checkCompetitor(db, d.competitor, who);
  if (d.action === 'brand') {
    let competitor = d.competitor;
    if (!competitor) {
      const normalized = social(d.url, true).url;
      check(
        !db.prepare('SELECT id FROM competitors WHERE avatar=? AND url=?').get(who, normalized),
        'Ce compte est déjà suivi pour cet avatar.',
        409
      );
      follow(db, {
        avatar: who,
        url: normalized,
        name: d.name || new URL(normalized).pathname.slice(1, 101),
      });
      competitor = db.prepare('SELECT id FROM competitors WHERE avatar=? AND url=?').get(who, normalized).id;
    } else if (d.name) db.prepare('UPDATE competitors SET name=? WHERE id=?').run(d.name, competitor);
    const last = db
      .prepare('SELECT data FROM brand_log WHERE competitor=? ORDER BY rowid DESC LIMIT 1')
      .get(competitor);
    const previous = JSON.parse(last?.data || '{}');
    if (previous.unverified && d.url) {
      const profile = social(d.url, true);
      const prior = db.prepare('SELECT url FROM competitors WHERE id=?').get(competitor);
      if (profile.url !== prior.url) {
        check(!db.prepare('SELECT 1 FROM competitors WHERE avatar=? AND lower(url)=lower(?) AND id<>?')
          .get(who, profile.url, competitor), 'Ce compte est déjà suivi pour cet avatar.', 409);
        check(!db.prepare('SELECT 1 FROM sources WHERE competitor=? UNION SELECT 1 FROM snapshots WHERE competitor=?')
          .get(competitor, competitor), 'Ce profil est déjà associé à des sources ou des relevés.', 409);
        db.prepare('UPDATE competitors SET platform=?,url=? WHERE id=?')
          .run(profile.platform, profile.url, competitor);
      }
    }
    const info = { market: 'États-Unis', ...previous, ...d.brand };
    if (info.unverified) check(!info.watch, 'Confirme le compte avant de lancer son suivi.');
    db.prepare('INSERT INTO brand_log VALUES(?,?,?)').run(competitor, now(), JSON.stringify(info));
    return { competitor };
  }
  if (d.action === 'page') {
    const { url, ...data } = d.page;
    db.prepare('INSERT INTO destinations VALUES(?,?,?,?)').run(
      d.competitor,
      now(),
      url,
      JSON.stringify(data)
    );
    return { url };
  }
  if (d.action === 'plan')
    return { tasks: [...new Set(d.ids)].map((k) => schedule(db, who, readCreative(db, who, k), d.day)) };
  if (d.action === 'forget') {
    const row = readCreative(db, who, d.id);
    check(
      row.source || !db.prepare('SELECT 1 FROM tasks WHERE evidence=?').get(row.id),
      'Ce contenu est déjà planifié.',
      409
    );
    db.prepare('DELETE FROM creatives WHERE id=?').run(row.id);
    return { ok: true };
  }
  if (d.action === 'update') {
    const existing = readCreative(db, who, d.id);
    if (d.origin === 'Mac' && existing.source && raw.transcript) {
      const speech = str(20000).min(1).parse(raw.transcript);
      db.prepare('UPDATE sources SET transcript=? WHERE id=? AND avatar=? AND transcript IS NULL').run(
        speech,
        existing.source,
        who
      );
    }
    logReading(db, existing, d);
    return { id: d.id };
  }
  const link = media(d.url, d.kind);
  const prior = db
    .prepare('SELECT * FROM creatives WHERE avatar=? AND url=? AND kind=?')
    .get(who, link.url, d.kind);
  if (prior) {
    check(
      !d.competitor || prior.competitor === d.competitor,
      'Ce lien est déjà associé à une autre sélection.',
      409
    );
    check(d.day, 'Ce lien est déjà suivi. Ouvre sa fiche pour le mettre à jour.', 409);
    return { id: prior.id, task: schedule(db, who, prior, d.day) };
  }
  const title =
    d.title ||
    link.platform +
      ' · ' +
      (new URL(link.url).searchParams.get('id') || link.url.split('/').pop()).slice(-40);
  let source = null;
  if (link.platform !== 'Meta') {
    const c = db.prepare('SELECT platform FROM competitors WHERE id=?').get(d.competitor || null);
    const match = c?.platform === link.platform ? d.competitor : null;
    source =
      db
        .prepare(
          'SELECT id FROM sources WHERE avatar=? AND url=? AND competitor IS ? ORDER BY consentAt DESC LIMIT 1'
        )
        .get(who, link.url, match)?.id ||
      addSource(db, { avatar: who, url: link.url, title, competitor: match || '' });
  }
  const identifier = id();
  db.prepare('INSERT INTO creatives VALUES(?,?,?,?,?,?,?,?,?,?)').run(
    identifier,
    who,
    d.competitor || null,
    source,
    link.url,
    d.kind,
    title,
    '',
    now(),
    '{}'
  );
  const row = readCreative(db, who, identifier);
  logReading(db, row, d);
  return { id: identifier, task: d.day ? schedule(db, who, row, d.day) : undefined };
}

export const hasForeplay = (env = process.env) => !!env.FOREPLAY_API_KEY && env.FOREPLAY_ENABLED === 'true';
export function trackingState(db) {
  const all = (sql) => db.prepare(sql).all();
  const history = (table) =>
    all('SELECT * FROM ' + table + ' ORDER BY rowid DESC').map(({ data, ...rest }) => ({
      ...rest,
      ...JSON.parse(data),
    }));
  const readings = Map.groupBy(history('readings'), (r) => r.creative);
  const items = all('SELECT * FROM creatives ORDER BY rowid DESC').map(({ details, ...row }) => {
    const log = readings.get(row.id) || [];
    const item = { ...row, ...JSON.parse(details), log };
    for (const field of ['views', 'likes', 'comments', 'shares']) {
      const [last, prior] = log.filter((r) => r[field] != null);
      item[field] = last?.[field] ?? null;
      if (prior) item[field + 'Change'] = last[field] - prior[field];
    }
    const complete = log.find((r) => r.views > 0 && r.likes != null && r.comments != null);
    if (complete) item.rate = (100 * (complete.likes + complete.comments)) / complete.views;
    return item;
  });
  // Use only other observations from the same account, kind and platform.
  const groups = Map.groupBy(
    items.filter((x) => x.competitor && x.views != null),
    (x) => JSON.stringify([x.competitor, x.kind, new URL(x.url).hostname])
  );
  for (const rows of groups.values()) {
    if (rows.length < 4) continue;
    const values = rows.map((x) => x.views).sort((a, b) => a - b);
    for (const row of rows) {
      const rest = values.slice();
      rest.splice(rest.indexOf(row.views), 1);
      const median = (rest[Math.floor(rest.length / 2)] + rest[Math.floor((rest.length - 1) / 2)]) / 2;
      if (median > 0) row.relative = row.views / median;
    }
  }
  return { items, brands: history('brand_log'), pages: history('destinations'), foreplay: hasForeplay() };
}

// Both operations are metered. No background calls, no implicit collection or retries.
export async function foreplay(db, raw, env = process.env, fetcher = fetch) {
  check(hasForeplay(env) && raw.approved === true, 'Autorisation Foreplay requise.', 403);
  const search = z.enum(['search', 'ads']).parse(raw.mode) === 'search';
  const params = search
    ? { query: str(100).min(1).parse(raw.query), limit: 8 }
    : { page_id: str(30).regex(/^\d+$/).parse(raw.pageId), limit: 10 };
  const endpoint = search ? 'discovery/brands' : 'brand/getAdsByPageId';
  const res = await fetcher(
    'https://public.api.foreplay.co/api/' + endpoint + '?' + new URLSearchParams(params),
    {
      headers: { Authorization: env.FOREPLAY_API_KEY },
      redirect: 'error',
      signal: AbortSignal.timeout(15000),
    }
  );
  check(res.ok, 'Foreplay indisponible. Vérifie l’accès et le quota.', 502);
  const { data } = await res.json();
  check(Array.isArray(data), 'Réponse Foreplay invalide.', 502);
  const safe = (value) => (url.safeParse(value).success ? value : '');
  const trim = (v, n = 160) =>
    String(v || '')
      .trim()
      .slice(0, n);
  if (search)
    return data
      .slice(0, 8)
      .filter((v) => /^\d+$/.test(v.ad_library_id))
      .map((v) => ({
        pageId: String(v.ad_library_id),
        name: trim(v.name, 100),
        website: safe(v.url),
        count: v.ads_count,
      }));
  return data
    .slice(0, 10)
    .filter((v) => /^\d+$/.test(v.ad_id))
    .map((v) => {
      const stamp = Number(v.started_running);
      const start = stamp > 0 ? new Date(stamp < 1e11 ? stamp * 1000 : stamp) : null;
      const hook = trim(v.full_transcription, 500).split(/(?<=[.!?])\s/)[0];
      return {
        url: 'https://www.facebook.com/ads/library/?id=' + v.ad_id,
        title: trim(v.headline || v.description || v.name),
        thumb: safe(v.thumbnail || v.image),
        details: {
          start: start && Number.isFinite(+start) ? start.toISOString().slice(0, 10) : '',
          status: v.live === true ? 'active' : v.live === false ? 'ended' : 'unknown',
          hook,
          format: trim(v.display_format, 60),
          landing: safe(v.link_url),
          cta: trim(v.cta_title),
        },
      };
    });
}

// Editorial leads are observations, not live lookups or verified ad runs.
// Preserve external archive URLs without sending them to the media retriever.
export function importLeads(db, who, leads) {
  const handles = new Map();
  for (const lead of leads) {
    const candidate = social('https://instagram.com/' + lead.handle, true).url;
    // Reuse a profile on a different platform only if its name and handle both match.
    const matched =
      db.prepare('SELECT id FROM competitors WHERE avatar=? AND lower(url)=lower(?)').get(who, candidate) ||
      db
        .prepare('SELECT id,url FROM competitors WHERE avatar=? AND name=? COLLATE NOCASE')
        .all(who, lead.name)
        .find(
          (row) => new URL(row.url).pathname.replace(/^\/@?/, '').toLowerCase() === lead.handle.toLowerCase()
        );
    const competitor =
      matched?.id ||
      track(db, {
        action: 'brand',
        avatar: who,
        name: lead.name,
        url: candidate,
        brand: {
          style: lead.branding,
          website: lead.website || '',
          research: lead.notes,
          market: '',
          origin: 'Manuel',
          unverified: true,
          watch: false,
        },
      }).competitor;
    handles.set(lead.handle, competitor);
    for (const entry of lead.items) {
      const kind = entry.kind === 'ads' ? 'ad' : 'organic';
      const link = url.min(1).parse(entry.url);
      const fields = details.parse({
        format: entry.format,
        hook: entry.hook,
        cta: entry.cta,
        published: entry.published,
        notes: entry.notes || '',
        status: 'unknown',
      });
      const snapshot = {
        ...fields,
        archive: entry.source,
        archiveStatus: entry.status,
        observedUntil: entry.until,
      };
      const key = id();
      const inserted = db
        .prepare(
          `INSERT INTO creatives VALUES(?,?,?,NULL,?,?,?,'',?,?)
        ON CONFLICT(avatar,url,kind) DO NOTHING`
        )
        .run(key, who, competitor, link, kind, entry.title, now(), JSON.stringify(snapshot));
      if (inserted.changes)
        db.prepare('INSERT INTO readings VALUES(?,?,?)').run(
          key,
          now(),
          JSON.stringify({ origin: 'Piste à vérifier', changes: { title: entry.title } })
        );
    }
  }
  return handles;
}
