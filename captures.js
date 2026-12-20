'use strict';
window.shopwayCaptures = function ({
  api,
  esc,
  icon,
  state,
  library,
  toast,
  refresh,
  onBoard,
  analyse,
  openIdea,
  showModal,
  closeModal,
  formField,
}) {
  const kinds = {
    unknown: 'À déterminer',
    organic: 'Organique',
    inspiration: 'Inspiration publicitaire',
    ad: 'Publicité confirmée',
  };
  const states = {
    saved: 'Lien enregistré',
    ready: 'Aperçu TikTok',
    missing: 'Aperçu indisponible',
    unavailable: 'Aperçu inaccessible',
    video: 'MP4 disponible',
    error: 'Aperçu à réessayer',
    text: 'Transcription',
    analysed: 'Analysé',
    analysing: 'Analyse locale en cours',
    failed: 'Analyse à relancer dans Tableau IA',
  };
  const profiles = { lio: 'Jahseh', chanel: 'Chanel', both: 'Les deux', self: 'Moi' };
  const data = () => state().captures;
  const preset = (k) => data().presets.find((p) => p.code === k);
  const post = (payload) => api('captures', payload);
  const root = () => document.querySelector('[data-captures]');
  const command = (name, title, image = '', primary = false, key = '', who = '') =>
    `<button type="button" class="ws-button ws-button--${primary ? 'primary' : 'secondary'}" data-cp="${name}" data-id="${esc(key)}" data-who="${who}">${image ? icon(image) : ''}${esc(title)}</button>`;
  const select = (title, name, value, options) => formField(title, name, { type: 'select', value, options });
  const shortLabel = (label) => label.replace(/^(Jahseh|Chanel|Les deux) · /, '');
  function categoryChoices(who, original = false, current = '') {
    return data()
      .presets.filter((p) => p.avatar === who && (!p.legacy || p.code === current))
      .map((p) => [p.code, shortLabel(original ? p.original : p.label)]);
  }
  function classification(code, settings = false) {
    const who = preset(code).avatar;
    return (
      select(
        'Personnage',
        'profile',
        who,
        Object.entries(profiles).filter(([id]) => settings || id !== 'self' || who === 'self'),
      ) + select('Catégorie', settings ? 'code' : 'preset', code, categoryChoices(who, settings, code))
    );
  }
  function bindProfile(form, settings = false) {
    const choice = form.elements[settings ? 'code' : 'preset'];
    const initial = choice.value;
    form.elements.profile.onchange = () => {
      choice.replaceChildren(
        ...categoryChoices(form.elements.profile.value, settings, initial).map(
          ([v, label]) => new Option(label, v),
        ),
      );
      choice.dispatchEvent(new Event('change'));
    };
  }
  const movies = new Map(),
    progress = new Map();
  const analysisKey = 'shopway:iphone:manual';
  async function analyseShared(card) {
    if (localStorage.getItem(analysisKey)) return;
    for (const entry of card.entries) {
      if (!root() || entry.edited || !journalURLs.has(entry.original)) continue;
      const who = preset(entry.preset).avatar;
      const profiles = who === 'both' ? ['lio', 'chanel'] : [who];
      for (const avatar of profiles) {
        if (!root()) return;
        if (entry.links.some((l) => l.avatar === avatar)) continue;
        progress.set(entry.stamp, 'analysing');
        render();
        try {
          const { id } = await post({ action: 'board', stamp: entry.stamp, avatar });
          await refresh();
          if (!state().board.some((b) => b.id === id && b.analysed)) await analyse(avatar, id);
          progress.delete(entry.stamp);
        } catch (e) {
          notice = e.message;
          progress.set(entry.stamp, 'failed');
          break;
        } finally {
          render();
        }
      }
    }
  }
  let journalURLs = new Set(),
    retrieving = false;
  function mediaBar(card) {
    const mode = movies.get(card.url);
    if (mode === 'loading') return '<small role="status">Récupération du MP4…</small>';
    if (mode === 'ready') return command('download', 'Enregistrer le MP4', 'download', false, card.id);
    return (
      (mode === 'missing' ? '<small>Vidéo indisponible sur ce Mac</small>' : '') +
      command(
        'movie',
        mode === 'missing' ? 'Réessayer le MP4' : 'Récupérer le MP4',
        'download',
        false,
        card.id,
      ) +
      command('attach', 'Joindre un MP4', '', false, card.id)
    );
  }
  async function retrieve(card, retry = false, file) {
    if (!card || movies.get(card.url) === 'loading') return;
    movies.set(card.url, 'loading');
    render();
    let payload = { url: card.url, retry };
    try {
      if (file) {
        if (!file.size || file.type !== 'video/mp4' || file.size > 48 * 1024 ** 2)
          throw Error('Choisis un MP4 de 48 Mo maximum.');
        payload = new FormData();
        payload.set('url', card.url);
        payload.set('file', file);
      }
      const result = await library.mac(file ? 'captureUpload' : 'capture', 'self', '', payload);
      if (!['ready', 'missing'].includes(result.state))
        throw Error('Moteur occupé ou à mettre à jour. Relance Captures Shopway.command.');
      movies.set(card.url, result.state);
    } catch (error) {
      movies.set(card.url, 'missing');
      notice = error.message;
      if (retry) toast(notice, 'error');
    } finally {
      render();
    }
  }
  async function prepareJournal() {
    if (retrieving) return;
    retrieving = true;
    try {
      while (root()) {
        const next = data().cards.find(
          (c) =>
            c.state !== 'saved' && !movies.has(c.url) && c.entries.some((e) => journalURLs.has(e.original)),
        );
        if (!next) break;
        await retrieve(next);
        if (movies.get(next.url) === 'ready') {
          const updated = data().cards.find((c) => c.id === next.id);
          if (updated) await analyseShared(updated);
        }
      }
    } finally {
      retrieving = false;
    }
  }
  async function download(card) {
    let file;
    try {
      file = await library.mac('captureVideo', 'self', '', { url: card.url });
    } catch (e) {
      movies.delete(card.url);
      render();
      throw e;
    }
    const link = document.createElement('a');
    link.href = URL.createObjectURL(file);
    link.download = 'TikTok-' + card.url.split('/').filter(Boolean).at(-1) + '.mp4';
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 30000);
  }
  const syncKey = 'shopway:iphone:sync';
  const date = new Intl.DateTimeFormat('fr-FR', {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
  let filtersOpen = false;
  let filters = {},
    working = false,
    syncing = false,
    lastJournal = '',
    timer,
    notice = '';
  function page() {
    return `<section class="cp" data-captures>
      <header><div><h2>Captures iPhone <span data-total></span></h2><p data-notice role="status">${esc(notice)}</p></div>
        <div class="cr-actions">${command('settings', 'Réglages', 'settings')}${command('file', 'Importer', 'upload')}${command('new', 'Ajouter', 'plus', true)}</div></header>
      <input type="file" data-journal accept="text/plain,.txt" hidden>
      <div class="cp-bar" data-filters></div><div class="cp-list" data-list></div>
      <details class="cp-guide"><summary>Partager depuis TikTok</summary><p>Dans TikTok, touche Partager, puis Plus si besoin. Choisis Shopway TikTok, puis Jahseh, Chanel ou Les deux. Sélectionne une catégorie ou À trier. Autorise l’accès à Notes pour enregistrer le lien.</p>
      <p>Active Notes dans iCloud sur les deux appareils. Sur le Mac, ouvre Captures Shopway.command. Si la synchronisation tarde, copie les lignes de la note Shopway · TikTok et colle-les ici. Chaque navigateur garde son propre coffre.</p>${command('paste', 'Coller depuis Notes')}
      <p>Sur le Mac, la synchronisation tente de récupérer les MP4 des liens partagés. Si une vidéo est inaccessible, joins un MP4 autorisé (48 Mo, 3 minutes maximum) ou ajoute la transcription dans Modifier. L’analyse locale démarre automatiquement pour les nouveaux MP4 synchronisés. Pour la relancer, ouvre Tableau IA puis Analyser.</p></details>
    </section>`;
  }
  const status = (card, e) =>
    progress.get(e.stamp) ||
    (state().board.some((b) => b.analysed && e.links.some((l) => l.board === b.id))
      ? 'analysed'
      : e.transcript
        ? 'text'
        : movies.get(card.url) === 'ready'
          ? 'video'
          : card.state);
  function techniques(e) {
    if (e.format)
      return e.format
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
    return [
      ...new Set(
        e.links
          .map(
            (link) =>
              state().board.find((b) => b.id === link.board && b.avatar === link.avatar && b.analysed)
                ?.format,
          )
          .filter((name) => name && name !== 'À vérifier'),
      ),
    ];
  }
  const category = (e) => shortLabel(preset(e.preset).label);
  const has = (card, e) => {
    const who = preset(e.preset).avatar;
    return Object.entries(filters).every(
      ([k, v]) =>
        !v ||
        (k === 'avatar'
          ? who === v || (who === 'both' && ['lio', 'chanel'].includes(v))
          : k === 'category'
            ? category(e) === v
            : k === 'format'
              ? techniques(e).includes(v)
              : k === 'state'
                ? status(card, e) === v
                : e[k] === v),
    );
  };
  function render() {
    const node = root();
    if (!node) return;
    const { cards, goals } = data();
    const distinct = (read) =>
      [...new Set(cards.flatMap((c) => c.entries.flatMap(read)).filter(Boolean))]
        .sort((a, b) => a.localeCompare(b, 'fr'))
        .map((v) => [v, v]);
    const sets = [
      ['avatar', 'Profils', Object.entries(profiles)],
      ['category', 'Catégories', distinct(category)],
      ['account', 'Comptes', distinct((e) => e.account)],
      [
        'goal',
        'Objectifs',
        [...new Set([...goals, ...cards.flatMap((c) => c.entries.map((e) => e.goal))])]
          .filter(Boolean)
          .map((g) => [g, g]),
      ],
      ['format', 'Réalisation', distinct(techniques)],
      ['kind', 'Diffusion', Object.entries(kinds)],
      ['state', 'États', Object.entries(states)],
    ];
    for (const [key, , opts] of sets) if (!opts.some(([v]) => v === filters[key])) delete filters[key];
    const bar = node.querySelector('[data-filters]');
    const count = Object.keys(filters).filter((k) => k !== 'avatar' && filters[k]).length;
    bar.classList.toggle('cp-expanded', filtersOpen);
    bar.innerHTML =
      (cards.length
        ? '<button class="ws-button ws-button--secondary cp-toggle" type="button" aria-expanded="' +
          filtersOpen +
          '" data-cp="filters">Filtres' +
          (count ? ' · ' + count : '') +
          '</button>' +
          sets
            .map(
              ([key, title, opts]) =>
                `<select aria-label="${title}" data-filter="${key}"><option value="">${title}</option>${opts.map(([k, label]) => `<option value="${esc(k)}" ${filters[key] === k ? 'selected' : ''}>${esc(label)}</option>`).join('')}</select>`,
            )
            .join('')
        : '') + `<div class="cp-sync">${command('sync', 'Synchroniser le Mac', 'download')}</div>`;
    const shown = cards
      .map((card) => ({ ...card, entries: card.entries.filter((e) => has(card, e)) }))
      .filter((c) => c.entries.length);
    node.querySelector('[data-total]').textContent = cards.length
      ? shown.length === cards.length
        ? cards.length
        : shown.length + ' / ' + cards.length
      : '';
    node.querySelector('[data-notice]').textContent = notice;
    node.querySelector('[data-list]').innerHTML = shown.length
      ? shown.map(cardHTML).join('')
      : `<div class="cp-empty">${icon(cards.length ? 'search' : 'folder')}<h3>${cards.length ? 'Aucun résultat' : 'Garde tes inspirations TikTok'}</h3>
    ${cards.length ? command('clear', 'Effacer les filtres') : '<p>Depuis le menu Partager de TikTok, choisis Shopway TikTok, puis le personnage et la catégorie.</p>' + command('paste', 'Coller depuis Notes')}</div>`;
    node.querySelectorAll('img').forEach((img) => (img.onerror = () => img.remove()));
  }
  function cardHTML(card) {
    const e = card.entries[0];
    const author = card.author || card.url.match(/^https:\/\/www\.tiktok\.com\/(@[\w.-]+)\/video\//i)?.[1];
    const retry = card.attempts < 3 && ['missing', 'unavailable', 'error'].includes(card.state);
    return `<article class="ws-panel cp-card"><div class="cp-preview">${icon('link')}${card.image ? `<img src="${esc(card.image)}" alt="" referrerpolicy="no-referrer" loading="lazy">` : ''}</div>
    <div><div class="cp-line"><small>TikTok${author ? ' · ' + esc(author) : ''}</small><small>${date.format(new Date(e.captured))}</small></div>
    <h3><a href="${esc(card.url)}" target="_blank" rel="noopener noreferrer">${esc(card.title || card.url.split('/').filter(Boolean).at(-1))} ${icon('arrow-up-right')}</a></h3>
    <div class="cp-line"><small>${states[status(card, e)]}</small>${retry ? command('retry', 'Actualiser l’aperçu', '', false, card.id) : ''}</div>
    <div class="cp-line cp-movie">${mediaBar(card)}</div>
    ${card.entries.map(entryHTML).join('')}</div></article>`;
  }
  function entryHTML(e) {
    const p = preset(e.preset);
    const targets = p.avatar === 'both' ? ['lio', 'chanel'] : [p.avatar];
    const detail = [
      e.account,
      e.goal,
      e.format || (techniques(e).length ? 'IA · ' + techniques(e).join(', ') : ''),
      e.kind !== 'unknown' && kinds[e.kind],
    ]
      .filter(Boolean)
      .join(' · ');
    return `<div class="cp-entry">
      <div class="cp-line"><strong>${esc(p.label)}</strong>${command('edit', 'Modifier', '', false, e.stamp)}</div>
      ${detail ? `<p>${esc(detail)}</p>` : ''}${e.notes ? `<p class="cp-notes">${esc(e.notes)}</p>` : ''}
      <div class="cr-actions">${targets
        .map((who) => {
          const suffix = targets.length === 1 ? '' : ' · ' + profiles[who];
          return (
            command('board', 'Tableau IA' + suffix, '', false, e.stamp, who) +
            command('idea', 'Idée' + suffix, '', false, e.stamp, who)
          );
        })
        .join('')}</div></div>`;
  }
  function fields(p) {
    return `<div class="cr-grid">${formField('Compte', 'account', { value: p.account, placeholder: 'Facultatif' })}${select(
      'Objectif',
      'goal',
      p.goal,
      [...new Set([...data().goals, p.goal])].map((v) => [v, v || 'À préciser']),
    )}</div>${formField('Réalisation', 'format', { value: p.format, placeholder: 'Voix off, capture d’écran…' })}<datalist id="cp-techniques">${(data().techniques || []).map((s) => '<option value="' + esc(s) + '"></option>').join('')}</datalist>`;
  }
  function modal(title, content, submit, handler) {
    showModal(
      title,
      `<form class="cr-form cp-form">${content}<p role="alert" hidden></p><button class="ws-button ws-button--primary" type="submit">${submit}</button></form>`,
      'Captures iPhone',
    );
    const form = document.querySelector('.cp-form');
    form.elements.format?.setAttribute('list', 'cp-techniques');
    form.onsubmit = async (ev) => {
      ev.preventDefault();
      ev.stopPropagation();
      const btn = form.querySelector('[type=submit]');
      btn.disabled = true;
      try {
        const values = Object.fromEntries(new FormData(form));
        delete values.profile;
        await handler(values);
        if (form.isConnected) closeModal();
        await reload();
      } catch (err) {
        const msg = form.querySelector('[role=alert]');
        msg.hidden = false;
        msg.textContent = err.message;
      } finally {
        btn.disabled = false;
      }
    };
    return form;
  }
  function settings() {
    const p = preset('lio_tapine') || preset('lio_journal');
    const frm = modal(
      'Classements et synchronisation',
      `<label><input type="checkbox" name="sync" ${localStorage.getItem(syncKey) ? 'checked' : ''}> Lire le journal du Mac à l’ouverture de Captures</label>
      <label><input type="checkbox" name="autoAnalysis" ${localStorage.getItem(analysisKey) ? '' : 'checked'}> Analyser les nouveaux MP4 sur le Mac après synchronisation</label>
      <p>Ouvre Captures Shopway.command sur le Mac et autorise Shopway Lecture à lire la note Shopway dans Notes.</p>
      ${classification(p.code, true)}
      ${formField('Nom dans Shopway', 'label', { required: true, value: p.label })}${fields(p)}
      <p>Les nouvelles captures utilisent ces réglages. La liste de l’iPhone garde ses libellés d’origine.</p>`,
      'Enregistrer',
      async ({ sync, autoAnalysis, ...values }) => {
        await post({ action: 'preset', ...values });
        if (autoAnalysis) localStorage.removeItem(analysisKey);
        else localStorage.setItem(analysisKey, '1');
        if (sync) localStorage.setItem(syncKey, '1');
        else localStorage.removeItem(syncKey);
        startSync();
      },
    );
    bindProfile(frm, true);
    frm.elements.code.onchange = () => {
      const item = preset(frm.elements.code.value);
      for (const field of ['label', 'account', 'goal', 'format']) frm.elements[field].value = item[field];
    };
  }
  function add() {
    const form = modal(
      'Ajouter un TikTok',
      classification('both_inbox') +
        formField('Lien ou texte du partage', 'url', { type: 'textarea', required: true }),
      'Enregistrer',
      async (v) => {
        const result = await post({ action: 'save', ...v, capture_id: crypto.randomUUID() });
        filters = {};
        notice = result.duplicate ? 'Déjà enregistré · classement ajouté' : 'Lien enregistré';
      },
    );
    bindProfile(form);
  }
  function edit(entry) {
    const form = modal(
      'Modifier la capture',
      `${classification(entry.preset)}${fields(entry)}
      ${select('Diffusion', 'kind', entry.kind, Object.entries(kinds))}
      ${formField('Notes', 'notes', { type: 'textarea', value: entry.notes })}
      ${formField('Transcription', 'transcript', { type: 'textarea', value: entry.transcript, placeholder: 'Paroles de la vidéo, sans description de plans inventée' })}
      <a target="_blank" rel="noreferrer" href="${esc(entry.original)}">Ouvrir le lien d’origine</a>`,
      'Enregistrer',
      (v) => post({ action: 'edit', stamp: entry.stamp, ...v }),
    );
    bindProfile(form);
    let previous = preset(entry.preset);
    const manual = new Set();
    for (const name of ['account', 'goal', 'format']) {
      const field = form.elements[name];
      if (field.value !== previous[name]) manual.add(name);
      field.oninput = () => manual.add(name);
    }
    form.elements.preset.onchange = () => {
      const item = preset(form.elements.preset.value);
      for (const name of ['account', 'goal', 'format'])
        if (!manual.has(name) && form.elements[name].value === previous[name])
          form.elements[name].value = item[name];
      previous = item;
      if ((item.ad || ['both_ad', 'ad_review'].includes(item.code)) && form.elements.kind.value === 'unknown')
        form.elements.kind.value = 'inspiration';
    };
  }
  async function reload() {
    await refresh();
    render();
    pump();
  }
  async function pump() {
    if (working || !root()) return;
    working = true;
    try {
      while (root()) {
        const next = data().cards.find((c) => c.state === 'saved');
        if (!next) break;
        await post({ action: 'preview', id: next.id });
        await refresh();
        render();
        prepareJournal();
      }
    } catch {
      notice = 'Lien conservé. Rouvre Captures pour reprendre les aperçus.';
      render();
    } finally {
      working = false;
    }
  }
  async function ingest(journal, ignored = 0, inbox = false) {
    if (!journal.trim()) throw Error('Aucun lien dans ce journal.');
    const res = await post({ action: 'import', journal, inbox });
    const invalid = res.invalid.length + ignored;
    notice = [
      res.added + ' ajout(s)',
      res.grouped + ' classement(s) ajouté(s)',
      res.skipped + ' déjà importé(s)',
      invalid ? invalid + ' ligne(s) ignorée(s)' : '',
    ]
      .filter(Boolean)
      .join(' · ');
    if (res.added || res.grouped) {
      filters = {};
      await reload();
    } else render();
    if (invalid) toast(notice, 'error');
  }
  async function importShared(journal, ignored = 0) {
    journalURLs = new Set(journal.split(/\r?\n/).map((line) => line.split('|').at(-1).trim()));
    await ingest(journal, ignored);
    prepareJournal();
  }
  function pasteNote() {
    return modal(
      'Coller depuis Notes',
      formField('Partages Shopway TikTok', 'journal', {
        type: 'textarea',
        required: true,
        placeholder: 'Colle une ou plusieurs lignes de la note Shopway · TikTok',
      }) + '<p>Seules les lignes de partage TikTok seront importées. Les doublons sont ignorés.</p>',
      'Importer',
      async ({ journal }) => {
        if (new Blob([journal]).size > 400000) throw Error('Colle des lots de 400 Ko au maximum.');
        const lines = journal
          .split(/\r?\n/)
          .map((line) => line.trim())
          .filter((line) =>
            /^\d{4}-\d\d-\d\dT[\d:.+Z-]{8,32}\s*\|\s*[^|]{1,95}\s*\|\s*https:\/\/(?:www\.|m\.|vm\.|vt\.)?tiktok\.com\/[^\s|]{1,2000}$/i.test(
              line,
            ),
          );
        if (!lines.length)
          throw Error('Copie les lignes de la note Shopway · TikTok. Pour un lien seul, utilise Ajouter.');
        if (lines.length > 2000) throw Error('Colle 2 000 lignes au maximum.');
        if (localStorage.getItem(syncKey)) await importShared(lines.join('\n'));
        else await ingest(lines.join('\n'));
      },
    );
  }
  async function sync(auto) {
    if (syncing || !root() || document.hidden) return;
    syncing = true;
    try {
      const result = await library.mac('iphone', 'self');
      if (!root()) return;
      if (!result.journal)
        notice = result.ignored
          ? 'Aucun partage TikTok reconnu dans le journal.'
          : 'En attente d’un partage via Shopway TikTok. Vérifie la synchronisation de Notes.';
      else if (!auto || result.journal !== lastJournal) {
        await importShared(result.journal, result.ignored);
        lastJournal = result.journal;
      } else return;
      render();
    } catch (e) {
      notice = e.message;
      render();
    } finally {
      syncing = false;
    }
  }
  function startSync() {
    clearInterval(timer);
    const url = new URL(location.href);
    const once = url.searchParams.get('journal') === 'iphone';
    if (once) {
      url.searchParams.delete('journal');
      history.replaceState(history.state, '', url);
    }
    if (localStorage.getItem(syncKey) || once) {
      sync(true);
      timer = setInterval(() => (root() ? sync(true) : clearInterval(timer)), 60000);
    }
  }
  let tabResize;
  function mount() {
    clearInterval(timer);
    tabResize?.disconnect();
    const node = root();
    if (!node) return;
    render();
    const tab = document.querySelector('.lib-nav [data-lib="captures"]');
    if (tab) {
      tabResize = new ResizeObserver(() => {
        if (!tab.isConnected) return;
        const bounds = tab.parentNode.getBoundingClientRect(),
          item = tab.getBoundingClientRect();
        if (item.right > bounds.right || item.left < bounds.left)
          tab.parentNode.scrollLeft += item.left - bounds.left - 12;
      });
      tabResize.observe(tab.parentNode);
    }
    const file = node.querySelector('[data-journal]');
    file.onchange = async () => {
      try {
        const f = file.files[0];
        if (!f) return;
        if (f.size > 400000) throw Error('Journal trop lourd. Importe des lots de 400 Ko au maximum.');
        const journal = await f.text();
        if (!node.isConnected) return;
        if (!journal.trim()) throw Error('Le journal est vide.');
        modal(
          'Importer le journal',
          `<p>${esc(f.name)} · ${journal.split(/\r?\n/).filter((s) => s.trim()).length} ligne(s)</p><p>Les lignes déjà importées sont ignorées et tes corrections sont conservées.</p><label><input type="checkbox" name="inbox"> Placer les libellés inconnus dans « À trier »</label>`,
          'Importer',
          (v) => ingest(journal, 0, !!v.inbox),
        );
      } catch (err) {
        toast(err.message, 'error');
      } finally {
        file.value = '';
      }
    };
    node.onchange = (e) => {
      if (e.target.dataset.filter) {
        filters[e.target.dataset.filter] = e.target.value;
        render();
      }
    };
    node.onclick = async (ev) => {
      const btn = ev.target.closest('[data-cp]');
      if (!btn) return;
      const { cp, id, who } = btn.dataset;
      btn.disabled = true;
      try {
        if (['attach', 'movie', 'download'].includes(cp)) {
          const card = data().cards.find((c) => c.id === id);
          if (!card) return;
          if (cp === 'download') return await download(card);
          if (cp === 'movie') return await retrieve(card, true);
          const picker = document.createElement('input');
          picker.type = 'file';
          picker.accept = 'video/mp4';
          picker.onchange = () => {
            if (picker.files[0]) retrieve(card, true, picker.files[0]);
          };
          return picker.click();
        }
        if (cp === 'filters') {
          filtersOpen = !filtersOpen;
          btn.setAttribute('aria-expanded', String(filtersOpen));
          node.querySelector('[data-filters]').classList.toggle('cp-expanded', filtersOpen);
          return;
        }
        if (cp === 'new') return add();
        if (cp === 'file') return file.click();
        if (cp === 'paste') return pasteNote();
        if (cp === 'clear') {
          filters = {};
          return render();
        }
        if (cp === 'sync') return await sync(false);
        if (cp === 'settings') return settings();
        if (cp === 'edit')
          return edit(
            data()
              .cards.flatMap((c) => c.entries)
              .find((e) => e.stamp === id),
          );
        if (cp === 'retry') {
          await post({ action: 'retry', id });
          return await reload();
        }
        if (cp === 'board' || cp === 'idea') {
          const result = await post({ action: cp, stamp: id, avatar: who });
          await refresh();
          if (!node.isConnected) return;
          if (cp === 'board') return await onBoard(who, result.id);
          return openIdea(who, result.id);
        }
      } catch (err) {
        toast(err.message, 'error');
      } finally {
        btn.disabled = false;
      }
    };
    startSync();
    pump();
  }
  return { page, mount };
};
