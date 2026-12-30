'use strict';

require('dotenv').config();
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const { Pool } = require('pg');
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');

const app = express();
const PORT = Number(process.env.PORT || 3000);
const SESSION_DAYS = Math.max(1, Number(process.env.SESSION_DAYS || 30));
const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: process.env.DATABASE_SSL === 'true' ? { rejectUnauthorized: true } : false,
  max: 10,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 5000
});

app.disable('x-powered-by');
app.use(helmet());
app.use(cors({
  origin(origin, callback) {
    // Permite chamadas sem Origin para health checks locais; navegador usa APP_ORIGIN.
    if (!origin || origin === process.env.APP_ORIGIN) return callback(null, true);
    return callback(new Error('Origem não autorizada.'));
  },
  methods: ['GET', 'POST', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization']
}));
app.use(express.json({ limit: '2mb' }));

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { error: 'Muitas tentativas. Aguarde alguns minutos e tente novamente.' }
});

function passwordHash(password, salt = crypto.randomBytes(16).toString('hex')) {
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}
function verifyPassword(password, stored) {
  const [salt, expectedHex] = String(stored || '').split(':');
  if (!salt || !expectedHex) return false;
  const actual = crypto.scryptSync(password, salt, 64);
  const expected = Buffer.from(expectedHex, 'hex');
  return expected.length === actual.length && crypto.timingSafeEqual(actual, expected);
}
function tokenDigest(token) {
  return crypto.createHash('sha256').update(token).digest('hex');
}
function safeText(value, max = 120) {
  return typeof value === 'string' && value.trim().length > 0 && value.length <= max;
}
function asyncRoute(fn) {
  return (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
}

async function initialize() {
  const schema = fs.readFileSync(path.join(__dirname, '..', 'db', 'schema.sql'), 'utf8');
  await pool.query(schema);

  const username = process.env.BOOTSTRAP_USERNAME;
  const password = process.env.BOOTSTRAP_PASSWORD;
  if (username && password && password !== 'DEFINA_UMA_SENHA_FORTE_AQUI') {
    const existing = await pool.query('SELECT id FROM accounts WHERE username = $1', [username]);
    if (!existing.rowCount) {
      await pool.query(
        'INSERT INTO accounts(username, password_hash) VALUES($1, $2)',
        [username, passwordHash(password)]
      );
      console.log(`Conta inicial "${username}" criada.`);
    }
  }
}

async function authenticate(req, res, next) {
  try {
    const match = /^Bearer\s+(.+)$/i.exec(req.headers.authorization || '');
    if (!match) return res.status(401).json({ error: 'Autenticação necessária.' });
    const digest = tokenDigest(match[1]);
    const result = await pool.query(
      `SELECT a.id, a.username, s.id AS session_id
         FROM sessions s JOIN accounts a ON a.id = s.account_id
        WHERE s.token_hash = $1 AND s.expires_at > NOW() AND a.disabled = FALSE`,
      [digest]
    );
    if (!result.rowCount) return res.status(401).json({ error: 'Sessão inválida ou expirada.' });
    req.account = result.rows[0];
    next();
  } catch (error) {
    next(error);
  }
}

app.get('/api/health', asyncRoute(async (_req, res) => {
  await pool.query('SELECT 1');
  res.json({ ok: true, service: 'meus-treinos-sync', time: new Date().toISOString() });
}));

app.post('/api/auth/login', loginLimiter, asyncRoute(async (req, res) => {
  const { username, password } = req.body || {};
  if (!safeText(username, 80) || typeof password !== 'string' || password.length < 1 || password.length > 200) {
    return res.status(400).json({ error: 'Informe usuário e senha válidos.' });
  }
  const result = await pool.query(
    'SELECT id, username, password_hash FROM accounts WHERE username = $1 AND disabled = FALSE',
    [username.trim()]
  );
  if (!result.rowCount || !verifyPassword(password, result.rows[0].password_hash)) {
    return res.status(401).json({ error: 'Usuário ou senha incorretos.' });
  }
  const token = crypto.randomBytes(32).toString('base64url');
  const expiresAt = new Date(Date.now() + SESSION_DAYS * 86400000);
  await pool.query(
    'INSERT INTO sessions(account_id, token_hash, expires_at) VALUES($1, $2, $3)',
    [result.rows[0].id, tokenDigest(token), expiresAt]
  );
  res.json({
    token,
    expiresAt: expiresAt.toISOString(),
    account: { id: String(result.rows[0].id), username: result.rows[0].username }
  });
}));

app.post('/api/auth/logout', authenticate, asyncRoute(async (req, res) => {
  await pool.query('DELETE FROM sessions WHERE id = $1', [req.account.session_id]);
  res.json({ ok: true });
}));

app.get('/api/auth/me', authenticate, (req, res) => {
  res.json({ account: { id: String(req.account.id), username: req.account.username } });
});

const ALLOWED_ENTITIES = new Set([
  'workout', 'exercise', 'session', 'history', 'settings', 'goal', 'measurement', 'library'
]);

app.post('/api/sync/push', authenticate, asyncRoute(async (req, res) => {
  const operations = req.body && req.body.operations;
  if (!Array.isArray(operations) || operations.length > 100) {
    return res.status(400).json({ error: 'Envie uma lista de até 100 operações por lote.' });
  }

  const results = [];
  for (const op of operations) {
    if (!op || !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(op.operationId || '') ||
        !ALLOWED_ENTITIES.has(op.entityType) || !safeText(op.entityId, 160) ||
        !['upsert', 'delete'].includes(op.action) ||
        !Number.isInteger(op.baseVersion) || op.baseVersion < 0 ||
        (op.action === 'upsert' && (!op.payload || typeof op.payload !== 'object' || Array.isArray(op.payload)))) {
      results.push({ operationId: op && op.operationId || null, status: 'invalid', error: 'Operação com formato inválido.' });
      continue;
    }

    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      await client.query(
        'SELECT pg_advisory_xact_lock(hashtext($1), hashtext($2))',
        [String(req.account.id), `operation:${op.operationId}`]
      );
      await client.query(
        'SELECT pg_advisory_xact_lock(hashtext($1), hashtext($2))',
        [String(req.account.id), `${op.entityType}:${op.entityId}`]
      );

      const previous = await client.query(
        'SELECT result FROM sync_operations WHERE account_id = $1 AND operation_id = $2',
        [req.account.id, op.operationId]
      );
      if (previous.rowCount) {
        results.push(previous.rows[0].result);
        await client.query('COMMIT');
        continue;
      }

      const current = await client.query(
        `SELECT version FROM sync_records
          WHERE account_id = $1 AND entity_type = $2 AND entity_id = $3 FOR UPDATE`,
        [req.account.id, op.entityType, op.entityId]
      );
      const currentVersion = current.rowCount ? Number(current.rows[0].version) : 0;
      let result;

      if (currentVersion !== op.baseVersion) {
        result = {
          operationId: op.operationId,
          status: 'conflict',
          currentVersion
        };
      } else {
        const nextVersion = currentVersion + 1;
        const deleted = op.action === 'delete';
        const payload = deleted ? null : op.payload;
        await client.query(
          `INSERT INTO sync_records(account_id, entity_type, entity_id, version, payload, deleted, updated_at)
           VALUES($1, $2, $3, $4, $5::jsonb, $6, NOW())
           ON CONFLICT(account_id, entity_type, entity_id) DO UPDATE
             SET version = EXCLUDED.version, payload = EXCLUDED.payload,
                 deleted = EXCLUDED.deleted, updated_at = NOW()`,
          [req.account.id, op.entityType, op.entityId, nextVersion, payload ? JSON.stringify(payload) : null, deleted]
        );
        const change = await client.query(
          `INSERT INTO sync_changes(account_id, entity_type, entity_id, version, payload, deleted)
           VALUES($1, $2, $3, $4, $5::jsonb, $6) RETURNING cursor`,
          [req.account.id, op.entityType, op.entityId, nextVersion, payload ? JSON.stringify(payload) : null, deleted]
        );
        result = {
          operationId: op.operationId,
          status: 'applied',
          version: nextVersion,
          cursor: Number(change.rows[0].cursor)
        };
      }

      await client.query(
        'INSERT INTO sync_operations(account_id, operation_id, result) VALUES($1, $2, $3::jsonb)',
        [req.account.id, op.operationId, JSON.stringify(result)]
      );
      await client.query('COMMIT');
      results.push(result);
    } catch (error) {
      await client.query('ROLLBACK').catch(() => {});
      throw error;
    } finally {
      client.release();
    }
  }
  res.json({ results });
}));

app.get('/api/sync/pull', authenticate, asyncRoute(async (req, res) => {
  const cursor = Number(req.query.cursor || 0);
  const limit = Math.min(500, Math.max(1, Number(req.query.limit || 200)));
  if (!Number.isSafeInteger(cursor) || cursor < 0 || !Number.isInteger(limit)) {
    return res.status(400).json({ error: 'Cursor ou limite inválidos.' });
  }
  const result = await pool.query(
    `SELECT cursor, entity_type AS "entityType", entity_id AS "entityId",
            version, payload, deleted, created_at AS "createdAt"
       FROM sync_changes
      WHERE account_id = $1 AND cursor > $2
      ORDER BY cursor ASC LIMIT $3`,
    [req.account.id, cursor, limit]
  );
  const changes = result.rows.map(row => ({ ...row, cursor: Number(row.cursor), version: Number(row.version) }));
  const nextCursor = changes.length ? changes[changes.length - 1].cursor : cursor;
  res.json({ changes, nextCursor, hasMore: changes.length === limit });
}));

app.use((error, _req, res, _next) => {
  console.error(error);
  if (res.headersSent) return;
  const status = error.message === 'Origem não autorizada.' ? 403 : 500;
  res.status(status).json({
    error: status === 403 ? 'Origem não autorizada.' : 'Erro interno do servidor.'
  });
});

initialize().then(() => {
  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Meus Treinos Sync API disponível na porta ${PORT}.`);
  });
}).catch(error => {
  console.error('Falha ao inicializar a API:', error);
  process.exit(1);
});

process.on('SIGTERM', async () => {
  await pool.end();
  process.exit(0);
});
