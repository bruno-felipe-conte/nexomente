/**
 * Merge não-destrutivo de bancos SQLite para restauração segura de backups (RF-E25-04 / RNF-E25-02).
 * - Tabelas auxiliares (pastas, materias, sessoes_estudo, transacoes_xp): INSERT OR IGNORE por id.
 * - Tabelas versionadas (notas por atualizado_em; flashcards/poemas por updated_at):
 *   insere ausentes e atualiza apenas quando o registro recebido for estritamente mais recente.
 * - Execução transacional (BEGIN / COMMIT / ROLLBACK).
 */

export const PRE_RESTORE_BAK_KEY = 'nexomente_pre_restore_bak_meta';

const AUX_TABLES = ['pastas', 'materias', 'sessoes_estudo', 'transacoes_xp'];
const TIMESTAMPED_TABLES = [
  { name: 'notas', tsColumn: 'atualizado_em' },
  { name: 'flashcards', tsColumn: 'updated_at' },
  { name: 'poemas', tsColumn: 'updated_at' },
];

function getExistingColumns(db, tableName) {
  try {
    const res = db.exec(`PRAGMA table_info(${tableName})`);
    if (!res || !res[0] || !Array.isArray(res[0].values)) return [];
    return res[0].values.map((row) => String(row[1]));
  } catch {
    return [];
  }
}

function tableExists(db, tableName) {
  try {
    const res = db.exec(
      `SELECT name FROM sqlite_master WHERE type='table' AND name='${tableName.replace(/'/g, "''")}'`
    );
    return Boolean(res?.[0]?.values?.length);
  } catch {
    return false;
  }
}

function readTableRows(db, tableName, columns) {
  const colList = columns.map((c) => `"${c.replace(/"/g, '""')}"`).join(', ');
  const res = db.exec(`SELECT ${colList} FROM "${tableName}"`);
  if (!res?.[0]?.values?.length) return [];
  return res[0].values.map((values) => {
    const obj = {};
    columns.forEach((col, i) => {
      obj[col] = values[i];
    });
    return obj;
  });
}

function parseTimestampMs(raw) {
  if (!raw) return 0;
  if (typeof raw === 'number' && Number.isFinite(raw)) return raw;
  const normalized = String(raw).trim().replace(' ', 'T');
  const parsed = Date.parse(normalized);
  if (Number.isFinite(parsed)) return parsed;
  const withZ = Date.parse(`${normalized}Z`);
  return Number.isFinite(withZ) ? withZ : 0;
}

export function mergeSqliteDatabases(targetDb, incomingDb) {
  if (!targetDb || !incomingDb) {
    throw new Error('Bancos SQLite de origem e destino são obrigatórios para merge.');
  }

  const summary = {
    inserted: 0,
    updated: 0,
    skipped: 0,
    tables: {},
  };

  targetDb.run('BEGIN TRANSACTION');
  try {
    for (const tableName of AUX_TABLES) {
      if (!tableExists(targetDb, tableName) || !tableExists(incomingDb, tableName)) continue;
      const targetCols = getExistingColumns(targetDb, tableName);
      const incomingCols = getExistingColumns(incomingDb, tableName);
      const commonCols = targetCols.filter((c) => incomingCols.includes(c));
      if (!commonCols.includes('id')) continue;

      const rows = readTableRows(incomingDb, tableName, commonCols);
      const existingRes = targetDb.exec(`SELECT id FROM "${tableName}"`);
      const existingIds = new Set((existingRes?.[0]?.values || []).map((r) => r[0]));

      const quotedCols = commonCols.map((c) => `"${c}"`).join(', ');
      const placeholders = commonCols.map(() => '?').join(', ');
      const insertSql = `INSERT OR IGNORE INTO "${tableName}" (${quotedCols}) VALUES (${placeholders})`;

      let ins = 0;
      let skip = 0;
      for (const row of rows) {
        if (existingIds.has(row.id)) {
          skip++;
          continue;
        }
        targetDb.run(insertSql, commonCols.map((c) => row[c] ?? null));
        existingIds.add(row.id);
        ins++;
      }

      summary.inserted += ins;
      summary.skipped += skip;
      summary.tables[tableName] = { inserted: ins, updated: 0, skipped: skip };
    }

    for (const { name: tableName, tsColumn } of TIMESTAMPED_TABLES) {
      if (!tableExists(targetDb, tableName) || !tableExists(incomingDb, tableName)) continue;
      const targetCols = getExistingColumns(targetDb, tableName);
      const incomingCols = getExistingColumns(incomingDb, tableName);
      const commonCols = targetCols.filter((c) => incomingCols.includes(c));
      if (!commonCols.includes('id')) continue;

      const hasTs = commonCols.includes(tsColumn);
      const incomingRows = readTableRows(incomingDb, tableName, commonCols);
      const existingRowsMap = new Map();
      const existingSql = hasTs
        ? `SELECT id, "${tsColumn}" FROM "${tableName}"`
        : `SELECT id FROM "${tableName}"`;
      const existingRes = targetDb.exec(existingSql);
      for (const r of existingRes?.[0]?.values || []) {
        existingRowsMap.set(r[0], hasTs ? r[1] : null);
      }

      const quotedCols = commonCols.map((c) => `"${c}"`).join(', ');
      const placeholders = commonCols.map(() => '?').join(', ');
      const insertSql = `INSERT INTO "${tableName}" (${quotedCols}) VALUES (${placeholders})`;
      const updateCols = commonCols.filter((c) => c !== 'id');
      const setClause = updateCols.map((c) => `"${c}" = ?`).join(', ');
      const updateSql = `UPDATE "${tableName}" SET ${setClause} WHERE id = ?`;

      let ins = 0;
      let upd = 0;
      let skip = 0;

      for (const row of incomingRows) {
        if (!existingRowsMap.has(row.id)) {
          targetDb.run(insertSql, commonCols.map((c) => row[c] ?? null));
          existingRowsMap.set(row.id, hasTs ? row[tsColumn] : null);
          ins++;
          continue;
        }

        if (!hasTs || updateCols.length === 0) {
          skip++;
          continue;
        }

        const localTs = parseTimestampMs(existingRowsMap.get(row.id));
        const incomingTs = parseTimestampMs(row[tsColumn]);
        if (incomingTs > localTs) {
          targetDb.run(
            updateSql,
            [...updateCols.map((c) => row[c] ?? null), row.id]
          );
          existingRowsMap.set(row.id, row[tsColumn]);
          upd++;
        } else {
          skip++;
        }
      }

      summary.inserted += ins;
      summary.updated += upd;
      summary.skipped += skip;
      summary.tables[tableName] = { inserted: ins, updated: upd, skipped: skip };
    }

    targetDb.run('COMMIT');
    return summary;
  } catch (err) {
    try {
      targetDb.run('ROLLBACK');
    } catch {
      // ignora erro secundário de rollback
    }
    throw err;
  }
}

export async function createPreRestoreSafetySnapshot(bytes, { saveIndexedDB, saveVault, storage = typeof localStorage !== 'undefined' ? localStorage : null } = {}) {
  const createdAt = new Date().toISOString();
  const sizeBytes = bytes?.byteLength || 0;
  const meta = { createdAt, sizeBytes };

  if (bytes && sizeBytes > 0) {
    try {
      if (typeof saveVault === 'function') {
        await saveVault(bytes);
      }
    } catch {
      // fallback best-effort
    }
    try {
      if (typeof saveIndexedDB === 'function') {
        await saveIndexedDB(bytes, { updatedAt: Date.now(), safetyBackup: true });
      }
    } catch {
      // fallback best-effort
    }
  }

  if (storage) {
    try {
      storage.setItem(PRE_RESTORE_BAK_KEY, JSON.stringify(meta));
    } catch {
      // ignora cota
    }
  }
  return meta;
}
