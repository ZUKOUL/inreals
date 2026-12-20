'use strict';
window.shopwayCollection=function({api,report,esc,icon,state,avatar,refresh,draw,toast,goTasks}){
  const url=new URL(location.href);
  if(url.searchParams.get('page')==='studio' && ['captures','ideas','board','new','library','shoot','scenes'].includes(url.searchParams.get('tab'))){
    sessionStorage.setItem('shopway-editorial-tab',url.searchParams.get('tab'));

  }
  const savedTab=sessionStorage.getItem('shopway-editorial-tab');
  let working='',mode=['captures','ideas','shoot','board','library','scenes'].includes(savedTab)?savedTab:'new',focus='',busy=false,network='',progress='',term='',matches=null,sort='date',kind='',length='',theme='',selected=new Set();
  const el=s=>document.querySelector(s);
  const items=()=>state().sources.filter(s=>s.avatar===avatar()).map(s=>({...s,...state().collection.find(p=>p.source===s.id)}));
  const pending=()=>state()?.collection.filter(p=>p.state==='pending')||[];
  const stage=p=>p?.state==='pending'?(network?'À reprendre':working===p.source&&progress?progress:'En attente'):p?.hasScripts?'3 scripts':p?'À compléter':'Référence';
  const btn=(k,label,cls='')=>`<button type="button" class="${cls}" data-lib="${k}">${label}</button>`;
  const option=(value,label,current)=>`<option value="${esc(value)}" ${value===current?'selected':''}>${esc(label)}</option>`;
  const dates=()=>[state().today.day,new Date(Date.parse(state().today.day)+86400000).toISOString().slice(0,10)];
  const clock=n=>Math.floor(n/60)+':'+String(Math.floor(n%60)).padStart(2,'0');
  const label=p=>[p.platform,p.views!=null?Number(p.views).toLocaleString('fr-FR')+' vues':'',p.duration?clock(p.duration):''].filter(Boolean).join(' · ');
  function reset(next='new',key='',updateURL=true){
    if(['captures','ideas','shoot','board'].includes(next))sessionStorage.setItem('shopway-editorial-tab',next);
    else sessionStorage.removeItem('shopway-editorial-tab');
    if(updateURL && new URL(location.href).searchParams.get('page')==='studio'){
      const dest=new URL(location.href);
      dest.searchParams.set('tab',next);history.replaceState(history.state,'',dest);
    }
    mode=next;focus=key;term=kind=length=theme='';sort='date';matches=null;selected.clear();
  }
  async function mac(op,who,id='',payload={},extra={},renew=false){
    const online=window.shopwayPrivate;
    const token=online?await online.studioToken(renew):'local';
    const url=new URL('/api/production',online?'http://127.0.0.1:4174':location.origin);
    url.search=new URLSearchParams({op,avatar:who,id,...extra});
    const blob=payload instanceof Blob,form=payload instanceof FormData;
    const r=await fetch(url,{method:'POST',credentials:'omit',redirect:'error',headers:{'X-Studio':token,...(form?{}:{'Content-Type':blob?payload.type:'application/json'})},body:blob||form?payload:JSON.stringify(payload),signal:AbortSignal.timeout(['render','capture','captureUpload'].includes(op)?120000:20000)})
      .catch(()=>{throw Error('Mac inaccessible. Lance npm run studio sur le Mac et autorise le réseau local.');});
    if(r.status===403&&online&&!renew)return mac(op,who,id,payload,extra,true);
    if(!r.ok)throw Error((await r.json()).error||'Mac indisponible.');
    return ['scene','video','frame','captureVideo'].includes(op)?r.blob():r.json();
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
    return `<nav class="lib-nav">${[['new','Adapter'],['board','Tableau'],['library','Collection · '+items().length],['captures','Captures'],['ideas','Idées'],['shoot','Tournage'],['scenes','Décors']].map(([k,l])=>btn(k,l,mode===k?'is-active':'')).join('')}</nav><p class="lib-queue" data-queue role="status" hidden></p>`;
  }
  function content(){
    if(mode==='scenes')return '<section class="lib-settings"><h2>Décors de '+esc(state().avatars.find(a=>a.id===avatar()).name)+'</h2><p>Ajoute une photo du profil dans chacun de ses décors. Pour une face caméra, le Mac proposera la photo la plus proche du plan de référence.</p><form data-scene-form><input name="name" required maxlength="70" placeholder="Bureau, fauteuil…" aria-label="Nom du décor"><input name="file" type="file" required accept="image/png,image/jpeg,image/webp" aria-label="Photo du profil dans son décor"><button class="lib-primary">Ajouter</button></form><div class="lib-grid" data-scenes></div></section>';
    if(focus)return '<div class="lib-detail">'+btn('library','← Collection')+'<section data-preview="'+esc(focus)+'"></section></div>';
    const all=items();
    const filter=(id,title,opts,current)=>`<select data-filter="${id}" aria-label="${title}">${option('',title,current)+[...new Set(opts.filter(Boolean))].sort().map(v=>option(v,v,current)).join('')}</select>`;
    return `<section class="lib"><details class="lib-import" ${all.length?'':'open'}><summary>Importer plusieurs liens</summary>
      <textarea data-links placeholder="Un lien par ligne · 100 vidéos maximum" aria-label="Liens des vidéos"></textarea>
      ${btn('batch','Ajouter à la collection','lib-primary')}<span role="alert"></span></details>
      <div class="lib-filters"><input data-find aria-label="Rechercher dans les vidéos" placeholder="Titre, sujet, paroles…" value="${esc(term)}">
      ${filter('kind','Formats',all.map(i=>i.format),kind)}${filter('theme','Thèmes',all.map(i=>i.theme),theme)}
      <select aria-label="Durée" data-filter="length">${option('','Durée',length)+option('short','Moins de 30 s',length)+option('med','30 à 60 s',length)+option('long','Plus de 60 s',length)}</select>
      <select aria-label="Trier par" data-filter="sort">${option('date','Ajouts récents',sort)+option('views','Plus vues',sort)+option('duration','Plus courtes',sort)}</select></div>
      <div class="lib-select" data-bar></div><div class="lib-grid" data-library></div></section>`;
  }
  function bar(){
    const node=el('[data-bar]');
    if(node)node.innerHTML=btn('all',selected.size?'Désélectionner · '+selected.size:'Tout sélectionner')+(selected.size?'<span>Mes tâches</span>'+btn('today','Aujourd’hui')+btn('tomorrow','Demain','lib-primary'):'');
  }
  function list(){
    const node=el('[data-library]');
    if(!node)return;
    const all=items().filter(p=>(!term||matches?.includes(p.id)||[p.theme,p.format,p.recit].join(' ').toLowerCase().includes(term.toLowerCase()))&&(!theme||theme===p.theme)&&(!kind||kind===p.format)&&(!length||p.duration&&(length==='short'?p.duration<30:length==='med'?p.duration>=30&&p.duration<=60:p.duration>60)));
    if(sort==='views')all.sort((a,b)=>(b.views??-1)-(a.views??-1));
    if(sort==='duration')all.sort((a,b)=>(a.duration??Infinity)-(b.duration??Infinity));
    node.innerHTML=all.map(p=>`<article><label><input type="checkbox" data-pick="${p.id}" aria-label="Sélectionner ${esc(p.title)}" ${selected.has(p.id)?'checked':''}></label>
      <button data-lib="item" data-id="${p.id}" type="button"><div class="lib-cover">${icon('folder')}${p.frame?'<img alt="" data-frame="'+p.id+'">':''}<span>${esc(p.format||p.platform)}</span></div>
      <small>${esc(label(p))}</small><strong>${esc(p.title)}</strong><small>${esc([p.theme,p.recit,stage(p.state?p:null)].filter(Boolean).join(' · '))}</small></button></article>`).join('')||'<p>Aucune vidéo dans cette sélection.</p>';
    const watcher=new IntersectionObserver(entries=>entries.forEach(e=>{if(e.isIntersecting){watcher.unobserve(e.target);display(e.target,'frame',avatar(),e.target.dataset.frame);}}));
    node.querySelectorAll('img').forEach(n=>watcher.observe(n));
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
            if(!payload.scene||!confirm('Envoyer le texte à ElevenLabs et la photo avec la voix à Kling via fal ? Opération payante, environ 1,69 $ pour 30 s de vidéo hors voix.'))return;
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
    status();pump();list();scenes();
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
    if(filter){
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
      if(['new','scenes','library','ideas','shoot','board','captures'].includes(k)){reset(k);draw();return;}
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
        const r=await add({avatar:avatar(),urls});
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
