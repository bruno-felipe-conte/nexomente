import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import {
  COPILOT_THREADS_STORAGE_KEY,
  MAX_COPILOT_THREADS,
  createThread,
  loadThreads,
  saveThreads,
  upsertThread,
  deleteThread,
  filterThreads,
  compactMessagesForContext,
  formatThreadAsMarkdown,
  mergeImportedThreads,
} from '../lib/ai/copilotThreads.js';

function createMemoryStorage() {
  const store = new Map();
  return {
    getItem: (k) => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => store.set(k, String(v)),
    removeItem: (k) => store.delete(k),
  };
}

describe('Etapa E19 — Copiloto Threads, Compactação, Exportação, [[WikiLinks]] e TipTap', () => {
  it('persiste, busca, exclui e faz merge de threads respeitando limite FIFO', () => {
    const storage = createMemoryStorage();
    let list = [];
    for (let i = 0; i < MAX_COPILOT_THREADS + 5; i++) {
      const th = createThread({
        id: `th-${i}`,
        mode: i % 2 === 0 ? 'assistant' : 'socratic',
        sourceNoteTitle: i === MAX_COPILOT_THREADS + 4 ? 'Sócrates' : '',
        updatedAt: new Date(2026, 11, 1, 10, 0, i).toISOString(),
        messages: [{ id: `u-${i}`, role: 'user', text: `Pergunta filosófica ${i}` }],
      });
      list = upsertThread(list, th);
    }
    saveThreads(list, storage);

    const loaded = loadThreads(storage);
    expect(loaded.length).toBe(MAX_COPILOT_THREADS);
    expect(loaded[0].id).toBe(`th-${MAX_COPILOT_THREADS + 4}`);
    expect(loaded[0].title).toContain('Pergunta filosófica');
    expect(storage.getItem(COPILOT_THREADS_STORAGE_KEY)).toBeTruthy();

    const filtered = filterThreads(loaded, 'Sócrates');
    expect(filtered.length).toBe(1);
    expect(filtered[0].id).toBe(`th-${MAX_COPILOT_THREADS + 4}`);

    const afterDelete = deleteThread(loaded, loaded[0].id);
    expect(afterDelete.length).toBe(MAX_COPILOT_THREADS - 1);

    const merged = mergeImportedThreads(afterDelete, [
      createThread({
        id: 'imported-1',
        messages: [{ id: 'u-imp', role: 'user', text: 'Importada do backup' }],
      }),
    ]);
    expect(merged.some((t) => t.id === 'imported-1')).toBe(true);
  });

  it('compacta turnos antigos de forma determinística mantendo os últimos 6 íntegros', () => {
    const shortMsgs = [
      { id: 'init-1', role: 'assistant', text: 'Boas vindas' },
      { id: 'u-1', role: 'user', text: 'O que é maiêutica?' },
      { id: 'a-1', role: 'assistant', text: 'Método socrático de parto de ideias.' },
    ];
    const shortRes = compactMessagesForContext(shortMsgs);
    expect(shortRes.compactedCount).toBe(0);
    expect(shortRes.summary).toBe('');
    expect(shortRes.recentMessages.length).toBe(2);

    const longMsgs = [{ id: 'init-1', role: 'assistant', text: 'Boas vindas' }];
    for (let i = 1; i <= 10; i++) {
      longMsgs.push({
        id: `m-${i}`,
        role: i % 2 === 1 ? 'user' : 'assistant',
        text: `Turno ${i} sobre ética e epistemologia.`,
      });
    }
    const longRes = compactMessagesForContext(longMsgs);
    expect(longRes.compactedCount).toBe(4);
    expect(longRes.recentMessages.length).toBe(6);
    expect(longRes.summary).toContain('Turno 1');
    expect(longRes.summary).not.toContain('Turno 10');
  });

  it('formata thread inteira como Nota Markdown com [[WikiLinks]] e metadados', () => {
    const th = createThread({
      mode: 'socratic',
      sourceNoteTitle: 'Platão',
      messages: [
        { id: 'init-1', role: 'assistant', text: 'Olá!' },
        { id: 'u-1', role: 'user', text: 'Relacione [[Platão]] com [[Aristóteles]].' },
        { id: 'a-1', role: 'assistant', text: 'Em [[Platão]], o mundo das ideias precede o sensível.' },
      ],
    });
    const md = formatThreadAsMarkdown(th, { locale: 'pt-BR' });
    expect(md.title).toContain('Conversa IA:');
    expect(md.content).toContain('- **Modo:** Tutor Socrático');
    expect(md.content).toContain('- **Nota de Origem:** [[Platão]]');
    expect(md.content).toContain('## 🧑‍🎓 Você');
    expect(md.content).toContain('## 🤖 Copiloto');
    expect(md.content).toContain('[[Aristóteles]]');
    expect(md.tags).toEqual(['copiloto', 'conversa', 'socratico']);
  });

  it('verifica contratos seguros de [[WikiLinks]], TipTap e Backup nos arquivos-fonte', () => {
    const root = path.resolve(import.meta.dirname, '..');
    const msgContentSrc = fs.readFileSync(
      path.join(root, 'components/ai/CopilotMessageContent.jsx'),
      'utf8'
    );
    const drawerSrc = fs.readFileSync(
      path.join(root, 'components/ai/AICopilotDrawer.jsx'),
      'utf8'
    );
    const editorHookSrc = fs.readFileSync(
      path.join(root, 'hooks/useNotaEditor.js'),
      'utf8'
    );
    const backupSrc = fs.readFileSync(
      path.join(root, 'components/settings/DataBackupSettings.jsx'),
      'utf8'
    );

    expect(msgContentSrc).toContain('data-testid="copilot-wikilink-btn"');
    expect(msgContentSrc).toContain('onOpenWikiLink');
    expect(drawerSrc).toContain('compactMessagesForContext');
    expect(drawerSrc).toContain('formatThreadAsMarkdown');
    expect(drawerSrc).toContain('copilot-history-toggle');
    expect(drawerSrc).toContain('copilot-new-thread');
    expect(drawerSrc).toContain('copilot-export-thread');
    expect(drawerSrc).toContain('copilotInsertHandler');
    expect(editorHookSrc).toContain('setCopilotInsertHandler');
    expect(editorHookSrc).toContain("type: 'paragraph'");
    expect(backupSrc).toContain('copilotThreads');
    expect(backupSrc).toContain('mergeCopilotThreads');

    const httpProviderSrc = fs.readFileSync(
      path.join(root, 'lib/ai/httpProvider.js'),
      'utf8'
    );
    expect(httpProviderSrc).toContain('if (isLocalLoopback)');
  });
});
