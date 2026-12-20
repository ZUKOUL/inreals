'use strict';
window.shopwayEditorial = function ({
  api,
  esc,
  icon,
  state,
  avatar,
  draw,
  refresh,
  closeModal,
  toast,
  tracking,
  library,
  navigate,
  calendar,
  helpers,
}) {
  const { panel, grid, row, small, button, field, textarea, select, number, form, modal, msg, link } =
    helpers;
  const data = () => state().editorial;
  const mine = (rows) => rows.filter((r) => r.avatar === avatar());
  const set = () => mine(data().sets)[0];
  const channels = () => mine(data().channels);
  const channel = (id) => channels().find((x) => x.id === id);
  const ideas = () => mine(data().ideas);
  const idea = (id) => ideas().find((x) => x.id === id);
  const shots = () => mine(data().shots);
  const plan = (id) => data().plans.find((x) => x.idea === id);
  const task = (id) => state().today.schedule.find((t) => t.id === plan(id)?.task);
  const person = () => state().avatars.find((x) => x.id === avatar()).name;
  const filters = new Map();
  let focus = '';
  const ui = () => {
    if (!filters.has(avatar()))
      filters.set(avatar(), { tab: 'ideas', q: '', goal: '', channel: '', scene: 1, draft: '' });
    return filters.get(avatar());
  };
  const phases = {
    idea: 'Idée',
    writing: 'Écriture',
    shoot: 'Tournage',
    edit: 'Montage',
    ready: 'Prêt',
    published: 'Publié',
  };
  const permissions = {
    unknown: 'À vérifier',
    own: 'Création originale',
    licensed: 'Autorisation obtenue',
    blocked: 'Utilisation interdite',
  };
  const tabs = { ideas: 'Mes idées', series: 'Série', channels: 'Comptes', guide: 'Repères' };
  const send = (body) => api('editorial', { ...body, avatar: avatar() });
  const image = (src, label) =>
    src ? `<img loading="lazy" src="${esc(src)}" alt="${esc(label)}" referrerpolicy="no-referrer">` : '';
  const illustration = (src, symbol = 'book') =>
    `<span class="ed-cover">${image(src, 'Miniature') || icon(symbol)}</span>`;
  const progress = (label, n, total) =>
    `<span class="ed-meter"><progress value="${n}" max="${total}" aria-label="${esc(label)}"></progress>${n} / ${total}</span>`;
  const opts = (rows, v) =>
    rows
      .map(
        ([key, title]) => `<option value="${esc(key)}" ${key === v ? 'selected' : ''}>${esc(title)}</option>`
      )
      .join('');
  const accounts = () => channels().map((c) => [c.id, c.name]);
  const goals = () => data().goals.map((name) => [name, name]);
  const importing = () => !set() && data().available && ['lio', 'chanel'].includes(avatar());
  const importButton = () =>
    importing() ? button('Importer les exemples', 'ed-import', '', false, 'download') : '';
  const fold = (s) =>
    String(s || '')
      .normalize('NFD')
      .replace(/\p{M}/gu, '')
      .toLowerCase();
  const status = (t) =>
    t?.status === 'done'
      ? 'Terminée'
      : t?.day
        ? new Date(t.day + 'T12:00Z').toLocaleDateString('fr-FR', {
            day: 'numeric',
            month: 'short',
            year: 'numeric',
          })
        : '';
  function list() {
    const u = ui();
    const rows = ideas().filter(
      (x) =>
        (!u.goal || x.goal === u.goal) &&
        (!u.channel || x.channel === u.channel) &&
        fold(
          [
            x.title,
            channel(x.channel)?.name,
            x.goal,
            x.format,
            x.source,
            x.hook,
            x.timeline,
            x.sound,
            x.cta,
            x.adaptation,
            phases[x.status],
          ].join(' ')
        ).includes(fold(u.q.trim()))
    );
    return (
      rows
        .map((x) => {
          const t = task(x.id);
          const meta = [channel(x.channel)?.name, x.goal, x.format].filter(Boolean).join(' · ');
          return `<article class="ed-row" data-idea="${x.id}">
        <button type="button" class="ed-open" data-cr="ed-edit" data-key="${x.id}">${illustration(x.thumb)}
        <span><b>${esc(x.title)}</b><small>${esc(meta || 'Compléter la fiche')}</small></span></button>
        <span class="ed-phase" data-phase="${x.status}">${phases[x.status]}</span>
        <div class="cr-actions">${small('Décliner', 'ed-duplicate', x.id)}${button(status(t) || 'Planifier', 'ed-plan', x.id, false, 'calendar')}</div>
      </article>`;
        })
        .join('') ||
      (ideas().length
        ? row('Aucune idée pour cette sélection.', small('Réinitialiser', 'ed-clear'))
        : msg(
            'Note une idée ci-dessus.' +
              (importing() ? ' Tu peux aussi importer les fiches du fichier Shopway.' : '')
          ))
    );
  }
  function ideaList() {
    const u = ui();
    return `<div class="ed-list">
      ${form('ed-quick', `<label class="ed-input">${icon('plus')}<input name="title" maxlength="160" required aria-label="Nouvelle idée" placeholder="Une idée pour ${esc(person())}…" value="${esc(u.draft)}"></label>`, 'Ajouter')}
      <div class="ed-filters">
        <label class="ed-input">${icon('search')}<input type="search" data-ed-filter="q" aria-label="Rechercher une idée" placeholder="Rechercher une idée" value="${esc(u.q)}"></label>
        <select data-ed-filter="channel" aria-label="Filtrer par compte">${opts([['', 'Tous les comptes'], ...accounts()], u.channel)}</select>
        <select data-ed-filter="goal" aria-label="Filtrer par objectif">${opts([['', 'Tous les objectifs'], ...goals()], u.goal)}</select>
      </div>
      <section class="ws-panel" data-ed-list>${list()}</section>
    </div>`;
  }
  function series() {
    const s = set();
    if (!s) return msg('Importe les exemples pour retrouver la série de ' + person() + '.');
    const slots = (type, arr) =>
      arr
        .map((label, i) => {
          const x = ideas().find((r) => r.slot === type + '-' + (i + 1));
          return row(
            `<div class="ed-slot"><span>${String(i + 1).padStart(2, '0')}</span><div>${esc(label)}${x ? '<small>' + esc(phases[x.status]) + '</small>' : ''}</div></div>`,
            small(x ? 'Ouvrir' : 'Créer la fiche', 'ed-series', type + '-' + (i + 1))
          );
        })
        .join('');
    return `<h2>${esc(s.series)}</h2>${grid(panel('Les 5 épisodes', slots('episode', s.episodes)) + panel('Épisode 1 · 5 variantes d’accroche', slots('variant', s.hooks)))}`;
  }
  function accountList() {
    const names = mine(state().competitors);
    return (
      panel(
        'Comptes de ' + person(),
        channels()
          .map((c) => {
            const refs = [c.primary_ref, c.secondary_ref].map((r, i) => {
              const ref = names.find((x) => x.id === r);
              return ref
                ? small(ref.name, 'ed-track', ref.id)
                : small('Référence ' + (i + 1) + ' · choisir', 'ed-channel', c.id);
            });
            return row(
              `<b>${esc(c.name)}</b><p>${esc([c.role, c.cadence].filter(Boolean).join(' · '))}</p><div class="cr-actions">${refs.join('')}</div>`,
              button('Modifier', 'ed-channel', c.id)
            );
          })
          .join('') || msg('Crée un compte et choisis ses deux références dans Tracking.'),
        button('Ajouter un compte', 'ed-channel', '', false, 'plus')
      ) + row('Les références et leurs contenus sont dans Tracking.', small('Ouvrir Tracking', 'ed-track'))
    );
  }
  function guide() {
    const s = set();
    if (!s) return msg('Les repères du fichier sont disponibles après import.');
    return (
      grid(
        panel(
          'Objectifs éditoriaux',
          s.goals
            .map((g) =>
              row(
                `<b>${esc(g.nom)} · ${esc(g.part)}</b><p>${esc(g.effet)}. ${esc(g.methode)}</p><small>${esc(g.mesure)}</small>`
              )
            )
            .join('')
        ) +
          panel(
            'Références à vérifier',
            s.references.map((r) => row(`<b>${link(r.url, r.a)}</b><p>${esc(r.note)}</p>`)).join('')
          )
      ) +
      panel(
        'Pistes de veille',
        s.leads
          .map((r) =>
            row(
              `<b>${esc(r.name)} · @${esc(r.handle)}</b><p>${esc(r.branding)} ${esc(r.notes)}</p>${r.website ? link(r.website, 'Site') : ''}${r.items.map((x) => '<p>' + esc(x.kind === 'ads' ? 'Publicité · ' : 'Organique · ') + link(x.url, x.title) + '</p>').join('')}`,
              state().competitors.some((x) => x.id === r.competitor)
                ? small('Tracking', 'ed-track', r.competitor)
                : ''
            )
          )
          .join('')
      )
    );
  }
  function shoot() {
    const s = set();
    if (!s)
      return panel(
        'Tournage',
        msg('Chaque scène regroupe cinq photos et deux vidéos à produire.'),
        importButton()
      );
    const all = shots();
    const current = s.scenes.find((x) => x.number === ui().scene) || s.scenes[0];
    const byScene = (n) => all.filter((x) => x.scene === n);
    const count = (rows) => rows.filter((x) => x.captured).length;
    const entries = byScene(current.number);
    return `<div class="ed-shoot"><section class="ws-panel"><header><h2>Scènes</h2>${progress('Prises terminées', count(all), all.length)}</header>
      <div class="ed-scenes">${s.scenes.map((x) => `<button type="button" data-cr="ed-scene" data-key="${x.number}" aria-pressed="${x.number === current.number}"><span>${String(x.number).padStart(2, '0')}</span>${esc(x.title)}<small>${count(byScene(x.number))}/7</small></button>`).join('')}</div>
    </section>
    <section class="ws-panel"><header><h2>${current.number} · ${esc(current.title)}</h2>${progress('Prises de cette scène', count(entries), 7)}</header>
    ${current.number <= 2 ? '<p class="ed-priority">Priorité · scènes 1 et 2. La progression se retrouve dans Mes tâches.</p>' : ''}
    ${['photo', 'video']
      .map(
        (k) =>
          `<h3>${k === 'photo' ? '5 photos' : '2 vidéos'}</h3>${entries
            .filter((x) => x.kind === k)
            .map(
              (x) => `<div class="ed-shot">
    <input type="checkbox" data-ed-shot="${x.id}" aria-label="Prise réalisée · ${esc(x.label)}" ${x.captured ? 'checked' : ''}>
    ${illustration(x.thumb, k === 'video' ? 'layout' : 'folder')}
    <div><button type="button" data-cr="ed-shot" data-key="${x.id}">${esc(x.label)}</button><small data-rights="${x.rights}">${esc(permissions[x.rights])}${x.url ? ' · ' + link(x.url, 'Média') : ''}</small>${x.notes ? '<p>' + esc(x.notes) + '</p>' : ''}</div>
    ${small('Détails', 'ed-shot', x.id)}</div>`
            )
            .join('')}`
      )
      .join('')}
    </section></div>`;
  }
  function page() {
    const u = ui();
    if (library.mode === 'shoot') return `<section class="ed-root">${shoot()}</section>`;
    return `<section class="ed-root"><div class="ed-toolbar">
      <div class="dk-pills">${Object.entries(tabs)
        .map(
          ([k, l]) =>
            `<button type="button" aria-pressed="${u.tab === k}" data-cr="ed-tab" data-key="${k}">${l}</button>`
        )
        .join('')}</div>
      ${importButton()}</div>
      ${{ ideas: ideaList, series, channels: accountList, guide }[u.tab]()}</section>`;
  }
  const thumbField = (x) => `<div class="ed-thumb">${illustration(x.thumb)}<div>
    ${field('Miniature', 'photo', '', { type: 'file', required: false })}
    <small>JPG, PNG ou WebP · 10 Mo max. La miniature est réduite dans le navigateur.</small>
    ${x.thumb ? '<label><input type="checkbox" name="remove"> Retirer la miniature</label>' : ''}</div></div>`;
  const section = (title, body, open = false) =>
    `<details class="ed-fields" ${open ? 'open' : ''}><summary>${esc(title)}</summary><div>${body}</div></details>`;
  const sources = () =>
    new Map([
      ...mine(state().sources)
        .filter((x) => x.url)
        .map((x) => [x.url, x.title]),
      ...mine(state().tracking.items).map((x) => [
        x.url,
        (x.kind === 'ad' ? 'Publicité · ' : 'Organique · ') + x.title,
      ]),
      ...(set()?.references || []).map((r) => [r.url, r.a]),
    ]);
  const guideText = (name) =>
    set()?.goals.find((g) => g.nom === name)?.mesure || 'Actions liées à l’objectif';
  const results = (period, values = {}) =>
    grid(
      number('Vues', period + 'Views', values.views, 0, 1e12, false) +
        number('Actions', period + 'Actions', values.actions, 0, 1e12, false)
    ) + textarea('Résultats et observations', period + 'Notes', values.notes, false);
  function openIdea(x) {
    const collection = [...sources()];
    const choices = (set()?.scenes || [])
      .map(
        (s) =>
          `<label><input type="checkbox" name="scenes" value="${s.number}" ${x.scenes?.includes(s.number) ? 'checked' : ''}>${s.number} · ${esc(s.title)}</label>`
      )
      .join('');
    modal(
      'Fiche idée · ' + person(),
      'ed-save',
      field('Titre', 'title', x.title) +
        grid(
          select('Compte', 'channel', x.channel, [['', 'À préciser'], ...accounts()], false) +
            select('Objectif', 'goal', x.goal, [['', 'À préciser'], ...goals()], false)
        ) +
        grid(
          field('Format de tournage', 'format', x.format, { required: false }) +
            select('Statut', 'status', x.status, Object.entries(phases))
        ) +
        textarea('Accroche', 'hook', x.hook, false) +
        section(
          'Source et miniature',
          (collection.length
            ? select(
                'Choisir dans mes références',
                'reference',
                x.source,
                [['', 'Lien libre'], ...collection],
                false
              )
            : '') +
            field('Lien source', 'source', x.source, { type: 'url', required: false }) +
            thumbField(x)
        ) +
        section(
          'Déroulé et scènes',
          textarea('Chronologie des plans', 'timeline', x.timeline, false) +
            grid(
              number('Nombre de plans', 'count', x.count, 1, 999, false) +
                field('Son', 'sound', x.sound, { required: false })
            ) +
            textarea('Appel à l’action', 'cta', x.cta, false) +
            textarea('Adaptation', 'adaptation', x.adaptation, false) +
            (choices ? '<div class="ed-picks">' + choices + '</div>' : '')
        ) +
        section(
          'Résultats à 24 h et 7 j',
          '<small data-ed-measure>' +
            esc(guideText(x.goal)) +
            '</small><b>Après 24 h</b>' +
            results('h24', x.h24) +
            '<b>Après 7 jours</b>' +
            results('d7', x.d7)
        ),
      'Enregistrer',
      x.id
    );
    const f = document.querySelector('[data-cr-form="ed-save"]');
    f.elements.reference?.addEventListener('change', (e) => {
      f.elements.source.value = e.target.value;
    });
    f.elements.source.oninput = (e) => {
      if (f.elements.reference) f.elements.reference.value = e.target.value;
    };
    f.elements.goal.onchange = (e) => {
      f.querySelector('[data-ed-measure]').textContent = guideText(e.target.value);
    };
    wireImage(f);
  }
  function wireImage(f) {
    const pic = f.elements.photo;
    pic.accept = 'image/jpeg,image/png,image/webp';
    pic.onchange = async () => {
      const span = f.querySelector('.ed-cover');
      const file = pic.files[0];
      if (!file) return;
      try {
        const url = await tracking.compress(file);
        if (pic.files[0] === file) {
          span.innerHTML = image(url, 'Aperçu');
          if (f.elements.remove) f.elements.remove.checked = false;
        }
      } catch (e) {
        toast(e.message, 'error');
      }
    };
  }
  function openShot(x) {
    modal(
      x.label,
      'ed-shot',
      `<label class="ed-check"><input type="checkbox" name="captured" ${x.captured ? 'checked' : ''}>Prise réalisée</label>` +
        thumbField(x) +
        field('Lien du média', 'url', x.url, { type: 'url', required: false }) +
        select('Droits d’utilisation', 'rights', x.rights, Object.entries(permissions)) +
        textarea('Notes et justificatif des droits', 'notes', x.notes, false),
      'Enregistrer',
      x.id
    );
    wireImage(document.querySelector('[data-cr-form="ed-shot"]'));
  }
  function openChannel(x = {}) {
    const options = [
      ['', 'À choisir'],
      ...mine(state().competitors).map((c) => [c.id, c.name + ' · ' + c.platform]),
    ];
    modal(
      x.id ? 'Modifier le compte' : 'Nouveau compte',
      'ed-channel',
      field('Nom du compte', 'name', x.name) +
        field('Rôle éditorial', 'role', x.role, { required: false }) +
        field('Rythme', 'cadence', x.cadence, { required: false }) +
        select('Référence prioritaire 1', 'primary_ref', x.primary_ref, options, false) +
        select('Référence prioritaire 2', 'secondary_ref', x.secondary_ref, options, false) +
        '<small>Les références sont les comptes suivis dans Tracking pour ' +
        esc(person()) +
        '.</small>',
      'Enregistrer',
      x.id
    );
  }
  const clear = () => Object.assign(ui(), { q: '', goal: '', channel: '' });
  async function act(cmd, k) {
    const u = ui();
    switch (cmd) {
      case 'import':
        return modal(
          'Importer les exemples',
          'ed-import',
          msg(
            'Par avatar, le fichier ajoute 8 idées, 10 scènes et une tâche prioritaire pour les scènes 1 et 2. Les comptes existants sont conservés. Les pistes de veille sont à vérifier.'
          ) +
            select('Importer pour', 'scope', 'one', [
              ['one', person()],
              ['both', 'Jahseh et Chanel'],
            ]),
          'Importer'
        );
      case 'tab':
        u.tab = k;
        return draw();
      case 'scene':
        u.scene = Number(k);
        return draw();
      case 'clear':
        clear();
        return draw();
      case 'edit':
        return openIdea(idea(k));
      case 'channel':
        return openChannel(channel(k));
      case 'track':
        tracking.selectBrand(k);
        return navigate('tracking');
      case 'shot':
        return openShot(shots().find((x) => x.id === k));
      case 'series':
      case 'duplicate': {
        const [type, n] = k.split('-');
        const prior = cmd === 'series' ? ideas().find((x) => x.slot === k) : null;
        if (prior) return openIdea(prior);
        const who = avatar();
        const { id } = await send(
          cmd === 'series' ? { action: 'series', type, number: Number(n) } : { action: 'duplicate', id: k }
        );
        if (who !== avatar()) return;
        if (cmd === 'duplicate') clear();
        await refresh();
        if (idea(id)) openIdea(idea(id));
        return;
      }
      case 'plan': {
        const t = task(k);
        if (t?.status === 'done' || t?.locked) return calendar(t.day);
        const item = idea(k);
        return modal(
          t ? 'Déplacer dans le calendrier' : 'Planifier le contenu',
          'ed-plan',
          `<b>${esc(item.title)}</b>` +
            msg([channel(item.channel)?.name, item.goal].filter(Boolean).join(' · ')) +
            field('À réaliser le', 'day', t?.day >= state().today.day ? t.day : state().today.day, {
              type: 'date',
              min: state().today.day,
            }) +
            '<small>La fiche est conservée dans Mes tâches → Création de contenu. Aucune publication automatique.</small>',
          'Planifier',
          k
        );
      }
    }
  }
  async function submit(cmd, k, f, fd, d) {
    const who = avatar(),
      u = ui();
    const num = (v) => (v === '' ? null : Number(v));
    const result = (p) => ({
      views: num(d[p + 'Views']),
      actions: num(d[p + 'Actions']),
      notes: d[p + 'Notes'],
    });
    const thumb = async () => (d.photo?.size ? await tracking.compress(d.photo) : d.remove ? '' : undefined);
    let body;
    if (cmd === 'quick')
      body = { action: 'save', title: d.title, channel: u.channel, fields: { goal: u.goal } };
    if (cmd === 'import') body = { action: 'import', both: d.scope === 'both' };
    if (cmd === 'channel') body = { action: 'channel', ...d, id: k || undefined };
    if (cmd === 'plan') body = { action: 'plan', id: k, day: d.day };
    if (cmd === 'shot')
      body = {
        action: 'shot',
        id: k,
        captured: !!d.captured,
        thumb: await thumb(),
        url: d.url,
        notes: d.notes,
        rights: d.rights,
      };
    if (cmd === 'save') {
      const { title, channel, goal, format, source, hook, timeline, count, sound, cta, adaptation, status } =
        d;
      body = {
        action: 'save',
        id: k,
        title,
        channel,
        fields: {
          goal,
          format,
          source,
          hook,
          timeline,
          count: num(count),
          sound,
          cta,
          adaptation,
          status,
          scenes: fd.getAll('scenes').map(Number),
          thumb: await thumb(),
          h24: result('h24'),
          d7: result('d7'),
        },
      };
    }
    if (!body || who !== avatar() || !f.isConnected) return;
    const r = await send(body);
    if (who !== avatar()) return;
    if (cmd === 'quick') {
      u.q = '';
      u.draft = '';
    }
    if (cmd === 'save' && ((u.channel && u.channel !== d.channel) || (u.goal && u.goal !== d.goal))) clear();
    if (cmd !== 'quick') closeModal();
    await refresh();
    if (cmd === 'plan') {
      calendar(d.day);
      return;
    }
    toast(
      cmd === 'import'
        ? r.added.length
          ? 'Exemples importés · ' +
            r.added.map((id) => state().avatars.find((a) => a.id === id)?.name).join(' et ')
          : 'Exemples déjà présents'
        : 'Enregistré'
    );
  }
  function mount() {
    const root = document.querySelector('.ed-root');
    if (!root) return;
    const u = ui();
    const rail = root.querySelector('.ed-scenes');
    const active = rail?.querySelector('[aria-pressed=true]');
    if (active && rail.scrollWidth > rail.clientWidth)
      rail.scrollLeft = active.offsetLeft - rail.firstElementChild.offsetLeft;
    const entry = root.querySelector('[name=title]');
    if (entry)
      entry.oninput = () => {
        u.draft = entry.value;
      };
    for (const input of root.querySelectorAll('[data-ed-filter]')) {
      input.addEventListener(input.tagName === 'SELECT' ? 'change' : 'input', () => {
        u[input.dataset.edFilter] = input.value;
        root.querySelector('[data-ed-list]').innerHTML = list();
      });
    }
    for (const box of root.querySelectorAll('[data-ed-shot]'))
      box.onchange = async () => {
        box.disabled = true;
        try {
          await send({ action: 'shot', id: box.dataset.edShot, captured: box.checked });
          await refresh();
        } catch (e) {
          box.checked = !box.checked;
          toast(e.message, 'error');
        } finally {
          box.disabled = false;
        }
      };
    if (focus) {
      const x = idea(focus);
      focus = '';
      if (x) openIdea(x);
    }
  }
  return {
    page,
    act,
    submit,
    mount,
    openTask(t) {
      if (t.planKey?.startsWith('idea/')) {
        library.reset('ideas');
        ui().tab = 'ideas';
        clear();
        focus = t.evidence;
      }
      if (t.planKey?.startsWith('shoot/')) {
        library.reset('shoot');
        ui().scene = 1;
      }
    },
  };
};
