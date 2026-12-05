// @vitest-environment node
import fs from 'fs';
import os from 'os';
import path from 'path';
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { createDiagnosticsStorage } from '../../../electron/ipc/diagnosticsStorage.js';

describe('E14 — Electron DiagnosticsStorage (JSONL, Retenção, Rotação & Redação)', () => {
  let tempDir;

  beforeEach(() => {
    tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'nexomente-diag-'));
  });

  afterEach(() => {
    fs.rmSync(tempDir, { recursive: true, force: true });
  });

  it('RF-E14-02 & RNF-E14-01: persiste entradas sanitizadas em JSONL e lista em ordem mais recente', () => {
    const storage = createDiagnosticsStorage({ userDataDir: tempDir });

    storage.append({
      id: 'e1',
      severity: 'error',
      module: 'ipc',
      title: 'Falha IPC',
      message: 'Erro com chave sk-or-v1-abc123456789 em /home/bruno/vault.sqlite',
      cause: 'Bearer superSecretToken999',
      consequence: 'Dados não salvos em disco.',
      timestamp: '2026-12-05T10:00:00.000Z',
    });

    storage.append({
      id: 'e2',
      severity: 'critical',
      module: 'electron-main',
      title: 'Exceção Crítica',
      message: 'Erro no processo principal',
      timestamp: '2026-12-05T12:00:00.000Z',
    });

    const list = storage.list();
    expect(list).toHaveLength(2);
    expect(list[0].id).toBe('e2');
    expect(list[1].id).toBe('e1');
    expect(list[1].message).not.toContain('sk-or-v1-abc123456789');
    expect(list[1].message).not.toContain('bruno');
    expect(list[1].cause).not.toContain('superSecretToken999');
  });

  it('RF-E14-04: aplica retenção de 30 dias, teto de registros, rotação de arquivo e clear', () => {
    const storage = createDiagnosticsStorage({
      userDataDir: tempDir,
      maxEntries: 5,
      retentionDays: 30,
      maxFileBytes: 600,
    });

    const expiredIso = new Date(Date.now() - 40 * 24 * 60 * 60 * 1000).toISOString();
    storage.append({
      id: 'expired',
      severity: 'warn',
      message: 'Registro antigo',
      timestamp: expiredIso,
      lastSeenAt: expiredIso,
    });

    for (let i = 0; i < 8; i++) {
      storage.append({
        id: `rec_${i}`,
        severity: 'error',
        message: `Erro número ${i} para testar rotação e limite`,
        timestamp: new Date(Date.now() + i * 1000).toISOString(),
      });
    }

    const list = storage.list();
    expect(list.some((item) => item.id === 'expired')).toBe(false);
    expect(list.length).toBeLessThanOrEqual(5);
    expect(fs.existsSync(storage.backupPath)).toBe(true);

    storage.clear();
    expect(storage.list()).toHaveLength(0);
    expect(fs.existsSync(storage.backupPath)).toBe(false);
  });
});
