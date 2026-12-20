'use strict';
window.shopwayStatistics = function ({ request, icon, esc, setContent, toast, selectDesign }) {
  const money = (n) => (n / 100).toLocaleString('fr-FR', { style: 'currency', currency: 'EUR' });
  const number = (n) => n.toLocaleString('fr-FR', { maximumFractionDigits: 2 });
  const day = (ms) => new Date(ms).toISOString().slice(0, 10);
  const shift = (d, n) => day(Date.parse(d) + n * 86400000);
  const today = () => day(Date.now());
  const fmt = (d, options = { day: 'numeric', month: 'short', year: 'numeric' }) =>
    new Date(d).toLocaleDateString('fr-FR', { ...options, timeZone: 'UTC' });
  const time = (d) => d.slice(11, 16);
  const colors = [
    '#468bff',
    '#9460ff',
    '#23bf91',
    '#ffab40',
    '#ef707f',
    '#4cc7dc',
    '#d6cf50',
    '#e475c8',
    '#8692a7',
  ];
  const green = 'var(--swa-green)',
    red = 'var(--swa-red)',
    blue = 'var(--swa-blue)';
  const paths = {
    export: 'M12 15V3m-4 4 4-4 4 4M4 13v4a3 3 0 0 0 3 3h10a3 3 0 0 0 3-3v-4',
    pencil: 'M15 5l4 4M4 20l5-1L21 7a2 2 0 0 0 0-3l-1-1a2 2 0 0 0-3 0L5 15z',
    megaphone: 'M4 9H2v6h4l12 4V5L6 9H4zm2 0v6m1 1 1 4h3l-1-4m11-7v6',
    reports: 'M3 3h3v18H3zM11 12h3v9h-3zM19 7h3v14h-3z',
    right: 'M5 12h14m-6-6 6 6-6 6',
    close: 'M6 6l12 12M6 18 18 6',
    up: 'M5 15l7-7 7 7',
  };
  const glyph = (k) =>
    paths[k]
      ? `<svg class="ws-icon" aria-hidden="true" viewBox="0 0 24 24"><path d="${paths[k]}"/></svg>`
      : icon(k);
  const btn = (action, body, cls = '', attrs = '') =>
    `<button type="button" class="${cls}" data-stat="${action}" ${attrs}>${body}</button>`;
  const tool = (action, name, label) =>
    btn(action, glyph(name), 'swa-tool', `aria-label="${esc(label)}" title="${esc(label)}"`);
  const options = (rows, value) =>
    Object.entries(rows)
      .map(
        ([v, label]) => `<option value="${esc(v)}" ${value === v ? 'selected' : ''}>${esc(label)}</option>`
      )
      .join('');
  const select = (key, label, rows, value, ic = '', cls = '') =>
    `<label class="swa-choice ${cls}">${ic ? glyph(ic) : ''}<span>${esc(rows[value])}</span>${glyph('chevron-down')}<select data-field="${key}" aria-label="${label}">${options(rows, value)}</select></label>`;
  const periods = {
    today: "Aujourd'hui",
    yesterday: 'Hier',
    week: 'Cette semaine',
    days7: '7 derniers jours',
    days30: '30 derniers jours',
    month: 'Ce mois-ci',
    previous: 'Mois dernier',
    days90: '90 derniers jours',
    year: 'Cette année',
    days365: '365 derniers jours',
    custom: 'Personnalisé',
  };
  const trafficNames = { visitors: 'Visiteurs', views: 'Pages vues', checkouts: 'Checkouts' };
  const tiles = {
    profit: 'Bénéfice',
    cash: 'Flux de trésorerie',
    sourceRevenue: 'Revenus bruts par source',
    traffic: 'Trafic au fil du temps',
    events: 'Événements en direct',
    sources: 'Principales sources',
    devices: 'Appareils',
    pages: 'Pages populaires',
    countries: 'Pays',
    gross: 'Revenus bruts des paiements',
    mrr: 'MRR',
    buyers: 'Nouveaux clients',
    members: 'Membres payants actifs',
    refundRate: 'Taux de remboursement',
    churn: "Taux d'attrition",
    orders: 'Paiements',
    refunds: 'Montant remboursé',
    returns: 'Paiements remboursés',
    disputes: 'Litiges',
    accounts: 'Revenus par sous-compte',
    productRevenue: 'Revenus bruts par produit',
    ads: 'Publicités',
    card: 'Dépenses par carte',
  };
  const info = {
    profit:
      'Encaissements bruts moins remboursements, dépenses par carte et publicités. Courbes par intervalle ou cumulées sur la période, en euros.',
    cash: 'Les commandes et remboursements proviennent du commerce de démonstration. Carte et publicités sont simulées.',
    sourceRevenue: 'Montants encaissés avant remboursements, selon la source de chaque commande.',
    traffic:
      'Les totaux journaliers proviennent du trafic de démonstration. Les répartitions par heure et par produit sont estimées.',
    events:
      'Derniers paiements de démonstration sur la période. La vue en direct relit les données toutes les 60 secondes.',
    sources: 'Visites par canal sur la période.',
    devices: 'Répartition simulée du trafic.',
    pages: 'Pages vues réparties entre les produits de démonstration.',
    countries: 'Nombre de paiements par pays.',
    gross: 'Montant des paiements acceptés avant remboursement.',
    mrr: 'Revenu mensuel récurrent simulé à la fin de la période, sur une hypothèse de 19,90 € par membre.',
    buyers: 'Clients dont la première commande acceptée intervient sur la période.',
    members: 'Nombre simulé de membres en fin de période.',
    refundRate:
      'Part des commandes de la période qui ont été remboursées. Les remboursements sont imputés à la date de la commande.',
    churn: 'Départs simulés rapportés aux membres au début de la période.',
    disputes: 'Litiges simulés pour visualiser le suivi.',
    accounts: 'Exemple simulé de ventilation entre partenaires affiliés et boutique principale.',
    productRevenue: 'Encaissements avant remboursements.',
    ads: 'Dépenses simulées pour les annonces.',
    card: 'Dépenses par carte simulées.',
    returns: 'Commandes remboursées parmi les paiements acceptés.',
    orders: 'Paiements acceptés, y compris ceux remboursés.',
    refunds: 'Somme des paiements remboursés sur les commandes de la période.',
  };
  const tabs = {
    home: "Vue d'ensemble",
    payments: 'Paiements',
    disputes: 'Litiges',
    customers: 'Clients',
    sites: 'Sites web',
    accounts: 'Sous-comptes',
  };
  const layout = {
    home: Object.keys(tiles).slice(0, 15),
    payments: ['gross', 'cash', 'sourceRevenue', 'orders', 'refunds', 'productRevenue', 'events'],
    disputes: ['disputes', 'returns', 'refundRate', 'refunds', 'orders'],
    customers: ['buyers', 'members', 'churn', 'countries', 'mrr'],
    sites: ['traffic', 'sources', 'devices', 'pages', 'events'],
    accounts: ['accounts', 'gross', 'productRevenue', 'sourceRevenue', 'orders'],
  };
  const storeKey = 'shopway:statistics:v1';
  let saved = {};
  try {
    saved = JSON.parse(localStorage.getItem(storeKey) || '{}') || {};
  } catch {}
  const custom = Array.isArray(saved.custom) ? saved.custom.filter((k) => Object.hasOwn(tiles, k)) : [];
  if (custom.length) {
    tabs.custom = 'Ma vue';
    layout.custom = custom;
  }
  const views = {};
  for (const key in layout) {
    const cards = saved.views?.[key];
    views[key] =
      Array.isArray(cards) && cards.length && cards.every((k) => Object.hasOwn(tiles, k))
        ? cards
        : layout[key];
  }
  let tab = Object.hasOwn(tabs, saved.tab) ? saved.tab : 'home',
    traffic = Object.hasOwn(trafficNames, saved.traffic) ? saved.traffic : 'visitors';
  let preset = Object.hasOwn(periods, saved.preset) ? saved.preset : 'today',
    product = saved.product || '',
    start = saved.start,
    end = saved.end;
  let cumulative = saved.cumulative,
    data,
    pending = 0,
    liveTimer = 0,
    dead = false,
    focusSeries = '',
    chartId = 0;
  function setDates() {
    const t = today(),
      m = t.slice(0, 7) + '-01';
    if (preset === 'custom' && start && end && end <= t) return;
    if (preset === 'custom') preset = 'today';
    start = end = t;
    if (preset === 'yesterday') start = end = shift(t, -1);
    if (preset === 'week') start = shift(t, -((new Date(t).getUTCDay() + 6) % 7));
    if (preset === 'month') start = m;
    if (preset === 'previous') {
      end = shift(m, -1);
      start = end.slice(0, 7) + '-01';
    }
    if (preset === 'year') start = t.slice(0, 4) + '-01-01';
    if (preset.startsWith('days')) start = shift(t, 1 - Number(preset.slice(4)));
  }
  function persist() {
    localStorage.setItem(
      storeKey,
      JSON.stringify({ preset, product, start, end, tab, views, traffic, cumulative, custom: views.custom })
    );
  }
  setDates();
  setContent(`<section class="swa-root" aria-label="Dashboard"><div class="swa-header"><h1>Statistiques</h1>${btn('about', 'Démo', 'swa-demo', 'aria-label="Démo · origine des chiffres"')}</div>
    <div class="swa-controls"></div><div class="swa-content" aria-live="polite"></div><dialog class="swa-dialog"></dialog></section>`);
  const root = document.querySelector('.swa-root');
  const $ = (s) => root.querySelector(s),
    panel = $('.swa-content'),
    dialog = $('dialog');
  function controls() {
    const products = Object.fromEntries([
      ['', 'Tous les produits'],
      ...(data?.products || []).map((p) => [p.id, p.name]),
    ]);
    $('.swa-controls').innerHTML =
      `<nav class="swa-tabs" aria-label="Vues statistiques">${tool('new', 'plus', 'Créer ma vue')}${Object.entries(
        tabs
      )
        .map(([k, v]) => btn('tab:' + k, v, '', 'aria-pressed="' + (k === tab) + '"'))
        .join('')}</nav>
      <div class="swa-bar"><div class="swa-period">${select('period', 'Période', periods, preset)}${btn('dates', icon('calendar') + fmt(start) + (start !== end ? ' – ' + fmt(end) : ''), 'swa-dates', 'aria-label="Choisir les dates"')}</div>
      ${select('product', 'Produit', products, product, 'cube', 'swa-products')}<div class="swa-spacer"></div>
      ${btn('reports', glyph('reports') + '<span>Voir les rapports</span>', 'swa-report', 'aria-label="Voir les rapports"')}<i></i>${btn('edit', glyph('pencil'), 'swa-edit', 'aria-label="Personnaliser le dashboard" title="Personnaliser le dashboard"')}</div>`;
    const nav = $('.swa-tabs'),
      active = nav.querySelector('[aria-pressed=true]');
    if (active.offsetLeft + active.offsetWidth > nav.clientWidth) nav.scrollLeft = active.offsetLeft - 30;
  }
  function modal(title, html) {
    dialog.innerHTML = `<header><h2>${esc(title)}</h2>${tool('close', 'close', 'Fermer')}</header>${html}`;
    if (!dialog.open) dialog.showModal();
  }
  function explain() {
    modal(
      'Données de démonstration',
      `<p>${data.recorded} paiements issus des commandes de démonstration de Shopway sur cette sélection. Les montants sont en euros, les journées en UTC.</p>
    <p>Les journées de démo sont complètes, y compris celle d’aujourd’hui. ${data.filledDays ? data.filledDays + ' journée(s) sans import récent ont été simulées.' : ''}</p>
    <p>Dépenses, abonnements, attrition, litiges, sous-comptes et ventilation du trafic par appareil, produit et heure sont simulés. Les calculs restent stables pour une même date.</p>
    <p>Aucune opération bancaire ni donnée de clientèle réelle n’est utilisée.</p>`
    );
  }
  const currencyKeys = [
    'profit',
    'gross',
    'mrr',
    'refunds',
    'expense',
    'ads',
    'card',
    'sourceRevenue',
    'productRevenue',
    'accounts',
  ];
  const format = (k, v) =>
    currencyKeys.includes(k) ? money(v) : number(v) + (['refundRate', 'churn'].includes(k) ? ' %' : '');
  function income() {
    const t = data.totals;
    return ['gross', 'expense']
      .map((k, j) =>
        btn(
          'series:' + k,
          `<i style="background:${j ? red : green}"></i>${j ? "Sorties d'argent" : "Entrées d'argent"} <span>${money(t[k])}</span>`,
          '',
          'aria-pressed="' + (!focusSeries || focusSeries === k) + '"'
        )
      )
      .join('');
  }
  function cash() {
    const t = data.totals;
    const row = (k, ic, name, value, detail) =>
      btn(
        'detail:' + k,
        `<i>${glyph(ic)}</i><span>${name}<small>${detail}</small></span><b>${value}</b>`,
        'swa-cash'
      );
    return `<div class="swa-flows">${row('gross', 'credit-card', 'Paiements', money(t.gross), t.orders + ' paiement' + (t.orders > 1 ? 's' : ''))}${row('card', 'wallet', 'Dépenses par carte', money(t.card), 'Simulation')}${row('ads', 'megaphone', 'Publicités', money(t.ads), 'Simulation')}${t.refunds ? row('refunds', 'receipt', 'Remboursements', money(t.refunds), t.returns + ' paiement' + (t.returns > 1 ? 's' : '')) : ''}</div>${btn('activity', "Voir l'activité" + glyph('right'), 'swa-more')}`;
  }
  const empty = (msg) => `<div class="swa-empty">${msg || 'Aucune donnée disponible'}</div>`;
  function breakdown(k) {
    const list = data[k].filter((r) => r.value > 0),
      total = list.reduce((n, r) => n + r.value, 0);
    if (!total) return empty('Aucune donnée disponible');
    const ring = ['sourceRevenue', 'devices', 'accounts'].includes(k);
    let offset = 0;
    const stops = list.map(({ value }, j) => {
      const a = offset;
      offset += (value * 100) / total;
      return colors[j % colors.length] + ' ' + a + '% ' + offset + '%';
    });
    return `${currencyKeys.includes(k) ? '<strong>' + money(total) + '</strong>' : ''}<div class="swa-break ${ring ? 'has-ring' : ''}">
      ${ring ? `<div class="swa-ring" aria-hidden="true" style="background:conic-gradient(${stops.join(',')})"><b>${list.length}<span>${k === 'devices' ? 'appareils' : k === 'accounts' ? 'comptes' : 'sources'}</span></b></div>` : ''}
      <div class="swa-ranks">${list.map((r, j) => btn('detail:' + k, `${ring ? '<i style="background:' + colors[j % colors.length] + '"></i>' : ''}<span>${esc(r.label)}</span><b>${format(k, r.value)}</b><small>${Math.round((100 * r.value) / total)} %</small>`, 'swa-rank', 'style="--share:' + (100 * r.value) / list[0].value + '%"')).join('')}</div></div>`;
  }
  function events(limit) {
    return data.events.length
      ? `<div class="swa-feed">${data.events
          .slice(0, limit)
          .map(
            (r) =>
              `<div><i>${icon(r.status === 'paid' ? 'credit-card' : 'repeat')}</i><span>${esc(r.product)}<small>${fmt(r.date, { day: 'numeric', month: 'short' })} · ${time(r.date)} · ${esc(r.source)}${r.status === 'refunded' ? ' · Remboursé' : ''}</small></span><b>${money(r.amount)}</b></div>`
          )
          .join('')}</div>`
      : empty('Aucun événement sur cette période');
  }
  const isCumulative = () => cumulative ?? data.range.days === 1;
  function card(k, index) {
    const metric = k === 'traffic' ? traffic : k;
    const action =
      k === 'profit'
        ? select(
            'curve',
            'Affichage du graphique',
            { sum: 'Cumul', slice: data.range.days === 1 ? 'Par heure' : 'Par jour' },
            isCumulative() ? 'sum' : 'slice',
            '',
            'swa-mode'
          )
        : k === 'events'
          ? btn('live', 'Vue en direct' + icon('arrow-up-right'), 'swa-live')
          : k === 'traffic'
            ? select('traffic', 'Mesure de trafic', trafficNames, traffic, '', 'swa-traffic')
            : '';

    const content =
      k === 'cash'
        ? cash()
        : k === 'events'
          ? events(6)
          : Array.isArray(data[k])
            ? breakdown(k)
            : `<strong>${format(metric, data.totals[metric])}</strong><div class="swa-chart" data-chart="${metric}" tabindex="0" role="group" aria-label="${tiles[k]} · utiliser les flèches pour lire les valeurs"></div>${k === 'profit' ? '<div class="swa-legend">' + income() + '</div>' : ''}`;
    return `<article class="swa-card ${index === 0 ? 'swa-wide' : ''}" data-tile="${k}">
      <header>${btn('detail:' + k, tiles[k] + (k === 'events' ? '<i class="swa-led"></i>' : ''), 'swa-title', 'title="' + esc(info[k]) + '"')}${action}${tool('csv:' + k, 'export', 'Exporter · ' + tiles[k])}</header>${content}</article>`;
  }
  function paint() {
    resize.disconnect();
    panel.innerHTML = `<div class="swa-grid">${views[tab].map(card).join('')}</div>`;
    panel.querySelectorAll('.swa-chart').forEach((el) => resize.observe(el));
  }
  function labelAt(point, full = false) {
    if (data.range.days === 1) return point.label.slice(11, 13) + ' h';
    return fmt(
      point.label,
      full
        ? { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }
        : { day: 'numeric', month: 'short' }
    );
  }
  function drawChart(el) {
    const w = el.clientWidth,
      h = el.clientHeight;
    if (w < 90 || h < 80) return;
    const k = el.dataset.chart,
      isMain = k === 'profit',
      points = data.points;
    const lines = isMain
      ? [
          ['gross', green],
          ['expense', red],
        ].filter(([key]) => !focusSeries || key === focusSeries)
      : [
          [
            k,
            ['refundRate', 'refunds', 'returns', 'churn', 'disputes', 'ads', 'card'].includes(k)
              ? red
              : ['mrr', 'gross'].includes(k)
                ? green
                : blue,
          ],
        ];
    const series = lines.map(([key, color]) => {
      let value = 0;
      return {
        key,
        color,
        values: points.map((p) => (isMain && isCumulative() ? (value += p[key]) : p[key])),
      };
    });
    const high = Math.max(...series.flatMap((s) => s.values));
    const maxUnit = currencyKeys.includes(k) ? 100 : 1;
    const scale = 10 ** Math.floor(Math.log10(Math.max(high / maxUnit, 1)));
    const ceiling =
      ([1, 1.2, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10].find((n) => scale * n >= high / maxUnit) || 10) *
      scale *
      maxUnit;
    const rows = ceiling < 4 * maxUnit ? 2 : 4;
    const left = w > 900 ? w * 0.095 : 8,
      right = w - (w > 900 ? w * 0.14 : w < 380 ? 56 : 72),
      bottom = h - 32,
      top = 26;
    const pad = (right - left) / points.length / 2,
      step = (right - left - 2 * pad) / (points.length - 1);
    const x = (i) => left + pad + i * step,
      y = (v) => bottom - ((bottom - top) * v) / ceiling;
    const ticks = Array.from({ length: rows + 1 }, (_, j) => {
      const value = (ceiling * j) / rows,
        yPos = y(value);
      const label = currencyKeys.includes(k)
        ? (value / 100).toLocaleString('fr-FR', {
            maximumFractionDigits: 2,
            notation: value > 999900 ? 'compact' : 'standard',
          }) + ' €'
        : format(k, Math.round(value * 100) / 100);
      return `<line x1="${left}" y1="${yPos}" x2="${right}" y2="${yPos}" stroke="var(--swa-border)" stroke-dasharray="${j ? '1.5 3.5' : 'none'}"/><text x="${right + (w < 380 ? 6 : 15)}" y="${yPos + 4}">${label}</text>`;
    });
    const count = Math.min(points.length, w < 420 ? 3 : 5);
    for (let i = 0; i < count; i++) {
      const n = Math.round(((points.length - 1) * i) / (count - 1));
      ticks.push(
        `<text x="${x(n)}" y="${h - 4}" text-anchor="${pad > 20 ? 'middle' : i === 0 ? 'start' : i === count - 1 ? 'end' : 'middle'}">${labelAt(points[n])}</text>`
      );
    }
    const graphs = series.map(({ color, values }) => {
      const id = 'swa-curve-' + ++chartId;
      const path = values
        .map((v, i) => {
          if (i === 0) return 'M' + x(i) + ' ' + y(v);
          // Limit tangents at each local extremum to keep interpolation within observed values.
          const slope = (j) => {
            const before = values[j] - values[j - 1],
              after = values[j + 1] - values[j];
            if (j === 0) return after;
            if (j === values.length - 1) return before;
            return before * after > 0 ? (2 * before * after) / (before + after) : 0;
          };
          const before = x(i - 1) + step / 3,
            after = x(i) - step / 3;
          return `C${before} ${y(values[i - 1] + slope(i - 1) / 3)} ${after} ${y(v - slope(i) / 3)} ${x(i)} ${y(v)}`;
        })
        .join(' ');
      return `<defs><linearGradient id="${id}" x1="0" x2="0" y1="0" y2="1"><stop stop-color="${color}" stop-opacity=".16"/><stop offset="1" stop-color="${color}" stop-opacity=".005"/></linearGradient></defs>
        <path d="${path} L${x(points.length - 1)} ${bottom} L${x(0)} ${bottom}Z" fill="url(#${id})"/>
        <path d="${path}" stroke="${color}" fill="none" stroke-width="2.15" stroke-linecap="round"/>
        ${step > 12 ? values.map((v, i) => `<circle cx="${x(i)}" cy="${y(v)}" r="${step > 22 ? 3.3 : 2.2}" fill="${color}"/>`).join('') : ''}`;
    });
    el.innerHTML = `<svg width="100%" height="100%" viewBox="0 0 ${w} ${h}" aria-hidden="true">${ticks.join('')}${graphs.join('')}<g class="swa-cursor"></g></svg><div class="swa-tooltip" role="status" hidden></div>`;
    const tip = el.querySelector('.swa-tooltip'),
      cursor = el.querySelector('.swa-cursor');
    let active = -1;
    function inspect(idx) {
      const i = Math.max(0, Math.min(points.length - 1, idx));
      if (i === active) return;
      active = i;
      cursor.innerHTML =
        `<path d="M${x(i)} ${top} V${bottom}" stroke="var(--swa-muted)" stroke-dasharray="3 3"/>` +
        series
          .map(
            (s) =>
              `<circle cx="${x(i)}" cy="${y(s.values[i])}" r="5" stroke="var(--swa-bg)" stroke-width="2" fill="${s.color}"/>`
          )
          .join('');
      tip.innerHTML =
        `<b>${labelAt(points[i], true)}${isMain && isCumulative() ? ' · cumul' : ''}</b>` +
        series
          .map(
            (s) =>
              `<span><i style="background:${s.color}"></i>${isMain ? (s.key === 'gross' ? 'Entrées' : 'Sorties') : trafficNames[k] || tiles[k]} <b>${format(s.key, s.values[i])}</b></span>`
          )
          .join('') +
        (isMain && series.length === 2
          ? `<span>Bénéfice <b>${money(series[0].values[i] - series[1].values[i])}</b></span>`
          : '');
      tip.hidden = false;
      tip.style.left =
        Math.max(0, Math.min(w - tip.offsetWidth, x(i) + (x(i) < w / 2 ? 12 : -12 - tip.offsetWidth))) + 'px';
    }
    function clear() {
      tip.hidden = true;
      cursor.replaceChildren();
      active = -1;
    }
    el.onpointermove = el.onpointerdown = (e) =>
      inspect(Math.round((e.clientX - el.getBoundingClientRect().left - x(0)) / step));
    el.onpointerleave = (e) => {
      if (e.pointerType !== 'touch') clear();
    };
    el.onblur = clear;
    el.onfocus = () => {
      if (active < 0) inspect(0);
    };
    el.onkeydown = (e) => {
      if (e.key === 'Escape') return clear();
      const position = { Home: 0, End: points.length - 1, ArrowRight: active + 1, ArrowLeft: active - 1 }[
        e.key
      ];
      if (position !== undefined) {
        e.preventDefault();
        inspect(position);
      }
    };
  }
  const resize = new ResizeObserver((entries) => {
    for (const entry of entries) if (entry.target.isConnected) drawChart(entry.target);
  });
  function datePicker() {
    modal(
      'Choisir les dates',
      `<form data-picker>
      <div class="swa-fields"><label>Du<input type="date" name="start" min="2000-01-01" max="${today()}" value="${esc(start)}" required></label>
      <label>Au<input type="date" name="end" min="2000-01-01" max="${today()}" value="${esc(end)}" required></label></div>
      <div class="swa-calendar"></div><small>Choisis un jour ou deux dates. Période de 366 jours maximum, en UTC.</small>
      <p role="alert"></p><footer>${btn('close', 'Annuler')}<button type="submit">Appliquer</button></footer></form>`
    );
    const f = $('[data-picker]'),
      a = f.elements.start,
      b = f.elements.end;
    let month = end.slice(0, 7) + '-01',
      choosingEnd = false;
    function draw() {
      const first = (new Date(month).getUTCDay() + 6) % 7;
      const days = new Date(Date.UTC(+month.slice(0, 4), +month.slice(5, 7), 0)).getUTCDate();
      $('.swa-calendar').innerHTML =
        `<div>${tool('back', 'chevron-left', 'Mois précédent')}<b>${fmt(month, { month: 'long', year: 'numeric' })}</b>${tool('next', 'chevron-left', 'Mois suivant')}</div>
        <section>${['L', 'M', 'M', 'J', 'V', 'S', 'D'].map((d) => '<small>' + d + '</small>').join('')}${'<i></i>'.repeat(first)}
        ${Array.from({ length: days }, (_, i) => {
          const d = shift(month, i);
          return btn(
            'pick:' + d,
            i + 1,
            d === a.value || d === b.value ? 'on' : d > a.value && d < b.value ? 'between' : '',
            'aria-label="' + fmt(d) + '" ' + (d > today() ? 'disabled' : '')
          );
        }).join('')}</section>`;
      $('[data-stat=next]').disabled = month.slice(0, 7) >= today().slice(0, 7);
      $('[data-stat=back]').disabled = month <= '2000-01-01';
    }
    f.onclick = (e) => {
      const [action, d] = e.target.closest('[data-stat]')?.dataset.stat.split(':') || [];
      if (action === 'pick') {
        if (!choosingEnd) a.value = b.value = d;
        else if (d < a.value) {
          b.value = a.value;
          a.value = d;
        } else b.value = d;
        choosingEnd = !choosingEnd;
      } else if (action === 'next') month = shift(month, 32).slice(0, 7) + '-01';
      else if (action === 'back') month = shift(month, -1).slice(0, 7) + '-01';
      else return;
      draw();
    };
    f.onchange = (e) => {
      if (e.target.value) {
        month = e.target.value.slice(0, 7) + '-01';
        choosingEnd = false;
        draw();
      }
    };
    f.onsubmit = (e) => {
      e.preventDefault();
      if (b.value < a.value || Date.parse(b.value) - Date.parse(a.value) > 365 * 86400000) {
        $('[data-picker] [role=alert]').textContent =
          'La fin doit suivre le début, dans une limite de 366 jours.';
        return;
      }
      preset = 'custom';
      start = a.value;
      end = b.value;
      dialog.close();
      refresh();
    };
    draw();
  }
  function edit(newView, reset = false) {
    const active = newView ? 'custom' : tab;
    const previous = reset
      ? active === 'custom'
        ? layout.home
        : layout[active]
      : views[active] || views[tab];
    modal(
      newView ? 'Ma vue' : 'Personnaliser le dashboard',
      `<form data-custom>
    ${newView ? '' : '<label>Apparence<select name="design"><option value="statistics">Statistiques</option><option value="performance">Performances</option><option value="clean">Shopway clean</option><option value="rewards">Content Rewards</option></select></label>'}
    <p>Choisis les cartes à afficher. La première occupe toute la largeur.</p>
    <div class="swa-checks">${[...new Set([...previous, ...Object.keys(tiles)])].map((k) => `<label><input type="checkbox" name="tile" value="${k}" ${previous.includes(k) ? 'checked' : ''}>${tiles[k]}${tool('up:' + k, 'up', 'Monter · ' + tiles[k])}</label>`).join('')}</div>
    <p role="alert"></p><footer>${btn('reset', 'Réinitialiser')}<button type="submit">Enregistrer</button></footer></form>`
    );
    const f = $('[data-custom]');
    f.onclick = (e) => {
      const button = e.target.closest('button');
      if (!button) return;
      if (button.dataset.stat === 'reset') {
        edit(newView, true);
      }
      if (button.dataset.stat?.startsWith('up:')) {
        const label = button.closest('label');
        if (label.previousElementSibling) {
          label.parentElement.insertBefore(label, label.previousElementSibling);
          button.focus();
        }
      }
    };
    f.onsubmit = (e) => {
      e.preventDefault();
      const fields = new FormData(f),
        selected = fields.getAll('tile');
      const design = fields.get('design');
      if (design && design !== 'statistics') {
        dialog.close();
        return selectDesign(design);
      }
      if (!selected.length) {
        $('[data-custom] [role=alert]').textContent = 'Choisis au moins une carte.';
        return;
      }
      if (newView) tabs.custom = 'Ma vue';
      views[active] = selected;
      tab = active;
      dialog.close();
      persist();
      controls();
      paint();
    };
  }
  function rowsFor(k) {
    if (k === 'events')
      return [
        ['Date UTC', 'Produit', 'Source', 'Montant brut EUR', 'État'],
        ...data.events.map((x) => [
          x.date,
          x.product,
          x.source,
          money(x.amount),
          x.status === 'paid' ? 'Payé' : 'Remboursé',
        ]),
      ];
    if (Array.isArray(data[k]))
      return [
        [tiles[k], currencyKeys.includes(k) ? 'Montant EUR' : 'Nombre'],
        ...data[k].map((x) => [x.label, format(k, x.value)]),
      ];
    const fields =
      k === 'all'
        ? [
            'gross',
            'refunds',
            'ads',
            'card',
            'profit',
            'orders',
            'returns',
            'buyers',
            'visitors',
            'views',
            'checkouts',
            'mrr',
            'members',
            'churn',
            'disputes',
            'refundRate',
          ]
        : k === 'cash' || k === 'profit'
          ? ['gross', 'refunds', 'ads', 'card', 'profit']
          : k === 'traffic'
            ? Object.keys(trafficNames)
            : [k];
    return [
      ['Date UTC', ...fields.map((f) => tiles[f] || trafficNames[f])],
      ...data.points.map((p) => [p.label, ...fields.map((f) => format(f, p[f]))]),
      ['Total', ...fields.map((f) => format(f, data.totals[f]))],
    ];
  }
  function csv(k) {
    const safe = (v) =>
      '"' +
      (/^[=+@\t\r-]/.test(String(v)) && !/^-\d/.test(String(v)) ? "'" : '') +
      String(v).replaceAll('"', '""') +
      '"';
    const rows = rowsFor(k);
    const file = new Blob(['\ufeff' + rows.map((row) => row.map(safe).join(';')).join('\r\n')], {
      type: 'text/csv;charset=utf-8',
    });
    const a = document.createElement('a');
    a.download = `shopway-demo-${k}-${start}-${end}.csv`;
    a.href = URL.createObjectURL(file);
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }
  const caption = () =>
    esc(data.products.find((p) => p.id === product)?.name || 'Tous les produits') +
    ' · ' +
    fmt(start) +
    (start === end ? '' : ' – ' + fmt(end)) +
    ' · Démo';
  function report(k) {
    const [heads, ...rows] = rowsFor(k);
    modal(
      tiles[k] || 'Rapport de la période',
      `<small>${caption()}</small><p>${info[k] || 'Montants en euros, par tranche horaire ou par jour. Dépenses, litiges et abonnements simulés.'}</p>
      <div class="swa-table"><table><thead><tr>${heads.map((h) => '<th>' + esc(h) + '</th>').join('')}</tr></thead><tbody>
      ${rows.map((row) => '<tr>' + row.map((v) => '<td>' + esc(v) + '</td>').join('') + '</tr>').join('')}</tbody></table></div>
      <footer>${btn('reports', 'Tous les rapports')}${btn('csv:' + k, icon('download') + 'Exporter en CSV')}</footer>`
    );
  }
  function reports() {
    modal(
      'Rapports',
      `<p>${caption()}</p><div class="swa-reports">${['all', ...new Set([...views[tab], ...Object.keys(tiles)])].map((k) => btn('detail:' + k, (tiles[k] || 'Rapport complet') + glyph('right'))).join('')}</div>`
    );
  }
  function activity(live) {
    modal(
      live ? 'Vue en direct' : 'Activité des paiements',
      `<p>${caption()}</p><small>${live ? 'Lecture toutes les 60 s · ' + new Date().toLocaleTimeString('fr-FR') + ' · ' : ''}Jusqu’aux 100 derniers paiements de démonstration de la période.</small>${events(100)}<footer>${btn('csv:events', 'Exporter en CSV')}${btn(live ? 'refresh-live' : 'refresh', 'Actualiser')}</footer>`
    );
    clearInterval(liveTimer);
    if (live)
      liveTimer = setInterval(() => {
        if (!document.hidden && dialog.open) refresh('live');
      }, 60000);
  }
  async function refresh(mode = '') {
    const id = ++pending;
    controls();
    if (!mode) {
      panel.setAttribute('aria-busy', 'true');
      panel.innerHTML = '<p class="swa-loading" role="status">Lecture des statistiques…</p>';
      resize.disconnect();
    }
    try {
      const payload = await request(
        '/api/dashboard/statistics?' + new URLSearchParams({ start, end, product })
      );
      if (dead || pending !== id) return;
      data = payload;
      persist();
      controls();
      paint();
      if (mode && dialog.open) activity(mode === 'live');
    } catch (e) {
      if (dead || pending !== id) return;
      if (mode) {
        toast(e.message, 'error');
        return;
      }
      data = null;
      panel.innerHTML = `<div role="alert">${esc(e.message)} ${btn('retry', 'Réessayer')} ${btn('default', 'Rétablir les filtres')}</div>`;
    } finally {
      if (!dead && pending === id) panel.removeAttribute('aria-busy');
    }
  }
  dialog.onclose = () => clearInterval(liveTimer);
  root.addEventListener('change', (e) => {
    const f = e.target.dataset.field,
      v = e.target.value;
    if (f === 'period') {
      if (v === 'custom') {
        e.target.value = preset;
        datePicker();
        return;
      }
      preset = v;
      setDates();
      refresh();
    }
    if (f === 'product') {
      product = v;
      refresh();
    }
    if (f === 'curve') {
      cumulative = v === 'sum';
      persist();
      paint();
    }
    if (f === 'traffic') {
      traffic = v;
      persist();
      paint();
    }
  });
  root.addEventListener('click', (e) => {
    if (e.target === dialog) {
      const r = dialog.getBoundingClientRect();
      if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom)
        dialog.close();
      return;
    }
    const action = e.target.closest('button[data-stat]');
    if (!action) return;
    const [cmd, k] = action.dataset.stat.split(':');
    if (cmd === 'close') return dialog.close();
    if (cmd === 'default') {
      product = '';
      preset = 'today';
      setDates();
      return refresh();
    }
    if (cmd === 'retry') return refresh();
    if (cmd === 'dates') return datePicker();
    if (cmd === 'tab') {
      tab = k;
      window.scrollTo(0, 0);
      persist();
      controls();
      if (data && !panel.hasAttribute('aria-busy')) paint();
      return;
    }
    if (!data || panel.hasAttribute('aria-busy')) return;
    if (cmd === 'series') {
      focusSeries = k === focusSeries ? '' : k;
      paint();
    }
    if (cmd === 'edit' || cmd === 'new') edit(cmd === 'new');
    if (cmd === 'reports') reports();
    if (cmd === 'detail') report(k);
    if (cmd === 'csv') csv(k);
    if (cmd === 'about') explain();
    if (cmd === 'activity' || cmd === 'live') activity(cmd === 'live');
    if (cmd === 'refresh' || cmd === 'refresh-live') refresh(cmd === 'refresh-live' ? 'live' : 'activity');
  });
  refresh();
  return () => {
    dead = true;
    clearInterval(liveTimer);
    resize.disconnect();
    dialog.close();
  };
};
