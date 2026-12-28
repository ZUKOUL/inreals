'use strict';
window.shopwayCreation=function({library,icon,esc,toast}){
  const tools={
    video:['Vidéo','video'], images:['Image','media'], room:['Décor','world'],
    portrait:['Personnage','users'], voice:['Audio','audio'], plugins:['Plugins','link']
  };
  const labels={portrait:'Personnage',room:'Décor',voice:'Voix',images:'Images'};
  const paths={
    heart:'M12 21 3 12C-2 5 7 0 12 6C17 0 26 5 21 12Z',
    cross:'M5 5l14 14M19 5 5 19',
    video:'M3 8a3 3 0 0 1 3-3h7a3 3 0 0 1 3 3v8a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3z M16 10l5-3v10l-5-3',
    audio:'M3 10v4m4-8v12m5-15v18m5-14v10m4-8v6',
    world:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M3 12h18M12 3q-8 9 0 18 8-9 0-18',
    sliders:'M3 6h3m5 0h10M3 12h10m5 0h3M3 18h5m5 0h8M11 6a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0M18 12a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0M13 18a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0',
    expand:'M9 4H4v5m11-5h5v5M4 15v5h5m6 0h5v-5',
    trash:'M3 6h18M6 6l1 14h10l1-14M9 6V3h6v3m-5 4v6m4-6v6'
  };
  const sym=k=>paths[k]?`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${paths[k]}"/></svg>`:icon(k);
  const mark=`<svg class="mu-meta" viewBox="0 0 44 30" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="4.6" d="M22 14C17 6 14 3 10 4 3 5-2 26 7 26 14 27 19 10 28 5 36-1 46 25 36 26 30 27 26 20 22 14Z"/></svg>`;
  const price=d=>window.shopwayEuro(d.duration*.00756);
  const empty=()=>({portrait:null,voice:null,room:null,images:[],scene:'',script:'',ratio:'9:16',camera:'Face caméra',duration:5,sound:true});
  const page=()=>'<section class="mu" aria-label="Création IA"><div class="mu-shell"></div><dialog class="mu-dialog"></dialog></section>';
  const pendingWrites=new Map();
  let stop=()=>{};
  function mount(){
    stop();
    const root=document.querySelector('.mu');
    if(!root)return;
    const who='self';
    const find=q=>root.querySelector(q);
    const dialog=find('dialog'),shell=find('.mu-shell');
    const active=()=>root.isConnected;
    let tool='video',d=empty(),assets=[],jobs=[],scenes=[],connected=false,ready=false,loading=true,error='',busy=false;
    let search='',filter='all',timer,saveTimer,dirty=false;
    const urls=new Map(),fetching=new Map(),movies=new Map();
    const mac=(op,id='',data={},extra={})=>library.mac('muse'+op,who,id,data,extra);
    const asset=k=>assets.find(a=>a.id===k);
    const selected=a=>a.kind==='images'?working().images.includes(a.id):working()[a.kind]===a.id;
    let promptBytes=null;
    function countPrompt(){
      const field=find('[data-bytes]');
      if(!field)return;
      const bytes=promptBytes??new TextEncoder().encode(d.scene+d.script).length;
      field.hidden=bytes<2000;
      field.classList.toggle('mu-over',bytes>40000);
      field.textContent=(promptBytes===null?'Texte':'Prompt complet')+' · '+bytes.toLocaleString('fr-FR')+' / 40 000 octets'+(bytes>40000?' · Trop long pour Muse, texte conservé':'');
    }
    function save(){
      clearTimeout(saveTimer);
      if(!ready||!dirty)return pendingWrites.get(who);
      dirty=false;
      const snapshot=structuredClone(d);
      const next=Promise.resolve(pendingWrites.get(who)).then(()=>mac('Save','',snapshot)).then(r=>{
        if(!active()||dirty||pendingWrites.get(who)!==next)return;
        promptBytes=r.bytes??null;countPrompt();
      }).catch(e=>{
        if(active()){dirty=true;toast('Brouillon non enregistré. '+e.message,'error');}
      });
      pendingWrites.set(who,next);
      return next;
    }
    function changed(){
      dirty=true;
      promptBytes=null;countPrompt();
      clearTimeout(saveTimer);
      saveTimer=setTimeout(save,400);
    }
    function onKey(e){if(e.key==='Escape')closeTools();}
    function closeTools(){
      const el=find('.mu-picker');
      if(el&&!el.hidden){
        const trigger=find('[data-mu=tools]');
        if(el.contains(document.activeElement))trigger.focus();
        el.hidden=true;trigger.setAttribute('aria-expanded','false');
      }
    }
    document.addEventListener('keydown',onKey);
    const outside=e=>{if(menu&&!e.target.closest('.mu-mentions'))hideMenu();if(!e.target.closest('.mu-launch'))closeTools();};
    document.addEventListener('pointerdown',outside);
    let disposeDialog=()=>{};
    stop=()=>{
      find('.mu-viewer[open]')?.close();
      disposeDialog();
      document.removeEventListener('keydown',onKey);
      document.removeEventListener('pointerdown',outside);
      save();
      clearInterval(clock);clearTimeout(timer);
      urls.forEach(url=>URL.revokeObjectURL(url));
      urls.clear();movies.clear();
    };
    async function movie(id){
      if(movies.has(id))return movies.get(id);
      if(!fetching.has(id))fetching.set(id,mac('Movie',id).finally(()=>fetching.delete(id)));
      const blob=await fetching.get(id);
      if(active())movies.set(id,blob);
      return blob;
    }
    function bindVideoPreview(video){
      const area=video.closest('.mu-open');
      function play(){
        if(!active()||!video.isConnected||dialog.open)return;
        video.muted=true;
        video.loop=true;
        // Une sortie rapide peut interrompre play() avant le décodage.
        video.play().catch(()=>{});
      }
      area.onpointerenter=e=>{if(e.pointerType!=='touch')play();};
      area.onpointerleave=area.onpointercancel=()=>video.pause();
      // Le curseur peut déjà être là quand le fichier arrive du Mac.
      if(matchMedia('(hover: hover)').matches&&area.matches(':hover'))play();
    }
    const mediaSeconds=new Map();
    async function media(node){
      const id=node.dataset.media;
      if(!urls.has(id)){
        const isJob=node.hasAttribute('data-job');
        if(!isJob&&!fetching.has(id))fetching.set(id,mac('Asset',id).finally(()=>fetching.delete(id)));
        const blob=await (isJob?movie(id):fetching.get(id));
        if(!active()||!node.isConnected)return;
        if(!urls.has(id))urls.set(id,URL.createObjectURL(blob));
      }
      if(node.matches('.mu-film-list video,.mu-film-list audio'))node.onloadedmetadata=()=>{if(Number.isFinite(node.duration))mediaSeconds.set(id,node.duration);};
      if(node.matches('.mu-shot video'))node.onloadedmetadata=()=>{
        const duration=node.parentElement.querySelector('[data-duration]');
        if(duration&&Number.isFinite(node.duration))duration.textContent=formatTime(Math.round(node.duration));
        if(duration&&node.videoHeight&&!duration.nextSibling)duration.after(' '+Math.min(node.videoHeight,node.videoWidth)+'p');
      };
      if(node.matches('.mu-shot img[data-job]'))node.onload=()=>{
        const tag=node.parentElement.querySelector('.mu-caption span');
        if(tag&&!tag.textContent.trim())tag.append(node.naturalWidth+'×'+node.naturalHeight);
      };
      node.src=urls.get(id);
      if(node.matches(".mu-shot .mu-open video"))bindVideoPreview(node);
      const dl=node.closest('.mu-card')?.querySelector('[download]');
      if(dl)dl.href=node.src;
    }
    const observer=new IntersectionObserver(entries=>{
      for(const {target,isIntersecting} of entries)if(isIntersecting){
        observer.unobserve(target);
        media(target).catch(()=>target.title='Aperçu indisponible');
      }
    });
    function previews(){syncBar();tick();observer.disconnect();root.querySelectorAll('[data-media]:not([src])').forEach(n=>observer.observe(n));}
    const cleanup=stop;
    stop=()=>{observer.disconnect();cleanup();};
    const toolBtn=k=>`<button data-tool="${k}" aria-pressed="${(tool==='video'&&current?({image:'images',audio:'voice'})[current.category]||'video':tool)===k}">${sym(tools[k][1])}${tools[k][0]}</button>`;
    const pick=()=>`<div class="mu-launch"><button data-mu="tools" aria-controls="mu-tools" aria-expanded="false">${sym('tools')}Outils</button>
      <div class="mu-picker" id="mu-tools" hidden><header><b>Outils</b><button data-mu="close-tools" aria-label="Fermer les outils">${sym('close')}</button></header><div>${Object.keys(tools).map(toolBtn).join('')}</div></div></div>`;
    const categories={video:'Vidéo',image:'Image',audio:'Audio',chat:'Texte'};
    let models=[],current=null,category='video',other={prompt:'',ratio:'9:16',duration:5};
    const amount=n=>window.shopwayEuro(n);
    function quote(m){
      if(m.rate==null)return 'Tarif variable · '+amount(m.input||0)+' en entrée et '+amount(m.output||0)+' en sortie par million de jetons';
      if(m.category==='audio')return amount(m.rate)+' par seconde de son produite';
      return '≈ '+amount(m.rate*(m.category==='video'?other.duration:1));
    }
    const photo={model:'muse-image-2',scene:'',room:null,portrait:null,images:[],resolution:'',ratio:'9:16',count:1};
    const imageMode=()=>current?.category==='image'&&tool!=='voice';
    const working=()=>imageMode()?photo:d;
    const visuals=()=>[photo.portrait,photo.room,...photo.images].filter(Boolean);

    function selectPhoto(m,draft){
      if(!m.photo)return toast('Relance le moteur de création sur le Mac pour activer le mode Image.');
      if(draft){
        const {portrait=null,room=null,images=[],scene,ratio,resolution,count=1}=draft;
        if([portrait,room,...images].some(k=>k&&!asset(k)))return toast('Certaines références ont été supprimées.');
        Object.assign(photo,{portrait,room,images:[...images],scene,ratio,resolution,count});
      }
      current=m;
      photo.model=m.id;
      photo.quality=m.photo.qualities?.includes(draft?.quality)?draft.quality:m.photo.defaultQuality;
      if(!m.ratios.includes(photo.ratio))photo.ratio=m.ratios[0];
      if(!m.photo.resolutions.includes(photo.resolution))photo.resolution=m.resolution;
      photo.count=Math.min(photo.count,m.photo.maxOutputs);
      show('video');
    }
    function imagePrice(res){
      const tier=current.photo.rates?.[res.toLowerCase()];
      return tier??(res===current.resolution?current.rate:null);
    }
    function outputSummary(){
      if(!imageMode())return d.ratio+'  |  720p  |  '+d.duration+' s';
      const size=current.photo.pixels?.find(s=>s.aspect_ratio===photo.ratio)?.pixels?.[photo.resolution];
      return [photo.ratio,photo.resolution.toUpperCase(),size?.replace('x',' × ')].filter(Boolean).join('  |  ');
    }
    function outputPrice(){
      if(!imageMode())return '≈ '+price(d);
      const unit=imagePrice(photo.resolution);
      return unit==null?'Tarif variable':'≈ '+amount(unit*photo.count);
    }
    function outputDetails(){
      if(!imageMode())return '720p · '+d.duration+' s';
      const unit=imagePrice(photo.resolution);
      if(unit==null)return `<a href="https://argolink.io/fr/models/${esc(current.id)}" target="_blank" rel="noreferrer">Vérifier le tarif ArgoLink ↗</a>`;
      const same=current.photo.resolutions.filter(r=>imagePrice(r)===unit);
      return (same.length>1?'Même tarif en '+esc(same.map(r=>r.toUpperCase()).join(' et '))+'<br>':'')+photo.count+' × '+amount(unit);
    }
    function outputPanel(){
      const image=imageMode();
      const fields=image?`<label>Format<select data-field="photo-ratio">${options(current.ratios,photo.ratio)}</select></label>
        ${current.photo.qualities?.length?`<label>Qualité<select data-field="photo-quality">${options(current.photo.qualities,photo.quality)}</select></label>`:''}
        <label>Résolution · prix unitaire<select data-field="photo-resolution">${current.photo.resolutions.map(r=>{
          const unit=imagePrice(r);
          return `<option value="${esc(r)}" ${r===photo.resolution?'selected':''}>${esc(r.toUpperCase())} · ${unit==null?'Variable':amount(unit)}</option>`;
        }).join('')}</select></label>`:
        `<label>Format<select data-field="ratio">${options(['9:16','16:9','1:1','4:3','3:4','21:9'],d.ratio)}</select></label>
        <label>Durée en secondes<select data-field="duration">${options(Array.from({length:27},(_,i)=>i+4),d.duration)}</select></label>`;
      return `<button class="mu-row" data-mu="${image?'photo-output':'output'}" popovertarget="mu-output"><i>${sym('sliders')}</i><span><small>Sortie</small><span data-summary>${esc(outputSummary())}</span></span>${sym('chevron-right')}</button>
      <div id="mu-output" popover role="group" aria-label="Sortie">
        <header>Sortie<button popovertarget="mu-output" popovertargetaction="hide" aria-label="Fermer les réglages">×</button></header>
        <div class="mu-options">${fields}</div>
        <div aria-live="polite"><small>${outputDetails()}</small><strong>Total ${outputPrice()}</strong></div>
      </div>`;
    }
    function updateOutput(){
      find('[data-summary]').textContent=outputSummary();
      find('#mu-output small').innerHTML=outputDetails();
      find('#mu-output strong').textContent='Total '+outputPrice();
      const footer=find('.mu-left footer');
      const step=footer.querySelectorAll('.mu-step button');
      if(!imageMode()){
        step[0].nextSibling.textContent=d.duration+' s';
        step[0].disabled=d.duration===4;step[1].disabled=d.duration===30;
      }
      if(!busy)footer.querySelector('[data-estimate]').textContent='Générer · '+outputPrice();
    }
    function photoEditor(){
      const m=current,{maxRefs,maxOutputs}=m.photo;
      const refs=visuals(),over=refs.length>maxRefs;
      const rate=outputPrice();
      const cover=refs.map(asset).find(Boolean);
      return `<button data-mu="models" class="mu-row mu-mode mu-create-image"><i>${cover?thumb(cover):sym('media')}</i><b>Créer une image</b>${sym('chevron-right')}</button>
      ${meta()}
      <div class="mu-editor mu-photo">
        <header><b>Décris ton image</b><button data-mu="clear" title="Effacer le texte">${sym('trash')}</button></header>
        <div class="mu-pad">
          <div class="mu-photo-inputs">
            <div class="mu-photo-drop">
              <label><input type="file" data-photo-files multiple accept="image/jpeg,image/png,image/webp" aria-label="Ajouter des références visuelles" ${busy?'disabled':''}>
                <span class="mu-stack">${photo.images.length?photo.images.slice(0,3).map(k=>thumb(asset(k))).join(''):`<i></i><i></i><i>${sym('plus')}</i>`}</span>
                <span>Références visuelles<small>JPEG, PNG, WebP · 20 Mo</small></span>
                <b>${refs.length}/${maxRefs}</b>
              </label>
              <button data-tool="images" title="Bibliothèque de références" aria-label="Bibliothèque de références">${sym('grid')}</button>
            </div>
            ${refButtons(['portrait','room'])}
            ${imageStrip(photo.images)}
          </div>
          ${sceneField()}
          <div class="mu-camera"><button data-mu="mention">@ Personnage, décor ou image</button><button data-mu="expand" title="Agrandir le champ" aria-label="Agrandir le champ" aria-pressed="false">${sym('expand')}</button></div>
        </div>
      </div>
      ${over?`<p role="alert">Ce modèle accepte ${maxRefs} références, personnage et décor compris. Retire les références en trop.</p>`:''}
      ${outputPanel()}
      <footer><div class="mu-step"><button data-count="-1" aria-label="Une image de moins" ${photo.count<=1?'disabled':''}>−</button>${photo.count} / ${maxOutputs}<button data-count="1" aria-label="Une image de plus" ${photo.count>=maxOutputs?'disabled':''}>+</button></div>
      <button class="mu-primary" type="button" data-mu="photo" ${busy?'disabled':''}>${sym('play')}<span data-estimate>${busy?'Génération…':'Générer · '+rate}</span></button></footer>`;
    }
    async function compatibleImage(file){
      if(file.type==='image/webp'){
        const bitmap=await createImageBitmap(file);
        const canvas=document.createElement('canvas');
        canvas.width=bitmap.width;canvas.height=bitmap.height;
        canvas.getContext('2d').drawImage(bitmap,0,0);bitmap.close();
        file=await new Promise(resolve=>canvas.toBlob(resolve,'image/png'));
        if(!file||file.size>20971520)throw Error('Image trop volumineuse après conversion en PNG.');
      }
      return file;
    }
    async function addPhotos(files){
      if(!files.length||busy||!ready||dialog.open)return;
      const state=working(),video=state===d;
      const limit=video?18:current.photo.maxRefs;
      if((video?d.images.length:visuals().length)+files.length>limit)return toast('Maximum de '+limit+' références avec ce modèle.');
      await run(async()=>{
        for(let file of files){
          if(!active())return;
          if(file.size>20971520)throw Error('Chaque image doit peser au plus 20 Mo.');
          const name=file.name.slice(0,120);
          file=await compatibleImage(file);
          const a=await mac('Add','',file,{kind:'images',name});
          if(!active())return;
          assets.unshift(a);state.images.push(a.id);
          if(video)changed();
        }
        if(tool==='images')finishReference();
      });
    }
    function generatePhoto(){
      if(!connected)return show('plugins');
      if(!photo.scene.trim())return scene().focus();
      const refs=visuals();
      if(refs.length>current.photo.maxRefs)return toast('Retire les références en trop.');
      if(refs.some(k=>!asset(k)))return toast('Référence introuvable. Choisis-la à nouveau.');
      const unlinked=tokens(photo.scene).find(t=>!linked(t));
      if(unlinked)return toast('Vérifie @'+unlinked+'. Un personnage et un décor par image.');
      const {model,scene:prompt,ratio,resolution,count,portrait,room,images}=photo;
      const body={model,prompt,ratio,resolution,count,duration:0,confirmed:true};
      if(photo.quality)body.quality=photo.quality;
      if(refs.length)body.references={portrait,room,images:[...images]};
      submit('Create',crypto.randomUUID(),body,{model,category:'image',name:current.name,draft:structuredClone(photo)});
    }
    function chooseModel(m,draft){
      if(m.category==='image')return selectPhoto(m,draft);
      current=m.id==='muse-video-2'&&!draft?.video?null:m;
      if(current?.videoOptions&&(!draft||draft.video)){
        const modes=m.videoOptions.modes;
        const initial=m.id==='gemini-omni-1.2-flash'?'multimodal_reference':'text';
        if(draft&&!modes.some(x=>x.mode===draft.video.mode)){current=null;return toast('Mode indisponible.');}
        setMode(draft?.video.mode||initial,draft);
        return show('video');
      }
      if(current){
        if(m.voiceRef&&draft&&'portrait' in draft){
          if([draft.portrait,draft.room,draft.voice].some(k=>k&&!asset(k))){
            current=null;return toast('Certaines références ont été supprimées.');
          }
          d.scene=draft.scene;assign('portrait',draft.portrait);d.room=draft.room;
          d.voice=draft.voice||asset(d.portrait)?.voiceId||null;
          if(d.voice)d.sound=true;
          changed();
        }
        const durations=choices(m);
        other={prompt:draft?.scene??other.prompt,ratio:m.ratios.includes(draft?.ratio)?draft.ratio:m.ratios.includes('9:16')?'9:16':m.ratios[0]||'',
          duration:durations.includes(draft?.duration)?draft.duration:durations.includes(5)?5:durations[0]||0};
        if(m.vision||m.audioRefs||m.efforts?.length)other.attachments=structuredClone(draft?.attachments||{images:[],audios:[]});
      }
      show('video');
    }
    const choices=m=>m.min?Array.from({length:Math.floor((m.max-m.min)/m.step)+1},(_,i)=>m.min+i*m.step):[];
    async function picker(cat,refresh=false,reuseJob,openImage=false){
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
      if(openImage){
        if(dialog.open)dialog.close();
        const m=models.find(x=>x.id===photo.model);
        if(m)return selectPhoto(m);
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
          <span>${esc(m.name)}<small>${esc(m.provider)} · ${esc(m.id)}</small></span><small>${categories[m.category]}${m.voiceRef||m.id==='muse-video-2'?' · Voix':''}</small></button>`).join('')||'<p>Aucun modèle trouvé.</p>';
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
    const modeNames={last_frame:'Dernière image',keyframes:'Images clés',text:'Texte vers vidéo',start_image:'Image vers vidéo',first_last_frames:'Première et dernière images',multimodal_reference:'Références combinées',video_edit:'Modifier une vidéo',video_extend:'Prolonger une vidéo'};
    const slots={images:['Images','image/jpeg,image/png','images'],videos:['Vidéos','video/mp4,video/quicktime','clip'],audios:['Audios','audio/mpeg,audio/wav','voice']};
    const film=()=>tool==='video'&&current?.videoOptions&&other.video;
    const extra=()=>tool==='video'&&current&&['chat','audio'].includes(current.category)&&other.attachments;
    const modeInfo=()=>extra()?{mode:'media',max_images:current.vision?20:0,max_audios:current.audioRefs||0}:current.videoOptions.modes.find(x=>x.mode===other.video.mode);
    const slotLimit=(mode,k)=>k==='images'&&mode.unbounded_images?Infinity:mode['max_'+k]||0;
    const slotIds=k=>(extra()||other.video)[k]||[];
    function setMode(name,draft){
      const o=current.videoOptions,mode=o.modes.find(x=>x.mode===name)||o.modes[0];
      const v=draft?.video||{mode:mode.mode,images:[],videos:[],audios:[],sound:true};
      const duration=draft?.duration||other.duration||o.duration;
      other={video:structuredClone(v),prompt:draft?.scene??other.prompt,
        ratio:mode.aspect_ratios?.includes(draft?.ratio||other.ratio)?draft?.ratio||other.ratio:mode.default_aspect_ratio||mode.aspect_ratios?.[0]||'',
        duration:mode.min_duration?(duration>=mode.min_duration&&duration<=mode.max_duration&&!((duration-mode.min_duration)%(mode.duration_step||1))?duration:mode.min_duration):0,
        resolution:draft?.resolution||current.resolution};
    }
    function availableMedia(slot){
      const types=slots[slot][1].split(',');
      return [...jobs.filter(j=>j.status==='done'),...assets].filter(a=>types.includes(a.mime));
    }
    const filmTags={images:'img',videos:'video',audios:'audio'};
    const acceptsPerson=mode=>['multimodal_reference','video_edit'].includes(mode.mode)&&slotLimit(mode,'images')>0;
    function filmPhotos(person){
      if(!person)return [];
      const v=other.video,mode=modeInfo();
      const spare=Math.min(slotLimit(mode,'images')-v.images.length,
        (mode.max_assets??Infinity)-v.images.length-v.videos.length-v.audios.length);
      return [person.id,...(person.angles||[])].filter(id=>!v.images.includes(id)).slice(0,Math.max(0,spare));
    }
    function filmPerson(mode){
      if(!acceptsPerson(mode))return '';
      const person=asset(other.video.person),photos=filmPhotos(person);
      return `<section class="mu-film-slot"><div><b>${sym('users')}Personnage</b>
        <select data-person aria-label="Personnage de référence"><option value="">Aucun</option>
        ${assets.filter(a=>a.kind==='portrait').map(a=>`<option value="${a.id}" ${person===a?'selected':''}>${esc(a.name)}</option>`).join('')}</select></div>
        ${person?`<div class="mu-film-list"><span>${thumb(person)}<button data-clear-person aria-label="Retirer le personnage">×</button></span>
        <small>@${esc(person.tag)} · ${photos.length} / ${1+(person.angles?.length||0)} photos${photos.length?'':' · Libère une place dans les images'}</small></div>`:''}</section>`;
    }
    function filmReferences(){
      const v=other.video,rows=[];
      for(const slot of Object.keys(slots))v[slot].forEach((id,i)=>{
        const n=i+1;
        const label={images:'Image',videos:'Vidéo',audios:'Audio'}[slot];
        const target=current.id==='muse-video-2'?'@'+(slot==='videos'?'Video':label)+' '+n:label+' '+n;
        rows.push({tag:filmTags[slot]+n,target,slot,id,label:label+' '+n});
      });
      if(acceptsPerson(modeInfo()))for(const a of assets.filter(a=>a.kind==='portrait'&&a.tag)){
        rows.push({tag:a.tag,person:a,label:a.name});
      }
      return rows;
    }
    function suggestFilm(el){
      hideMenu();
      const end=el.selectionStart;
      const match=el.value.slice(0,end).match(/(?<![\p{L}\p{N}_])@([\p{L}\p{M}\p{N}_-]*)$/u);
      if(!match||end!==el.selectionEnd)return;
      const query=match[1].toLowerCase();
      const rows=filmReferences().filter(r=>(r.tag+' '+r.label).toLowerCase().includes(query));
      menu={filmRows:rows,start:match.index,end,index:0};
      el.insertAdjacentHTML('afterend',`<aside class="mu-mentions mu-above"><div class="mu-options-list" role="listbox">${rows.map((r,i)=>
        `<button role="option" data-choice="${i}"><i>${r.person?thumb(r.person):r.slot==='images'?`<img data-media="${r.id}" ${asset(r.id)?'':'data-job'} alt="">`:sym(r.slot==='videos'?'video':'audio')}</i><span>@${esc(r.tag)} · ${esc(r.label)}</span></button>`).join('')||'<small>Ajoute une référence compatible avec ce mode.</small>'}</div></aside>`);
      highlight();previews();
    }
    function setFilmPerson(person){
      const old=asset(other.video.person);
      if(old)other.prompt=other.prompt.replace(tagPattern,(raw,key)=>key.toLowerCase()===old.tag.toLowerCase()?(person?fullTag(person):''):raw);
      other.video.person=person?.id;
    }
    function prepareFilm(body){
      const v=body.video,person=asset(v.person),photos=filmPhotos(person);
      if(v.person&&(!person||!photos.length||!photos.includes(person.id)))return 'Vérifie le personnage et libère une place pour son portrait.';
      delete v.person;
      const rows=filmReferences().filter(r=>!r.person);
      const targets=new Map(rows.map(r=>[r.tag,r.target]));
      if(person){
        const labels=photos.map((_,i)=>(current.id==='muse-video-2'?'@Image ':'Image ')+(v.images.length+i+1));
        targets.set(person.tag.toLowerCase(),'le personnage de '+labels[0]);
        v.images.push(...photos);
        body.prompt+='\nConserve l’identité et les traits du même personnage représenté sur '+labels.join(', ')+'.';
      }
      let error='';
      body.prompt=body.prompt.replace(tagPattern,(raw,key)=>{
        const tag=key.toLowerCase();
        if(targets.has(tag))return targets.get(tag);
        if(/^(img|video|audio)\d+$/.test(tag)||assets.some(a=>a.kind==='portrait'&&a.tag?.toLowerCase()===tag))error='Référence absente ou incompatible : '+raw;
        return raw;
      });
      return error;
    }
    function filmSlot(slot,mode){
      const limit=slotLimit(mode,slot);
      if(!limit)return '';
      const [label,accept]=slots[slot],ids=slotIds(slot),pool=availableMedia(slot);
      const source=slot==='videos'&&mode.mode.startsWith('video_');
      const info=mode[slot==='videos'?'reference_video':slot==='audios'?'reference_audio':''];
      const hint=info?.min_seconds?' · '+info.min_seconds+'–'+info.max_seconds+' s'+(limit>1&&info.total_seconds?' · cumul '+info.total_seconds+' s':''):'';
      const total=Object.keys(slots).reduce((n,k)=>n+slotIds(k).length,0);
      const full=ids.length>=limit||total>=mode.max_assets;
      return `<section class="mu-film-slot" data-slot="${slot}"><div><b>${sym(slot==='images'?'media':slot==='videos'?'video':'audio')}${source?'Vidéo source':label}</b><small>${ids.length}${Number.isFinite(limit)?' / '+limit:''}${hint}</small></div>
        ${ids.length?`<div class="mu-film-list">${ids.map((id,i)=>{
          const a=pool.find(x=>x.id===id);
          const title=mode.mode==='first_last_frames'?(i?'Fin':'Début'):source&&!i?'Source':label.slice(0,-1)+' '+(i+1);
          const attrs=`data-media="${id}" ${a?.status?'data-job':''}`;
          return `<span>${!a?'Absent':slot==='images'?`<img ${attrs} alt="">`:slot==='videos'?`<video muted playsinline preload="metadata" ${attrs}></video>`:`<audio controls preload="metadata" ${attrs}></audio>`}<small>${film()?'@'+filmTags[slot]+(i+1):title}</small><button type="button" aria-label="Retirer ${title}" data-film-remove="${slot}" data-at="${i}">×</button></span>`;
        }).join('')}</div>`:''}
        ${full?'':`<div><label>${sym('plus')} Importer<input type="file" data-film-file="${slot}" accept="${accept}" ${limit>1?'multiple':''} ${busy?'disabled':''}></label>
        <select data-film-pick="${slot}" aria-label="${label} de la bibliothèque" ${busy?'disabled':''}><option value="">Bibliothèque</option>${pool.filter(x=>!ids.includes(x.id)).map(a=>`<option value="${a.id}">${esc((a.draft?.scene||a.name||label).slice(0,55))} · ${new Date(a.at).toLocaleString('fr-FR')}</option>`).join('')}</select></div>`}
      </section>`;
    }
    function filmEditor(){
      const m=current,o=m.videoOptions,v=other.video,mode=modeInfo();
      const durations=choices({min:mode.min_duration,max:mode.max_duration,step:mode.duration_step||1});
      const rate=o.rates[other.resolution]??m.rate;
      const variable=v.videos.length&&m.id!=='gemini-omni-1.2-flash';
      const resolutions=[...new Set([m.resolution,...Object.keys(o.rates)])].filter(r=>!o.grok||r!=='1080p'||['text','start_image'].includes(v.mode));
      const cost=rate!=null&&other.duration&&!variable?'≈ '+amount(rate*other.duration):'Tarif variable';
      const select=(label,key,list)=>`<label>${label}<select data-film="${key}">${options(list,other[key])}</select></label>`;
      return `${meta()}<div class="mu-film">
        <label>Mode<select data-film="mode">${o.modes.map(x=>`<option value="${x.mode}" ${x===mode?'selected':''}>${modeNames[x.mode]}</option>`).join('')}${m.voiceRef||m.id==='muse-video-2'?'<option value="classic">Éditeur de personnage et voix</option>':''}</select></label>
        ${filmPerson(mode)}
        ${Object.keys(slots).map(k=>filmSlot(k,mode)).join('')}
        ${o.grok&&v.mode==='multimodal_reference'?`<label>Voix prédéfinies<input data-voices placeholder="Identifiants, ex. eve" value="${esc((v.voices||[]).join(', '))}"></label><small>Trois voix maximum. Indique &lt;IMAGE_0&gt; ou &lt;AUDIO_0&gt; dans le prompt.</small>`:''}
        ${v.mode==='keyframes'?v.images.map((_,i)=>`<label>Image ${i+1} · seconde<input type="number" step="0.1" data-time-index="${i}" value="${v.times?.[i]??''}"></label>`).join(''):''}
        ${v.mode==='video_edit'&&!mode.max_images&&o.modes.some(x=>x.max_images&&x.max_videos)?'<small>Pour associer une image à la vidéo, choisis « Références combinées ».</small>':''}
        </div><div class="mu-editor"><header><b>Décris ta vidéo</b></header><div class="mu-pad" style="position:relative"><textarea data-field="other" aria-label="Prompt" placeholder="Décris la scène · @ pour mentionner une référence…">${esc(other.prompt)}</textarea></div></div>
        <div class="mu-film mu-film-output">
        ${mode.aspect_ratios?.length&&!(o.grok&&['start_image','first_last_frames'].includes(v.mode))?select('Format','ratio',mode.aspect_ratios):''}
        ${durations.length?select('Secondes','duration',durations):'<small>Durée de la source</small>'}
        ${select('Résolution','resolution',resolutions)}
        ${o.audio==='switch'?`<label>Son<input type="checkbox" data-film="sound" ${v.sound?'checked':''}></label>`:o.audio==='always'?'<small>Son inclus</small>':''}
        ${o.seed?`<label>Graine<input data-film="seed" type="number" min="0" max="4294967295" value="${v.seed??''}"></label>`:''}</div>
        ${variable||!other.duration?`<small>La facturation dépend des durées. <a target="_blank" rel="noreferrer" href="https://argolink.io/en/models/${esc(m.id)}">Voir le tarif ArgoLink</a></small>`:''}
        <footer><button class="mu-primary" data-mu="film" ${busy?'disabled':''}>${sym('play')} ${busy?'Envoi…':'Générer · '+cost}</button></footer>`;
    }
    function addFilm(slot,entries){
      if(!(film()||extra())||busy||!entries.length)return;
      const mode=modeInfo(),ids=slotIds(slot);
      const total=Object.keys(slots).reduce((n,k)=>n+slotIds(k).length,0);
      if(ids.length+entries.length>slotLimit(mode,slot)||total+entries.length>mode.max_assets)return toast('Limite de références atteinte pour ce mode.');
      run(async()=>{
        for(const entry of entries){
          let a=entry;
          if(entry instanceof Blob){
            if(slot==='audios'&&current.audioRefs&&entry.size>10000000)throw Error('Audio limité à 10 Mo.');
            if(slot==='videos'&&entry.size>100*1024**2)throw Error('Vidéo limitée à 100 Mo.');
            const file=slot==='images'?await compatibleImage(entry):entry;
            a=await mac('Add','',file,{kind:slots[slot][2],name:(entry.name||'Référence').slice(0,120)});
            assets.unshift(a);
          }
          if(!ids.includes(a.id))ids.push(a.id);
        }
      });
    }
    function generateFilm(){
      if(!connected)return show('plugins');
      const v=other.video,mode=modeInfo();
      if(!other.prompt.trim()&&(!current.videoOptions.grok||v.mode==='text'))return find('[data-field=other]').focus();
      if(v.mode.startsWith('video_')&&!v.videos.length)return toast('Ajoute une vidéo source.');
      if(['start_image','last_frame','first_last_frames'].includes(v.mode)&&v.images.length!==mode.max_images)return toast('Ajoute les images demandées.');
      if(v.mode==='multimodal_reference'&&!v.person&&!v.images.length&&!v.videos.length&&!v.voices?.length&&!(mode.audio_only&&v.audios.length))return toast('Ajoute une référence compatible.');
      for(const [keys,rule] of [[v.videos,mode.reference_video],[v.audios,mode.reference_audio]]){
        if(!keys.length||!rule)continue;
        const seconds=keys.map(id=>mediaSeconds.get(id));
        if(seconds.some(n=>n==null))return toast('Durée indisponible. Attends l’aperçu ou vérifie le fichier.');
        const sum=seconds.reduce((a,b)=>a+b,0);
        if(seconds.some(n=>n<rule.min_seconds||n>rule.max_seconds)||sum>rule.total_seconds)
          return toast('Durée incompatible avec le mode sélectionné. Vérifie les limites des références.');
        if(keys===v.videos&&sum+other.duration>mode.max_video_plus_output_seconds)
          return toast('Source et prolongement limités à '+mode.max_video_plus_output_seconds+' secondes.');
      }
      const body=structuredClone({...other,model:current.id,confirmed:true});
      const issue=prepareFilm(body);
      if(issue)return toast(issue);
      submit('Create',crypto.randomUUID(),body,{model:current.id,category:'video',name:current.name,draft:{...other,scene:other.prompt}});
    }
    function composer(){
      if(film())return filmEditor();
      if(imageMode())return photoEditor();
      const m=current;
      return `<button class="mu-row mu-mode" data-mu="models"><i>${sym(m.category==='chat'?'book':m.category==='image'?'media':m.category)}</i><b>Texte → ${categories[m.category]}</b>${sym('chevron-right')}</button>
      ${meta()}
      ${extra()?`<div class="mu-film">
        ${filmSlot('images',modeInfo())}${filmSlot('audios',modeInfo())}
        ${m.efforts?.length?`<label>Raisonnement<select data-extra="effort"><option value="">Par défaut</option>${options(m.efforts,extra().effort)}</select></label>`:''}
        ${m.audioRefs?['speech_rate','loudness_rate','pitch_rate'].map((key,i)=>`<label>${['Vitesse','Volume','Hauteur'][i]}<input data-extra="${key}" type="number" min="${i===2?-12:-50}" max="${i===2?12:100}" value="${extra()[key]||0}"></label>`).join(''):''}</div>`:''}
      <div class="mu-editor"><header><b>${m.category==='chat'?'Ta demande':'Décris ta création'}</b></header>
      <div class="mu-pad">${m.voiceRef?refButtons(['portrait','room','voice'])+sceneField():`<textarea data-field="other" aria-label="Prompt" placeholder="Écris ton prompt…">${esc(other.prompt)}</textarea>`}</div></div>
      <p class="mu-caption">${m.vision?'Images acceptées · réponse texte':m.audioRefs?'Références audio autorisées uniquement':m.voiceRef?'Voix avec image · '+m.voiceRef.min+' à '+m.voiceRef.max+' s':m.category==='video'?'Ce modèle est en texte seul. Pour utiliser la voix du personnage, choisis un modèle marqué « Voix ».':'Seul le texte sera envoyé à '+esc(m.name)+'.'}${m.maxPrompt?' · '+m.maxPrompt.toLocaleString('fr-FR')+' caractères max.':''}</p>
      ${m.ratios.length?`<div class="mu-options"><label>Format · ${esc(m.resolution)}<select data-field="format">${options(m.ratios,other.ratio)}</select></label>
        ${m.min?`<label>Secondes<select data-field="seconds">${options(choices(m),other.duration)}</select></label>`:''}</div>`:''}
      ${m.rate==null||m.category==='audio'?`<small class="mu-caption">${quote(m)} · <a target="_blank" rel="noreferrer" href="https://argolink.io/fr/models/${esc(m.id)}">Voir le tarif ↗</a></small>`:''}
      <footer><button type="button" class="mu-primary" data-mu="other" title="Estimation en euros · BCE du 21/12/2026 · Génération payante sur ArgoLink · ${quote(m)}" ${busy?'disabled':''}>${sym('play')}${busy?'Génération…':'Générer'+(m.rate!=null&&m.category!=='audio'?' · '+quote(m):' · payant')}</button></footer>`;
    }
    function generateOther(){
      if(!connected)return show('plugins');
      const m=current,prompt=m.voiceRef?d.scene:other.prompt;
      if(!prompt.trim())return (m.voiceRef?scene():find('[data-field=other]')).focus();
      const key=crypto.randomUUID(),body={...other,prompt,model:m.id,confirmed:true};
      const refs=m.voiceRef?assets.filter(a=>selected(a)&&a.kind!=='images'):[];
      if(refs.length){
        if(!d.sound&&asset(d.portrait)?.voiceId)return toast('Sélectionne la voix du personnage dans Audio pour ce modèle avec son.');
        if(d.voice&&!d.portrait&&!d.room)return toast('Ajoute un personnage ou un décor avec la voix.');
        body.references={portrait:d.portrait,room:d.room,voice:d.voice};
      }
      if(m.maxPrompt&&[...body.prompt.trim()].length>m.maxPrompt)return toast('Ce modèle accepte '+m.maxPrompt+' caractères. Le texte est conservé.','error');
      submit('Create',key,body,{model:m.id,category:m.category,name:m.name,draft:{...body.references,scene:body.prompt,ratio:body.ratio,duration:body.duration||null}});
    }
    function result(a){
      if(a.category==='chat')return `<pre>${esc(a.text)}</pre>`;
      const tag=a.category==='image'?'img':a.category==='audio'?'audio':'video';
      const attrs=`data-job data-media="${a.id}"`;
      return tag==='img'?`<img ${attrs} alt="${esc(a.name)}">`:`<${tag} playsinline preload="metadata" controls ${attrs}></${tag}>`;
    }
    const suffix=a=>({'image/png':'png','image/webp':'webp','image/jpeg':'jpg','audio/mpeg':'mp3'}[a.mime]||'mp4');
    const meta=()=>`<button class="mu-row" data-mu="models"><i>${current?sym("stack"):mark}</i><span><small>Modèle · ArgoLink</small>${esc(current?.name||"Muse Video 2")}</span>${sym('chevron-right')}</button>`;
    const thumb=a=>a&&a.kind!=='voice'?`<img data-media="${a.id}" alt="">`:sym(a?'audio':'plus');
    const options=(arr,val)=>arr.map(x=>`<option ${x===val?'selected':''}>${esc(String(x))}</option>`).join('');
    function imageStrip(ids){
      return ids.length?`<div class="mu-strip">${ids.map(id=>{
        const title='Retirer '+esc(asset(id)?.name||'cette image');
        return `<button data-select="${id}" title="${title}" aria-label="${title}">${thumb(asset(id))}<span>×</span></button>`;
      }).join('')}</div>`:'';
    }
    function refButtons(keys){
      const state=working();
      return `<div class="mu-refs">${keys.map(k=>{
        const images=k==='images';
        const a=asset(images?state.images[0]:state[k]);
        const remove=a&&(!images||state.images.length===1);
        const title='Retirer '+esc(a?.name||labels[k])+' du prompt';
        return `<div class="mu-ref-slot"><button data-tool="${k}" title="${esc(a?.name||labels[k])}"><i>${thumb(a)}</i><span>${labels[k]}<small>${images?state.images.length+' / 18':esc(a?.name||'Ajouter')}</small></span></button>
          ${remove?`<button class="mu-unset" data-select="${a.id}" aria-label="${title}" title="${title}">×</button>`:''}</div>`;
      }).join('')}${keys.includes('images')&&state.images.length>1?imageStrip(state.images):''}</div>`;
    }
    function video(){
      return `<button data-mu="mode" class="mu-row mu-mode"><i>${sym('video')}</i><b>${assets.some(selected)?'Références vers vidéo':'Texte vers vidéo'}</b>${sym('chevron-right')}</button>
      ${meta()}
      <div class="mu-editor">
        <header><b>Décris ta vidéo</b><button data-mu="clear" title="Effacer le texte">${sym('trash')}</button></header>
        <div class="mu-pad">
          ${refButtons(Object.keys(labels))}
          ${sceneField()}
          <textarea data-field="script" aria-label="Dialogue" placeholder="Texte à prononcer, mot pour mot…">${esc(d.script)}</textarea>
          <small data-bytes hidden></small>
          <div class="mu-camera"><label>${sym('video')}<select data-field="camera" aria-label="Cadrage">${options(['Libre','Face caméra','Plan fixe','Caméra à la main','Zoom lent'],d.camera)}</select></label>
          <label>Son <input data-field="sound" type="checkbox" role="switch" ${d.sound?'checked':''}></label></div>
        </div>
      </div>
      ${outputPanel()}
      <footer><div class="mu-step"><button data-mu="less" aria-label="Retirer une seconde" ${d.duration===4?'disabled':''}>−</button>${d.duration} s<button data-mu="more" aria-label="Ajouter une seconde" ${d.duration===30?'disabled':''}>+</button></div>
      <button type="button" class="mu-primary" data-mu="review" title="Estimation en euros · BCE du 21/12/2026 · Génération payante sur ArgoLink avec le texte et les références sélectionnées" ${busy?'disabled':''}>${sym('play')}<span data-estimate>${busy?'Envoi…':'Générer · ≈ '+price(d)}</span></button></footer>`;
    }
    function plugins(){
      return `<div class="mu-info"><i>${mark}</i><h2>ArgoLink</h2>
      <button class="mu-primary" data-nav="settings">Gérer les clés API dans les paramètres</button>
      <button data-mu="models" class="mu-generate">Catalogue des modèles</button><button data-clean="">Nettoyer une vidéo</button><p>Une clé standard donne accès aux différentes familles de modèles. Le prix dépend du modèle sélectionné.</p>
      <a href="https://argolink.io/fr/models/muse-video-2" target="_blank" rel="noreferrer">Voir le tarif ArgoLink ↗</a></div>`;
    }
    const kinds={portrait:'Personnages',room:'Environnements'};
    const single={portrait:'un personnage',room:'un environnement'};
    const tagPattern=/(?<![\p{L}\p{N}_])@([\p{L}\p{M}\p{N}_-]+)/gu;
    const tokens=text=>[...text.matchAll(tagPattern)].map(m=>m[1].toLowerCase());
    function imageMentions(){
      return working().images.map((id,i)=>{
        const a=asset(id);
        return a&&{...a,tag:'img'+(i+1)};
      }).filter(Boolean);
    }
    function linked(tag){
      const key=tag.toLowerCase();
      return imageMentions().find(a=>a.tag===key)||assets.find(a=>a.tag?.toLowerCase()===key&&selected(a));
    }
    function detachImage(state,id){
      const index=state.images.indexOf(id);
      if(index<0)return;
      state.scene=state.scene.replace(tagPattern,(raw,key)=>{
        if(!/^img[1-9]\d*$/i.test(key))return raw;
        const n=Number(key.slice(3));
        if(n===index+1)return '';
        return n>index+1&&n<=state.images.length?'@img'+(n-1):raw;
      });
      state.images.splice(index,1);
    }
    const fullTag=a=>a?.tag?'@'+a.tag:'';
    function replaceTag(a,next='',state=working()){
      if(!a?.tag)return;
      const pattern=next?tagPattern:new RegExp(tagPattern.source+'( ?)',tagPattern.flags);
      state.scene=state.scene.replace(pattern,(raw,key,space,index,text)=>{
        if(key.toLowerCase()!==a.tag.toLowerCase())return raw;
        if(next)return next;
        return space&&index&&!/\s/.test(text[index-1])?' ':'';
      });
    }
    function voiceEditor(form,person){
      const section=form.querySelector('.mu-voice');
      const el=q=>section.querySelector(q);
      const select=el('select'),file=el('input'),record=el('[data-record]'),player=el('audio'),hint=el('[role=status]');
      const submit=form.querySelector('.mu-primary');
      let blob,url,recorder,timer,stream,disposed=false,sequence=0;
      const live=()=>!disposed&&active()&&dialog.open&&dialog.contains(form);
      function release(){
        clearInterval(timer);
        if(recorder?.state==='recording')recorder.stop();
        stream?.getTracks().forEach(t=>t.stop());
        stream=null;
      }
      function revoke(){
        player.pause();player.removeAttribute('src');player.hidden=true;
        if(url)URL.revokeObjectURL(url);
        url=null;
      }
      const close=()=>{disposed=true;release();revoke();};
      dialog.onclose=close;
      disposeDialog=close;
      function preview(source){
        revoke();
        if(!source)return;
        url=URL.createObjectURL(source);
        player.src=url;player.hidden=false;
      }
      async function choose(){
        const index=++sequence;
        select.querySelector('[value="new"]')?.remove();
        blob=null;file.value='';hint.textContent='';revoke();
        if(!select.value)return;
        try{
          const source=await mac('Asset',select.value);
          if(live()&&index===sequence)preview(source);
        }catch{if(index===sequence)hint.textContent='Écoute indisponible. Vérifie le relais Mac.';}
      }
      select.value=person?.voiceId||'';
      select.onchange=choose;
      choose();
      function attach(source,title){
        sequence++;blob=source;file.value='';
        select.querySelector('[value="new"]')?.remove();
        select.add(new Option('Nouvelle voix · '+(source.name||'Micro'),'new',false,true));
        preview(source);hint.textContent=title;
      }
      file.onchange=()=>{
        const f=file.files[0];
        if(!f)return;
        if(!f.size||f.size>15000000||!/\.(mp3|wav)$/i.test(f.name)){
          hint.textContent='Choisis un MP3 ou WAV de 15 Mo maximum.';file.value='';return;
        }
        attach(f,f.name);
      };
      el('[data-unlink]').onclick=()=>{select.value='';choose();};
      function lock(value){
        submit.disabled=select.disabled=file.disabled=el('[data-unlink]').disabled=value;
        record.disabled=value;
        if(!value){record.textContent='Enregistrer ma voix';record.removeAttribute('aria-pressed');}
      }
      record.onclick=async()=>{
        if(recorder?.state==='recording'){record.disabled=true;release();return;}
        if(!navigator.mediaDevices?.getUserMedia||!window.MediaRecorder||!window.AudioContext){
          hint.textContent='Micro indisponible dans ce navigateur. Importe un fichier audio.';return;
        }
        sequence++;player.pause();lock(true);hint.textContent='Autorise le micro dans ton navigateur…';
        try{
          stream=await navigator.mediaDevices.getUserMedia({audio:true});
          if(!live()){release();return;}
          recorder=new MediaRecorder(stream);
          const parts=[],start=performance.now();
          recorder.ondataavailable=e=>{if(e.data.size)parts.push(e.data);};
          recorder.onstop=async()=>{
            release();
            if(!live())return;
            record.disabled=true;hint.textContent='Préparation de l’écoute…';
            try{
              const sound=await wav(new Blob(parts,{type:recorder.mimeType}));
              if(live())attach(sound,'Prise prête · Écoute-la avant de sauvegarder.');
            }catch(e){hint.textContent=e.message;}
            finally{lock(false);}
          };
          recorder.start();
          record.disabled=false;record.setAttribute('aria-pressed','true');record.textContent='Arrêter';
          const tick=()=>{
            const elapsed=Math.floor((performance.now()-start)/1000);
            hint.textContent='Enregistrement · '+elapsed+' / 12 s';
            if(elapsed>=12)release();
          };
          tick();timer=setInterval(tick,200);
        }catch{
          release();lock(false);
          hint.textContent='Micro inaccessible. Vérifie son autorisation ou choisis un fichier.';
        }
      };
      return async title=>{
        if(!blob)return select.value||null;
        const voice=await mac('Add','',blob,{kind:'voice',name:'Voix · '+title});
        assets.unshift(voice);
        select.querySelector('[value="new"]')?.remove();
        select.add(new Option(voice.name,voice.id));select.value=voice.id;blob=null;
        return voice.id;
      };
    }
    // Normalise le conteneur natif du navigateur (WebM, MP4…) en WAV PCM mono.
    async function wav(recording){
      const ctx=new AudioContext();
      try{
        const audio=await ctx.decodeAudioData(await recording.arrayBuffer());
        if(audio.duration<3)throw Error('Parle au moins 3 secondes, puis arrête la prise.');
        const bytes=new ArrayBuffer(44+audio.length*2),view=new DataView(bytes);
        const text=(offset,value)=>[...value].forEach((c,i)=>view.setUint8(offset+i,c.charCodeAt(0)));
        const num=(offset,value)=>view.setUint32(offset,value,true);
        text(0,'RIFF');num(4,bytes.byteLength-8);text(8,'WAVEfmt ');num(16,16);
        view.setUint16(20,1,true);view.setUint16(22,1,true);num(24,audio.sampleRate);num(28,audio.sampleRate*2);
        view.setUint16(32,2,true);view.setUint16(34,16,true);text(36,'data');num(40,bytes.byteLength-44);
        const samples=audio.getChannelData(0);
        let peak=0;
        for(let i=0;i<samples.length;i++){
          peak=Math.max(peak,Math.abs(samples[i]));
          view.setInt16(44+2*i,Math.round(32767*Math.max(-1,Math.min(1,samples[i]))),true);
        }
        if(peak<.001)throw Error('Aucun son détecté. Vérifie le micro et recommence.');
        return new Blob([bytes],{type:'audio/wav'});
      }finally{await ctx.close();}
    }
    function assign(kind,key){
      if(kind==='portrait'&&!imageMode()){
        const linked=asset(d.portrait)?.voiceId;
        if(key||d.voice===linked)d.voice=d.sound?asset(key)?.voiceId||null:null;
      }
      working()[kind]=key;
    }
    function editReference(kind,a=null,range=null,initial=[]){
      hideMenu();
      dialog.onclose=null;
      dialog.innerHTML=`<form class="mu-person"><header><h2>${a?'Modifier':'Créer'} ${single[kind]}</h2><button type="button" data-dismiss aria-label="Fermer">${sym("close")}</button></header>
      <label>Nom<input name="title" maxlength="60" required placeholder="${kind==='portrait'?'Jahseh':'Chambre'}" value="${esc(a?.name||'')}"></label>
      <label>Description facultative<textarea name="description" rows="2" maxlength="300" placeholder="${kind==='portrait'?'Coiffure, tenue, signes distinctifs…':'Mobilier, ambiance, éclairage…'}">${esc(a?.description||'')}</textarea></label>
      ${kind==='portrait'?`<label class="mu-file">Photos du personnage · <span data-count></span><input name="photo" type="file" multiple accept="image/png,image/jpeg"></label>
      <section class="mu-angles"></section><small>Première photo principale. Ajoute des vues de face, de profil et de trois quarts. JPEG ou PNG, 20 Mo par photo. Les angles sont utilisés dans l’ordre selon les places disponibles du modèle.</small>`:a?thumb(a):`<label class="mu-file">Photo de référence · JPEG ou PNG<input name="photo" type="file" accept="image/png,image/jpeg" required></label>`}
      ${kind==='portrait'?`<fieldset class="mu-voice"><legend>${sym('audio')} ${a?.voiceId?'Voix associée':'Ajouter une voix'}</legend>
        <select aria-label="Voix enregistrée"><option value="">Sans voix associée</option>${assets.filter(x=>x.kind==='voice').map(x=>`<option value="${x.id}">${esc(x.name)}</option>`).join('')}</select>
        <div><label>Choisir un fichier<input type="file" accept=".wav,.mp3,audio/wav,audio/mpeg"></label><button type="button" data-record>Enregistrer ma voix</button></div>
        <small>MP3 ou WAV · 15 Mo max. Au micro, parle 3 à 12 s au calme.</small>
        <span role="status"></span><audio controls hidden></audio><button type="button" data-unlink>Retirer la voix</button>
      </fieldset>`:''}
      <small>Bibliothèque commune · Disponible avec @ dans la scène</small>
      <p role="alert"></p><div><button type="button" data-cancel>Annuler</button><button class="mu-primary">${a?'Enregistrer':range?'Créer et insérer':'Créer'}</button></div></form>`;
      const form=dialog.querySelector('form');
      const voice=kind==='portrait'?voiceEditor(form,a):null;
      const views=a?[a,...(a.angles||[]).map(asset).filter(Boolean)]:[];
      const input=form.elements.photo;
      if(voice){
        const grid=form.querySelector('.mu-angles');
        const release=view=>{if(view.preview)URL.revokeObjectURL(view.preview);};
        dialog.addEventListener('close',()=>views.forEach(release),{once:true});
        function drawViews(){
          form.querySelector('[data-count]').textContent=views.length+' / 25';
          grid.innerHTML=views.map((v,i)=>`<span>${v.preview?`<img alt="" src="${v.preview}">`:thumb(v)}
            ${v===a?'':`<button type="button" data-remove-view="${i}" aria-label="Retirer la photo ${i+1}">${sym('cross')}</button>`}</span>`).join('');
          grid.querySelectorAll('[data-media]').forEach(n=>observer.observe(n));
        }
        grid.onclick=e=>{
          const button=e.target.closest('[data-remove-view]');
          if(!button||input.disabled)return;
          release(views.splice(Number(button.dataset.removeView),1)[0]);
          drawViews();
        };
        function addViews(files){
          const msg=form.querySelector('[role=alert]');
          msg.textContent='';
          for(const file of files){
            if(views.length>=25){msg.textContent='25 photos maximum par personnage.';break;}
            if(!['image/jpeg','image/png'].includes(file.type)||file.size>20971520){
              msg.textContent='Photo ignorée. Choisis un JPEG ou PNG de 20 Mo maximum.';continue;
            }
            views.push({file,preview:URL.createObjectURL(file)});
          }
          drawViews();
        }
        input.onchange=()=>{addViews(input.files);input.value='';};
        addViews(initial);
        if(initial.length)form.elements.title.value=initial[0].name.replace(/\.[^.]+$/,'').slice(0,60);
      }
      form.querySelector('[data-dismiss]').onclick=()=>form.querySelector('[data-cancel]').click();
      form.querySelector('[data-cancel]').onclick=()=>dialog.close();
      form.onsubmit=async e=>{
        e.preventDefault();
        const fields=new FormData(form),cover=voice?views[0]?.file:fields.get('photo');
        const info={name:fields.get('title').trim(),description:fields.get('description').trim()};
        const msg=form.querySelector('p');
        if(!info.name){msg.textContent='Donne un nom à cette référence.';return;}
        if(!a&&!cover){msg.textContent='Ajoute une photo principale.';return;}
        if(cover?.size>20971520){msg.textContent='Photo limitée à 20 Mo.';return;}
        const submit=form.querySelector('.mu-primary');
        if(submit.disabled)return;
        submit.disabled=true;
        if(input)input.disabled=true;
        const section=form.querySelector('fieldset');
        if(section)section.disabled=true;
        form.querySelector('[data-cancel]').disabled=true;
        dialog.oncancel=ev=>ev.preventDefault();
        try{
          await save();
          if(voice){
            const voiceId=await voice(info.name);
            if(a||voiceId)info.voiceId=voiceId;
          }
          if(voice){
            const angles=[];
            for(const view of views.slice(1)){
              if(!view.id){
                const saved=await mac('Add','',view.file,{kind:'angle',name:view.file.name.slice(0,120)});
                assets.unshift(saved);
                view.id=saved.id;
              }
              angles.push(view.id);
            }
            info.angles=a?angles:angles.join(',');
          }
          const item=a?await mac('Rename',a.id,info):await mac('Add','',cover,{kind,...info});
          if(!active())return;
          if(a){
            for(const state of [photo,d])replaceTag(a,fullTag(item),state);
            if(voice&&d.portrait===a.id&&a.voiceId!==item.voiceId)d.voice=d.sound?item.voiceId:null;
            Object.assign(a,item);
          }else assets.unshift(item);
          if(dialog.contains(form))dialog.close();
          if(range)return insert(item,range);
          if(!a){
            replaceTag(asset(working()[kind]),fullTag(item));
            assign(kind,item.id);
            changed();return finishReference();
          }
          changed();render();
        }catch(e){
          msg.textContent=e.message;submit.disabled=false;if(input)input.disabled=false;
          if(section)section.disabled=false;
          form.querySelector('[data-cancel]').disabled=false;
        }finally{dialog.oncancel=null;}
      };
      dialog.showModal();previews();
    }
    let menu=null;
    const scene=()=>find('[data-field=scene]');
    function hideMenu(){
      find('.mu-mentions')?.remove();
      menu=null;
      scene()?.setAttribute('aria-expanded','false');
    }
    function sceneHTML(value){
      let html='',pos=0;
      for(const match of value.matchAll(tagPattern)){
        const a=linked(match[1]);
        if(!a)continue;
        html+=esc(value.slice(pos,match.index));
        html+=`<button type="button" class="mu-token" contenteditable="false" data-token="${a.id}" aria-haspopup="listbox" aria-label="Changer ${esc(a.name)}" title="${esc(a.name)}">${thumb(a)}<span>${esc(match[0])}</span><i class="mu-token-action" title="Retirer du prompt">${sym('chevron-down')}</i></button>`;
        pos=match.index+match[0].length;
      }
      return html+esc(value.slice(pos));
    }
    function sceneField(){
      const image=imageMode();
      return `<div class="mu-scene"><div contenteditable="plaintext-only" role="textbox" aria-multiline="true" spellcheck="false" data-field="scene" aria-expanded="false" aria-label="${image?'Prompt de l’image':'Scène'}" data-placeholder="Décris ${image?'ton image':'la scène'}… @ pour un personnage ou un décor">${sceneHTML(working().scene)}</div></div>`;
    }
    // Les positions correspondent toujours au texte envoyé, y compris les noms des pastilles.
    function offset(el,node,index){
      const range=document.createRange();
      range.selectNodeContents(el);range.setEnd(node,index);
      return range.toString().length;
    }
    function cursor(el){
      const sel=getSelection();
      if(!sel.rangeCount||!el.contains(sel.anchorNode)||!el.contains(sel.focusNode))return null;
      const r=sel.getRangeAt(0);
      return {start:offset(el,r.startContainer,r.startOffset),end:offset(el,r.endContainer,r.endOffset)};
    }
    function caret(pos){
      const el=scene();
      el.focus({preventScroll:true});
      const sel=getSelection();
      for(const [i,node] of [...el.childNodes].entries()){
        const length=node.textContent.length;
        if(pos<=length){
          if(node.nodeType===3)sel.collapse(node,pos);
          else sel.collapse(el,i+(pos?1:0));
          return;
        }
        pos-=length;
      }
      sel.collapse(el,el.childNodes.length);
    }
    function editText(start,end,text){
      const el=scene(),value=el.textContent;
      el.innerHTML=sceneHTML(value.slice(0,start)+text+value.slice(end));
      caret(start+text.length);
      syncScene(el);previews();
    }
    function appendMention(){
      const el=scene(),range=cursor(el),end=el.textContent.length;
      const pos=range?.start??end;
      editText(pos,range?.end??end,(/\S$/.test(el.textContent.slice(0,pos))?' ':'')+'@');
    }
    function chipRange(chip){
      const start=offset(scene(),scene(),[...scene().childNodes].indexOf(chip));
      return {start,end:start+chip.textContent.length};
    }
    function chipMenu(chip){
      const item=asset(chip.dataset.token);
      openMenu({...chipRange(chip),query:'',index:0,kind:item.kind,replace:true});
      find('.mu-mentions input').focus({preventScroll:true});
    }
    function removeChip(el,back){
      const range=cursor(el);
      if(!range||range.start!==range.end)return false;
      const pos=range.start;
      for(const chip of el.querySelectorAll('[data-token]')){
        const {start,end}=chipRange(chip);
        if(back&&(pos===end||pos===end+1&&el.textContent[end]===' ')){
          editText(start,el.textContent[end]===' '?end+1:end,'');return true;
        }
        if(!back&&pos===start){editText(start,el.textContent[end]===' '?end+1:end,'');return true;}
      }
      return false;
    }
    root.onbeforeinput=e=>{
      if(e.target!==scene()||e.isComposing)return;
      if(['deleteContentBackward','deleteContentForward'].includes(e.inputType)&&removeChip(e.target,e.inputType==='deleteContentBackward'))e.preventDefault();
    };
    root.onpaste=async e=>{
      const pictures=Array.from(e.clipboardData?.files||[]).filter(f=>f.type.startsWith('image/'));
      if(pictures.length&&e.target.matches('[data-field="scene"],[data-field="other"]')){
        e.preventDefault();
        if(film()||extra())return addFilm('images',pictures);
        if(current&&!imageMode())return toast('Choisis un modèle compatible avec les références images, comme Muse Video 2.');
        if(busy||!ready||dialog.open)return toast('Attends la fin du chargement avant de coller une image.');
        if(pictures.some(f=>!['image/png','image/jpeg','image/webp'].includes(f.type)))return toast('Copie une image PNG, JPEG ou WebP.');
        const position=cursor(e.target)?.end??e.target.textContent.length;
        const scroll=e.target.scrollTop;
        const before=working().images.length;
        await addPhotos(pictures);
        if(!active()||!scene())return;
        if(document.activeElement===document.body){
          caret(position);scene().scrollTop=scroll;
        }
        if(working().images.length===before+pictures.length)toast(pictures.length===1?'Image jointe au prompt.':'Images jointes au prompt.');
        return;
      }
      if(e.target!==scene())return;
      const range=cursor(e.target);
      if(!range)return;
      e.preventDefault();
      editText(range.start,range.end,e.clipboardData.getData('text/plain').replace(/\r\n?/g,'\n'));
    };
    function insert(item,range){
      const state=working(),token=fullTag(item),suffix=state.scene.slice(range.end);
      const left=state.scene.slice(0,range.start);
      const old=asset(state[item.kind]);
      const swap=text=>text.replace(tagPattern,(raw,tag)=>tag.toLowerCase()===old?.tag?.toLowerCase()?token:raw);
      const start=swap(left)+token+(range.replace||/^[\s,.;:!?]/.test(suffix)?'':' ');
      if(item.kind!=='images')assign(item.kind,item.id);
      state.scene=start+swap(suffix);
      hideMenu();if(!imageMode())changed();render();
      caret(start.length);
    }
    function updateOptions(){
      const box=find('.mu-mentions');
      if(!menu||!box)return;
      const {kind,query}=menu;
      const match=s=>s.toLowerCase().includes(query.toLowerCase());
      const rows=assets.filter(a=>a.tag&&kinds[a.kind]&&(!kind||kind===a.kind)&&match(a.name+' '+a.tag));
      const pictures=(!kind||kind==='images')?imageMentions().filter(a=>match(a.tag+' '+a.name)):[];
      rows.unshift(...pictures);
      const choice=(key,content)=>`<button type="button" role="option" data-choice="${key}">${content}</button>`;
      box.querySelector('.mu-options-list').innerHTML=(!kind&&!query?
        Object.entries(kinds).map(([k,label])=>choice(k,`<i>${sym(tools[k][1])}</i>${label}${sym('chevron-right')}`)).join('')+(pictures.length?choice('images',sym('media')+'Images jointes'):''):
        kind==='images'?choice(menu.replace?'remove':'back',menu.replace?'Retirer la mention':'Retour')+
        pictures.map(a=>choice(a.id,`<i>${thumb(a)}</i><span>${fullTag(a)}<small>${esc(a.name)}</small></span>`)).join('')+
        (!pictures.length?'<small>Aucune image trouvée</small>':''):
        (kind?(menu.replace?choice('remove',sym('trash')+'Retirer la mention'):choice('back',sym('chevron-left')+kinds[kind]))+choice('add',`<i>${sym('plus')}</i>Ajouter ${single[kind]}`):'')+
        rows.map(a=>choice(a.id,`<i>${thumb(a)}</i><span>${esc(a.name)}<small>${esc(fullTag(a))}</small></span>${sym(tools[a.kind][1])}`)).join('')+
        (!rows.length?'<small>Aucune référence trouvée</small>':''));
      menu.index=kind?1:0;
      highlight();previews();

      box.classList.toggle('mu-above',scene().getBoundingClientRect().bottom+box.offsetHeight>innerHeight-12&&scene().getBoundingClientRect().top>box.offsetHeight+12);
    }
    function highlight(){
      const rows=[...root.querySelectorAll('[data-choice]')];
      if(!rows.length)return;
      menu.index=(menu.index+rows.length)%rows.length;
      rows.forEach((b,i)=>b.setAttribute('aria-selected',String(i===menu.index)));
      rows[menu.index].scrollIntoView({block:'nearest'});
    }
    function pickChoice(key){
      if(!key||!menu)return;
      if(menu.filmRows){
        const row=menu.filmRows[Number(key)];
        if(!row)return;
        const el=find('[data-field=other]');
        el.setRangeText('@'+row.tag+' ',menu.start,menu.end,'end');
        const pos=el.selectionEnd;
        other.prompt=el.value;
        hideMenu();
        if(row.person){setFilmPerson(row.person);render();}
        const field=find('[data-field=other]');
        field.focus();field.setSelectionRange(pos,pos);
        return;
      }
      if(key==='remove'){
        const {start,end}=menu;hideMenu();editText(start,end,'');return;
      }
      if(key==='add')return editReference(menu.kind,null,menu);
      const picture=imageMentions().find(a=>a.id===key);
      if(picture)return insert(picture,menu);
      if(asset(key))return insert(asset(key),menu);
      menu.kind=key==='images'||kinds[key]?key:'';
      menu.query='';
      const input=find('.mu-mentions input');
      input.value='';
      updateOptions();
    }
    function suggest(el){
      const range=cursor(el);
      if(!range||range.start!==range.end)return hideMenu();
      const m=el.textContent.slice(0,range.start).match(/(?<![\p{L}\p{N}_])@([\p{L}\p{M}\p{N}_-]*)$/u);
      if(!m||[...el.querySelectorAll('[data-token]')].some(chip=>chipRange(chip).start===m.index))return hideMenu();
      openMenu({start:m.index,end:range.start,query:m[1],kind:'',index:0});
    }
    function openMenu(options){
      const el=scene();
      menu=options;
      if(!find('.mu-mentions')){
        el.insertAdjacentHTML('afterend',`<aside class="mu-mentions"><label>${sym('search')}<input type="search" placeholder="Rechercher" aria-label="Rechercher une référence"></label>
          <div class="mu-options-list" role="listbox" aria-label="Références"></div><small>↑ ↓ &nbsp; Naviguer &nbsp;&nbsp; ↵ &nbsp; Insérer &nbsp;&nbsp; Échap &nbsp; Fermer</small></aside>`);
        el.setAttribute('aria-expanded','true');
      }
      find('.mu-mentions input').value=menu.query;
      updateOptions();
    }
    root.onkeydown=e=>{
      if(e.target.dataset.token&&['Backspace','Delete'].includes(e.key)){
        const {start,end}=chipRange(e.target);
        e.preventDefault();editText(start,end,'');return;
      }
      if(!e.isComposing&&e.target===scene()&&['Backspace','Delete'].includes(e.key)&&removeChip(e.target,e.key==='Backspace')){
        e.preventDefault();return;
      }
      if(!menu||e.isComposing)return;
      if(!['ArrowDown','ArrowUp','Enter','Escape','Tab','ArrowLeft','ArrowRight'].includes(e.key))return;
      if(e.key==='Escape'||e.key==='Tab'||e.key.startsWith('Arrow')&&!['ArrowUp','ArrowDown'].includes(e.key)){
        hideMenu();return;
      }
      e.preventDefault();e.stopPropagation();
      if(e.key==='Enter')return pickChoice(find('[aria-selected=true][data-choice]')?.dataset.choice);
      menu.index+=e.key==='ArrowDown'?1:-1;highlight();
    };
    function syncScene(el){
      const state=working(),value=el.textContent;
      const before=tokens(state.scene),after=tokens(value);
      let refresh=false;
      for(const kind of Object.keys(kinds)){
        const key=asset(state[kind])?.tag?.toLowerCase();
        if(key&&before.includes(key)&&!after.includes(key)){assign(kind,null);refresh=true;}
        const target=assets.find(a=>a.kind===kind&&a.tag&&after.includes(a.tag.toLowerCase()));
        if(target&&state[kind]!==target.id){assign(kind,target.id);refresh=true;}
      }
      state.scene=value;
      if(!imageMode())changed();
      if(refresh){
        const wrap=document.createElement('template');wrap.innerHTML=current?composer():video();
        const selector=imageMode()?'.mu-photo-inputs':'.mu-refs';
        find(selector).replaceWith(wrap.content.querySelector(selector));
        find('.mu-mode').replaceWith(wrap.content.querySelector('.mu-mode'));previews();
      }
      suggest(el);
      if(!menu&&!el.matches(':empty')&&after.length>el.querySelectorAll('[data-token]').length){
        const range=cursor(el);
        if(range&&range.start===range.end&&after.some(linked)){
          el.innerHTML=sceneHTML(value);caret(range.start);previews();
        }
      }
    }

    function reference(){
      const voice=tool==='voice';
      const copy={portrait:'Ajoute jusqu’à 25 photos du même personnage sous différents angles et sa voix. Utilise @ pour le retrouver dans ta scène.',room:'Enregistre une photo de ta chambre pour retrouver les mêmes meubles et la même lumière.',voice:'Choisis une voix autorisée, claire et sans musique. Muse s’en inspire sans garantir un timbre identique. Une image est nécessaire.',images:'Ajoute des références pour les vêtements, les accessoires ou le style du plan.'};
      return `<div class="mu-info"><i>${sym(tools[tool][1])}</i><h2>${labels[tool]}</h2><p>${copy[tool]}</p>
      ${['images','voice'].includes(tool)?`<button class="mu-generate" data-mu="models">${sym('play')} Générer ${voice?'un audio':'une image'}</button>`:''}
      ${kinds[tool]?`<button data-create-ref="${tool}" class="mu-generate" ${!ready?'disabled':''}>${sym('plus')} Créer ${single[tool]}</button>`:''}
      <label class="mu-drop">${sym('upload')}${busy?'Import…':'Importer sur le Mac'}<small>${voice?'MP3 ou WAV · 15 Mo':'JPEG ou PNG · 20 Mo'}</small>
      <input type="file" ${tool==='portrait'?'multiple':''} aria-label="Importer ${labels[tool]}" accept="${voice?'audio/mpeg,audio/wav,.wav,.mp3':'image/png,image/jpeg'}" ${busy||!ready?'disabled':''}></label>
      ${tool==='room'&&scenes.length?`<label>Décors existants<select data-scene-copy><option value="">Choisir…</option>${scenes.map(a=>`<option value="${a.id}">${esc(a.name)}</option>`).join('')}</select></label>`:''}
      <button class="mu-primary" data-tool="video">${imageMode()?'Retour à l’image':'Retour à la vidéo'} ${sym('chevron-right')}</button></div>`;
    }
    function privacy(job){
      const videos=jobs.filter(a=>a.status==='done'&&a.category==='video').sort((a,b)=>b.at-a.at);
      const selected=job||videos[0];
      dialog.onclose=null;
      dialog.innerHTML=`<div class="mu-person mu-audit">
        <header><h2>Nettoyer la vidéo</h2><button data-close aria-label="Fermer">${sym("close")}</button></header>
        <p>Analyse locale des dates, de la localisation, de l’appareil et du logiciel. La copie conserve la vidéo et l’audio d’origine.</p>
        ${selected?`<select aria-label="Vidéo générée">${videos.map(a=>`<option value="${a.id}" ${a===selected?'selected':''}>${esc(a.name||'Vidéo')} · ${new Date(a.at).toLocaleString('fr-FR')} · ${esc(a.draft.scene.slice(0,40))}</option>`).join('')}</select>`:'<small>Aucune vidéo terminée pour ce profil.</small>'}
        <video playsinline controls hidden></video>
        <div role="status"></div>
        <button data-external>Choisir un fichier sur l’ordinateur</button>
        </div>`;
      const pane=dialog.querySelector('.mu-audit'),report=pane.querySelector('[role=status]');
      const preview=pane.querySelector('video'),choices=pane.querySelector('select');
      let run=0,download,src;
      const release=()=>{if(download)URL.revokeObjectURL(download);};
      function reset(){
        release();preview.pause();preview.removeAttribute('src');preview.hidden=true;
        if(src)URL.revokeObjectURL(src);
      }
      async function analyze(file,filename){
        const index=++run;
        reset();
        report.textContent='Lecture des métadonnées…';
        try{
          const blob=await file;
          if(!dialog.open||index!==run||!pane.isConnected)return;
          src=URL.createObjectURL(blob);preview.src=src;preview.hidden=false;
          const r=await window.inspectShopwayVideo(blob);
          if(!dialog.open||index!==run||!pane.isConnected)return;
          report.innerHTML=`<b>${esc(filename)}</b>
            <p>${r.labels.length?esc(r.labels.join(' · ')):'Aucun champ compatible détecté.'}</p>
            ${r.software.length?`<small>${esc(r.software.join(', '))}</small>`:''}
            ${r.protectedFile?'<p>Marqueur de provenance ou bloc protégé détecté. Fichier conservé intact.</p>':r.labels.length?'<button class="mu-primary">Télécharger la copie nettoyée</button>':''}
            <small>Aucun envoi externe. Les filigranes intégrés à l’image restent inchangés.</small>`;
          const btn=report.querySelector('button');
          if(btn)btn.onclick=()=>{
            release();
            const link=document.createElement('a');
            download=URL.createObjectURL(r.clean());
            link.href=download;link.download=filename.replace(/\.(mp4|mov)$/i,'-nettoye.$1');link.click();
          };
        }catch(e){if(index===run)report.textContent=e.message;}
      }
      dialog.onclose=disposeDialog=()=>{run++;reset();report.replaceChildren();};
      pane.querySelector('[data-close]').onclick=()=>dialog.close();
      pane.querySelector('[data-external]').onclick=()=>{
        const input=document.createElement('input');
        input.type='file';input.accept='.mp4,.mov,video/mp4,video/quicktime';
        input.onchange=()=>{
          const file=input.files[0];
          if(file){if(choices)choices.selectedIndex=-1;analyze(file,file.name);}
        };
        input.click();
      };
      const inspect=id=>analyze(movie(id),'Shopway-'+id.slice(0,8)+'.mp4');
      if(choices)choices.onchange=()=>inspect(choices.value);
      dialog.showModal();
      if(selected)inspect(selected.id);
    }

    let visible=[],failures=[];
    function viewer(id){
      const panel=document.createElement('dialog');
      panel.className='mu-viewer';
      panel.setAttribute('aria-label','Aperçu de la création');
      root.append(panel);
      const items=visible.slice();
      let index=items.findIndex(j=>j.id===id),saving=false;
      const q=s=>panel.querySelector(s);
      panel.innerHTML=`<div class="mu-stage">
        <button data-prev aria-label="Précédente">${sym('chevron-right')}</button>
        <button data-next aria-label="Suivante">${sym('chevron-right')}</button>
        <span class="mu-position" aria-live="polite"></span></div><aside></aside>`;
      const stage=q('.mu-stage'),prev=q('[data-prev]'),next=q('[data-next]');
      prev.onclick=()=>display(index-1);
      next.onclick=()=>display(index+1);
      function display(i){
        if(saving||!items[i])return;
        index=i;
        const j=items[i],draft=j.draft;
        const refs=[draft.portrait,draft.room,...(draft.images||[])].map(asset).filter(Boolean);
        const prompt=[draft.scene,draft.script].filter(Boolean).join('\n\n');
        stage.querySelector('[data-job]')?.remove();
        stage.insertAdjacentHTML('afterbegin',result(j));
        prev.disabled=i===0;next.disabled=i===items.length-1;
        q('.mu-position').textContent=(i+1)+' / '+items.length;
        q('aside').innerHTML=`<div class="mu-actions">
          <button data-trash aria-label="Supprimer">${sym('trash')}</button>
          <button data-fav aria-label="Favori" aria-pressed="${!!j.favorite}">${sym('heart')}</button>
          <a download="Shopway-${j.id}.${suffix(j)}" aria-label="Télécharger">${sym('download')} ${suffix(j).toUpperCase()}</a>
          <button data-exit aria-label="Fermer">${sym('cross')}</button></div>
          <div class="mu-details">
          <div data-confirm hidden>Supprimer cette création du Mac ?
          <button data-cancel>Annuler</button><button data-erase>Supprimer</button></div>
          <div role="status"></div>
          <section><header>Prompt <button data-copy>Copier</button></header><p>${esc(prompt)}</p></section>
          ${refs.length?`<section><header>Références</header>${refs.map(a=>`<img data-media="${a.id}" alt="${esc(a.name)}" title="${esc(a.name)}">`).join('')}</section>`:''}
          <section><header>Détails</header>${[['Modèle',j.name||j.model||'Muse Video 2'],['Format',draft.ratio],['Résolution',draft.resolution],['Durée',draft.duration?draft.duration+' s':''],['Création',new Date(j.at).toLocaleString('fr-FR')]].filter(r=>r[1]).map(([label,value])=>`<div>${label}<b>${esc(value)}</b></div>`).join('')}</section></div>
          ${j.category==='video'?`<button data-clean="${j.id}">Nettoyer la vidéo</button>`:['image/jpeg','image/png'].includes(j.mime)?`<div class="mu-from"><button data-attach="portrait" data-id="${j.id}">+ Personnage</button><button data-attach="room" data-id="${j.id}">+ Décor</button></div>`:''}
          <button data-again>${sym('repeat')} Réutiliser le prompt</button>`;
        const status=q('[role=status]');
        const node=q('[data-job]'),download=q('a');
        media(node).then(()=>{if(node.src)download.href=node.src;}).catch(()=>status.textContent='Aperçu indisponible');
        node.onerror=()=>status.textContent='Lecture impossible. Essaie le téléchargement.';
        panel.querySelectorAll('aside img').forEach(n=>media(n).catch(()=>n.hidden=true));
        q('[data-exit]').onclick=()=>panel.close();

        q('[data-copy]').onclick=async e=>{
          const button=e.currentTarget;
          try{await navigator.clipboard.writeText(prompt);button.textContent='Copié';}
          catch{status.textContent='Copie indisponible. Sélectionne le texte du prompt.';}
        };
        q('[data-again]').onclick=()=>{panel.close();find('[data-reuse="'+j.id+'"]')?.click();find('.mu-left').scrollIntoView({block:'start'});};
        panel.querySelectorAll('[data-clean],[data-attach]').forEach(button=>button.onclick=()=>panel.close());
        q('[data-trash]').onclick=()=>q('[data-confirm]').hidden=false;
        q('[data-cancel]').onclick=()=>q('[data-confirm]').hidden=true;
        async function update(remove){
          if(saving)return;
          saving=true;
          try{
            const response=await mac(remove?'RemoveJob':'Favorite',j.id,remove?{confirmed:true}:{favorite:!j.favorite});
            if(!active())return;
            if(remove){
              jobs=jobs.filter(a=>a.id!==j.id);
              panel.close();
              URL.revokeObjectURL(urls.get(j.id));urls.delete(j.id);movies.delete(j.id);
            }else{
              j.favorite=response.favorite;
              q('[data-fav]').setAttribute('aria-pressed',String(j.favorite));
            }
            find('.mu-gallery').innerHTML=gallery();previews();
          }catch(e){status.textContent=e.message;}
          finally{saving=false;}
        }
        q('[data-fav]').onclick=()=>update(false);
        q('[data-erase]').onclick=()=>update(true);
      }
      panel.onclick=e=>{if(!e.target.closest('[data-clean],[data-attach]'))e.stopPropagation();};
      function navigate(e){
        if(!panel.isConnected||!panel.open||!['ArrowRight','ArrowLeft'].includes(e.key)||e.altKey||e.metaKey||e.ctrlKey)return;
        if(e.target.matches('input,textarea,select,[contenteditable=true]'))return;
        e.preventDefault();e.stopPropagation();
        display(index+(e.key==='ArrowRight'?1:-1));
      }
      document.addEventListener('keydown',navigate,true);
      panel.onclose=()=>{document.removeEventListener('keydown',navigate,true);panel.remove();};
      display(index);
      panel.showModal();
    }

    const picks=new Set();
    let folder='',processing=false;
    const brands=[
      [/kling/,'kling'],[/muse|meta\b|llama/,'meta'],[/veo|imagen|google|banana|gemini/,'google'],
      [/sora|gpt|openai|dall.e/,'openai'],[/seed|bytedance|jimeng/,'bytedance'],[/wan\d|wan\b|alibaba/,'alibaba'],
      [/grok|xai/,'grok'],[/hailuo/,'hailuo'],[/minimax/,'minimax'],[/flux|black forest/,'flux'],
      [/hunyuan|tencent/,'hunyuan'],[/stability|stable diffusion/,'stability'],[/firefly/,'adobe'],
      ...['runway','luma','pika','midjourney','qwen','recraft','ideogram','elevenlabs','deepseek'].map(k=>[new RegExp(k),k])
    ];
    const folders=()=>[...new Set(jobs.map(j=>j.folder).filter(Boolean))].sort();
    const timing=j=>j.generationMs??(j.completedAt?j.completedAt-j.at:null);
    const quality=j=>String(j.draft.resolution||(/muse-video-2/.test(j.model)?'720p':'')).replace(/k$/,'K');
    const formatTime=n=>Math.floor(n/60)+':'+String(Math.floor(n%60)).padStart(2,'0');
    function compactCard(j){
      const id=j.id,video=j.category==='video',d=j.draft;
      const title=j.name||j.model||j.provider||'Création';
      const brand=brands.find(([rx])=>rx.test([title,j.model,j.provider].join(' ').toLowerCase()))?.[1];
      const logo=brand?`<img class="mu-brand" src="/public/gallery/${brand}.svg" alt="${brand}">`:`<span>${esc((j.provider||title).slice(0,2))}</span>`;
      const prompt=(d.scene||d.script||title).split(/(?<=[.!?])\s|\n/)[0];
      const picked=picks.has(id);
      const time=timing(j);
      return `<article class="mu-card mu-shot" data-shot="${id}" data-picked="${picked}">
        <button class="mu-open" data-view="${id}" aria-label="Agrandir ${video?'la vidéo':'l’image'}">
          ${video?`<video muted playsinline preload="metadata" data-job data-media="${id}"></video>`:result(j)}
          <span class="mu-caption" title="${esc(title)}">${logo}
            <span>${sym(video?'video':'media')}${video?`<span data-duration>${d.duration?formatTime(d.duration):''}</span>`:''}${esc(quality(j))}</span>
            ${time!=null?`<span title="Temps de génération">${sym('clock')}${elapsed(Math.round(time/1000))}</span>`:''}
          </span>
        </button>
        <button data-pick="${id}" aria-label="Sélectionner ${esc(prompt.slice(0,50))}" aria-pressed="${picked}">${picked?sym('check'):''}</button>
        <footer><span>${esc(prompt)}</span><div>
          <button data-reuse="${id}" aria-label="Reprendre les réglages" title="Reprendre les réglages">${sym('repeat')}</button>
          <button data-like="${id}" aria-label="Favori" title="Favori" aria-pressed="${!!j.favorite}">${sym('heart')}</button>
          <a download="Shopway-${id}.${suffix(j)}" aria-label="Télécharger" title="Télécharger">${sym('download')}</a>
        </div></footer>
      </article>`;
    }
    function syncBar(){
      const bar=find('.mu-batch');
      if(!bar)return;
      const chosen=[...visible,...failures].filter(j=>picks.has(j.id));
      for(const id of picks)if(!chosen.some(j=>j.id===id))picks.delete(id);
      bar.hidden=!chosen.length;
      root.classList.toggle('mu-picking',!!chosen.length);
      if(!chosen.length)return;
      const failed=chosen[0].status==='failed';
      const retryable=chosen.filter(canRetry);
      const retryLabel=retryable.every(j=>j.category==='video')?'les vidéos':retryable.every(j=>j.category==='image')?'les images':'la sélection';
      const all=chosen.every(j=>j.favorite);
      bar.innerHTML=`<strong>${chosen.length}</strong>${[
        ['all','check','Tout sélectionner'],['download','download','Télécharger'],['folder','folder','Classer dans un dossier'],
        ['duplicate','copy','Dupliquer'],['favorite','heart',all?'Retirer des favoris':'Ajouter aux favoris'],
        ...(retryable.length?[['retryVideos','repeat','Relancer '+retryLabel+' ('+retryable.length+')']]:[]),
        ['pdf','file-down','Exporter en PDF'],['delete','trash',failed?'Supprimer les échecs ('+chosen.length+')':'Supprimer'],['clear','cross','Désélectionner']
      ].filter(([k])=>!failed||['retryVideos','delete','clear'].includes(k)).map(([k,i,label])=>`<button data-batch="${k}" aria-label="${label}" title="${label}" ${processing?'disabled':''}>${sym(i)}${k==='retryVideos'||(failed&&k==='delete')?label:k==='pdf'?'<small>PDF</small>':''}</button>`).join('')}`;
    }
    function redraw(){
      find('.mu-gallery').innerHTML=gallery();previews();
    }
    function saveBlob(blob,name){
      const a=document.createElement('a');
      a.href=URL.createObjectURL(blob);a.download=name;a.click();
      setTimeout(()=>URL.revokeObjectURL(a.href),60000);
    }
    function canRetry(j){
      return j.status==='failed'&&['image','video'].includes(j.category);
    }
    async function retryFailures(items){
      const selectedJobs=items.filter(canRetry);
      if(!selectedJobs.length||busy||dialog.open)return;
      if(!connected)return toast('Connecte ArgoLink pour relancer les créations.');
      const images=selectedJobs.filter(j=>j.category==='image');
      const count=images.reduce((n,j)=>n+(j.draft.count||1),0);
      const videos=selectedJobs.length-images.length;
      const summary=[count&&count+' image'+(count>1?'s':''),videos&&videos+' vidéo'+(videos>1?'s':'')].filter(Boolean).join(' et ');
      const costs=selectedJobs.map(j=>{
        const m=models.find(m=>m.id===j.model);
        if(j.category==='image'){
          const rate=m?.photo?.rates?.[j.draft.resolution?.toLowerCase()]??(m?.resolution===j.draft.resolution?m?.rate:null);
          return rate==null||j.draft.quality?null:rate*(j.draft.count||1);
        }
        if(j.draft.video?.videos.length||!j.draft.duration)return null;
        const rate=j.model==='muse-video-2'?.00756:m?.videoOptions?.rates[j.draft.resolution]??m?.rate;
        return rate==null?null:rate*j.draft.duration;
      });
      const total=costs.every(c=>c!=null)?window.shopwayEuro(costs.reduce((sum,c)=>sum+c,0)):null;
      dialog.onclose=null;dialog.oncancel=null;
      dialog.innerHTML=`<form method="dialog" class="mu-person"><h2>Relancer ${summary} ?</h2>
        <p>Chaque création reprend son prompt, ses références et ses réglages. Les autres échecs restent dans la galerie.</p>
        ${images.length?'<p>Vérifie l’historique ArgoLink avant de confirmer. Une image déjà produite peut être facturée une seconde fois.</p>':''}
        <strong>Nouvelle génération payante sur ArgoLink${total?' · ≈ '+total:' · tarif variable'}</strong>
        <div><button value="cancel">Annuler</button><button class="mu-primary" value="retry">Confirmer la relance</button></div></form>`;
      dialog.returnValue='';
      await new Promise(resolve=>{dialog.addEventListener('close',resolve,{once:true});dialog.showModal();});
      if(!active()||dialog.returnValue!=='retry'||processing)return;
      processing=true;
      picks.clear();
      search='';filter='all';folder='';
      const pending=selectedJobs.map(j=>({...j,id:crypto.randomUUID(),local:true,status:'sending',at:Date.now(),progress:0,etaAt:null}));
      jobs=[...pending,...jobs.filter(j=>!selectedJobs.includes(j))];
      render();
      try{
        const results=await Promise.allSettled(selectedJobs.map(async(j,i)=>{
          const retry=await mac('Retry',j.id,{confirmed:true});
          Object.assign(pending[i],retry,{local:false});
          if(active())schedule(500);
        }));
        if(!active())return;
        const errors=results.filter(r=>r.status==='rejected');
        await load();
        if(errors.length)toast(errors.length+' envoi(s) à vérifier. '+errors[0].reason.message,'error');
        else toast('Relance effectuée pour '+summary+'.');
      }finally{processing=false;if(active())syncBar();}
    }
    async function batch(action,items){
      if(processing||!items.length)return;
      if(action==='retryVideos')return retryFailures(items);
      if(action==='all'||action==='clear'){
        picks.clear();
        if(action==='all')visible.forEach(j=>picks.add(j.id));
        redraw();return;
      }
      let dest='';
      if(action==='folder'||action==='delete'){
        const move=action==='folder';
        const failed=items.every(j=>j.status==='failed');
        dialog.onclose=null;dialog.oncancel=null;
        dialog.innerHTML=`<form class="mu-person"><header><h2>${move?'Classer dans un dossier':failed?'Supprimer les échecs sélectionnés ?':'Supprimer la sélection ?'}</h2><button type="button" aria-label="Fermer">${sym('cross')}</button></header>
          ${move?`<label>Dossier existant<select><option value="">Aucun dossier</option>${folders().map(n=>`<option>${esc(n)}</option>`).join('')}</select></label>
          <label>Nouveau dossier<input maxlength="64" placeholder="Nom du dossier"></label>`:failed?`<p>Nombre d’échecs à retirer de la galerie : ${items.length}</p>`:`<p>Les fichiers sélectionnés (${items.length}) seront supprimés définitivement du Mac.</p>`}
          <button class="mu-primary">${move?'Appliquer':'Supprimer'}</button></form>`;
        const form=dialog.querySelector('form');
        form.querySelector('button').onclick=()=>dialog.close('cancel');
        dialog.returnValue='';
        form.onsubmit=e=>{e.preventDefault();if(move)dest=form.querySelector('input').value.trim()||form.querySelector('select').value;dialog.close('apply');};
        await new Promise(resolve=>{dialog.addEventListener('close',resolve,{once:true});dialog.showModal();});
        if(!active()||dialog.returnValue!=='apply')return;
      }
      processing=true;syncBar();
      try{
        if(action==='download'||action==='pdf'){
          await window.shopwayExport(items,action,movie,suffix,saveBlob);
          return;
        }
        const favorite=!items.every(j=>j.favorite);
        for(const j of items){
          if(!active())break;
          if(action==='favorite')j.favorite=(await mac('Favorite',j.id,{favorite})).favorite;
          if(action==='folder')j.folder=(await mac('Folder',j.id,{folder:dest})).folder;
          if(action==='duplicate')jobs.unshift(await mac('Duplicate',j.id));
          if(action==='delete'){
            await mac('RemoveJob',j.id,{confirmed:true});
            jobs=jobs.filter(a=>a.id!==j.id);
            URL.revokeObjectURL(urls.get(j.id));urls.delete(j.id);movies.delete(j.id);
          }
          picks.delete(j.id);
        }
        if(action==='folder')folder=dest;
      }catch(err){toast(err.message,'error');}
      finally{processing=false;if(active())render();}
    }
    const layoutKey='shopway:gallery:v1';
    const layout={mode:'original',size:2,group:false,title:true,brand:true,quality:true,time:true};
    try{
      const saved=JSON.parse(localStorage.getItem(layoutKey));
      for(const key of Object.keys(layout))if(key!=='group'&&typeof saved?.[key]===typeof layout[key])layout[key]=saved[key];
    }catch{}
    function arrangement(){
      return `<button class="mu-layout-trigger" popovertarget="mu-layout">${sym('grid')}Disposition</button>
       <section id="mu-layout" popover aria-label="Disposition des créations">
        <b>Disposition des créations</b>
        <div class="mu-formats">${[['row','Ligne'],['original','Original'],['square','Carré']].map(([key,name])=>
          `<button data-format="${key}"><i></i>${name}</button>`).join('')}</div>
        <div class="mu-sizing">Taille<button data-resize="-1" aria-label="Réduire">−</button><input type="range" min="0" max="4" step="1" aria-label="Taille des créations"><button data-resize="1" aria-label="Agrandir">+</button></div>
        ${labels[tool]?'':`<div class="mu-order">Variantes<div title="Rapprocher les créations issues du même prompt"><button data-group="yes">Grouper</button><button data-group="no">Séparer</button></div></div>
        <span>Champs</span><div class="mu-fields">${[['brand','Modèle'],['quality','Format'],['time','Temps'],['title','Titre']].map(([key,name])=>`<button data-display="${key}">${name}</button>`).join('')}</div>`}
       </section>`;
    }
    function applyLayout(){
      const box=find('#mu-layout');
      shell.dataset.format=layout.mode;
      shell.dataset.size=layout.size;
      shell.style.setProperty('--shot-width',[105,137,178,239,360][layout.size]+'px');
      for(const field of ['brand','quality','time','title'])shell.classList.toggle('hide-'+field,!layout[field]);
      box.querySelectorAll('button').forEach(button=>{
        const {format,resize,group,display}=button.dataset;
        if(resize)button.disabled=layout.size+Number(resize)<0||layout.size+Number(resize)>4;
        else button.setAttribute('aria-pressed',String(format?layout.mode===format:group?layout.group===(group==='yes'):layout[display]));
      });
      const range=box.querySelector('input');
      range.value=layout.size;
      range.style.setProperty('--progress',layout.size*25+'%');
    }
    function changeLayout(el){
      const {format,resize,group,display}=el.dataset;
      if(format)layout.mode=format;
      else if(group){
        layout.group=group==='yes';
        find('.mu-gallery').innerHTML=gallery();previews();
      }else if(display)layout[display]=!layout[display];
      else layout.size=resize?layout.size+Number(resize):Number(el.value);
      applyLayout();
      try{localStorage.setItem(layoutKey,JSON.stringify(layout));}catch{}
    }
    let generated=true;
    const finishedImage=j=>j.category==='image'&&j.status==='done';
    const dayOf=at=>new Date(at).setHours(0,0,0,0);
    const newest=(a,b)=>b.at-a.at;
    let today=dayOf(Date.now());
    function dateLabel(day){
      if(day===today)return 'Aujourd’hui';
      const yesterday=new Date(today);
      yesterday.setDate(yesterday.getDate()-1);
      if(day===+yesterday)return 'Hier';
      return new Date(day).toLocaleDateString('fr-FR',{day:'numeric',month:'long',year:'numeric'});
    }
    function dayHeading(items,i){
      const day=dayOf(items[i].at);
      if(i&&day===dayOf(items[i-1].at))return '';
      return `<h3 class="mu-day" data-day="${day}">${dateLabel(day)}</h3>`;
    }
    function gallery(){
      failures=[];
      const picker=['images','portrait','room'].includes(tool)&&jobs.some(finishedImage);
      const tabs=picker?`<div class="mu-source">
        <button data-source="generated" aria-pressed="${generated}">Images générées</button>
        <button data-source="assets" aria-pressed="${!generated}">Mes références</button>
      </div>`:'';
      if(picker&&generated){
        visible=[];
        const images=jobs.filter(finishedImage).sort(newest).filter(j=>[j.name,j.model,j.draft?.scene].join(' ').toLowerCase().includes(search.toLowerCase()));
        return tabs+(images.length?`<div class="mu-grid">${images.map((j,i)=>dayHeading(images,i)+`<button class="mu-use" data-attach="${tool}" data-id="${j.id}" title="${esc(j.draft?.scene||j.name||'Image')}">${result(j)}<span>${sym('check')} Confirmer</span></button>`).join('')}</div>`:'<p>Aucun résultat</p>');
      }
      const refs=!!labels[tool];
      if(folder&&!folders().includes(folder))folder='';
      const list=(refs?assets.filter(a=>a.kind===tool):jobs.filter(j=>!folder||j.folder===folder).filter(j=>filter==='all'||filter==='favorites'&&j.favorite||j.status===filter||filter==='pending'&&generating(j)))
        .filter(a=>[a.name,a.model,a.draft?.scene,a.draft?.script].join(' ').toLowerCase().includes(search.toLowerCase()));
      if(!refs){
        list.sort(newest);
        failures=list.filter(j=>j.status==='failed');
      }
      if(layout.group&&!refs){
        const groups=new Map();
        for(const item of list){
          const prompt=item.draft?.scene||item.draft?.script;
          const key=prompt?dayOf(item.at)+'/'+prompt:item;
          if(!groups.has(key))groups.set(key,[]);
          groups.get(key).push(item);
        }
        list.splice(0,list.length,...Array.from(groups.values()).flat());
      }
      visible=refs?[]:list.filter(a=>a.status==='done'&&a.category!=='chat');
      const status={pending:'En cours',sending:'Envoi à vérifier',unknown:'Vérifie la console ArgoLink avant de relancer',failed:'Échec',expired:'Expirée',done:'Terminée'};
      if(!list.length)return tabs+`<div class="mu-empty"><div><i></i><i>${sym(refs?tools[tool][1]:'play')}</i><i></i></div>
        <b>${search||filter!=='all'?'Aucun résultat':refs?'Aucune référence':'Ta galerie'}</b>
        <p>${refs?'Importe un fichier pour commencer.':'Tes créations apparaîtront ici.'}</p>
        ${!refs&&!search&&filter==='all'?`<button data-tool="portrait">${sym('plus')} Choisir un personnage</button>`:''}</div>`;
      const cleanup=failures.length?`<div class="mu-cleanup"><button data-batch="failures">${sym('check')} Sélectionner tous les échecs (${failures.length})</button></div>`:'';
      return tabs+cleanup+`<div class="mu-grid">${list.map((a,i)=>refs?`<article class="mu-card" data-chosen="${selected(a)}">
          ${a.kind==='voice'?`<audio controls data-media="${a.id}"></audio>`:`<button data-select="${a.id}">${thumb(a)}</button>`}
          <b>${esc(a.name)}</b>${kinds[a.kind]?`<small>${esc(fullTag(a))}${a.angles?.length?' · '+(a.angles.length+1)+' photos':''}${a.voiceId?' · '+esc(asset(a.voiceId)?.name||''):''}</small>`:''}<div><button data-select="${a.id}">${selected(a)?sym('check')+' Retirer':'Confirmer'}</button>${kinds[a.kind]?`<button data-edit-ref="${a.id}" aria-label="Modifier ${esc(a.name)}">${sym('pencil')}</button>`:''}<button data-delete="${a.id}" title="Supprimer du Mac">${sym('trash')}</button></div>
        </article>`:dayHeading(list,i)+(waitingCount(a)>1?waitingBatch(a):a.status==='done'&&['video','image'].includes(a.category)?compactCard(a):`<article class="mu-card${a.status==='failed'?' mu-failure':''}" data-picked="${picks.has(a.id)}">
          ${a.status==='failed'?`<button data-pick="${a.id}" aria-label="Sélectionner l’échec ${esc(a.draft.scene?.slice(0,50)||'')}" aria-pressed="${picks.has(a.id)}">${picks.has(a.id)?sym('check'):''}</button>`:''}
          ${a.status==='done'&&a.category==='image'?`<button class="mu-open" data-view="${a.id}" aria-label="Agrandir l’image">${result(a)}${a.favorite?sym('heart'):''}</button>`:a.status==='done'?result(a):generating(a)?waitingCard(a):`<div class="mu-status">${sym('video')}${status[a.status]}</div>`}
          <b>${esc(a.draft.scene||a.draft.script)}</b>
          <small>${esc(a.name||'Muse Video 2')} · ${new Date(a.at).toLocaleDateString('fr-FR')}${a.draft.duration?' · '+a.draft.duration+' s':''} ${esc(a.draft.ratio||'')} ${esc(a.draft.resolution?.toUpperCase()||'')}</small>
          ${a.status==='done'&&['image/jpeg','image/png'].includes(a.mime)?`<div><button data-attach="portrait" data-id="${a.id}">+ Personnage</button><button data-attach="room" data-id="${a.id}">+ Décor</button></div>`:''}
          ${a.completedAt?`<small>Généré en ${elapsed(Math.round((a.completedAt-a.at)/1000))}</small>`:''}
          <div>${a.status==='done'&&['video','audio'].includes(a.category)?`<button data-view="${a.id}" aria-label="Agrandir">${sym('expand')}</button>`:''}<button data-reuse="${a.id}">${sym('repeat')} Reprendre</button>${a.status==='done'&&a.category==='video'?`<button data-clean="${a.id}">Nettoyer</button>`:''}${a.status==='done'&&a.category!=='chat'?`<a download="Shopway-${a.id}.${suffix(a)}" title="Télécharger">${sym('download')}</a>`:''}</div>
        </article>`)).join('')}</div>`;
    }
    function render(){
      if(!active())return;
      hideMenu();
      const refs=!!labels[tool];
      shell.setAttribute('aria-busy',String(loading));
      shell.innerHTML=`<div class="mu-left">
        <nav>${['video','images','voice','portrait','room'].map(toolBtn).join('')}</nav>
        ${tool==='video'?(current?composer():video()):refs?reference():plugins()}</div>
        <div class="mu-right">
          <div class="mu-toolbar">${pick()}
          ${arrangement()}
          ${refs?'':`<select aria-label="Filtrer les créations" data-filter><option value="all">Toutes</option><option value="favorites">Favoris</option><option value="pending">En cours</option><option value="done">Terminées</option><option value="failed">Échecs</option></select>`}
          <label>${sym('search')}<input type="search" aria-label="Rechercher dans la galerie" placeholder="Rechercher" value="${esc(search)}"></label></div>
          ${error?`<div class="mu-notice" role="alert"><span>${esc(error)}</span><button data-mu="retry">Réessayer</button></div>`:''}
          ${!refs&&folders().length?`<select data-folder aria-label="Dossier de la galerie"><option value="">Tous les dossiers</option>${folders().map(n=>`<option ${folder===n?'selected':''}>${esc(n)}</option>`).join('')}</select>`:''}
          <div class="mu-batch" role="toolbar" aria-label="Actions sur la sélection" hidden></div>
          <div class="mu-gallery">${gallery()}</div>
        </div>`;
      applyLayout();
      const output=find('#mu-output');
      if(output)output.ontoggle=e=>{
        if(e.newState!=='open')return;
        const rect=find('.mu-row[popovertarget]').getBoundingClientRect();
        const {width,height}=output.getBoundingClientRect();
        output.style.left=Math.max(12,Math.min(rect.left,innerWidth-width-12))+'px';
        output.style.top=Math.max(12,Math.min(rect.top>height+20?rect.top-height-8:rect.bottom+8,innerHeight-height-12))+'px';
      };
      const box=find('#mu-layout');
      box.onbeforetoggle=e=>{
        if(e.newState!=='open')return;
        const rect=find('.mu-layout-trigger').getBoundingClientRect();
        box.style.left=Math.max(8,Math.min(rect.left,innerWidth-270))+'px';
        box.style.top=Math.max(8,Math.min(rect.bottom+8,innerHeight-350))+'px';
      };
      countPrompt();
      if(find('[data-filter]'))find('[data-filter]').value=filter;
      previews();
    }
    function show(k){
      if(busy)return;
      tool=k;filter='all';search='';generated=k==='images';
      render();
    }
    function finishReference(){
      if(labels[tool]){
        if(current&&!imageMode()&&!current.voiceRef)current=null;
        tool='video';filter='all';search='';
      }
      render();
    }
    function toggle(a){
      if(imageMode()){
        if(a.kind==='images'){
          if(!selected(a)&&visuals().length>=current.photo.maxRefs)return toast('Nombre maximal de références atteint.');
          if(selected(a))detachImage(photo,a.id);else photo.images.push(a.id);
        }else{
          replaceTag(asset(photo[a.kind]),selected(a)?'':fullTag(a));
          assign(a.kind,selected(a)?null:a.id);
        }
        finishReference();return;
      }
      if(a.kind==='images'){
        if(!selected(a)&&d.images.length>=18)return toast('18 images complémentaires maximum.');
        if(selected(a))detachImage(d,a.id);else d.images.push(a.id);
      }else{
        replaceTag(asset(d[a.kind]),selected(a)?'':fullTag(a));
        if(a.kind==='voice'&&selected(a)&&asset(d.portrait)?.voiceId){
          d.sound=false;d.voice=null;
        }else assign(a.kind,selected(a)?null:a.id);
        if(d.voice)d.sound=true;
      }
      changed();
      finishReference();
    }
    const generating=j=>j.status==='pending'||j.status==='sending';
    const elapsed=s=>s<60?s+' s':Math.floor(s/60)+' min '+String(s%60).padStart(2,'0')+' s';
    function waitingCount(job){
      return job.category==='image'&&generating(job)&&Number.isSafeInteger(job.draft.count)?job.draft.count:1;
    }
    function waitingBatch(job){
      // Une seule requête fournisseur, une case par résultat attendu.
      const count=waitingCount(job);
      return Array.from({length:count},(_,i)=>`<article class="mu-card" data-waiting-image>
        ${waitingCard(job)}
        <b>Image ${i+1} sur ${count}</b>
        <small>${esc(job.name||job.model)} · ${esc(job.draft.resolution?.toUpperCase()||'')}</small>
      </article>`).join('');
    }
    function waitingCard(j){
      const cover=asset(j.draft.portrait||j.draft.room||j.draft.images?.[0]);
      return `<div class="mu-status mu-flow" data-progress="${j.id}">
        ${cover?thumb(cover):''}<i></i><i></i><i></i>
        <section><strong></strong><div class="mu-meter"><span></span></div><b></b><small></small></section></div>`;
    }
    function tick(){
      if(!active())return;
      const now=Date.now();
      if(dayOf(now)!==today){
        today=dayOf(now);
        root.querySelectorAll('[data-day]').forEach(n=>n.textContent=dateLabel(Number(n.dataset.day)));
      }
      root.querySelectorAll('[data-progress]').forEach(node=>{
        const j=jobs.find(a=>a.id===node.dataset.progress);
        if(!j)return;
        const spent=Math.max(0,Math.floor((now-j.at)/1000));
        const recent=jobs.filter(a=>a.model===j.model&&a.status==='done'&&a.completedAt>a.at).slice(0,8).map(a=>a.completedAt-a.at).sort((a,b)=>a-b);
        const estimate=j.category==='image'&&recent.length?recent[Math.floor(recent.length/2)]:0;
        const remaining=j.etaAt?Math.ceil((j.etaAt-now)/1000):estimate?Math.ceil((j.at+estimate-now)/1000):null;
        const pct=Number.isInteger(j.progress)?j.progress:null;
        const fraction=pct!==null?pct/100:estimate?Math.min(.92,spent*1000/estimate):.45*spent/(spent+50);
        node.style.setProperty('--soft',(22-19*fraction)+'px');
        node.style.setProperty('--wash',String(1-.7*fraction));
        node.classList.toggle('mu-indeterminate',pct===null&&!estimate);
        node.querySelector('.mu-meter span').style.width=(fraction*100)+'%';
        node.querySelector('strong').textContent=j.interrupted?'Reconnexion…':j.status==='sending'&&j.category==='video'?'Envoi…':'En cours'+(pct!==null?' · '+pct+' %':'');
        node.querySelector('b').textContent=j.interrupted?'Nouvel essai automatique':remaining>0?'≈ '+elapsed(remaining)+' restantes':remaining!==null?'Finalisation…':j.category==='image'?'Création de l’image':j.category==='video'?'Estimation à venir':'Traitement…';
        node.querySelector('small').textContent=elapsed(spent)+' écoulées'+(estimate?' · estimation locale':'');
      });
    }
    const clock=setInterval(tick,1000);
    function schedule(delay=12000){
      clearTimeout(timer);
      if(active()&&connected&&jobs.some(generating))timer=setTimeout(poll,delay);
    }
    async function poll(){
      if(!active()||!connected)return;
      const waiting=jobs.filter(j=>generating(j)&&!j.local);
      // Le worker MCP et le relais web ne partagent pas le registre en mémoire
      // de Poll. Lire une seule fois les états persistés des images synchrones.
      let snapshot;
      const sharedState=()=>snapshot??=mac('State');
      await Promise.all(waiting.map(async j=>{
        try{
          let update;
          if(j.category==='image'&&j.status==='sending'){
            update=(await sharedState()).jobs.find(item=>item.id===j.id);
            // Délai fournisseur puis téléchargement de chaque image. Un envoi
            // abandonné doit rester à vérifier, sans nouvelle soumission.
            const deadline=j.at+600000+90000*Math.max(1,waitingCount(j));
            if(!update||(update.status==='sending'&&Date.now()>deadline))update={status:'unknown'};
          }else update=await mac('Poll',j.id);
          if(!active()||!jobs.includes(j))return;
          // Après rechargement, Poll ne renvoie que le premier fichier du lot.
          if(waitingCount(j)>1&&update.status==='done'){
            const state=await sharedState();
            if(!active()||!jobs.includes(j))return;
            const known=new Set(jobs.map(job=>job.id));
            jobs.push(...state.jobs.filter(job=>job.category==='image'&&job.status==='done'&&!known.has(job.id)));
          }
          Object.assign(j,update,{interrupted:false});
          if(!generating(j)){
            find('.mu-gallery').innerHTML=gallery();previews();
          }
        }catch{j.interrupted=true;}
      }));
      tick();schedule();
    }
    let lastSubmission=-Infinity;
    function submit(op,key,body,stub){
      // Un double clic ne doit pas créer deux tâches, même si le relais répond immédiatement.
      const now=performance.now();
      if(busy||now-lastSubmission<700)return;
      lastSubmission=now;
      jobs.unshift({id:key,at:Date.now(),status:'sending',local:true,...stub});
      search='';filter='all';folder='';layout.group=false;
      const send=async()=>{
        try{
          const j=await mac(op,key,body);
          const {extras=[],...first}=j;
          const results=[first,...extras];
          const ids=new Set([key,...results.map(a=>a.id)]);
          jobs=[...results,...jobs.filter(a=>!ids.has(a.id))];
          if(first.category==='image'&&first.status==='done'&&body.count>1+extras.length){
            toast('ArgoLink a renvoyé '+(1+extras.length)+' image(s) sur '+body.count+'. Vérifie ton historique avant de relancer.');
          }
          schedule(500);
        }catch(e){
          if(active()&&stub.category==='image'){
            const pending=jobs.find(a=>a.id===key);
            if(pending){pending.local=false;schedule(500);}
          }else if(active())await load();
          throw e;
        }
      };
      if(stub.category!=='image')return run(send);
      // Chaque envoi conserve son brouillon. Ne pas reconstruire le champ en cours de saisie.
      render();
      send().catch(e=>{if(active())toast(e.message,'error');}).finally(()=>{
        if(!active()||!find('.mu-gallery'))return;
        find('.mu-gallery').innerHTML=gallery();previews();
      });
    }

    async function load(){
      clearTimeout(timer);
      loading=true;error='';render();
      await save();
      try{
        const r=await mac('State');
        if(!Array.isArray(r.assets))throw Error('Relance Création Shopway.command pour mettre à jour le moteur.');
        ready=true;connected=r.configured;assets=r.assets;jobs=r.jobs;scenes=r.scenes||[];
        if(!dirty){
          d=r.draft||empty();
          if(d.sound&&!d.voice)d.voice=asset(d.portrait)?.voiceId||null;
        }
        else await save();
        schedule(400);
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
      if(!f||!ready||busy||dialog.open)return;
      const kind=tool;
      if(f.size>(kind==='voice'?15000000:20971520))return toast('Fichier trop volumineux.','error');
      if(kind==='images'&&d.images.length>=18)return toast('Retire d’abord une image.');
      await run(async()=>{
        const a=await mac('Add','',f,{kind,name:f.name.slice(0,120)});
        assets.unshift(a);
        if(active()){generated=false;toggle(a);await save();}
      });
    }
    function attachGenerated(j,kind){
      if(!ready||busy||dialog.open||!j||!finishedImage(j))return;
      const state=working();
      const name=((j.name||'Image')+' · '+new Date(j.at).toLocaleString('fr-FR')+' · '+j.id.slice(-8)).slice(-120);
      const existing=assets.find(a=>a.kind===kind&&a.name===name);
      if(existing&&selected(existing)){finishReference();return toast('Cette référence est déjà sélectionnée.');}
      if(imageMode()&&visuals().length>=current.photo.maxRefs&&(kind==='images'||!state[kind]))return toast('Nombre maximal de références atteint.');
      if(!imageMode()&&kind==='images'&&d.images.length>=18)return toast('18 images complémentaires maximum.');
      return run(async()=>{
        let a=existing;
        if(!a){
          const blob=await compatibleImage(await movie(j.id));
          if(!active())return;
          if(blob.size>20971520)throw Error('Image de plus de 20 Mo. Réduis-la avant import.');
          a=await mac('Add','',blob,{kind,name});
          assets.unshift(a);
        }
        if(!active())return;
        if(!imageMode()&&!current?.voiceRef)current=null;
        toggle(a);await save();
        toast(kind==='images'?'Image jointe au prompt.':labels[kind]+' ajouté.');
      });
    }
    let dragged,zone;
    function highlightDrop(next){
      if(zone===next)return;
      zone?.removeAttribute('data-dropping');
      zone=next;
      if(zone)zone.dataset.dropping=({portrait:'+ Personnage',room:'+ Décor',images:'+ Image'})[zone.dataset.tool]||'+ Joindre l’image';
    }
    function clearDrag(){highlightDrop(null);dragged=null;}
    root.ondragstart=e=>{
      const img=e.target.closest('.mu-shot img[data-job]');
      if(!img||busy||tool!=='video'||(current&&!imageMode()&&!film()))return;
      dragged=jobs.find(j=>j.id===img.dataset.media&&finishedImage(j));
      if(!dragged)return;
      const dt=e.dataTransfer;
      dt.clearData();dt.setData('application/x-shopway-image',dragged.id);dt.effectAllowed='copy';
      const ghost=img.cloneNode();
      ghost.className='mu-drag-preview';
      document.body.append(ghost);
      dt.setDragImage(ghost,36,44);
      setTimeout(()=>ghost.remove(),0);
    };
    const dropZone=e=>e.target.closest('.mu-film-slot[data-slot=images],.mu-film + .mu-editor,.mu-scene,.mu-photo-drop,.mu-refs [data-tool]:not([data-tool=voice])');
    root.ondragend=clearDrag;
    root.ondragleave=e=>{if(zone&&!zone.contains(e.relatedTarget))highlightDrop(null);};
    root.ondragover=e=>{
      if(dragged){
        e.preventDefault();highlightDrop(dropZone(e));
        e.dataTransfer.dropEffect=zone?'copy':'none';
      }else if(labels[tool]||imageMode()||film())e.preventDefault();
    };
    root.ondrop=e=>{
      e.preventDefault();
      if(dragged){
        const j=dragged,target=dropZone(e);
        clearDrag();
        if(target&&film())return addFilm('images',[j]);
        if(target&&e.dataTransfer.getData('application/x-shopway-image')===j.id)return attachGenerated(j,target.dataset.tool||'images');
        return;
      }
      if(dialog.open)return;
      if(film()){
        const files=[...e.dataTransfer.files],slot=Object.keys(slots).find(k=>files.every(f=>slots[k][1].split(',').includes(f.type)));
        return slot?addFilm(slot,files):toast('Dépose un seul type de média à la fois.');
      }
      if(imageMode()&&['video','images'].includes(tool))return addPhotos([...e.dataTransfer.files]);
      if(tool==='portrait'&&e.dataTransfer.files.length>1)return editReference(tool,null,null,[...e.dataTransfer.files]);
      if(labels[tool])upload(e.dataTransfer.files[0]);};
    root.oncompositionend=e=>{if(e.target===scene())syncScene(e.target);};
    root.oninput=e=>{
      if(e.target.closest('#mu-layout'))return changeLayout(e.target);
      const el=e.target;
      if(dialog.contains(el))return;
      if(el.closest('.mu-mentions')){menu.query=el.value;updateOptions();return;}
      if(el.dataset.field==='scene'&&!e.isComposing)return syncScene(el);
      if(film()&&el.hasAttribute('data-voices')){other.video.voices=el.value.split(',').map(x=>x.trim()).filter(Boolean);return;}
      if(film()&&el.hasAttribute('data-time-index')){(other.video.times??=[])[Number(el.dataset.timeIndex)]=Number(el.value);return;}
      if(el.dataset.field==='other'){other.prompt=el.value;if(film()&&!e.isComposing)suggestFilm(el);return;}
      if(el.type==='search'){
        search=el.value;find('.mu-gallery').innerHTML=gallery();previews();
      }else if(el.tagName==='TEXTAREA'){
        d[el.dataset.field]=el.value;changed();
      }
    };
    root.onchange=e=>{
      const el=e.target,k=el.dataset.field;
      if(dialog.contains(el))return;
      if(film()||extra()){
        if(el.hasAttribute('data-person')){setFilmPerson(asset(el.value));return render();}
        if(el.dataset.filmFile)return addFilm(el.dataset.filmFile,[...el.files]);
        if(el.dataset.filmPick&&el.value){
          const slot=el.dataset.filmPick;
          return addFilm(slot,availableMedia(slot).filter(a=>a.id===el.value));
        }
        if(el.dataset.extra){
          extra()[el.dataset.extra]=el.tagName==='SELECT'?el.value:Number(el.value);
          return;
        }
        const key=el.dataset.film;
        if(key){
          if(key==='mode'){
            if(el.value==='classic'){
              if(current.id==='muse-video-2')current=null;
              delete other.video;
              return render();
            }
            const old=other.video;
            setMode(el.value);
            for(const slot of Object.keys(slots))other.video[slot]=old[slot].slice(0,slotLimit(modeInfo(),slot));
            other.video.sound=old.sound;
          }else if(key==='sound')other.video.sound=el.checked;
          else if(key==='seed')other.video.seed=el.value?Number(el.value):undefined;
          else other[key]=key==='duration'?Number(el.value):el.value;
          return render();
        }
      }
      if(el.hasAttribute('data-scene-copy')&&el.value){
        const scene=scenes.find(a=>a.id===el.value);
        return run(async()=>{
          const a=await mac('Copy',scene.id);
          assets.unshift(a);
          if(active()){generated=false;toggle(a);await save();}
        });
      }
      if(el.hasAttribute('data-photo-files')||el.type==='file'&&tool==='images'&&imageMode())return addPhotos([...el.files]);
      if(el.type==='file'&&tool==='portrait'&&el.files.length>1)return editReference(tool,null,null,[...el.files]);
      if(el.type==='file')return upload(el.files[0]);
      if(k==='photo-quality'||k==='photo-ratio'||k==='photo-resolution'){photo[k.slice(6)]=el.value;return updateOutput();}
      if(el.hasAttribute('data-folder')){folder=el.value;render();return;}
      if(el.hasAttribute('data-filter')){filter=el.value;render();return;}
      if(!k||el.tagName==='TEXTAREA')return;
      if(k==='format'||k==='seconds'){
        if(k==='format')other.ratio=el.value;else other.duration=Number(el.value);
        render();return;
      }
      if(k==='sound')d.voice=el.checked?asset(d.portrait)?.voiceId||null:null;
      d[k]=k==='duration'?Number(el.value):k==='sound'?el.checked:el.value;
      changed();
      if(el.closest('#mu-output'))return updateOutput();
      render();
    };
    async function generateMuse(){
      if(!connected)return show('plugins');
      if(!d.scene.trim()&&!d.script.trim()){scene().focus();return toast('Décris la scène ou ajoute un dialogue.');}
      if(d.voice&&!d.portrait&&!d.room&&!d.images.length)return toast('Ajoute une image avec la voix.');
      if(!d.sound&&(d.script.trim()||d.voice))return toast('Active le son pour le dialogue ou la voix.');
      const snapshot=structuredClone(d);
      await save();
      if(!active()||dialog.open||dirty||tool!=='video'||current||busy||JSON.stringify(d)!==JSON.stringify(snapshot))return;
      if(promptBytes>40000)return toast('Muse accepte 40 000 octets. Raccourcis le prompt complet.','error');
      const unknown=tokens(d.scene).find(t=>!['image','audio'].includes(t)&&!linked(t));
      if(unknown)return toast('Choisis @'+unknown+' dans la liste. Un personnage et un environnement par scène.');
      const key=crypto.randomUUID();
      submit('Generate',key,{confirmed:true,draft:snapshot},{model:'muse-video-2',category:'video',name:'Muse Video 2',draft:snapshot});
    }
    root.onclick=e=>{
      const control=e.target.closest('#mu-layout button');
      if(control)return changeLayout(control);
      if(e.target.closest('.mu-layout-trigger,[popovertarget=mu-output],#mu-output'))return;
      const b=e.target.closest('button');
      if(!b||dialog.contains(b))return;
      if(b.dataset.source){
        generated=b.dataset.source==='generated';
        find('.mu-gallery').innerHTML=gallery();previews();return;
      }
      if(b.dataset.batch==='failures'&&!processing){
        picks.clear();
        failures.forEach(j=>picks.add(j.id));
        return redraw();
      }
      if(b.dataset.pick){
        if(processing)return;
        const id=b.dataset.pick;
        if(failures.some(j=>j.id===id)!==failures.some(j=>picks.has(j.id))){
          picks.clear();
          picks.add(id);
          return redraw();
        }
        if(picks.has(id))picks.delete(id);else picks.add(id);
        b.setAttribute('aria-pressed',String(picks.has(id)));
        b.closest('article').dataset.picked=String(picks.has(id));
        b.innerHTML=picks.has(id)?sym('check'):'';
        return syncBar();
      }
      if(b.dataset.like)return batch('favorite',jobs.filter(j=>j.id===b.dataset.like));
      if(b.dataset.batch)return batch(b.dataset.batch,b.dataset.batch==='all'?visible:[...visible,...failures].filter(j=>picks.has(j.id)));
      const {mu,tool:k,select,delete:remove,reuse}=b.dataset;
      if(k){
        if(busy)return;
        const nav=b.closest('.mu-left nav,.mu-picker');
        if(nav&&k==='images')return picker('image',false,null,true);
        if(k==='video'&&(nav||tool==='voice')&&current?.category!=='video')current=null;
        return show(k);
      }
      if(busy)return;
      if(b.hasAttribute('data-clear-person')){setFilmPerson(null);return render();}
      if(b.dataset.filmRemove&&(film()||extra())){
        if(other.video?.times)other.video.times.splice(Number(b.dataset.at),1);
        if(film()){
          const prefix=filmTags[b.dataset.filmRemove],removed=Number(b.dataset.at)+1;
          other.prompt=other.prompt.replace(tagPattern,(raw,key)=>{
            const match=key.toLowerCase().match(/^(img|audio|video)([1-9]\d*)$/);
            if(!match||match[1]!==prefix)return raw;
            const n=Number(match[2]);
            return n===removed?'':n>removed?'@'+prefix+(n-1):raw;
          });
        }
        slotIds(b.dataset.filmRemove).splice(Number(b.dataset.at),1);
        return render();
      }
      if(mu==='film'&&film())return generateFilm();
      if(mu==='photo')return generatePhoto();

      if(b.dataset.count){photo.count=Math.max(1,Math.min(current.photo.maxOutputs,photo.count+Number(b.dataset.count)));return render();}
      if(mu==='expand'){
        b.setAttribute('aria-pressed',String(find('.mu-editor').classList.toggle('mu-large')));
        scene().focus();return;
      }
      if(mu==='mention')return appendMention();
      if(b.dataset.token&&e.target.closest('.mu-token-action'))return toggle(asset(b.dataset.token));
      if(b.dataset.token)return chipMenu(b);
      if(b.hasAttribute('data-choice'))return pickChoice(b.dataset.choice);
      if(b.dataset.createRef)return editReference(b.dataset.createRef);
      if(b.dataset.editRef)return editReference(tool,asset(b.dataset.editRef));
      if(b.hasAttribute('data-clean'))return privacy(jobs.find(j=>j.id===b.dataset.clean));
      if(b.dataset.attach)return attachGenerated(jobs.find(j=>j.id===b.dataset.id),b.dataset.attach);
      if(select)return toggle(asset(select));
      if(remove&&confirm('Supprimer ce fichier du Mac pour ce profil ?'))return run(async()=>{
        await save();
        await mac('Delete',remove);
        const a=asset(remove);
        if(a.kind==='voice')for(const person of assets)if(person.voiceId===remove)person.voiceId=null;
        for(const state of [photo,d]){
          if(a.kind==='images')detachImage(state,a.id);
          else if(state[a.kind]===a.id){
            state[a.kind]=null;replaceTag(a,'',state);
            if(a.kind==='portrait'&&state===d)d.voice=null;
          }
        }
        changed();
        assets=assets.filter(x=>x!==a);
        if(urls.has(remove)){URL.revokeObjectURL(urls.get(remove));urls.delete(remove);}
      });
      if(b.dataset.view)return viewer(b.dataset.view);
      if(reuse){
        find('.mu-left').scrollIntoView({block:'start'});
        const job=jobs.find(j=>j.id===reuse);
        if(job.model&&(job.model!=='muse-video-2'||job.draft.video))return picker(job.category,false,job);
        current=null;
        const copy=structuredClone(job.draft);
        if([copy.room,copy.voice,copy.portrait,...copy.images].some(k=>k&&!asset(k)))return toast('Certaines références ont été supprimées.');
        d=copy;
        if(d.sound&&!d.voice)d.voice=asset(d.portrait)?.voiceId||null;
        changed();return show('video');
      }
      if(mu==='close-tools'){closeTools();find('[data-mu=tools]').focus();return;}
      if(mu==='tools'){
        const el=find('.mu-picker');
        el.hidden=!el.hidden;b.setAttribute('aria-expanded',String(!el.hidden));return;
      }
      if(mu==='models')return picker(tool==='images'?'image':tool==='voice'?'audio':current?.category||'video');
      if(mu==='other')return generateOther();
      if(mu==='plugins')return show('plugins');
      if(mu==='retry')return load();
      if(mu==='review')return generateMuse();
      if(mu==='mode'){
        dialog.innerHTML=`<form method="dialog" class="mu-video-choice">
          <header><h2>Mode vidéo</h2><button value="cancel" aria-label="Fermer">${sym('close')}</button></header>
          <fieldset><legend>À partir de quoi veux-tu créer ta vidéo ?</legend>
          <button value="advanced">${sym('video')}Images, vidéos et audio</button>
          <button value="text">${sym('note')}Texte seul</button>
          <button value="portrait">${sym('users')}Avec un personnage</button>
          <button value="images">${sym('media')}Avec des images</button>
          </fieldset>
          ${assets.some(selected)?'<p>« Texte seul » retire les références de cette scène.</p>':''}</form>`;
        dialog.returnValue='';
        dialog.onclose=()=>{
          if(dialog.returnValue==='advanced'){
            const draft={scene:d.scene,ratio:d.ratio,duration:d.duration,video:{mode:'multimodal_reference',person:d.portrait,images:[...d.images,d.room].filter(Boolean),videos:[],audios:d.voice?[d.voice]:[],sound:d.sound}};
            return picker('video',false,{model:'muse-video-2',draft});
          }
          if(dialog.returnValue==='text'){Object.assign(d,{portrait:null,voice:null,room:null,images:[]});changed();render();}
          else if(['portrait','images'].includes(dialog.returnValue))show(dialog.returnValue);
        };
        return dialog.showModal();
      }

      if(mu==='more'||mu==='less'){d.duration+=mu==='more'?1:-1;changed();}
      if(mu==='clear'){if(imageMode())photo.scene='';else{d.scene=d.script='';changed();}}
      render();
    };
    load();
  }
  return {page,mount,stop:()=>stop()};
};
