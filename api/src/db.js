const fs = require('fs');
const path = require('path');

// Deux modes :
//  - Docker   : DATABASE_URL est défini → vraie base PostgreSQL (conteneur "db")
//  - Local    : pas de DATABASE_URL → PGlite, un PostgreSQL embarqué (aucune installation)
const USE_PG = Boolean(process.env.DATABASE_URL);
let pool;

if (USE_PG) {
  const { Pool } = require('pg');
  pool = new Pool({ connectionString: process.env.DATABASE_URL });
} else {
  let db; // instance PGlite créée au démarrage
  pool = {
    query: (sql, params) => db.query(sql, params),
    _exec: (sql) => db.exec(sql),
    _init: async () => {
      const { PGlite } = await import('@electric-sql/pglite');
      const dir = path.join(__dirname, '..', 'local-data');
      db = new PGlite(dir);
      await db.waitReady;
      const { rows } = await db.query("SELECT to_regclass('public.agents') AS t");
      if (!rows[0].t) {
        const sql = fs.readFileSync(path.join(__dirname, '..', '..', 'db', 'init.sql'), 'utf8');
        await db.exec(sql);
        console.log('🗄️  Base locale créée (api/local-data) avec les agents de démonstration');
      }
    },
  };
}

// Tables ajoutées après la version 1 : créées au démarrage si elles manquent (idempotent)
const MIGRATIONS = `
CREATE TABLE IF NOT EXISTS conversations (
  id          VARCHAR(40) PRIMARY KEY,
  visitor     VARCHAR(160) DEFAULT '',
  email       VARCHAR(160) DEFAULT '',
  messages    JSONB        NOT NULL DEFAULT '[]'::jsonb,
  request_id  INTEGER,
  seen        BOOLEAN      DEFAULT FALSE,
  created_at  TIMESTAMPTZ  DEFAULT NOW(),
  updated_at  TIMESTAMPTZ  DEFAULT NOW()
);
CREATE TABLE IF NOT EXISTS assistant_brief (
  id          INTEGER PRIMARY KEY DEFAULT 1,
  data        JSONB       NOT NULL,
  updated_at  TIMESTAMPTZ DEFAULT NOW()
);
ALTER TABLE requests ADD COLUMN IF NOT EXISTS conversation_id VARCHAR(40);
ALTER TABLE requests ADD COLUMN IF NOT EXISTS sector VARCHAR(80) DEFAULT '';
`;

async function migrate() {
  if (USE_PG) await pool.query(MIGRATIONS);
  else await pool._exec(MIGRATIONS);
}

// Attendre que la base soit prête
async function waitForDb(retries = 20) {
  if (!USE_PG) {
    await pool._init();
    await migrate();
    console.log('✅ Base PostgreSQL embarquée (mode local, sans Docker)');
    return;
  }
  for (let i = 1; i <= retries; i++) {
    try {
      await pool.query('SELECT 1');
      await migrate();
      console.log('✅ Connecté à PostgreSQL');
      return;
    } catch (err) {
      console.log(`⏳ BD indisponible (tentative ${i}/${retries}) : ${err.message}`);
      await new Promise((r) => setTimeout(r, 2000));
    }
  }
  throw new Error('Impossible de se connecter à PostgreSQL');
}

module.exports = { pool, waitForDb, LOCAL_MODE: !USE_PG };
