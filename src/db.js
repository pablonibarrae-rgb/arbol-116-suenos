// Capa de datos: SQLite (por defecto) o PostgreSQL (si existe DATABASE_URL).
// Ambas comparten el mismo SQL; los "?" se traducen a $1, $2... en Postgres.
'use strict';
const path = require('path');
const fs = require('fs');

const SCHEMA = [
  `CREATE TABLE IF NOT EXISTS ninos (
     numero INTEGER PRIMARY KEY,
     nombre TEXT NOT NULL DEFAULT '',
     edad TEXT NOT NULL DEFAULT '',
     regalo TEXT NOT NULL DEFAULT '',
     gustos TEXT NOT NULL DEFAULT '',
     talla TEXT NOT NULL DEFAULT '',
     info TEXT NOT NULL DEFAULT '',
     estado TEXT NOT NULL DEFAULT 'disponible',
     actualizado TEXT
   )`,
  `CREATE TABLE IF NOT EXISTS inscripciones (
     id TEXT PRIMARY KEY,
     codigo TEXT NOT NULL UNIQUE,
     nino INTEGER NOT NULL,
     nombre TEXT NOT NULL,
     telefono TEXT NOT NULL,
     email TEXT NOT NULL,
     regalo TEXT NOT NULL,
     observaciones TEXT NOT NULL DEFAULT '',
     estado TEXT NOT NULL DEFAULT 'pendiente',
     creado TEXT NOT NULL,
     actualizado TEXT,
     confirmado TEXT,
     recibido TEXT,
     cancelado TEXT,
     nota_admin TEXT NOT NULL DEFAULT ''
   )`,
  // Garantía en la base de datos: solo una inscripción activa por niño.
  `CREATE UNIQUE INDEX IF NOT EXISTS uq_inscripcion_activa ON inscripciones (nino) WHERE estado <> 'cancelada'`,
  `CREATE TABLE IF NOT EXISTS ajustes (clave TEXT PRIMARY KEY, valor TEXT NOT NULL DEFAULT '')`,
  `CREATE TABLE IF NOT EXISTS admins (usuario TEXT PRIMARY KEY, hash TEXT NOT NULL, creado TEXT NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS sesiones (token_hash TEXT PRIMARY KEY, usuario TEXT NOT NULL, expira BIGINT NOT NULL)`
];

function crearSqlite(dir) {
  const Database = require('better-sqlite3');
  fs.mkdirSync(dir, { recursive: true });
  const raw = new Database(path.join(dir, 'arbol116.db'));
  raw.pragma('journal_mode = WAL');
  raw.pragma('busy_timeout = 5000');
  let cola = Promise.resolve(); // serializa transacciones en la conexión única
  const api = {
    tipo: 'sqlite',
    async all(sql, p = []) { return raw.prepare(sql).all(...p); },
    async get(sql, p = []) { return raw.prepare(sql).get(...p); },
    async run(sql, p = []) { const r = raw.prepare(sql).run(...p); return { changes: r.changes }; },
    async exec(sql) { raw.exec(sql); },
    tx(fn) {
      const job = cola.then(async () => {
        raw.exec('BEGIN IMMEDIATE');
        try { const out = await fn(api); raw.exec('COMMIT'); return out; }
        catch (e) { try { raw.exec('ROLLBACK'); } catch (_) {} throw e; }
      });
      cola = job.catch(() => {});
      return job;
    }
  };
  return api;
}

function crearPostgres(url) {
  const { Pool } = require('pg');
  const ssl = /sslmode=disable/.test(url) || /localhost|127\.0\.0\.1/.test(url) ? false : { rejectUnauthorized: false };
  const pool = new Pool({ connectionString: url, ssl, max: 5 });
  const conv = (sql) => { let i = 0; return sql.replace(/\?/g, () => '$' + (++i)); };
  const wrap = (q) => ({
    async all(sql, p = []) { return (await q.query(conv(sql), p)).rows; },
    async get(sql, p = []) { return (await q.query(conv(sql), p)).rows[0]; },
    async run(sql, p = []) { const r = await q.query(conv(sql), p); return { changes: r.rowCount }; },
    async exec(sql) { await q.query(sql); }
  });
  const api = {
    tipo: 'postgres',
    ...wrap(pool),
    async tx(fn) {
      const client = await pool.connect();
      try {
        await client.query('BEGIN');
        const out = await fn(wrap(client));
        await client.query('COMMIT');
        return out;
      } catch (e) { await client.query('ROLLBACK').catch(() => {}); throw e; }
      finally { client.release(); }
    }
  };
  return api;
}

async function abrir() {
  const db = process.env.DATABASE_URL
    ? crearPostgres(process.env.DATABASE_URL)
    : crearSqlite(process.env.DATA_DIR || path.join(__dirname, '..', 'data'));
  for (const s of SCHEMA) await db.exec(s);
  // Crea los 116 registros numerados (sin datos inventados).
  const ahora = new Date().toISOString();
  await db.tx(async (t) => {
    for (let n = 1; n <= 116; n++) {
      await t.run('INSERT INTO ninos (numero, actualizado) VALUES (?, ?) ON CONFLICT (numero) DO NOTHING', [n, ahora]);
    }
  });
  return db;
}

module.exports = { abrir };
