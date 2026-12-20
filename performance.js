'use strict';
window.shopwayPerformance = function ({
  request,
  esc,
  setContent,
  selectDesign,
  searchMenu,
  icon: symbol,
}) {
  const icon = (name) => symbol(name, 'lp-icon');
  const day = 86400000,
    iso = (ms) => new Date(ms).toISOString().slice(0, 10);
  const shift = (date, n) => iso(Date.parse(date) + n * day);
  const today = iso(Date.now());
  const base = new Date(today);
  const first = iso(Date.UTC(base.getUTCFullYear(), base.getUTCMonth() - 11, 1));
  const duration = ({ start, end }) => 1 + (Date.parse(end) - Date.parse(start)) / day;
  const formatter = (options) => new Intl.DateTimeFormat('fr-FR', { timeZone: 'UTC', ...options });
  const dateFormat = formatter({ day: 'numeric', month: 'short', year: 'numeric' });
  const shortDate = formatter({ day: 'numeric', month: 'short' });
  const numericDate = formatter({ day: '2-digit', month: '2-digit', year: '2-digit' });
  const monthFormat = formatter({ month: 'short' });
  const dateLabel = (label) => dateFormat.format(new Date(label));
  const rangeLabel = (range) => dateFormat.formatRange(new Date(range.start), new Date(range.end));
  const num = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 0 });
  const dec = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 2 });
  const percent = (n) => dec.format(n) + ' %';
  const euros = (n) => num.format(n / 100) + ' €';
  const exact = (n) => dec.format(n / 100) + ' €';
  const definitions = {
    gross: ['Chiffre d’affaires', euros, 'Montant brut des commandes payées, remboursements inclus.'],
    profit: [
      'Bénéfice net',
      euros,
      'Chiffre d’affaires moins les remboursements, les frais de carte et les dépenses publicitaires simulées.',
    ],
    conversion: [
      'Taux de conversion',
      percent,
      'Nombre de commandes pour 100 visiteurs. Les visites par produit sont estimées.',
    ],
    buyers: [
      'Nouveaux clients',
      (n) => num.format(n),
      'Clients qui ont effectué leur premier achat dans la boutique pendant la période.',
    ],
  };
  const metric = (point, key) =>
    key === 'conversion' ? (point.visitors ? (point.orders * 100) / point.visitors : null) : point[key];
  function preset(key) {
    if (key === 'yesterday') return { start: shift(today, -1), end: shift(today, -1) };
    if (key === 'year') return { start: first, end: today };
    if (key === 'quarter' || key === 'month') {
      const offset = key === 'quarter' ? 2 : 0;
      return { start: iso(Date.UTC(base.getUTCFullYear(), base.getUTCMonth() - offset, 1)), end: today };
    }
    return { start: shift(today, 1 - Number(key)), end: today };
  }
  let range = preset('year'),
    period = 'year',
    product = '',
    current,
    previous,
    revision = 0;
  const priorRange = () => {
    if (period !== 'year')
      return { start: shift(range.start, -duration(range)), end: shift(range.start, -1) };
    const yearBefore = (date) => {
      const d = new Date(date);
      d.setUTCFullYear(d.getUTCFullYear() - 1);
      if (d.getUTCMonth() !== new Date(date).getUTCMonth()) d.setUTCDate(0);
      return iso(d);
    };
    return { start: yearBefore(range.start), end: yearBefore(range.end) };
  };
  const unitLabels = { hour: 'Heure', day: 'Jour', week: 'Semaine', month: 'Mois' };
  const units = () =>
    duration(range) === 1
      ? ['hour']
      : ['day', ...(duration(range) > 7 ? ['week'] : []), ...(duration(range) > 31 ? ['month'] : [])];
  const defaultUnit = () => (duration(range) > 70 ? 'week' : units()[0]);
  let flowUnit = defaultUnit(),
    trendPeriod = 'current';
  const disabled = new Set();
  const controllers = new Map();
  const shell = document.querySelector('.ws-app');
  const topbar = shell.querySelector('.ws-topbar');
  const header = document.createElement('div');
  header.className = 'lp-bar';
  header.innerHTML = `<div class="lp-crumb"><button type="button" data-nav="home">${icon('grid')}<span>Espace</span></button>${icon('chevron-right')}<button type="button" data-lp="design" aria-haspopup="dialog" title="Changer de présentation">Dashboard ${icon('chevron-down')}</button></div>
 <button type="button" data-lp="search" aria-label="Rechercher dans Shopway">${icon('search')}<span>Rechercher</span></button>
 <button type="button" data-lp="events" aria-label="Derniers paiements" title="Derniers paiements">${icon('bell')}</button>`;
  topbar.querySelector('.ws-top-actions').before(header);
  setContent(
    '<div class="lp-page"><div class="lp-body"></div><dialog class="lp-dialog" aria-labelledby="lp-title"></dialog></div>'
  );
  const page = shell.querySelector('.lp-page'),
    body = page.querySelector('.lp-body'),
    dialog = page.querySelector('dialog');
  const observer = new ResizeObserver((entries) => {
    for (const { target } of entries) controllers.get(target)?.redraw();
  });
  const resetCharts = () => {
    observer.disconnect();
    controllers.clear();
  };
  const get = (dates) => request('/api/dashboard/statistics?' + new URLSearchParams({ ...dates, product }));
  async function load(refocus) {
    const token = ++revision;
    current = previous = null;
    header.querySelector('[data-lp=events]').disabled = true;
    resetCharts();
    body.inert = true;
    body.setAttribute('aria-busy', 'true');
    if (!body.querySelector('.lp-chart'))
      body.innerHTML = '<div class="lp-message" role="status">Chargement des performances…</div>';
    try {
      const data =
        period === 'all'
          ? [await get({ range: 'all' }), null]
          : await Promise.all([get(range), get(priorRange())]);
      if (token !== revision) return;
      [current, previous] = data;
      range = { start: current.range.start, end: current.range.end };
      header.querySelector('[data-lp=events]').disabled = false;
      trendPeriod = 'current';
      flowUnit = defaultUnit();
      disabled.clear();
      render();
    } catch (error) {
      if (token !== revision) return;
      body.innerHTML = `<div class="lp-message" role="alert">Chargement impossible. ${esc(error.message)}<button data-lp="retry">Réessayer</button><button data-lp="reset">Réinitialiser les filtres</button></div>`;
    } finally {
      if (token === revision) {
        body.inert = false;
        body.removeAttribute('aria-busy');
        if (refocus) body.querySelector(refocus)?.focus({ preventScroll: true });
      }
    }
  }
  // Aggregate additive measures by display interval.
  function buckets(data, unit) {
    const grouped = [];
    data.points.forEach((point, i) => {
      const id =
        unit === 'month' ? point.label.slice(0, 7) : unit === 'week' ? Math.floor(i / 7) : point.label;
      let item = grouped.at(-1);
      if (item?.id !== id) {
        item = {
          id,
          start: point.label,
          gross: 0,
          expense: 0,
        };
        grouped.push(item);
      }
      item.end = point.label;
      for (const key of ['gross', 'expense']) item[key] += point[key];
    });
    return grouped;
  }
  // Take one reading a week, always ending with the last day in the filter.
  // Never extrapolate a partial month or read outside the selected period.
  function rollingSales(points) {
    const windows = [];
    for (let i = points.length - 1; i >= 27; i -= 7) {
      const gross = points.slice(i - 27, i + 1).reduce((sum, p) => sum + p.gross, 0);
      windows.unshift({ start: points[i].label, end: points[i].label, gross });
    }
    return windows;
  }
  function pointLabel(p, unit) {
    const d = new Date(p.start);
    if (unit === 'hour') return d.getUTCHours() + ' h UTC';
    if (unit === 'month') return monthFormat.format(d) + ' ' + d.getUTCFullYear();
    if (unit === 'week' && p.start !== p.end) return rangeLabel(p);
    return dateLabel(p.start);
  }
  function sources() {
    const rows = [
      { label: 'Réseaux sociaux', value: 0 },
      { label: 'Direct et recherche', value: 0 },
      { label: 'Autres canaux', value: 0 },
    ];
    for (const entry of current.sourceRevenue) {
      const index = /^(Instagram|TikTok|Discord|Twitch|YouTube|Facebook)$/i.test(entry.label)
        ? 0
        : /^(Direct|Google|Search)$/i.test(entry.label)
          ? 1
          : 2;
      rows[index].value += entry.value;
    }
    return rows;
  }
  const buyerRows = [12, 10, 8, 4, 2, 1];
  const buyerCells = buyerRows.reduce((total, width) => total + width, 0);
  // Use the same intervals in each miniature and its history. Normalise unequal day counts.
  function miniatureData(key) {
    const points = current.points;
    const count = Math.min(key === 'buyers' ? buyerCells : 18, points.length);
    return Array.from({ length: count }, (_, i) => {
      const slice = points.slice(
        Math.floor((i * points.length) / count),
        Math.floor(((i + 1) * points.length) / count)
      );
      const total = (field) => slice.reduce((sum, p) => sum + p[field], 0);
      const value =
        key === 'conversion'
          ? metric({ orders: total('orders'), visitors: total('visitors') }, key)
          : total(key) / slice.length;
      const start = slice[0].label,
        end = slice.at(-1).label;
      const label =
        duration(range) === 1
          ? start.slice(11, 16) + ' – ' + end.slice(11, 13) + ':59 UTC'
          : rangeLabel({ start, end });
      return { value, label };
    });
  }
  function buyerGrid(points, peak) {
    // Keep the latest interval at the bottom. Unused cells have no tooltip.
    let index = points.length - buyerCells;
    const tiles = buyerRows
      .map((width, row) =>
        Array.from({ length: width }, (_, col) => {
          const point = points[index++];
          const intensity = point && peak ? point.value / peak : 0;
          const title = point
            ? `<title>${point.label} · ${dec.format(point.value)} / ${duration(range) === 1 ? 'h' : 'jour'}</title>`
            : '';
          const opacity = point?.value ? 0.22 + 0.78 * intensity : point ? 0.9 : 0.36;
          return `<rect x="${col * 10 + 0.95}" y="${row * 10 + 0.95}" width="8.1" height="8.1" rx="2.2"
          fill="${point?.value ? 'url(#lp-ice)' : 'var(--lp-faint)'}" opacity="${opacity}">${title}</rect>`;
        }).join('')
      )
      .join('');
    return `<svg class="lp-buyers" viewBox="0 0 120 60" preserveAspectRatio="xMaxYMid meet" aria-hidden="true">
      <defs>
        <linearGradient id="lp-ice" gradientUnits="userSpaceOnUse" x1="0" y1="50" x2="105" y2="0">
          <stop stop-color="#00aeff"/><stop offset=".37" stop-color="#00bcfd"/><stop offset="1" stop-color="#b2ecff"/>
        </linearGradient>
        <linearGradient id="lp-frost" x1=".2" y1="0" x2=".8" y2="1">
          <stop stop-color="white" stop-opacity=".85"/><stop offset=".45" stop-color="white" stop-opacity=".08"/>
          <stop offset=".74" stop-color="#008cda" stop-opacity=".12"/><stop offset="1" stop-color="#edfbff" stop-opacity=".6"/>
        </linearGradient>
      </defs>
      <use class="lp-halo" href="#lp-buyer-tiles"/>
      <g id="lp-buyer-tiles" stroke="url(#lp-frost)" stroke-width="1">${tiles}</g>
    </svg>`;
  }
  function miniature(key) {
    if (!current.totals.orders && !current.totals.visitors) return '';
    const points = miniatureData(key);
    const valid = points.map((p) => p.value).filter((n) => n !== null);
    if (!valid.length) return '';
    const high = Math.max(...valid);
    const graphic =
      key === 'buyers' ? buyerGrid(points, high) : sparkline(key, points, Math.min(...valid), high);
    return `<button type="button" class="lp-mini" data-lp="history" data-key="${key}" aria-label="Historique · ${definitions[key][0]}">${graphic}</button>`;
  }
  function sparkline(key, points, low, high) {
    const gradient = 'lp-spark-' + key;
    const fill = 'url(#' + gradient + ')';
    const bars = key === 'conversion';
    let graphics = '';
    if (bars) {
      const step = 100 / points.length;
      const typical = metric(current.totals, key);
      points.forEach(({ value }, i) => {
        if (value === null) return;
        const h = high ? (value / high) * 49 : 0;
        const bright = value >= typical;
        graphics += `<rect x="${(i + 0.24) * step}" y="${53 - h}" width="${step * 0.52}" height="${h}" rx="1.5" fill="${bright ? 'currentColor' : 'var(--lp-faint)'}"/>`;
      });
    } else {
      const path = pathFor(
        points.map(({ value }, i) => ({
          x: 1 + (i * 98) / (points.length - 1),
          y: low === high ? 26 : 42 - ((value - low) / (high - low)) * 35,
        }))
      );
      graphics = `<path d="${path} V54 H1Z" fill="${fill}"/>
       <path d="${path}" fill="none" stroke="currentColor" stroke-width="1.2" stroke-linecap="round" vector-effect="non-scaling-stroke"/>`;
    }
    return `<svg viewBox="0 0 100 54" preserveAspectRatio="none" aria-hidden="true">
      <defs><linearGradient id="${gradient}" x1="0" x2="0" y1="0" y2="1">
        <stop stop-color="currentColor" stop-opacity=".42"/><stop offset=".62" stop-color="currentColor" stop-opacity=".14"/>
        <stop offset="1" stop-color="currentColor" stop-opacity="0"/>
      </linearGradient></defs>
      <g class="lp-halo">${graphics}</g>${graphics}</svg>`;
  }
  function kpi(key) {
    const [label, format] = definitions[key];
    const value = metric(current.totals, key),
      prior = previous && metric(previous.totals, key);
    const delta =
      prior && value !== null ? Math.round(((value - prior) * 1000) / Math.abs(prior)) / 10 : null;
    const note = period === 'year' ? 'sur un an' : 'vs préc.';
    const change =
      delta === null
        ? 'Sans comparaison'
        : `<span class="${delta < 0 ? 'negative' : delta > 0 ? 'positive' : ''}">${delta ? icon('arrow-up-right') : ''}${delta > 0 ? '+' : ''}${percent(delta)}</span> ${note}`;
    return `<article class="lp-kpi" data-kpi="${key}">
        <header><h2>${label}</h2><button data-lp="detail" data-key="${key}" aria-label="Détail · ${label}">${icon('ellipsis-vertical')}</button></header>
        <div class="lp-value"><div><strong>${value === null ? '—' : format(value)}</strong><div class="lp-change">${change}</div></div>
        ${miniature(key)}</div></article>`;
  }

  function volume() {
    return `<article class="lp-box lp-volume">
    <header><div><h2>Ventes par canal</h2><strong>${euros(current.totals.gross)}</strong></div>
    <button class="lp-square" data-lp="sources" aria-label="Voir les canaux de vente">${icon('ellipsis-vertical')}</button></header>
    ${sources()
      .map(({ label, value }) => {
        const pct = current.totals.gross ? (100 * value) / current.totals.gross : 0;
        return `<button data-lp="sources" class="lp-channel" title="${label} · ${percent(pct)}">
        <span>${label}<b>${euros(value)}</b></span>
        <i style="--level:${pct}%">${pct ? '<i></i>' : ''}</i></button>`;
      })
      .join('')}</article>`;
  }
  function selector(key, label, values, selected) {
    return `<label class="lp-select">${key === 'flow' ? '' : icon('calendar')}<span>${values[selected]}</span>${icon('chevron-down')}
    <select aria-label="${label}" data-lp-unit="${key}">${Object.entries(values)
      .map(([v, text]) => `<option value="${v}" ${v === selected ? 'selected' : ''}>${text}</option>`)
      .join('')}</select></label>`;
  }
  const periodName = (range) =>
    range.start.slice(0, 4) === range.end.slice(0, 4)
      ? range.start.slice(0, 4)
      : range.start.slice(2, 4) + '–' + range.end.slice(2, 4);
  const series = {
    comparison: ['Revenus', 'Clients'],
    flow: ['Entrées', 'Sorties'],
    trend: ['Ventes brutes (€)'],
  };
  const periods = {
    year: '12 derniers mois',
    1: 'Aujourd’hui',
    yesterday: 'Hier',
    7: '7 derniers jours',
    14: '14 derniers jours',
    28: '4 dernières semaines',
    30: '30 derniers jours',
    90: '90 derniers jours',
    quarter: '3 derniers mois',
    all: 'Depuis le début',
    month: 'Mois en cours',
    custom: 'Dates personnalisées',
  };
  const shortcuts = ['1', 'yesterday', '7', '28', 'quarter', 'year', 'all', 'month'];
  function toolbar() {
    const name = current.products.find((p) => p.id === product)?.name || 'Tous les produits';
    const label = rangeLabel(range);
    const compactLabel = numericDate.formatRange(new Date(range.start), new Date(range.end));
    const choices = shortcuts.includes(period) || period === 'custom' ? shortcuts : [...shortcuts, period];
    return `<div class="lp-toolbar">
      <div class="lp-range" data-period="${period}">
        <button type="button" class="lp-control" data-lp="presets" title="${periods[period]}" aria-haspopup="menu" aria-expanded="false" aria-controls="lp-presets"><span>${periods[period]}</span>${icon('chevron-down')}</button>
        <div id="lp-presets" role="menu" aria-label="Période" hidden>
          ${choices.map((key) => `<button role="menuitemradio" aria-checked="${key === period}" tabindex="-1" data-lp="preset" data-key="${key}">${icon('check')}${periods[key]}</button>`).join('')}
        </div>
        <button type="button" data-lp="calendar" class="lp-control" aria-label="Choisir les dates · ${label}" title="${label}" aria-haspopup="dialog" aria-controls="lp-dates" aria-expanded="false">${icon('calendar')}<span class="lp-full-date">${label}</span><span class="lp-short-date">${compactLabel}</span></button>
      </div>
      <label class="lp-control lp-product" title="${esc(name)}">${icon('cube')}<span>${esc(name)}</span>${icon('chevron-down')}
        <select name="product" aria-label="Produit"><option value="">Tous les produits</option>
          ${current.products.map((p) => `<option value="${esc(p.id)}" ${p.id === product ? 'selected' : ''}>${esc(p.name)}</option>`).join('')}
        </select>
      </label>
    </div>`;
  }
  function periodControls() {
    const other = period !== '30' && period !== 'year';
    const short =
      {
        custom: 'Dates',
        7: 'Semaine',
        1: 'Jour',
        yesterday: 'Hier',
        28: '4 sem.',
        quarter: '3 mois',
        all: 'Tout',
        month: 'En cours',
      }[period] || period + ' j';
    return `<div class="lp-period" role="group" aria-label="Période du dashboard">
    ${[
      ['30', 'Mois'],
      ['year', 'Année'],
    ]
      .map(
        ([key, text]) =>
          `<button type="button" data-lp="period" data-key="${key}" aria-pressed="${period === key}" title="${periods[key]}">${text}</button>`
      )
      .join('')}
    <button data-lp="dates" type="button" aria-expanded="false" aria-haspopup="dialog" aria-controls="lp-dates" aria-label="Semaine et dates au choix" class="${other ? 'lp-active' : ''}">${other ? short : ''}${icon('chevron-down')}</button>
    <div id="lp-dates" class="lp-picker" role="dialog" aria-label="Sélectionner la période" hidden></div></div>`;
  }
  function selectPeriod(key, dates, focus = '.lp-period [aria-pressed=true],.lp-period .lp-active') {
    period = key;
    if (key !== 'all') range = dates || preset(key);
    dialog.close();
    hidePicker();
    return load(focus);
  }
  function hideMenu() {
    const menu = body.querySelector('#lp-presets');
    if (!menu || menu.hidden) return;
    menu.hidden = true;
    menu.previousElementSibling.setAttribute('aria-expanded', 'false');
  }
  function toggleMenu(button) {
    const menu = button.nextElementSibling;
    if (!menu.hidden) return hideMenu();
    hidePicker();
    menu.hidden = false;
    button.setAttribute('aria-expanded', 'true');
    (menu.querySelector('[aria-checked=true]') || menu.firstElementChild).focus({ preventScroll: true });
    menu.scrollIntoView({ block: 'nearest' });
  }
  function hidePicker() {
    const picker = body.querySelector('.lp-picker');
    if (!picker || picker.hidden) return;
    picker.hidden = true;
    picker.previousElementSibling.setAttribute('aria-expanded', 'false');
  }
  function outsidePicker(e) {
    if (!e.target.closest?.('.lp-period, .lp-range')) hidePicker();
    if (!e.target.closest?.('#lp-presets,[data-lp=presets]')) hideMenu();
  }
  function escapePicker(e) {
    const menu = body.querySelector('#lp-presets:not([hidden])');
    if (menu) {
      const items = [...menu.children];
      const index = items.indexOf(e.target);
      const next = { ArrowDown: index + 1, ArrowUp: index - 1, Home: 0, End: items.length - 1 }[e.key];
      if (e.key === 'Escape' || e.key === 'Tab') {
        hideMenu();
        menu.previousElementSibling.focus({ preventScroll: true });
      } else if (next !== undefined) {
        e.preventDefault();
        items[(next + items.length) % items.length].focus();
      }
      return;
    }
    const picker = body.querySelector('.lp-picker:not([hidden])');
    if (e.key === 'Escape' && picker) {
      hidePicker();
      picker.previousElementSibling.focus({ preventScroll: true });
    }
  }
  function togglePicker(button) {
    const picker = body.querySelector('.lp-picker');
    if (!picker.hidden && picker.previousElementSibling === button) return hidePicker();
    hidePicker();
    hideMenu();
    button.after(picker);
    const inHeader = button.dataset.lp === 'calendar';
    button.setAttribute('aria-expanded', 'true');
    picker.hidden = false;
    let { start, end } = range;
    let month = end.slice(0, 7) + '-01',
      chooseEnd = false;
    const monthName = formatter({ month: 'long' });
    const option = (value, label, selected) =>
      `<option value="${value}" ${selected ? 'selected' : ''}>${label}</option>`;
    function draw() {
      const offset = (new Date(month).getUTCDay() + 6) % 7;
      const year = Number(month.slice(0, 4)),
        m = Number(month.slice(5, 7));
      const days = new Date(Date.UTC(year, m, 0)).getUTCDate();
      const last = month.slice(0, 7) >= today.slice(0, 7);
      const valid = duration({ start, end }) <= 366;
      const inputs = `<div class="lp-dates">${['start', 'end'].map((k, i) => `<label>${i ? 'Fin' : 'Début'}<input type="date" name="${k}" min="2001-01-01" max="${today}" required value="${i ? end : start}"></label>`).join('')}</div>`;
      const quick = `<div class="lp-quick">${[
        ['1', 'Aujourd’hui'],
        ['7', 'Semaine'],
        ['14', '14 jours'],
        ['90', '90 jours'],
      ]
        .map(
          ([k, label]) =>
            `<button data-lp="period" data-key="${k}" title="${periods[k]}" aria-pressed="${period === k && start === range.start && end === range.end}">${label}</button>`
        )
        .join('')}</div>`;
      picker.innerHTML = `${inHeader ? inputs : quick}
      <div class="lp-month"><button data-step="-1" aria-label="Mois précédent" ${month <= '2001-01-01' ? 'disabled' : ''}>${icon('chevron-right')}</button>
      <select aria-label="Mois de la sélection" name="month">${Array.from({ length: year === base.getUTCFullYear() ? base.getUTCMonth() + 1 : 12 }, (_, i) => option(i + 1, monthName.format(Date.UTC(year, i, 1)), m === i + 1)).join('')}</select>
      <select aria-label="Année de la sélection" name="year">${Array.from({ length: base.getUTCFullYear() - 2000 }, (_, i) => option(2001 + i, 2001 + i, year === 2001 + i)).join('')}</select>
      <button data-step="1" aria-label="Mois suivant" ${last ? 'disabled' : ''}>${icon('chevron-right')}</button></div>
      <div class="lp-days">${['L', 'M', 'M', 'J', 'V', 'S', 'D'].map((d) => '<small>' + d + '</small>').join('')}${'<i></i>'.repeat(offset)}
      ${Array.from({ length: days }, (_, i) => {
        const date = shift(month, i);
        return `<button data-day="${date}" aria-label="${dateLabel(date)}" aria-pressed="${date >= start && date <= end}" class="${date === start || date === end ? 'lp-edge' : ''}" ${date > today ? 'disabled' : ''}>${i + 1}</button>`;
      }).join('')}</div>
      <p>${chooseEnd ? 'Choisis la fin ou applique ce jour seul.' : 'Choisis un jour ou deux dates.'}</p>
      <footer><span role="status">${valid ? rangeLabel({ start, end }) : '366 jours maximum'}</span><button data-apply ${valid ? '' : 'disabled'}>Appliquer</button></footer>`;
    }
    function stepTo(date, focus) {
      month = (date > today ? today : date).slice(0, 7) + '-01';
      draw();
      picker.querySelector(focus)?.focus({ preventScroll: true });
    }
    picker.onclick = (e) => {
      const target = e.target.closest('button');
      if (!target) return;
      const { day, step } = target.dataset;
      if (step) return stepTo(shift(month, step === '1' ? 32 : -1), '[data-step="' + step + '"]');
      if (day) {
        if (!chooseEnd) start = end = day;
        else [start, end] = [start, day].sort();
        chooseEnd = !chooseEnd;
        draw();
        picker.querySelector('[data-day="' + day + '"]').focus({ preventScroll: true });
      }
      if (target.hasAttribute('data-apply')) {
        if (start === range.start && end === range.end) return hidePicker();
        selectPeriod('custom', { start, end }, inHeader ? '[data-lp=calendar]' : undefined);
      }
    };
    picker.oninput = (e) => {
      if (!e.target.matches('input[type=date]')) return;
      const [from, to] = picker.querySelectorAll('input[type=date]');
      const days = duration({ start: from.value, end: to.value });
      const ok = from.validity.valid && to.validity.valid && days >= 1 && days <= 366;
      picker.querySelector('[data-apply]').disabled = !ok;
      picker.querySelector('[role=status]').textContent = ok
        ? rangeLabel({ start: from.value, end: to.value })
        : 'Choisis de 1 à 366 jours dans l’ordre.';
      if (!ok) return;
      start = from.value;
      end = to.value;
      chooseEnd = false;
      for (const cell of picker.querySelectorAll('[data-day]')) {
        const date = cell.dataset.day;
        cell.setAttribute('aria-pressed', String(date >= start && date <= end));
        cell.classList.toggle('lp-edge', date === start || date === end);
      }
    };
    picker.onchange = (e) => {
      if (!e.target.matches('select')) return;
      const y = picker.querySelector('[name=year]').value;
      const m = picker.querySelector('[name=month]').value;
      stepTo(iso(Date.UTC(+y, +m - 1, 1)), '[name=' + e.target.name + ']');
    };
    draw();
    picker
      .querySelector(inHeader ? '.lp-edge, [data-day]:not(:disabled)' : 'button')
      ?.focus({ preventScroll: true });
    picker.scrollIntoView({ block: 'nearest' });
  }
  function report() {
    const daily = duration(range) > 1;
    const rows = current.points
      .map(
        (p) =>
          `<tr><th scope="row">${daily ? `<button data-lp="period" data-key="custom" data-date="${esc(p.label)}">${dateLabel(p.label)}</button>` : pointLabel({ start: p.label }, 'hour')}</th><td>${exact(p.gross)}</td><td>${num.format(p.customers)}</td></tr>`
      )
      .join('');
    open(
      daily ? 'Détail par jour' : 'Détail par heure',
      `<p>${rangeLabel(range)} · UTC${daily ? ' · Clique sur une date pour voir les heures.' : ''}</p>
    ${row('Clients uniques sur la période', num.format(current.totals.customers))}
    <p>Dans le tableau, un client compte une seule fois par ${daily ? 'jour' : 'heure'}, même pour plusieurs commandes.</p>
    <div class="lp-table" tabindex="0"><table><thead><tr><th>${daily ? 'Jour' : 'Heure'}</th><th>Revenus</th><th>Clients</th></tr></thead><tbody>${rows}</tbody></table></div>`
    );
  }
  // Sample the seven-day moving average for long periods. Short ranges retain every day or hour.
  function earnings(data) {
    if (duration(range) <= 70)
      return data.points.map(({ label, gross, customers }) => ({ start: label, gross, customers }));
    const samples = [];
    for (let i = data.points.length - 1; i >= 6; i -= 4) {
      const sample = data.points.slice(i - 6, i + 1);
      const mean = (key) => sample.reduce((sum, p) => sum + p[key], 0) / sample.length;
      samples.unshift({ start: data.points[i].label, gross: mean('gross'), customers: mean('customers') });
    }
    return samples;
  }

  function panel(key, title) {
    const trends =
      period === 'year'
        ? { current: periodName(current.range), previous: periodName(previous.range) }
        : { current: 'Sélection', previous: 'Précédente' };
    const options = Object.fromEntries(units().map((u) => [u, unitLabels[u]]));
    const control =
      key === 'trend'
        ? previous
          ? selector('trend', 'Période des ventes', trends, trendPeriod)
          : ''
        : key === 'comparison'
          ? periodControls()
          : selector(key, 'Intervalle · ' + title, options, flowUnit);
    return `<article class="lp-box lp-${key}"><header><div><h2>${title}${key === 'comparison' ? `<button data-lp="report" title="Voir le tableau" aria-label="Voir le tableau des revenus et des clients">${icon('table')}</button>` : ''}</h2>
      <div class="lp-legend">${key === 'flow' ? '<span>Flux en euros</span>' : key === 'comparison' && duration(range) > 70 ? '<span>Moy. sur 7 jours</span>' : ''}${series[key].map((name, i) => (key === 'trend' ? `<span><i></i>${duration(range) > 70 ? 'Ventes sur 28 jours glissants (€)' : name}</span>` : `<button aria-pressed="true" data-lp="series" data-series="${key}-${i}"><i></i>${name}</button>`)).join('')}</div></div>
      ${control}</header>
      <div class="lp-chart" data-plot="${key}" tabindex="0" role="group" aria-label="${title}. Utilise les flèches pour lire les valeurs."></div></article>`;
  }
  function render() {
    body.innerHTML = `<header class="lp-title">
     <div><h1>Vue des performances</h1>
     <p><button data-lp="demo">Données de démonstration</button></p></div>
     ${toolbar()}
     <button type="button" class="lp-control lp-export" data-lp="csv" aria-label="Exporter en CSV" title="Exporter en CSV">${icon('file-down')}<span>Exporter</span></button>
     </header>
     <div class="lp-metrics">${Object.keys(definitions).map(kpi).join('')}</div>
     <div class="lp-upper">${panel('comparison', 'Bilan financier')}${volume()}</div>
     <div class="lp-lower">${panel('flow', 'Flux de trésorerie')}${panel('trend', 'Évolution des ventes')}</div>`;
    for (const node of body.querySelectorAll('.lp-chart')) {
      const instance = chart(node);
      controllers.set(node, instance);
      instance.redraw();
      observer.observe(node);
    }
  }

  // Bézier interpolation stays within each pair of measurements, including local extrema.
  function pathFor(points) {
    if (!points.length) return '';
    const slopes = points.slice(1).map((p, i) => p.y - points[i].y);
    const slopesAt = points.map((_, i) => {
      const a = slopes[i - 1] ?? slopes[i],
        b = slopes[i] ?? a;
      return a * b > 0 ? (2 * a * b) / (a + b) : 0;
    });
    return (
      'M' +
      points[0].x +
      ' ' +
      points[0].y +
      points
        .slice(1)
        .map((p, i) => {
          const q = points[i],
            dx = (p.x - q.x) / 3;
          return `C${q.x + dx} ${q.y + slopesAt[i] / 3} ${p.x - dx} ${p.y - slopesAt[i + 1] / 3} ${p.x} ${p.y}`;
        })
        .join('')
    );
  }
  function earningsPaint(name, opacity) {
    return `<linearGradient id="${name}-fill" x1="0" x2="0" y1="0" y2="1">
      <stop stop-color="var(--${name})" stop-opacity="${opacity}"/>
      <stop offset="1" stop-color="var(--${name})" stop-opacity="0"/>
    </linearGradient>
    <pattern id="${name}-dots" patternUnits="userSpaceOnUse" width="6" height="6">
      <circle cx="3" cy="3" r=".65" fill="var(--${name})"/>
    </pattern>`;
  }
  function lineMarkup(values, x, y, bottom, name, area) {
    const points = values.map((v, i) => ({ x: x(i), y: y(v) }));
    const path = pathFor(points);
    const fill = area
      ? `<defs><path id="${name}-area" d="${path} L${points.at(-1).x} ${bottom} H${points[0].x}Z"/></defs>
        <use href="#${name}-area" fill="url(#${name}-fill)"/>
        <use class="lp-dots" href="#${name}-area" fill="url(#${name}-dots)"/>`
      : '';
    return fill + `<path fill="none" class="lp-line ${name}" d="${path}"/>`;
  }
  function axisStep(raw) {
    const order = 10 ** Math.floor(Math.log10(raw));
    const steps = [1, 1.25, 1.5, 2, 2.5, 3, 4, 5, 6, 7.5, 8, 10];
    return order * (steps.find((n) => n * order >= raw) || 10);
  }
  function scale(values, key) {
    const high = Math.max(0, ...values);
    if (key === 'comparison') {
      const step = axisStep((high || 5) / 5);
      return Array.from({ length: 6 }, (_, i) => i * step);
    }
    if (key === 'flow') {
      const step = axisStep(Math.max(high, -Math.min(...values), 2) / 2);
      return [-2, -1, 0, 1, 2].map((n) => n * step);
    }
    const low = Math.min(...values);
    const step = axisStep((high - low) / 4 || high * 0.08 || 1);
    const top = Math.max(4, Math.ceil(high / step));
    const bottom = Math.max(0, Math.min(top - 4, Math.floor(low / step)));
    return Array.from({ length: 5 }, (_, i) => (bottom + (i * (top - bottom)) / 4) * step);
  }
  const clip = (n, a, b) => Math.max(a, Math.min(n, b));
  const compact = (n) => (Math.abs(n) >= 1000 ? dec.format(n / 1000) + ' k' : dec.format(n));
  function chart(node) {
    const key = node.dataset.plot,
      flow = key === 'flow',
      compare = key === 'comparison',
      trend = key === 'trend';
    let focusIndex = null,
      paint,
      locate;
    const active = (i) => !disabled.has(key + '-' + i);
    function redraw() {
      const width = node.clientWidth,
        height = node.clientHeight;
      if (width < 1 || height < 1) return;
      const unit = compare ? units()[0] : flow ? flowUnit : defaultUnit();
      const data = trend && trendPeriod === 'previous' ? previous : current;
      const points = compare
        ? earnings(data)
        : trend && unit === 'week'
          ? rollingSales(data.points)
          : buckets(data, unit);
      const length = points.length;
      const xs = points.map((p, i) => i);
      const labels = series[key];
      const values = [points.map((p) => p.gross / 100)];
      if (compare) values.push(points.map((p) => p.customers));
      if (flow) values.push(points.map((p) => -p.expense / 100));
      const valid = values.filter((_, i) => active(i)).flat();
      const showLeft = !compare || active(0);
      const showRight = compare && active(1);
      const both = showLeft && showRight;
      if (compare) {
        const description = both
          ? 'Revenus en euros à gauche, nombre de clients à droite.'
          : showLeft
            ? 'Revenus en euros.'
            : 'Nombre de clients.';
        node.setAttribute(
          'aria-label',
          `Bilan financier. ${description} Utilise les flèches pour lire les valeurs.`
        );
      }
      const ticks = scale(compare ? values[0] : valid, key);
      // One grid and baseline. Give the right axis more headroom when comparing both series.
      const divisions = ticks.length - 1;
      const customerPeak = showRight ? Math.max(1, ...values[1]) : 1;
      const customerStep = Math.ceil(axisStep((customerPeak * (both ? 2 : 1)) / divisions));
      const customerMax = customerStep * divisions;
      const tick = (v) => compact(v) + (flow ? '' : ' €');
      const textSize = parseFloat(getComputedStyle(node).fontSize);
      const left = showLeft
        ? Math.max(
            compare ? 30 : 37,
            Math.max(...ticks.map((t) => tick(t).replaceAll(' ', '').length)) * textSize * 0.54 + 10
          )
        : 8;
      const right = width - (showRight ? 10 + num.format(customerMax).length * textSize * 0.65 : 5),
        top = 9,
        bottom = height - 22;
      const span = right - left;
      const step = span / Math.max(1, flow ? length : length - 1);
      const x = (i) => (length === 1 ? left + span / 2 : left + step * (flow ? i + 0.5 : i));
      const y = (v) => bottom - ((v - ticks[0]) / (ticks.at(-1) - ticks[0])) * (bottom - top);
      const customerY = (v) => bottom - (v / customerMax) * (bottom - top);
      const labelsCount = Math.min(
        length,
        Math.max(
          2,
          Math.floor(
            span /
              (unit === 'hour'
                ? 36
                : duration(range) < 125 || duration(range) > 366
                  ? 65
                  : compare
                    ? 46
                    : 50)
          )
        )
      );
      const longHistory = duration(range) > 366;
      const manyMonths = unit !== 'hour' && duration(range) >= 125;
      let ticksX;
      if (manyMonths) {
        const months = xs.filter(
          (i) => !i || points[i - 1].start.slice(0, 7) !== points[i].start.slice(0, 7)
        );
        const stride = Math.ceil(months.length / labelsCount);
        ticksX = [];
        for (const i of months.filter((_, idx) => idx % stride === 0)) {
          if (
            !ticksX.length ||
            x(i) - x(ticksX.at(-1)) >= Math.min(42, (span / Math.max(1, months.length - 1)) * 0.8)
          )
            ticksX.push(i);
        }
      } else {
        ticksX = Array.from({ length: labelsCount }, (_, i) =>
          Math.round((i * (length - 1)) / Math.max(1, labelsCount - 1))
        );
      }
      const axisText = (i) => {
        const date = new Date(points[i].start);
        return unit === 'hour'
          ? date.getUTCHours() + ' h'
          : manyMonths
            ? monthFormat.format(date).replace('.', '') +
              (longHistory ? ' ' + points[i].start.slice(2, 4) : '')
            : shortDate.format(date);
      };
      let content = `<defs>
          ${compare ? earningsPaint('lp-income', 0.13) + earningsPaint('lp-clients', 0.21) : ''}
          ${flow ? ['in', 'out'].map((name, i) => `<linearGradient id="lp-${name}" x1="0" x2="0" y1="${i}" y2="${1 - i}"><stop stop-color="var(--lp-${name})"/><stop offset="1" stop-color="var(--lp-${name}-pale)"/></linearGradient>`).join('') : ''}
        </defs>`;
      for (const [i, v] of ticks.entries()) {
        const py = y(v);
        if (showLeft)
          content += `<text ${compare ? 'class="lp-income-tick"' : ''} x="${left - 8}" y="${py}" text-anchor="end" dy=".33em">${tick(v)}</text>`;
        if (showRight)
          content += `<text class="lp-client-tick" x="${right + 8}" y="${py}" dy=".33em">${num.format(i * customerStep)}</text>`;
        content += `<path d="M${left} ${py} H${right}"/>`;
        if (!compare) content += `<circle cx="${left}" cy="${py}" r="2.2"/>`;
      }
      content += ticksX
        .map((i) => {
          const label = axisText(i),
            w = label.length * 3.1;
          return `${compare ? '' : `<path d="M${x(i)} ${top}V${bottom}"/>`}<text data-tick="${i}" x="${clip(x(i), left + w - 6, width - w - 2)}" y="${bottom + 18}" text-anchor="middle">${label}</text>`;
        })
        .join('');
      if (flow) {
        const barWidth = Math.min(13, Math.max(0.5, step * 0.46));
        content += values
          .map((row, j) =>
            active(j)
              ? row
                  .map(
                    (v, i) =>
                      `<rect x="${x(i) - barWidth / 2}" y="${Math.min(y(v), y(0))}" width="${barWidth}" height="${Math.abs(y(v) - y(0))}" rx="${barWidth / 2}" fill="url(#lp-${j ? 'out' : 'in'})"/>`
                  )
                  .join('')
              : ''
          )
          .join('');
      } else {
        if (active(0))
          content += lineMarkup(values[0], x, y, bottom, compare ? 'lp-income' : 'lp-blue', compare);
        if (showRight) content += lineMarkup(values[1], x, customerY, bottom, 'lp-clients', true);
      }
      if (both) content += `<line class="lp-date-guide" y1="${top}" y2="${bottom}"/>`;
      const guide = compare
        ? values
            .map((_, j) =>
              active(j)
                ? `<g class="lp-marker" data-index="${j}"><circle r="8" opacity=".18"/><circle r="4.6" stroke="var(--lp-raised)" stroke-width="1.4"/></g>`
                : ''
            )
            .join('')
        : `<path class="lp-rule" stroke-dasharray="${flow ? '2 3' : '5 4'}" d="M0 ${top}V${bottom + 6}"/>`;
      node.innerHTML = `<svg viewBox="0 0 ${width} ${height}" aria-hidden="true">${content}${guide}
         ${trend ? '<circle class="lp-dot" r="4.1"/>' : ''}</svg><div class="lp-tip" role="status"></div>`;
      const tip = node.querySelector('.lp-tip'),
        line = node.querySelector('.lp-rule'),
        dateGuide = node.querySelector('.lp-date-guide'),
        dot = node.querySelector('.lp-dot');
      if (!valid.length || (!data.totals.orders && !data.totals.visitors)) {
        node.innerHTML = '<div class="lp-message">Aucune donnée sur cette période.</div>';
        paint = null;
        return;
      }
      const fmt = (v, j) => (compare && j === 1 ? dec.format(v) : dec.format(Math.abs(v)) + ' €');
      paint = (index) => {
        const i = clip(index, 0, length - 1);
        focusIndex = i;
        const cx = x(i);
        line?.setAttribute('transform', `translate(${cx},0)`);
        let tipY = top + height * 0.12;
        if (compare) {
          if (dateGuide) dateGuide.style.transform = `translateX(${cx}px)`;
          const heights = [];
          for (const marker of node.querySelectorAll('.lp-marker')) {
            const j = Number(marker.dataset.index);
            const cy = j === 1 ? customerY(values[j][i]) : y(values[j][i]);
            marker.style.transform = `translate(${cx}px,${cy}px)`;
            heights.push(cy);
          }
          tipY = (Math.min(...heights) + Math.max(...heights)) / 2 - 36;
        }
        if (dot) {
          const number = values[0][i];
          const cy = y(number);
          dot.setAttribute('cx', cx);
          dot.setAttribute('cy', cy);
          tipY = cy < 58 ? cy + 10 : cy - 54;
        }
        if (flow) tipY = top + 4;
        tip.innerHTML =
          `<small>${pointLabel(points[i], unit)}</small>` +
          values
            .map((row, j) =>
              active(j)
                ? `<div>${compare ? `<i data-index="${j}"></i>` : ''}${trend ? '' : labels[j] + ' '}<b>${fmt(row[i], j)}</b></div>`
                : ''
            )
            .join('');
        tip.style.top = clip(tipY, 1, bottom - tip.offsetHeight) + 'px';
        const offset = trend
          ? cx - tip.offsetWidth / 2
          : compare
            ? cx + tip.offsetWidth + 15 > width
              ? cx - tip.offsetWidth - 15
              : cx + 15
            : cx + 5;
        tip.style.left = clip(offset, 0, width - tip.offsetWidth) + 'px';
        const closest = ticksX.reduce((a, b) => (Math.abs(a - i) <= Math.abs(b - i) ? a : b));
        for (const tick of node.querySelectorAll('[data-tick]'))
          tick.classList.toggle('lp-picked', +tick.dataset.tick === closest && !flow);
      };
      locate = (clientX) => Math.round((clientX - node.getBoundingClientRect().left - x(0)) / step);
      paint(focusIndex ?? Math.round((length - 1) * (compare ? 0.46 : flow ? 0.44 : 0.41)));
    }
    const pointer = (e) => {
      node.classList.remove('lp-away');
      if (paint && locate(e.clientX) !== focusIndex) paint(locate(e.clientX));
    };
    const keydown = (e) => {
      const next = { Home: 0, End: Infinity, ArrowLeft: focusIndex - 1, ArrowRight: focusIndex + 1 }[e.key];
      if (next !== undefined && paint) {
        e.preventDefault();
        node.classList.remove('lp-away');
        paint(next);
      }
    };
    if (compare) {
      node.addEventListener('pointerleave', (e) => {
        if (e.pointerType === 'mouse') node.classList.add('lp-away');
      });
      node.addEventListener('focus', () => node.classList.remove('lp-away'));
    }
    node.addEventListener('pointermove', pointer);
    node.addEventListener('pointerdown', pointer);
    node.addEventListener('keydown', keydown);
    return {
      redraw,
      reset() {
        focusIndex = null;
        redraw();
      },
    };
  }

  function open(title, html) {
    dialog.innerHTML = `<header><h2 id="lp-title">${esc(title)}</h2><button data-lp="close" aria-label="Fermer">${icon('close')}</button></header>${html}`;
    dialog.showModal();
  }
  const row = (name, value) => `<div class="lp-row"><span>${esc(name)}</span><b>${esc(value)}</b></div>`;
  function download() {
    const header = [
      'Démo Shopway · UTC',
      'Chiffre d’affaires (€)',
      'Dépenses (€)',
      'Bénéfice net (€)',
      'Commandes',
      'Visiteurs',
      'Conversion (%)',
      'Nouveaux clients',
      'Panier moyen (€)',
      'Clients uniques par intervalle',
    ];
    const rows = current.points.map((p) => [
      p.label,
      p.gross / 100,
      p.expense / 100,
      p.profit / 100,
      p.orders,
      p.visitors,
      metric(p, 'conversion'),
      p.buyers,
      p.orders ? p.gross / 100 / p.orders : null,
      p.customers,
    ]);
    const cell = (n) => (typeof n === 'number' ? String(Math.round(n * 100) / 100).replace('.', ',') : n);
    const csv = [header, ...rows].map((r) => r.map(cell).join(';')).join('\r\n');
    const link = document.createElement('a');
    link.href = URL.createObjectURL(new Blob(['\ufeff', csv], { type: 'text/csv;charset=utf-8' }));
    link.download = `shopway-demo-performances-${range.start}-${range.end}.csv`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  }
  function click(e) {
    if (e.target === dialog) {
      const r = dialog.getBoundingClientRect();
      if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom)
        dialog.close();
      return;
    }
    const button = e.target.closest('[data-lp]');
    if (!button) return;
    const { lp, key, series: line, design } = button.dataset;
    if (lp === 'close') return dialog.close();
    if (lp === 'search') return searchMenu();
    if (lp === 'design')
      return open(
        'Présentation du dashboard',
        Object.entries({
          performance: 'Performances',
          statistics: 'Statistiques détaillées',
          clean: 'Shopway clean',
          rewards: 'Content Rewards',
        })
          .map(
            ([id, name]) =>
              `<button class="lp-choice" data-lp="switch" data-design="${id}" aria-pressed="${id === 'performance'}">${name}${icon('chevron-right')}</button>`
          )
          .join('')
      );
    if (lp === 'switch') {
      dialog.close();
      if (design !== 'performance') selectDesign(design);
      return;
    }
    if (lp === 'retry') return load();
    if (lp === 'reset') {
      dialog.close();
      period = 'year';
      range = preset(period);
      product = '';
      return load();
    }
    if (!current) return;
    if (lp === 'presets') return toggleMenu(button);
    if (lp === 'preset') {
      hideMenu();
      return selectPeriod(key, undefined, '[data-lp=presets]');
    }
    if (lp === 'dates' || lp === 'calendar') return togglePicker(button);
    if (lp === 'period') {
      const d = button.dataset.date;
      return selectPeriod(key, d ? { start: d, end: d } : undefined);
    }
    if (lp === 'report') return report();
    if (lp === 'csv') return download();
    if (lp === 'events')
      return open(
        'Derniers paiements',
        `<p>Démo · ${rangeLabel(range)}</p>` +
          (current.events
            .slice(0, 20)
            .map((p) =>
              row(
                dateLabel(p.date) + ' · ' + p.product + (p.status === 'refunded' ? ' (remboursé)' : ''),
                exact(p.amount)
              )
            )
            .join('') || '<p>Aucun paiement.</p>')
      );
    if (lp === 'history') {
      const [name] = definitions[key];
      const rows = miniatureData(key)
        .map(({ label, value }) =>
          row(
            label,
            value === null
              ? '—'
              : key === 'conversion'
                ? percent(value)
                : key === 'buyers'
                  ? dec.format(value)
                  : exact(value)
          )
        )
        .join('');
      const info =
        key === 'conversion'
          ? 'Commandes pour 100 visiteurs par intervalle.'
          : duration(range) === 1
            ? 'Moyenne horaire sur chaque intervalle.'
            : 'Moyenne par jour sur chaque intervalle.';
      return open(name + ' · Historique', `<p>${info}</p>${rows}`);
    }
    if (lp === 'detail') {
      const [name, format, info] = definitions[key];
      const values = [current, previous]
        .filter(Boolean)
        .map((data) => {
          const value = metric(data.totals, key);
          return row(rangeLabel(data.range), value === null ? '—' : format(value));
        })
        .join('');
      open(
        name,
        `<p>${info}</p>${values}<p>${previous ? 'La variation compare ces deux périodes. ' : ''}Clique sur le mini-graphique pour consulter les valeurs par intervalle.</p><div class="lp-actions"><button data-lp="csv">${icon('file-down')}Exporter</button><button data-lp="switch" data-design="statistics">Vue détaillée</button></div>`
      );
    }
    if (lp === 'demo')
      open(
        'Données de démonstration',
        `<p>Les montants viennent des commandes et du trafic de démonstration Shopway. Les frais et la publicité sont simulés. Les dates suivent le fuseau UTC.</p>${row('Commandes de démo enregistrées', num.format(current.recorded))}${row('Jours complétés par simulation', num.format(current.filledDays))}${previous ? row('Comparaison', rangeLabel(previous.range)) : ''}<p>Aucun paiement réel n’est inclus.</p>`
      );
    if (lp === 'sources')
      open(
        'Ventes par canal',
        `<p>Chiffre d’affaires brut · ${rangeLabel(range)}</p>` +
          (current.sourceRevenue.map((p) => row(p.label, exact(p.value))).join('') ||
            '<p>Aucune vente sur cette période.</p>') +
          row('Total', exact(current.totals.gross))
      );
    if (lp === 'series') {
      const [name, i] = line.split('-'),
        other = name + '-' + (1 - Number(i));
      if (disabled.has(line)) disabled.delete(line);
      else {
        disabled.delete(other);
        disabled.add(line);
      }
      for (const entry of body.querySelectorAll('[data-series]'))
        entry.setAttribute('aria-pressed', String(!disabled.has(entry.dataset.series)));
      controllers.get(body.querySelector('[data-plot=' + name + ']')).redraw();
    }
  }
  function change(e) {
    const select = e.target,
      key = select.dataset.lpUnit;
    if (select.matches('.lp-product select')) {
      product = select.value;
      return load('.lp-product select');
    }
    if (!key) return;
    if (key === 'flow') flowUnit = select.value;
    if (key === 'trend') trendPeriod = select.value;
    select.parentNode.querySelector('span').textContent = select.selectedOptions[0].textContent;
    controllers.get(body.querySelector('[data-plot=' + key + ']')).reset();
  }
  document.addEventListener('pointerdown', outsidePicker);
  document.addEventListener('focusin', outsidePicker);
  document.addEventListener('keydown', escapePicker);
  header.addEventListener('click', click);
  page.addEventListener('click', click);
  page.addEventListener('change', change);
  load();
  return () => {
    revision++;
    resetCharts();
    document.removeEventListener('pointerdown', outsidePicker);
    document.removeEventListener('focusin', outsidePicker);
    document.removeEventListener('keydown', escapePicker);
    header.remove();
    dialog.close();
    page.removeEventListener('click', click);
    page.removeEventListener('change', change);
  };
};
