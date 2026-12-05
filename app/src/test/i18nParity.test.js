import { describe, it, expect } from 'vitest';
import { DICTIONARIES } from '../lib/i18n.js';

describe('Paridade de Dicionários i18n (E12 / AUD-12)', () => {
  const locales = Object.keys(DICTIONARIES);

  it('contém pt-BR, en-US e es-ES sem chaves faltantes ou extras', () => {
    expect(locales).toEqual(expect.arrayContaining(['pt-BR', 'en-US', 'es-ES']));
    const baseKeys = new Set(Object.keys(DICTIONARIES['pt-BR']));
    expect(baseKeys.size).toBeGreaterThan(200);

    for (const locale of locales) {
      const keys = new Set(Object.keys(DICTIONARIES[locale]));
      const missing = [...baseKeys].filter((k) => !keys.has(k));
      const extra = [...keys].filter((k) => !baseKeys.has(k));
      expect(missing, `Chaves faltando em ${locale}`).toEqual([]);
      expect(extra, `Chaves extras em ${locale}`).toEqual([]);
    }
  });

  it('não possui traduções vazias em nenhum idioma', () => {
    for (const locale of locales) {
      for (const [key, value] of Object.entries(DICTIONARIES[locale])) {
        expect(typeof value, `${locale}:${key}`).toBe('string');
        expect(value.trim().length, `${locale}:${key} vazio`).toBeGreaterThan(0);
      }
    }
  });
});
