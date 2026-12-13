// @vitest-environment node
import fs from 'fs';
import path from 'path';
import { describe, it, expect } from 'vitest';

const ROOT = process.cwd();
const PKG_PATH = path.join(ROOT, 'package.json');
const WIN_BUILD_SCRIPT_PATH = path.join(ROOT, 'scripts', 'build-release-win.ps1');

describe('Contrato de Empacotamento Desktop Windows (E20 — NSIS < 2 GB)', () => {
  const pkg = JSON.parse(fs.readFileSync(PKG_PATH, 'utf8'));
  const scriptContent = fs.readFileSync(WIN_BUILD_SCRIPT_PATH, 'utf8');

  it('package.json não embute modelos .gguf nem gemma-4-E2B-it-GGUF em build.extraResources', () => {
    const extraResources = Array.isArray(pkg.build?.extraResources)
      ? pkg.build.extraResources
      : [];

    const serialized = JSON.stringify(extraResources).toLowerCase();
    expect(serialized).not.toContain('.gguf');
    expect(serialized).not.toContain('gemma-4-e2b-it-gguf');
  });

  it('package.json mantém exclusão explícita de electron/models/**/* em build.files', () => {
    const files = Array.isArray(pkg.build?.files) ? pkg.build.files : [];
    expect(files).toContain('!electron/models/**/*');
  });

  it('scripts/build-release-win.ps1 não exige GGUF no build e valida teto 2GB e filtro por $PkgVersion', () => {
    expect(scriptContent).not.toContain('gemma-4-E2B-it-Q4_K_M.gguf');
    expect(scriptContent).toContain('2GB');
    expect(scriptContent).toContain('10MB');
    expect(scriptContent).toContain('$PkgVersion');
  });
});
