import { log } from '../core/log.js';
import { reportError } from '../core/errorCenter.js';
import { create } from 'zustand';
import { initDB, saveDB, getDB, createTables, dbPromise, setOnSaveCallback } from '../lib/db/wasmEngine.js';
import { applyPhilosophySeedIfNeeded } from '../lib/db/philosophySeed.js';
import { createNotasRepository } from '../lib/db/repositories/notasRepo.js';
import { createPastasRepository } from '../lib/db/repositories/pastasRepo.js';
import { createMateriasRepository } from '../lib/db/repositories/materiasRepo.js';
import { createSessoesRepository } from '../lib/db/repositories/sessoesRepo.js';
import { createFlashcardsRepository } from '../lib/db/repositories/flashcardsRepo.js';
import { createXpRepository } from '../lib/db/repositories/xpRepo.js';
import { createPoemasRepository } from '../lib/db/repositories/poemasRepo.js';
import { createTagsQueueRepository } from '../lib/db/repositories/tagsQueueRepo.js';

export { initDB, saveDB, getDB, createTables, dbPromise };

let defaultRepositoryFactory = (get, save) => ({
  Notas: createNotasRepository(get, save),
  Pastas: createPastasRepository(get, save),
  Materias: createMateriasRepository(get, save),
  SessoesEstudo: createSessoesRepository(get, save),
  Flashcards: createFlashcardsRepository(get, save),
  XP: createXpRepository(get, save),
  Poemas: createPoemasRepository(get, save),
  TagsQueue: createTagsQueueRepository(get, save),
});

export const useDBStore = create((set, get) => {
  const repos = defaultRepositoryFactory(get, saveDB);

  return {
    db: null,
    loading: true,
    error: null,
    totalXP: 0,
    version: 0,

    incrementVersion: () => set(state => ({ version: state.version + 1 })),

    init: async () => {
      try {
        const db = await initDB();
        set({ db, loading: false });
        get().reconcileBootNotes();
        const seeded = applyPhilosophySeedIfNeeded(db, saveDB);
        if (seeded?.applied) {
          get().incrementVersion();
        }
        get().syncXP();
      } catch (error) {
        reportError({
          error,
          severity: 'critical',
          module: 'db',
          code: 'ERR_DB_INIT',
          title: 'Falha ao inicializar banco de dados local',
          cause: error?.message || 'Erro ao carregar SQLite/WASM no boot.',
          consequence: 'Notas, flashcards e histórico de estudo ficam temporariamente indisponíveis até restaurar ou recarregar.',
          action: 'Inicialização do motor SQLite (useDBStore.init)',
        });
        set({ error: error.message, loading: false });
      }
    },

    reconcileBootNotes: () => {
      if (typeof localStorage === 'undefined') return;
      try {
        const raw = localStorage.getItem('nexomente_notas');
        if (!raw) return;
        const pendingNotes = JSON.parse(raw);
        if (Array.isArray(pendingNotes) && pendingNotes.length > 0) {
          const { Notas } = get();
          if (Notas && typeof Notas.create === 'function') {
            for (const nota of pendingNotes) {
              const existing = Notas.getById(nota.id);
              if (!existing) {
                Notas.create(nota);
              }
            }
          }
          localStorage.removeItem('nexomente_notas');
          get().incrementVersion();
        }
      } catch (err) {
        log.warn('[useDBStore] Falha ao reconciliar notas de boot:', err);
      }
    },

    syncXP: () => {
      const total = get().XP.getTotal();
      set({ totalXP: total });
    },

    setRepositoryFactory: (customFactory) => {
      const customRepos = customFactory(get, saveDB);
      set(customRepos);
    },

    Notas: repos.Notas,
    Pastas: repos.Pastas,
    Materias: repos.Materias,
    SessoesEstudo: repos.SessoesEstudo,
    Flashcards: repos.Flashcards,
    XP: repos.XP,
    Poemas: repos.Poemas,
    TagsQueue: repos.TagsQueue,
  };
});

setOnSaveCallback(() => {
  if (useDBStore.getState().incrementVersion) {
    useDBStore.getState().incrementVersion();
  }
});