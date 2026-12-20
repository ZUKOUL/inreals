import { z } from 'zod';
import { check, id, now, paris, shift } from './db.mjs';

const manual = z.strictObject({
  avatar: z.string(),
  priority: z.number().int().min(1).max(9).optional(),
  title: z.string().trim().min(1).max(160),
  minutes: z.number().int().min(1).max(480),
});
const change = z.strictObject({
  action: z.enum(['done', 'open', 'defer', 'lock', 'unlock', 'up', 'down', 'reject']),
  reason: z.string().trim().max(250).default(''),
});
export function record(db, task, day, action, detail = '') {
  db.prepare('INSERT INTO events(task,day,action,detail,created) VALUES(?,?,?,?,?)').run(
    task,
    day,
    action,
    detail,
    now()
  );
}

export function addTask(db, data, day = paris(), defaults = {}) {
  const { avatar, title, minutes, priority } = manual.parse(data);
  check(db.prepare('SELECT 1 FROM avatars WHERE id=?').get(avatar), 'Avatar inconnu.');
  const task = id();
  const {
    reason = 'Ajout manuel',
    evidence = '',
    deliverable = title,
    action = 'studio',
    key = null,
  } = defaults;
  db.prepare(
    `INSERT INTO tasks(id,day,avatar,title,minutes,reason,evidence,deliverable,action,position,planKey,created)
    VALUES(?,?,?,?,?,?,?,?,?,(SELECT COALESCE(max(position),0)+1 FROM tasks WHERE day=?),?,?)`
  ).run(task, day, avatar, title, minutes, reason, evidence, deliverable, action, day, key, now());
  const level = priority ?? (key?.endsWith('/research') ? 8 : key?.endsWith('/write') ? 6 : 5);
  db.prepare('UPDATE tasks SET priority=?,run=? WHERE id=?').run(level,defaults.run || null,task);
  record(db, task, day, 'create');
  return task;
}

export function updateTask(db, task, body, day = paris()) {
  const { action, reason } = change.parse(body);
  const row = db.prepare('SELECT * FROM tasks WHERE id=?').get(task);
  check(row, 'Tâche introuvable.', 404);
  check(row.status !== 'reject' && row.day <= day, 'Tâche hors du plan actif.', 409);
  if (action === row.status) return;
  if (action === 'lock' || action === 'unlock') {
    db.prepare('UPDATE tasks SET locked=? WHERE id=?').run(Number(action === 'lock'), task);
  } else if (['open', 'done'].includes(action)) {
    db.prepare('UPDATE tasks SET status=?,day=?,progress=? WHERE id=?').run(action, day, action==='done'?100:0, task);
    db.prepare('UPDATE steps SET done=? WHERE task=?').run(Number(action==='done'),task);
  } else {
    check(!row.locked && row.status === 'open', 'Déverrouille ou rouvre cette tâche pour la modifier.', 409);
    if (action === 'reject') {
      check(reason, 'Indique une raison.');
      db.prepare("UPDATE tasks SET status='reject' WHERE id=?").run(task);
    } else if (action === 'defer') {
      const tomorrow = shift(day, 1);
      db.prepare(
        'UPDATE tasks SET day=?,position=(SELECT COALESCE(max(position),0)+1 FROM tasks WHERE day=?) WHERE id=?'
      ).run(tomorrow, tomorrow, task);
    } else {
      const rows = db
        .prepare("SELECT * FROM tasks WHERE day=? AND status!='reject' ORDER BY position,rowid")
        .all(row.day);
      const other = rows[rows.findIndex((t) => t.id === task) + (action === 'up' ? -1 : 1)];
      check(other && !other.locked, 'Déplacement impossible.', 409);
      const set = db.prepare('UPDATE tasks SET position=? WHERE id=?');
      set.run(other.position, task);
      set.run(row.position, other.id);
    }
  }
  record(db, task, day, action, reason);
}

// A plan refresh is additive. A dated key survives deferral, rejection and completion.
export function plan(db, day = paris(), minutes = 60) {
  z.number().int().min(15).max(480).parse(minutes);
  const existing = db
    .prepare("SELECT count(*) n,COALESCE(sum(minutes),0) used FROM tasks WHERE day=? AND status!='reject'")
    .get(day);
  let left = minutes - existing.used;
  let count = existing.n;
  const avatars = db.prepare('SELECT * FROM avatars ORDER BY rowid').all();
  function suggest(a, slot, title, duration, reason, deliverable, action, evidence = a.id) {
    const key = day + '/' + a.id + '/' + slot;
    const prior = db
      .prepare(
        `SELECT * FROM tasks WHERE avatar=? AND (planKey=? OR
      (substr(planKey,11)=? AND (status='open' OR day=? OR EXISTS (SELECT 1 FROM events WHERE task=tasks.id AND day=?)) )) ORDER BY day DESC LIMIT 1`
      )
      .get(a.id, key, key.slice(10), day, day);
    if (prior) {
      // Carry one unfinished suggestion forward instead of creating the same backlog every day.
      if (
        prior.day < day &&
        !prior.locked &&
        prior.status === 'open' &&
        prior.minutes <= left &&
        count < 10
      ) {
        db.prepare(
          'UPDATE tasks SET day=?,position=(SELECT COALESCE(max(position),0)+1 FROM tasks WHERE day=?) WHERE id=?'
        ).run(day, day, prior.id);
        record(db, prior.id, day, 'carry', prior.day);
        count++;
        left -= prior.minutes;
      }
      return;
    }
    if (count >= 10 || duration > left) return;
    addTask(db, { avatar: a.id, title, minutes: duration }, day, {
      key,
      reason,
      deliverable,
      action,
      evidence,
    });
    count++;
    left -= duration;
  }
  for (const a of avatars) {
    if (a.id === 'self') continue;
    const ref = db
      .prepare('SELECT id,title FROM sources WHERE avatar=? ORDER BY consentAt DESC LIMIT 1')
      .get(a.id);
    if (ref)
      suggest(
        a,
        'research',
        'Identifier le mécanisme de l’accroche',
        5,
        'Référence enregistrée · ' + ref.title,
        'Une hypothèse de format',
        'studio',
        ref.id
      );
    else
      suggest(
        a,
        'research',
        'Choisir une vidéo de référence',
        5,
        'Aucune vidéo enregistrée pour ' + a.name + '.',
        'Une référence autorisée',
        'references'
      );
  }
  for (const a of avatars) {
    if (a.id === 'self') continue;
    const note = db.prepare('SELECT id FROM memories WHERE avatar=? LIMIT 1').get(a.id);
    if (!note)
      suggest(
        a,
        'memory',
        'Préciser une objection du public',
        5,
        'La mémoire de ' + a.name + ' est vide.',
        'Une note sourcée ou une hypothèse',
        'avatars'
      );
    suggest(
      a,
      'write',
      'Préparer trois accroches originales',
      15,
      'Tester plusieurs angles pour ' + a.product + '.',
      'Un brouillon à relire',
      'studio'
    );
  }
  const latest = db
    .prepare('SELECT * FROM snapshots WHERE competitor IS NULL ORDER BY observed DESC LIMIT 1')
    .get();
  if (latest)
    suggest(
      avatars.find((a) => a.id === latest.avatar),
      'growth',
      'Examiner le dernier relevé',
      10,
      'Comparer les vues à âge égal.',
      'Une piste de variation',
      'growth',
      latest.id
    );
}
export function today(db, day = paris()) {
  const tasks = db
    .prepare("SELECT * FROM tasks WHERE day=? AND status!='reject' ORDER BY position,rowid")
    .all(day);
  return {
    day,
    tasks,
    schedule: db.prepare("SELECT * FROM tasks WHERE status!='reject' ORDER BY day,position,rowid").all(),
    steps: db.prepare("SELECT * FROM steps ORDER BY rowid").all(),
    attachments: db.prepare("SELECT id,task,name,length(bytes) size,created FROM attachments ORDER BY rowid").all(),
    done: tasks.filter((t) => t.status === 'done').length,
    backlog: db.prepare("SELECT * FROM tasks WHERE day<>? AND status='open' ORDER BY day,position").all(day),
    history: db
      .prepare("SELECT day,count(*) done FROM tasks WHERE status='done' AND day>=? GROUP BY day ORDER BY day")
      .all(shift(day, -97)),
    events: db
      .prepare('SELECT e.*,t.title FROM events e JOIN tasks t ON e.task=t.id ORDER BY e.id DESC LIMIT 50')
      .all(),
  };
}
