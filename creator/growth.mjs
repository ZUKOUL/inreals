import { z } from 'zod';
import { check, id, now } from './db.mjs';
import { avatar, checkCompetitor, social } from './library.mjs';

const count = z.number().int().min(0).max(1e12);
const snapshot = z.strictObject({
  avatar: z.string(),
  competitor: z.string().optional(),
  url: z.string().max(1000),
  published: z.iso.datetime(),
  hours: z.union([z.literal(24), z.literal(168), z.literal(240), z.literal(720)]),
  views: count,
  likes: count.nullish(),
  sales: count.nullish(),
});
export function capture(db, data) {
  const s = snapshot.parse(data);
  avatar(db, s.avatar);
  const { url, platform } = social(s.url);
  checkCompetitor(db, s.competitor, s.avatar, platform);
  check(!s.competitor || s.sales == null, 'Les ventes des concurrents restent inconnues.');
  const observed = new Date(Date.parse(s.published) + s.hours * 3600000);
  check(observed.getTime() <= Date.now(), 'Cette fenêtre de mesure n’est pas encore écoulée.');
  const prior = db.prepare('SELECT * FROM snapshots WHERE avatar=? AND url=?').get(s.avatar, url);
  check(
    !prior ||
      (prior.competitor === (s.competitor || null) &&
        Date.parse(prior.published) === Date.parse(s.published)),
    'Auteur ou date de publication incohérente avec le relevé précédent.'
  );
  db.prepare('INSERT INTO snapshots VALUES (?,?,?,?,?,?,?,?,?,?,?,?)').run(
    id(),
    s.avatar,
    s.competitor || null,
    platform,
    url,
    s.published,
    observed.toISOString(),
    s.hours,
    s.views,
    s.likes ?? null,
    s.sales ?? null,
    now()
  );
}
export function signals(rows) {
  return rows.map((s) => {
    const author = rows.filter(
      (r) => r.platform === s.platform && r.avatar === s.avatar && r.competitor === s.competitor
    );
    const views = author
      .filter((r) => r.hours === s.hours && r.url !== s.url)
      .map((r) => r.views)
      .sort((a, b) => a - b);
    const n = views.length;
    const median = n >= 3 ? (views[Math.floor(n / 2)] + views[Math.floor((n - 1) / 2)]) / 2 : null;
    const ratio = median ? s.views / median : null;
    const prev = author
      .filter((r) => r.url === s.url && r.hours < s.hours)
      .sort((a, b) => b.hours - a.hours)[0];
    const perHour = prev ? (s.views - prev.views) / (s.hours - prev.hours) : null;
    const suggestion =
      ratio >= 3
        ? 'Tester une autre accroche en gardant la durée, le sujet et le décor. Les vues dépassent 3 fois la médiane, sans preuve de causalité.'
        : null;
    return { ...s, n, median, ratio, perHour, suggestion };
  });
}
