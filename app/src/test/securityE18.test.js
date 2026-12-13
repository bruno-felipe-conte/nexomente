// @vitest-environment node
import fs from 'fs';
import path from 'path';
import { describe, it, expect } from 'vitest';
import { FuseVersion, FuseV1Options } from '@electron/fuses';
import { buildFuseConfig } from '../../../scripts/afterPack-fuses.js';
import {
  BACKUP_CRYPTO_FORMAT,
  PBKDF2_ITERATIONS,
  encryptBackupPayload,
  decryptBackupPayload,
  isEncryptedBackup,
} from '../lib/storage/backupCrypto.js';

const ROOT = process.cwd();

describe('Hardening E18 — Runtime Electron/Vite, Electron Fuses, Backup Cifrado & execFileSync', () => {
  it('RF-E18-01 & RF-E18-02: package.json atualiza Electron/Vite/Builder e CI possui gate Electron & Vite', () => {
    const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
    expect(pkg.devDependencies.electron).toMatch(/^\^45\./);
    expect(pkg.devDependencies.vite).toMatch(/^\^8\.[4-9]/);
    expect(pkg.devDependencies['@electron/fuses']).toBeTruthy();
    expect(pkg.build.afterPack).toBe('scripts/afterPack-fuses.js');

    const ciYml = fs.readFileSync(path.join(ROOT, '.github', 'workflows', 'ci.yml'), 'utf8');
    expect(ciYml).toContain('SCA Audit (Electron & Vite High/Critical)');
  });

  it('RF-E18-03: afterPack-fuses.js configura os 4 fuses obrigatórios de segurança', () => {
    const cfg = buildFuseConfig();
    expect(cfg.version).toBe(FuseVersion.V1);
    expect(cfg[FuseV1Options.RunAsNode]).toBe(false);
    expect(cfg[FuseV1Options.EnableNodeCliInspectArguments]).toBe(false);
    expect(cfg[FuseV1Options.OnlyLoadAppFromAsar]).toBe(true);
    expect(cfg[FuseV1Options.EnableCookieEncryption]).toBe(true);
  });

  it('RF-E18-04: backupCrypto cifra com AES-256-GCM + PBKDF2 250k, rejeita senha errada e preserva dados', async () => {
    const payload = {
      app: 'NexoMente',
      version: '1.0.0',
      notas: [{ id: 'n1', titulo: 'Sócrates', conteudo: 'Conhece-te a ti mesmo' }],
      flashcards: [{ id: 'f1', frente: 'Maiêutica', verso: 'Parto das ideias' }],
    };

    const envelope = await encryptBackupPayload(payload, 'senha-super-segura-123');
    expect(isEncryptedBackup(envelope)).toBe(true);
    expect(envelope.format).toBe(BACKUP_CRYPTO_FORMAT);
    expect(envelope.iterations).toBe(PBKDF2_ITERATIONS);
    expect(JSON.stringify(envelope)).not.toContain('Sócrates');
    expect(JSON.stringify(envelope)).not.toContain('Maiêutica');

    const decrypted = await decryptBackupPayload(envelope, 'senha-super-segura-123');
    expect(decrypted).toEqual(payload);

    await expect(decryptBackupPayload(envelope, 'senha-errada')).rejects.toThrow(/incorreta|corrompido/i);
    await expect(encryptBackupPayload(payload, '123')).rejects.toThrow(/6 caracteres/i);
    expect(isEncryptedBackup(payload)).toBe(false);
  });

  it('RF-E18-05: hardwareDetector.js usa execFileSync (sem execSync) e corrige flag nvidia-smi', () => {
    const hwSrc = fs.readFileSync(path.join(ROOT, 'electron', 'ai', 'hardwareDetector.js'), 'utf8');
    expect(hwSrc).not.toContain('execSync');
    expect(hwSrc).toContain('execFileSync');
    expect(hwSrc).toContain('shell: false');
    expect(hwSrc).toContain('--format=csv,noheader');
    expect(hwSrc).not.toContain('--format:csv,noheader');
  });
});
