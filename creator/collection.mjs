import {goals} from './capture-catalog.mjs';
import {z} from 'zod';
import {id,now,paris,shift,check} from './db.mjs';
import {avatar,social,addSource} from './library.mjs';
import {addTask,record} from './planner.mjs';

const key=z.uuid();
const formats=['Face caméra','Sans visage','Capture d’écran','Animation','Diaporama','À vérifier'];
export function correct(db,source,input){
  if(input.action==='script'){
    const {avatar,job,index,text,previous}=z.object({avatar:z.string(),job:key,index:z.number().int().min(0).max(2),text:z.string().trim().min(1).max(2000),previous:z.string().max(2000)}).parse(input);
    const p=production(db,source);
    check(p.avatar===avatar&&p.job===job&&p.state!=='pending'&&p.result.scripts?.[index]===previous,'Cette version a changé. Copie tes modifications puis rouvre la vidéo.',409);
    p.result.scripts[index]=text;
    db.prepare('UPDATE productions SET result=?,updated=? WHERE source=?').run(JSON.stringify(p.result),now(),source);
    return {text};
  }
  const changes=z.object({avatar:z.string(),format:z.enum(formats),theme:z.string().trim().max(100)}).parse(input);
  const p=production(db,source);
  check(p.avatar===changes.avatar && p.state!=='pending','Impossible de modifier ce classement.',409);
  const result={...p.result,format:changes.format,theme:changes.theme};
  if(result.format!=='Face caméra')delete result.scene;
  db.prepare('UPDATE productions SET result=?,updated=? WHERE source=?').run(JSON.stringify(result),now(),source);
}

const meta=z.object({
  title:z.string().trim().min(1).max(160),views:z.number().int().nonnegative().optional(),
  duration:z.number().positive().max(86400).optional(),format:z.string().max(60).optional(),
  recit:z.string().max(45).optional(),theme:z.string().max(100).optional(),angle:z.string().max(400).optional(),
  structured:z.boolean().optional(),editorial:z.boolean().optional(),translation:z.string().max(20000).optional(),targetSeconds:z.number().positive().max(180).optional(),
  scripts:z.array(z.string().trim().min(1).max(2000)).length(3).optional(),
  transcript:z.string().max(20000).default(''),warnings:z.array(z.string().max(240)).max(8).default([]),
  video:z.boolean().default(false),frame:z.boolean().default(false),scene:key.optional()
});
const change=z.object({
  goal:z.enum(goals).optional(),avatar:z.string(),urls:z.array(z.string().max(1000)).max(100).default([]),
  ids:z.array(key).max(100).default([]),day:z.iso.date().optional(),retry:z.boolean().default(false),
  objective:z.string().max(350).default('Expliquer une méthode concrète'),product:z.string().max(140).optional()
});

const classify = z.strictObject({
  action: z.literal('classify'), avatar: z.string(), ids: z.array(key).min(1).max(2000), goal: z.enum(goals),
});

// Classification must never create a task, restart production or replace the writing brief.
function assignGoal(db, who, ids, goal) {
  const sources = [...new Set(ids)];
  const owns = db.prepare('SELECT 1 FROM sources WHERE id=? AND avatar=?');
  check(sources.every(source => owns.get(source,who)), 'Référence absente de ce profil.', 404);
  const save = db.prepare('INSERT INTO collection_goals(source,goal) VALUES(?,?) ON CONFLICT(source) DO UPDATE SET goal=excluded.goal');
  for (const source of sources) save.run(source,goal);
  return {ids:sources, goal};
}

export function collect(db,input){
  if (input.action === 'classify') {
    const {avatar:who,ids,goal}=classify.parse(input);
    return assignGoal(db,who,ids,goal);
  }
  const opts=change.parse(input);
  const a=avatar(db,opts.avatar);
  const ids=new Set(opts.ids);
  const errors=[];
  for(const raw of opts.urls){
    let ref;
    try{ref=social(raw);}catch{errors.push(raw);continue;}
    const {url,platform}=ref;
    const old=db.prepare('SELECT id FROM sources WHERE avatar=? AND url=? ORDER BY rowid DESC LIMIT 1').get(a.id,url);
    const match=platform==='TikTok'&&new URL(url).pathname.match(/^\/@([\w.-]+)\/video\//);
    ids.add(old?.id||addSource(db,{avatar:a.id,title:url.slice(0,160),url,...(match?{profileUrl:'https://tiktok.com/@'+match[1]}:{})}));
  }
  check(ids.size<=100,'100 vidéos maximum par sélection.');
  const today=paris();
  if(opts.day)check([today,shift(today,1)].includes(opts.day),'Choisis aujourd’hui ou demain.');
  const tasks=[];
  for(const source of ids){
    const s=db.prepare('SELECT * FROM sources WHERE id=? AND avatar=?').get(source,a.id);
    check(s,'Référence absente de cet avatar.',404);
    const row=db.prepare('SELECT * FROM productions WHERE source=?').get(source);
    if(!row||opts.retry){
      db.prepare(`INSERT INTO productions(source,job,state,objective,product,updated) VALUES(?,?,'pending',?,?,?)
        ON CONFLICT(source) DO UPDATE SET job=excluded.job,state='pending',objective=excluded.objective,product=excluded.product,updated=excluded.updated`)
        .run(source,id(),opts.objective,opts.product||a.product,now());
    }
    if(input.adaptation){
      check(ids.size===1&&opts.retry,'Enregistre une seule adaptation à la fois.');
      const p=production(db,source);
      const result=meta.parse({...input.adaptation,title:s.title,video:!!input.adaptation.video,frame:false});
      check(result.translation&&result.scripts&&result.transcript,'Adaptation incomplète.');
      db.prepare('UPDATE sources SET transcript=? WHERE id=?').run(result.transcript,source);
      finish(db,source,{job:p.job,result});
    }
    if(!opts.day) continue;
    const prior=db.prepare("SELECT id FROM tasks WHERE evidence=? AND planKey LIKE 'video/%' AND status='open'").get(source);
    if(prior)continue;
    const task=addTask(db,{avatar:a.id,title:('Adapter · '+s.title).slice(0,160),priority:9,minutes:20},opts.day,{
      key:'video/'+source+'/'+id(),evidence:source,reason:'Choisis une version, vérifie les faits et prépare la prise avec '+a.name+'.',
      deliverable:'Une vidéo brute à relire',action:'studio'});
    tasks.push(task);
  }
  if (opts.goal !== undefined) assignGoal(db,a.id,ids,opts.goal);
  return {ids:[...ids],tasks,errors};
}

export function production(db,source){
  const p=db.prepare('SELECT p.*,s.avatar,s.url,s.title,s.transcript,s.mime FROM productions p JOIN sources s ON s.id=p.source WHERE p.source=?').get(source);
  check(p,'Production inconnue.',404);
  const profile=avatar(db,p.avatar);
  const notes=db.prepare('SELECT kind,body,confidence FROM memories WHERE avatar=? ORDER BY confidence DESC,created DESC LIMIT 8').all(p.avatar);
  return {...p,result:JSON.parse(p.result),profile:{...profile,product:p.product},notes};
}
export function finish(db,source,input){
  const p=production(db,source);
  check(input.job===p.job,'Cette version a changé.',409);
  if(p.state!=='pending')return;
  const {transcript,...r}=meta.parse(input.result);
  check(!r.scripts||transcript,'Une transcription est nécessaire.');
  const title=p.title.startsWith('https://')?r.title:p.title;
  db.prepare("UPDATE sources SET title=?,transcript=coalesce(transcript,nullif(?,'')) WHERE id=?").run(title,transcript,source);
  db.prepare('UPDATE productions SET result=?,state=?,updated=? WHERE source=?')
    .run(JSON.stringify({...r,...(!r.scripts&&p.result.scripts?{scripts:p.result.scripts,warnings:[...r.warnings,'Ancienne rédaction conservée.']}: {})}),r.scripts?'ready':'partial',now(),source);
  for(const t of db.prepare("SELECT * FROM tasks WHERE evidence=? AND planKey LIKE 'video/%' AND status='open'").all(source)){
    if(t.title===('Adapter · '+p.title).slice(0,160)) db.prepare('UPDATE tasks SET title=? WHERE id=?').run(('Adapter · '+title).slice(0,160),t.id);
    record(db,t.id,paris(),'studio',r.scripts?'Trois variantes disponibles':'Import à vérifier');
  }
}
export function summary(db){
  return db.prepare('SELECT * FROM productions ORDER BY updated DESC').all().map(row=>{
    const {scripts,translation,...rest}=JSON.parse(row.result);
    return {...row,result:undefined,...rest,hasScripts:!!scripts};
  });
}
