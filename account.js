'use strict';
window.shopwayAccount = (() => {
  const groups = [
    [
      'Organisation',
      'calendar',
      [
        ['today', 'Mes tâches'],
        ['overview', 'Vue d’ensemble'],
        ['ideas', 'Idées'],
        ['shoot', 'Tournage'],
      ],
    ],
    [
      'Création de contenu',
      'media',
      [
        ['create', 'Création IA'],
        ['board', 'Tableau IA'],
        ['studio', 'Adapter une vidéo'],
        ['library', 'Collection'],
        ['captures', 'Captures iPhone'],
      ],
    ],
    [
      'Veille',
      'radar',
      [
        ['tracking', 'Tracking concurrents'],
        ['references', 'Références'],
        ['growth', 'Suivi des performances'],
      ],
    ],
    [
      'Profils',
      'users',
      [
        ['account', 'Mon compte'],
        ['avatars', 'Avatars IA'],
        ['scenes', 'Décors'],
      ],
    ],
    [
      'Produits digitaux',
      'tag',
      [
        ['storefront', 'Vitrine'],
        ['products', 'Produits'],
        ['marketing', 'Marketing'],
      ],
    ],
    [
      'Statistiques',
      'stats',
      [
        ['dashboard', 'Dashboard'],
        ['analytics', 'Analyses'],
      ],
    ],
    [
      'Ventes et paiements',
      'sales',
      [
        ['orders', 'Commandes'],
        ['finance', 'Versements'],
        ['customers', 'Clients'],
      ],
    ],
    [
      'Outils',
      'tools',
      [
        ['integrations', 'Intégrations'],
        ['admin-lab', 'Données de démo'],
      ],
    ],
  ];
  const studio = ['create', 'captures', 'board', 'library', 'ideas', 'shoot', 'scenes'];
  const attr = (id) => (studio.includes(id) ? `data-studio-to="${id}"` : `data-nav="${id}"`);
  const item = ([id, text]) =>
    `<button type="button" class="ws-nav-item" ${attr(id)}><span>${text}</span>${id === 'today' ? '<small class="ac-count" hidden></small>' : ''}</button>`;
  const links = [
    ['home', 'Accueil', 'Shopway'],
    ['settings', 'Paramètres', 'Boutique'],
    ...groups.flatMap(([label, , rows]) => rows.map(([id, text]) => [id, text, label])),
  ];
  const apps=[
    ['home','Shopway','lens',['home']],
    ['library','Bibliothèque','library',['library','captures','ideas','shoot','today','overview']],
    ['tracking','Radar','spyder',['tracking','growth']],
    ['create','Studio','briefs',['create','board','studio']],
    ['avatars','Marque','discovery',['avatars','scenes','references']]
  ];
  const symbols={today:'calendar',overview:'layout',create:'studio',board:'grid',studio:'repeat',ideas:'note',shoot:'play',scenes:'media',avatars:'users',
    tracking:'radar',growth:'stats',library:'folder',captures:'download',references:'book'};
  let appIcon;
  const pref='shopway.navigation.v1';
  const defaults=['tag','stats','sales','tools'];
  function preferences(){
    try{
      const data=JSON.parse(localStorage.getItem(pref));
      if(Array.isArray(data?.groups))return data;
    }catch{}
    return {enabled:true,groups:defaults};
  }
  function pinned(options){
    const ids=Array.isArray(options.pins)?options.pins:['create','library','tracking'];
    return links.filter(([id])=>ids.includes(id)&&symbols[id]);
  }
  function navigationSettings(){
    const panel=document.createElement('section');
    panel.className='ws-panel ac-custom';
    const options=preferences();
    panel.innerHTML=`<h2>Navigation</h2>
      <label><input type="checkbox" data-mini-mode ${options.enabled?'checked':''}>Mode mini-apps</label>
      <p>Désactive ce mode pour retrouver toutes les rubriques dans un seul menu.</p>
      <fieldset><legend>Rubriques de l’accueil</legend>${groups.map(([label,key])=>`<label><input type="checkbox" value="${key}" ${options.groups.includes(key)?'checked':''}>${label}</label>`).join('')}</fieldset>
      <fieldset class="ac-pin-options"><legend>Épinglés dans la barre latérale</legend>
      ${links.filter(([id])=>symbols[id]).map(([id,label])=>`<label><input type="checkbox" data-pin-choice="${id}" ${pinned(options).some(([key])=>key===id)?'checked':''}>${label}</label>`).join('')}</fieldset>`;
    const field=panel.querySelector('fieldset');
    field.hidden=!options.enabled;
    panel.onchange=()=>{
      options.enabled=panel.querySelector('[data-mini-mode]').checked;
      options.groups=Array.from(field.querySelectorAll(':checked'),n=>n.value);
      options.pins=Array.from(panel.querySelectorAll("[data-pin-choice]:checked"),n=>n.dataset.pinChoice);
      localStorage.setItem(pref,JSON.stringify(options));
      field.hidden=!options.enabled;
      active('settings');
    };
    document.querySelector('.studio-api')?.after(panel);
  }
  function switchApp(event){
    const target=event.target.closest('[data-launch],[data-pin]');
    if(!target)return;
    const id=target.dataset.launch||target.dataset.pin;
    const side=event.currentTarget;
    const shell=side.closest('.ws-app');
    if(shell.hasAttribute('data-compact')&&side.querySelector('.ac-collapse').offsetWidth)side.querySelector('.ac-collapse').click();
    side.querySelector(`#ac-menu [data-nav="${id}"],#ac-menu [data-studio-to="${id}"]`)?.click();
  }
  function applyMode(side,dest){
    const options=preferences();
    const app=apps.find(a=>a[3].includes(dest))||apps[0];
    const focused=options.enabled&&app!==apps[0];
    side.closest('.ws-app').dataset.mini=options.enabled?app[0]:'off';
    side.querySelector('.ac-launch').hidden=!options.enabled;
    for(const node of side.querySelectorAll('.ac-launch button'))node.setAttribute('aria-pressed',String(node.dataset.launch===app[0]));
    for(const group of side.querySelectorAll('[data-section]'))group.hidden=options.enabled&&!options.groups.includes(group.dataset.section);
    side.querySelector('.ac-section').hidden=options.enabled;
    const menu=side.querySelector('.ac-local');
    menu.hidden=!focused;
    if(focused)menu.innerHTML=`<strong>${app[1]}</strong>${app[3].map(id=>{
      const label=({library:'Collection et tunnel',avatars:'Identité de marque',ideas:'Idées à réaliser',tracking:'Concurrents'})[id]||links.find(r=>r[0]===id)[1];
      return `<button type="button" data-launch="${id}" aria-pressed="${dest===id}">${appIcon(symbols[id])}${label}</button>`;
    }).join('')}<button type="button" data-launch="home">← Accueil Shopway</button>`;
    side.querySelector('#ac-menu').hidden=focused;
    side.querySelector('.ac-pins')?.remove();
    const pins=pinned(options).filter(([id])=>!focused||!app[3].includes(id));
    if(pins.length){
      const host=focused?menu:side.querySelector('#ac-menu');
      host.insertAdjacentHTML('beforeend',`<section class="ac-pins"><h3>Épinglés</h3>${pins.map(([id,label])=>`<button type="button" data-pin="${id}" aria-pressed="${dest===id}">${appIcon(symbols[id])}${label}</button>`).join('')}</section>`);
    }
    side.addEventListener('click',switchApp);
  }
  function sidebar(icon) {
    appIcon=icon;
    const sections = groups.map(
      ([label, symbol, rows]) => `
      ${symbol === 'tag' ? '<span class="ac-section">Commerce</span>' : ''}
      <details data-section="${symbol}" name="shopway-navigation">
        <summary aria-label="${label}">${icon(symbol)}<span>${label}</span>${icon('chevron-down', 'ac-caret')}</summary>
        <div>${rows.map(item).join('')}</div>
      </details>`
    );
    return `<aside class="ws-sidebar ac-side" id="ws-sidebar" aria-label="Navigation Shopway">
    <div class="ws-sidebar-head">
      <button type="button" class="ws-brand" data-nav="home" aria-label="Accueil Shopway"><span class="ws-brand-mark"></span>Shopway</button>
      <button type="button" class="ac-collapse" aria-label="Réduire le menu" aria-controls="ac-menu" aria-expanded="true">${icon('panel')}</button>
      <button type="button" class="ws-icon-button ws-drawer-close" data-action="close-drawer" aria-label="Fermer le menu">${icon('panel')}</button>
    </div>
    <div class="ac-launch" role="group" aria-label="Mini-apps">${apps.map(([id,label,image])=>`<button type="button" data-launch="${id}" aria-label="${label}" title="${label}"><i style="background-image:url('/public/assets/shopway/apps/${image}.png')"></i><span>${label}</span></button>`).join('')}</div>
    <button type="button" class="ac-search" data-ac-search aria-label="Rechercher dans Shopway">${icon('search')}<span>Rechercher</span><kbd>⌘K</kbd></button>
    <nav class="ac-local" aria-label="Dans cette application" hidden></nav>
    <nav class="ws-nav" id="ac-menu">
      <button type="button" class="ws-nav-item" data-nav="home" aria-label="Accueil">${icon('home')}<span>Accueil</span></button>
      ${sections.join('')}
    </nav>
    <div class="ws-sidebar-foot ac-foot">
      <button type="button" class="ac-pref" data-nav="settings" aria-label="Paramètres">${icon('settings')}<span>Paramètres</span></button>
      <button type="button" class="ac-owner" data-nav="account" aria-label="Mon compte"><span class="ac-photo" data-ac-photo></span><span data-ac-label>Mon compte</span>${icon('chevron-down')}</button>
    </div>
   </aside><div class="ws-drawer-scrim" data-action="close-drawer"></div>`;
  }
  function toggleMenu(event) {
    const side = event.currentTarget;
    const toggle = side.querySelector('.ac-collapse');
    const summary = event.target.closest('summary');
    const shell = side.closest('.ws-app');
    if (summary && shell.hasAttribute('data-compact') && toggle.offsetWidth) {
      // Selecting a compact group should always reveal its links, even for the current page.
      event.preventDefault();
      summary.parentElement.open = true;
    } else if (!toggle.contains(event.target)) return;
    const compact = shell.toggleAttribute('data-compact');
    if (!compact && !summary) {
      const current = side.querySelector('details:has([aria-current="page"])');
      if (current) current.open = true;
    }
    toggle.setAttribute('aria-expanded', String(!compact));
    toggle.setAttribute('aria-label', compact ? 'Développer le menu' : 'Réduire le menu');
    for (const row of side.querySelectorAll('[aria-label]:not(.ws-brand)')) {
      if (compact) row.title = row.getAttribute('aria-label');
      else row.removeAttribute('title');
    }
  }
  function revealGroup(event) {
    const group = event.target;
    if (!group.open || !group.matches('details')) return;
    if (event.type === 'transitionend' && event.propertyName !== 'grid-template-rows') return;
    const smooth = matchMedia('(prefers-reduced-motion: no-preference)').matches;
    group.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: smooth ? 'smooth' : 'instant' });
  }
  function active(page, tab) {
    const side = document.querySelector('.ac-side');
    if (!side) return;
    side.addEventListener('click', toggleMenu);
    side.addEventListener('toggle', revealGroup, true);
    side.addEventListener('transitionend', revealGroup);
    const dest = page === 'studio' && studio.includes(tab) ? tab : page;
    applyMode(side,dest);
    for (const node of side.querySelectorAll('.ws-nav-item')) {
      const selected = (node.dataset.nav || node.dataset.studioTo) === dest;
      node.classList.toggle('is-active', selected);
      if (selected) {
        node.setAttribute('aria-current', 'page');
        const group = node.closest('details');
        if (group && !group.open) group.open = true;
      } else node.removeAttribute('aria-current');
    }
  }
  function search({ showModal, esc, closeModal }, initial = '') {
    showModal(
      'Rechercher',
      `<div class="ac-find"><input type="search" aria-label="Rechercher un écran" placeholder="Où veux-tu aller ?" value="${esc(initial)}"><div></div></div>`,
      'Shopway'
    );
    const field = document.querySelector('.ac-find input');
    const norm = (s) => s.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '');
    const update = () => {
      const q = norm(field.value).trim();
      const aliases = {
        board: 'créer du contenu dupliquer duplication refaire contenu prompt',
        create: 'muse vidéo ia argolink voix chambre générer',
        studio: 'traduire traduction transcription transcrire script',
        tracking: 'radar veille concurrence influenceurs spyder',
        today: 'calendrier planning',
        avatars: 'marque branding identité',
        library: 'tunnel découvrir inspirations bibliothèque vidéos',
        account: 'nom photo identifiant',
      };
      const found = links.filter((row) => norm(row.join(' ') + ' ' + (aliases[row[0]] || '')).includes(q));
      field.nextElementSibling.innerHTML =
        found
          .map(([id, text, label]) => `<button ${attr(id)}>${text}<small>${label}</small></button>`)
          .join('') || '<p>Aucune rubrique trouvée.</p>';
    };
    field.addEventListener('input', update);
    field.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        field.nextElementSibling.querySelector('button')?.click();
      }
    });
    field.nextElementSibling.onclick = (e) => {
      if (e.target.closest('button')) closeModal();
    };
    update();
    field.focus();
  }
  function create({
    tabs,
    api,
    state,
    esc,
    icon,
    app,
    action,
    choose,
    navigate,
    draw,
    library,
    board,
    modal,
    field,
    toast,
    searchMenu,
  }) {
    let picture, loading;
    const owner = () => state().avatars.find((a) => a.id === 'self');
    const me = () => (state().account.handle ? '@' + state().account.handle : 'Mon compte');
    const personalFace = () => state().portraits.find((p) => p.avatar === 'self')?.image || picture;
    function paintFace() {
      for (const face of document.querySelectorAll('[data-ac-photo]')) {
        const src = personalFace();
        face.innerHTML = src ? `<img src="${esc(src)}" alt="">` : face.closest('.ac-owner') ? '<i class="ac-orb" aria-hidden="true"></i>' : esc(owner().name[0]);
      }
    }
    function sync() {
      const el = document.querySelector('.ac-owner');
      if (!el || !state()) return;
      active(app.page, library.mode);
      const { today, account } = state();
      el.querySelector('[data-ac-label]').textContent = state().account.handle ? me() : owner().name || 'Mon compte';
      const count = document.querySelector('.ac-side .ac-count');
      count.hidden = !today.tasks.length;
      count.textContent = today.done + '/' + today.tasks.length;
      count.setAttribute('aria-label', today.done + ' sur ' + today.tasks.length + ' terminées');
      paintFace();
      if (account.photo && !loading) {
        loading = api('account/photo')
          .then((r) => {
            picture = r.url;
            paintFace();
          })
          .catch(() => {
            loading = null;
          });
      }
    }
    function account() {
      const a = owner();
      const people = state().avatars.filter((a) => a.id !== 'self');
      return `<div class="ac-page ac-profile">
       <h1>Mon compte</h1>
       <section><label class="ac-change" title="Changer de photo"><span class="ac-photo" data-ac-photo></span><input type="file" aria-label="Changer ma photo" accept="image/png,image/webp,image/jpeg" data-photo="self"></label><div><h2>${esc(a.name)}</h2><p>${esc(me())}</p></div><button data-ac-edit>Modifier</button></section>
       <h2>Sélectionner un avatar</h2>
       ${tabs()}
       <h2>Mon espace personnel</h2>
       <section><div><b>${esc(a.niche)}</b><p>${esc(a.tone)}</p></div><button data-ac-personal>Mon profil éditorial</button></section>
       <div class="ac-line"><h2>Avatars IA</h2><button data-cr="new-avatar">${icon('plus')} Ajouter</button></div>
       ${people
         .map((p) => {
           const photo =
             state().portraits.find((r) => r.avatar === p.id)?.image ||
             (['lio', 'chanel'].includes(p.id) ? '/public/assets/shopway/' + p.id + '.svg' : '');
           return `<section><span class="ac-photo">${photo ? '<img alt="" src="' + esc(photo) + '">' : esc(p.name[0])}</span><div><b>${esc(p.name)}</b><p>${esc(p.niche)}</p></div><button data-ac-person="${esc(p.id)}">Gérer ${icon('chevron-right')}</button></section>`;
         })
         .join('')}
       <button class="ac-theme" data-ac-theme>${icon('moon')} Changer de thème</button>
       <div data-ac-privacy></div>
       </div>`;
    }
    const stats = { metric: 'saved', period: 7, who: '', end: '' };
    const metrics = [
      ['saved', 'Vidéos'],
      ['created', 'Idées'],
      ['tasks', 'Tâches terminées'],
    ];
    function chart() {
      const d = state(),
        end = stats.end || d.today.day;
      const days = Array.from({ length: stats.period }, (_, i) =>
        new Date(Date.parse(end) - (stats.period - i - 1) * 86400000).toISOString().slice(0, 10)
      );
      const paris = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Paris' });
      const rows =
        stats.metric === 'saved'
          ? d.sources.filter((x) => x.platform !== 'Texte')
          : stats.metric === 'created'
            ? d.editorial.ideas
            : d.today.schedule.filter((t) => t.status === 'done');
      const values = days.map(() => 0);
      for (const r of rows) {
        if (stats.who && stats.who !== r.avatar) continue;
        const stamp = r.consentAt || r.created;
        const date = stats.metric === 'tasks' ? r.day : stamp && paris.format(new Date(stamp));
        const i = days.indexOf(date);
        if (i !== -1) values[i]++;
      }
      const top = Math.max(1, ...values),
        total = values.reduce((a, b) => a + b, 0);
      const label =
        stats.metric === 'saved'
          ? 'Vidéos enregistrées'
          : stats.metric === 'created'
            ? 'Idées ajoutées'
            : 'Tâches terminées par échéance';
      const opts = (rows, key) =>
        rows
          .map(
            ([value, name]) =>
              `<option value="${esc(String(value))}" ${String(value) === String(key) ? 'selected' : ''}>${esc(name)}</option>`
          )
          .join('');
      return `<div class="ac-filters"><div>${metrics.map(([k, label]) => `<button aria-pressed="${stats.metric === k}" data-metric="${k}">${label}</button>`).join('')}</div>
       <select aria-label="Période" data-stat="period">${opts(
         [7, 14, 30].map((n) => [n, n + ' jours']),
         stats.period
       )}</select>
       <input aria-label="Fin de période" data-stat="end" type="date" min="2000-01-01" max="${d.today.day}" value="${end}">
       <select aria-label="Filtrer par profil" data-stat="who">${opts([['', 'Tous les profils'], ...d.avatars.map((a) => [a.id, a.name])], stats.who)}</select></div>
       <section class="ac-chart"><div class="ac-line"><b>${label}</b><strong>${total}</strong></div>
       ${total ? `<div class="ac-bars">${days.map((day, i) => `<div title="${day} · ${values[i]}" aria-label="${day} · ${values[i]}"><b>${values[i] || ''}</b><i style="height:${Math.round((92 * values[i]) / top)}px"></i><small>${stats.period < 15 || i % 5 === 0 ? day.slice(-2) : ''}</small></div>`).join('')}</div>` : `<div class="ac-null"><b>Aucune activité sur cette période</b><button ${attr(stats.metric === 'saved' ? 'board' : stats.metric === 'created' ? 'ideas' : 'today')}>${stats.metric === 'saved' ? 'Ajouter une vidéo' : stats.metric === 'created' ? 'Ouvrir les idées' : 'Voir mes tâches'} ${icon('chevron-right')}</button></div>`}
       <small>${days[0].split('-').reverse().join('/')} – ${end.split('-').reverse().join('/')}</small></section>`;
    }
    function home() {
      const d = state(),
        a = owner();
      const social = `<div class="ac-net">${['videos-block-tiktok', 'instagram', 'youtube'].map((n) => `<img alt="" src="/public/assets/social/${n}.png">`).join('')}</div>`;
      const mini = `<div class="ac-demo"><span class="ac-photo" data-ac-photo></span><span>${icon('users')} ${d.competitors.length}</span><span>${icon('media')} ${d.tracking.items.length}</span></div>`;
      const colors = `<div class="ac-colors"><span>${icon('grid')} Tableau</span><span>${icon('book')} Script</span><i></i><i></i><i></i><i></i></div>`;
      const tiles = [
        [
          'tracking',
          'Suivre tes concurrents',
          'Compare les contenus organiques et les publicités de tes comptes suivis.',
          'Ouvrir le tracking',
          social,
        ],
        [
          'account',
          'Gérer tes profils',
          'Retrouve ton espace et les avatars que tu gères depuis ton compte.',
          'Mes profils',
          mini,
        ],
        [
          'board',
          'Dupliquer un contenu',
          'Organise tes miniatures et adapte un script à ton audience.',
          'Ouvrir le tableau',
          colors,
        ],
        [
          'today',
          'Organiser ta journée',
          'Retrouve tes priorités et ton calendrier de création.',
          'Mes tâches',
          `<div class="ac-demo">${icon('calendar')} ${d.today.done} / ${d.today.tasks.length} tâches</div>`,
        ],
      ];
      return `<div class="ac-page ac-home">
        <h1>${a.name === 'Moi' ? 'Bienvenue sur Shopway' : 'Bonjour, ' + esc(a.name)}</h1>
        <form class="ac-prompt"><button type="button" data-studio-to="board" aria-label="Ouvrir le tableau">${icon('plus')}</button><input required aria-label="Rechercher ou ajouter une vidéo" placeholder="Colle un lien vidéo ou cherche un outil…"><button aria-label="Continuer">${icon('arrow-up-right')}</button></form>
        <div class="ac-line"><h2>À suivre</h2><div><button data-slide="-1" aria-label="Précédent">${icon('chevron-right')}</button><button data-slide="1" aria-label="Suivant">${icon('chevron-right')}</button></div></div>
        <div class="ac-tiles">${tiles.map(([id, title, copy, cta, art]) => `<article><div class="ac-art">${art}</div><b>${title}</b><p>${copy}</p><button ${attr(id)}>${cta}</button></article>`).join('')}</div>
        <div class="ac-insights">${chart()}</div>
      </div>`;
    }
    function mount() {
      sync();
      const page = document.querySelector('.ac-page');
      if (!page) return;
      if (app.page === 'account') window.shopwayPrivate?.controls();
      const insights = page.querySelector('.ac-insights');
      const rail = page.querySelector('.ac-tiles');
      const back = page.querySelector('[data-slide="-1"]'),
        next = page.querySelector('[data-slide="1"]');
      const dots = () => {
        back.disabled = rail.scrollLeft < 2;
        next.disabled = rail.scrollLeft + rail.clientWidth >= rail.scrollWidth - 2;
      };
      if (rail) {
        dots();
        rail.onscroll = dots;
      }
      page.addEventListener('click', (e) => {
        const el = e.target.closest('button');
        if (!el) return;
        const t = el.dataset;
        if (app.page === 'home' && (t.studioTo === 'board' || t.nav === 'tracking')) choose('self');
        if (t.slide)
          rail.scrollBy({ left: +t.slide * (rail.firstElementChild.offsetWidth + 16), behavior: 'smooth' });
        if (t.metric) {
          stats.metric = t.metric;
          insights.innerHTML = chart();
        }
        if (t.acEdit != null)
          modal(
            'Mon compte',
            'identity',
            field('Nom', 'name', owner().name, { maxlength: 50 }) +
              field('Identifiant sans @', 'handle', state().account.handle, { required: false })
          );
        if (t.acPersonal != null || t.acPerson) {
          choose(t.acPerson || 'self');
          navigate('avatars');
        }
        if (t.acTheme != null) document.querySelector('[data-action=toggle-theme]').click();
      });
      page.onchange = (e) => {
        const k = e.target.dataset.stat;
        if (k && e.target.checkValidity()) {
          stats[k] = k === 'period' ? Number(e.target.value) : e.target.value;
          insights.innerHTML = chart();
        }
      };
      const prompt = page.querySelector('form');
      if (prompt)
        prompt.onsubmit = async (e) => {
          e.preventDefault();
          const q = prompt.querySelector('input').value.trim();
          if (!/^https?:/i.test(q)) return searchMenu(q);
          choose('self');
          try {
            await board.fromHome(q);
          } catch (err) {
            toast(err.message, 'error');
          }
        };
    }
    return { account, home, mount, sync };
  }
  return { sidebar, active, search, create, navigationSettings };
})();
