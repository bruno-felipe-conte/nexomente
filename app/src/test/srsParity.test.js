import fs from 'fs';
import path from 'path';
import { describe, expect, it } from 'vitest';
import ankiSRS from '../features/flashcards/domain/ankiSrsEngine.js';
import { calculateNextReview } from '../hooks/sm2.js';

const CARDS = [
  { state: 'new', intervalo: 0, repetitions: 0, ef: 2.5 },
  { state: 'learning', stepIndex: 0, intervalo: 0, repetitions: 0, ef: 2.5 },
  { state: 'learning', stepIndex: 1, intervalo: 0, repetitions: 1, ef: 2.5 },
  { state: 'relearning', stepIndex: 0, intervalo: 0, repetitions: 0, ef: 2.3, lapses: 1 },
  { state: 'review', intervalo: 10, repetitions: 5, ef: 2.5, lapses: 0 },
  { state: 'review', intervalo: 30, repetitions: 9, ef: 1.35, lapses: 3 },
  { state: 'review', intervalo: 2, repetitions: 2, ef: 3.4, lapses: 1 },
];

const RATINGS = [1, 2, 3, 4];
const FIELD_PAIRS = [
  ['ef', 'ef'],
  ['ease_factor', 'ease_factor'],
  ['intervalo', 'intervalo'],
  ['repetitions', 'repetitions'],
  ['repeticoes', 'repeticoes'],
  ['lapses', 'lapses'],
  ['state', 'state'],
  ['stepIndex', 'stepIndex'],
];

describe('Paridade SRS — fonte canônica ankiSrsEngine (E11/AUD-03)', () => {
  it('calculateNextReview delega ao ankiSrsEngine em toda a matriz de cartões/notas', () => {
    for (const card of CARDS) {
      for (const rating of RATINGS) {
        const canonical = ankiSRS({ ...card }, rating);
        const delegated = calculateNextReview({ ...card }, rating);

        for (const [field, canonicalField] of FIELD_PAIRS) {
          expect(delegated[field], `campo ${field} (card=${JSON.stringify(card)}, rating=${rating})`)
            .toEqual(canonical[canonicalField]);
        }

        const canonicalTime = new Date(canonical.next_review).getTime();
        const delegatedTime = new Date(delegated.next_review).getTime();
        expect(Math.abs(canonicalTime - delegatedTime)).toBeLessThan(5000);
      }
    }
  });

  it('normaliza notas legadas do SM-2 (0..5) de forma idêntica', () => {
    const card = { state: 'review', intervalo: 10, repetitions: 5, ef: 2.5, lapses: 0 };
    for (const legacyRating of [0, 3, 4, 5]) {
      const canonical = ankiSRS({ ...card }, legacyRating);
      const delegated = calculateNextReview({ ...card }, legacyRating);
      expect(delegated.intervalo).toBe(canonical.intervalo);
      expect(delegated.ef).toBe(canonical.ef);
      expect(delegated.state).toBe(canonical.state);
    }
  });

  it('preserva o alias legado step_index para consumidores antigos', () => {
    const result = calculateNextReview(
      { state: 'new', intervalo: 0, repeticoes: 0, ease_factor: 2.5, step_index: 0 },
      3,
    );
    expect(result.step_index).toBe(1);
    expect(result.stepIndex).toBe(1);
  });

  it('documenta que o renderer não mantém algoritmo SRS duplicado', () => {
    const source = fs.readFileSync(path.resolve(process.cwd(), 'app/src/hooks/sm2.js'), 'utf8');
    expect(source).toContain('const result = ankiSRS(card, qualidade);');
    expect(source).toContain('step_index: result.stepIndex,');
    expect(source).not.toMatch(/Math\.round\(interval \* 1\.2\)/);
  });
});
