'use strict';
window.shopwayCollection=function({api,report,esc,icon,showModal,closeModal,state,avatar,refresh,draw,toast,goTasks}){
  const url=new URL(location.href);
  if(url.searchParams.get('page')==='studio' && ['create','captures','ideas','board','new','library','shoot','scenes'].includes(url.searchParams.get('tab'))){
    sessionStorage.setItem('shopway-editorial-tab',url.searchParams.get('tab'));

  }
  const savedTab=sessionStorage.getItem('shopway-editorial-tab');
  let working='',mode=['create','captures','ideas','shoot','board','library','scenes'].includes(savedTab)?savedTab:'new',focus='',busy=false,network='',progress='',term='',matches=null,sort='date',kind='',length='',theme='',selected=new Set();
  const el=s=>document.querySelector(s);
  // Objectives describe the intended effect on the viewer, independently of the visual format.
  const steps = [
    ['Acquisition', 'Attirer', 'Tap-in, tendances', 'Capter l’attention de nouvelles personnes.', 'reach'],
    ['Fidélisation', 'Fidéliser', 'Séries, build in public', 'Donner envie de revenir pour la suite.', 'series'],
    ['Identification', 'Créer du lien', 'Récits, quotidien, POV', 'Aider le public à se reconnaître dans une situation.', 'bond'],
    ['Expertise', 'Prouver', 'Cas clients, résultats', 'Montrer ton savoir-faire avec des exemples vérifiables.', 'proof'],
    ['Confiance', 'Rassurer', 'Coulisses, transparence', 'Montrer les limites, les échecs et les résultats réels.', 'trust'],
    ['Conversion', 'Convertir', 'CTA, messages privés', 'Inviter à répondre, réserver ou acheter.', 'convert'],
  ];
  const byGoal = new Map(steps.map(step=>[step[0],step]));
  const legacyGoals = {Découverte:'Acquisition', Proximité:'Identification', Preuve:'Expertise'};
  let funnel = url.searchParams.get('view')==='tunnel' || sessionStorage.getItem('shopway-collection-layout')==='tunnel';
  let activeGoal='all', moving=false, drag=null;
  const norm = value => value?.replace(/^https:\/\/(?:m|www)\./i,'https://').split(/[?#]/)[0].replace(/\/$/,'');
  function collectionData(){
    const data=state(), who=avatar(), captures=data.captures;
    const owners=new Map(captures.presets.map(p=>[p.code,p.avatar]));
    const targets=new Map();
    for(const card of captures.cards){
      const entry=card.entries.find(e=>{
        const profile=owners.get(e.preset);
        return profile===who || (profile==='both' && ['lio','chanel'].includes(who));
      });
      if(!entry)continue;
      const goal=legacyGoals[entry.goal]||entry.goal;
      const ref={stamp:entry.stamp,goal:byGoal.has(goal)?goal:'',title:card.title||card.author||card.url, image:card.image};
      for(const link of [card.url,entry.original])if(!targets.has(norm(link)))targets.set(norm(link),ref);
    }
    const available=new Set(targets.values());
    const boards=new Map(data.board.filter(b=>b.avatar===who&&b.source&&b.thumb).map(b=>[b.source,b.thumb]));
    const results=new Map(data.collection.map(p=>[p.source,p]));
    const videos=data.sources.filter(s=>s.avatar===who).map(s=>{
      const ref=s.url?targets.get(norm(s.url)):undefined;
      available.delete(ref);
      return {...s,...results.get(s.id),goal:s.collectionGoal??ref?.goal??'',cover:boards.get(s.id)||ref?.image};
    });
    return {videos,available:[...available]};
  }
  const items=()=>collectionData().videos;
  function choices(value){
    return option('','À trier',value)+steps.map(([goal,name])=>option(goal,name,value)).join('');
  }
  const picker=p=>`<label class="fn-picker"><span class="fn-dot fn-${byGoal.get(p.goal)?.[4]||'none'}"></span><select data-classify="${p.id}" aria-label="Objectif de ${esc(p.title)}">${choices(p.goal)}</select>${icon('chevron-down')}</label>`;
  function toolbar(){
    return `<div class="fn-tools">
      <div class="fn-toggle" role="group" aria-label="Disposition">
       <button type="button" data-lib="grid" aria-pressed="${!funnel}">${icon('grid')}Grille</button>
       <button type="button" data-lib="tunnel" aria-pressed="${funnel}"><svg class="ws-icon" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" aria-hidden="true"><path d="M2 4h16M4 8h12m-10 4h8m-6 4h4"/></svg>Tunnel</button>
      </div>
      <button type="button" class="lib-primary" data-lib="import">${icon('plus')}Importer</button>
    </div>`;
  }
  function stageButtons(rows){
    const count=goal=>rows.filter(v=>v.goal===goal).length;
    return steps.map(([goal,name,formats,,art],i)=>{
      const n=count(goal);
      if(avatar()==='lio'&&art==='reach') formats='Tap-in, clips, wow';
      if(avatar()==='chanel'&&art==='trust') formats='FaceTime, objections';
      if(avatar()==='chanel'&&art==='bond') formats='Lifestyle, inspiration';
      return `<button type="button" class="fn-level fn-${art}" data-level="${goal}" aria-pressed="${activeGoal===goal}" style="--step:${i}">
       <span class="fn-copy"><strong>${name}</strong><span>${formats}</span>
       <small><i>${icon('arrow-up-right')}</i>${n} vidéo${n>1?'s':''}</small></span>
       <img alt="" draggable="false" src="/public/assets/tunnel/${art}.webp">
      </button>`;
    }).join('');
  }
  function gridOverview(videos,available){
    const overview=el('[data-overview]');
    if(funnel){overview.innerHTML='';return;}
    const empty=!videos.length&&!available.length;
    const cards=steps.map(([goal,name,formats,,art])=>{
      const count=videos.filter(v=>v.goal===goal).length;
      return `<button type="button" class="lib-goal" ${empty?`data-lib="import" data-goal="${goal}"`:`data-level="${goal}" aria-pressed="${activeGoal===goal}"`}>
        <strong>${name}</strong><span>${formats}</span>
        ${empty?`<img alt="" src="/public/assets/tunnel/${art}.webp"><span>${icon('plus')} Importer</span>`:`<small>${count}</small>`}
      </button>`;
    }).join('');
    overview.innerHTML=`<div class="lib-goals" data-empty-grid="${empty}">${cards}</div>
      ${empty?'':`<div class="fn-line"><button data-level="all" aria-pressed="${activeGoal==='all'}">Toutes <span>${videos.length}</span></button>
      <button data-level="" aria-pressed="${activeGoal===''}">À trier <span>${videos.filter(v=>!v.goal).length}</span></button></div>`}`;
    const captures=el('[data-suggestions]');
    const pending=available.filter(c=>(activeGoal==='all'||c.goal===activeGoal)&&c.title.toLowerCase().includes(term.toLowerCase()));
    captures.innerHTML=pending.length?`<h3>Captures à ajouter</h3><div class="lib-grid">${pending.map(c=>`
      <article><button type="button" data-lib="transfer" data-id="${esc(c.stamp)}">
        <strong>${byGoal.get(c.goal)?.[1]||'À trier'}</strong>
        <div class="lib-cover">${icon('play')}${c.image?`<img loading="lazy" referrerpolicy="no-referrer" alt="" src="${esc(c.image)}">`:''}</div>
        <small>${esc(c.title)}</small><span>${icon('plus')} Ajouter</span>
      </button></article>`).join('')}</div>`:'';
    captures.querySelectorAll('img').forEach(img=>img.onerror=()=>img.remove());
  }
  function drawTunnel(videos,available){
    gridOverview(videos,available);
    const side=el('[data-levels]'), info=el('[data-stage-info]');
    if(!side)return;
    el('.lib-nav [data-lib=library]').textContent='Collection · '+videos.length;
    const ref=funnel&&byGoal.get(activeGoal);
    side.innerHTML=funnel?stageButtons(videos):'';
    const inbox=videos.filter(p=>!p.goal).length;
    const currentCount=videos.filter(p=>p.goal===activeGoal).length;
    info.innerHTML=funnel?`<div class="fn-line">
      <button type="button" data-level="all" aria-pressed="${activeGoal==='all'}">Toutes <span>${videos.length}</span></button>
      <button type="button" data-level="" aria-pressed="${activeGoal===''}">À trier <span>${inbox}</span></button>
      ${available.length?btn('phone','Captures · '+available.length):''}</div>
      <div class="fn-row"><h2 tabindex="-1">${ref?ref[1]:activeGoal==='all'?'Toutes les vidéos':'À trier'}${ref?`<span>${currentCount}</span>`:''}</h2>
      ${ref&&currentCount&&videos.length>currentCount?btn('pick-goal',icon('plus')+'Ajouter'):''}</div>
      <p>${ref?ref[3]:activeGoal===''?'Choisis un objectif pour chaque vidéo.':!videos.length?'Sélectionne un étage pour y importer une vidéo.':matchMedia('(pointer:coarse)').matches?'Choisis un objectif sous chaque miniature.':'Glisse une vidéo sur un étage ou choisis son objectif sous la miniature.'}</p>`:'';
    const empty=el('[data-empty]');
    if(!videos.length&&funnel)empty.innerHTML=`<div class="fn-empty">
      <div class="fn-stack">${icon('play')}</div>
      <h3>${ref?'Ajouter une vidéo':"Ta première vidéo"}</h3>
      <p>${ref?ref[2]:'Importe un lien TikTok, Instagram ou YouTube.'}</p>
      ${btn('import',icon('plus')+'Importer un lien','lib-primary')}
      ${available.length?btn('phone','Depuis Captures · '+available.length):''}</div>`;
    else empty.innerHTML='';
    el('[data-results]').hidden=!videos.length;
    el('.lib-filters').hidden=funnel&&activeGoal!=='all'&&!currentCount;
    if(funnel)el('[data-suggestions]').innerHTML='';
  }
  function chooseLevel(goal){
    activeGoal=goal; selected.clear();list();
    const title=el('[data-stage-info] h2');
    if(title){
      title.focus({preventScroll:true});
      if(el('[data-levels]').getBoundingClientRect().bottom<=title.getBoundingClientRect().top)
        el('[data-stage-info]').scrollIntoView({block:'start',behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});
    }
  }
  async function assign(ids,goal){
    if(moving||!ids.length)return false;
    moving=true;
    document.querySelectorAll('[data-classify],[data-bulk]').forEach(n=>n.disabled=true);
    const who=avatar();
    try{
      await api('collection',{action:'classify',avatar:who,ids,goal});
      await refresh(false);
      if(avatar()===who){
        ids.forEach(id=>selected.delete(id));
        toast((byGoal.get(goal)?.[1]||'À trier')+' · '+ids.length+' vidéo'+(ids.length>1?'s':''));
      }
      return true;
    } catch(err){toast(err.message,'error');return false;}
    finally{moving=false;list();}
  }
  function pickForGoal(){
    const goal=activeGoal, who=avatar();
    const candidates=items().filter(p=>p.goal!==goal).sort((a,b)=>Number(!!a.goal)-Number(!!b.goal));
    showModal('Ajouter à « '+byGoal.get(goal)[1]+' »',`<form class="fn-pick">
      <input type="search" placeholder="Rechercher une vidéo" aria-label="Rechercher une vidéo">
      <div>${candidates.map(p=>`<label><input type="checkbox" name="video" value="${p.id}">
        <span>${esc(p.title)}<small>${byGoal.get(p.goal)?.[1]||'À trier'}</small></span></label>`).join('')}
        <p hidden>Aucune vidéo trouvée.</p></div>
      <button type="submit" class="ws-button ws-button--primary" disabled>Classer</button></form>`,'Collection');
    const form=el('.fn-pick'),submit=form.querySelector('button');
    form.oninput=()=>{
      const q=form.querySelector('input[type=search]').value.toLowerCase().trim();
      form.querySelectorAll('label').forEach(l=>l.hidden=!l.textContent.toLowerCase().includes(q));
      form.querySelector('p').hidden=!!form.querySelector('label:not([hidden])');
      const n=form.querySelectorAll(':checked').length;
      submit.disabled=n===0;submit.textContent=n?'Classer · '+n:'Classer';
    };
    form.onsubmit=async e=>{
      e.preventDefault();e.stopPropagation();
      if(who!==avatar())return closeModal();
      submit.disabled=true;
      if(await assign(new FormData(form).getAll('video'),goal)){
        if(form.isConnected)closeModal();
      }else submit.disabled=false;
    };
  }
  function bindFunnel(){
    const lib=el('[data-collection]');
    if(!lib)return;
    lib.onchange=e=>{
      if(e.target.matches('[data-classify]'))assign([e.target.dataset.classify],e.target.value);
      if(e.target.matches('[data-bulk]'))assign([...selected],e.target.value);
    };
    lib.onclick=e=>{
      const target=e.target.closest('[data-level]');
      if(target) chooseLevel(target.dataset.level);
    };
    function clearDrop(){
      lib.querySelectorAll('.fn-drop').forEach(n=>n.classList.remove('fn-drop'));
    }
    lib.ondragstart=e=>{
      const card=e.target.closest('[data-drag]');
      if(!funnel||!card)return;
      const id=card.dataset.drag;
      drag={who:avatar(),ids:selected.has(id)?[...selected]:[id]};
      e.dataTransfer.effectAllowed='move';
      e.dataTransfer.setData('text/plain',card.querySelector('strong').textContent);
    };
    lib.ondragover=e=>{
      const target=e.target.closest('[data-level]');
      if(!drag||drag.who!==avatar()||!target||target.dataset.level==='all')return;
      e.preventDefault();e.dataTransfer.dropEffect='move';
      if(!target.classList.contains('fn-drop')){clearDrop();target.classList.add('fn-drop');}
    };
    lib.ondragleave=e=>{
      const target=e.target.closest('[data-level]');
      if(target&&!target.contains(e.relatedTarget))clearDrop();
    };
    lib.ondrop=e=>{
      const target=e.target.closest('[data-level]');
      if(!drag||drag.who!==avatar()||!target||target.dataset.level==='all')return;
      e.preventDefault();
      clearDrop();assign(drag.ids,target.dataset.level);drag=null;
    };
    lib.ondragend=()=>{clearDrop();drag=null;};
  }

  const pending=()=>state()?.collection.filter(p=>p.state==='pending')||[];
  const stage=p=>p?.state==='pending'?(network?'À reprendre':working===p.source&&progress?progress:'En attente'):p?.hasScripts?'3 scripts':p?'À compléter':'Référence';
  const btn=(k,label,cls='')=>`<button type="button" class="${cls}" data-lib="${k}">${label}</button>`;
  const option=(value,label,current)=>`<option value="${esc(value)}" ${value===current?'selected':''}>${esc(label)}</option>`;
  const dates=()=>[state().today.day,new Date(Date.parse(state().today.day)+86400000).toISOString().slice(0,10)];
  const clock=n=>Math.floor(n/60)+':'+String(Math.floor(n%60)).padStart(2,'0');
  const label=p=>[p.platform,p.views!=null?Number(p.views).toLocaleString('fr-FR')+' vues':'',p.duration?clock(p.duration):''].filter(Boolean).join(' · ');
  function reset(next='new',key='',updateURL=true){
    if(['create','captures','ideas','shoot','board'].includes(next))sessionStorage.setItem('shopway-editorial-tab',next);
    else sessionStorage.removeItem('shopway-editorial-tab');
    if(updateURL && new URL(location.href).searchParams.get('page')==='studio'){
      const dest=new URL(location.href);
      if(next!=='library')dest.searchParams.delete('view');
      dest.searchParams.set('tab',next);history.replaceState(history.state,'',dest);
    }
    activeGoal='all';drag=null;mode=next;focus=key;term=kind=length=theme='';sort='date';matches=null;selected.clear();
  }
  async function mac(op,who,id='',payload={},extra={},renew=false){
    const online=window.shopwayPrivate;
    const token=online?await online.studioToken(renew):'local';
    const url=new URL('/api/production',online?'http://127.0.0.1:4174':location.origin);
    url.search=new URLSearchParams({op,avatar:who,id,...extra});
    const blob=payload instanceof Blob,form=payload instanceof FormData;
    const r=await fetch(url,{method:'POST',credentials:'omit',redirect:'error',headers:{'X-Studio':token,...(form?{}:{'Content-Type':blob?payload.type:'application/json'})},body:blob||form?payload:JSON.stringify(payload),signal:AbortSignal.timeout(['museCreate','museRetry'].includes(op)?630000:op.startsWith('muse')&&op!=='museState'?140000:['render','capture','captureUpload'].includes(op)?120000:20000)})
      .catch(()=>{throw Error('Mac inaccessible. Lance npm run studio sur le Mac et autorise le réseau local.');});
    if(r.status===403&&online&&!renew)return mac(op,who,id,payload,extra,true);
    if(!r.ok)throw Error((await r.json()).error||'Mac indisponible.');
    return ['museMovie','museAsset','scene','video','frame','captureVideo'].includes(op)?r.blob():r.json();
  }
  async function display(node,op,who,id){
    if(!node)return;
    try{
      const data=await mac(op,who,id);
      if(!node.isConnected)return;
      const src=URL.createObjectURL(data);
      node.src=src;
      node.onload=()=>URL.revokeObjectURL(src);
      if(op==='video'){
        const observe=new MutationObserver(()=>{if(!node.isConnected){URL.revokeObjectURL(src);observe.disconnect();}});
        observe.observe(document.body,{subtree:true,childList:true});
      }
    }catch{node.hidden=true;}
  }
  function status(){
    const n=pending().length;
    for(const node of document.querySelectorAll('[data-work-status]')){
      const p=state().collection.find(x=>x.source===node.dataset.workStatus);
      node.textContent=network||stage(p);
    }
    for(const node of document.querySelectorAll('[data-queue]')){
      node.innerHTML=n?esc(network||progress||'File de la collection')+' · '+n+' en attente '+(network?btn('resume','Réessayer'):''):'';
      node.hidden=!n;
    }
  }
  const pause=n=>new Promise(r=>setTimeout(r,n));
  async function pump(){
    if(busy||!pending().length||network)return;
    busy=true;
    try{
      while(pending().length){
        const order=state().today.schedule.filter(t=>t.status==='open'&&t.planKey?.startsWith('video/'));
        const queue=pending();
        const p=order.map(t=>queue.find(item=>item.source===t.evidence)).find(Boolean)||queue.at(-1);
        working=p.source;
        const job=await api('production/'+p.source);
        if(job.state==='pending'){
          let response;const started=Date.now();
          do{
            response=await mac('work',job.avatar,p.source,job);
            report(job.avatar,p.source,response);
            if(!response.result){progress=response.stage+' · '+Math.floor((Date.now()-started)/1000)+' s';status();await pause(3000);}
          }while(!response.result);
          await api('production/'+p.source,{job:job.job,result:response.result});
        }
        await refresh(false);
        progress='';status();list();
        const panel=el('[data-preview]');
        if(panel?.dataset.preview===p.source)preview(panel,p.source);
        const ready=el('[data-auto-id]');
        if(ready?.dataset.autoId===p.source)ready.textContent=stage(state().collection.find(x=>x.source===p.source))+' · Ouvrir';
      }
    }catch(e){network=e.message;report(null,null,{stage:network});status();}
    finally{busy=false;}
  }
  async function add(body){
    const result=await api('collection',body);
    network='';
    await refresh(false);status();pump();
    return result;
  }
  function header(){
    return `<nav class="lib-nav">${[['create','Création IA'],['new','Adapter'],['board','Tableau'],['library','Collection · '+items().length],['captures','Captures'],['ideas','Idées'],['shoot','Tournage'],['scenes','Décors']].map(([k,l])=>btn(k,l,mode===k?'is-active':'')).join('')}</nav><p class="lib-queue" data-queue role="status" hidden></p>`;
  }
  function content(){
    if(mode==='scenes')return '<section class="lib-settings"><h2>Décors de '+esc(state().avatars.find(a=>a.id===avatar()).name)+'</h2><p>Ajoute une photo du profil dans chacun de ses décors. Pour une face caméra, le Mac proposera la photo la plus proche du plan de référence.</p><form data-scene-form><input name="name" required maxlength="70" placeholder="Bureau, fauteuil…" aria-label="Nom du décor"><input name="file" type="file" required accept="image/png,image/jpeg,image/webp" aria-label="Photo du profil dans son décor"><button class="lib-primary">Ajouter</button></form><div class="lib-grid" data-scenes></div></section>';
    if(focus)return '<div class="lib-detail">'+btn('library','← Collection')+'<section data-preview="'+esc(focus)+'"></section></div>';
    const all=items();
    const filter=(id,title,opts,current)=>`<select data-filter="${id}" aria-label="${title}">${option('',title,current)+[...new Set(opts.filter(Boolean))].sort().map(v=>option(v,v,current)).join('')}</select>`;
    return `<section class="lib" data-collection data-layout="${funnel?'tunnel':'grid'}">
      ${toolbar()}
      <label class="tr-find lib-find">${icon('search')}<input type="search" data-find aria-label="Rechercher dans les vidéos" placeholder="Rechercher une vidéo, un sujet, des paroles…" value="${esc(term)}"></label>
      <details class="lib-import"><summary>Importer plusieurs liens</summary>
      <textarea data-links placeholder="Un lien par ligne · 100 vidéos maximum" aria-label="Liens des vidéos"></textarea>
      <div class="lib-pair"><select aria-label="Objectif des vidéos importées" data-batch-goal>${choices(funnel?activeGoal:'')}</select>
      ${btn('batch','Ajouter à la collection','lib-primary')}</div><span role="alert"></span></details>
      <div class="fn-phone" hidden></div>
      <div data-overview></div><div class="fn-body">
      <div data-levels role="group" aria-label="Étapes du tunnel"></div>
      <div class="fn-right">
      <div data-stage-info></div>
      <div data-empty></div>
      <div data-results>
      <div class="lib-filters">
      ${filter('kind','Formats',all.map(i=>i.format),kind)}${filter('theme','Thèmes',all.map(i=>i.theme),theme)}
      <select aria-label="Durée" data-filter="length">${option('','Durée',length)+option('short','Moins de 30 s',length)+option('med','30 à 60 s',length)+option('long','Plus de 60 s',length)}</select>
      <select aria-label="Trier par" data-filter="sort">${option('date','Ajouts récents',sort)+option('views','Plus vues',sort)+option('duration','Plus courtes',sort)}</select></div>
      <div class="lib-select" data-bar></div><div class="lib-grid" data-library></div></div><div data-suggestions></div></div></div></section>`;
  }
  function bar(){
    const node=el('[data-bar]');
    if(!node)return;
    const total=el('[data-library]').querySelectorAll('[data-pick]').length;
    node.innerHTML=total?btn('all',selected.size?'Désélectionner · '+selected.size:'Tout sélectionner')+(selected.size?
      `<select aria-label="Classer la sélection" data-bulk><option disabled selected>Classer dans…</option>${choices(null)}</select><span>Mes tâches</span>`+btn('today','Aujourd’hui')+btn('tomorrow','Demain','lib-primary'):''):'';

  }
  let observer;
  function list(){
    const node=el('[data-library]');
    if(!node)return;
    const {videos,available}=collectionData();
    drawTunnel(videos,available);
    const all=videos.filter(p=>(activeGoal==='all'||activeGoal===p.goal)&&(!term||matches?.includes(p.id)||[p.theme,p.format,p.recit].join(' ').toLowerCase().includes(term.toLowerCase()))&&(!theme||theme===p.theme)&&(!kind||kind===p.format)&&(!length||p.duration&&(length==='short'?p.duration<30:length==='med'?p.duration>=30&&p.duration<=60:p.duration>60)));
    if(sort==='views')all.sort((a,b)=>(b.views??-1)-(a.views??-1));
    if(sort==='duration')all.sort((a,b)=>(a.duration??Infinity)-(b.duration??Infinity));
    const visible=new Set(all.map(p=>p.id));
    for(const id of selected)if(!visible.has(id))selected.delete(id);
    node.innerHTML=all.map(p=>`<article data-drag="${p.id}" draggable="${funnel}"><label><input type="checkbox" data-pick="${p.id}" aria-label="Sélectionner ${esc(p.title)}" ${selected.has(p.id)?'checked':''}></label>
      ${funnel?'':picker(p)}
      <button data-lib="item" data-id="${p.id}" type="button">${!funnel&&p.format?`<small class="lib-format">${esc(p.format)}</small>`:''}<div class="lib-cover">${icon('folder')}${p.frame?'<img alt="" data-frame="'+p.id+'">':p.cover?'<img loading="lazy" alt="" referrerpolicy="no-referrer" src="'+esc(p.cover)+'">':''}<span>${esc(funnel?p.format||p.platform:p.platform||'Vidéo')}</span></div>
      <small>${esc(label(p))}</small><strong>${esc(p.title)}</strong><small>${esc([p.theme,p.recit,stage(p.state?p:null)].filter(Boolean).join(' · '))}</small></button>${funnel?picker(p):''}</article>`).join('')||
      (funnel&&activeGoal!=='all'&&!videos.some(p=>p.goal===activeGoal)?
      `<div class="fn-empty"><div class="fn-stack">${icon('play')}</div><h3>${activeGoal?'Aucune vidéo à cet étage':'Tout est classé'}</h3>
      ${activeGoal?btn('pick-goal','Choisir dans la collection','lib-primary'):btn('show-all','Voir toutes les vidéos','lib-primary')}${activeGoal?btn('import','Importer un lien'):''}</div>`:
      '<p>Aucune vidéo dans cette sélection.</p>');
    node.querySelectorAll('img:not([data-frame])').forEach(i=>i.onerror=()=>i.remove());
    observer?.disconnect();
    const watcher=observer=new IntersectionObserver(entries=>entries.forEach(e=>{if(e.isIntersecting){watcher.unobserve(e.target);display(e.target,'frame',avatar(),e.target.dataset.frame);}}));
    node.querySelectorAll('[data-frame]').forEach(n=>watcher.observe(n));
    bar();
  }
  async function preview(node,id){
    const s=state().sources.find(x=>x.id===id);
    const p=state().collection.find(x=>x.source===id);
    if(!node||!s)return;
    node.innerHTML='<p>Ouverture…</p>';
    try{
      const d=await api((p?'production/':'sources/')+id);
      if(!node.isConnected)return;
      const r=d.result||{};
      node.innerHTML=`<h3>${esc(s.title)}</h3><small>${esc(label({...s,...r}))} · ${esc(stage(p))}</small>
        ${s.url?'<a target="_blank" rel="noopener noreferrer" href="'+esc(s.url)+'">Source ↗</a>':''}
        ${r.video?'<video controls playsinline preload="metadata"></video>':''}
        ${p?.state==='pending'?'<p data-work-status="'+esc(id)+'">'+esc(network||stage(p))+'</p>':''}
        ${(r.warnings||[]).map(w=>'<p>'+esc(w)+'</p>').join('')}
        ${d.transcript?'<details><summary>Transcription originale</summary><p>'+esc(d.transcript)+'</p></details>':''}
        ${p&&p.state!=='pending'?'<details data-tags><summary>'+esc([r.format||'Classer cette vidéo',r.theme,r.recit].filter(Boolean).join(' · '))+'</summary><select aria-label="Format visuel">'+['Face caméra','Sans visage','Capture d’écran','Animation','Diaporama','À vérifier'].map(f=>option(f,f,r.format||'À vérifier')).join('')+'</select><input aria-label="Thème" maxlength="100" placeholder="Thème" value="'+esc(r.theme||'')+'">'+btn('tags','Enregistrer le classement')+'</details>':''}
        ${r.angle?'<p>'+esc(r.angle)+'</p>':''}
        ${r.translation?'<details><summary>Traduction française</summary><p>'+esc(r.translation)+'</p></details>':''}
        ${(r.scripts||[]).map((text,i)=>`<details ${!i?'open':''}><summary>${'Version '+(i+1)}</summary><div data-version="${i}"><p>${esc(text)}</p>${btn('copy','Copier')}${p.state==='pending'?'':btn('rewrite','Modifier')}</div></details>`).join('')}
        <div data-render></div>
        ${node.closest('.lib-detail')&&p?.state!=='pending'?btn('retry',p?'Relancer sur le Mac':'Préparer sur le Mac')+btn('edit','Modifier la source'):''}`;
      if(r.video)display(node.querySelector('video'),'video',s.avatar,s.id);
      if(r.format==='Face caméra'&&r.scripts){
        const area=node.querySelector('[data-render]');
        try{
          const info=await mac('info',s.avatar);
          if(!info.scenes.length){area.textContent='Ajoute un décor de cet avatar pour préparer la vidéo.';return;}
          const pick=info.scenes.some(x=>x.id===r.scene)?r.scene:'';
          area.innerHTML=`<h4>Vidéo brute</h4><select aria-label="Version à animer">${r.scripts.map((_,i)=>option(String(i),'Version '+(i+1),'0')).join('')}</select>
          <select aria-label="Photo à animer">${option('','Choisir un décor',pick)+info.scenes.map(x=>option(x.id,x.name,pick)).join('')}</select><img alt="Décor sélectionné" hidden>
          ${info.enabled?btn('animate','Générer avec ElevenLabs et Kling'):'<p>Voix et animation à configurer sur le Mac.</p>'}<output></output>`;
          const [variant,scene]=area.querySelectorAll('select');
          scene.onchange=()=>{const img=area.querySelector('img');img.hidden=!scene.value;if(scene.value)display(img,'scene',s.avatar,scene.value);};
          scene.onchange();
          const button=area.querySelector('button');
          if(button)button.onclick=async()=>{
            if(node.querySelector('[data-draft]')){toast('Enregistre tes modifications avant le rendu.');return;}
            const script=node.querySelectorAll('[data-version] p')[Number(variant.value)].textContent;
            if(script.length>850){toast('Raccourcis la version à 850 caractères pour le rendu.');return;}
            const payload={script,scene:scene.value,index:Number(variant.value),approved:true,facecam:r.format==='Face caméra',job:d.job};
            if(!payload.scene||!confirm('Envoyer le texte à ElevenLabs et la photo avec la voix à Kling via fal ? Opération payante, environ '+window.shopwayEuro(1.69,2)+' pour 30 s de vidéo hors voix.'))return;
            button.disabled=true;
            const output=area.querySelector('output');
            try{
              output.textContent='Création en cours…';
              for(let i=0;i<120;i++){
                const v=await mac('render',s.avatar,s.id,payload);
                if(v.url){output.innerHTML='<a href="'+esc(v.url)+'" target="_blank" rel="noopener noreferrer">Ouvrir la vidéo brute ↗</a>';return;}
                await pause(5000);
              }
              output.textContent='En attente. Reprends le même rendu plus tard.';
            }catch(e){output.textContent=e.message;}finally{button.disabled=false;}
          };
        }catch(e){area.textContent=e.message;}
      }
    }catch(e){node.textContent=e.message;}
  }
  async function scenes(){
    const box=el('[data-scenes]');
    if(!box)return;
    const who=avatar();
    try{
      const info=await mac('info',who);
      box.innerHTML=info.scenes.map(x=>`<article><img data-photo-id="${x.id}" alt=""><strong>${esc(x.name)}</strong><button data-lib="remove" data-id="${x.id}">Retirer</button></article>`).join('')||'<p>Aucun décor enregistré sur ce Mac.</p>';
      box.querySelectorAll('img').forEach(n=>display(n,'scene',who,n.dataset.photoId));
    }catch(e){box.textContent=e.message;}
  }
  function mount(){
    status();pump();bindFunnel();list();scenes();
    const node=el('.lib-detail [data-preview]');
    if(node)preview(node,node.dataset.preview);
    const form=el('[data-scene-form]');
    if(form)form.onsubmit=async e=>{
      e.preventDefault();
      const who=avatar();
      try{
        const file=form.elements.file.files[0];
        if(file.size>15*1048576)throw Error('Photo limitée à 15 Mo.');
        const image=await createImageBitmap(file);
        const c=document.createElement('canvas'),scale=Math.min(1,1440/Math.max(image.width,image.height));
        c.width=image.width*scale;c.height=image.height*scale;c.getContext('2d').drawImage(image,0,0,c.width,c.height);image.close();
        const data=await new Promise(r=>c.toBlob(r,'image/jpeg',.92));
        await mac('add',who,'',data,{name:form.elements.name.value});form.reset();scenes();
      }catch(err){toast(err.message);}
    };
  }
  let timeout;
  document.addEventListener('input',e=>{
    if(!e.target.matches('[data-find]'))return;
    term=e.target.value.trim();const q=term;clearTimeout(timeout);
    if(!q){matches=null;list();return;}
    timeout=setTimeout(async()=>{try{const ids=await api('search',{avatar:avatar(),q});if(q===term){matches=ids;list();}}catch(e){toast(e.message);}},250);
  });
  document.addEventListener('change',e=>{
    const {pick,filter}=e.target.dataset;
    if(pick){if(e.target.checked)selected.add(pick);else selected.delete(pick);bar();}
    if(filter&&e.target.closest('[data-collection]')){
      if(filter==='kind')kind=e.target.value;
      if(filter==='sort')sort=e.target.value;
      if(filter==='theme')theme=e.target.value;
      if(filter==='length')length=e.target.value;
      list();
    }
  });
  document.addEventListener('click',async e=>{
    const b=e.target.closest('[data-lib]');
    if(!b)return;
    const k=b.dataset.lib;
    b.disabled=true;
    try{
      if(k==='library'&&focus&&mode==='library'){focus='';draw();return;}
      if(['create','new','scenes','library','ideas','shoot','board','captures'].includes(k)){reset(k);draw();return;}
      if(k==='grid'||k==='tunnel'){
        funnel=k==='tunnel';activeGoal='all';selected.clear();
        sessionStorage.setItem('shopway-collection-layout',k);
        const dest=new URL(location.href);
        if(funnel)dest.searchParams.set('view','tunnel');else dest.searchParams.delete('view');
        history.replaceState(history.state,'',dest);
        el('[data-collection]').dataset.layout=k;
        el('.fn-toggle').querySelectorAll('button').forEach(n=>n.setAttribute('aria-pressed',String(n===b)));
        el('.lib-import').open=false;
        el('.fn-phone').hidden=true;
        list();return;
      }
      if(k==='pick-goal'){pickForGoal();return;}
      if(k==='show-all'){chooseLevel('all');return;}
      if(k==='import'){
        const box=el('.lib-import');
        box.open=true;
        el('[data-batch-goal]').value=b.dataset.goal??(activeGoal==='all'?'':activeGoal);
        el('[data-links]').focus();
        box.scrollIntoView({block:'nearest'});
        return;
      }
      if(k==='phone'){
        const box=el('.fn-phone');
        box.hidden=!box.hidden;
        if(!box.hidden){
          box.innerHTML=`<div><strong>Depuis Captures</strong>${btn('phone','Fermer')}</div>`+
            collectionData().available.map(c=>`<button type="button" data-lib="transfer" data-id="${esc(c.stamp)}"><span>${esc(c.title)}</span><small>${byGoal.get(c.goal)?.[1]||'À trier'}</small>${icon('plus')}</button>`).join('');
          box.scrollIntoView({block:'nearest'});
        }
        return;
      }
      if(k==='transfer'){
        const who=avatar();
        const {source}=await api('captures',{action:'library',avatar:who,stamp:b.dataset.id});
        await refresh(false);
        if(who!==avatar()||!b.isConnected)return;
        el('.fn-phone').hidden=true;
        activeGoal=funnel?(items().find(p=>p.id===source)?.goal||''):'all';
        list();toast('Vidéo ajoutée à la collection');return;
      }
      if(k==='resume'){network='';pump();return;}
      if(k==='item'){focus=b.dataset.id;draw();return;}
      if(k==='edit'){const id=focus;reset();draw();const s=el('.st-origin select');s.value=id;s.dispatchEvent(new Event('change',{bubbles:true}));return;}
      if(k==='retry'){if(state().collection.find(x=>x.source===focus)?.hasScripts&&!confirm('Remplacer les trois scripts et tes corrections par une nouvelle rédaction ?'))return;await add({avatar:avatar(),ids:[focus],retry:true});draw();return;}
      if(k==='remove'){if(confirm('Retirer cette photo du Mac ?')){await mac('remove',avatar(),b.dataset.id);scenes();}return;}
      if(k==='tags'){
        const panel=b.closest('[data-preview]');
        const id=panel.dataset.preview;
        const s=state().sources.find(x=>x.id===id);
        await api('production/'+id,{avatar:s.avatar,format:b.parentNode.querySelector('select').value,theme:b.parentNode.querySelector('input').value},'PATCH');
        await refresh(false);if(panel.isConnected)preview(panel,id);return;
      }
      if(k==='rewrite'){
        const box=b.closest('[data-version]');
        const node=box.closest('[data-preview]');
        const id=node.dataset.preview;
        const p=state().collection.find(x=>x.source===id);
        const owner=state().sources.find(x=>x.id===id).avatar;
        const paragraph=box.querySelector('p');
        const previous=paragraph.textContent;
        const draft=document.createElement('div');
        draft.innerHTML='<textarea data-draft aria-label="Modifier le script" maxlength="2000"></textarea><small></small><div><button type="button">Enregistrer</button><button type="button">Annuler</button></div><output role="alert"></output>';
        box.hidden=true;box.after(draft);
        const area=draft.querySelector('textarea');
        area.value=previous;
        area.oninput=()=>{draft.querySelector('small').textContent=area.value.length+' caractères · environ '+Math.ceil(area.value.trim().split(/\s+/).length/2.5)+' s';};
        area.oninput();area.focus();
        const [save,cancel]=draft.querySelectorAll('button');
        const close=()=>{draft.remove();box.hidden=false;};
        cancel.onclick=close;
        save.onclick=async()=>{
          save.disabled=cancel.disabled=area.disabled=true;
          try{
            const r=await api('production/'+id,{action:'script',avatar:owner,job:p.job,previous,index:Number(box.dataset.version),text:area.value},'PATCH');
            paragraph.textContent=r.text;close();
          }catch(err){draft.querySelector('output').textContent=err.message;save.disabled=cancel.disabled=area.disabled=false;}
        };
        return;
      }
      if(k==='copy'){await navigator.clipboard.writeText(b.parentNode.querySelector('p').textContent);b.textContent='Copié';return;}
      if(k==='all'){
        if(selected.size)selected.clear();else for(const c of document.querySelectorAll('[data-pick]'))selected.add(c.dataset.pick);
        list();return;
      }
      if(k==='batch'){
        const area=el('[data-links]');
        const urls=area.value.trim().split(/\s+/).filter(Boolean);
        if(!urls.length||urls.length>100)throw Error('Colle entre 1 et 100 liens.');
        const goal=el('[data-batch-goal]').value;
        const r=await add({avatar:avatar(),urls,...(goal?{goal}:{})});
        if(r.ids.length)activeGoal=funnel?goal||'all':'all';
        area.value=r.errors.join('\n');
        area.closest('details').open=!!r.errors.length;
        area.parentNode.querySelector('span').textContent=r.errors.length?'Liens non reconnus ci-dessus.':'';
        toast(r.ids.length+' références dans la sélection');
        list();return;
      }
      if(['today','tomorrow'].includes(k)){
        const day=dates()[Number(k==='tomorrow')];
        const r=await add({avatar:avatar(),ids:[...selected],day});
        selected.clear();bar();
        if(r.tasks.length)goTasks(day,r.tasks);else toast('Ces vidéos ont déjà une tâche ouverte.');
      }
    }catch(err){toast(err.message);}finally{b.disabled=false;}
  });
  return {header,content,mount,add,preview,reset,mac,display,get mode(){return mode;}};
};
