import { z } from 'zod';
import { id, now, paris, check } from './db.mjs';
import { addTask, record } from './planner.mjs';

const text = z.string().trim().min(1).max(2000);
const edit = z.discriminatedUnion('action', [
  z.strictObject({ action: z.literal('edit'), title: text.max(160), reason: text, minutes: z.number().int().min(1).max(480), priority: z.number().int().min(1).max(9), day: z.iso.date(), avatar: z.string() }),
  z.strictObject({action:z.literal('comment'), text}),
  z.strictObject({action:z.literal('step'), text:text.max(250)}),
  z.strictObject({action:z.literal('toggle'), step:z.string(), checked:z.boolean()}),
  z.strictObject({action:z.literal('progress'), progress:z.number().int().min(0).max(100)}),
  z.strictObject({action:z.literal('detach'), file:z.string()}),
]);

function taskFor(db,key) {
  const task = db.prepare("SELECT * FROM tasks WHERE id=? AND status!='reject'").get(key);
  check(task,'Tâche introuvable.',404);
  return task;
}

const templates = {
  personalVideo:['Relire la transcription et choisir un script','Préparer le décor et le son','Vérifier la vidéo et les mentions utiles'],
  video:['Relire la transcription et choisir un script','Vérifier la voix et le décor de l’avatar','Contrôler la vidéo brute et signaler l’avatar virtuel'],
  research: ['Choisir une vidéo pertinente pour ce public', 'Vérifier les droits et enregistrer la référence', 'Noter ce qui retient l’attention au début'],
  memory: ['Identifier une question récurrente', 'Indiquer sa source ou la marquer comme hypothèse'],
  write: ['Ouvrir une référence dans le Studio', 'Préparer trois variantes', 'Sélectionner une accroche à tester'],
  growth: ['Comparer les vues à durée égale', 'Choisir une variation à tester'],
  review: ['Vérifier les observations de l’analyse', 'Relire les trois scripts et choisir une variante', 'Valider les plans et les consignes de montage'],
};

// Existing and new runs share a unique review task. Reopening the workspace never triggers a generation.
export function syncDesk(db,day) {
  const ready=db.prepare(`SELECT r.id,r.mode,s.avatar,s.title,s.id source FROM runs r JOIN sources s ON r.source=s.id
    WHERE r.status='done' AND r.pack IS NOT NULL AND NOT EXISTS (SELECT 1 FROM tasks t WHERE t.run=r.id)`).all();
  for (const run of ready) {
    addTask(db,{avatar:run.avatar,title:('Relire les scripts · '+run.title).slice(0,160),priority:9,minutes:10},day,{
      key:'review/'+run.id,run:run.id,action:'studio',evidence:run.source,
      reason: (run.mode==='demo'?'Exemple du Studio en mode démo. ':'Analyse et rédaction terminées. ')+'Compare les trois propositions et vérifie les faits avant le tournage.',
      deliverable:'Un script et son découpage validés'
    });
  }
  const empty = db.prepare(`SELECT id,avatar,run,planKey,progress,locked FROM tasks WHERE status='open' AND planKey IS NOT NULL
    AND NOT EXISTS (SELECT 1 FROM steps WHERE task=tasks.id)`).all();
  const insert = db.prepare('INSERT INTO steps(id,task,title) VALUES(?,?,?)');
  for(const t of empty) {
    const type=t.run?'review':/^(video|creative)\//.test(t.planKey)?'video':t.planKey.split('/').pop();
    if(type==='write' && !t.progress && !t.locked){
      const a=db.prepare('SELECT * FROM avatars WHERE id=?').get(t.avatar);
      const brief=[
        'FICHE DE TOURNAGE · '+a.name+' · '+day,
        'Préparation locale à partir du profil. À compléter avant de filmer.',
        'Offre · '+a.product, 'Public · '+a.audience, 'Ton · '+a.tone, 'Cadre · '+a.rules,
        'Trois prises à préparer',
        '1. Question — quelle difficulté concrète rencontre ton public ?',
        '2. Démonstration — montre le premier geste à reproduire.',
        '3. Version courte — commence par le résultat que tu peux réellement montrer.',
        'Plans à tourner · Contexte, capture du geste, résultat vérifiable, lien vers l’offre.',
        'Contrôle · Vérifie les droits, signale le recours à un avatar et écarte les promesses non vérifiables.'
      ];
      attach(db,t.id,'Tournage.txt',Buffer.from(brief.join('\n\n')));
      db.prepare('INSERT INTO steps(id,task,title,done) VALUES(?,?,?,1)').run(id(),t.id,'Fiche de tournage préparée par Shopway pour '+a.name);
      db.prepare('UPDATE tasks SET progress=? WHERE id=?').run(Math.round(100/(1+templates.write.length)),t.id);
    }
    for(const line of templates[type==='video'&&t.avatar==='self'?'personalVideo':type] || []) insert.run(id(),t.id,line);
  }
}

export function changeDetail(db,key,body) {
  const t=taskFor(db,key);
  const d=edit.parse(body);
  const day=paris();
  let detail=d.text||'';
  if(d.action==='edit'){
    check(!t.locked,'Déverrouille cette tâche avant modification.',409);
    check(db.prepare('SELECT 1 FROM avatars WHERE id=?').get(d.avatar),'Avatar inconnu.');
    check(!t.planKey || d.avatar===t.avatar,'Le profil d’une suggestion est lié à sa source.');
    check(d.day===t.day || (d.day>=day && t.status!=='done'),'Choisis une échéance disponible.');
    db.prepare(`UPDATE tasks SET title=?,reason=?,minutes=?,priority=?,avatar=?,
      position=CASE WHEN day=? THEN position ELSE (SELECT COALESCE(max(position),0)+1 FROM tasks WHERE day=?) END,day=? WHERE id=?`)
      .run(d.title,d.reason,d.minutes,d.priority,d.avatar,d.day,d.day,d.day,key);
    detail=d.title;
  }
  if(d.action==='step' || d.action==='toggle' || d.action==='progress'){
    check(t.day<=day, 'Cette tâche est prévue pour plus tard. Modifie son échéance pour commencer.');
    if(d.action==='step') db.prepare('INSERT INTO steps(id,task,title) VALUES(?,?,?)').run(id(),key,d.text);
    if(d.action==='toggle'){
      const step=db.prepare('SELECT * FROM steps WHERE id=? AND task=?').get(d.step,key);
      check(step,'Sous-tâche introuvable.',404);
      db.prepare('UPDATE steps SET done=? WHERE id=?').run(Number(d.checked),d.step);
      detail=(d.checked?'✓ ':'↺ ')+step.title;
    }
    const rows=db.prepare('SELECT * FROM steps WHERE task=? ORDER BY rowid').all(key);
    const value=d.progress??Math.round(100*rows.filter(s=>s.done).length/rows.length);
    if(d.action==='progress'){
      // Intermediate values indicate manual progress. Closing or resetting synchronises the checklist.
      if(value===0 || value===100 || t.progress===100) db.prepare('UPDATE steps SET done=? WHERE task=?').run(Number(value===100),key);
      detail=value+' %';
    }
    const done=value===100;
    db.prepare('UPDATE tasks SET progress=?,status=?,day=? WHERE id=?').run(value,done?'done':'open',done?day:t.day,key);
  }
  if(d.action==='detach'){
    const file=db.prepare('DELETE FROM attachments WHERE task=? AND id=? RETURNING name').get(key,d.file);
    check(file,'Fichier inconnu.',404);
    detail=file.name;
  }
  record(db,key,day,d.action,detail);
}

export function attach(db,task,name,bytes) {
  taskFor(db,task);
  check(/^[^/\\:\x00-\x1f]{1,100}\.(?:pdf|txt|md|json|jpg|jpeg|png|webp|csv|docx|pptx|xlsx|mp4|mov)$/i.test(name),'Nom ou format de fichier non pris en charge.');
  check(bytes.length && bytes.length<=12*1048576,'Fichier vide ou supérieur à 12 Mo.',413);
  const {size}=db.prepare('SELECT coalesce(sum(length(bytes)),0) size FROM attachments WHERE task=?').get(task);
  check(size+bytes.length<=32*1048576,'La tâche dépasse 32 Mo de pièces jointes.',413);
  db.prepare('INSERT INTO attachments VALUES(?,?,?,?,?)').run(id(),task,name,bytes,now());
  record(db,task,paris(),'attach',name);
}

export function documents(db,key) {
  const task=taskFor(db,key);
  const who=db.prepare('SELECT name,product FROM avatars WHERE id=?').get(task.avatar);
  const steps=db.prepare('SELECT * FROM steps WHERE task=? ORDER BY rowid').all(key);
  const lines=[task.title,who.name+' · '+who.product,task.day+' · '+task.minutes+' min',task.reason,'À livrer · '+task.deliverable,...steps.map(s=>(s.done?'[x] ':'[ ] ')+s.title)];
  if(task.planKey?.startsWith('idea/')){
    const brief=JSON.parse(db.prepare('SELECT brief FROM editorial_plans WHERE task=?').get(key)?.brief||'null');
    if(brief) lines.push(...[brief.channel,brief.goal,brief.format,brief.source,brief.hook,brief.timeline,
      brief.count && brief.count+' plans',brief.sound,brief.cta,brief.adaptation,
      brief.scenes?.length && 'Scènes · '+brief.scenes.join(', '),...brief.refs.map(r=>r.name+' · '+r.url)].filter(Boolean));
  }
  const docs=[{id:'brief',name:'Brief.txt',bytes:Buffer.from(lines.join('\n\n'))}];
  if(task.planKey?.startsWith('video/')){
    const source=db.prepare('SELECT s.url,s.transcript,p.result FROM sources s LEFT JOIN productions p ON p.source=s.id WHERE s.id=? AND s.avatar=?').get(task.evidence,task.avatar);
    if(source?.transcript)docs.push({id:'text',name:'Transcription.txt',bytes:Buffer.from(source.transcript)});
    if(source?.url && !source.result)docs.push({id:'link',name:'Source.txt',bytes:Buffer.from(source.url)});
    if(source?.result)JSON.parse(source.result).scripts?.forEach((script,i)=>docs.push({id:'script'+i,name:'Version-'+(i+1)+'.txt',bytes:Buffer.from(script)}));
  }
  if(task.run){
    const run=db.prepare('SELECT mode,pack,analysis FROM runs WHERE id=?').get(task.run);
    const intro=run.mode==='demo'?'DÉMO · Exemples préparés sans analyse réelle':'Brouillons à vérifier';
    const scripts=JSON.parse(run.pack).variants.map(v=>[v.type.toUpperCase()+' · '+v.durationSec+' s',v.hook,v.script,v.cta,'Plans',...v.storyboard,v.visualPrompt,v.editing].join('\n\n'));
    docs.push({id:'scripts',name:'Scripts.txt',bytes:Buffer.from([intro,...scripts].join('\n\n———\n\n'))},
      {id:'analysis',name:'Analyse.json',bytes:Buffer.from(JSON.stringify({mode:run.mode,analysis:JSON.parse(run.analysis)},null,2))});
  }
  return docs;
}
