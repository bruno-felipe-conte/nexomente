import ankiSRS from '../features/flashcards/domain/ankiSrsEngine.js';

export {
  default,
  default as sm2,
  SM2_DEFAULTS,
  ANKI_DEFAULTS,
  LEARNING_STEPS_MINUTES,
  GRADUATING_INTERVAL_DAYS,
  EASY_INTERVAL_DAYS,
  HARD_INTERVAL_MULTIPLIER,
  EASY_BONUS,
  isParaRevisao,
  isDominado,
  previewIntervalo,
  parseCloze,
} from '../features/flashcards/domain/ankiSrsEngine.js';

/**
 * Fonte única de verdade do SRS no renderer (E11/AUD-03).
 * Delega ao ankiSrsEngine para impedir divergência entre web e desktop.
 */
export function calculateNextReview(card, qualidade) {
  const result = ankiSRS(card, qualidade);
  return {
    ...result,
    step_index: result.stepIndex,
  };
}
