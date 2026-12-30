import electronPkg from 'electron';
const { ipcMain, app } = electronPkg;
import fs from 'fs';
import path from 'path';
import { createErrorResponse, createSuccessResponse } from './utils/errorResponse.js';
import { assertTrustedIpcSender } from './utils/ipcSecurity.js';

export const ALLOWED_SYNC_FILENAME = 'nexomente-sync.json';
export const MAX_SYNC_BYTES = 512 * 1024 * 1024; // 512 MB

function readConfiguredSyncFolder(userDataDir) {
  const configPath = path.join(userDataDir, 'config.json');
  if (!fs.existsSync(configPath)) return '';
  try {
    const config = JSON.parse(fs.readFileSync(configPath, 'utf-8'));
    return typeof config?.syncFolder === 'string' ? config.syncFolder.trim() : '';
  } catch {
    return '';
  }
}

/**
 * Resolve e garante confinamento estrito do arquivo de sync dentro de syncFolder configurado.
 */
export function resolveAllowedSyncFilePath(syncFolder, filename = ALLOWED_SYNC_FILENAME) {
  if (!syncFolder || typeof syncFolder !== 'string') {
    throw new Error('Pasta de sincronização não configurada.');
  }
  if (filename !== ALLOWED_SYNC_FILENAME) {
    throw new Error('Nome de arquivo de sincronização não permitido.');
  }
  const realDir = fs.realpathSync(path.resolve(syncFolder));
  const stat = fs.statSync(realDir);
  if (!stat.isDirectory()) {
    throw new Error('O caminho configurado para sincronização não é uma pasta.');
  }
  const targetPath = path.resolve(realDir, filename);
  const rel = path.relative(realDir, targetPath);
  if (rel.startsWith('..') || path.isAbsolute(rel) || rel !== ALLOWED_SYNC_FILENAME) {
    throw new Error('Violação de confinamento de pasta de sincronização.');
  }
  if (fs.existsSync(targetPath)) {
    const realTarget = fs.realpathSync(targetPath);
    const realRel = path.relative(realDir, realTarget);
    if (realRel.startsWith('..') || path.isAbsolute(realRel)) {
      throw new Error('Arquivo de sincronização aponta para fora da pasta permitida.');
    }
  }
  return targetPath;
}

export function readSyncFile(syncFolder) {
  const targetPath = resolveAllowedSyncFilePath(syncFolder);
  if (!fs.existsSync(targetPath)) {
    return null;
  }
  const stat = fs.statSync(targetPath);
  if (stat.size > MAX_SYNC_BYTES) {
    throw new Error('Arquivo de sincronização excede o limite máximo permitido (512 MB).');
  }
  return fs.readFileSync(targetPath, 'utf-8');
}

export function writeSyncFile(syncFolder, content) {
  if (typeof content !== 'string' || !content.trim()) {
    throw new Error('Conteúdo de sincronização inválido.');
  }
  if (Buffer.byteLength(content, 'utf-8') > MAX_SYNC_BYTES) {
    throw new Error('Conteúdo de sincronização excede o limite máximo permitido (512 MB).');
  }
  const targetPath = resolveAllowedSyncFilePath(syncFolder);
  const tmpPath = `${targetPath}.tmp`;
  fs.writeFileSync(tmpPath, content, { encoding: 'utf-8', mode: 0o600 });
  fs.renameSync(tmpPath, targetPath);
  return { path: targetPath, sizeBytes: Buffer.byteLength(content, 'utf-8') };
}

export function registerSyncHandlers() {
  ipcMain.handle('sync:readFile', async (event) => {
    assertTrustedIpcSender(event);
    try {
      const folder = readConfiguredSyncFolder(app.getPath('userData'));
      const content = readSyncFile(folder);
      return createSuccessResponse({ content, found: content !== null });
    } catch (err) {
      return createErrorResponse(err, 'ERR-SYNC-READ');
    }
  });

  ipcMain.handle('sync:writeFile', async (event, content) => {
    assertTrustedIpcSender(event);
    try {
      const folder = readConfiguredSyncFolder(app.getPath('userData'));
      const meta = writeSyncFile(folder, content);
      return createSuccessResponse(meta);
    } catch (err) {
      return createErrorResponse(err, 'ERR-SYNC-WRITE');
    }
  });
}
