import { DatabaseSync } from 'node:sqlite';
import { readFileSync } from 'node:fs';
import { randomUUID, createHash } from 'node:crypto';

export const id = randomUUID;
export const now = () => new Date().toISOString();
export const hash = (data) => createHash('sha256').update(data).digest('hex');
export const paris = (date = new Date()) =>
  new Intl.DateTimeFormat('sv-SE', {
    timeZone: 'Europe/Paris',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date);
export const shift = (day, offset) =>
  new Date(Date.parse(day) + offset * 86400000).toISOString().slice(0, 10);

export class Problem extends Error {
  constructor(status, message, code = 'INVALID') {
    super(message);
    this.status = status;
    this.code = code;
  }
}
export function check(condition, message, status = 422, code) {
  if (!condition) throw new Problem(status, message, code);
}
export function atomic(db, fn) {
  db.exec('BEGIN IMMEDIATE');
  try {
    const value = fn();
    db.exec('COMMIT');
    return value;
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }
}

export function openDB(path) {
  const db = new DatabaseSync(path);
  db.exec('PRAGMA foreign_keys=ON; PRAGMA busy_timeout=5000; PRAGMA journal_mode=WAL;');
  atomic(db, () => {
    const version = db.prepare('PRAGMA user_version').get().user_version;
    if (version > 8) throw new Error('Version de la base Creator incompatible');
    for (let next = version + 1; next <= 8; next++) {
      const file = String(next).padStart(3, '0') + '.up.sql';
      db.exec(readFileSync(new URL('./migrations/' + file, import.meta.url), 'utf8'));
    }
    if (version) return;
    const insert = db.prepare('INSERT INTO avatars VALUES (?,?,?,?,?,?,?,?)');
    for(const key of ['lio','chanel']) insert.run(key,key,'-','-','-','-','-',now());
  });
  return db;
}
