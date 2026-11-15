import { describe, it, expect } from 'vitest';
import fs from 'fs';
import path from 'path';

describe('Local Typography & font-display: swap (Ciclo 6)', () => {
  const rootDir = path.resolve(__dirname, '../../..');
  const indexHtmlPath = path.join(rootDir, 'index.html');
  const indexCssPath = path.join(rootDir, 'app/src/index.css');
  const fontsCssPath = path.join(rootDir, 'app/src/styles/fonts.css');
  const publicFontsDir = path.join(rootDir, 'public/fonts');

  it('index.html não possui dependências externas para Google Fonts', () => {
    const html = fs.readFileSync(indexHtmlPath, 'utf-8');
    expect(html).not.toContain('fonts.googleapis.com');
    expect(html).not.toContain('fonts.gstatic.com');
  });

  it('index.css importa fonts.css localmente e não faz @import externo', () => {
    const css = fs.readFileSync(indexCssPath, 'utf-8');
    expect(css).toContain("./styles/fonts.css");
    expect(css).not.toContain('fonts.googleapis.com');
  });

  it('todas as regras de fonte possuem font-display: swap;', () => {
    const fontsCss = fs.readFileSync(fontsCssPath, 'utf-8');
    const fontFaceCount = (fontsCss.match(/@font-face\s*\{/g) || []).length;
    const fontDisplaySwapCount = (fontsCss.match(/font-display:\s*swap;/g) || []).length;

    expect(fontFaceCount).toBeGreaterThan(0);
    expect(fontDisplaySwapCount).toBe(fontFaceCount);
  });

  it('todos os arquivos WOFF2 referenciados em fonts.css existem localmente', () => {
    const fontsCss = fs.readFileSync(fontsCssPath, 'utf-8');
    const urlMatches = [...fontsCss.matchAll(/url\(['"]?\/fonts\/([^'"]+\.woff2)['"]?\)/g)];

    expect(urlMatches.length).toBeGreaterThan(0);

    for (const match of urlMatches) {
      const fileName = match[1];
      const filePath = path.join(publicFontsDir, fileName);
      const exists = fs.existsSync(filePath);
      expect(exists).toBe(true);

      const stats = fs.statSync(filePath);
      expect(stats.size).toBeGreaterThan(1000); // Garante que o binário não está corrompido ou vazio
    }
  });
});
