import {captures,capturesState} from './captures.mjs';
import {board,boardState} from './board.mjs';
import {editorial,editorialState} from './editorial.mjs';
import {collect,finish,production,summary,correct} from './collection.mjs';
import {track,trackingState,foreplay} from './tracking.mjs';
import {discover,inspectLink,transcribe} from './links.mjs';
import { mkdirSync, rmSync, writeFileSync, readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { z } from 'zod';
import { atomic, check, hash, openDB, paris, Problem } from './db.mjs';
import { addTask, plan, today, updateTask } from './planner.mjs';
import { addSource, follow, inspectMovie, modality, remember, saveProfile } from './library.mjs';
import { capture, signals } from './growth.mjs';
import { workflow } from './workflow.mjs';
import { zipSync } from 'fflate';
import { attach, changeDetail, documents, syncDesk } from './desk.mjs';

export function localOnly(req) {
  const host = req.headers.host;
  check(
    !process.env.VERCEL &&
      ['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(req.socket.remoteAddress) &&
      /^(localhost|127\.0\.0\.1)(:\d+)?$/.test(host) &&
      (!req.headers.origin || req.headers.origin === 'http://' + host) &&
      (!req.headers['sec-fetch-site'] || req.headers['sec-fetch-site'] === 'same-origin') &&
      req.headers['x-shopway'] === 'creator',
    'Espace de création réservé à cette machine.',
    403,
    'LOCAL_ONLY'
  );
}
export function createAPI(directory, http, options = {}) {
  const files = join(directory, 'media');
  mkdirSync(files, { recursive: true, mode: 0o700 });
  const db = openDB(join(directory, 'creator.db'));
  const identity = z.strictObject({
    name: z.string().trim().min(1).max(50),
    handle: z.string().trim().max(48).regex(/^[a-zA-Z0-9._-]*$/)
  });
  const saveAccount = raw => {
    const {name,handle}=identity.parse(raw);
    db.prepare("UPDATE avatars SET name=?,updated=? WHERE id='self'").run(name,new Date().toISOString());
    db.prepare("UPDATE account SET handle=?,seeded=1").run(handle);
    return {name,handle};
  };
  const worker = workflow(db, files, options);
  const all = (sql) => db.prepare(sql).all();
  function state() {
    const day = paris();
    atomic(db, () => {
      if (!db.prepare('SELECT 1 FROM events WHERE day=? LIMIT 1').get(day)) plan(db, day);
      syncDesk(db,day);
    });
    return {
      today: today(db, day),
      tracking:trackingState(db),
      editorial:editorialState(db),
      account:{...db.prepare('SELECT handle,profile FROM account').get(),photo:false},
      board:boardState(db),
      captures:capturesState(db),
      collection:summary(db),
      avatars: all("SELECT * FROM avatars ORDER BY id='self' DESC,rowid"),
      portraits: all('SELECT * FROM portraits'),
      memories: all('SELECT * FROM memories ORDER BY created DESC'),
      competitors: all('SELECT * FROM competitors ORDER BY created DESC'),
      sources: all('SELECT s.*, g.goal AS collectionGoal FROM sources s LEFT JOIN collection_goals g ON g.source=s.id ORDER BY s.consentAt DESC').map((s) => ({
        ...s,
        modality: modality(s),
        digest: undefined,
        transcript: undefined,
      })),
      runs: all(`SELECT id,source,mode,status,stage,created,updated,error,attempts,version,
        (SELECT sum(micros) FROM calls WHERE run=runs.id) AS micros FROM runs ORDER BY rowid DESC`),
      calls: all('SELECT * FROM calls ORDER BY rowid DESC LIMIT 100'),
      snapshots: signals(all('SELECT * FROM snapshots ORDER BY observed DESC')),
      config: worker.status(),
    };
  }
  async function upload(req,resource,key) {
    const type = req.headers['content-type'];
    check(type?.startsWith('multipart/form-data;'), 'Formulaire vidéo attendu.', 415);
    const buffer = await http.readBuffer(req, 13 * 1048576);
    let form;
    try {
      form = await new Response(buffer, { headers: { 'content-type': type } }).formData();
    } catch {
      throw new Problem(400, 'Formulaire vidéo illisible.');
    }
    const file = form.get('file');
    check(file instanceof File && file.size <= 12 * 1048576, 'Fichier requis, 12 Mo maximum.', 413);
    const bytes = Buffer.from(await file.arrayBuffer());
    if(resource==='attachments') return atomic(db,()=>attach(db,key,file.name,bytes));
    if(resource==='portraits'){
      check(db.prepare('SELECT id FROM avatars WHERE id=?').get(key),'Avatar inconnu.',404);
      check(bytes.length<=512*1024 && bytes.subarray(0,3).toString('hex')==='ffd8ff','Portrait JPEG requis, 512 Ko maximum.');
      db.prepare('INSERT OR REPLACE INTO portraits VALUES(?,?)').run(key,'data:image/jpeg;base64,'+bytes.toString('base64'));
      return;
    }
    inspectMovie(bytes, file.type);
    form.delete('file');
    const data = Object.fromEntries(form);
    if ('authorized' in data) data.authorized = data.authorized === 'true';
    return atomic(db, () => {
      const key = addSource(db, data, { hash: hash(bytes), mime: file.type });
      const path = join(files, key);
      if (!existsSync(path)) writeFileSync(path, bytes, { flag: 'wx', mode: 0o600 });
      return { id: key };
    });
  }
  function remove(resource, key) {
    check(
      ['sources', 'memories', 'competitors', 'snapshots'].includes(resource),
      'Suppression indisponible.',
      405
    );
    if (resource === 'sources') {
      check(!db.prepare("SELECT 1 FROM tasks WHERE evidence=? AND planKey LIKE 'video/%' AND status!='reject'").get(key),'Référence associée à une tâche.',409);
      check(
        !db.prepare("SELECT 1 FROM runs WHERE source=? AND status IN ('queued','running')").get(key),
        'Analyse en cours.',
        409
      );
    }
    if (resource === 'competitors') {
      check(
        !db
          .prepare(
            'SELECT 1 FROM sources WHERE competitor=? UNION SELECT 1 FROM snapshots WHERE competitor=? UNION SELECT 1 FROM creatives WHERE competitor=?'
          )
          .get(key, key, key),
        'Supprime d’abord ses références et ses relevés.',
        409
      );
    }
    const removed = db.prepare('DELETE FROM ' + resource + ' WHERE id=?').run(key);
    check(removed.changes, 'Élément introuvable.', 404);
    if (resource === 'sources') rmSync(join(files, key), { force: true });
  }
  async function route(req, path) {
    const [resource, key, operation] = path.split('/');
    check(
      /^[a-z]+(\/[a-z0-9-]+)?$/.test(path) ||
        (req.method === 'POST' && /^runs\/[a-z0-9-]+\/(retry|cancel)$/.test(path)),
      'Route invalide.',
      404
    );
    if (req.method === 'GET') {
      if (path === 'state') return state();
      if(resource==='production' && key)return production(db,key);
      if(resource==='sources' && key)return db.prepare('SELECT transcript FROM sources WHERE id=?').get(key);
      if (resource==='tasks' && key) return db.prepare('SELECT * FROM events WHERE task=? ORDER BY id DESC').all(key);
      if (resource === 'runs' && key) {
        const run = worker.get(key);
        const source = db.prepare('SELECT * FROM sources WHERE id=?').get(run.source);
        if (run.analysis)
          Object.assign(run.analysis, {
            sourceId: source.id,
            modality: run.mode === 'demo' ? 'demo' : modality(source),
            version: run.version,
          });
        if (run.pack)
          Object.assign(run.pack, {
            personaId: source.avatar,
            product: run.context.product,
            sourceAnalysisId: key,
            version: run.version,
          });
        return { ...run, calls: db.prepare('SELECT * FROM calls WHERE run=? ORDER BY rowid').all(key) };
      }
      if (path === 'export')
        return Object.fromEntries(
          [
            'account','avatars',
            'memories',
            'competitors',
            'sources',
            'collection_goals','board_cards','board_answers','captures','capture_entries','capture_presets','capture_links',
            'editorial_sets','ideas','channels','shots','editorial_plans',
            'productions','creatives','readings','brand_log','destinations',
            'tasks',
            'steps',
            'portraits',
            'attachments',
            'events',
            'runs',
            'calls',
            'snapshots',
          ].map((name) => [name, name==='attachments' ? all('SELECT * FROM attachments').map(f=>({...f,bytes:Buffer.from(f.bytes).toString('base64')})) : all('SELECT * FROM ' + name)])
        );
    }
    if (req.method === 'DELETE' && key) return remove(resource, key);
    if (req.method === 'POST' && (path === 'upload'||(key && ['portraits','attachments'].includes(resource)))) return upload(req,resource,key);
    if (['POST', 'PATCH'].includes(req.method)) {
      const body = await http.readJson(req);
      if (req.method === 'PATCH' && key) {
        if(resource==='production')return atomic(db,()=>correct(db,key,body));
        if (resource === 'details') return atomic(db,()=>changeDetail(db,key,body));
        if (resource === 'avatars') return { id: saveProfile(db, key, body) };
        if (resource === 'tasks') return atomic(db, () => updateTask(db, key, body));
        if (resource === 'runs') return worker.edit(key, body);
      }
      if (req.method === 'POST') {
        if(path==='account')return atomic(db,()=>saveAccount(body));
        if(path==='captures')return captures(db,body,options.captureRequest);
        if(path==='board')return atomic(db,()=>board(db,body));
        if(path==='editorial')return atomic(db,()=>editorial(db,body));
        if(path==='tracking')return atomic(db,()=>track(db,body));
        if(path==='discover')return discover(body);
        if(path==='foreplay')return foreplay(db,body);
        if(path==='localmovie'){
          const {digest,...fields}=z.object({digest:z.string().regex(/^[a-f0-9]{64}$/),avatar:z.string(),title:z.string(),transcript:z.string(),url:z.string()}).parse(body);
          return {id:atomic(db,()=>addSource(db,fields,{hash:digest,mime:null}))};
        }
        if(path==='collection')return atomic(db,()=>collect(db,body));
        if(resource==='production' && key)return atomic(db,()=>finish(db,key,body));
        if(path==='search'){
          const {avatar,q}=z.object({avatar:z.string(),q:z.string().max(200)}).parse(body);
          const fold=v=>String(v||'').normalize('NFD').replace(/\p{M}/gu,'').toLowerCase();
          return db.prepare('SELECT id,title,transcript,url FROM sources WHERE avatar=?').all(avatar)
            .filter(r=>fold([r.title,r.transcript,r.url].join(' ')).includes(fold(q))).map(r=>r.id);
        }
        if (path === 'inspect') return inspectLink(db,body);
        if (path === 'transcribe') return transcribe(body);
        if (path === 'avatars') return { id: saveProfile(db, null, body) };
        if (path === 'memories') return remember(db, body);
        if (path === 'competitors') return follow(db, body);
        if (path === 'sources') return { id: atomic(db,()=>addSource(db, body)) };
        if (path === 'plan') return atomic(db, () => plan(db, paris(), body.minutes));
        if (path === 'tasks') return { id: atomic(db, () => addTask(db, body)) };
        if (path === 'snapshots') return capture(db, body);
        if (path === 'runs') return worker.start(body);
        if (resource === 'runs' && operation === 'retry') return worker.retry(key, body.approved);
        if (resource === 'runs' && operation === 'cancel') return worker.cancel(key);
      }
    }
    throw new Problem(404, 'Route inconnue.');
  }
  return {
    loadProfiles(profiles){atomic(db,()=>{for(const {id,...profile} of profiles){
      if(id==='lio' && /^(lio|jace)$/i.test(profile.name.trim())) profile.name='Jahseh';
      saveProfile(db,id,profile);
    }});},
    settle:worker.settle,
    async close() {
      await worker.stop();
      db.close();
    },
    async handle(req, res, path) {
      try {
        if(req.method==='GET' && /^files\/[a-z0-9-]+\/[a-z0-9-]+$/.test(path)){
          const [,key,part]=path.split('/');
          const files=documents(db,key);
          if(part==='all') files.push(...db.prepare('SELECT id,name,bytes FROM attachments WHERE task=? ORDER BY rowid').all(key));
          const file=part==='all' ? {bytes:zipSync(Object.fromEntries(files.map((item,i)=>[(i+1)+'-'+item.name,item.bytes])),{level:0})}
            : files.find(f=>f.id===part) || db.prepare('SELECT bytes FROM attachments WHERE task=? AND id=?').get(key,part);
          check(file,'Fichier inconnu.',404);
          res.writeHead(200,{'Content-Type':'application/octet-stream','Content-Disposition':'attachment','X-Content-Type-Options':'nosniff','Cache-Control':'no-store'});
          return res.end(file.bytes);
        }
        const result = await route(req, path);
        http.sendJson(res, 200, result ?? { ok: true });
      } catch (e) {
        if (e instanceof z.ZodError)
          throw new http.HttpError(
            422,
            'INVALID',
            'Champ manquant ou invalide · ' + (e.issues[0]?.path[0] || 'formulaire')
          );
        if (e instanceof Problem) throw new http.HttpError(e.status, e.code, e.message);
        throw e;
      }
    },
  };
}
