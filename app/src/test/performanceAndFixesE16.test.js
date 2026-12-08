// @vitest-environment node
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { describe, it, expect, vi } from 'vitest';
import initSqlJs from 'sql.js';
import { createFlashcardsRepository } from '../lib/db/repositories/flashcardsRepo';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, '..', '..', '..');

const readProjectFile = (relPath) =>
  fs.readFileSync(path.join(ROOT_DIR, relPath), 'utf8');

describe('Etapa E16: Schema Flashcards, Design System RGB e Invariantes de Performance', () => {
  it('flashcardsRepo usa SELECT nominal imune à ordem pós-ALTER TABLE e grava updated_at em revisar() e update()', async () => {
    const SQL = await initSqlJs();
    const db = new SQL.Database();

    // Tabela legada sem lapses/state/step_index/updated_at (created_at fica na antiga posição 9)
    db.run(`
      CREATE TABLE flashcards (
        id TEXT PRIMARY KEY,
        nota_id TEXT,
        materia_id TEXT,
        frente TEXT NOT NULL,
        verso TEXT NOT NULL,
        intervalo INTEGER DEFAULT 0,
        repeticoes INTEGER DEFAULT 0,
        ease_factor REAL DEFAULT 2.5,
        next_review TEXT,
        created_at TEXT DEFAULT '2026-01-01 00:00:00'
      )
    `);
    db.run("ALTER TABLE flashcards ADD COLUMN lapses INTEGER DEFAULT 0");
    db.run("ALTER TABLE flashcards ADD COLUMN state TEXT DEFAULT 'new'");
    db.run("ALTER TABLE flashcards ADD COLUMN step_index INTEGER DEFAULT 0");
    db.run("ALTER TABLE flashcards ADD COLUMN updated_at TEXT");

    db.run(
      `INSERT INTO flashcards (id, nota_id, materia_id, frente, verso, intervalo, repeticoes, ease_factor, next_review, created_at, lapses, state, step_index)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      ['fc_legacy_1', 'n1', 'filosofia', 'Pergunta', 'Resposta', 5, 2, 2.5, null, '2026-01-01 00:00:00', 2, 'review', 1]
    );

    const saveSpy = vi.fn();
    const repo = createFlashcardsRepository(() => ({ db }), saveSpy);

    const all = repo.getAll();
    expect(all).toHaveLength(1);
    expect(all[0].lapses).toBe(2);
    expect(all[0].state).toBe('review');
    expect(all[0].stepIndex).toBe(1);
    expect(all[0].created_at).toBe('2026-01-01 00:00:00');

    const due = repo.getParaRevisao();
    expect(due).toHaveLength(1);
    expect(due[0].lapses).toBe(2);
    expect(due[0].state).toBe('review');
    expect(due[0].stepIndex).toBe(1);

    repo.revisar('fc_legacy_1', 3);
    expect(saveSpy).toHaveBeenCalledTimes(1);

    const afterReview = repo.getAll()[0];
    expect(afterReview.updated_at).toBeTruthy();

    const updated = repo.update('fc_legacy_1', { frente: 'Pergunta Atualizada' });
    expect(updated).toBe(true);
    expect(saveSpy).toHaveBeenCalledTimes(2);
    expect(repo.getAll()[0].frente).toBe('Pergunta Atualizada');
    expect(repo.getAll()[0].updated_at).toBeTruthy();
  });

  it('index.css e tailwind.config.js definem todos os 20 canais RGB nos 2 temas, tokens nx-*-bg, animações GPU e sem background-attachment fixed', () => {
    const indexCss = readProjectFile('app/src/index.css');
    const tailwindConfig = readProjectFile('tailwind.config.js');

    const requiredRgbVars = [
      '--nx-void-rgb',
      '--nx-depth-rgb',
      '--nx-surface-rgb',
      '--nx-overlay-rgb',
      '--nx-border-rgb',
      '--nx-muted-rgb',
      '--nx-subtle-rgb',
      '--nx-dim-rgb',
      '--nx-text-rgb',
      '--nx-bright-rgb',
      '--nx-primary-rgb',
      '--nx-primary-hover-rgb',
      '--nx-primary-active-rgb',
      '--nx-secondary-rgb',
      '--nx-accent-rgb',
      '--nx-hot-rgb',
      '--nx-success-rgb',
      '--nx-error-rgb',
      '--nx-warning-rgb',
      '--nx-info-rgb',
    ];

    const roastedSplit = indexCss.split('html[data-theme="roasted"]');
    expect(roastedSplit).toHaveLength(2);
    const vanillaBlock = roastedSplit[0];
    const roastedBlock = roastedSplit[1];

    for (const cssVar of requiredRgbVars) {
      expect(vanillaBlock).toContain(cssVar);
      expect(roastedBlock).toContain(cssVar);
    }

    expect(tailwindConfig).toContain("rgb(var(--nx-void-rgb) / <alpha-value>)");
    expect(tailwindConfig).toContain("rgb(var(--nx-primary-rgb) / <alpha-value>)");
    expect(tailwindConfig).toContain("rgb(var(--nx-error-rgb) / <alpha-value>)");
    expect(tailwindConfig).toContain("'nx-primary-bg':     'var(--nx-primary-bg)'");
    expect(tailwindConfig).toContain("'nx-secondary-bg':   'var(--nx-secondary-bg)'");
    expect(tailwindConfig).toContain("'nx-error-bg':       'var(--nx-error-bg)'");
    expect(tailwindConfig).toContain("'xs':           '0 1px 2px rgba(44, 38, 35, 0.05)'");

    const indexCssNoComments = indexCss.replace(/\/\*[\s\S]*?\*\//g, '');
    expect(indexCssNoComments).not.toContain('background-attachment: fixed');
    expect(indexCss).toContain('.nx-page-enter');
    expect(indexCss).toContain('@media (prefers-reduced-motion: reduce)');
  });

  it('hooks, App, Dashboard, Graph e CosmicGraphCanvas mantêm invariantes de fluidez 60 FPS e memoização', () => {
    const useNotesSrc = readProjectFile('app/src/hooks/useNotes.js');
    expect(useNotesSrc).toContain('useMemo');
    expect(useNotesSrc).toContain('useDBStore((s) => s.version)');
    expect(useNotesSrc).not.toContain('const { Notas, loading: dbLoading, db } = useDBStore()');

    const useFlashcardsSrc = readProjectFile('app/src/hooks/useFlashcards.js');
    expect(useFlashcardsSrc).toContain('const stats = useMemo(');
    expect(useFlashcardsSrc).toContain('paraRevisar: contadoresAnki.novos + contadoresAnki.aprendendo + contadoresAnki.devidos');

    const useNotaEditorSrc = readProjectFile('app/src/hooks/useNotaEditor.js');
    expect(useNotaEditorSrc).toContain('saveStatusRef');
    const onUpdateBody = useNotaEditorSrc.split('onUpdate:')[1]?.split('debounceTimerRef.current = setTimeout')[0] || '';
    expect(onUpdateBody).not.toContain('sanitizeHtml(');
    expect(onUpdateBody).not.toContain('setNotaSelecionada');

    const appSrc = readProjectFile('app/src/App.jsx');
    expect(appSrc).toContain('PAGE_LOADERS');
    expect(appSrc).toContain('function prefetchPage');
    expect(appSrc).toContain('nx-page-enter');

    const dashboardSrc = readProjectFile('app/src/pages/Dashboard.jsx');
    expect(dashboardSrc).toContain('[SessoesEstudo, dbVersion]');
    expect(dashboardSrc).toContain('stats?.paraRevisar');
    expect(dashboardSrc).toContain('nx-stagger-1');
    expect(dashboardSrc).toContain('nx-stagger-2');
    expect(dashboardSrc).toContain('nx-stagger-3');

    const canvasSrc = readProjectFile('app/src/components/graph/CosmicGraphCanvas.jsx');
    expect(canvasSrc).toContain('const persistedLayoutCache = new Map()');
    expect(canvasSrc).toContain('nodeByIdMap');
    expect(canvasSrc).toContain('clusterHullsCacheRef');
    expect(canvasSrc).toContain('renderEditorialBackgroundGrid');
    expect(canvasSrc).toContain('[selectedNodeId, searchFilter, activeTag, markDirty]');
  });
});
