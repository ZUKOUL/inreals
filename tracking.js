'use strict';
window.shopwayTracking = function ({
  api,
  esc,
  icon,
  state,
  avatar,
  library,
  draw,
  refresh,
  toast,
  showModal,
  closeModal,
  tabs,
  onBoard,
  calendar: goCalendar,
  studio,
  app,
}) {
  function productPrice({price,currency}){
    const raw=String(price??'').trim();
    if(/^usd$/i.test(String(currency).trim()) && /^\d+(?:[.,]\d+)?$/.test(raw))
      return '≈ '+window.shopwayEuro(raw.replace(',','.'),2);
    return [price,currency].filter(v=>v!=null&&v!=='').join(' ');
  }
  const $ = (s) => document.querySelector(s);
  const byAvatar = new Map();
  const me = () => state().avatars.find((a) => a.id === avatar());
  const today = () => state().today.day;
  const choices = () => state().competitors.filter((c) => c.avatar === avatar());
  const items = () => state().tracking.items.filter((r) => r.avatar === avatar());
  const brandLog = (id) => state().tracking.brands.filter((r) => r.competitor === id);
  const brand = (id) => brandLog(id)[0] || {};
  const brandName = (id) => choices().find((c) => c.id === id)?.name;
  const current = () => choices().find((c) => c.id === ui().who);
  const ui = () => {
    if (!byAvatar.has(avatar()))
      byAvatar.set(avatar(), {
        who: '',
        tab: 'following',
        sort: 'date',
        q: '',
        period: 0,
        month: today().slice(0, 7),
        paused: matchMedia('(prefers-reduced-motion: reduce)').matches,
        selected: new Set(),
        page: '',
        busy: '',
        analytics: innerWidth > 700,
      });
    const v = byAvatar.get(avatar());
    if (v.who && !choices().some((c) => c.id === v.who)) v.who = '';
    return v;
  };
  const filter = (rows) => rows.filter((r) => !current() || r.competitor === current().id);
  const toggle = (test) => (test ? 'true' : 'false');
  const date = (d) =>
    d?.length === 4
      ? d
      : d
        ? new Date(d).toLocaleDateString('fr-FR', {
            day: 'numeric',
            month: 'short',
            year: 'numeric',
            timeZone: 'Europe/Paris',
          })
        : 'Date inconnue';
  const stamp = (d) =>
    date(d) +
    ' · ' +
    new Date(d).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Paris' });
  const fmt = (n) =>
    n == null ? '—' : Number(n).toLocaleString('fr-FR', { notation: 'compact', maximumFractionDigits: 1 });
  const delta = (n) =>
    n == null ? '' : `<span class="tr-delta" data-down="${n < 0}">${n > 0 ? '+' : ''}${fmt(n)}</span>`;
  const pct = (n) => (n == null ? '—' : n.toLocaleString('fr-FR', { maximumFractionDigits: 1 }) + ' %');
  const plural = (n, word) => n + ' ' + word + (n > 1 ? 's' : '');
  const range = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 86400000);
  const platform = (r) => r.archive ? new URL(r.url).hostname.replace(/^www\./,'') :
    /facebook\.com/.test(r.url)
      ? 'Meta'
      : /tiktok\.com/.test(r.url)
        ? 'TikTok'
        : /instagram\.com/.test(r.url)
          ? 'Instagram'
          : 'YouTube';
  const btn = (k, label, v = '', cls = '', attrs = '') =>
    `<button type="button" class="${cls}" data-tr="${k}" data-v="${esc(v)}" ${attrs}>${label}</button>`;
  const external = (url, label) =>
    url && /^https:\/\//i.test(url)
      ? `<a href="${esc(url)}" target="_blank" rel="noopener noreferrer">${esc(label)}${icon('arrow-up-right')}</a>`
      : '';
  const pic = (url, label = '') =>
    url ? `<img loading="lazy" referrerpolicy="no-referrer" src="${esc(url)}" alt="${esc(label)}">` : '';
  const opts = (rows, value) =>
    rows
      .map(
        ([key, label]) =>
          `<option value="${esc(key)}" ${key === value ? 'selected' : ''}>${esc(label)}</option>`
      )
      .join('');
  const input = (name, label, value = '', type = 'text', extra = '') =>
    `<label>${label}<input type="${type}" name="${name}" value="${esc(value ?? '')}" ${extra}></label>`;
  const select = (name, label, rows, value) =>
    `<label>${label}<select name="${name}">${opts(rows, value)}</select></label>`;
  const text = (name, label, value = '', length = 500) =>
    `<label>${label}<textarea name="${name}" maxlength="${length}" rows="2">${esc(value)}</textarea></label>`;
  const row = (html) => '<div class="tr-row">' + html + '</div>';
  const badge = (c) =>
    `<span class="tr-initial">${pic(brand(c.id).portrait) || esc(c.name.slice(0, 1).toUpperCase())}</span>`;
  const names = {
    following: 'Influenceurs suivis',
    organic: 'Organique',
    ad: 'Publicités',
    tests: 'Tests créatifs',
    pages: 'Pages & produits',
    hooks: 'Accroches',
    brand: 'Marque',
    log: 'Historique',
  };
  const columns = { views: 'Vues', likes: 'J’aime', comments: 'Commentaires', shares: 'Partages' };
  const labels = {
    ...columns,
    bio: 'Bio',
    website: 'Site',
    profileSite: 'Lien en bio',
    style: 'Identité',
    followers: 'Abonnés',
    offer: 'Offre',
    landing: 'Destination',
    hook: 'Accroche',
    cta: 'Appel à l’action',
    format: 'Format',
    group: 'Test',
    start: 'Début',
    end: 'Fin',
    status: 'Diffusion',
    title: 'Titre',
    notes: 'Notes',
    published: 'Publication',
    duration: 'Durée',
  };
  const statuses = { active: 'Active', ended: 'Terminée', unknown: 'Non vérifiée' };
  const metaLink = (c) =>
    'https://www.facebook.com/ads/library/?active_status=all&ad_type=all&country=US&' +
    (brand(c?.id).pageId
      ? 'search_type=page&view_all_page_id=' + brand(c.id).pageId
      : 'q=' + encodeURIComponent(c?.name || '') + '&search_type=keyword_unordered');
  const media = (r, cls = '') =>
    `<span class="tr-media ${cls}">${pic(r.thumb) || `<span>${icon('layout')}${esc(r.title)}</span>`}</span>`;
  function empty(title, message, button = '') {
    return `<div class="tr-empty"><img src="/public/assets/shopway/tracking.svg" alt=""><h2>${esc(title)}</h2><p>${esc(message)}</p>${button}</div>`;
  }
  function page() {
    const u = ui(),
      c = current(),
      pool = filter(items());
    const all = choices();
    const meta = brand(c?.id);
    return `<section class="tr-root">
      <div class="tr-head"><div class="tr-id"><span class="tr-mark">${icon('radar')}</span><h1>${document.querySelector('.ws-app').dataset.mini==='tracking'?'Radar':'Tracking'}</h1></div>${tabs()}
       <div class="tr-actions">${btn('brand', icon('plus') + 'Concurrent', '', u.tab==='following'?'tr-btn tr-dark':'tr-btn')}${btn('add', icon('plus') + (u.tab === 'ad' ? 'Publicité' : 'Contenu'), '', u.tab==='following'?'tr-btn':'tr-btn tr-dark')}</div></div>
      ${
        all.length&&u.tab!=='following'
          ? `<div class="tr-profile"><label class="tr-picker">
        ${c ? badge(c) : icon('users')}<span>${esc(c?.name || 'Tous les comptes')}</span>${icon('chevron-down')}
        <select aria-label="Choisir le concurrent">${opts([['', 'Tous les comptes'], ...all.map((p) => [p.id, p.name + ' · ' + p.platform])], u.who)}</select></label>
        ${
          c
            ? `<small>${esc([meta.market, c.platform, meta.followers != null ? fmt(meta.followers) + ' abonnés' : ''].filter(Boolean).join(' · '))}</small>
        ${meta.unverified ? '<small>Profil suggéré · à vérifier</small>':''}
        <div class="tr-actions">${external(c.url, 'Profil')}${external(metaLink(c), 'Meta US')}${btn('brand', 'Modifier', c.id, 'tr-btn')}${btn('sync', icon('repeat') + 'Actualiser', c.id, 'tr-btn', (u.busy||meta.unverified) ? 'disabled' : '')}</div>`
            : '<small>' +
              all.length +
              ' compte' +
              (all.length > 1 ? 's' : '') +
              ' · ' +
              esc(me().name) +
              '</small>'
        }</div>`
          : ''
      }
      <div class="tr-nav">${Object.entries(names)
        .map(([k, label]) =>
          btn(
            'tab',
            icon(({following:'users',organic:'play',ad:'megaphone',tests:'layout',pages:'link',hooks:'note',brand:'tag',log:'clock'})[k])+label +
              (['ad', 'organic'].includes(k)
                ? ' <small>' + pool.filter((x) => x.kind === k).length + '</small>'
                : ''),
            k,
            '',
            'aria-pressed="' + toggle(u.tab === k) + '"'
          )
        )
        .join('')}</div>
      <div class="tr-feedback" role="status">${esc(u.busy || u.feedback || '')}</div>
      ${u.tab === 'organic' && c && meta.observed ? `<small class="tr-asof">Dernier relevé · ${stamp(meta.observed)}${meta.watch ? ' · Suivi automatique' : ''}</small>` : ''}
      ${discovery()}
      ${u.tab==='following'?following(all):['organic', 'ad'].includes(u.tab) ? gallery(pool) : u.tab === 'pages' ? destinations(pool) : u.tab === 'brand' ? branding() : u.tab === 'log' ? timeline(pool) : groups(pool)}
      </section>`;
  }
  function following(all){
    const records=items();
    const counts=new Map();
    for(const row of records){
      const totals=counts.get(row.competitor)||{organic:0,ad:0};
      if(row.kind==='ad'||row.kind==='organic')totals[row.kind]++;
      counts.set(row.competitor,totals);
    }
    return `<div class="tr-follow">
      <label class="tr-find">${icon('search')}<input type="search" data-find-profile placeholder="Rechercher un influenceur" aria-label="Rechercher un influenceur"></label>
      <div class="tr-summary"><span data-profile-count>${all.length} profil${all.length===1?'':'s'}</span>
      <select aria-label="Filtrer par plateforme" data-profile-network>${opts([['','Toutes les plateformes'],...[...new Set(all.map(a=>a.platform).filter(Boolean))].map(x=>[x,x])],'')}</select></div>
      <div class="tr-scroll"><table><thead><tr>${['Influenceur','Plateforme','Abonnés','Organique','Publicités','Dernier relevé'].map(t=>'<th>'+t+'</th>').join('')}</tr></thead>
      <tbody>${all.map(a=>{
        const m=brand(a.id),n=counts.get(a.id);
        return `<tr data-network="${esc(a.platform||'')}" data-match="${esc([a.name,a.url,a.platform].join(' ').toLowerCase())}">
        <td>${btn('inspect',badge(a)+esc(a.name),a.id)}</td><td>${esc(a.platform||'—')}</td><td>${m.followers==null?'—':fmt(m.followers)}</td>
        <td>${n?.organic||0}</td><td>${n?.ad||0}</td><td>${m.observed?stamp(m.observed):'—'}</td></tr>`;
      }).join('')}</tbody></table></div>
      <p data-no-profile ${all.length?'hidden':''}>${all.length?'Aucun profil trouvé.':'Ajoute un concurrent pour suivre ses publications et ses publicités.'}</p></div>`;
  }
  function discovery() {
    const u = ui(),
      c = current();
    if (u.tab !== 'organic' || !c || u.suggestedId !== c.id || !u.suggested?.length) return '';
    const known = new Set(
      items()
        .filter((x) => x.kind === 'organic')
        .map((x) => canonical(x.url))
    );
    const newPosts = u.suggested.filter((x) => !known.has(canonical(x.url)));
    if (!newPosts.length) return '';
    return `<details open class="tr-discovery"><summary>Publications repérées · ${newPosts.length}</summary>
      <div>${newPosts.map((r) => btn('suggestion', media(r) + `<span>${esc(r.title || r.label || 'Publication')}</span><small>${fmt(r.views)} vues · ${date(r.published)}</small>`, r.url)).join('')}</div>
      <small>Choisis une publication pour l’ajouter au suivi.</small></details>`;
  }
  function canonical(raw) {
    const u = new URL(raw);
    return u.hostname.replace(/^www\./, '') + u.pathname.replace(/\/$/, '') + (u.searchParams.get('v') || '');
  }
  async function feed(c) {
    const data = await library.mac('feed', c.avatar, '', { url: c.url }).catch(() => ({}));
    return (data.posts || []).filter((r) => isPublic(r.url));
  }
  async function importPosts(c, posts) {
    const existing = new Map(
      state()
        .tracking.items.filter((x) => x.avatar === c.avatar && x.kind === 'organic')
        .map((x) => [canonical(x.url), x])
    );
    let added = 0;
    for (const post of posts) {
      if (existing.has(canonical(post.url))) continue;
      try {
        await store(
          {
            action: 'save',
            url: post.url,
            title: post.title || post.label || '',
            competitor: c.id,
            kind: 'organic',
            thumb: post.thumb,
            details: publicDetails(post),
            numbers: numeric(post),
            origin: 'Public',
          },
          c.avatar
        );
        added++;
      } catch (err) {
        if (!err.message.includes('déjà')) throw err;
      }
    }
    return added;
  }
  function mount() {
    $('.tr-scope')?.remove();
    if (app.page !== 'tracking') return;
    const u = ui(),
      c = current();
    if (choices().length) {
      $('.ws-nav [data-nav=tracking]').insertAdjacentHTML(
        'afterend',
        `<label class="tr-scope"><select aria-label="Concurrent suivi">${opts([['', 'Tous les comptes'], ...choices().map((x) => [x.id, x.name])], u.who)}</select></label>`
      );
    }
    for (const selector of ['.tr-nav']) {
      const parent = $(selector),
        item = parent?.querySelector('[aria-pressed=true]');
      if (item) parent.scrollLeft = Math.max(0, item.offsetLeft - parent.offsetLeft - 30);
    }
    if (!c || u.busy || !brand(c.id).watch) return;
    const last = Date.parse(brand(c.id).observed);
    if (Date.now() - last < 43200000 || Date.now() - (u.checked?.get(c.id) || 0) < 43200000) return;
    u.checked ??= new Map();
    u.checked.set(c.id, Date.now());
    sync(c, brand(c.id).website).catch(report);
  }
  function gallery(pool) {
    const u = ui(),
      ads = u.tab === 'ad',
      c = current(),
      list = pool.filter((x) => x.kind === u.tab);
    const tools = ads
      ? `<div class="tr-note"><span>${icon('link-external')}${external(metaLink(c), 'Bibliothèque Meta · États-Unis')}</span>
      <small>La durée de diffusion est un indice. Le chiffre d’affaires reste inconnu.</small>
      ${state().tracking.foreplay && c ? btn('foreplay', 'Importer via Foreplay', '', 'tr-btn') : ''}</div>`
      : '';
    if (!list.length && u.tab === 'organic' && c && u.suggestedId === c.id && u.suggested?.length)
      return tools + btn('add', icon('plus') + 'Ajouter un autre lien', '', 'tr-btn');
    if (!list.length)
      return (
        tools +
        empty(
          ads
            ? 'Repère les annonces à étudier'
            : c
              ? 'Quelle vidéo de ' + c.name + ' garder ?'
              : 'Qui veux-tu suivre pour ' + me().name + ' ?',
          ads
            ? 'Colle un lien de la bibliothèque Meta ou d’une vidéo sponsorisée. Tu pourras comparer les accroches et les destinations.'
            : 'Ajoute un profil ou colle directement un lien Instagram, TikTok ou YouTube. Tu pourras le planifier dans Mes tâches.',
          `<div class="tr-actions">${!c && !ads ? btn('brand', 'Suivre un concurrent', '', 'tr-btn tr-dark') : ''}${btn('add', icon('plus') + (ads ? 'Ajouter une publicité' : 'Ajouter une vidéo'), '', 'tr-btn')}</div>`
        )
      );
    return (
      tools +
      `<div class="tr-toolbar"><label>${icon('search')}<input type="search" placeholder="Rechercher une accroche, un titre…" aria-label="Rechercher un contenu" data-tr-query value="${esc(u.q)}"></label>
      <select aria-label="Ajouté depuis" data-tr-select="period">${opts(
        [
          [0, 'Toutes les dates'],
          [7, 'Ajoutés sous 7 j'],
          [30, 'Ajoutés sous 30 j'],
          [90, 'Ajoutés sous 90 j'],
        ],
        u.period
      )}</select>
      <select data-tr-select="sort" aria-label="Trier par">${opts(
        [
          ['date', 'Ajouts récents'],
          ['views', 'Plus de vues'],
          ['change', 'Gain de vues'],
          ['rate', 'Interactions / vue'],
          ['relative', 'Écart à la médiane'],
          ['old', 'Plus anciennes'],
        ],
        u.sort
      )}</select></div>
      <div class="tr-results">${results()}</div>`
    );
  }
  const age = (r) =>
    r.start && (r.end || (r.status === 'active' && r.statusChecked))
      ? range(r.start, r.end || r.statusChecked) + 1
      : null;
  function results() {
    const u = ui();
    const list = filter(items()).filter(
      (r) =>
        r.kind === u.tab &&
        (!u.period || range(r.created.slice(0, 10), today()) < u.period) &&
        [r.title, r.url, r.hook, r.notes, r.format, r.group, r.cta, brandName(r.competitor)]
          .join(' ')
          .toLowerCase()
          .includes(u.q.toLowerCase())
    );
    const field = { views: 'views', change: 'viewsChange', rate: 'rate', relative: 'relative' }[u.sort];
    if (field) list.sort((a, b) => (b[field] ?? -Infinity) - (a[field] ?? -Infinity));
    if (u.sort === 'old') list.reverse();
    if (!list.length) return '<p>Aucun résultat avec ces filtres.</p>';
    const counts = new Map();
    for (const x of list) {
      const label = x.format || (x.source ? 'Vidéo' : 'Non classé');
      counts.set(label, (counts.get(label) || 0) + 1);
    }
    const top = [...counts].sort((a, b) => b[1] - a[1]);
    const colors = ['var(--desk-purple)', '#aa95e8', '#6887a7', '#a1b6c4'];
    if (top.length > 4)
      top.splice(3, top.length - 3, ['Autres', top.slice(3).reduce((sum, x) => sum + x[1], 0)]);
    let cursor = 0;
    const ring = top
      .map(([, n], i) => {
        const start = cursor;
        cursor += (100 * n) / list.length;
        return `${colors[i]} ${start}% ${cursor}%`;
      })
      .join(',');
    const measured = list.filter((x) => x.views != null).sort((a, b) => b.views - a.views);
    const leading = measured[0];
    const ads = u.tab === 'ad';
    const active = list.filter((x) => x.status === 'active');
    const ranked = (ads ? active.filter(age).sort((a, b) => age(b) - age(a)) : measured).slice(0, 3);
    return `<details class="tr-insights" ${u.analytics ? 'open' : ''}><summary>${icon('bar-chart')}Analyse de la sélection ${icon('chevron-down')}</summary>
      <div><section><small>Répartition des formats</small><div class="tr-mix"><div class="tr-gauge" style="background:conic-gradient(${ring})"><strong>${list.length}</strong></div>
      <div>${top.map(([label, n], i) => `<div><span><i style="background:${colors[i]}"></i>${esc(label)}</span> <b>${pct((n / list.length) * 100)}</b></div>`).join('')}</div></div></section>
      <section><small>${ads ? 'Annonces marquées actives' : 'Vues cumulées connues'}</small><strong>${ads ? active.length : leading ? fmt(measured.reduce((n, r) => n + r.views, 0)) : '—'}</strong>
      <small>${ads ? list.filter((x) => !x.status || x.status === 'unknown').length + ' statuts à vérifier' : measured.length + ' sur ' + list.length + ' avec des vues'}</small></section>
      <section><small>${ads ? 'Actives depuis le plus longtemps' : 'Les plus vues'}</small>
      ${ranked.map((x) => btn('edit', '<span>' + esc(x.title) + '</span><b>' + (ads ? age(x) + ' j' : fmt(x.views)) + '</b>', x.id, 'tr-rank')).join('') || '<p>Relevé insuffisant</p>'}</section></div></details>
      <div class="tr-line"><span>${list.length} contenu${list.length > 1 ? 's' : ''}</span>${u.selected.size ? btn('board','Tableau','','tr-link') + btn('plan', 'Planifier la sélection (' + u.selected.size + ')', '', 'tr-btn tr-dark') : btn('select-all', 'Tout sélectionner', '', 'tr-link')}</div>
      <div class="tr-cards">${list.map(card).join('')}</div>`;
  }
  function card(r) {
    const picked = ui().selected.has(r.id);
    const latest = r.log[0];
    return `<article class="tr-card" data-selected="${picked}" data-id="${r.id}">
      <header><input aria-label="Sélectionner ${esc(r.title)}" type="checkbox" data-tr-pick="${r.id}" ${picked ? 'checked' : ''}><b>${esc(brandName(r.competitor) || (r.owner ? me().name : latest?.origin || 'Référence'))}</b>${external(r.url, platform(r))}</header>
      ${btn(
        'edit',
        media(r) +
          `<span class="tr-tag">${r.kind === 'ad' ? statuses[r.status] || 'Non vérifiée' : esc(r.format || 'Vidéo')}</span>
      <span class="tr-coverline">${esc(r.title)}</span>`,
        r.id,
        'tr-cover'
      )}
      <div class="tr-metrics"><span>${fmt(r.views)} vues ${delta(r.viewsChange)}${r.relative != null ? '<span class="tr-delta" title="Vues par rapport à la médiane des autres publications de ce compte et de ce réseau"> ×' + fmt(r.relative) + '</span>' : ''}</span><span>${date(r.published || r.start)}</span></div>
      <footer>${btn('edit', 'Détails', r.id, 'tr-link') + btn('board', 'Tableau', r.id, 'tr-link')}${btn('plan', icon('calendar') + 'Planifier', r.id, 'tr-btn')}</footer></article>`;
  }
  function groups(pool) {
    const hooks = ui().tab === 'hooks';
    const list = pool.filter((r) => (hooks ? r.hook : r.kind === 'ad' && (r.group || r.start)));
    const key = (x) => (hooks ? x.hook : x.group || date(x.start));
    const grouped = Map.groupBy(list, key);
    const max = list.reduce((v, r) => Math.max(v, age(r) || 0), 1);
    if (!list.length)
      return empty(
        hooks ? 'Retrouve les premières phrases' : 'Compare les variantes d’une publicité',
        hooks
          ? 'Ajoute une accroche sur la fiche du contenu ou lance son analyse sur le Mac.'
          : 'Donne le même nom de test à plusieurs annonces ou indique leur date de lancement.',
        btn('tab', hooks ? 'Voir les vidéos' : 'Voir les publicités', hooks ? 'organic' : 'ad', 'tr-btn')
      );
    return `<div class="tr-groups">${[...grouped]
      .map(
        ([name, rows]) => `<section><h2>${esc(name)} <small>· ${rows.length}</small></h2>
      ${rows
        .map((r) =>
          btn(
            'edit',
            media(r) +
              `<span>${esc(r.title)}<small>${esc(brandName(r.competitor) || platform(r))} · ${names[r.kind]} ${r.cta ? '· ' + esc(r.cta) : ''}</small>
      ${!hooks && age(r) ? `<i class="tr-bar" data-live="${r.status === 'active'}" style="width:${(100 * age(r)) / max}%"></i>` : ''}</span>
      <b>${hooks ? fmt(r.views) + ' vues' : (age(r) ? age(r) + ' j · ' : '') + (statuses[r.status] || 'Non vérifiée')}</b>`,
            r.id,
            'tr-result'
          )
        )
        .join('')}</section>`
      )
      .join('')}</div>`;
  }
  function pageRows() {
    const ids = new Set(choices().map((p) => p.id));
    return filter(state().tracking.pages.filter((p) => ids.has(p.competitor)));
  }
  function destinations(pool) {
    const c = current(),
      u = ui(),
      leading = new Map();
    const add = (url, id, title, entry = {}) => {
      if (!url) return;
      const key = id + '|' + url;
      if (!leading.has(key))
        leading.set(key, {
          ...entry,
          url,
          competitor: id,
          title: title || new URL(url).hostname,
          key,
          count: 0,
        });
      return leading.get(key);
    };
    for (const p of pageRows()) add(p.url, p.competitor, p.title, p);
    for (const o of c ? [c] : choices()) add(brand(o.id).website, o.id, o.name);
    for (const r of pool) if (r.landing) add(r.landing, r.competitor).count++;
    const rows = [...leading.values()].sort(
      (a, b) => b.count - a.count || Number(!!b.products?.length) - Number(!!a.products?.length)
    );
    const p = leading.get(u.page) || rows[0];
    const addPage = btn('page', icon('plus') + 'Ajouter une page', '', 'tr-btn');
    if (!p)
      return empty(
        'Où vont les visiteurs ?',
        'Suis les pages de vente, formations et boutiques liées à chaque compte. Les offres et prix sont lus sur les pages publiques accessibles.',
        choices().length ? addPage : btn('brand', 'Ajouter un concurrent', '', 'tr-btn')
      );
    const associated = pool.filter((x) => x.landing === p.url && x.competitor === p.competitor);
    return `<div class="tr-line"><b>${plural(rows.length, 'destination')}</b>${addPage}</div><div class="tr-pages">
      <aside>${rows
        .map((x) => {
          const price =
            x.products?.length === 1
              ? productPrice(x.products[0])
              : '';
          const subline = [
            brandName(x.competitor) || 'Sans compte',
            price || new URL(x.url).pathname,
            x.count ? plural(x.count, 'contenu') : '',
          ]
            .filter(Boolean)
            .join(' · ');
          return btn(
            'destination',
            pic(x.thumb) +
              `<span>${esc(x.products?.length === 1 ? x.products[0].name : x.title)}<small>${esc(subline)}</small></span>`,
            x.key,
            '',
            'aria-pressed="' + toggle(x === p) + '"'
          );
        })
        .join('')}</aside>
      <section><div class="tr-line">${external(p.url, new URL(p.url).hostname)}${btn('scan', icon('repeat') + (p.observed ? 'Actualiser' : 'Lire la page'), p.url, 'tr-btn', 'data-account="' + esc(p.competitor || '') + '"')}</div>
      ${p.observed ? `<small>${esc(p.origin)} · ${stamp(p.observed)}</small>` : ''}
      <div class="tr-site">${pic(p.thumb)}<div><h2>${esc(p.headline || p.title)}</h2><p>${esc(p.description || '')}</p>${/^#[a-f0-9]{6}$/i.test(p.color) ? `<small><i style="background:${p.color}"></i>${p.color}</small>` : ''}</div></div>
      <h3>Produits et offres</h3>${p.products?.map((x) => row((external(x.url, x.name) || esc(x.name)) + '<b>' + esc(productPrice(x)) + '</b>')).join('') || '<p>Aucun produit structuré relevé.</p>'}
      ${p.links?.length ? '<h3>Pages repérées</h3>' + p.links.map((x) => row(external(x.url, x.label || new URL(x.url).pathname) + btn('scan', 'Suivre', x.url, 'tr-link', 'data-account="' + esc(p.competitor) + '"'))).join('') : ''}
      ${associated.length ? '<h3>Contenus liés</h3>' + associated.map((x) => btn('edit', media(x) + '<span>' + esc(x.title) + '</span>' + names[x.kind], x.id, 'tr-result')).join('') : ''}
      </section></div>`;
  }
  function branding() {
    const cards = current() ? [current()] : choices();
    if (!cards.length)
      return empty(
        'Observe les changements de marque',
        'Garde une trace de la bio, de la promesse et du style visuel.',
        btn('brand', 'Suivre un compte', '', 'tr-btn')
      );
    return `<div class="tr-groups">${cards
      .map((c) => {
        const [m = {}, before] = brandLog(c.id);
        return `<section><div class="tr-line"><b>${badge(c)} ${esc(c.name)}</b>${btn('brand', 'Nouveau relevé', c.id, 'tr-btn')}</div>
      ${m.research?'<p>'+esc(m.research)+'</p>':''}
      <div class="tr-facts">${['followers', 'bio', 'style', 'offer'].map((k) => `<div><small>${labels[k]}</small><p>${k === 'followers' ? fmt(m[k]) + (before?.followers != null && m[k] != null ? delta(m[k] - before[k]) : '') : esc(m[k] || '—')}</p></div>`).join('')}</div>
      ${row(external(c.url, 'Profil') + external(m.website, 'Site') + external(metaLink(c), 'Meta US'))}</section>`;
      })
      .join('')}</div>`;
  }
  function timeline(pool) {
    const log = [];
    const push = (d, title, detail, origin) => log.push({ d, title, detail, origin });
    const diff = (a, b, fields) =>
      fields
        .filter((k) => a[k] != null && a[k] !== b?.[k])
        .map((k) => [labels[k] || k, [b?.[k], a[k] ?? '—'].filter((v) => v != null).join(' → ')].join(' · '))
        .join('\n');
    for (const c of current() ? [current()] : choices()) {
      const list = brandLog(c.id);
      list.forEach((v, i) =>
        push(
          v.observed,
          c.name,
          diff(v, list[i + 1], ['followers', 'bio', 'style', 'offer', 'website', 'profileSite']) ||
            'Profil relevé',
          v.origin
        )
      );
    }
    const pages = pageRows();
    for (const p of pages) {
      const prior = pages.find(
        (q) => q.competitor === p.competitor && p.url === q.url && q.observed < p.observed
      );
      const products = (x) => x?.products?.map((v) => [v.name, productPrice(v)].join(' ')).join(', ');
      push(
        p.observed,
        p.title || p.url,
        [
          diff(p, prior, ['headline', 'description', 'color']),
          products(p) !== products(prior)
            ? 'Offres · ' + [products(prior), products(p)].filter(Boolean).join(' → ')
            : '',
        ]
          .filter(Boolean)
          .join('\n') || 'Page relevée',
        p.origin
      );
    }
    for (const r of pool)
      r.log.forEach((x, i) => {
        const measures = Object.keys(columns)
          .filter((k) => x[k] != null)
          .map((k) => {
            const old = r.log.slice(i + 1).find((y) => y[k] != null)?.[k];
            return columns[k] + ' · ' + [old, x[k]].filter((v) => v != null).join(' → ');
          });
        const changes = Object.entries(x.changes).map(
          ([k, v]) => (labels[k] || k) + ' · ' + (k === 'status' ? statuses[v] : v)
        );
        push(
          x.observed,
          r.title,
          [...measures, ...changes, x.review ? 'Analyse IA' : ''].filter(Boolean).join('   /   ') ||
            'Contenu ajouté',
          x.origin
        );
      });
    if (!log.length)
      return empty(
        'Chaque relevé compte',
        'Les mises à jour des contenus, de la marque et des prix apparaîtront ici.'
      );
    return `<div class="tr-history">${log
      .sort((a, b) => b.d.localeCompare(a.d))
      .map(
        (x) =>
          `<article><small>${stamp(x.d)} · ${esc(x.origin)}</small><b>${esc(x.title)}</b><p>${esc(x.detail)}</p></article>`
      )
      .join('')}</div>`;
  }

  function modal(title, kind, body, label, identifier = '') {
    showModal(
      title,
      `<form class="tr-form" data-track="${kind}" data-who="${esc(avatar())}" data-id="${esc(identifier)}">
      ${body}<p role="alert"></p><footer>${btn('close', 'Annuler', '', 'tr-btn')}<button class="tr-btn tr-dark" type="submit">${label}</button></footer></form>`,
      'Tracking · ' + me().name
    );
  }
  const whoSelect = (value, optional = true) =>
    select(
      'competitor',
      'Compte suivi',
      [
        ...(optional ? [['', 'Sans concurrent']] : []),
        ...choices().map((x) => [x.id, x.name + ' · ' + x.platform]),
      ],
      value
    );
  function brandForm(id, model = {}) {
    const c = choices().find((x) => x.id === id);
    const m = c ? brand(id) : model;
    modal(
      c ? 'Relevé de marque' : 'Suivre un concurrent',
      'brand',
      input(
        'url',
        'Profil social ou page de la bibliothèque Meta',
        c?.url || model.url,
        'url',
        'required placeholder="https://www.instagram.com/…" ' + (c && !m.unverified ? 'readonly' : '')
      ) +
        row(
          input('name', 'Nom', c?.name || model.name, 'text', 'maxlength="100" placeholder="Nom du compte"') +
            input('market', 'Marché', m.market ?? 'États-Unis')
        ) +
        input('website', 'Site ou page de vente', m.website, 'url', 'placeholder="https://…"') +
        `<details ${c ? 'open' : ''}><summary>Marque et audience</summary>${row(input('followers', 'Abonnés', m.followers, 'number', 'min="0"') + input('pageId', 'ID de page Meta', m.pageId, 'text', 'pattern="[0-9]*"'))}
      ${text('bio', 'Bio', m.bio, 650) + text('style', 'Identité visuelle et ton', m.style) + text('offer', 'Promesse et offre', m.offer, 400)}</details>
      ${m.research?'<small>'+esc(m.research)+'</small>':''}
      ${m.unverified?'<label class="tr-check"><input type="checkbox" name="verified">J’ai vérifié que ce profil correspond au compte.</label>':''}
      <label class="tr-check"><input type="checkbox" name="watch"  ${m.watch ? 'checked' : ''}>Suivi automatique des publications</label>
      <small>Importe jusqu’à 9 publications publiques à l’ajout et à l’actualisation. Vérification à l’ouverture du compte après 12 h.</small>
      <small>${c ? 'Les relevés précédents restent dans Historique.' : 'Shopway cherchera les informations publiques et les liens visibles sur ce profil.'}</small>` +
        (!c && state().tracking.foreplay
          ? btn('foreplay', 'Chercher une marque sur Foreplay', '', 'tr-link')
          : ''),
      c ? 'Enregistrer' : 'Suivre ce compte',
      id
    );
  }
  function editForm(r = {}, day = '', preset = '', preview) {
    const ad = r.kind === 'ad' || (!r.id && ui().tab === 'ad' && !day);
    const n = r.id ? 'update' : 'save';
    const u = ui();
    const visible = r.id ? 'open' : '';
    modal(
      r.id
        ? 'Fiche du contenu'
        : day
          ? 'Planifier une vidéo'
          : ad
            ? 'Ajouter une publicité'
            : 'Ajouter une vidéo',
      n,
      (r.id
        ? `<div class="tr-summary">${media(r)}<div>${external(r.url, platform(r))}<p>${esc(r.title)}</p><small>${date(r.published)} · ${esc(brandName(r.competitor) || me().name)}</small></div></div>
       ${r.archive ? '<small>Piste à vérifier · '+esc([r.archive,r.archiveStatus,r.observedUntil].filter(Boolean).join(' · '))+'</small>' : r.source ? row(btn('probe', 'Actualiser les chiffres', r.id, 'tr-btn') + btn('review', 'Analyser sur le Mac', r.id, 'tr-btn') + btn('studio', 'Studio', r.source, 'tr-btn')) : '<small>Ouvre l’annonce Meta pour relever son statut et ses dates de diffusion.</small>'}
       ${r.review ? '<p class="tr-review"><b>Hypothèses IA · à vérifier</b>\n' + esc(r.review) + '</p>' : ''}`
        : `${day && items().length ? select('existing', 'Depuis Tracking', [['', 'Nouveau lien'], ...items().map((x) => [x.id, x.title])], '') : ''}
      <div data-tr-fields>${input('url', 'Lien de la vidéo ou de la publicité', preset, 'url', 'required placeholder="https://…"')}
      <div class="tr-preview" role="status"></div>
      ${row(
        whoSelect(day ? '' : u.who) +
          select(
            'kind',
            'Type',
            [
              ['organic', 'Organique'],
              ['ad', 'Publicité'],
            ],
            ad ? 'ad' : 'organic'
          )
      )}`) +
        input('title', 'Titre', r.title, 'text', 'maxlength="160" placeholder="Détecté si disponible"') +
        `<details ${visible}><summary>Miniature et statistiques</summary>
      <label>Remplacer la miniature<input type="file" accept="image/jpeg,image/png,image/webp" name="image"></label>
      ${row(input('published', 'Date ou année', r.published, 'text', 'placeholder="AAAA-MM-JJ ou AAAA"') + input('duration', 'Durée en secondes', r.duration, 'number', 'step="any" min="0.01"'))}
      <div class="tr-nums">${Object.entries(columns)
        .map(([k, v]) => input(k, v, r[k], 'number', 'min="0"'))
        .join('')}</div>
      ${r.relative != null ? `<small>× ${fmt(r.relative)} la médiane des vues des autres contenus du même compte, réseau et type. Les dates peuvent différer.</small>` : ''}
      ${r.id ? `<small>Interactions / vue · ${pct(r.rate)} (J’aime + commentaires) / vues</small>` : ''}</details>
      <details ${visible || ad ? 'open' : ''}><summary>Accroche et destination</summary>
      ${text('hook', 'Première phrase', r.hook) + row(input('format', 'Format', r.format, 'text', 'maxlength="60" placeholder="Face caméra…"') + input('cta', 'Appel à l’action', r.cta))}
      ${input('landing', 'Page de destination', r.landing, 'url') + text('notes', 'Mes observations', r.notes, 1000)}</details>
      <details class="tr-ad" ${ad ? 'open' : 'hidden'}><summary>Diffusion et test créatif</summary>${row(select('status', 'Statut observé', Object.entries(statuses), r.status || 'unknown') + input('group', 'Nom du test', r.group))}
      ${r.statusChecked ? '<small>Statut relevé le ' + date(r.statusChecked) + ' · Enregistrer confirme le statut choisi à la date du jour.</small>' : ''}
      ${row(input('start', 'Début', r.start, 'date') + input('end', 'Fin', r.end, 'date'))}</details>
      <label class="tr-check"><input type="checkbox" name="owner" ${r.owner ? 'checked' : ''}>Publié par ${esc(me().name)}</label>
      ${
        r.log?.length
          ? `<details><summary>Historique des relevés · ${r.log.length}</summary>${r.log
              .map(
                (x) => `<div><small>${stamp(x.observed)} · ${esc(x.origin)}</small>
        ${esc(
          Object.entries(columns)
            .filter(([k]) => x[k] != null)
            .map(([k, label]) => label + ' ' + x[k].toLocaleString('fr-FR'))
            .join(' · ') || (x.review ? 'Analyse IA' : 'Fiche modifiée')
        )}</div>`
              )
              .join('')}</details>`
          : ''
      }
      ${r.id ? btn('forget', 'Retirer du tracking', r.id, 'tr-danger') : '</div>'}
      ${day ? input('day', 'Jour de réalisation', day, 'date', 'required min="' + today() + '"') : ''}`,
      day ? 'Planifier' : r.id ? 'Enregistrer le relevé' : 'Enregistrer',
      r.id
    );
    if (preset) probeForm($('.tr-form'), preset, preview);
  }
  function pageForm(value = '', id = '') {
    if (!choices().length) return brandForm('');
    modal(
      'Suivre une destination',
      'page',
      input('url', 'Lien de la page ou boutique', value, 'url', 'required') +
        whoSelect(id || ui().who, false) +
        '<details><summary>Offre à saisir manuellement</summary>' +
        input('title', 'Nom de la page') +
        input('product', 'Produit ou formation') +
        row(input('price', 'Prix') + input('currency', 'Devise')) +
        '</details>' +
        '<small>Les titres, liens et produits publiquement lisibles seront recherchés sur le Mac.</small>',
      'Suivre la page'
    );
  }
  const store = (body, who = avatar()) => api('tracking', { ...body, avatar: who });
  const tick = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
  const isPublic = (url) => {
    try {
      const u = new URL(url);
      return (
        u.protocol === 'https:' &&
        !u.port &&
        !u.username &&
        !u.password &&
        u.hostname.includes('.') &&
        url.length <= 1000
      );
    } catch {
      return false;
    }
  };
  const signal = (u, message) => {
    u.busy = message;
    if (ui() === u && $('.tr-feedback')) $('.tr-feedback').textContent = message;
  };
  const lookup = async (url, who) => {
    if (!isPublic(url) || /^(www\.)?facebook\.com$/.test(new URL(url).hostname)) return {};
    let r;
    try {
      r = await library.mac('probe', who, '', { url });
    } catch {
      r = await api('discover', { url }).catch(() => ({}));
    }
    if (!r.thumb && r.remote) r.thumb = r.remote;
    return r;
  };
  const numeric = (r) =>
    Object.fromEntries(
      Object.keys(columns)
        .filter((k) => r[k] != null && r[k] !== '' && Number.isSafeInteger(+r[k]))
        .map((k) => [k, +r[k]])
    );
  const publicDetails = (r) => ({
    ...(r.published ? { published: r.published } : {}),
    ...(+r.duration > 0 ? { duration: +r.duration } : {}),
  });
  function probeForm(f, url, preview) {
    if (f.lookup === url) return f.load;
    f.load = null;
    clearTimeout(f.timer);
    f.lookup = url;
    const dest = f.querySelector('.tr-preview');
    for (const field of ['title', 'published', 'duration', ...Object.keys(columns)]) {
      const el = f.elements[field];
      if (el.value === el.dataset.auto) el.value = '';
    }
    f.meta = {};
    if (!isPublic(url)) {
      dest.replaceChildren();
      return;
    }
    if (/^(www\.)?facebook\.com$/.test(new URL(url).hostname)) {
      f.elements.kind.value = 'ad';
      f.querySelector('.tr-ad').hidden = false;
      f.querySelector('.tr-ad').open = true;
      dest.textContent = 'Annonce Meta · ajoute ta capture et les données de diffusion.';
      return;
    }
    dest.textContent = 'Lecture des informations publiques…';
    f.load = (preview?.thumb ? Promise.resolve(preview) : lookup(url, f.dataset.who)).then((r) => {
      if (!f.isConnected || url !== f.lookup) return;
      f.meta = r;
      for (const field of ['title', 'published', 'duration', ...Object.keys(columns)]) {
        const el = f.elements[field];
        if (!el.value && r[field] != null) el.value = el.dataset.auto = String(r[field]);
      }
      dest.innerHTML =
        pic(r.thumb) +
        `<span>${esc([r.published ? date(r.published) : 'Date inconnue', r.views != null ? fmt(r.views) + ' vues' : '', r.thumb ? '' : 'Miniature indisponible'].filter(Boolean).join(' · '))}<small>Tu peux compléter ou corriger les champs.</small></span>`;
    });
    return f.load;
  }
  async function compress(file) {
    if (file.size > 10000000) throw Error('Image de 10 Mo maximum.');
    const image = await createImageBitmap(file);
    const canvas = document.createElement('canvas');
    const scale = Math.min(1, 210 / image.width, 270 / image.height);
    canvas.width = Math.max(1, image.width * scale);
    canvas.height = Math.max(1, image.height * scale);
    canvas.getContext('2d').drawImage(image, 0, 0, canvas.width, canvas.height);
    image.close();
    for (const q of [0.8, 0.6, 0.4, 0.22]) {
      const url = canvas.toDataURL('image/jpeg', q);
      if (url.length < 15000) return url;
    }
    throw Error('Image trop complexe. Essaie une capture recadrée.');
  }
  async function scan(who, competitor, url, manual = {}) {
    const data = await library.mac('page', who, '', { url }).catch(() => null);
    if (
      !data &&
      !manual.product &&
      !manual.title &&
      state().tracking.pages.some((p) => p.competitor === competitor && p.url === url)
    )
      return false;
    const products = (data?.products || []).map((x) => ({ ...x, url: isPublic(x.url) ? x.url : '' }));
    if (manual.product)
      products.unshift({ name: manual.product, price: manual.price, currency: manual.currency, url });
    await store(
      {
        action: 'page',
        competitor,
        page: {
          ...data,
          url,
          title: manual.title || data?.title || new URL(url).hostname,
          products: products.slice(0, 24),
          links: (data?.links || []).filter((x) => isPublic(x.url)),
          origin: data ? (manual.product || manual.title ? 'Public + manuel' : 'Public') : 'Manuel',
        },
      },
      who
    );
    return data;
  }
  // Only public sales links on the same origin. A catalogue can lead to its products.
  function salesLinks(page, site) {
    const root = new URL(site);
    const urls = new Set();
    for (const entry of [...(page.products || []), ...(page.links || [])]) {
      if (!isPublic(entry.url)) continue;
      const link = new URL(entry.url);
      if (link.origin !== root.origin || link.search || link.hash || link.pathname === root.pathname)
        continue;
      if (
        !/\/(?:products?|collections?|boutique|shop|store|courses?|formations?|programs?|academy|offers?|pricing|webinar|masterclass|bootcamp|coaching|training)(?:\/|$)/i.test(
          link.pathname
        )
      )
        continue;
      if (
        /\/(?:checkout|login|cart|orders?|logout|account|delete|subscribe|unsubscribe|add)(?:\/|$)/i.test(
          link.pathname
        )
      )
        continue;
      urls.add(link.href);
    }
    return [...urls].sort((a, b) => Number(/\/products?\//i.test(b)) - Number(/\/products?\//i.test(a)));
  }
  async function reload(r) {
    const data = await lookup(r.url, r.avatar);
    const numbers = numeric(data);
    if (!Object.keys(numbers).length && !data.thumb && !data.published)
      throw Error('Aucun relevé public disponible. La fiche est conservée.');
    await store(
      {
        action: 'update',
        id: r.id,
        origin: 'Public',
        numbers,
        thumb: data.thumb || undefined,
        details: publicDetails(data),
      },
      r.avatar
    );
    return Object.keys(numbers).length > 0;
  }
  async function sync(c, site, include = true) {
    const who = c.avatar,
      u = ui();
    signal(u, 'Lecture du profil public…');
    try {
      const [data, posts] = await Promise.all([
        library.mac('profile', who, '', { url: c.url }).catch(() => null),
        feed(c),
      ]);
      if (data?.website && /^[a-z0-9.-]+\.[a-z]{2,}(?:\/|$)/i.test(data.website))
        data.website = 'https://' + data.website;
      const watch = state().tracking.brands.find((x) => x.competitor === c.id)?.watch;
      const added = watch ? await importPosts(c, posts) : 0;
      const detected = isPublic(data?.website) ? data.website : '';
      const website = site || detected;
      if (data && (data.description || data.thumb || data.followers != null || website)) {
        const fields = { origin: 'Public' };
        if (detected) fields.profileSite = detected;
        if (data.description) fields.bio = data.description;
        if (data.thumb) fields.portrait = data.thumb;
        if (Number.isSafeInteger(data.followers)) fields.followers = data.followers;
        if (website) fields.website = website;
        await store({ action: 'brand', competitor: c.id, url: c.url, name: c.name, brand: fields }, who);
      }
      const paths = [
        ...new Set(
          [
            website,
            detected,
            ...state()
              .tracking.pages.filter((p) => p.competitor === c.id)
              .map((p) => p.url),
            ...state()
              .tracking.items.filter((x) => x.competitor === c.id)
              .map((x) => x.landing),
          ].filter(Boolean)
        ),
      ];
      let read = 0,
        total = 0;
      const batch = paths.slice(0, 6);
      for (const url of batch) {
        signal(u, 'Lecture de ' + new URL(url).hostname + '…');
        const page = await scan(who, c.id, url);
        if (!page) continue;
        read++;
        const root = url === website || url === detected;
        const catalogue = /\/(?:collections?|shop|store|boutique)(?:\/|$)/i.test(new URL(url).pathname);
        if (root || catalogue) {
          for (const next of salesLinks(page, url)) {
            if (batch.length >= 6) break;
            if (!root && !/\/products?\//i.test(new URL(next).pathname)) continue;
            if (!batch.includes(next)) batch.push(next);
          }
        }
      }
      const videos = include ? state().tracking.items.filter((r) => r.competitor === c.id && r.source) : [];
      for (const [i, r] of videos.entries()) {
        signal(u, `Statistiques · ${i + 1} sur ${videos.length}`);
        const found = posts.find((p) => canonical(p.url) === canonical(r.url));
        if (found && Object.keys(numeric(found)).length) {
          await store(
            {
              action: 'update',
              id: r.id,
              origin: 'Public',
              numbers: numeric(found),
              details: publicDetails(found),
              thumb: found.thumb || undefined,
            },
            who
          );
          total++;
        } else if (await reload(r).catch(() => false)) total++;
      }
      u.suggested = posts.length ? posts : (data?.links || []).filter((x) => isPublic(x.url));
      u.suggestedId = c.id;
      u.feedback = [
        data?.description || data?.thumb
          ? 'Profil public lu'
          : 'Profil enregistré · données publiques indisponibles',
        watch ? plural(added, 'publication') + ' ajoutée' + (added > 1 ? 's' : '') : '',
        !u.suggested.length ? 'Flux indisponible · ajoute un lien' : '',
        batch.length ? plural(read, 'page') + ' lue' + (read > 1 ? 's' : '') + ' sur ' + batch.length : '',
        videos.length
          ? plural(total, 'vidéo') + ' actualisée' + (total > 1 ? 's' : '') + ' sur ' + videos.length
          : '',
      ]
        .filter(Boolean)
        .join(' · ');
    } finally {
      signal(u, '');
      await refresh();
    }
  }
  async function review(r) {
    const u = ui(),
      job = crypto.randomUUID(),
      who = me();
    signal(u, 'Démarrage de l’analyse sur le Mac…');
    try {
      let res = await library.mac('review', who.id, job, {
        url: r.url,
        audience: who.audience,
        niche: who.niche,
      });
      for (let i = 0; !res.done && i < 480; i++) {
        signal(u, res.stage || 'Analyse sur le Mac');
        await tick(1200);
        res = await library.mac('progress', who.id, job);
      }
      if (res.error || !res.done || !res.text) throw Error(res.error || 'Aucune parole détectée.');
      const details = {};
      if (!r.hook) details.hook = res.text.split(/(?<=[.!?])\s/)[0].slice(0, 500);
      if (!r.format && res.format) details.format = res.format + ' (IA)';
      if (res.review) details.review = res.review;
      if (res.duration) details.duration = res.duration;
      await store(
        {
          action: 'update',
          id: r.id,
          origin: 'Mac',
          details,
          transcript: res.text.slice(0, 20000),
          numbers: numeric(res),
        },
        who.id
      );
      u.feedback = res.review
        ? 'Analyse terminée · consulte la fiche.'
        : 'Accroche extraite. Analyse rédactionnelle indisponible.';
    } finally {
      signal(u, '');
      await refresh();
    }
    const fresh = items().find((x) => x.id === r.id);
    if (fresh && ui() === u && app.page === 'tracking' && !$('dialog[open]')) editForm(fresh);
  }
  async function submit(f) {
    const u = ui(),
      who = f.dataset.who,
      action = f.dataset.track,
      id = f.dataset.id;
    if (who !== avatar()) throw Error('Avatar modifié. Rouvre la fiche.');
    if (action === 'save' && !f.elements.existing?.value) await probeForm(f, f.elements.url.value.trim());
    if (!f.isConnected || !f.closest('dialog[open]') || who !== avatar()) return;
    if (action === 'save' && !f.elements.existing?.value && f.lookup !== f.elements.url.value.trim())
      throw Error('Le lien a changé. Vérifie la nouvelle miniature.');
    const d = Object.fromEntries(new FormData(f));
    let feedback = '',
      taskDay;
    if (action === 'brand') {
      if (!id && isPublic(d.url)) {
        const url = new URL(d.url);
        const pageId = url.searchParams.get('view_all_page_id');
        if (/^(www\.)?facebook\.com$/.test(url.hostname) && /^\d+$/.test(pageId || '')) {
          d.url = 'https://www.facebook.com/' + pageId;
          d.pageId = pageId;
        }
      }
      const { competitor } = await store(
        {
          action,
          competitor: id || undefined,
          name: d.name,
          url: d.url,
          brand: {
            ...d,
            ...(d.verified?{unverified:false}:{}),
            watch: !!d.watch,
            followers: d.followers === '' ? null : +d.followers,
            origin: 'Manuel',
          },
        },
        who
      );
      Object.assign(u, { who: competitor, tab: 'organic', q: '', feedback: '', page: '' });
      u.selected.clear();
      closeModal();
      await refresh();
      if ((!id || d.watch) && who === avatar() && current()) await sync(current(), d.website, false);
      return;
    } else if (action === 'page') {
      feedback = (await scan(who, d.competitor, d.url, d))
        ? 'Page lue et enregistrée.'
        : 'Lecture indisponible. Lien et saisie manuelle enregistrés.';
      u.tab = 'pages';
      u.page = d.competitor + '|' + d.url;
      u.who = d.competitor;
    } else if (action === 'plan' || d.existing) {
      const ids = d.existing ? [d.existing] : id ? [id] : [...u.selected];
      await store({ action: 'plan', ids, day: d.day }, who);
      taskDay = d.day;
    } else {
      const ad = d.kind === 'ad' || items().find((r) => r.id === id)?.kind === 'ad';
      const details = {
        published: d.published,
        format: d.format,
        duration: d.duration ? +d.duration : null,
        landing: d.landing,
        cta: d.cta,
        notes: d.notes,
        hook: d.hook,
        owner: !!d.owner,
      };
      if (ad) Object.assign(details, { status: d.status, group: d.group, start: d.start, end: d.end });
      const thumb = d.image?.size ? await compress(d.image) : f.meta?.thumb || undefined;
      const numbers = numeric(d);
      if (id) {
        const prev = items().find((it) => it.id === id);
        if (Object.keys(numbers).every((k) => prev[k] === numbers[k]))
          for (const k in numbers) delete numbers[k];
      }
      const auto =
        f.meta &&
        Object.keys(numbers).every((k) => numbers[k] === +f.meta[k]) &&
        !!(f.meta.thumb || f.meta.title || f.meta.published);
      await store(
        {
          action,
          id,
          competitor: d.competitor,
          kind: d.kind,
          url: d.url,
          title: d.title,
          details,
          thumb,
          numbers,
          origin: auto ? 'Public' : 'Manuel',
          day: d.day,
        },
        who
      );
      if (d.day) taskDay = d.day;
      if (!id) {
        u.who = d.competitor;
        u.tab = d.kind;
        u.q = '';
        u.selected.clear();
      }
      feedback = id ? 'Relevé enregistré.' : 'Contenu enregistré.';
    }
    closeModal();
    u.feedback = feedback;
    if (taskDay) {
      u.selected.clear();
      goCalendar(taskDay.slice(0, 7));
    } else await refresh();
  }
  async function foreplay() {
    const c = current();
    const search = !!$('dialog[open] [data-track=brand]') || !c || !brand(c.id).pageId;
    ui().matchingNew = !!$('dialog[open] [data-track=brand]');
    const query = $('.tr-form [name=name]')?.value || c?.name;
    if (search && !query) throw Error('Renseigne d’abord le nom de la marque.');
    if (
      !confirm(
        search
          ? 'Rechercher « ' + query + ' » sur Foreplay pour 1 crédit maximum ?'
          : 'Lire jusqu’à 10 annonces de ' + c.name + ' sur Foreplay pour 10 crédits maximum ?'
      )
    )
      return;
    const results = await api(
      'foreplay',
      search
        ? { mode: 'search', query, approved: true }
        : { mode: 'ads', pageId: brand(c.id).pageId, approved: true }
    );
    const u = ui();
    u.candidates = results;
    showModal(
      search ? 'Sélectionne la page officielle' : 'Sélectionne les annonces à suivre',
      '<div class="tr-form">' +
        (results
          .map((r, i) =>
            btn(
              search ? 'match' : 'import',
              pic(r.thumb) +
                esc(r.name || r.title || r.url) +
                ' · ' +
                esc(search ? r.pageId : statuses[r.details.status]),
              i,
              'tr-result'
            )
          )
          .join('') || 'Aucun résultat dans l’index Foreplay.') +
        '</div>',
      'Foreplay · ' + me().name
    );
  }
  function calendar() {
    const u = ui(),
      start = u.month + '-01';
    const offset = (new Date(start).getUTCDay() + 6) % 7;
    const end = new Date(start);
    end.setUTCMonth(end.getUTCMonth() + 1);
    end.setUTCDate(0);
    const count = end.getUTCDate();
    const mediaItems = items();
    const tasks = state().today.schedule.filter(
      (t) => t.avatar === avatar() && t.day.startsWith(u.month) && /^(video|creative|idea)\//.test(t.planKey)
    );
    const plans=new Map(state().editorial.plans.map(p=>[p.task,p]));
    const find = (t) => plans.get(t.id) || mediaItems.find((r) => (r.source || r.id) === t.evidence);
    const published = mediaItems.filter((x) => x.owner && x.published?.startsWith(u.month));
    const pictures = [
      ...new Set(
        [...published, ...tasks.map(find), ...mediaItems.filter((r) => r.owner)].filter((r) => r?.thumb)
      ),
    ];
    const visible = pictures.slice(0, 44);
    const globe = visible
      .map((r, i) => {
        const lat = Math.asin((2 * (i + 0.5)) / visible.length - 1);
        return `<span style="transform:rotateY(${(i * 137.508) % 360}deg) rotateX(${lat}rad) translateZ(var(--radius))">${pic(r.thumb)}</span>`;
      })
      .join('');
    const days = Array.from({ length: count }, (_, i) => {
      const day = u.month + '-' + String(i + 1).padStart(2, '0');
      const list = tasks.filter((t) => t.day === day);
      const posts = published.filter((r) => r.published === day && !list.some((t) => find(t) === r));
      const total = list.length + posts.length,
        expanded = u.expanded === day;
      return `<div class="tr-day" ${day === today() ? 'aria-current="date"' : ''}>
        ${btn('new-day', String(i + 1) + (day >= today() ? icon('plus') : ''), day, '', 'aria-label="Planifier le ' + date(day) + '" ' + (day < today() ? 'disabled' : ''))}
        ${list
          .slice(0, expanded ? Infinity : 1)
          .map(
            (t) =>
              `<button type="button" class="tr-slot" data-dk="detail" data-value="${t.id}" aria-label="${esc(t.title)}" title="${esc(t.title)}">${pic(find(t)?.thumb)}<span>${t.status === 'done' ? '✓ ' : ''}${esc(t.title.replace(/^Adapter · /, ''))}</span></button>`
          )
          .join('')}
        ${posts
          .slice(0, expanded ? Infinity : list.length ? 0 : 1)
          .map((x) =>
            btn(
              'edit',
              pic(x.thumb) + '<span>Publié · ' + fmt(x.views) + '</span>',
              x.id,
              'tr-slot',
              'aria-label="' + esc(x.title) + '"'
            )
          )
          .join('')}
        ${total > 1 ? btn('expand', expanded ? 'Réduire' : '+' + (total - 1), day, 'tr-expand', 'aria-expanded="' + expanded + '"') : ''}</div>`;
    });
    return `<div class="tr-month">
      <aside><small>${esc(me().name)} · ce mois-ci</small><h2>${tasks.filter((t) => t.status === 'open').length} à réaliser</h2>
      <p>${plural(tasks.filter((t) => t.status === 'done').length, 'terminé')} · ${plural(published.length, 'publié')}</p>
      <div class="tr-planet" aria-hidden="true"><div class="tr-spin ${u.paused ? 'is-paused' : ''}">${globe}</div></div>
      ${globe ? btn('pause', u.paused ? 'Reprendre la rotation' : 'Suspendre la rotation', '', 'tr-link') : '<small>Planifie ta première vidéo pour faire apparaître sa miniature.</small>'}
      ${btn('tracking', 'Ouvrir Tracking ' + icon('arrow-up-right'), '', 'tr-btn')}</aside>
      <section><div class="tr-month-title"><h2>${new Date(start).toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' })}</h2><div class="tr-actions">
      ${btn('month', icon('chevron-left'), '-1', 'tr-btn', 'aria-label="Mois précédent"')}${btn('month', 'Aujourd’hui', '0', 'tr-btn')}${btn('month', icon('chevron-left'), '1', 'tr-btn tr-next', 'aria-label="Mois suivant"')}</div></div>
      <div class="tr-grid">${['Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam', 'Dim'].map((d) => '<small>' + d + '</small>').join('')}${'<div></div>'.repeat(offset)}${days.join('')}</div></section></div>`;
  }
  async function click(b) {
    const u = ui(),
      v = b.dataset.v,
      k = b.dataset.tr,
      r = items().find((x) => x.id === v);
    if (k === 'board') return onBoard(v?[v]:[...ui().selected]);
    if (k === 'close') return closeModal();
    if(k==='inspect'){
      Object.assign(u,{who:v,tab:'organic',q:'',feedback:'',page:''});
      u.selected.clear();
      return draw();
    }
    if (k === 'tab') {
      u[k] = v;
      u.q = u.page = u.feedback = '';
      u.selected.clear();
    } else if (k === 'brand') return brandForm(v);
    else if (k === 'suggestion') {
      const preview = u.suggested.find((p) => p.url === v);
      return editForm({}, '', v, preview);
    } else if (k === 'sync') return sync(current(), brand(v).website);
    else if (k === 'page') return pageForm();
    else if (k === 'add') return editForm({}, '', v);
    else if (k === 'edit') return editForm(r);
    else if (k === 'expand') u.expanded = u.expanded === v ? '' : v;
    else if (k === 'new-day') return editForm({}, v || [today(), u.month + '-01'].sort().at(-1));
    else if (k === 'destination') u.page = v;
    else if (k === 'scan') {
      if (!b.dataset.account) return pageForm(v);
      return pageForm(v, b.dataset.account);
    } else if (k === 'studio') {
      closeModal();
      return studio(v);
    } else if (k === 'probe') {
      b.textContent = 'Lecture…';
      try {
        const measured = await reload(r);
        closeModal();
        await refresh();
        toast(measured ? 'Relevé enregistré.' : 'Aperçu actualisé. Aucune statistique publique.');
      } finally {
        b.textContent = 'Actualiser les chiffres';
      }
      return;
    } else if (k === 'review') {
      closeModal();
      return review(r);
    } else if (k === 'forget') {
      if (
        !confirm(
          'Retirer cette fiche et son historique du tracking ? Les références du Studio restent disponibles.'
        )
      )
        return;
      await store({ action: 'forget', id: v });
      u.selected.delete(v);
      closeModal();
      return refresh();
    } else if (k === 'select-all') {
      for (const node of document.querySelectorAll('.tr-card')) u.selected.add(node.dataset.id);
      $('.tr-results').innerHTML = results();
      return;
    } else if (k === 'plan') {
      const keys = v ? [v] : [...u.selected];
      const scheduled = state().today.schedule.filter(
        (t) =>
          t.status === 'open' &&
          t.avatar === avatar() &&
          /^(video|creative)\//.test(t.planKey) &&
          items().some((x) => keys.includes(x.id) && (x.source || x.id) === t.evidence)
      );
      return modal(
        'Planifier ' + (v ? 'ce contenu' : keys.length + ' contenus'),
        'plan',
        input('day', 'Date de réalisation', today(), 'date', 'required min="' + today() + '"') +
          (scheduled.length
            ? '<p>' + scheduled.length + ' tâche(s) déjà ouverte(s) seront déplacées à cette date.</p>'
            : ''),
        'Planifier',
        v
      );
    } else if (k === 'pause') {
      u.paused = !u.paused;
      $('.tr-spin').classList.toggle('is-paused', u.paused);
      b.textContent = u.paused ? 'Reprendre la rotation' : 'Suspendre la rotation';
      return;
    } else if (k === 'month') {
      const d = new Date(u.month + '-01');
      d.setUTCMonth(d.getUTCMonth() + Number(v));
      u.month = v === '0' ? today().slice(0, 7) : d.toISOString().slice(0, 7);
    } else if (k === 'tracking') return $('.ws-nav [data-nav=tracking]').click();
    else if (k === 'foreplay') return foreplay();
    else if (k === 'match') {
      const m = u.candidates[v];
      if (current() && !u.matchingNew) {
        await store({
          action: 'brand',
          competitor: current().id,
          url: current().url,
          name: current().name,
          brand: { pageId: m.pageId, website: brand(current().id).website || m.website, origin: 'Foreplay' },
        });
        closeModal();
        return refresh();
      }
      return brandForm('', { ...m, url: 'https://www.facebook.com/' + m.pageId });
    } else if (k === 'import') {
      const m = u.candidates[v],
        old = items().find((x) => x.url === m.url && x.kind === 'ad');
      if (old && old.competitor !== u.who) throw Error('Annonce déjà suivie avec un autre compte.');
      await store({
        ...m,
        action: old ? 'update' : 'save',
        id: old?.id,
        competitor: u.who,
        kind: 'ad',
        origin: 'Foreplay',
        numbers: {},
      });
      b.textContent = 'Enregistrée';
      b.dataset.tr = 'saved';
      await refresh();
      return;
    } else return;
    draw();
  }
  function report(e) {
    const target = $('dialog[open] .tr-form [role=alert]');
    if (target) target.textContent = e.message;
    else toast(e.message);
  }
  document.addEventListener('click', async (e) => {
    const b = e.target.closest('button[data-tr]');
    if (!b || b.disabled) return;
    b.disabled = true;
    try {
      await click(b);
    } catch (err) {
      report(err);
    } finally {
      b.disabled = false;
    }
  });
  document.addEventListener('input', (e) => {
    const el = e.target;
    if(el.matches('[data-find-profile],[data-profile-network]')){
      const q=$('[data-find-profile]').value.trim().toLowerCase(),network=$('[data-profile-network]').value;
      let total=0;
      for(const row of document.querySelectorAll('.tr-follow [data-network]')){
        row.hidden=!(row.dataset.match.includes(q)&&(!network||network===row.dataset.network));
        if(!row.hidden)total++;
      }
      $('[data-profile-count]').textContent=total+(total===1?' profil':' profils');
      $('[data-no-profile]').hidden=total>0;
    }
    if (el.matches('[data-tr-query]')) {
      ui().q = el.value;
      ui().selected.clear();
      $('.tr-results').innerHTML = results();
    }
    const f = el.closest('[data-track=save]');
    if (f && el.name === 'url') {
      clearTimeout(f.timer);
      f.timer = setTimeout(() => {
        if (f.isConnected) probeForm(f, el.value.trim());
      }, 320);
    }
  });
  document.addEventListener('change', (e) => {
    const el = e.target;
    if (el.matches('.tr-scope select,.tr-picker select')) {
      ui().who = el.value;
      if(ui().tab==='following'&&el.value)ui().tab='organic';
      ui().page = ui().feedback = ui().q = '';
      ui().selected.clear();
      draw();
      return;
    }
    if (el.matches('[data-tr-select]')) {
      const k = el.dataset.trSelect;
      ui()[k] = k === 'period' ? +el.value : el.value;
      ui().selected.clear();
      $('.tr-results').innerHTML = results();
    }
    if (el.matches('[data-tr-pick]')) {
      const u = ui();
      u.selected[el.checked ? 'add' : 'delete'](el.dataset.trPick);
      el.closest('.tr-card').dataset.selected = el.checked;
      const line = $('.tr-results .tr-line');
      line.lastElementChild.outerHTML = u.selected.size
        ? btn('plan', 'Planifier la sélection (' + u.selected.size + ')', '', 'tr-btn tr-dark')
        : btn('select-all', 'Tout sélectionner', '', 'tr-link');
    }
    const f = el.closest('[data-track=save]');
    if (f && el.name === 'existing') {
      f.querySelector('[data-tr-fields]').hidden = !!el.value;
      f.elements.url.required = !el.value;
    }
    if (f && el.name === 'kind') {
      const ad = f.querySelector('.tr-ad');
      ad.hidden = el.value !== 'ad';
      ad.open = !ad.hidden;
    }
  });
  document.addEventListener(
    'toggle',
    (e) => {
      if (e.target.matches?.('.tr-insights') && e.target.isConnected) ui().analytics = e.target.open;
    },
    true
  );
  document.addEventListener('submit', async (e) => {
    const f = e.target.closest('[data-track]');
    if (!f) return;
    e.preventDefault();
    const button = f.querySelector('[type=submit]');
    if (button.disabled) return;
    const label = button.textContent;
    button.disabled = true;
    button.textContent = 'Enregistrement…';
    try {
      await submit(f);
    } catch (err) {
      report(err);
    } finally {
      button.disabled = false;
      button.textContent = label;
    }
  });
  return {
    page,
    compress,lookup,
    selectBrand(id){
      const u=ui();
      u.selected.clear();
      Object.assign(u,{who:id,tab:items().some(r=>r.competitor===id && r.kind==='ad')?'ad':'organic',q:'',period:0});
    },
    calendar,
    mount,
    setMonth(value) {
      ui().month = value;
    },
  };
};
