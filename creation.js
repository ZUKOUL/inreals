'use strict';
window.shopwayCreation=function({library,profile,icon,esc,toast}){
  const tools={
    video:['Vidéo','video'], images:['Image','media'], room:['Décor','world'],
    portrait:['Avatar','users'], voice:['Audio','audio'], plugins:['Plugins','link']
  };
  const labels={portrait:'Portrait',room:'Décor',voice:'Voix',images:'Images'};
  const paths={
    video:'M3 8a3 3 0 0 1 3-3h7a3 3 0 0 1 3 3v8a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3z M16 10l5-3v10l-5-3',
    audio:'M3 10v4m4-8v12m5-15v18m5-14v10m4-8v6',
    world:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M3 12h18M12 3q-8 9 0 18 8-9 0-18',
    sliders:'M3 6h3m5 0h10M3 12h10m5 0h3M3 18h5m5 0h8M11 6a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0M18 12a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0M13 18a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0',
    trash:'M3 6h18M6 6l1 14h10l1-14M9 6V3h6v3m-5 4v6m4-6v6'
  };
  const sym=k=>paths[k]?`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${paths[k]}"/></svg>`:icon(k);
  const mark=`<svg class="mu-meta" viewBox="0 0 44 30" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="4.6" d="M22 14C17 6 14 3 10 4 3 5-2 26 7 26 14 27 19 10 28 5 36-1 46 25 36 26 30 27 26 20 22 14Z"/></svg>`;
  const price=d=>(d.duration*.00756).toLocaleString('fr-FR',{maximumFractionDigits:5})+' $';
  const empty=()=>({portrait:null,voice:null,room:null,images:[],scene:'',script:'',ratio:'9:16',camera:'Face caméra',duration:5,sound:true});
  const page=()=>'<section class="mu" aria-label="Création IA"><div class="mu-shell"></div><dialog class="mu-dialog"></dialog></section>';
  const pendingWrites=new Map();
  let stop=()=>{};
  function mount(){
    stop();
    const root=document.querySelector('.mu');
    if(!root)return;
    const who=profile().id,name=who==='self'?'Moi':profile().name;
    const find=q=>root.querySelector(q);
    const dialog=find('dialog'),shell=find('.mu-shell');
    const active=()=>root.isConnected&&profile()?.id===who;
    let tool='video',d=empty(),assets=[],jobs=[],scenes=[],connected=false,ready=false,loading=true,error='',busy=false;
    let search='',filter='all',timer,saveTimer,dirty=false,openOutput=false;
    const urls=new Map(),fetching=new Map();
    const mac=(op,id='',data={},extra={})=>library.mac('muse'+op,who,id,data,extra);
    const asset=k=>assets.find(a=>a.id===k);
    const selected=a=>a.kind==='images'?d.images.includes(a.id):d[a.kind]===a.id;
    function save(){
      clearTimeout(saveTimer);
      if(!ready||!dirty)return pendingWrites.get(who);
      dirty=false;
      const snapshot=structuredClone(d);
      const next=Promise.resolve(pendingWrites.get(who)).then(()=>mac('Save','',snapshot)).catch(e=>{
        if(active()){dirty=true;toast('Brouillon non enregistré. '+e.message,'error');}
      });
      pendingWrites.set(who,next);
      return next;
    }
    function changed(){
      dirty=true;
      clearTimeout(saveTimer);
      saveTimer=setTimeout(save,400);
    }
    function onKey(e){if(e.key==='Escape')closeTools();}
    function closeTools(){
      const el=find('.mu-picker');
      if(el){el.hidden=true;find('[data-mu=tools]').setAttribute('aria-expanded','false');}
    }
    document.addEventListener('keydown',onKey);
    const outside=e=>{if(!e.target.closest('.mu-launch'))closeTools();};
    document.addEventListener('pointerdown',outside);
    stop=()=>{
      document.removeEventListener('keydown',onKey);
      document.removeEventListener('pointerdown',outside);
      save();
      clearTimeout(timer);
      urls.forEach(url=>URL.revokeObjectURL(url));
      urls.clear();
    };
    async function media(node){
      const id=node.dataset.media;
      if(!urls.has(id)){
        if(!fetching.has(id))fetching.set(id,mac(node.hasAttribute('data-job')?'Movie':'Asset',id).finally(()=>fetching.delete(id)));
        const blob=await fetching.get(id);
        if(!active()||!node.isConnected)return;
        if(!urls.has(id))urls.set(id,URL.createObjectURL(blob));
      }
      node.src=urls.get(id);
      const dl=node.parentElement.querySelector('[download]');
      if(dl)dl.href=node.src;
    }
    const observer=new IntersectionObserver(entries=>{
      for(const {target,isIntersecting} of entries)if(isIntersecting){
        observer.unobserve(target);
        media(target).catch(()=>target.title='Aperçu indisponible');
      }
    });
    function previews(){observer.disconnect();root.querySelectorAll('[data-media]:not([src])').forEach(n=>observer.observe(n));}
    const cleanup=stop;
    stop=()=>{observer.disconnect();cleanup();};
    const toolBtn=k=>`<button data-tool="${k}" aria-pressed="${(tool==='video'&&current?({image:'images',audio:'voice'})[current.category]||'video':tool)===k}">${sym(tools[k][1])}${tools[k][0]}</button>`;
    const pick=()=>`<div class="mu-launch"><button data-mu="tools" aria-expanded="false">${sym('spark')}Outils</button>
      <div class="mu-picker" hidden><b>Outils</b><div>${Object.keys(tools).map(toolBtn).join('')}</div></div></div>`;
    const categories={video:'Vidéo',image:'Image',audio:'Audio',chat:'Texte'};
    let models=[],current=null,category='video',other={prompt:'',ratio:'9:16',duration:5};
    const amount=n=>n.toLocaleString('fr-FR',{maximumFractionDigits:8})+' $';
    function quote(m){
      if(m.rate==null)return 'Tarif variable · '+amount(m.input||0)+' en entrée et '+amount(m.output||0)+' en sortie par million de jetons';
      if(m.category==='audio')return amount(m.rate)+' par seconde de son produite';
      return '≈ '+amount(m.rate*(m.category==='video'?other.duration:1));
    }
    function chooseModel(m,draft){
      current=m.id==='muse-video-2'?null:m;
      if(current){
        const durations=choices(m);
        other={prompt:draft?.scene??other.prompt,ratio:m.ratios.includes(draft?.ratio)?draft.ratio:m.ratios.includes('9:16')?'9:16':m.ratios[0]||'',
          duration:durations.includes(draft?.duration)?draft.duration:durations.includes(5)?5:durations[0]||0};
      }
      show('video');
    }
    const choices=m=>m.min?Array.from({length:Math.floor((m.max-m.min)/m.step)+1},(_,i)=>m.min+i*m.step):[];
    async function picker(cat,refresh=false,reuseJob){
      if(!ready){show('plugins');return;}
      category=cat;
      if(!models.length||refresh){
        dialog.onclose=null;
        dialog.innerHTML='<form method="dialog"><h2>Catalogue ArgoLink</h2><p>Chargement des modèles…</p><button>Fermer</button></form>';
        if(!dialog.open)dialog.showModal();
        try{models=(await mac('Catalog','',{},{refresh:refresh?'1':'0'})).models;}
        catch(e){dialog.close();return toast(e.message,'error');}
        if(!active()||!dialog.open)return;
      }
      if(reuseJob){
        dialog.close();
        const m=models.find(x=>x.id===reuseJob.model);
        if(!m)return toast('Ce modèle est indisponible.');
        return chooseModel(m,reuseJob.draft);
      }
      dialog.onclose=null;
      dialog.innerHTML=`<form method="dialog" class="mu-catalog"><header><b>Modèles ArgoLink · ${models.length}</b><button aria-label="Fermer">${sym('close')}</button></header>
        <input type="search" placeholder="Nom, identifiant ou fournisseur" aria-label="Rechercher un modèle">
        <nav>${Object.entries(categories).map(([k,l])=>`<button type="button" data-cat="${k}">${l}</button>`).join('')}</nav>
        <div class="mu-results"></div><button type="button" data-refresh>Actualiser le catalogue</button></form>`;
      const field=dialog.querySelector('input');
      function results(){
        const q=field.value.toLowerCase().trim();
        dialog.querySelectorAll('[data-cat]').forEach(el=>el.setAttribute('aria-pressed',String(!q&&el.dataset.cat===category)));
        const entries=models.filter(m=>q?[m.id,m.name,m.provider].join(' ').toLowerCase().includes(q):m.category===category);
        find('.mu-results').innerHTML=entries.map(m=>`<button type="button" data-model="${esc(m.id)}" aria-pressed="${m.id===(current?.id||'muse-video-2')}">
          <span>${esc(m.name)}<small>${esc(m.provider)} · ${esc(m.id)}</small></span><small>${categories[m.category]}</small></button>`).join('')||'<p>Aucun modèle trouvé.</p>';
      }
      field.oninput=results;
      dialog.querySelector('form').onclick=e=>{
        const el=e.target.closest('button');
        if(!el)return;
        if(el.dataset.cat){category=el.dataset.cat;field.value='';results();}
        if(el.hasAttribute('data-refresh'))picker(category,true);
        if(el.dataset.model){dialog.close();chooseModel(models.find(m=>m.id===el.dataset.model));}
      };
      results();
      if(!dialog.open)dialog.showModal();
      field.focus();
    }
    function composer(){
      const m=current;
      return `<button class="mu-row mu-mode" data-mu="models"><i>${sym(m.category==='chat'?'book':m.category==='image'?'media':m.category)}</i><b>Texte → ${categories[m.category]}</b>${sym('chevron-right')}</button>
      ${meta()}
      <div class="mu-editor"><header><b>${m.category==='chat'?'Ta demande':'Décris ta création'}</b></header>
      <div class="mu-pad"><textarea maxlength="3000" data-field="other" aria-label="Prompt" placeholder="Écris ton prompt…">${esc(other.prompt)}</textarea></div></div>
      <p class="mu-caption">Seul ce texte sera envoyé à ${esc(m.name)}. Pour associer portrait, chambre et voix, sélectionne Muse Video 2.</p>
      ${m.ratios.length?`<div class="mu-options"><label>Format · ${esc(m.resolution)}<select data-field="format">${options(m.ratios,other.ratio)}</select></label>
        ${m.min?`<label>Secondes<select data-field="seconds">${options(choices(m),other.duration)}</select></label>`:''}</div>`:''}
      <footer><button class="mu-primary" data-mu="other" ${busy?'disabled':''}>${sym('spark')}${busy?'Génération…':'Générer'+(m.rate&&m.category!=='audio'?' · '+quote(m):'')}</button></footer>`;
    }
    function confirmOther(){
      if(!connected)return show('plugins');
      if(!other.prompt.trim())return find('[data-field=other]').focus();
      const m=current,key=crypto.randomUUID(),body={...other,model:m.id,confirmed:true};
      dialog.innerHTML=`<form method="dialog"><h2>Confirmer la génération</h2><p>${esc(m.name)} · ${esc(m.id)}</p>
      <p>${esc([other.ratio,m.resolution,other.duration?other.duration+' s':''].filter(Boolean).join(' · '))}</p>
      <p>Envoi du texte seul à ArgoLink. Le résultat peut être hébergé avec un lien de téléchargement.</p>
      <a target="_blank" rel="noreferrer" href="https://argolink.io/fr/models/${esc(m.id)}">Vérifier le tarif ↗</a>
      <label><input required type="checkbox"> J’autorise cette dépense · ${quote(m)}</label>
      <div><button formnovalidate value="cancel">Annuler</button><button class="mu-primary" value="ok">Générer</button></div></form>`;
      dialog.returnValue='';
      dialog.onclose=()=>{
        if(dialog.returnValue!=='ok'||!active())return;
        run(async()=>{
          try{
            const j=await mac('Create',key,body);
            jobs.unshift(j);search='';filter='all';clearTimeout(timer);
            if(active())timer=setTimeout(poll,12000);
          }catch(e){if(active())await load();throw e;}
        });
      };
      dialog.showModal();
    }
    function result(a){
      if(a.category==='chat')return `<pre>${esc(a.text)}</pre>`;
      const tag=a.category==='image'?'img':a.category==='audio'?'audio':'video';
      const attrs=`data-job data-media="${a.id}"`;
      return tag==='img'?`<img ${attrs} alt="${esc(a.name)}">`:`<${tag} playsinline preload="metadata" controls ${attrs}></${tag}>`;
    }
    const suffix=a=>({'image/png':'png','image/webp':'webp','image/jpeg':'jpg','audio/mpeg':'mp3'}[a.mime]||'mp4');
    const meta=()=>`<button class="mu-row" data-mu="models"><i>${current?sym("spark"):mark}</i><span><small>Modèle · ArgoLink</small>${esc(current?.name||"Muse Video 2")}</span>${sym('chevron-right')}</button>`;
    const thumb=a=>a&&a.kind!=='voice'?`<img data-media="${a.id}" alt="">`:sym(a?'audio':'plus');
    const options=(arr,val)=>arr.map(x=>`<option ${x===val?'selected':''}>${x}</option>`).join('');
    function video(){
      return `<button data-mu="mode" class="mu-row mu-mode"><i>${sym('video')}</i><b>${assets.some(selected)?'Références vers vidéo':'Texte vers vidéo'}</b>${sym('chevron-right')}</button>
      ${meta()}
      <div class="mu-editor">
        <header><b>Décris ta vidéo</b><button data-mu="clear" title="Effacer le texte">${sym('trash')}</button></header>
        <div class="mu-pad">
          <div class="mu-refs">${Object.keys(labels).map(k=>{
            const a=asset(k==='images'?d.images[0]:d[k]);
            return `<button data-tool="${k}" title="${esc(a?.name||labels[k])}"><i>${thumb(a)}</i><span>${labels[k]}<small>${k==='images'?d.images.length+' / 18':esc(a?.name||'Ajouter')}</small></span></button>`;
          }).join('')}</div>
          <textarea data-field="scene" maxlength="2500" aria-label="Scène" placeholder="Décris la scène, le mouvement et la lumière…">${esc(d.scene)}</textarea>
          <textarea data-field="script" maxlength="1200" aria-label="Dialogue" placeholder="Texte à prononcer, mot pour mot…">${esc(d.script)}</textarea>
          <div class="mu-camera"><label>${sym('video')}<select data-field="camera" aria-label="Cadrage">${options(['Libre','Face caméra','Plan fixe','Caméra à la main','Zoom lent'],d.camera)}</select></label>
          <label>Son <input data-field="sound" type="checkbox" role="switch" ${d.sound?'checked':''}></label></div>
        </div>
      </div>
      <button class="mu-row" data-mu="output" aria-expanded="${openOutput}"><i>${sym('sliders')}</i><span><small>Sortie</small>${d.ratio} &nbsp;|&nbsp; 720p &nbsp;|&nbsp; ${d.duration} s</span>${sym(openOutput?'chevron-down':'chevron-right')}</button>
      ${openOutput?`<div class="mu-options"><label>Format<select data-field="ratio">${options(['9:16','16:9','1:1','4:3','3:4','21:9'],d.ratio)}</select></label><label>Durée en secondes<select data-field="duration">${options(Array.from({length:27},(_,i)=>i+4),d.duration)}</select></label></div>`:''}
      <footer><div class="mu-step"><button data-mu="less" aria-label="Retirer une seconde" ${d.duration===4?'disabled':''}>−</button>${d.duration} s<button data-mu="more" aria-label="Ajouter une seconde" ${d.duration===30?'disabled':''}>+</button></div>
      <button class="mu-primary" data-mu="review" ${busy?'disabled':''}>${sym('spark')}${busy?'Envoi…':'Générer · ≈ '+price(d)}</button></footer>`;
    }
    function plugins(){
      return `<div class="mu-info"><i>${mark}</i><h2>ArgoLink</h2><p>${connected?'Clé enregistrée sur ce Mac.':'Utilise ta clé personnelle pour Muse Video 2.'}</p>
      <button class="mu-primary" data-mu="${ready?'connect':'retry'}" ${busy||loading?'disabled':''}>${busy?'Vérification…':!ready?'Reconnecter le Mac':connected?'Remplacer la clé':'Connecter ma clé'}</button>
      ${connected?'<button data-mu="disconnect">Déconnecter ArgoLink</button>':''}
      <p>Ouvre <strong>Création Shopway.command</strong> sur le Mac. La saisie se fait dans une fenêtre macOS. Seul le solde est consulté pour vérifier la clé.</p>
      <button data-mu="models" class="mu-generate">Catalogue des modèles</button><p>Une clé standard donne accès aux différentes familles de modèles. Le prix dépend du modèle sélectionné.</p>
      <a href="https://argolink.io/fr/models/muse-video-2" target="_blank" rel="noreferrer">Voir le tarif ArgoLink ↗</a></div>`;
    }
    function reference(){
      const voice=tool==='voice';
      const copy={portrait:'Choisis un portrait net de face. Le visage sélectionné reste associé à ce profil.',room:'Enregistre une photo de ta chambre pour retrouver les mêmes meubles et la même lumière.',voice:'Choisis une voix autorisée, claire et sans musique. Muse s’en inspire sans garantir un timbre identique. Une image est nécessaire.',images:'Ajoute des références pour les vêtements, les accessoires ou le style du plan.'};
      return `<div class="mu-info"><i>${sym(tools[tool][1])}</i><h2>${labels[tool]} · ${esc(name)}</h2><p>${copy[tool]}</p>
      ${['images','voice'].includes(tool)?`<button class="mu-generate" data-mu="models">${sym('spark')} Générer ${voice?'un audio':'une image'}</button>`:''}
      <label class="mu-drop">${sym('upload')}${busy?'Import…':'Importer sur le Mac'}<small>${voice?'MP3 ou WAV · 15 Mo':'JPEG ou PNG · 20 Mo'}</small>
      <input type="file" aria-label="Importer ${labels[tool]}" accept="${voice?'audio/mpeg,audio/wav,.wav,.mp3':'image/png,image/jpeg'}" ${busy||!ready?'disabled':''}></label>
      ${tool==='room'&&scenes.length?`<label>Décors existants<select data-scene-copy><option value="">Choisir…</option>${scenes.map(a=>`<option value="${a.id}">${esc(a.name)}</option>`).join('')}</select></label>`:''}
      <button class="mu-primary" data-tool="video">Retour à la vidéo ${sym('chevron-right')}</button></div>`;
    }
    function gallery(){
      const refs=!!labels[tool];
      const list=(refs?assets.filter(a=>a.kind===tool):jobs.filter(j=>filter==='all'||j.status===filter))
        .filter(a=>[a.name,a.model,a.draft?.scene,a.draft?.script].join(' ').toLowerCase().includes(search.toLowerCase()));
      const status={pending:'En cours',sending:'Envoi à vérifier',unknown:'Vérifie la console ArgoLink avant de relancer',failed:'Échec',expired:'Expirée',done:'Terminée'};
      if(!list.length)return `<div class="mu-empty"><div><i></i><i>${sym(refs?tools[tool][1]:'play')}</i><i></i></div>
        <b>${search||filter!=='all'?'Aucun résultat':refs?'Aucune référence':'Ta galerie'}</b>
        <p>${refs?'Importe un fichier pour commencer.':who==='self'?'Tes créations apparaîtront ici.':'Les créations de '+esc(name)+' apparaîtront ici.'}</p>
        ${!refs&&!search&&filter==='all'?`<button data-tool="portrait">${sym('plus')} Choisir un portrait</button>`:''}</div>`;
      return `<div class="mu-grid">${list.map(a=>refs?`<article class="mu-card" data-chosen="${selected(a)}">
          ${a.kind==='voice'?`<audio controls data-media="${a.id}"></audio>`:`<button data-select="${a.id}">${thumb(a)}</button>`}
          <b>${esc(a.name)}</b><div><button data-select="${a.id}">${selected(a)?sym('check')+' Retirer':'Utiliser'}</button><button data-delete="${a.id}" title="Supprimer du Mac">${sym('trash')}</button></div>
        </article>`:`<article class="mu-card">
          ${a.status==='done'?result(a):`<div class="mu-status">${sym('video')}${status[a.status]}</div>`}
          <b>${esc(a.draft.scene||a.draft.script)}</b>
          <small>${esc(a.name||'Muse Video 2')} · ${new Date(a.at).toLocaleDateString('fr-FR')}${a.draft.duration?' · '+a.draft.duration+' s':''} ${esc(a.draft.ratio||'')}</small>
          ${a.status==='done'&&['image/jpeg','image/png'].includes(a.mime)?`<div><button data-attach="portrait" data-id="${a.id}">+ Portrait</button><button data-attach="room" data-id="${a.id}">+ Décor</button></div>`:''}
          <div><button data-reuse="${a.id}">${sym('repeat')} Reprendre</button>${a.status==='done'&&a.category!=='chat'?`<a download="Shopway-${a.id}.${suffix(a)}" title="Télécharger">${sym('download')}</a>`:''}</div>
        </article>`).join('')}</div>`;
    }
    function render(){
      if(!active())return;
      const refs=!!labels[tool];
      shell.innerHTML=`<div class="mu-left">
        <nav>${['video','images','voice','portrait','room'].map(toolBtn).join('')}</nav>
        ${tool==='video'?(current?composer():video()):refs?reference():plugins()}</div>
        <div class="mu-right">
          <div class="mu-toolbar">${pick()}
          <button data-mu="models" class="mu-library">${sym('grid')}Modèles</button>
          ${refs?'':`<select aria-label="Filtrer les créations" data-filter><option value="all">Toutes</option><option value="pending">En cours</option><option value="done">Terminées</option><option value="failed">Échecs</option></select>`}
          <label>${sym('search')}<input type="search" aria-label="Rechercher dans la galerie" placeholder="Rechercher" value="${esc(search)}"></label></div>
          <div class="mu-notice" role="status">${sym('help')}<span>${loading?'Connexion au Mac…':error?esc(error):connected?'ArgoLink connecté · Fichiers sur ce Mac':'Connecte ta clé ArgoLink sur le Mac.'}</span>
          <button data-mu="${error?'retry':'plugins'}">${error?'Réessayer':connected?'Gérer':'Connecter'}</button></div>
          <div class="mu-gallery">${gallery()}</div>
        </div>`;
      if(find('[data-filter]'))find('[data-filter]').value=filter;
      previews();
    }
    function show(k){
      if(busy)return;
      tool=k;filter='all';search='';
      render();
    }
    function toggle(a){
      if(a.kind==='images'){
        if(!selected(a)&&d.images.length>=18)return toast('18 images complémentaires maximum.');
        d.images=selected(a)?d.images.filter(k=>k!==a.id):[...d.images,a.id];
      }else{
        d[a.kind]=selected(a)?null:a.id;
        if(d.voice)d.sound=true;
      }
      changed();
      render();
    }
    async function poll(){
      if(!active()||!connected)return;
      const waiting=jobs.filter(j=>j.status==='pending');
      if(!waiting.length)return;
      try{
        for(const j of waiting){
          const update=await mac('Poll',j.id);
          if(!active())return;
          if(update.status!==j.status){
            Object.assign(j,update);
            find('.mu-gallery').innerHTML=gallery();previews();
          }
        }
      }catch(e){if(active()){toast(e.message,'error');timer=setTimeout(poll,30000);}return;}
      if(active())timer=setTimeout(poll,12000);
    }
    async function load(){
      clearTimeout(timer);
      loading=true;error='';render();
      await save();
      try{
        const r=await mac('State');
        if(!Array.isArray(r.assets))throw Error('Relance Création Shopway.command pour mettre à jour le moteur.');
        ready=true;connected=r.configured;assets=r.assets;jobs=r.jobs;scenes=r.scenes||[];
        if(!dirty)d=r.draft||empty();
        else await save();
        timer=setTimeout(poll,12000);
      }catch(e){ready=false;connected=false;error=e.message.replace('npm run studio','Création Shopway.command');}
      loading=false;render();
    }
    async function run(fn){
      if(busy)return;
      busy=true;render();
      try{await fn();}
      catch(e){if(active())toast(e.message,'error');}
      finally{busy=false;render();}
    }
    async function upload(f){
      if(!f||!ready||busy)return;
      const kind=tool;
      if(f.size>(kind==='voice'?15000000:20971520))return toast('Fichier trop volumineux.','error');
      if(kind==='images'&&d.images.length>=18)return toast('Retire d’abord une image.');
      await run(async()=>{
        const a=await mac('Add','',f,{kind,name:f.name.slice(0,120)});
        assets.unshift(a);
        if(active()){toggle(a);await save();}
      });
    }
    root.ondragover=e=>{if(labels[tool])e.preventDefault();};
    root.ondrop=e=>{e.preventDefault();if(labels[tool])upload(e.dataTransfer.files[0]);};
    root.oninput=e=>{
      const el=e.target;
      if(dialog.contains(el))return;
      if(el.dataset.field==='other'){other.prompt=el.value;return;}
      if(el.type==='search'){
        search=el.value;find('.mu-gallery').innerHTML=gallery();previews();
      }else if(el.tagName==='TEXTAREA'){
        d[el.dataset.field]=el.value;changed();
      }
    };
    root.onchange=e=>{
      const el=e.target,k=el.dataset.field;
      if(el.hasAttribute('data-scene-copy')&&el.value){
        const scene=scenes.find(a=>a.id===el.value);
        return run(async()=>{
          const a=await mac('Copy',scene.id);
          assets.unshift(a);
          if(active()){toggle(a);await save();}
        });
      }
      if(el.type==='file')return upload(el.files[0]);
      if(el.hasAttribute('data-filter')){filter=el.value;render();return;}
      if(!k||el.tagName==='TEXTAREA')return;
      if(k==='format'||k==='seconds'){
        if(k==='format')other.ratio=el.value;else other.duration=Number(el.value);
        render();return;
      }
      d[k]=k==='duration'?Number(el.value):k==='sound'?el.checked:el.value;
      changed();render();
    };
    function review(){
      if(!connected)return show('plugins');
      if(!d.scene.trim()&&!d.script.trim()){find('textarea').focus();return toast('Décris la scène ou ajoute un dialogue.');}
      if(d.voice&&!d.portrait&&!d.room&&!d.images.length)return toast('Ajoute une image avec la voix.');
      if(!d.sound&&(d.script.trim()||d.voice))return toast('Active le son pour le dialogue ou la voix.');
      const snapshot=structuredClone(d),key=crypto.randomUUID();
      dialog.innerHTML=`<form method="dialog"><h2>Confirmer la génération</h2>
      <p>${esc(name)} · Muse Video 2 (muse-video-2) · ${d.duration} s · ${d.ratio} · 720p</p>
      <p>${esc(assets.filter(selected).map(a=>a.name).join(' · ')||'Sans référence')}</p>
      <p>Le texte et ces fichiers seront envoyés à ArgoLink. Les liens des fichiers et du résultat sont accessibles pendant 7 jours à quiconque les possède.</p>
      <label><input type="checkbox" required> Je dispose des droits sur ces références et j’autorise cette dépense estimée à ${price(d)}.</label>
      <div><button formnovalidate value="cancel">Annuler</button><button class="mu-primary" value="ok">Générer · ≈ ${price(d)}</button></div></form>`;
      dialog.returnValue='';
      dialog.onclose=()=>{
        if(dialog.returnValue!=='ok'||!active())return;
        run(async()=>{
          await save();
          try{
            const j=await mac('Generate',key,{confirmed:true,draft:snapshot});
            jobs.unshift(j);search='';filter='all';clearTimeout(timer);
            if(active())timer=setTimeout(poll,12000);
          }catch(e){if(active())await load();throw e;}
        });
      };
      dialog.showModal();
    }
    root.onclick=e=>{
      const b=e.target.closest('button');
      if(!b||dialog.contains(b))return;
      const {mu,tool:k,select,delete:remove,reuse}=b.dataset;
      if(k){
        if(!busy&&k==='video'&&b.closest('.mu-left nav,.mu-picker,.mu-info')&&current?.category!=='video')current=null;
        return show(k);
      }
      if(busy)return;
      if(b.dataset.attach)return run(async()=>{
        const kind=b.dataset.attach;
        const j=jobs.find(x=>x.id===b.dataset.id);
        const blob=await mac('Movie',j.id);
        if(blob.size>20*1024**2)throw Error('Image de plus de 20 Mo. Réduis-la avant import.');
        const a=await mac('Add','',blob,{kind,name:j.name+' · '+new Date(j.at).toLocaleString('fr-FR')});
        assets.unshift(a);
        if(active()){
          current=null;tool='video';toggle(a);await save();
          toast('Référence ajoutée à Muse Video 2.');
        }
      });
      if(select)return toggle(asset(select));
      if(remove&&confirm('Supprimer ce fichier du Mac pour ce profil ?'))return run(async()=>{
        await save();
        await mac('Delete',remove);
        const a=asset(remove);
        if(selected(a))toggle(a);
        assets=assets.filter(x=>x!==a);
        if(urls.has(remove)){URL.revokeObjectURL(urls.get(remove));urls.delete(remove);}
      });
      if(reuse){
        const job=jobs.find(j=>j.id===reuse);
        if(job.model&&job.model!=='muse-video-2')return picker(job.category,false,job);
        current=null;
        const copy=structuredClone(job.draft);
        if([copy.room,copy.voice,copy.portrait,...copy.images].some(k=>k&&!asset(k)))return toast('Certaines références ont été supprimées.');
        d=copy;changed();return show('video');
      }
      if(mu==='tools'){
        const el=find('.mu-picker');
        el.hidden=!el.hidden;b.setAttribute('aria-expanded',String(!el.hidden));return;
      }
      if(mu==='models')return picker(tool==='images'?'image':tool==='voice'?'audio':current?.category||'video');
      if(mu==='other')return confirmOther();
      if(mu==='plugins')return show('plugins');
      if(mu==='retry')return load();
      if(mu==='connect')return run(async()=>{
        await mac('Key');connected=true;toast('Clé vérifiée sur le Mac.');tool='video';
        clearTimeout(timer);timer=setTimeout(poll,12000);
      });
      if(mu==='disconnect'&&confirm('Retirer la clé ArgoLink du Mac pour tous les profils de cet espace ?'))return run(async()=>{
        await mac('Disconnect');connected=false;
      });
      if(mu==='review')return review();
      if(mu==='mode'){
        dialog.innerHTML=`<form method="dialog"><h2>Mode vidéo</h2>
          <button value="text">Texte seul</button>
          <button value="portrait">Avec un avatar</button>
          <button value="images">Avec des images</button>
          <button value="cancel">Annuler</button></form>`;
        dialog.returnValue='';
        dialog.onclose=()=>{
          if(dialog.returnValue==='text'){Object.assign(d,{portrait:null,voice:null,room:null,images:[]});changed();render();}
          else if(['portrait','images'].includes(dialog.returnValue))show(dialog.returnValue);
        };
        return dialog.showModal();
      }
      if(mu==='output')openOutput=!openOutput;
      if(mu==='more'||mu==='less'){d.duration+=mu==='more'?1:-1;changed();}
      if(mu==='clear'){d.scene=d.script='';changed();}
      render();
    };
    load();
  }
  return {page,mount,stop:()=>stop()};
};
