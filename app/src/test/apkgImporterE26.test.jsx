import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import initSqlJs from 'sql.js';
import { createZipArchive } from '../lib/storage/zipCodec';
import { cleanAnkiFieldHtml, parseAnkiApkg } from '../lib/storage/ankiApkgImporter';
import { ContentImporter } from '../components/common/ImporterModal';

vi.mock('../lib/storage/ankiApkgImporter', async (importOriginal) => {
  const actual = await importOriginal();
  return {
    ...actual,
    parseAnkiApkg: (buf, opts = {}) =>
      actual.parseAnkiApkg(buf, { ...opts, initSqlJsFn: opts.initSqlJsFn || (() => initSqlJs()) }),
  };
});

async function buildMockApkg({ useModernZstd = false } = {}) {
  if (useModernZstd) {
    return createZipArchive([{ name: 'collection.anki21b', data: new Uint8Array([0x28, 0xb5, 0x2f, 0xfd]) }]);
  }

  const SQL = await initSqlJs();
  const db = new SQL.Database();
  db.run(`
    CREATE TABLE col (id INTEGER PRIMARY KEY, decks TEXT, models TEXT);
    CREATE TABLE notes (id INTEGER PRIMARY KEY, mid INTEGER, flds TEXT, tags TEXT);
    CREATE TABLE cards (id INTEGER PRIMARY KEY, nid INTEGER, did INTEGER, ord INTEGER);
  `);

  const decks = {
    '10': { id: 10, name: 'Italiano Básico' },
  };
  const models = {
    '100': { id: 100, name: 'Basic', type: 0 },
    '200': { id: 200, name: 'Cloze', type: 1 },
  };
  db.run('INSERT INTO col (id, decks, models) VALUES (1, ?, ?)', [
    JSON.stringify(decks),
    JSON.stringify(models),
  ]);

  db.run('INSERT INTO notes (id, mid, flds, tags) VALUES (1, 100, ?, ?)', [
    '<b>Ciao</b><script>alert(1)</script>[sound:ciao.mp3]\x1fOlá<br>Tudo bem',
    'saudacao diario',
  ]);
  db.run('INSERT INTO cards (id, nid, did, ord) VALUES (101, 1, 10, 0)');

  db.run('INSERT INTO notes (id, mid, flds, tags) VALUES (2, 200, ?, ?)', [
    'O céu é {{c1::azul}}.\x1fCor da atmosfera',
    'cloze',
  ]);
  db.run('INSERT INTO cards (id, nid, did, ord) VALUES (102, 2, 10, 0)');

  const sqliteBytes = db.export();
  db.close();
  return createZipArchive([{ name: 'collection.anki21', data: sqliteBytes }]);
}

describe('E26 — Importador Anki .apkg (RF-E26-03 / RF-E26-04)', () => {
  it('sanitiza HTML malicioso e remove tags [sound:...]', () => {
    const clean = cleanAnkiFieldHtml('<script>window.x=1</script><b>Gatto</b><br>Gato[sound:g.mp3]');
    expect(clean).not.toContain('script');
    expect(clean).not.toContain('window.x');
    expect(clean).not.toContain('[sound:');
    expect(clean).toBe('Gatto\nGato');
  });

  it('importa notas Basic e Cloze de um .apkg real em memória', async () => {
    const apkgBytes = await buildMockApkg();
    const res = await parseAnkiApkg(apkgBytes, { initSqlJsFn: () => initSqlJs() });

    expect(res.truncated).toBe(false);
    expect(res.decks).toEqual(['Italiano Básico']);
    expect(res.cards).toHaveLength(2);
    expect(res.cards[0]).toEqual({
      front: 'Ciao',
      back: 'Olá\nTudo bem',
      deck: 'Italiano Básico',
      tags: ['saudacao', 'diario'],
    });
    expect(res.cards[1]).toEqual({
      front: 'O céu é {{c1::azul}}.',
      back: 'Cor da atmosfera',
      deck: 'Italiano Básico',
      tags: ['cloze'],
    });
  });

  it('retorna erro amigável para formato moderno collection.anki21b (zstd)', async () => {
    const apkgBytes = await buildMockApkg({ useModernZstd: true });
    await expect(parseAnkiApkg(apkgBytes, { initSqlJsFn: () => initSqlJs() })).rejects.toThrow(
      /anki21b/i
    );
  });

  it('exibe input .apkg na aba Flashcards do ImporterModal e importa ao confirmar', async () => {
    const onImportCards = vi.fn();
    render(<ContentImporter initialTab="flashcards" onImportCards={onImportCards} />);

    const input = screen.getByTestId('apkg-file-input');
    expect(input).toBeTruthy();

    const apkgBytes = await buildMockApkg();
    const fakeFile = {
      name: 'deck.apkg',
      arrayBuffer: async () => apkgBytes.buffer.slice(apkgBytes.byteOffset, apkgBytes.byteOffset + apkgBytes.byteLength),
    };

    fireEvent.change(input, { target: { files: [fakeFile] } });

    await waitFor(() => {
      expect(screen.getByTestId('apkg-preview-box')).toBeTruthy();
    });

    fireEvent.click(screen.getByTestId('btn-confirm-apkg'));
    expect(onImportCards).toHaveBeenCalledTimes(1);
    expect(onImportCards.mock.calls[0][0]).toHaveLength(2);
  });
});
