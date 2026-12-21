'use strict';
window.shopwayCreator = function ({
  request,
  icon,
  esc,
  formField,
  pageTitle,
  toast,
  showModal,
  closeModal,
  navigate,
  setContent,
  skeleton,
  errorState,
  app, searchMenu,
}) {
  let data,
    selected = sessionStorage.getItem('shopway-active-profile')||'self',
    sourceId = '',
    runId = '',
    result,
    timer;
  const api = (path, body, method = body ? 'POST' : 'GET') =>
    request('/api/creator/' + path, {
      method,
      body,
      headers: { 'X-Shopway': 'creator' },
    });
  const date = (str) =>
    new Date(str).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', timeZone: 'Europe/Paris' });
  const euros = (amount) =>
    amount == null ? '—' : (amount / 1e6).toLocaleString('fr-FR', { maximumFractionDigits: 6 }) + ' €';
  const actions = (html) => '<div class="cr-actions">' + html + '</div>';
  const stack = (html) => '<div class="cr-stack">' + html + '</div>';
  const grid = (html) => '<div class="cr-grid">' + html + '</div>';
  const row = (html, right = '') => '<div class="cr-row"><div>' + html + '</div>' + actions(right) + '</div>';
  const panel = (title, html, right = '') =>
    `<section class="ws-panel"><header><h2>${esc(title)}</h2>${actions(right)}</header>${html}</section>`;
  const msg = (text) => '<p class="cr-message">' + esc(text) + '</p>';
  const button = (label, cmd, key = '', primary = false, symbol = '') =>
    `<button type="button" class="ws-button ws-button--${primary ? 'primary' : 'secondary'}" data-cr="${cmd}" data-key="${esc(key)}">${symbol ? icon(symbol) : ''}${esc(label)}</button>`;
  const small = (label, cmd, key = '') =>
    `<button type="button" class="cr-text" data-cr="${cmd}" data-key="${esc(key)}">${esc(label)}</button>`;
  const field = (label, name, value = '', options = {}) =>
    formField(label, name, { value, required: true, ...options });
  const select = (label, name, value, options, required = true) =>
    field(label, name, value, { type: 'select', options, required });
  const number = (label, name, value, min, max, required = true) =>
    field(label, name, value, { type: 'number', min, max, required });
  const textarea = (label, name, value = '', required = true) =>
    field(label, name, value, { type: 'textarea', required });
  const form = (
    cmd,
    html,
    label,
    key = ''
  ) => `<form class="cr-form" data-cr-form="${cmd}" data-key="${esc(key)}">${html}
    <p role="alert" hidden></p><div class="cr-actions"><button class="ws-button ws-button--primary" type="submit">${esc(label)}</button></div></form>`;
  const modal = (title, cmd, html, label = 'Enregistrer', key = '') =>
    showModal(title, form(cmd, html, label, key), 'Shopway');
  const profile = () => data.avatars.find((a) => a.id === selected);
  const owner = (key) => data.avatars.find((a) => a.id === key)?.name || '—';
  const mine = (list) => list.filter((item) => item.avatar === selected);
  const avatarSelect = () =>
    select(
      'Profil',
      'avatar',
      selected,
      data.avatars.map((a) => [a.id, a.name])
    );
  const tabs = () =>
    `<div class="cr-tabs" aria-label="Profil de création">${data.avatars
      .map(
        (a) =>
          `<button type="button" aria-pressed="${selected === a.id}" data-cr="switch" data-key="${esc(a.id)}">${esc(a.id==='self'?'Moi':a.name)}</button>`
      )
      .join('')}</div>`;
  const competitorSelect = (label, placeholder, value = '') =>
    select(
      label,
      'competitor',
      value,
      [['', placeholder], ...mine(data.competitors).map((c) => [c.id, c.name + ' · ' + c.platform])],
      false
    );
  const tag = (key) => `<span class="cr-tag" data-avatar="${esc(key)}">${esc(owner(key))}</span>`;
  const link = (url, label) =>
    url ? `<a href="${esc(url)}" target="_blank" rel="noopener noreferrer">${esc(label)} ↗</a>` : esc(label);
  const labels = {
    carry: 'Reprise du',
    create: 'Ajout',
    done: 'Terminée',
    open: 'Rouverte',
    reject: 'Refusée',
    defer: 'Reportée',
    lock: 'Verrouillée',
    unlock: 'Déverrouillée',
    up: 'Remontée',
    down: 'Descendue',
  };
  function activity() {
    const {day,history,events}=data.today;
    const calendar=Array.from({ length:98 }, (_,i)=>{
      const d=new Date(Date.parse(day)-(97-i)*86400000).toISOString().slice(0,10);
      const n=history.find(h=>h.day===d)?.done||0;
      const label=date(d)+' · '+n+' terminée(s)';
      return '<button data-cr="cell" data-key="'+d+'" title="'+label+'" aria-label="'+label+'" data-level="'+Math.min(n,4)+'"></button>';
    }).join('');
    return '<div class="cr-activity"><span data-cell-label>14 dernières semaines</span><div class="cr-heat">'+calendar+'</div></div>'+
      '<details class="cr-log"><summary>Historique des tâches</summary>'+events.map(e=>row(esc(e.title)+' · '+esc(labels[e.action]||e.action)+' '+esc(e.detail),date(e.created))).join('')+'</details>';
  }
  function avatars() {
    const a = profile();
    return (
      pageTitle(
        document.querySelector('.ws-app').dataset.mini==='avatars'?'Identité de marque':'Profils de création',
        'Identité, audience et mémoire éditoriale.',
        button('Ajouter un avatar', 'new-avatar', '', false, 'plus')
      ) +
      tabs() +
      grid(
        panel(
          a.name,
          stack(
            [
              ['Audience', a.audience],
              ['Ton', a.tone],
              ['Niche', a.niche],
              ['Règles', a.rules],
              ['Produit', a.product],
            ]
              .map(([k, v]) => `<div><small>${k}</small><p>${esc(v)}</p></div>`)
              .join('')
          ),
          button('Modifier', 'edit-avatar')
        ) +
          panel(
            'Mémoire',
            mine(data.memories)
              .map((n) =>
                row(
                  `<small>${esc(n.kind)} · ${n.confidence} %</small><p>${esc(n.body)}</p><small>${esc(n.origin)} · ${date(n.created)}</small>`,
                  small('Supprimer', 'delete', 'memories/' + n.id)
                )
              )
              .join('') || msg('Ajoute un fait, une règle ou une hypothèse avec sa source.'),
            button('Ajouter une note', 'new-note')
          )
      ) +
      actions(small('Exporter les données Creator', 'export-all'))
    );
  }
  function sourceFields(initial = {}) {
    return (
      grid(
        field('Titre (facultatif)', 'title', initial.title, { required: false }) +
          competitorSelect('Compte suivi', 'Sans compte associé', initial.competitor)
      ) +
      field('Lien YouTube, TikTok ou Reels', 'url', initial.url || '', {
        type: 'url',
        placeholder: 'https://…',
        required: false,
      }) +
      field('Vidéo autorisée · MP4 ou MOV, 12 Mo et 3 min maximum', 'file', '', {
        type: 'file',
        required: false,
      }) +
      textarea('Transcription seule ou en complément', 'transcript', '', false) +
      '<small>Un lien suffit pour enregistrer la source.</small>'
    );
  }
  function references() {
    const refs = mine(data.sources);
    return (
      pageTitle(
        'Références',
        'Comptes et vidéos enregistrés manuellement.',
        button('Ajouter une référence', 'new-source', '', true, 'plus')
      ) +
      tabs() +
      panel(
        'Comptes suivis',
        mine(data.competitors)
          .map((c) =>
            row(
              link(c.url, c.name) + ' · ' + esc(c.platform),
              small('Supprimer', 'delete', 'competitors/' + c.id)
            )
          )
          .join('') || msg('Aucun compte pour ce profil.'),
        button('Ajouter un concurrent', 'new-account')
      ) +
      panel(
        'Bibliothèque vidéo',
        refs
          .map((s) =>
            row(
              `<b>${link(s.url, s.title)}</b>
        <p>${esc(s.platform)} · ${esc(data.competitors.find((c) => c.id === s.competitor)?.name || 'Sans compte')} · ${date(s.consentAt)}</p>`,
              small('Supprimer', 'delete', 'sources/' + s.id) +
                (s.modality === 'link'
                  ? button('Joindre un média', 'attach', s.id)
                  : button('Ouvrir dans le Studio', 'choose', s.id))
            )
          )
          .join('') || msg('Les vidéos, liens et transcriptions seront conservés ici.')
      )
    );
  }
  function growth() {
    const rows = mine(data.snapshots);
    return (
      pageTitle(
        'Growth Engine',
        'Relevés manuels à âge égal, par compte et plateforme.',
        button('Ajouter un relevé', 'new-snapshot', '', true, 'plus')
      ) +
      tabs() +
      panel(
        'Performance des vidéos',
        rows
          .map((r) => {
            const author = data.competitors.find((c) => c.id === r.competitor)?.name || profile().name;
            const signal =
              r.ratio == null
                ? r.n < 3
                  ? 'Il faut au moins trois autres vidéos comparables.'
                  : 'Médiane nulle, ratio indisponible.'
                : r.ratio.toLocaleString('fr-FR', { maximumFractionDigits: 2 }) +
                  '× la médiane de ' +
                  r.median +
                  ' vues · ' +
                  r.n +
                  ' autres vidéos' +
                  (r.n < 10 ? ' · signal faible' : '');
            return row(
              `<b>${esc(author)} · ${link(r.url, r.platform)} · ${date(r.published)} · ${r.hours} h</b>
          <p>${r.views.toLocaleString('fr-FR')} vues · ${r.likes ?? '—'} mentions J’aime · ${r.sales ?? '—'} ventes
          ${r.perHour == null ? '' : ' · ' + r.perHour.toFixed(1) + ' vues/h depuis le relevé précédent'}</p>
          <small>${esc(signal)}</small>${r.suggestion ? '<p class="cr-signal">' + esc(r.suggestion) + '</p>' : ''}`,
              small('Supprimer', 'delete', 'snapshots/' + r.id)
            );
          })
          .join('') || msg('Aucun relevé. Compare tes vidéos à 24 h, 7 jours, 10 jours ou 30 jours.')
      )
    );
  }
  const stateLabel = (r) =>
    ({
      queued: 'En attente',
      running: r.stage === 'analysis' ? 'Analyse en cours' : 'Rédaction en cours',
      done: 'À relire',
      failed: 'Interrompue',
    })[r.status];
  const variantName = { principal: 'Principal', hook: 'Autre accroche', court: 'Version courte' };
  const copyText = (v) => [v.hook, v.script, v.cta].join('\n\n');
  const sourceFor = (key) => data.sources.find((s) => s.id === key);
  function output() {
    const { analysis: a, pack, context: c, mode, status, stage, source, error, attempts, calls } = result;
    const s = sourceFor(source);
    const total = calls.reduce((sum, r) => sum + r.micros, 0);
    const log = `<details class="cr-log"><summary>Journal · ${calls.length} appel(s) · ${euros(total)} estimés</summary>
      <p>${esc(result.id)} · ${esc(result.version)} · essai ${attempts}/3</p>
      ${calls
        .map((r) =>
          row(
            `<b>${esc(r.stage)} · ${esc(r.provider)} / ${esc(r.model)}</b>
        <p>${esc(r.error || r.status)} · ${r.ms ?? '—'} ms · ${r.input ?? '—'} / ${r.output ?? '—'} tokens</p>`,
            euros(r.micros)
          )
        )
        .join('')}</details>`;
    const banner = stack(
      `<b>${mode === 'demo' ? 'Démo locale · Scripts d’exemple, sans analyse IA' : 'API réelle · ' + esc(s.modality === 'text' ? 'Texte uniquement' : 'Multimodal')} · ${stateLabel(result)}</b>
      <p>${link(s.url, s.title)} · ${esc(c.avatar.name)} · ${esc(c.product)} · ${esc(c.objective)}</p>
      ${error ? '<p role="alert">' + esc(error) + '</p>' : ''}` +
        actions(
          (status === 'failed' && attempts < 3
            ? button(stage === 'writing' ? 'Relancer la rédaction' : 'Réessayer', 'retry', result.id)
            : '') +
            (['queued', 'running'].includes(status) ? button('Annuler', 'cancel', result.id) : '') +
            (a ? button('Exporter en JSON', 'export-run', '', false, 'download') : '')
        )
    );
    const analysis = a
      ? panel(
          'Format et narration',
          stack(`
      <b>${esc(a.format.name)} · ${esc(a.language)}${a.durationSec ? ' · ' + a.durationSec + ' s' : ''}</b>
      <p>${esc(a.format.mechanism)}</p><p>${esc(a.format.structure.join(' → '))}</p>
      <p>Accroche · ${esc(a.hooks.join(' / ') || 'Indisponible')}</p><p>Rythme · ${esc(a.format.pace)}</p>
      <p>Appel à l’action · ${esc(a.cta || 'Non identifié')}</p>
      ${[...a.observations, ...a.format.shots, ...a.format.proof, ...a.evidence].map((t) => '<p>' + esc(t) + '</p>').join('')}
      ${a.segments
        .map(
          (seg) => `<div><b>${seg.startSec} – ${seg.endSec} s · ${Math.round(seg.confidence * 100)} %</b>
        <p>${esc(seg.visual)} · ${esc(seg.audio)} · ${esc(seg.text)}</p></div>`
        )
        .join('')}
      <small>${esc(a.limitations.join(' '))}</small>`)
        )
      : '';
    const scripts = pack
      ? panel(
          'Trois scripts',
          stack(
            `<p>${esc(pack.rationale)}</p><small>${esc([...pack.evidence, ...pack.warnings].join(' '))}</small>`
          ) +
            pack.variants
              .map(
                (v) => `<details class="cr-variant" ${v.type === 'principal' ? 'open' : ''}>
        <summary>${variantName[v.type]} · ${v.durationSec} s</summary>
        ${stack(
          `<b>${esc(v.hook)}</b><p>${esc(v.script)}</p><p>${esc(v.cta)}</p>
          <small>Plans · ${esc(v.storyboard.join(' → '))}</small><small>Visuel · ${esc(v.visualPrompt)}</small><small>Montage · ${esc(v.editing)}</small>` +
            actions(
              button('Modifier', 'edit-script', v.type) +
                button('Copier', 'copy', v.type) +
                button('Créer une tâche', 'produce', v.type)
            )
        )}</details>`
              )
              .join('')
        )
      : '';
    return panel('Résultat', banner, button('Nouvelle analyse', 'reset')) + log + analysis + scripts;
  }

  function studioForm(current,refs){
    const products=[...new Set([profile().product,...data.avatars.map(a=>a.product)])];
    const {live,models,reserve}=data.config;
    const library=refs.length?select('Bibliothèque','source',current?.id||'',[['','Nouvelle vidéo'],...refs.map(s=>[s.id,s.title])],false):'';
    const options=`<div class="st-step" hidden>

      <div class="st-grid">${field('Titre','title',current?.title||'',{required:false,placeholder:'Titre de la vidéo'})}
      ${competitorSelect('Compte suivi','Aucun compte associé',current?.competitor)}</div>
      ${select('Produit à présenter','product',profile().product,products.map(p=>[p,p]))}
      <details class="st-more"><summary>Transcription et objectif ${icon('chevron-down')}</summary>
        ${textarea('Transcription','transcript','',false)}
        ${field('Objectif','objective','Expliquer une méthode concrète',{required:false})}
      </details>
      <button type="button" class="cr-text" data-audio hidden>Transcrire l’audio avec Supadata</button>
      ${live?select('Mode','mode','demo',[['demo','Exemples · 0 €'],['live',models.join(' → ')+' · '+euros(reserve)+' max. estimés']]):''}

      <details class="st-more"><summary>Autres options</summary><div class="st-footer"><button type="button" data-keep class="ws-button ws-button--secondary">Enregistrer</button><button type="submit" class="ws-button ws-button--primary">${live?'Créer trois scripts':'Voir trois scripts de démo'} ${icon('arrow-up-right')}</button></div>
      <small>${live?'Vérifie le mode choisi avant de continuer.':'Le mode démo montre des exemples sans analyser la vidéo.'}</small></details>
      </div>`;
    return `<section class="st-main"><header><h2>Quelle vidéo veux-tu adapter ?</h2><p>Colle un lien YouTube, TikTok ou Instagram.</p></header>
      <form class="cr-form st-form" data-cr-form="generate">
        <div class="st-url">${icon('link-external')}<input name="url" aria-label="Lien de la vidéo" type="url" placeholder="https://…" value="${esc(current?.url||'')}" autocomplete="off">
        <button type="button" data-paste>Coller</button></div>
        <button type="button" class="ws-button ws-button--primary" data-listen>Transcrire la vidéo</button>
        <div data-meter hidden><progress max="100" value="0" aria-label="Progression de la transcription"></progress><b>0 %</b></div>
        <div class="st-meta" role="status" aria-live="polite"></div><p role="alert" hidden></p>
        <section class="st-read" hidden><strong>Transcription originale</strong> <button type="button" class="cr-text" data-copy-text>Copier</button>
          <p contenteditable="plaintext-only" role="textbox" aria-label="Corriger la transcription" aria-multiline="true"></p>
          <small>Corrige le texte ici avant de lancer l’adaptation.</small></section>
        <section class="st-adapt" hidden>
          <small data-target></small>
          <button type="button" class="ws-button ws-button--primary" data-adapt>Adapter à ma niche</button>
          <small data-adapt-status role="status"></small>
          <div data-versions></div>
          <button type="button" class="ws-button ws-button--secondary" data-prepare hidden>Ajouter à la collection</button>
        </section>
        <div class="st-origin">
          <label class="st-drop">${icon('folder')}<span>Importer une vidéo</span><input type="file" name="file" accept="video/mp4,video/quicktime" aria-label="Importer une vidéo"></label>
          <button type="button" class="cr-text" data-text>Coller du texte</button>
          ${library}
        </div>
        ${options}
      </form></section>`;
  }

  const drafts=new Map();
  function report(who,id,response){
    for(const [key,d] of drafts){
      if(!d.id || (who && (who!==key||id!==d.id)))continue;
      const r=response.result||response;
      const text=r.transcript;
      const area=d.form.elements.transcript;
      if(text&&!area.dataset.edited&&!d.form.querySelector('[data-meter]:not([hidden])')){
        d.form.querySelector('.st-read').hidden=false;
        d.form.querySelector('.st-read p').textContent=text;
        area.value=text;if(!d.adaptation){d.duration=r.duration;d.review();}
      }
      const note=d.form.querySelector('.st-meta');
      note.textContent=response.result?[r.scripts?'Transcription et trois scripts prêts':text?'Transcription prête':'Transcription indisponible',...(r.warnings||[])].join(' · '):
        (text?'Transcription prête · ':'')+(response.stage||'Traitement en cours')+'…';
    }
  }
  function wireStudio(){
    const form=document.querySelector('.st-form');
    if(!form)return;
    const who=selected;
    const prior=drafts.get(who);
    if(prior && (!sourceId||sourceId===prior.source)){
      const origin=form.querySelector('.st-origin select');
      if(origin){
        const prev=prior.form.querySelector('.st-origin select');
        if(prev){origin.value=prev.value;prev.replaceWith(origin);}
        else prior.form.querySelector('.st-origin').append(origin.closest('.ws-field')||origin);
      }
      form.replaceWith(prior.form);
      return;
    }
    const draft={form,source:sourceId,id:''};
    drafts.set(who,draft);
    const valid=()=>drafts.get(who)===draft;
    const field=name=>form.elements.namedItem(name);
    const at=s=>form.querySelector(s);
    const source=sourceFor(sourceId);
    const selectedFile=()=>field('file').files[0];
    const note=at('.st-meta');
    const more=at('details');
    const step=at('.st-step');
    const fail=msg=>{at('[role=alert]').textContent=msg;at('[role=alert]').hidden=!msg;};
    const disable=(busy)=>{for(const b of form.querySelectorAll('[data-adapt],[data-prepare],[data-keep],[type=submit],[data-audio]'))b.disabled=busy;form.dataset.loading=String(busy);};
    const prepare=at('[data-prepare]');
    let version=0,delay;
    const listen=at('[data-listen]'),meter=at('[data-meter]'),bar=meter.querySelector('progress');
    const read=at('.st-read');
    const panel=at('.st-adapt'),adapt=at('[data-adapt]'),versions=at('[data-versions]');
    const status=at('[data-adapt-status]');
    const original=read.querySelector('p');
    function resetAdaptation(){
      draft.adaptation=null;
      versions.replaceChildren();status.textContent='';
      adapt.textContent='Adapter à ma niche';
      prepare.hidden=true;
      panel.hidden=!field('transcript').value.trim();
      at('[data-target]').textContent=[data.avatars.find(a=>a.id===who).name,field('product').value,draft.duration?Math.round(draft.duration)+' s':'Durée estimée selon le texte'].join(' · ');
    }
    draft.review=resetAdaptation;
    function showVersions(r){
      draft.adaptation=r;
      const block=(title,text,copy)=>`<article><strong>${esc(title)}</strong>
        ${copy?'<button type="button" class="cr-text" data-copy-version>Copier</button>':''}<p>${esc(text)}</p></article>`;
      versions.innerHTML=block('Traduction française de l’original',r.translation,true)+
        block('Fil de la vidéo',r.angle,false)+
        r.scripts.map((text,i)=>block('Version '+(i+1)+' · ≈ '+Math.round(text.trim().split(/\s+/).length/2.6)+' s',text,true)).join('')+
        '<small>Durées estimées à 156 mots par minute. Vérifie le rythme à voix haute.</small>';
      prepare.hidden=false;
      adapt.textContent='Générer trois autres versions';
      status.textContent=(r.editorial?'Trois versions éditoriales relues · ':r.structured?'Trame éditoriale et exemples sélectionnés par IA · ':'Trois versions générées · ')+Math.round(r.targetSeconds)+' s visées';
    }
    versions.onclick=async e=>{
      if(!e.target.matches('[data-copy-version]'))return;
      try{await navigator.clipboard.writeText(e.target.nextElementSibling.textContent);toast('Texte copié');}
      catch{fail('Sélectionne le texte pour le copier.');}
    };
    original.oninput=()=>{
      field('transcript').value=original.innerText;
      field('transcript').dataset.edited='true';
      changed();resetAdaptation();
    };
    adapt.onclick=async()=>{
      const transcript=field('transcript').value.trim();
      if(transcript.length<8||transcript.length>9000){fail('La transcription doit contenir entre 8 et 9 000 caractères.');return;}
      const seq=++version,id=crypto.randomUUID(),start=Date.now();
      const current=()=>seq===version&&valid();
      clearTimeout(delay);fail('');changed();disable(true);listen.disabled=true;
      const controls=[field('transcript'),field('objective'),field('product')];
      const lock=value=>{controls.forEach(c=>c.disabled=value);original.contentEditable=value?'false':'plaintext-only';};
      lock(true);
      let stage='Préparation de la traduction';
      const tick=()=>{if(current())status.textContent=stage+' · '+Math.floor((Date.now()-start)/1000)+' s';};
      tick();const timer=setInterval(tick,1000);
      draft.unlock=()=>{lock(false);clearInterval(timer);listen.disabled=false;disable(false);};
      try{
        const profile={...data.avatars.find(a=>a.id===who),product:field('product').value};
        const notes=data.memories.filter(m=>m.avatar===who).sort((a,b)=>b.confidence-a.confidence).slice(0,8).map(({kind,body,confidence})=>({kind,body,confidence}));
        let r=await library.mac('adapt',who,id,{profile,notes,regenerate:!!draft.adaptation,objective:field('objective').value,transcript,duration:draft.duration});
        while(current()){
          if(r.error)throw Error(r.error);
          if(r.done){
            if(!r.adaptation)throw Error('Aucune adaptation reçue.');
            showVersions(r.adaptation);break;
          }
          stage=r.stage;tick();
          if(Date.now()-start>490000)throw Error('Délai dépassé. Relance l’adaptation.');
          await new Promise(resolve=>setTimeout(resolve,1300));
          if(current())r=await library.mac('progress',who,id);
        }
      }catch(e){if(current())status.textContent='Adaptation interrompue · '+e.message;}
      finally{clearInterval(timer);if(current()){draft.unlock();draft.unlock=null;}}
    };
    const output=text=>{
      read.querySelector('p').textContent=text;
      read.hidden=false;
      field('transcript').value=text;
      resetAdaptation();
    };
    function clearResult(){
      draft.unlock?.();draft.unlock=null;
      draft.duration=draft.views=draft.previewId=undefined;
      draft.id='';
      read.hidden=meter.hidden=prepare.hidden=true;
      listen.disabled=false;
      listen.textContent='Transcrire la vidéo';
      field('transcript').value='';resetAdaptation();
      delete field('transcript').dataset.edited;
      fail('');
    }
    at('[data-copy-text]').onclick=async()=>{
      try{await navigator.clipboard.writeText(read.querySelector('p').textContent);toast('Transcription copiée');}
      catch{fail('Sélectionne le texte pour le copier.');}
    };
    listen.onclick=async()=>{
      const file=selectedFile(),url=field('url').value.trim();
      if(!file&&!url){fail('Colle un lien ou importe une vidéo.');return;}
      if(!form.reportValidity())return;
      const seq=++version;
      const current=()=>seq===version&&valid();
      clearTimeout(delay);
      clearResult();
      disable(true);listen.disabled=true;
      listen.textContent='Transcription en cours…';
      const start=Date.now();
      let stage=file?'Envoi au moteur local':'Connexion au moteur local';
      const tick=()=>{note.textContent=stage+' · '+Math.floor((Date.now()-start)/1000)+' s';};
      const paint=n=>{bar.value=n;meter.querySelector('b').textContent=n+' %';tick();};
      meter.hidden=false;paint(0);
      const timer=setInterval(()=>{if(current())tick();else clearInterval(timer);},1000);
      try{
        const id=crypto.randomUUID();
        let r=await library.mac(file?'listenfile':'listen',who,id,file||{url});
        while(current()){
          if(r.error)throw Error(r.error);
          if(r.done){
            if(!r.text?.trim())throw Error('Aucun texte reçu.');
            draft.previewId=id;draft.duration=r.duration;draft.views=r.views;output(r.text);
            stage='Transcription prête';paint(100);
            listen.textContent='Transcrire à nouveau';
            return;
          }
          if(Date.now()-start>160000)throw Error('Délai dépassé. Relance la transcription.');
          stage=r.stage;
          paint(Math.min(r.percent,99));
          await new Promise(resolve=>setTimeout(resolve,550));
          if(!current())return;
          r=await library.mac('progress',who,id);
        }
      }catch(e){
        if(current()){
          meter.hidden=true;note.textContent='Transcription interrompue';
          fail(e.message);listen.textContent='Réessayer la transcription';
        }
      }finally{
        clearInterval(timer);
        if(current()){disable(false);listen.disabled=false;}
      }
    };

    async function prepareSource(seq,automatic=false){
      const fd=new FormData(form);
      const file=selectedFile();
      const existing=sourceFor(fd.get('source'));
      if(!draft.adaptation)throw Error('Adapte la transcription avant de l’enregistrer.');
      const args={adaptation:{...draft.adaptation,video:!!file,duration:draft.duration,views:draft.views},avatar:who,product:fd.get('product'),objective:fd.get('objective')};
      let id;
      if(file){
        if(file.size>48*1048576)throw Error('48 Mo maximum sur le Mac.');
        await library.mac('info',who);
        const info=await api('localmovie',{avatar:who,title:fd.get('title')||file.name,transcript:fd.get('transcript')||'',url:fd.get('url')||'',digest:Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',await file.arrayBuffer())),n=>n.toString(16).padStart(2,'0')).join('')});
        id=info.id;
        await library.mac('upload',who,id,file);
      }else if(existing&&!existing.url&&!fd.get('transcript'))id=existing.id;
      else id=(await saveSource(fd,who,form)).id;
      if(seq!==version||!valid())return;
      if(!file&&draft.previewId&&fd.get('url')){
        const retained=await library.mac('retain',who,id,{previewId:draft.previewId,url:fd.get('url')});
        args.adaptation.video=retained.video;
      }
      draft.id=id;
      note.textContent='Enregistrement des trois versions…';
      await library.add({...args,ids:[id],retry:!automatic});
      if(!valid()||seq!==version)return;
      prepare.dataset.autoId=id;
      prepare.textContent='Ouvrir dans la collection';
      const row=data.collection.find(p=>p.source===id);
      if(row?.state!=='pending'){
        const saved=await api('production/'+id);
        report(who,id,{result:{...saved.result,transcript:saved.transcript}});
      }
      if(!automatic&&form.isConnected){
        toast('Ajouté à la collection');
        status.textContent=args.adaptation.video?'Vidéo et trois versions enregistrées':'Textes enregistrés sans copie de la vidéo';
      }
    }
    prepare.onclick=async()=>{
      if(prepare.dataset.autoId){library.reset('library',prepare.dataset.autoId);draw();return;}
      if(!form.reportValidity())return;
      disable(true);
      const fixed=[field('url'),field('transcript'),field('file'),field('product'),field('objective'),listen,at('[data-paste]')];
      const saving=prepareSource(version);
      original.contentEditable='false';
      fixed.forEach(c=>c.disabled=true);
      try{await saving;}catch(e){fail(e.message);}finally{
        fixed.forEach(c=>c.disabled=false);original.contentEditable='plaintext-only';disable(false);
      }
    };
    function changed(){delete prepare.dataset.autoId;prepare.textContent='Ajouter à la collection';}
    for(const name of ['title','competitor','transcript','product','objective'])field(name).addEventListener('input',changed);

    function inspect(){
      changed();clearResult();
      const seq=++version;
      clearTimeout(delay);
      disable(false);fail('');
      at('[data-audio]').hidden=true;
      field('competitor').querySelector('[data-detected]')?.remove();
      more.querySelector('summary').firstChild.textContent='Transcription et objectif ';
      const url=field('url').value.trim();
      for(const name of ['title','competitor','transcript']){
        if(!field(name).dataset.edited)field(name).value='';
      }
      step.hidden=!url&&!selectedFile()&&!field('transcript').value;
      note.textContent='';
      if(!url)return;
      if(!/^https:\/\/[^/]+\/.+/i.test(url)){note.textContent='Colle le lien complet de la vidéo.';return;}
      note.textContent='Lien saisi · Clique sur Transcrire la vidéo.';
      delay=setTimeout(async()=>{
        if(!valid())return;
        try{
          const info=await api('inspect',{avatar:who,url});
          if(!valid()||seq!==version)return;
          field('competitor').querySelector('[data-detected]')?.remove();
          if(info.profile&&!info.competitor){
            const option=new Option(new URL(info.profile).pathname.slice(1)+' · Suivre','detected');
            option.dataset.detected=info.profile;
            field('competitor').append(option);
            info.competitor='detected';
          }
          for(const name of ['title','competitor']){
            if(!field(name).dataset.edited)field(name).value=info[name]||'';
          }
          note.textContent=info.platform+' · Prêt à transcrire';
          at('[data-audio]').hidden=!info.audio;
        }catch(e){if(seq===version){note.textContent='';fail(e.message);}}
        finally{if(seq===version)disable(false);}
      },420);
    }
    for(const name of ['title','competitor','transcript'])field(name).addEventListener('input',()=>{field(name).dataset.edited='true';});
    field('url').oninput=()=>{
      field('file').value='';at('.st-drop span').textContent='Importer une vidéo';
      if(field('url').value!==source?.url){
        for(const n of ['title','transcript','competitor'])delete field(n).dataset.edited;
      }
      inspect();
    };
    at('[data-paste]').onclick=async()=>{
      try{field('url').value=(await navigator.clipboard.readText()).trim();field('url').oninput();}
      catch{field('url').focus();fail('Colle le lien dans le champ avec ⌘ V ou Ctrl V.');}
    };
    at('[data-text]').onclick=()=>{step.hidden=false;more.open=true;field('transcript').focus();};
    field('file').onchange=()=>{
      changed();
      const file=selectedFile();
      at('.st-drop span').textContent=file?.name||'Importer une vidéo';
      if(!file)return;
      ++version;clearTimeout(delay);clearResult();disable(false);
      field('url').value='';field('title').value='';field('competitor').value='';
      step.hidden=false;
      if(!field('title').value)field('title').value=file.name.replace(/\.[^.]+$/,'').slice(0,160);
      note.textContent='Vidéo importée · '+(file.size/1048576).toFixed(1)+' Mo';
    };
    field('transcript').addEventListener('input',()=>{original.textContent=field('transcript').value;read.hidden=!original.textContent;resetAdaptation();});
    for(const n of ['product','objective'])field(n).addEventListener('input',resetAdaptation);
    form.ondragover=e=>{if(e.dataTransfer.types.includes('Files')){e.preventDefault();form.classList.add('st-drag');}};
    form.ondragleave=()=>form.classList.remove('st-drag');
    form.ondrop=e=>{
      if(!e.dataTransfer.files.length)return;
      e.preventDefault();form.classList.remove('st-drag');
      field('file').files=e.dataTransfer.files;field('file').onchange();
    };
    at('[data-audio]').onclick=async()=>{
      if(!confirm('Envoyer ce lien à Supadata pour transcrire la vidéo ? Cette opération consomme des crédits.'))return;
      disable(true);
      const seq=version;
      try{
        let job;
        for(let i=0;i<35;i++){
          const r=await api('transcribe',{approved:true,url:field('url').value,job});
          if(seq!==version||!form.isConnected)return;
          if(r.transcript){
            if(!field('transcript').dataset.edited)output(r.transcript);
            more.open=true;note.textContent=r.truncated?'Transcription limitée à 20 000 caractères':'Transcription audio reçue';
            at('[data-audio]').hidden=true;return;
          }
          job=r.job;note.textContent='Transcription en cours…';
          await new Promise(resolve=>setTimeout(resolve,2400));
          if(seq!==version||!form.isConnected)return;
        }
        fail('La transcription prend trop de temps.');
      }catch(e){fail(e.message);}finally{if(seq===version)disable(false);}
    };
    at('[data-keep]').onclick=async()=>{
      if(!form.reportValidity())return;
      disable(true);
      try{
        await saveSource(new FormData(form));
        if(form.isConnected){toast('Vidéo enregistrée dans Références');choose(selected);await render(app.routeToken,true);}
      }catch(e){fail(e.message);}finally{disable(false);}
    };
    if(source){
      step.hidden=false;
      if(data.collection.some(p=>p.source===source.id)){
        prepare.dataset.autoId=source.id;prepare.textContent='Ouvrir dans la collection';
      }
      draft.id=source.id;
      if(!prepare.dataset.autoId&&(source.modality==='link'||source.modality==='youtube'))inspect();
      if(prepare.dataset.autoId)api('production/'+source.id).then(p=>{
        if(p.state!=='pending')report(who,source.id,{result:{...p.result,transcript:p.transcript}});
      }).catch(e=>fail(e.message));
      if(source.modality==='text')api('sources/'+source.id).then(s=>{
        if(valid()&&!version&&!field('transcript').dataset.edited&&s.transcript)output(s.transcript);
      }).catch(e=>fail(e.message));
      if(source.modality==='file')note.textContent='Vidéo de la bibliothèque · '+source.title;
    }
  }


  function studio() {
    const {budget:b}=data.config;
    const refs = mine(data.sources);
    const runs = data.runs.filter((r) => sourceFor(r.source)?.avatar === selected);
    const history = panel(
      'Exécutions',
      runs
        .map((r) =>
          row(
            `<b>${esc(sourceFor(r.source).title)}</b>
      <p>${date(r.created)} · ${r.mode === 'demo' ? 'Démo' : 'API'} · ${stateLabel(r)} · ${euros(r.micros)}</p>`,
            small('Ouvrir', 'view', r.id)
          )
        )
        .join('') || msg('Aucune exécution pour ce profil.')
    );
    const current = refs.find((s) => s.id === sourceId);
    const ledger = data.calls.length
      ? `<details class="cr-log"><summary>Journal de tous les avatars · ${euros(b.month)} estimés ce mois-ci</summary>${data.calls
          .map((call) =>
            row(
              `<b>${esc(call.provider)} · ${esc(call.model)}</b><p>${date(call.created)} · ${esc(call.stage)} · ${esc(call.error || call.status)} · ${call.ms ?? '—'} ms</p>`,
              euros(call.micros)
            )
          )
          .join('')}</details>`
      : '';
    if(library.mode==='create')return creation.page();
    const heading=({library:'Bibliothèque',avatars:'Marque',create:'Studio'})[document.querySelector('.ws-app').dataset.mini]||'Content Studio';
    return '<div class="st-head"><h1>'+heading+'</h1>'+(library.mode==='captures'?'':tabs())+'</div>'+library.header()+(library.mode==='captures'?inbox.page():library.mode==='board'?board.page():['ideas','shoot'].includes(library.mode)?editorial.page():result?output()+history:library.mode!=='new'?library.content():
      studioForm(current,refs)+'<div class="st-archive"><details><summary>Historique · '+runs.length+'</summary>'+history+'</details>'+ledger+'</div>');
  }

  const library=window.shopwayCollection({api,report,esc,icon,showModal,closeModal,state:()=>data,avatar:()=>selected,toast,
    draw:()=>{sourceId=runId='';result=null;draw();},
    refresh:async()=>{data=await api('state');if(app.page==='today'&&!document.querySelector('.cr-form,[data-draft]'))draw();},
    goTasks:(day,ids)=>{desk.showDay(day,selected,ids);navigate('today');}
  });
  const creation=window.shopwayCreation({library,icon,esc,toast});
  const tracking=window.shopwayTracking({onBoard:ids=>board.fromTracking(ids),library,api,esc,icon,app,toast,showModal,closeModal,tabs,draw,
    state:()=>data, avatar:()=>selected,refresh:()=>render(app.routeToken,true),
    calendar:month=>{desk.showContent(month);navigate('today');},
    studio:id=>action('choose',id)
  });
  const desk=window.shopwayDesk({tracking,library,api,request,esc,icon,app,toast,navigate,choose,activity,labels,
    state:()=>data, avatar:()=>selected, refresh:()=>render(app.routeToken,true), draw, action,
    fields:{modal,field,number,select,textarea,grid}
  });
  const editorial=window.shopwayEditorial({
    api,esc,icon,state:()=>data,avatar:()=>selected,draw,refresh:()=>render(app.routeToken,true),
    closeModal,toast,tracking,library,navigate,
    calendar:day=>{desk.showContent(day.slice(0,7));navigate('today');},
    helpers:{panel,grid,row,small,button,field,textarea,select,number,form,modal,msg,link}
  });
  const board=window.shopwayBoard({
    api,esc,icon,state:()=>data,avatar:()=>selected,library,tracking,toast,navigate,draw,
    refresh:async()=>{data=await api('state');},
    openIdea:id=>{editorial.openTask({planKey:'idea/'+id,evidence:id});draw();}
  });
  const inbox=window.shopwayCaptures({api,esc,icon,analyse:board.analyseCapture,showModal,closeModal,formField,state:()=>data,library,toast,
    refresh:async()=>{data=await api('state');},
    onBoard:async(who,id)=>{if(selected!==who)choose(who);await board.fromCapture(id);},
    openIdea:(who,id)=>{if(selected!==who)choose(who);editorial.openTask({planKey:'idea/'+id,evidence:id});draw();}
  });
  const personal=window.shopwayAccount.create({tabs,api,state:()=>data,esc,icon,app,action,choose,navigate,draw,library,board,modal,field,toast,searchMenu});
  const pages = { home:personal.home,account:personal.account,tracking:tracking.page, today:desk.today, overview:desk.overview, avatars, references, studio, growth };
  const stop = () => clearTimeout(timer);
  function draw() {
    if (!pages[app.page]) return;
    if(app.page==='studio')window.shopwayAccount.active(app.page,library.mode);
    setContent('<div class="cr-page">' + pages[app.page]() + '</div>');
    personal.mount();
    desk.mount();
    tracking.mount();
    if(app.page==='studio'){wireStudio();editorial.mount();board.mount();inbox.mount();}
    library.mount();
    creation.mount();
  }
  async function render(token = app.routeToken, quiet = false) {
    stop();
    if (!quiet) setContent(skeleton());
    try {
      const current = await api('state');
      if (token !== app.routeToken) return;
      const key = runId;
      const saved =
        app.page === 'studio' && current.runs.some((r) => r.id === key) ? await api('runs/' + key) : null;
      if (token !== app.routeToken || key !== runId) return;
      data = current;
      if(!data.avatars.some(a=>a.id===selected))selected=data.avatars[0].id;
      result = saved;
      draw();
      if (saved && ['running', 'queued'].includes(saved.status))
        timer = setTimeout(() => render(token, true), 1200);
    } catch (e) {
      if (token === app.routeToken) setContent(errorState(e));
    }
  }

  function download(name, payload) {
    const url = URL.createObjectURL(
      new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' })
    );
    const a = document.createElement('a');
    a.href = url;
    a.download = name + '.json';
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
  }
  function approve(s) {
    const { models, reserve, textReserve } = data.config;
    return confirm(
      'Envoyer la source, le profil et les notes sélectionnées à ' +
        models.join(' puis ') +
        ' ? Réservation estimée · ' +
        euros(s.modality === 'text' ? textReserve : reserve) +
        '. La facture réelle peut varier.'
    );
  }
  function taskForm(title = '', minutes = 15) {
    modal(
      'Nouvelle tâche',
      'task',
      field('Tâche', 'title', title) +
        grid(avatarSelect() + number('Durée en minutes', 'minutes', minutes, 1, 480)),
      'Ajouter'
    );
  }
  function choose(key) {
    library.reset(app.page==='studio' && (key!==selected||library.mode==='create')?library.mode:'new');
    selected = key;
    sessionStorage.setItem('shopway-active-profile',key);
    sourceId = runId = '';
    result = null;
    stop();
  }
  async function action(cmd, key) {
    const token = app.routeToken;
    if(cmd.startsWith('ed-'))return editorial.act(cmd.slice(3),key);
    if (cmd === 'growth') return navigate('growth');
    if (cmd === 'switch') {
      choose(key);
      return draw();
    }
    if (cmd === 'new-task') return taskForm();
    if (cmd === 'plan')
      return modal(
        'Compléter le plan',
        'plan',
        number('Temps total disponible en minutes', 'minutes', 60, 15, 480) +
          '<small>Les tâches existantes sont conservées. Seules les suggestions manquantes qui tiennent dans ce temps seront ajoutées.</small>',
        'Compléter'
      );
    if (cmd === 'cell') {
      const count = data.today.history.find((h) => h.day === key)?.done || 0;
      document.querySelector('[data-cell-label]').textContent = date(key) + ' · ' + count + ' terminée(s)';
      return;
    }
    if (cmd === 'open-task') {
      const t = data.today.schedule.find((item) => item.id === key);
      choose(t.avatar);
      if (sourceFor(t.evidence)) sourceId = t.evidence;
      if(t.planKey?.startsWith('video/')&&data.collection.some(p=>p.source===t.evidence))library.reset('library',t.evidence);
      editorial.openTask(t);
      if(t.run) runId=t.run;
      return navigate(t.action);
    }
    if (cmd === 'task-reject')
      return modal('Refuser la suggestion', 'reject', field('Raison', 'reason'), 'Refuser', key);
    if (cmd.startsWith('task-')) await api('tasks/' + key, { action: cmd.slice(5) }, 'PATCH');
    if (cmd === 'edit-avatar' || cmd === 'new-avatar') {
      const a = cmd === 'edit-avatar' ? profile() : {};
      return modal(
        a.id ? 'Modifier le profil' : 'Ajouter un avatar',
        'profile',
        grid(field('Nom', 'name', a.name) + field('Produit', 'product', a.product || 'AI Success Academy')) +
          field('Niche', 'niche', a.niche) +
          textarea('Audience', 'audience', a.audience) +
          textarea('Ton', 'tone', a.tone) +
          textarea('Règles', 'rules', a.rules),
        'Enregistrer',
        a.id
      );
    }
    if (cmd === 'new-note')
      return modal(
        'Mémoire de ' + profile().name,
        'memory',
        textarea('Connaissance', 'body') +
          field('Source', 'origin') +
          grid(
            select(
              'Nature',
              'kind',
              'hypothèse',
              ['fait', 'hypothèse', 'objection', 'règle'].map((v) => [v, v])
            ) + number('Confiance (%)', 'confidence', 50, 0, 100)
          )
      );
    if (cmd === 'new-account')
      return modal(
        'Suivre un compte',
        'account',
        field('Nom', 'name') + field('URL du profil public', 'url', '', { type: 'url' })
      );
    if (cmd === 'new-source' || cmd === 'attach')
      return modal('Référence de ' + profile().name, 'source', sourceFields(sourceFor(key)));
    if (cmd === 'new-snapshot')
      return modal(
        'Relevé de performance',
        'snapshot',
        competitorSelect('Auteur', 'Mon compte · ' + profile().name) +
          field('Lien de la vidéo', 'url', '', { type: 'url' }) +
          grid(
            field('Date de publication (heure locale)', 'published', '', { type: 'datetime-local' }) +
              select('Âge au moment du relevé', 'hours', 24, [
                [24, '24 h'],
                [168, '7 jours'],
                [240, '10 jours'],
                [720, '30 jours'],
              ])
          ) +
          number('Vues', 'views', '', 0, 1e12) +
          grid(
            number('Mentions J’aime', 'likes', '', 0, 1e12, false) +
              number('Ventes personnelles', 'sales', '', 0, 1e12, false)
          ) +
          '<small>Laisse les valeurs inconnues vides. Les ventes ne concernent que ton propre compte.</small>'
      );
    if (cmd === 'delete') {
      if (
        !confirm(
          'Supprimer cet élément ? La suppression d’une source efface aussi son fichier et ses analyses. Les coûts restent au journal.'
        )
      )
        return;
      await api(key, undefined, 'DELETE');
    }
    if (cmd === 'choose') {
      choose(selected);
      sourceId = key;
      return navigate('studio');
    }
    if (cmd === 'reset') {
      choose(selected);
      return draw();
    }
    if (cmd === 'view') {
      runId = key;
      return render(token);
    }
    if (cmd === 'retry') {
      if (result.mode === 'live' && !approve(sourceFor(result.source))) return;
      await api('runs/' + key + '/retry', { approved: result.mode === 'live' });
    }
    if (cmd === 'cancel') await api('runs/' + key + '/cancel', {});
    if (cmd === 'export-all') return download('shopway-creator', await api('export'));
    if (cmd === 'export-run')
      return download('shopway-' + runId, { ...result, reference: sourceFor(result.source) });
    const v = result?.pack?.variants.find((v) => v.type === key);
    if (cmd === 'copy') {
      await navigator.clipboard.writeText(copyText(v));
      return toast('Script copié');
    }
    if (cmd === 'produce') return taskForm(('Produire · ' + v.hook).slice(0, 160), 30);
    if (cmd === 'edit-script')
      return modal(
        'Modifier le script',
        'script',
        field('Accroche', 'hook', v.hook) +
          textarea('Narration', 'script', v.script) +
          field('Appel à l’action', 'cta', v.cta) +
          number('Durée en secondes', 'durationSec', v.durationSec, 1, 180) +
          textarea('Un plan par ligne', 'storyboard', v.storyboard.join('\n')) +
          textarea('Consigne visuelle', 'visualPrompt', v.visualPrompt) +
          field('Montage', 'editing', v.editing),
        'Enregistrer',
        key
      );
    if (token === app.routeToken) await render(token, true);
  }

  async function saveSource(formData,who=selected,root=document) {
    const file = formData.get('file');
    const body = { avatar: who };
    for (const k of ['competitor', 'title', 'url', 'transcript']) body[k] = formData.get(k) || '';
    if(body.competitor==='detected'){
      body.profileUrl=root.querySelector('[data-detected]')?.dataset.detected||'';
      body.competitor='';
    }
    if (!body.title.trim())
      body.title = (file?.name || body.url.split('?')[0] || body.transcript).trim().slice(0, 100);
    if (!body.title) throw new Error('Choisis un fichier ou saisis un lien ou une transcription.');
    if (!file?.name) return api('sources', body);
    if (file.size > 12 * 1048576) throw new Error('La vidéo dépasse 12 Mo.');
    const payload = new FormData();
    for (const [k, v] of Object.entries(body)) payload.set(k, v);
    payload.set('file', file);
    return api('upload', payload);
  }
  async function submit(el) {
    const token = app.routeToken;
    const { crForm: cmd, key } = el.dataset;
    const fd = new FormData(el);
    const d = Object.fromEntries(fd);
    if(cmd.startsWith('ed-'))return editorial.submit(cmd.slice(3),key,el,fd,d);
    if (cmd==='task-edit') await api('details/'+key,{...d,action:'edit',minutes:Number(d.minutes),priority:Number(d.priority)},'PATCH');
    if (cmd === 'task') {const created=await api('tasks', { ...d, minutes: Number(d.minutes) });await desk.afterCreate(created.id);}
    if (cmd === 'reject') await api('tasks/' + key, { action: 'reject', reason: d.reason }, 'PATCH');
    if (cmd === 'plan') await api('plan', { minutes: Number(d.minutes) });
    if (cmd === 'profile')
      choose((await api(key ? 'avatars/' + key : 'avatars', d, key ? 'PATCH' : 'POST')).id);
    if(cmd==='identity')await api('account',d);
    if (cmd === 'memory') await api('memories', { ...d, avatar: selected, confidence: Number(d.confidence) });
    if (cmd === 'account') await api('competitors', { ...d, avatar: selected });
    if (cmd === 'source') await saveSource(fd);
    if (cmd === 'snapshot')
      await api('snapshots', {
        ...d,
        avatar: selected,
        published: new Date(d.published).toISOString(),
        hours: Number(d.hours),
        views: Number(d.views),
        likes: d.likes === '' ? null : Number(d.likes),
        sales: d.sales === '' ? null : Number(d.sales),
      });
    if (cmd === 'script')
      await api(
        'runs/' + runId,
        {
          ...d,
          type: key,
          durationSec: Number(d.durationSec),
          storyboard: d.storyboard.split('\n').filter((line) => line.trim()),
        },
        'PATCH'
      );
    if (cmd === 'generate') {
      let s = sourceFor(d.source);
      if(el.dataset.loading==='true')return;
      if (!s || s.modality === 'link'||d.url!==(s.url||'')||d.file?.name||d.transcript?.trim()) {
        const saved = await saveSource(fd);
        const snapshot = await api('state');
        if (token !== app.routeToken) return;
        data = snapshot;
        sourceId = saved.id;
        s = sourceFor(sourceId);
        if (s.modality === 'link') {
          toast('Lien enregistré. La transcription n’est pas disponible pour cette vidéo.');
          return;
        }
      }
      const mode = d.mode || 'demo';
      if (mode === 'live' && !approve(s)) return;
      const run = await api('runs', {
        source: s.id,
        product: d.product,
        objective: d.objective.trim()||'Expliquer une méthode concrète',
        mode,
        approved: mode === 'live',
      });
      if (token !== app.routeToken) return;
      runId = run.id;
      if (run.cached) toast('Exécution existante retrouvée.');
    }
    if (token !== app.routeToken) return;
    closeModal();
    if (cmd !== 'generate') toast('Enregistré');
    await render(token, true);
  }
  document.addEventListener('click', async (e) => {
    const b = e.target.closest('[data-cr]');
    if (!b) return;
    b.disabled = true;
    try {
      await action(b.dataset.cr, b.dataset.key);
    } catch (err) {
      toast(err.message, 'error');
    } finally {
      b.disabled = false;
    }
  });
  document.addEventListener('change', async (e) => {
    const t = e.target;
    if (t.matches('[data-cr-form="generate"] [name="source"]')) {
      const current = new FormData(t.form);
      drafts.delete(selected);sourceId = t.value;
      draw();
      for (const name of ['product', 'objective', 'mode']) {
        const field = document.querySelector('[data-cr-form="generate"] [name="' + name + '"]');
        if (field && current.has(name)) field.value = current.get(name);
      }
    }
    if (t.matches('[data-task]')) {
      t.disabled = true;
      try {
        await action(t.checked ? 'task-done' : 'task-open', t.dataset.task);
      } catch (err) {
        t.checked = !t.checked;
        toast(err.message, 'error');
      } finally {
        t.disabled = false;
      }
    }
  });
  document.addEventListener('submit', async (e) => {
    const el = e.target.closest('[data-cr-form]');
    if (!el) return;
    e.preventDefault();
    if(el.dataset.loading==='true')return;
    if(el.classList.contains('st-form')&&!e.submitter?.closest('details')){el.querySelector('[data-listen]').click();return;}
    const submitter = el.querySelector('[type=submit]');
    const alert = el.querySelector('[role=alert]');
    alert.hidden = true;
    submitter.disabled = true;
    try {
      await submit(el);
    } catch (err) {
      alert.textContent = err.message;
      alert.hidden = false;
    } finally {
      submitter.disabled = false;
    }
  });
  async function sidebar(){
    if(!data){
      try{
        const current=await api('state');
        if(pages[app.page]||data)return;
        data=current;
      }catch(e){if(!pages[app.page]&&!data)toast(e.message,'error');return;}
    }
    personal.sync();
  }
  function apiSettings(){
    const box=document.createElement('section');
    box.className='ws-panel studio-api';
    document.querySelector('#ws-content .ws-page-heading')?.after(box);
    window.shopwayAccount.navigationSettings();
    async function refresh(op='State'){
      box.innerHTML='<span role="status">Vérification ArgoLink…</span>';
      try{
        if(op!=='State')await library.mac('muse'+op,'self');
        const {configured}=await library.mac('museState','self');
        box.innerHTML=`<div><h2>Clés API</h2><strong>ArgoLink · ${configured?'Connecté':'Non connecté'}</strong>
          <p>La clé se saisit dans une fenêtre macOS et reste sur ce Mac.</p></div>
          <button data-key-action="Key">${configured?'Remplacer la clé':'Connecter ma clé'}</button>
          ${configured?'<button data-key-action="Disconnect">Déconnecter</button>':''}`;
      }catch(e){
        box.innerHTML=`<div><h2>Clés API · ArgoLink</h2><p role="alert">${esc(e.message.replace('npm run studio','Création Shopway.command'))}</p></div><button data-key-action="State">Réessayer</button>`;
      }
    }
    box.onclick=e=>{
      const op=e.target.dataset.keyAction;
      if(op&&(op!=='Disconnect'||confirm('Retirer la clé ArgoLink du Mac pour tous les profils de cet espace ?')))refresh(op);
    };
    refresh();
  }
  return { render, sidebar, apiSettings, tab:()=>library.mode,openTab:k=>{
    if(['create','board','new','library','ideas','shoot','scenes','captures'].includes(k))library.reset(k,'',false);
  },stop:()=>{ creation.stop();stop();desk.unmount();document.querySelector('.tr-scope')?.remove(); } };
};
