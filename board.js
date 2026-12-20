'use strict';
window.shopwayBoard = function ({
  api,
  esc,
  icon,
  state,
  avatar,
  library,
  tracking,
  toast,
  navigate,
  draw,
  refresh,
  openIdea,
}) {
  const views = new Map(),
    processing = new Set();
  const root = () => document.querySelector('.swb');
  const $ = (s) => root()?.querySelector(s);
  const mine = (rows, who = avatar()) => rows.filter((x) => x.avatar === who);
  const cards = () => mine(state().board);
  const card = (k) => cards().find((x) => x.id === k);
  const current = () => state().avatars.find((a) => a.id === avatar());
  const post = (who, data) => api('board', { avatar: who, ...data });
  const key = (who) => 'shopway-table-' + who;
  const compact = () => matchMedia('(max-width:760px)').matches;
  function view(who = avatar()) {
    if (!views.has(who)) {
      const saved = JSON.parse(sessionStorage.getItem(key(who)) || '{}');
      views.set(who, {
        x: 0,
        y: 0,
        z: 1,
        chosen: [],
        panel: '',
        section: 'Résumé',
        source: 'collection',
        filter: '',
        rank: 'latest',
        query: '',
        form: '',
        input: '',
        ...saved,
      });
    }
    return views.get(who);
  }
  function remember() {
    const { x, y, z, chosen, panel, section } = view();
    sessionStorage.setItem(
      key(avatar()),
      JSON.stringify({ x, y, z, chosen, panel: panel === 'detail' ? panel : '', section })
    );
  }
  const tools = {
    note: 'M15 3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10l6-6V5a2 2 0 0 0-2-2h-4Zm0 18v-6h6M7 8h10M7 12h5',
    stack: 'm12 3 10 5-10 5L2 8l10-5ZM2 12l10 5 10-5M2 16l10 5 10-5',
    spark: 'm10 4 2.4 6.6L19 13l-6.6 2.4L10 22l-2.4-6.6L1 13l6.6-2.4L10 4ZM19 2v6m-3-3h6',
    fit: 'M4 9V4h5m6 0h5v5M4 15v5h5m6 0h5v-5',
    expand: 'M9 4H4v5m11-5h5v5M4 15v5h5m6 0h5v-5M4 4l6 6m4 4 6 6M4 20l6-6m4-4 6-6',
    copy: 'M5 15H3V3h12v2M8 8h13v13H8z',
    play: 'M7 4v16l13-8Z',
    close: 'M6 6l12 12M6 18 18 6',
    minus: 'M5 12h14',
    check: 'm5 12 4 4L19 6',
    upload: 'M4 15v5h16v-5M12 16V4m-5 5 5-5 5 5',
    arrow: 'M12 20V4m-7 7 7-7 7 7',
    dots: 'M4 6h16M4 12h16M4 18h16',
    link: 'm10 14 4-4m-5-1 4-4a4.25 4.25 0 0 1 6 6l-4 4m0 0-4 4a4.25 4.25 0 0 1-6-6l4-4',
  };
  const svg = (k) =>
    tools[k]
      ? `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${tools[k]}"/></svg>`
      : icon(k);
  const btn = (act, text, symbol = '', v = '', cls = '', title = '') =>
    `<button type="button" class="${cls}" data-b="${act}" data-v="${esc(String(v))}" ${title ? 'title="' + esc(title) + '" aria-label="' + esc(title) + '"' : ''}>${symbol ? svg(symbol) : ''}${esc(text)}</button>`;
  const img = (s, frame) =>
    s
      ? `<img draggable="false" loading="lazy" referrerpolicy="no-referrer" alt="" src="${esc(s)}">`
      : frame
        ? `<img draggable="false" data-b-frame="${frame}" alt="">`
        : '';
  const amount = (n) => Number(n).toLocaleString('fr-FR', { notation: 'compact', maximumFractionDigits: 1 });
  const clock = (n) => Math.floor(n / 60) + ':' + String(Math.floor(n % 60)).padStart(2, '0');
  const coverUrl = (url) => {
    if (!url) return '';
    const u = new URL(url);
    const id = u.searchParams.get('v');
    return u.hostname === 'www.youtube.com' && /^[\w-]{11}$/.test(id)
      ? 'https://i.ytimg.com/vi/' + id + '/hqdefault.jpg'
      : '';
  };
  function enrich(c) {
    const src = state().sources.find((s) => s.id === (c.source || c.id));
    const r = state().tracking.items.find((r) => r.id === c.creative || (src && r.source === src.id));
    const p = state().collection.find((p) => p.source === src?.id);
    const url = c.url || src?.url || r?.url;
    const platform = c.note ? 'Note' : r?.kind === 'ad' ? 'Publicité' : src?.platform || 'Référence';
    return {
      ...c,
      url,
      platform,
      thumb: c.thumb || r?.thumb || coverUrl(url),
      frame: p?.frame ? src.id : '',
      views: c.views ?? r?.views ?? p?.views,
      duration: c.duration || p?.duration || r?.duration,
    };
  }
  function page() {
    return `<section class="swb" aria-label="Tableau de ${esc(current().name)}">
     <div class="swb-canvas" tabindex="0" aria-label="Tableau déplaçable. Utilise les flèches pour déplacer une sélection.">
       <div class="swb-world"></div><svg class="swb-links" aria-hidden="true"></svg>
       <div class="swb-empty"><div class="swb-symbol">${svg('stack')}</div><h2>Ton tableau de ${esc(current().name)}</h2>
       <form data-b-url>${svg('link')}<input name="url" aria-label="Lien vidéo" placeholder="Colle un lien vidéo…" required> <button type="submit" aria-label="Ajouter le lien">${svg('arrow')}</button></form>
       <div>${btn('browse', 'Ma bibliothèque', 'stack')}${btn('file', 'Importer', 'upload')}</div></div>
       <div class="swb-strip">${btn('add', 'Ajouter', 'plus', '', 'swb-main')}${btn('browse', '', 'stack', '', '', 'Bibliothèque et Tracking')}${btn('note', '', 'note', '', '', 'Ajouter une note')}</div>
       <div class="swb-zoom">${btn('out', '', 'minus', '', '', 'Réduire')}${btn('reset', '100 %', '', '', '', 'Taille réelle')}${btn('in', '', 'plus', '', '', 'Agrandir')}${btn('fit', '', 'fit', '', '', 'Tout afficher')}${btn('expand', '', 'expand', '', '', 'Agrandir le tableau')}</div>
       <div class="swb-bar"></div><input hidden type="file" accept="video/mp4,video/quicktime" data-b-file>
     </div><aside class="swb-aside" hidden></aside>
     <output class="swb-message" hidden aria-live="polite"></output>
     </section>`;
  }
  function bounds(rows) {
    const left = Math.min(...rows.map((b) => b.x)),
      top = Math.min(...rows.map((b) => b.y));
    return {
      left,
      top,
      w: Math.max(...rows.map((b) => b.x)) + 178 - left,
      h: Math.max(...rows.map((b) => b.y)) + 248 - top,
    };
  }
  function cover(c) {
    return `<span class="swb-image">${svg(c.note ? 'note' : 'play')}${img(c.thumb, c.frame)}
    <small>${esc(c.platform)}</small>${c.duration ? '<time>' + clock(c.duration) + '</time>' : ''}</span>`;
  }
  function renderCards() {
    if (!root()) return;
    const u = view(),
      rows = cards();
    u.chosen = u.chosen.filter((id) => card(id));
    const clusters = Map.groupBy(
      rows.filter((c) => c.cluster),
      (c) => c.cluster
    );
    $('.swb-empty').hidden = !!rows.length || !!u.panel;
    $('.swb-world').innerHTML =
      [...clusters]
        .map(
          ([key, rows]) =>
            `<div class="swb-cluster" data-cluster="${key}"><button type="button" data-pack="${key}">${svg('stack')}${esc(rows[0].label)} · ${rows.length}</button></div>`
        )
        .join('') +
      rows
        .map((row) => {
          const c = enrich(row);
          return `<article class="swb-tile ${c.note ? 'swb-paper' : ''}" data-node="${c.id}">
        <button type="button" data-open-card="${c.id}" aria-label="${esc(c.title)}">
         ${c.note ? '<span class="swb-jot">' + svg('note') + '<b>' + esc(c.title) + '</b><span>' + esc(c.note) + '</span></span>' : cover(c) + '<span class="swb-caption"><b>' + esc(c.title) + '</b><small>' + (c.analysed || c.replies ? svg('spark') : '') + esc([c.views != null ? amount(c.views) + ' vues' : '', c.format || '', !c.format && c.analysed ? 'Analysée' : ''].filter(Boolean).join(' · ') || c.platform) + '</small></span>'}
        </button>
        <button type="button" data-mark="${c.id}" aria-label="Sélectionner ${esc(c.title)}">${svg('check')}</button>
      </article>`;
        })
        .join('');
    for (const node of root().querySelectorAll('[data-b-frame]'))
      library.display(node, 'frame', avatar(), node.dataset.bFrame);
    place();
    selection();
  }
  function place() {
    const u = view();
    for (const el of root().querySelectorAll('[data-node]')) {
      const c = card(el.dataset.node);
      if (c) el.style.transform = 'translate(' + c.x + 'px,' + c.y + 'px)';
    }
    for (const el of root().querySelectorAll('[data-cluster]')) {
      const { left, top, w, h } = bounds(cards().filter((c) => c.cluster === el.dataset.cluster));
      Object.assign(el.style, {
        left: left - 13 + 'px',
        top: top - 49 + 'px',
        width: w + 26 + 'px',
        height: h + 62 + 'px',
      });
    }
    transform();
  }
  function transform() {
    const u = view(),
      canvas = $('.swb-canvas');
    if (!canvas) return;
    $('.swb-world').style.transform = 'translate(' + u.x + 'px,' + u.y + 'px) scale(' + u.z + ')';
    canvas.style.backgroundPosition = u.x + 'px ' + u.y + 'px';
    canvas.style.backgroundSize = 22 * Math.max(0.5, u.z) + 'px ' + 22 * Math.max(0.5, u.z) + 'px';
    $('[data-b=reset]').textContent = Math.round(100 * u.z) + ' %';
    const end = canvas.clientWidth;
    $('.swb-links').innerHTML =
      u.panel === 'detail' && !compact()
        ? u.chosen
            .map(card)
            .filter(Boolean)
            .map((c) => {
              const x = u.x + (c.x + 178) * u.z,
                y = u.y + (c.y + 104) * u.z;
              return `<path d="M ${x} ${y} C ${x + 66} ${y}, ${end - 100} 140, ${end} 140"/><circle cx="${x}" cy="${y}" r="3.5"/>`;
            })
            .join('')
        : '';
  }
  function zoom(z, px, py) {
    const u = view(),
      c = $('.swb-canvas');
    px ??= c.clientWidth / 2;
    py ??= c.clientHeight / 2;
    z = Math.min(2.4, Math.max(0.08, z));
    u.x = px - ((px - u.x) * z) / u.z;
    u.y = py - ((py - u.y) * z) / u.z;
    u.z = z;
    transform();
    remember();
  }
  function fit(rows = cards()) {
    if (!rows.length || !root()) return;
    const c = $('.swb-canvas'),
      u = view(),
      { left, top, w, h } = bounds(rows);
    u.z = Math.max(0.08, Math.min(1, (c.clientWidth - 64) / w, (c.clientHeight - 160) / h));
    u.x = (c.clientWidth - w * u.z) / 2 - left * u.z;
    u.y = (c.clientHeight - h * u.z) / 2 - top * u.z + 10;
    transform();
    remember();
  }
  function selection() {
    const u = view(),
      chosen = u.chosen;
    root()
      .querySelectorAll('[data-node]')
      .forEach((n) => {
        const checked = chosen.includes(n.dataset.node);
        n.dataset.picked = checked;
        n.querySelector('[data-mark]').setAttribute('aria-pressed', String(checked));
      });
    $('.swb-bar').innerHTML = chosen.length
      ? (chosen.length > 1 ? btn('group', 'Grouper', 'stack') + btn('align', 'Aligner') : '') +
        (chosen.some((id) => card(id)?.cluster) ? btn('unpack', 'Dissocier') : '') +
        btn('forget', 'Retirer') +
        (u.panel !== 'detail'
          ? btn('detail', 'IA' + (chosen.length > 1 ? ' · ' + chosen.length : ''), 'spark', '', 'swb-ai')
          : '')
      : '';
    transform();
    remember();
  }
  function choose(ids, show = true) {
    const u = view();
    u.chosen = ids;
    u.panel = ids.length && show ? 'detail' : '';
    u.section = 'Résumé';
    u.detail = null;
    u.input = '';
    u.form = '';
    panel();
    selection();
    if (u.panel) {
      const c = card(ids[0]),
        w = $('.swb-canvas').clientWidth;
      if (!compact() && c && u.x + (c.x + 178) * u.z > w - 36) {
        u.x = w - 56 - (c.x + 178) * u.z;
        transform();
        remember();
      }
      loadDetail();
    }
  }
  function toggle(id) {
    const { chosen } = view();
    choose(chosen.includes(id) ? chosen.filter((k) => k !== id) : [...chosen, id], false);
  }
  function message(msg = '') {
    const n = $('.swb-message');
    if (!n) return;
    n.textContent = msg;
    n.hidden = !msg;
    if (msg)
      setTimeout(() => {
        if (n.textContent === msg) n.hidden = true;
      }, 6500);
  }
  function error(e) {
    if (root()) message(e.message);
    else toast(e.message);
  }
  const busy = new Map();
  function progress() {
    if (!root()) return;
    const run = busy.get(avatar());
    const node = $('[data-b-progress]');
    if (node) {
      node.hidden = !run;
      node.textContent = run ? run.stage + ' · ' + Math.floor((Date.now() - run.start) / 1000) + ' s' : '';
    }
    for (const b of root().querySelectorAll('[data-b="analyse"],[data-b="draft"],[data-b-ask] button'))
      b.disabled = !!run;
  }
  async function loadDetail() {
    const who = avatar(),
      u = view(),
      id = u.chosen[0];
    if (!id) return;
    try {
      const d = await post(who, { action: 'detail', id });
      if (u.chosen[0] !== id) return;
      u.detail = d;
      if (avatar() === who && root() && u.panel === 'detail') panel();
    } catch (e) {
      if (avatar() === who) error(e);
    }
  }
  function panel() {
    const u = view(),
      n = $('.swb-aside');
    if (!n) return;
    n.hidden = !u.panel;
    $('.swb-empty').hidden = !!u.panel || !!cards().length;
    if (!u.panel) {
      n.innerHTML = '';
      return;
    }
    const name =
      u.panel === 'browse'
        ? 'Bibliothèque'
        : u.panel === 'add'
          ? 'Ajouter au tableau'
          : u.panel === 'note'
            ? 'Note'
            : u.panel === 'group'
              ? 'Nom du groupe'
              : 'Studio IA';
    const top = `<header><b>${svg(u.panel === 'detail' ? 'spark' : 'stack')}${name}</b>${btn('close', '', 'close', '', '', 'Fermer le panneau')}</header>`;
    let body = '';
    if (u.panel === 'browse') {
      const type =
        btn('source', 'Collection', '', 'collection', u.source === 'collection' ? 'on' : '') +
        btn('source', 'Tracking', '', 'tracking', u.source === 'tracking' ? 'on' : '');
      body = `<div class="swb-filter"><div class="swb-tabs">${type}</div>
      <input type="search" aria-label="Rechercher une miniature" data-b-search placeholder="Rechercher…" value="${esc(u.query)}">
      <select aria-label="Compte suivi" data-b-brand><option value="">Tous les comptes</option>${mine(
        state().competitors
      )
        .map((c) => `<option value="${c.id}" ${u.filter === c.id ? 'selected' : ''}>${esc(c.name)}</option>`)
        .join('')}</select>
      <div class="swb-tabs">${btn('rank', 'Récents', '', 'latest', u.rank === 'latest' ? 'on' : '') + btn('rank', 'Plus vus', '', 'views', u.rank === 'views' ? 'on' : '') + (u.source === 'tracking' ? btn('rank', 'Surperformances', '', 'ratio', u.rank === 'ratio' ? 'on' : '') : '')}</div></div>
      <div class="swb-tray"></div>`;
    } else if (u.panel === 'add')
      body = `<div class="swb-form"><form data-b-url><textarea required name="url" aria-label="Liens vidéo" placeholder="Un lien par ligne · TikTok, Instagram, YouTube"></textarea><button class="swb-main">Ajouter</button></form>${btn('file', 'Importer une vidéo', 'upload')}${btn('browse', 'Collection et Tracking', 'stack')}${btn('note', 'Nouvelle note', 'note')}</div>`;
    else if (u.panel === 'note' || u.panel === 'group') {
      const c = card(u.edit);
      body = `<form class="swb-form" data-b-entry><input name="title" required maxlength="${u.panel === 'note' ? 160 : 65}" placeholder="Titre" aria-label="Titre" value="${esc(c?.title || '')}">
       ${u.panel === 'note' ? '<textarea required name="note" aria-label="Texte" maxlength="6000" placeholder="Note, angle ou consigne…">' + esc(c?.note || '') + '</textarea>' : ''}
       <button class="swb-main">Enregistrer</button></form>`;
    } else body = detail();
    n.innerHTML = top + body;
    if (u.panel === 'browse') tray();
    if (u.panel === 'detail') {
      progress();
      const movie = n.querySelector('video');
      if (movie && u.detail?.source) library.display(movie, 'video', avatar(), u.detail.source);
    }
    if (['note', 'add', 'group'].includes(u.panel)) n.querySelector('input,textarea')?.focus();
    transform();
  }
  function tray() {
    const u = view(),
      tracking = u.source === 'tracking';
    let rows = mine(tracking ? state().tracking.items : state().sources).map((c) =>
      enrich({ ...c, creative: tracking ? c.id : undefined })
    );
    rows = rows.filter(
      (c) =>
        (!u.filter || u.filter === c.competitor) &&
        [c.title, c.platform, c.url, c.format, c.hook].join(' ').toLowerCase().includes(u.query.toLowerCase())
    );
    if (u.rank === 'views') rows.sort((a, b) => (b.views ?? -1) - (a.views ?? -1));
    if (tracking && u.rank === 'ratio')
      rows = rows.filter((c) => c.relative != null).sort((a, b) => b.relative - a.relative);
    $('.swb-tray').innerHTML =
      rows
        .map((c) => {
          const added = cards().some((b) =>
            tracking ? b.creative === c.id || (b.source && b.source === c.source) : b.source === c.id
          );
          return `<button type="button" data-b="pick" data-v="${c.id}" title="${esc(c.title)}">${cover(c)}<b>${esc(c.title)}</b><small>${added ? 'Sur le tableau' : c.relative != null ? '× ' + esc(String(c.relative)) + ' la médiane' : c.views != null ? amount(c.views) + ' vues' : '+ Ajouter'}</small></button>`;
        })
        .join('') ||
      '<p>' +
        (u.rank === 'ratio'
          ? 'Il faut au moins quatre relevés de vues comparables pour un même compte.'
          : 'Aucun contenu pour cette sélection.') +
        '</p>';
    for (const node of $('.swb-tray').querySelectorAll('[data-b-frame]'))
      library.display(node, 'frame', avatar(), node.dataset.bFrame);
  }

  function detail() {
    const u = view(),
      d = u.detail;
    if (!d) return '<div class="swb-form">Ouverture…</div>';
    const c = enrich(card(d.id)),
      a = d.analysis;
    const sections = ['Résumé', 'Script', 'Plans', 'Versions'];
    const text = (title, value) =>
      value
        ? `<section><div><b>${esc(title)}</b>${btn('copy', '', 'copy', '', '', 'Copier')}</div><p>${esc(value)}</p></section>`
        : '';
    const source = d.url
      ? `<a href="${esc(d.url)}" target="_blank" rel="noopener noreferrer">Source ↗</a>`
      : '';
    const canAnalyse = d.source && !d.note;
    const ready = d.transcript || d.note || d.context || a.summary;
    let body = '';
    if (u.section === 'Résumé') {
      body =
        (d.video || d.platform === 'Fichier'
          ? '<video controls playsinline preload="metadata"></video>'
          : '') +
        text('Résumé', a.summary) +
        text('Note', d.note) +
        text('Repères de veille', d.context);
      if (!a.summary && !d.note)
        body += `<p>${canAnalyse ? 'L’analyse utilise le son et les images accessibles sur le Mac.' : 'Archive de veille. Ajoute la vidéo pour analyser son et images.'}</p>`;
      if (a.samples?.length)
        body += `<details><summary>${a.samples.length} images examinées</summary>${a.samples.map((s) => `<p>${d.video ? btn('seek', clock(s.time), 'play', s.time) : clock(s.time)} · <b>${esc(s.label)}</b>${s.text ? '<br>' + esc(s.text) : ''}</p>`).join('')}<small>Format et texte détectés à vérifier.</small></details>`;
      if (d.note) body += btn('edit', 'Modifier la note', 'note', c.id);
    } else if (u.section === 'Script') {
      body = text('Original', d.transcript) + text('Traduction française', d.translation);
    } else if (u.section === 'Plans') {
      body =
        text('Prompt de tournage', a.prompt) +
        (a.shots?.length
          ? '<b>Plans à réaliser</b>' +
            a.shots.map((s, i) => `<p><b>${i + 1} · ${esc(s.kind)}</b><br>${esc(s.direction)}</p>`).join('')
          : '');
    } else {
      body =
        d.answers
          .map(
            (r) =>
              `<article>${text(r.question || (r.kind === 'draft' ? 'Version pour ' + current().name : 'Réponse'), r.answer)}<div class="swb-output">${btn('pin', 'Sur le tableau', 'note', r.job)}${btn('idea', r.idea ? 'Ouvrir la fiche' : 'Créer une idée', 'book', r.job)}</div></article>`
          )
          .join('') + d.scripts.map((s, i) => text('Collection · version ' + (i + 1), s)).join('');
    }
    const label = u.chosen.length > 1 ? u.chosen.length + ' cartes · ' + d.title : d.title;
    return `<div class="swb-context">${img(c.thumb)}<div><b>${esc(label)}</b><small>${esc(current().name)} · ${esc(current().product)} ${source}</small></div></div>
    <div class="swb-tabs">${sections.map((k) => btn('section', k, '', k, u.section === k ? 'on' : '')).join('')}</div>
    <div class="swb-scroll">${body || '<p>' + (u.section === 'Versions' ? 'Les réponses et les adaptations apparaîtront ici.' : 'Analyse la vidéo pour compléter cette section.') + '</p>'}
    ${(a.warnings || []).map((x) => '<small>' + esc(x) + '</small>').join('')}</div>
    <div class="swb-foot">
    <small data-b-progress role="status" hidden></small>
    ${u.chosen.length > 1 ? '<small>L’analyse porte sur la première carte. L’écriture utilise les textes disponibles de la sélection.</small>' : ''}
    <div>${canAnalyse ? btn('analyse', a.summary ? 'Réanalyser' : 'Analyser', 'spark', '', 'swb-ai') : ''}${ready ? btn('draft', avatar() === 'self' ? 'Adapter à mon profil' : 'Adapter à ' + current().name, '', '', 'swb-main') : ''}</div>
    <form data-b-ask><textarea aria-label="Question ou consigne" rows="2" maxlength="1200" placeholder="Pose une question ou précise le format…">${esc(u.input)}</textarea><button title="Poser la question" aria-label="Poser la question">${svg('arrow')}</button></form></div>`;
  }
  async function processRun(who, run, resume = false) {
    if (busy.has(who)) throw Error('Une analyse est déjà en cours.');
    const pending = 'shopway-table-run-' + who;
    const { ids, job, question, mode } = run;
    const u = view(who);
    busy.set(who, run);
    const report = (stage) => {
      run.stage = stage;
      if (who === avatar()) progress();
    };
    report('Connexion au Mac');
    try {
      if (!resume) {
        const payload = await post(who, { action: 'context', mode, question, ids });
        await library.mac('board', who, job, payload);
        sessionStorage.setItem(pending, JSON.stringify({ ...run, question: undefined }));
      }
      let output,
        originalQuestion = question;
      while (!output) {
        if (Date.now() - run.start > 510000) throw Error('Délai dépassé. Relance le traitement.');
        const r = await library.mac('progress', who, job);
        if (r.error) throw Error(r.error);
        if (r.done && !r.output) throw Error('Aucun résultat disponible.');
        report(r.stage || 'Analyse');
        output = r.output;
        originalQuestion ??= r.question;
        if (!output) await new Promise((r) => setTimeout(r, 1400));
      }
      report('Enregistrement');
      await post(who, { action: 'result', id: ids[0], job, mode, question: originalQuestion || '', output });
      await refresh();
      if (avatar() === who && root()) {
        renderCards();
        if (u.chosen[0] === ids[0]) {
          u.section = mode === 'analyse' ? 'Résumé' : 'Versions';
          if (u.input === question) u.input = '';
          await loadDetail();
          remember();
        } else message('Résultat enregistré sur la carte.');
      }
    } catch (e) {
      if (who === avatar()) error(e);
    } finally {
      busy.delete(who);
      sessionStorage.removeItem(pending);
      if (avatar() === who) progress();
    }
  }
  async function preview(who, c) {
    if (!c.url || (c.thumb && c.thumb !== coverUrl(c.url)) || c.frame || !c.source || processing.has(c.id))
      return;
    processing.add(c.id);
    try {
      const r = await tracking.lookup(c.url, who);
      if (!r.thumb && !r.title) return;
      const data = {
        action: 'preview',
        id: c.id,
        title: r.title?.trim().slice(0, 160),
        thumb: r.thumb || undefined,
        views: r.views ?? undefined,
        duration: r.duration || undefined,
      };
      await post(who, data);
      const entry = state().board.find((x) => x.id === c.id);
      if (entry) {
        for (const k of ['thumb', 'title', 'views', 'duration']) if (data[k] != null) entry[k] = data[k];
        if (who === avatar() && root() && !view().drag) {
          renderCards();
          const u = view();
          if (u.detail?.id === c.id && u.panel === 'detail' && data.title) {
            u.detail.title = data.title;
            const label = $('.swb-context b');
            if (label)
              label.textContent = (u.chosen.length > 1 ? u.chosen.length + ' cartes · ' : '') + data.title;
          }
        }
      }
    } catch {
      /* The link stays usable when a host declines an unfurl. */
    } finally {
      processing.delete(c.id);
    }
  }
  async function add(items, fromTracking = false, position, thumbnail) {
    const who = avatar(),
      u = view(),
      rows = cards();
    const columns = Math.max(1, Math.min(5, Math.floor((($('.swb-canvas')?.clientWidth || 850) - 60) / 194)));
    const taken = (x, y) => rows.some((c) => Math.abs(c.x - x) < 190 && Math.abs(c.y - y) < 266);
    let x = position?.x ?? 70,
      y = position?.y ?? 100;
    if (!position) {
      if (items.length > 1 && rows.length) y = Math.max(...rows.map((b) => b.y)) + 325;
      else
        while (taken(x, y)) {
          x += 194;
          if (x >= 70 + columns * 194) {
            x = 70;
            y += 272;
          }
        }
    }
    const { ids } = await post(who, { action: 'add', items, x, y, columns });
    if (thumbnail) await post(who, { action: 'preview', id: ids[0], thumb: thumbnail });
    await refresh();
    if (avatar() !== who) return;
    const added = ids.map(card).filter(Boolean);
    if (fromTracking) {
      library.reset('board');
      u.panel = ids.length === 1 ? 'detail' : '';
      u.section = 'Résumé';
      u.detail = null;
      u.chosen = ids;
      u.reveal = true;
      navigate('studio');
    } else if (root()) {
      const browse = u.panel === 'browse' && !compact();
      u.chosen = browse ? [] : ids;
      u.panel = browse ? 'browse' : '';
      u.detail = null;
      panel();
      renderCards();
      if (!position) fit(rows.length && rows.length + items.length <= 8 ? cards() : added);
      if (ids.length === 1 && !browse && !position) {
        choose(ids);
        if (!compact()) fit(rows.length && rows.length + items.length <= 8 ? cards() : added);
      }
    }
    let i = 0;
    const worker = async () => {
      while (i < added.length) await preview(who, enrich(added[i++]));
    };
    await Promise.all([worker(), worker()]);
  }
  async function file(file) {
    const who = avatar();
    if (!file?.size || file.size > 48 * 1048576 || !['video/mp4', 'video/quicktime'].includes(file.type))
      throw Error('Choisis un MP4 ou MOV de 48 Mo maximum.');
    message('Import sur le Mac…');
    await library.mac('info', who);
    const digest = Array.from(
      new Uint8Array(await crypto.subtle.digest('SHA-256', await file.arrayBuffer())),
      (b) => b.toString(16).padStart(2, '0')
    ).join('');
    const { id } = await api('localmovie', {
      avatar: who,
      title: file.name.slice(0, 160),
      url: '',
      transcript: '',
      digest,
    });
    await library.mac('upload', who, id, file);
    const v = document.createElement('video');
    v.muted = true;
    const url = URL.createObjectURL(file);
    let thumb;
    try {
      const frame = new Promise((ok, no) => {
        v.onloadeddata = () => {
          v.currentTime = Math.min(0.5, v.duration / 2);
        };
        v.onseeked = ok;
        v.onerror = no;
        v.src = url;
      });
      await Promise.race([frame, new Promise((_, no) => setTimeout(no, 4000))]);
      const canvas = document.createElement('canvas');
      canvas.width = 300;
      canvas.height = (300 * v.videoHeight) / v.videoWidth;
      canvas.getContext('2d').drawImage(v, 0, 0, canvas.width, canvas.height);
      const jpeg = await new Promise((r) => canvas.toBlob(r, 'image/jpeg', 0.8));
      if (jpeg) thumb = await tracking.compress(jpeg);
    } catch {
      /* The analyser will also extract a frame. */
    } finally {
      URL.revokeObjectURL(url);
    }
    if (avatar() !== who) return;
    message('');
    await add([{ type: 'source', id }], false, null, thumb);
  }
  async function savePositions(ids) {
    const who = avatar();
    const points = ids
      .map(card)
      .filter(Boolean)
      .map(({ x, y, id }) => ({ id, x, y }));
    if (!points.length) return;
    try {
      await post(who, { action: 'move', points });
    } catch (e) {
      await refresh();
      if (root() && avatar() === who) renderCards();
      throw e;
    }
  }
  async function group(label) {
    await post(avatar(), { action: 'group', ids: view().chosen, label });
    await refresh();
    if (root()) {
      view().panel = '';
      panel();
      renderCards();
    }
  }
  async function act(k, v, b) {
    const u = view(),
      who = avatar(),
      ids = u.chosen.slice(),
      c = $('.swb-canvas');
    if (k === 'seek') {
      const movie = $('.swb-scroll video');
      if (!movie || movie.hidden || movie.error || !movie.readyState)
        throw Error('Lecture indisponible. Vérifie le fichier sur le Mac.');
      movie.pause();
      movie.currentTime = Number(v);
      movie.scrollIntoView({ block: 'nearest' });
      return;
    }
    if (k === 'detail') return choose(ids);
    if (k === 'close') return choose([], false);
    if (k === 'file') return $('[data-b-file]').click();
    if (k === 'fit') return fit();
    if (k === 'in' || k === 'out' || k === 'reset')
      return zoom(k === 'reset' ? 1 : u.z * (k === 'in' ? 1.2 : 1 / 1.2));
    if (k === 'expand') {
      root().classList.toggle('swb-large');
      transform();
      return;
    }
    if (k === 'copy') {
      await navigator.clipboard.writeText(b.closest('section').querySelector('p').textContent);
      return message('Copié');
    }
    if (k === 'pin') {
      const version = u.detail?.answers.find((a) => a.job === v);
      if (!version) return;
      const title = (
        (version.kind === 'draft' ? 'Version de ' + current().name : 'Réponse') +
        ' · ' +
        u.detail.title
      ).slice(0, 160);
      b.disabled = true;
      try {
        await add([{ type: 'note', title, note: version.answer }]);
      } finally {
        b.disabled = false;
      }
      return;
    }
    if (k === 'idea') {
      const r = await post(who, { action: 'idea', id: ids[0], job: v });
      await refresh();
      if (avatar() === who && root()) openIdea(r.id);
      return;
    }
    if (['add', 'browse', 'note', 'group', 'edit'].includes(k)) {
      u.panel = k === 'edit' ? 'note' : k;
      u.edit = v;
      panel();
      selection();
      return;
    }
    if (k === 'unpack') return group('');
    if (k === 'rank' || k === 'source') {
      u[k] = v;
      if (k === 'source') u.rank = 'latest';
      panel();
      return;
    }
    if (k === 'pick') return add([{ type: u.source === 'collection' ? 'source' : 'creative', id: v }]);
    if (k === 'section') {
      u.section = v;
      panel();
      remember();
      return;
    }
    if (['analyse', 'ask', 'draft'].includes(k)) {
      if (k !== 'analyse' && ids.length > 8) throw Error('Choisis jusqu’à huit cartes pour la rédaction.');
      if (k === 'ask' && !u.input.trim()) throw Error('Écris ta question.');
      return processRun(who, {
        mode: k,
        ids: k === 'analyse' ? ids.slice(0, 1) : ids,
        question: k === 'analyse' ? '' : u.input.trim(),
        job: crypto.randomUUID(),
        start: Date.now(),
      });
    }
    if (k === 'forget') {
      if (
        !confirm(
          'Retirer les cartes et leurs analyses du tableau ? Les sources et les idées enregistrées sont conservées.'
        )
      )
        return;
      await post(who, { action: 'remove', ids });
      await refresh();
      if (avatar() !== who || !root()) return;
      choose([]);
      renderCards();
      return;
    }
    if (k === 'align') {
      const rows = ids.map(card),
        { left, top } = bounds(rows),
        n = Math.max(1, Math.min(5, Math.ceil(Math.sqrt(rows.length * 1.6))));
      rows.forEach((c, i) => Object.assign(c, { x: left + (i % n) * 194, y: top + Math.floor(i / n) * 272 }));
      place();
      fit(rows);
      await savePositions(ids);
    }
  }

  function mount() {
    const el = root();
    if (!el) return;
    const who = avatar(),
      u = view(),
      canvas = $('.swb-canvas');
    u.drag = null;
    if (!card(u.chosen[0]) && u.panel === 'detail') u.panel = '';
    renderCards();
    panel();
    if (u.reveal) {
      fit(u.chosen.map(card).filter(Boolean));
      u.reveal = false;
    }
    if (u.panel === 'detail') loadDetail();
    const resume = sessionStorage.getItem('shopway-table-run-' + who);
    if (resume && !busy.has(who)) processRun(who, JSON.parse(resume), true).catch(error);
    const observer = new ResizeObserver(() => {
      if (!el.isConnected) observer.disconnect();
      else transform();
    });
    observer.observe(canvas);
    el.addEventListener(
      'error',
      (e) => {
        if (e.target instanceof HTMLImageElement) e.target.hidden = true;
      },
      true
    );
    el.addEventListener('click', async (e) => {
      const b = e.target.closest('button');
      if (!b || u.skip) return;
      const d = b.dataset;
      if (d.openCard) return e.shiftKey || e.metaKey || e.ctrlKey ? toggle(d.openCard) : choose([d.openCard]);
      if (d.pack)
        return choose(
          cards()
            .filter((c) => c.cluster === d.pack)
            .map((c) => c.id),
          false
        );
      if (d.mark) return toggle(d.mark);
      if (!d.b) return;
      if (d.b === 'section' && u.section === d.v) return;
      try {
        await act(d.b, d.v, b);
      } catch (err) {
        error(err);
      }
    });
    el.addEventListener('input', (e) => {
      if (e.target.matches('[data-b-search]')) {
        u.query = e.target.value;
        tray();
      }
      if (e.target.matches('[data-b-ask] textarea')) u.input = e.target.value;
    });
    el.addEventListener('change', (e) => {
      const input = e.target;
      if (input.matches('[data-b-brand]')) {
        u.filter = input.value;
        tray();
      }
      if (input.matches('[data-b-file]') && input.files.length) {
        file(input.files[0]).catch(error);
        input.value = '';
      }
    });
    el.addEventListener('submit', async (e) => {
      e.preventDefault();
      const f = e.target,
        data = Object.fromEntries(new FormData(f));
      const b = f.querySelector('button');
      if (b.disabled) return;
      b.disabled = true;
      try {
        if (f.matches('[data-b-url]')) {
          const urls = data.url.trim().split(/\s+/).filter(Boolean);
          if (!urls.length || urls.length > 100) throw Error('Ajoute entre 1 et 100 liens.');
          await add(urls.map((url) => ({ type: 'url', url })));
          f.reset();
        } else if (f.matches('[data-b-ask]')) await act('ask');
        else if (u.panel === 'group') await group(data.title.trim());
        else if (u.edit) {
          await post(who, { action: 'note', id: u.edit, ...data });
          await refresh();
          if (root() && avatar() === who) {
            renderCards();
            choose([u.edit]);
          }
        } else await add([{ type: 'note', ...data }]);
      } catch (err) {
        error(err);
      } finally {
        b.disabled = false;
      }
    });
    el.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        if (u.panel || u.chosen.length) choose([]);
        else el.classList.remove('swb-large');
        return;
      }
      if (e.target.matches('[data-b-ask] textarea') && e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        e.target.form.requestSubmit();
      }
      if (e.target.closest('input,textarea,select,.swb-aside')) return;
      const dir = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] }[e.key];
      if (dir && u.chosen.length) {
        e.preventDefault();
        for (const id of u.chosen) {
          card(id).x += dir[0] * 12;
          card(id).y += dir[1] * 12;
        }
        place();
        savePositions(u.chosen).catch(error);
      }
    });
    canvas.addEventListener(
      'wheel',
      (e) => {
        if (e.target.closest('.swb-empty')) return;
        e.preventDefault();
        const r = canvas.getBoundingClientRect();
        if (e.ctrlKey || e.metaKey || (!e.deltaX && Math.abs(e.deltaY) >= 60))
          zoom(u.z * Math.exp(-e.deltaY * 0.002), e.clientX - r.left, e.clientY - r.top);
        else {
          u.x -= e.deltaX;
          u.y -= e.deltaY;
          transform();
          remember();
        }
      },
      { passive: false }
    );
    canvas.addEventListener('pointerdown', (e) => {
      if (!e.isPrimary || e.button !== 0 || e.target.closest('[data-b],.swb-empty,[data-mark]')) return;
      const id = e.target.closest('[data-node]')?.dataset.node;
      const pack = e.target.closest('[data-pack]')?.dataset.pack;
      const ids = pack
        ? cards()
            .filter((c) => c.cluster === pack)
            .map((c) => c.id)
        : id
          ? u.chosen.includes(id)
            ? u.chosen
            : [id]
          : [];
      u.drag = {
        pid: e.pointerId,
        x: e.clientX,
        y: e.clientY,
        dx: u.x,
        dy: u.y,
        ids,
        rows: ids.map((k) => ({ ...card(k) })),
      };
    });
    canvas.addEventListener('pointermove', (e) => {
      const d = u.drag;
      if (!d || d.pid !== e.pointerId) return;
      const x = e.clientX - d.x,
        y = e.clientY - d.y;
      if (!d.moved && Math.hypot(x, y) < 5) return;
      if (!d.moved) {
        canvas.setPointerCapture(e.pointerId);
        d.moved = true;
        canvas.classList.add('swb-dragging');
      }
      if (!d.ids.length) {
        u.x = d.dx + x;
        u.y = d.dy + y;
        transform();
      } else {
        for (const row of d.rows) {
          const target = card(row.id);
          if (target) {
            target.x = Math.round(row.x + x / u.z);
            target.y = Math.round(row.y + y / u.z);
          }
        }
        place();
      }
    });
    const up = (e) => {
      const d = u.drag;
      if (!d || d.pid !== e.pointerId) return;
      u.drag = null;
      canvas.classList.remove('swb-dragging');
      if (d.moved) {
        u.skip = true;
        setTimeout(() => (u.skip = false), 0);
        remember();
        if (d.ids.length) savePositions(d.ids).catch(error);
      } else if (!d.ids.length && e.type === 'pointerup') choose([]);
    };
    canvas.addEventListener('pointerup', up);
    canvas.addEventListener('pointercancel', up);
    canvas.addEventListener('dragover', (e) => e.preventDefault());
    canvas.addEventListener('drop', (e) => {
      e.preventDefault();
      if (e.dataTransfer.files.length) {
        file(e.dataTransfer.files[0]).catch(error);
        return;
      }
      const urls = e.dataTransfer.getData('text/plain').trim().split(/\s+/);
      const r = canvas.getBoundingClientRect();
      add(
        urls.map((url) => ({ type: 'url', url })),
        false,
        { x: (e.clientX - r.left - u.x) / u.z, y: (e.clientY - r.top - u.y) / u.z }
      ).catch(error);
    });
  }
  document.addEventListener('paste', (e) => {
    if (!root() || e.target.closest('input,textarea,select,[contenteditable],dialog')) return;
    const lines = e.clipboardData.getData('text/plain').trim().split(/\s+/);
    if (lines.every((url) => url.startsWith('https://'))) {
      e.preventDefault();
      add(lines.map((url) => ({ type: 'url', url }))).catch(error);
    }
  });
  return {
    page,
    mount,
    fromHome: (url) => add([{ type: 'url', url }], true),
    fromTracking: (ids) =>
      add(
        ids.map((id) => ({ type: 'creative', id })),
        true
      ),
  };
};
