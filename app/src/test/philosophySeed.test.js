// @vitest-environment node
import { describe, it, expect } from 'vitest';
import initSqlJs from 'sql.js';
import { createTables } from '../lib/db/wasmEngine.js';
import {
  PHILOSOPHY_NOTES,
  PHILOSOPHY_FLASHCARDS,
  PHILOSOPHY_POEMS,
  seedPhilosophyPack,
} from '../lib/db/philosophySeed.js';

describe('Pacote de Teste Real — 20 Filósofos', () => {
  it('insere 20 notas, 20 flashcards FSRS, 4 textos filosóficos, pastas, matérias e sessões de forma idempotente', async () => {
    const SQL = await initSqlJs();
    const db = new SQL.Database();
    createTables(db);

    const summary = seedPhilosophyPack(db);
    expect(summary).toEqual({ notas: 20, flashcards: 20, poemas: 4 });

    const notasCount = db.exec('SELECT COUNT(*) FROM notas')[0].values[0][0];
    const cardsCount = db.exec('SELECT COUNT(*) FROM flashcards')[0].values[0][0];
    const poemasCount = db.exec('SELECT COUNT(*) FROM poemas')[0].values[0][0];
    const materiasCount = db.exec('SELECT COUNT(*) FROM materias')[0].values[0][0];
    const pastasCount = db.exec('SELECT COUNT(*) FROM pastas')[0].values[0][0];
    const sessoesCount = db.exec('SELECT COUNT(*) FROM sessoes_estudo')[0].values[0][0];

    expect(notasCount).toBe(20);
    expect(cardsCount).toBe(20);
    // 2 poemas seed padrão + 4 filosóficos
    expect(poemasCount).toBe(6);
    expect(materiasCount).toBe(4);
    // pasta_raiz + 3 pastas filosóficas
    expect(pastasCount).toBe(4);
    expect(sessoesCount).toBe(3);

    // Idempotência: rodar pela segunda vez não duplica nem lança erro
    seedPhilosophyPack(db);
    expect(db.exec('SELECT COUNT(*) FROM notas')[0].values[0][0]).toBe(20);
    expect(db.exec('SELECT COUNT(*) FROM flashcards')[0].values[0][0]).toBe(20);
    expect(db.exec('SELECT COUNT(*) FROM poemas')[0].values[0][0]).toBe(6);
  });

  it('garante que todas as notas possuem wikilinks válidos entre os 20 filósofos e cards vinculados', () => {
    const titulos = new Set(PHILOSOPHY_NOTES.map((n) => n.titulo));
    const notaIds = new Set(PHILOSOPHY_NOTES.map((n) => n.id));
    expect(titulos.size).toBe(20);
    expect(PHILOSOPHY_FLASHCARDS.length).toBe(20);
    expect(PHILOSOPHY_POEMS.length).toBe(4);

    for (const nota of PHILOSOPHY_NOTES) {
      const links = [...nota.conteudo.matchAll(/\[\[([^\]]+)\]\]/g)].map((m) => m[1]);
      expect(links.length, `${nota.titulo} precisa de wikilinks`).toBeGreaterThanOrEqual(2);
      for (const targetTitle of links) {
        expect(titulos.has(targetTitle), `Wikilink inválido "${targetTitle}" em ${nota.titulo}`).toBe(true);
      }
    }

    for (const card of PHILOSOPHY_FLASHCARDS) {
      expect(notaIds.has(card.nota_id)).toBe(true);
      expect(card.frente.trim().length).toBeGreaterThan(10);
      expect(card.verso.trim().length).toBeGreaterThan(10);
    }
  });
});
