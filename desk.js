'use strict';

window.shopwayDesk = function({tracking,library,api,request,esc,icon,app,toast,navigate,choose,activity,labels,state,avatar,refresh,draw,action,fields}){

  const $=selector=>document.querySelector(selector);
  const day=()=>state().today.day;
  const schedule=()=>state().today.schedule;
  const task=id=>schedule().find(t=>t.id===id);
  const owner=id=>state().avatars.find(a=>a.id===id);
  const shift=(d,n)=>new Date(Date.parse(d)+86400000*n).toISOString().slice(0,10);
  const fmt=(d,options={day:'numeric',month:'short'})=> new Date(d).toLocaleDateString('fr-FR',{...options,timeZone:'Europe/Paris'});
  const capital=s=>s[0].toUpperCase()+s.slice(1);
  const steps=id=>state().today.steps.filter(s=>s.task===id);
  const isDesk=()=>app.page==='today'||app.page==='overview';
  const cmd=(key,label,value='',cls='',props='')=>`<button type="button" class="${cls}" data-dk="${key}" data-value="${esc(value)}" ${props}>${label}</button>`;
  const tool=(key,symbol,title,value='')=>cmd(key,icon(symbol),value,'dk-tool',`aria-label="${title}" title="${title}"`);
  const grip='<span class="dk-dots" aria-hidden="true"></span>';
  const heading=(title,actions='')=>`<header class="dk-heading"><h2>${grip}${title}</h2>${actions}</header>`;
  const meta={tracking:['Tracking','radar'],references:['Recherche','book'],avatars:['Audience','users'],studio:['Studio','layout'],growth:['Suivi','bar-chart']};
  const status=['À faire','En cours','Terminées'];
  let view='board',period='day',offset=0,filter='',dateFilter='',activeId='',drawerTab='steps',group='all',log=[],watch;
  Object.assign(labels,{edit:'Modification',step:'Sous-tâche ajoutée',comment:'Commentaire',toggle:'Sous-tâche',progress:'Progression',detach:'Fichier retiré',attach:'Pièce jointe'});
  const byStatus=t=>t.status==='done'?2:t.progress>0?1:0;
  const activeTasks=()=>schedule().filter(t=>t.day===day() || (t.day<day()&&t.status==='open'));
  let focusIds=null;
  const list=()=> (dateFilter? schedule().filter(t=>dateFilter==='all'||t.day===dateFilter):activeTasks()).filter(t=>(!filter||t.avatar===filter)&&(!focusIds||focusIds.includes(t.id)));
  const portrait=id=>{
    const a=owner(id);
    const img=state().portraits.find(p=>p.avatar===id)?.image || (['lio','chanel'].includes(id)?'/public/assets/shopway/'+id+'.svg':'');
    return `<span class="dk-face" aria-hidden="true">${img?`<img alt="" src="${esc(img)}">`:esc(a?.name[0]||'?')}</span>`;
  };
  const segmented=(key,choices,selected,cls='dk-pills')=>`<div class="${cls}">${choices.map(([id,text])=>cmd(key,text,id,'',`aria-pressed="${id===selected}"`)).join('')}</div>`;
  const meter=(v)=>`<span class="dk-meter"><i style="width:${v}%"></i></span>`;
  const choices=(rows,selected)=> rows.map(([id,text])=>`<option value="${esc(id)}" ${id===selected?'selected':''}>${esc(text)}</option>`).join('');
  const people=()=>state().avatars.map(a=>[a.id,a.name]);
  function fileList(t){
    const files=[{id:'brief',name:'Brief.txt'}];
    if(t.planKey?.startsWith('video/')){
      const s=state().sources.find(x=>x.id===t.evidence);
      const p=state().collection.find(x=>x.source===t.evidence);
      if(s?.url&&!p)files.push({id:'link',name:'Source.txt'});
      if(s?.modality==='text'||p?.hasScripts)files.push({id:'text',name:'Transcription.txt'});
      if(p?.hasScripts)for(let i=0;i<3;i++)files.push({id:'script'+i,name:'Version-'+(i+1)+'.txt'});
    }
    if(t.run)files.push({id:'scripts',name:'Scripts.txt'},{id:'analysis',name:'Analyse.json'});
    return [...files,...state().today.attachments.filter(f=>f.task===t.id)];
  }
  function files(t,extra=false){
    return fileList(t).map(f=>`<div class="dk-file">${cmd('download',`<span class="dk-doc">${esc(f.name.split('.').pop().toUpperCase())}</span><span>${esc(f.name)}<small>${f.size?Math.ceil(f.size/1024)+' Ko':f.id==='brief'?'Plan de travail':isDemo(t)?'Démo du Studio':'Content Studio'}</small></span>`,t.id+'/'+f.id,'',`title="Télécharger ${esc(f.name)}"`)}
      ${extra&&f.size?tool('remove','plus','Retirer la pièce jointe',f.id):''}</div>`).join('');
  }
  const isDemo=t=>t.run&&state().runs.some(r=>r.id===t.run&&r.mode==='demo');
  function mount(){
    if(!isDesk())return;
    $('.dk-date').innerHTML=icon(app.page==='today'?'calendar':'sun')+`<h1>${capital(fmt(day(),{weekday:'long',day:'numeric',month:'long'}))}</h1>`;
    if(activeId && task(activeId))drawPanel();
    else dismiss();
    startWatch();
  }
  function startWatch(){
    clearTimeout(watch);
    const running=state().runs.some(r=>['running','queued'].includes(r.status));
    watch=setTimeout(async()=>{
      if(!isDesk())return;
      if(!activeId&&!$('dialog[open]')&&(running||day()!==new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Paris'}).format(new Date())))await refresh();
      else startWatch();
    },running?3000:60000);
  }
  function unmount(){
    clearTimeout(watch);
    dismiss();
    $('.dk-date')?.replaceChildren();
  }
  function graph(){
    const now=new Date(day());
    const week=shift(day(),-((now.getUTCDay()+6)%7));
    const month=i=>new Date(Date.UTC(now.getUTCFullYear(),now.getUTCMonth()+i,1)).toISOString().slice(0,10);
    const stamps=Array.from({length:period==='month'?12:9},(_,i)=>{
      const start=period==='day'?shift(day(),i-6):period==='week'?shift(week,(i-6)*7):month(i-9);
      const end=period==='day'?shift(start,1):period==='week'?shift(start,7):month(i-8);
      const tasks=schedule().filter(t=>t.day>=start&&t.day<end);
      const n=tasks.reduce((sum,t)=>sum+t.minutes,0);
      const done=tasks.reduce((sum,t)=>sum+t.minutes*t.progress/100,0);
      const label=period==='month'?fmt(start,{month:'short'}):period==='week'?fmt(start):fmt(start,{weekday:'short',day:'numeric'});
      return {start,label:label.replace('.',''),n,done,current:day()>=start&&day()<end};
    });
    const high=Math.ceil(Math.max(60,...stamps.map(s=>s.n))/60)*60;
    const scale=Array.from({length:5},(_,i)=>`<span>${Math.round(high*(4-i)/4)}</span>`).join('');
    return `<div class="dk-panel dk-graph">${heading('Temps planifié', segmented('period',[['day','Jour'],['week','Semaine'],['month','Mois']],period))}
      <div class="dk-axes"><div class="dk-y">${scale}</div><div class="dk-bars">${stamps.map(s=>cmd('range',`<span class="dk-bar" style="--height:${s.n*100/high}%;--part:${s.n?s.done*100/s.n:0}%"><b>${s.n} min</b><i></i></span><small>${s.label}</small>`,s.start,s.current?'dk-current':'',`aria-label="${s.label} · ${s.n} min planifiées · ${Math.round(s.done)} min réalisées"`)).join('')}</div></div></div>`;
  }
  function calendar(large=false){
    const columns=large?7:4;
    const start=shift(day(),offset);
    const dates=Array.from({length:columns},(_,i)=>shift(start,i));
    const header=tool('prev','chevron-left','Période précédente',columns)+cmd('reset-calendar',fmt(start)+' – '+fmt(dates.at(-1)), '', '', 'title="Revenir à aujourd’hui"')+tool('next','chevron-left','Période suivante',columns);
    return `<section class="dk-panel dk-calendar">
      ${heading('Calendrier',`<div class="dk-range">${header}</div>`)}
      <div class="dk-scroll"><div class="dk-table" style="--cols:${columns}"><div>Profils</div>${dates.map(d=>cmd('date',fmt(d,{day:'numeric',weekday:'short'}),d,d===day()?'dk-now':'')).join('')}
      ${state().avatars.filter(a=>!large||!filter||a.id===filter).map(a=>`<div>${portrait(a.id)}${esc(a.name)}</div>`+dates.map(d=>{
        const items=schedule().filter(t=>t.day===d&&t.avatar===a.id);
        return `<div class="dk-cell ${[0,6].includes(new Date(d).getUTCDay())?'weekend':''}">${items.map(t=>cmd('detail',`${icon(meta[t.action][1])}<span>${esc(t.title)}<small>${t.minutes} min · ${t.progress} %</small></span>`,t.id,'dk-event '+t.action)).join('') || '<span aria-hidden="true">–</span>'}</div>`;
      }).join('')).join('')}</div></div></section>`;
  }
  function overview(){
    const avatars=state().avatars.filter(a=>a.id!=='self');
    const used=avatars.filter(a=>activeTasks().some(t=>t.avatar===a.id&&t.status!=='done'));
    const roster=group==='all'?avatars:used;
    const remaining=activeTasks().filter(t=>t.status!=='done');
    const {done,tasks}=state().today;
    const pct=tasks.length?Math.round(done/tasks.length*100):0;
    const snapshots=[...new Map([...state().snapshots].reverse().filter(s=>!s.competitor).map(s=>[s.url,s])).values()].reverse();
    return `<div class="dk-overview">
      <div class="dk-stack">${graph()}${calendar()}
      <section class="dk-panel dk-history">${heading('Activité')}${activity()}</section></div>
      <div class="dk-stack"><section class="dk-panel dk-avatars">${heading('Avatars IA','<button type="button" class="dk-tool" data-cr="new-avatar" aria-label="Ajouter un avatar">'+icon('plus')+'</button>')}
      ${segmented('group',[['all',`Tous <em>${avatars.length}</em>`],['active',`À faire <em>${used.length}</em>`]],group,'dk-tabs')}
      ${roster.map(a=>`<div class="dk-profile">${cmd('avatar',`${portrait(a.id)}<span>${esc(a.name)}<small>${esc(a.niche)}</small></span>`,a.id)}
       <label class="dk-upload" title="Changer le portrait">${icon('arrow-up-right')}<input type="file" accept="image/png,image/jpeg,image/webp" data-photo="${a.id}" aria-label="Changer le portrait de ${esc(a.name)}"></label></div>`).join('')||'<p>Aucune tâche en attente.</p>'}
      </section>
      <section class="dk-panel dk-focus">${heading('Aujourd’hui',cmd('tasks','Mes tâches '+icon('arrow-up-right')))}
      <div class="dk-total"><b>${pct} %</b>${done} sur ${tasks.length} terminées</div>${meter(pct)}
      ${remaining.slice(0,4).map(t=>cmd('detail',`${portrait(t.avatar)}<span>${esc(t.title)}</span><small>${t.minutes} min</small>`,t.id,'dk-next')).join('')||'<p>Plan terminé.</p>'}</section>
      <section class="dk-panel dk-focus">${heading('Vidéos suivies','<button data-cr="growth">Growth '+icon('arrow-up-right')+'</button>')}${snapshots.slice(0,5).map(s=>`<a href="${esc(s.url)}" class="dk-next" rel="noopener noreferrer" target="_blank">${portrait(s.avatar)}${esc(s.platform)}<small>${s.views.toLocaleString('fr-FR')} vues · ${s.sales??'—'} ventes</small></a>`).join('')||'<p>Ajoute un premier relevé pour comparer tes vidéos.</p>'}</section></div></div>`;
  }


  function priority(t){
    return `<span class="dk-level ${t.priority>=8?'urgent':t.priority>=5?'medium':'low'}" title="Priorité ${t.priority} sur 9">${t.priority}</span>`;
  }
  function card(t,art){
    const checks=steps(t.id);
    const count=fileList(t).length;
    return `<article data-card="${t.id}" class="dk-card" draggable="${!t.locked&&t.day<=day()}">
      <button type="button" class="dk-open" data-dk="detail" data-value="${t.id}">
      <span class="dk-badges">${priority(t)}<span class="dk-tag ${t.action}">${isDemo(t)?'Studio · Démo':t.run?'Agents IA':meta[t.action][0]}</span><small>${t.minutes} min</small></span>
      <strong>${esc(t.title)}</strong><span class="dk-caption">${esc(t.reason)}</span>
      ${art?`<img class="dk-art" src="/public/assets/shopway/${t.run||t.action==='studio'?'pages':'folder'}.svg" alt="">`:''}
      <span class="dk-meta">${portrait(t.avatar)}${esc(owner(t.avatar).name)}${t.day!==day()?` · ${fmt(t.day)}`:''}
       <span title="Fichiers">${icon('folder')}${count}</span>
       <span title="${checks.filter(s=>s.done).length} sous-tâches terminées"><i class="dk-ring" style="--pct:${t.progress}%"></i>${t.progress}%</span></span>
      </button></article>`;
  }
  function board(items){
    return `<div class="dk-board">${status.map((title,i)=>{
      const rows=items.filter(t=>byStatus(t)===i);
      return `<section class="dk-column" data-lane="${i}">
        <header><h3><span aria-hidden="true">${['✏️','🔧','✅'][i]}</span>${title}<em>${rows.length}</em></h3>${tool('add','plus','Ajouter une tâche · '+title,i)}</header>
        ${rows.map((t,j)=>card(t,j===0||!!t.run||j===3)).join('')}
        ${cmd('add',icon('plus')+'Ajouter une tâche',i,'dk-add')}
      </section>`;
    }).join('')}</div>`;
  }
  function taskList(items){
    return `<div class="dk-list">${items.map(t=>`<div>
      <input type="checkbox" aria-label="${esc(t.title)} · ${esc(owner(t.avatar).name)}" data-task="${t.id}" ${t.status==='done'?'checked':''} ${t.day>day()?'disabled':''}>
      ${cmd('detail',`${priority(t)}<span>${esc(t.title)}<small>${esc(owner(t.avatar).name)} · ${fmt(t.day)} · ${t.minutes} min</small></span> ${portrait(t.avatar)}<span>${t.progress}%</span>`,t.id)}
      </div>`).join('') || '<p>Aucune tâche pour cette sélection.</p>'}</div>`;
  }
  function today(){
    const items=list();
    const done=items.filter(t=>t.status==='done').length;
    const min=items.reduce((n,t)=>n+(t.status==='done'?0:t.minutes),0);
    const dated=[...new Set(schedule().map(t=>t.day).filter(d=>d!==day()))].sort();
    const options=[['','Aujourd’hui et retards'],['all','Toutes les dates'],[day(),'Aujourd’hui'],...dated.map(d=>[d,fmt(d,{dateStyle:'medium'})])];
    if(dateFilter&&!options.some(([k])=>k===dateFilter))options.push([dateFilter,fmt(dateFilter)]);
    const views=[['list','Liste'],['board','Tableau'],['calendar','Calendrier'],['files','Fichiers'],['content','Création de contenu']];
    if(view==='content')return `<section class="dk-tasks">
      <header class="dk-task-heading"><div><h2>Mes tâches</h2></div>
      <button class="dk-primary" data-tr="new-day">${icon('plus')}Planifier une vidéo</button></header>
      <div class="dk-filters">${segmented('view',views,view,'dk-tabs')}
      <select aria-label="Profil du calendrier" data-dk-select="profile">${choices(people(),avatar())}</select></div>
      ${tracking.calendar()}</section>`;
    const library=()=>items.map(t=>`<section class="dk-library">${cmd('detail',portrait(t.avatar)+esc(owner(t.avatar).name)+' · '+esc(t.title)+icon('arrow-up-right'),t.id)}<div class="dk-files">${files(t)}</div></section>`).join('')||'<p>Aucun fichier pour cette sélection.</p>';
    return `<section class="dk-tasks">
      <header class="dk-task-heading"><div><h2>Mes tâches</h2>
      ${view!=='calendar'?`<p class="dk-progress">${done} sur ${items.length} terminées · ${min} min restantes</p>`:''}</div>
      <div>${focusIds?cmd('clearFocus','Toutes les tâches'):''}<button data-cr="plan">${icon('clock')}Compléter le plan</button><button type="button" data-cr="new-task" class="dk-primary">${icon('plus')}Nouvelle tâche</button></div></header>
      <div class="dk-filters">${segmented('view',views,view,'dk-tabs')}
      <div><select aria-label="Filtrer par profil" data-dk-select="avatar">${choices([['','Tous les profils'],...people()],filter)}</select>
       ${view==='calendar'?'':`<select aria-label="Période" data-dk-select="date">${choices(options,dateFilter)}</select>`}</div></div>
      ${{list:()=>taskList(items),board:()=>board(items),calendar:()=>calendar(true),files:library}[view]()}</section>`;
  }
  function dismiss(){
    const dialog=$('.dk-dialog');
    activeId='';
    if(dialog){dialog.close();dialog.remove();}
  }
  async function detail(key){
    const token=app.routeToken;
    activeId=key;
    drawerTab='steps';
    const result=await api('tasks/'+key);
    if(activeId!==key||token!==app.routeToken)return;
    log=result;
    drawPanel();
  }
  const timestamp=d=>fmt(d,{day:'numeric',month:'short',year:'numeric',hour:'2-digit',minute:'2-digit'});
  function ideaBrief(t){
    const p=state().editorial.plans.find(x=>x.task===t.id);
    if(!p)return '';
    const link=(url,title)=>`<a target="_blank" rel="noopener noreferrer" href="${esc(url)}">${esc(title)} ↗</a>`;
    return `<section class="ed-brief">${p.thumb?'<img alt="Miniature" referrerpolicy="no-referrer" src="'+esc(p.thumb)+'">':''}<div>
      <b>${esc([p.goal,p.channel].filter(Boolean).join(' · '))}</b>
      <p>${esc(p.hook||p.timeline||'')}</p>
      ${p.source?link(p.source,'Source'):''} ${p.refs.map(r=>link(r.url,r.name)).join(' ')}
    </div></section>`;
  }
  function drawPanel(){
    const t=task(activeId);
    if(!t)return dismiss();
    const a=owner(t.avatar);
    const checks=steps(t.id);
    const comments=log.filter(e=>e.action==='comment');
    const editable=t.day<=day();
    const property=(name,caption,value)=>`<div>${icon(name)}<dt>${caption}</dt><dd>${value}</dd></div>`;
    const line=(e)=>`<div class="dk-entry"><small>${esc(labels[e.action]||e.action)} · ${timestamp(e.created)}</small><p>${esc(e.detail)}</p></div>`;
    const input=(key,hint)=>`<form data-dk-form="${key}"><input type="text" name="text" required maxlength="${key==='step'?250:2000}" aria-label="${hint}" placeholder="${hint}"><button type="submit">${icon('plus')}Ajouter</button></form>`;
    const tabs=segmented('drawer',[['steps',`Sous-tâches <em>${checks.length}</em>`],['comments',`Commentaires <em>${comments.length}</em>`],['log','Activité']],drawerTab,'dk-tabs');
    let dialog=$('.dk-dialog');
    const first=!dialog;
    if(first){
      dialog=document.createElement('dialog');
      dialog.className='dk-dialog';
      dialog.setAttribute('aria-labelledby','dk-title');
      dialog.addEventListener('cancel',e=>{e.preventDefault();dismiss()});
      dialog.addEventListener('click',e=>{if(e.target===dialog && e.clientX<dialog.getBoundingClientRect().left)dismiss()});
      $('.ws-app').append(dialog);
    }
    const previous=dialog.scrollTop;
    const draft=drawerTab==='log'?null:dialog.querySelector(`[data-dk-form="${drawerTab==='comments'?'comment':'step'}"] input`)?.value;
    dialog.innerHTML=`<header>
      ${tool('close','plus','Fermer')}
      ${!t.locked?cmd('edit','<svg class="ws-icon" aria-hidden="true" viewBox="0 0 24 24"><path d="M3 21l5-1L21 7l-4-4L4 16zM14 6l4 4"/></svg>','','dk-tool','aria-label="Modifier" title="Modifier"'):''}
      ${tool('bundle','download','Tout télécharger')}
      <details class="dk-options"><summary aria-label="Options">${icon('more')}</summary><div>
      ${editable?cmd('action',t.locked?'Déverrouiller':'Verrouiller',t.locked?'unlock':'lock'):''}
      ${editable&&!t.locked&&t.status==='open'?cmd('action','Remonter','up')+cmd('action','Descendre','down')+cmd('action','Reporter à demain','defer')+cmd('action','Refuser','reject'):''}
      ${cmd('goto','Ouvrir · '+meta[t.action][0])}</div></details></header>
      <div class="dk-inner"><h2 id="dk-title">${esc(t.title)}</h2>
      <dl>${property('help','Priorité',priority(t))}
      ${property('repeat','Statut',`<select aria-label="Statut" data-dk-select="status" ${editable?'':'disabled'}>${choices(status.map((s,i)=>[i,i===2?'Terminée':s]),byStatus(t))}</select>`)}
      ${property('calendar','Création',timestamp(t.created))}
      ${property('clock','Échéance',fmt(t.day,{dateStyle:'long'})+' · '+t.minutes+' min')}
      ${property('pie-chart','Progression',`<input type="range" min="0" max="100" step="1" value="${t.progress}" data-range ${editable?'':'disabled'} style="--pct:${t.progress}%" aria-label="Progression"><output>${t.progress}%</output>`)}
      ${property('users','Profil',portrait(t.avatar)+esc(a.name))}</dl>
      <div class="dk-description"><p>${esc(t.reason)}</p>${esc(t.deliverable)} ${cmd('goto','Ouvrir · '+meta[t.action][0]+icon('arrow-up-right'))}</div>
      ${ideaBrief(t)}
      ${t.planKey?.startsWith('video/')?'<section data-preview="'+esc(t.evidence)+'"></section>':''}
      <div class="dk-attachments"><span>${icon('receipt')}Pièces jointes</span>${cmd('bundle',icon('download')+'Tout télécharger')}</div>
      <div class="dk-files">${files(t,true)}<label class="dk-upload">${icon('plus')}<input type="file" data-attachment aria-label="Joindre un fichier" accept=".pdf,.md,.txt,.csv,.json,.png,.jpeg,.jpg,.webp,.docx,.pptx,.xlsx,.mov,.mp4"></label></div>
      ${tabs}
      ${drawerTab==='steps'?checks.map(s=>`<label class="dk-step"><input type="checkbox" data-step="${s.id}" ${s.done?'checked':''} ${editable?'':'disabled'}><span>${esc(s.title)}</span></label>`).join('')+(editable?input('step','Nouvelle sous-tâche'):'<p>Modifie la date pour commencer en avance.</p>'):drawerTab==='comments'?input('comment','Écrire un commentaire')+comments.map(line).join(''):log.map(line).join('')}
      <p class="dk-error" role="alert"></p></div>`;
    if(first)dialog.showModal();
    else dialog.scrollTop=previous;
    const video=dialog.querySelector('[data-preview]');
    if(video)library.preview(video,t.evidence);
    if(draft&&dialog.querySelector('form input'))dialog.querySelector('form input').value=draft;
  }


  function fail(error){
    const alert=$('.dk-error');
    if(alert){alert.textContent=error.message;alert.scrollIntoView({block:'nearest'});}
    else toast(error.message,'error');
  }
  async function reload(){
    const id=activeId;
    if(id){const entries=await api('tasks/'+id);if(id===activeId)log=entries;}
    if(isDesk()||app.page==='account')await refresh();
  }
  const patch=async (id,body)=>{
    await api('details/'+id,body,'PATCH');
    await reload();
  };
  const changeLane=(t,lane)=>{
    if(byStatus(t)===lane)return;
    return patch(t.id,{action:'progress',progress:[0,1,100][lane]});
  };
  async function download(key,part){
    const name=part==='all'?'Shopway-'+key.slice(0,8)+'.zip':fileList(task(key)).find(f=>f.id===part).name;
    const bytes=await request('/api/creator/files/'+key+'/'+part,{headers:{'X-Shopway':'creator'},blob:true});
    const a=document.createElement('a');
    a.href=URL.createObjectURL(bytes);
    a.download=name;
    a.click();
    setTimeout(()=>URL.revokeObjectURL(a.href),2500);
  }
  function editTask(t){
    const {modal,field,number,select,textarea,grid}=fields;
    modal('Modifier la tâche','task-edit',field('Titre','title',t.title)+textarea('Consigne','reason',t.reason)+grid(
      number('Priorité','priority',t.priority,1,9)+number('Durée (min)','minutes',t.minutes,1,480)+
      field('Échéance','day',t.day,{type:'date'})+select('Profil','avatar',t.avatar,people().filter(([key])=>!t.planKey||key===t.avatar))),
      'Enregistrer',t.id);
  }
  const tasksPage=()=>app.page==='today'?draw():navigate('today');
  async function click(key,v){
    const t=task(activeId);
    switch(key){
      case 'clearFocus':focusIds=null;break;
      case 'view':if(v==='calendar')focusIds=null;view=v;offset=0;break;
      case 'period':period=v;break;
      case 'group':group=v;break;
      case 'tasks':focusIds=null;view='board';dateFilter=filter='';return tasksPage();
      case 'range':offset=(Date.parse(v)-Date.parse(day()))/86400000;draw();$('.dk-calendar').scrollIntoView({block:'nearest'});return;
      case 'date':focusIds=null;dateFilter=v;view='list';return tasksPage();
      case 'prev':offset-=Number(v);break;
      case 'next':offset+=Number(v);break;
      case 'reset-calendar':offset=0;break;
      case 'avatar':choose(v);return navigate('avatars');
      case 'goto':dismiss();return action('open-task',t.id);
      case 'detail':return detail(v);
      case 'close':return dismiss();
      case 'drawer':drawerTab=v;return drawPanel();
      case 'edit':return editTask(t);
      case 'action':
        if(v==='reject')return action('task-reject',t.id);
        await api('tasks/'+t.id,{action:v},'PATCH');
        if(v==='defer')dismiss();
        return reload();
      case 'download':return download(...v.split('/'));
      case 'bundle':return download(t.id,'all');
      case 'remove':if(confirm('Retirer cette pièce jointe ?'))await patch(t.id,{action:'detach',file:v});return;
      case 'add':
        if(filter)choose(filter);
        await action('new-task');
        $('.cr-form').dataset.lane=v;return;
    }
    draw();
  }
  document.addEventListener('click',async e=>{
    const b=e.target.closest('[data-dk]');
    if(!b||b.disabled)return;
    b.disabled=true;
    try{await click(b.dataset.dk,b.dataset.value);}
    catch(err){fail(err);}
    finally{b.disabled=false;}
  });
  document.addEventListener('input',e=>{
    if(!e.target.matches('[data-range]'))return;
    e.target.style.setProperty('--pct',e.target.value+'%');
    e.target.nextElementSibling.value=e.target.value+'%';
  });
  document.addEventListener('change',async e=>{
    const el=e.target;
    if(!el.matches('[data-dk-select],[data-step],[data-range],[data-attachment],[data-photo]'))return;
    try{
      const k=el.dataset.dkSelect;
      if(k==='profile'){choose(el.value);draw();}
      if(k==='avatar'){focusIds=null;filter=el.value;draw();}
      if(k==='date'){focusIds=null;dateFilter=el.value;draw();}
      if(k==='status')await changeLane(task(activeId),Number(el.value));
      if(el.dataset.step)await patch(activeId,{action:'toggle',step:el.dataset.step,checked:el.checked});
      if(el.matches('[data-range]'))await patch(activeId,{action:'progress',progress:Number(el.value)});
      if(el.files?.[0]){
        let file=el.files[0];
        const address=el.dataset.photo?'portraits/'+el.dataset.photo:'attachments/'+activeId;
        if(file.size>12*1048576)throw Error('Fichier trop volumineux (12 Mo maximum).');
        if(el.dataset.photo){
          if(!['image/png','image/jpeg','image/webp'].includes(file.type))throw Error('Choisis une photo PNG, JPEG ou WebP.');
          const bitmap=await createImageBitmap(file);
          const canvas=document.createElement('canvas');
          canvas.width=canvas.height=256;
          const side=Math.min(bitmap.width,bitmap.height);
          canvas.getContext('2d').drawImage(bitmap,(bitmap.width-side)/2,(bitmap.height-side)/2,side,side,0,0,256,256);
          bitmap.close();
          file=await new Promise(resolve=>canvas.toBlob(resolve,'image/jpeg',.92));
        }
        const body=new FormData();
        body.set('file',file);
        await api(address,body);
        await reload();
      }
    }catch(error){if(activeId)drawPanel();fail(error);}
  });
  document.addEventListener('submit',async e=>{
    const form=e.target.closest('[data-dk-form]');
    if(!form)return;
    e.preventDefault();
    const text=form.elements.text.value.trim();
    if(!text)return;
    form.querySelector('button').disabled=true;
    try{
      await api('details/'+activeId,{action:form.dataset.dkForm,text},'PATCH');
      form.reset();
      await reload();
    }catch(error){fail(error);}
    finally{form.querySelector('button').disabled=false;}
  });
  let dragged;
  document.addEventListener('dragstart',e=>{
    const card=e.target.closest('[data-card][draggable="true"]');
    if(card){dragged=card.dataset.card;e.dataTransfer.setData('text/plain',dragged);e.dataTransfer.effectAllowed='move';}
  });
  document.addEventListener('dragover',e=>{
    const lane=e.target.closest('[data-lane]');
    if(dragged&&lane){e.preventDefault();lane.classList.add('dk-drop');}
  });
  document.addEventListener('dragleave',e=>e.target.closest('[data-lane]')?.classList.remove('dk-drop'));
  document.addEventListener('dragend',()=>{dragged='';document.querySelectorAll('.dk-drop').forEach(el=>el.classList.remove('dk-drop'));});
  document.addEventListener('drop',async e=>{
    const lane=e.target.closest('[data-lane]');
    if(!lane||!dragged)return;
    e.preventDefault();
    try{await changeLane(task(dragged),Number(lane.dataset.lane));}catch(err){fail(err);}
  });
  async function afterCreate(id){
    if(!isDesk())return;
    const lane=Number($('.cr-form')?.dataset.lane);
    if(lane)await api('details/'+id,{action:'progress',progress:lane===2?100:1},'PATCH');
    focusIds=null;filter=dateFilter='';
  }
  return {mount,unmount,today,overview,afterCreate,showContent(month){view='content';tracking.setMonth(month);},showDay(d,a,ids){focusIds=ids;dateFilter=d;filter=a;view='list';}};

};
