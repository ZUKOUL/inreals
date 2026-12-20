// Read-only demonstration. All currency amounts are integer EUR cents.
const dayMs = 86400000;
const day = (time) => new Date(time).toISOString().slice(0, 10);
const sum = (values) => values.reduce((n, x) => n + x, 0);
function randomFor(key) {
  let x = 2166136261;
  for (const c of key) x = Math.imul(x ^ c.charCodeAt(0), 16777619);
  return () => {
    x = (Math.imul(x, 1664525) + 1013904223) >>> 0;
    return x / 4294967296;
  };
}
function split(total, weights) {
  const size = sum(weights) || 1;
  let previous = 0,
    running = 0;
  return weights.map((w) => {
    running += w;
    const target = Math.round((total * running) / size);
    const value = target - previous;
    previous = target;
    return value;
  });
}
function grouped(rows, key, amount = () => 1) {
  const values = new Map();
  for (const row of rows) values.set(key(row), (values.get(key(row)) || 0) + amount(row));
  return [...values].map(([label, value]) => ({ label, value })).sort((a, b) => b.value - a.value);
}
const keys = [
  'gross',
  'refunds',
  'card',
  'ads',
  'orders',
  'returns',
  'buyers',
  'visitors',
  'views',
  'checkouts',
  'disputes',
  'lost',
  'base',
];
const empty = (label) => ({ label, ...Object.fromEntries(keys.map((k) => [k, 0])) });
const add = (target, part) => {
  for (const k of keys) target[k] += part[k];
};
function finish(point) {
  point.expense = point.refunds + point.ads + point.card;
  point.profit = point.gross - point.expense;
  point.refundRate = point.orders ? (100 * point.returns) / point.orders : 0;
  point.churn = point.base ? (100 * point.lost) / point.base : 0;
  return point;
}
function simulatedTraffic(random) {
  const visitors = 55 + Math.floor(random() * 170);
  const [direct_visitors, social_visitors, email_visitors, search_visitors] = split(
    visitors,
    [27, 43, 12, 18]
  );
  return {
    visitors,
    page_views: Math.round(visitors * (0.46 + 0.33 * random())),
    checkouts: Math.round(visitors * (0.04 + random() * 0.07)),
    direct_visitors,
    social_visitors,
    email_visitors,
    search_visitors,
  };
}
function sampleSales(date, products, random) {
  const sources = ['Direct', 'Instagram', 'TikTok', 'Google', 'Email', 'YouTube', 'Affiliate'];
  return Array.from({ length: 3 + Math.floor(random() * 6) }, (_, index) => {
    const product = products[Math.floor(random() * products.length)];
    const time = new Date(Date.parse(date) + (7 + random() * 15) * 3600000).toISOString();
    return {
      product_id: product.id,
      product_name: product.name,
      customer_id: date + '-' + index,
      amount_cents: product.price_cents,
      created_at: time,
      first_at: time,
      country: ['France', 'Canada', 'Belgique', 'Suisse'][Math.floor(random() * 4)],
      source: sources[Math.floor(random() * sources.length)],
      status: random() < 0.04 ? 'refunded' : 'paid',
    };
  });
}
function demoSales(db, start, end) {
  return db
    .prepare(
      `SELECT product_name,product_id,amount_cents,status,source,country,created_at,customer_id,
    (SELECT min(first.created_at) FROM orders first WHERE first.customer_id=o.customer_id AND first.is_synthetic=1
      AND first.status IN ('paid','refunded')) AS first_at
    FROM orders o WHERE is_synthetic=1 AND status IN ('paid','refunded') AND created_at BETWEEN ? AND ? ORDER BY created_at`
    )
    .all(start + 'T00:00:00.000Z', end + 'T23:59:59.999Z');
}
// An older installation can predate today's demo. Prefer a complete weekday from
// the last eight recorded weeks over inventing a basket and traffic numbers.
function weekdaySamples(db, last) {
  if (!last) return new Map();
  const start = day(Date.parse(last) - 55 * dayMs);
  const sales = demoSales(db, start, last);
  const dates = Map.groupBy(sales, (r) => r.created_at.slice(0, 10));
  const traffic = db
    .prepare('SELECT * FROM daily_analytics WHERE is_synthetic=1 AND date BETWEEN ? AND ? ORDER BY date')
    .all(start, last);
  const rows = traffic
    .filter((v) => dates.has(v.date))
    .map((visit) => ({ visit, sales: dates.get(visit.date) }));
  return Map.groupBy(rows, (row) => new Date(row.visit.date).getUTCDay());
}
// Only this server-derived range can span more than 366 days.
export function historyRange(db, end) {
  const { start } = db
    .prepare(
      `
    SELECT coalesce(min(day), ?) AS start FROM (
      SELECT date AS day FROM daily_analytics WHERE is_synthetic=1
      UNION ALL
      SELECT substr(created_at,1,10) FROM orders
      WHERE is_synthetic=1 AND status IN ('paid','refunded')
    ) WHERE day BETWEEN '2000-01-01' AND ? AND date(day)=day
  `
    )
    .get(end, end);
  return { key: 'all', start, end, days: 1 + (Date.parse(end) - Date.parse(start)) / dayMs };
}
export function statistics(db, range, productId = '') {
  const products = db
    .prepare('SELECT id,name,price_cents FROM products WHERE is_synthetic=1 ORDER BY id')
    .all();
  const index = products.findIndex((p) => p.id === productId);
  if (productId && index < 0) return null;
  const sales = demoSales(db, range.start, range.end);
  const visits = db
    .prepare('SELECT * FROM daily_analytics WHERE is_synthetic=1 AND date BETWEEN ? AND ?')
    .all(range.start, range.end);
  const last = db.prepare('SELECT max(date) last FROM daily_analytics WHERE is_synthetic=1').get().last;
  const samples = last && last < range.end ? weekdaySamples(db, last) : new Map();
  const traffic = new Map(visits.map((v) => [v.date, v]));
  const orders = Map.groupBy(sales, (r) => r.created_at.slice(0, 10));
  const points = [],
    all = [],
    channels = [0, 0, 0, 0],
    devices = [0, 0, 0],
    pages = new Map();
  let filledDays = 0,
    recorded = 0;
  const daily = range.days > 1;
  // Distinct buyers are not additive across hours, days or products.
  const periodCustomers = new Set();
  for (let i = 0; i < range.days; i++) {
    const date = day(Date.parse(range.start) + i * dayMs);
    const random = randomFor(date);
    const fill = products.length > 0 && (!last || date > last) && !traffic.has(date) && !orders.has(date);
    if (fill) filledDays++;
    const candidates = fill ? samples.get(new Date(date).getUTCDay()) : null;
    const sample = candidates?.[Math.floor(random() * candidates.length)];
    const rows =
      orders.get(date) ||
      sample?.sales.map((s) => ({
        ...s,
        created_at: date + s.created_at.slice(10),
        first_at: s.first_at === s.created_at ? date + s.created_at.slice(10) : null,
      })) ||
      (fill ? sampleSales(date, products, random) : []);
    const selected = productId ? rows.filter((r) => r.product_id === productId) : rows;
    if (!fill) recorded += selected.length;
    all.push(...selected);
    const visit = traffic.get(date) || sample?.visit || (fill ? simulatedTraffic(random) : null);
    const weights = products.map((p) => 1 + rows.filter((r) => r.product_id === p.id).length);
    const part = (value) => (productId ? split(value || 0, weights)[index] : value || 0);
    const hourlyWeights = Array.from(
      { length: 24 },
      (_, h) => (h > 6 && h < 23 ? 1 : 0.13) * (0.4 + random())
    );
    const current = Array.from({ length: 24 }, (_, h) =>
      empty(date + 'T' + String(h).padStart(2, '0') + ':00:00Z')
    );
    const intervalCustomers = Array.from({ length: daily ? 1 : 24 }, () => new Set());
    for (const order of selected) {
      const hour = Number(order.created_at.slice(11, 13));
      const bucket = current[hour];
      if (order.customer_id != null && order.customer_id !== '') {
        intervalCustomers[daily ? 0 : hour].add(order.customer_id);
        periodCustomers.add(order.customer_id);
      }
      bucket.gross += order.amount_cents;
      bucket.orders++;
      if (order.status === 'refunded') {
        bucket.returns++;
        bucket.refunds += order.amount_cents;
      }
      if (order.first_at === order.created_at) bucket.buyers++;
    }
    const recordedVisit = visit || {};
    const visitors = part(recordedVisit.visitors);
    for (const [name, value] of Object.entries({
      visitors,
      views: part(recordedVisit.page_views),
      checkouts: part(recordedVisit.checkouts),
    })) {
      split(value, hourlyWeights).forEach((amount, h) => (current[h][name] = amount));
    }
    const sources = ['direct', 'social', 'email', 'search'].map(
      (name) => recordedVisit[name + '_visitors'] || 0
    );
    split(visitors, sources).forEach((n, j) => (channels[j] += n));
    split(visitors, [62 + random() * 10, 20 + random() * 10, 5]).forEach((n, j) => (devices[j] += n));
    split(recordedVisit.page_views || 0, weights).forEach((n, j) => {
      if (!productId || index === j) pages.set(products[j].name, (pages.get(products[j].name) || 0) + n);
    });
    // These dimensions aren't measured by Shopway. Keep them deterministic across filters and reloads.
    let members = 0,
      mrr = 0;
    for (const product of products) {
      if (productId && product.id !== productId) continue;
      if (!visit && !rows.length) continue;
      const draw = randomFor(date + product.id);
      const volume = sum(rows.filter((r) => r.product_id === product.id).map((r) => r.amount_cents));
      current[8 + Math.floor(draw() * 12)].card += Math.round(volume * (0.018 + draw() * 0.035));
      current[7 + Math.floor(draw() * 11)].ads += Math.round(volume * (0.043 + draw() * 0.12));
      const phase = Date.parse(date) / dayMs / 24 + randomFor(product.id)() * 5;
      const count = Math.round(24 + Math.sin(phase) * 5 + draw() * 3);
      members += count;
      mrr += count * 1990;
      current[12].lost += draw() < 0.16 ? 1 : 0;
      current[10 + Math.floor(draw() * 10)].disputes += volume && draw() < 0.07 ? 1 : 0;
    }
    const aggregate = empty(date);
    current.forEach((point, h) => {
      point.members = members;
      point.mrr = mrr;
      add(aggregate, point);
      point.base = members + point.lost;
      if (!daily) {
        point.customers = intervalCustomers[h].size;
        points.push(finish(point));
      }
    });
    aggregate.base = members + aggregate.lost;
    aggregate.mrr = mrr;
    aggregate.members = members;
    if (daily) {
      aggregate.customers = intervalCustomers[0].size;
      points.push(finish(aggregate));
    }
  }
  const totals = empty('Total');
  for (const point of points) add(totals, point);
  totals.customers = periodCustomers.size;
  totals.mrr = points.at(-1).mrr;
  totals.members = points.at(-1).members;
  totals.base = points[0].members + totals.lost;
  finish(totals);
  const pairs = (labels, values) =>
    labels.map((label, j) => ({ label, value: values[j] })).sort((a, b) => b.value - a.value);
  const gross = (x) => x.amount_cents;
  const sourceRevenue = grouped(all, (x) => x.source, gross);
  return {
    products: products.map(({ id, name }) => ({ id, name })),
    range,
    productId,
    points,
    totals,
    recorded,
    filledDays,
    sourceRevenue,
    countries: grouped(all, (x) => x.country),
    productRevenue: grouped(all, (x) => x.product_name, gross),
    accounts: grouped(
      all,
      (x) => (x.source === 'Affiliate' ? 'Partenaires' : 'Boutique principale'),
      gross
    ),
    sources: pairs(['Direct', 'Réseaux sociaux', 'E-mail', 'Recherche'], channels),
    devices: pairs(['Mobile', 'Ordinateur', 'Tablette'], devices),
    pages: pairs([...pages.keys()], [...pages.values()]),
    events: all
      .sort((a, b) => b.created_at.localeCompare(a.created_at))
      .slice(0, 100)
      .map((row) => ({
        date: row.created_at,
        product: row.product_name,
        source: row.source,
        amount: row.amount_cents,
        status: row.status,
      })),
  };
}
