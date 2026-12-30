import React, { useState, useEffect } from 'react';
import DOMPurify from 'dompurify';
import { UploadCloud, FileText, Layers, CheckCircle2, AlertCircle, X, Package } from 'lucide-react';
import { useTranslation } from '../../lib/i18n';
import { parseAnkiApkg } from '../../lib/storage/ankiApkgImporter';

const IMPORT_ALLOWED_TAGS = [
  'p', 'br', 'strong', 'em', 'u', 's', 'code', 'pre', 'blockquote',
  'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'ul', 'ol', 'li', 'a',
  'span', 'div', 'hr', 'mark', 'sub', 'sup', 'table', 'thead', 'tbody', 'tr', 'th', 'td',
];
const IMPORT_ALLOWED_ATTR = ['href', 'target', 'rel', 'class'];

/**
 * Converte Markdown simples para HTML compatível com TipTap, preservando
 * títulos, listas, citações, blocos de código, negrito/itálico e [[WikiLinks]].
 */
export function markdownToTipTapHtml(md = '') {
  const raw = String(md || '').replace(/\r\n/g, '\n');
  if (!raw.trim()) return '';
  // Se já parecer HTML estruturado, sanitiza obrigatoriamente (E17 / SEC-09)
  if (/^\s*<(p|h[1-6]|div|ul|ol|blockquote|pre)\b/i.test(raw)) {
    if (typeof DOMPurify?.sanitize === 'function') {
      return DOMPurify.sanitize(raw, {
        ALLOWED_TAGS: IMPORT_ALLOWED_TAGS,
        ALLOWED_ATTR: IMPORT_ALLOWED_ATTR,
        ALLOW_UNKNOWN_PROTOCOLS: false,
      });
    }
    const escaped = raw.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    return `<p>${escaped}</p>`;
  }

  const escapeHtml = (str) =>
    str
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');

  const formatInline = (text) =>
    escapeHtml(text)
      .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
      .replace(/\*([^*]+)\*/g, '<em>$1</em>')
      .replace(/`([^`]+)`/g, '<code>$1</code>');

  const lines = raw.split('\n');
  const htmlParts = [];
  let inList = false;
  let inCodeBlock = false;
  let codeBuffer = [];

  const closeList = () => {
    if (inList) {
      htmlParts.push('</ul>');
      inList = false;
    }
  };

  for (const line of lines) {
    if (line.trim().startsWith('```')) {
      closeList();
      if (!inCodeBlock) {
        inCodeBlock = true;
        codeBuffer = [];
      } else {
        htmlParts.push(`<pre><code>${escapeHtml(codeBuffer.join('\n'))}</code></pre>`);
        inCodeBlock = false;
        codeBuffer = [];
      }
      continue;
    }

    if (inCodeBlock) {
      codeBuffer.push(line);
      continue;
    }

    const trimmed = line.trim();
    if (!trimmed) {
      closeList();
      continue;
    }

    if (trimmed.startsWith('### ')) {
      closeList();
      htmlParts.push(`<h3>${formatInline(trimmed.slice(4))}</h3>`);
    } else if (trimmed.startsWith('## ')) {
      closeList();
      htmlParts.push(`<h2>${formatInline(trimmed.slice(3))}</h2>`);
    } else if (trimmed.startsWith('# ')) {
      closeList();
      htmlParts.push(`<h1>${formatInline(trimmed.slice(2))}</h1>`);
    } else if (trimmed.startsWith('> ')) {
      closeList();
      htmlParts.push(`<blockquote><p>${formatInline(trimmed.slice(2))}</p></blockquote>`);
    } else if (/^[-*]\s+/.test(trimmed)) {
      if (!inList) {
        htmlParts.push('<ul>');
        inList = true;
      }
      htmlParts.push(`<li><p>${formatInline(trimmed.replace(/^[-*]\s+/, ''))}</p></li>`);
    } else {
      closeList();
      htmlParts.push(`<p>${formatInline(trimmed)}</p>`);
    }
  }

  closeList();
  if (inCodeBlock && codeBuffer.length > 0) {
    htmlParts.push(`<pre><code>${escapeHtml(codeBuffer.join('\n'))}</code></pre>`);
  }

  return htmlParts.join('');
}

export function ContentImporter({
  onImportNotes,
  onImportCards,
  initialTab = 'notes',
  onClose,
}) {
  const { t } = useTranslation();
  const [activeTab, setActiveTab] = useState(initialTab); // 'notes' | 'flashcards'
  const [prevInitialTab, setPrevInitialTab] = useState(initialTab);

  if (initialTab !== prevInitialTab) {
    setPrevInitialTab(initialTab);
    if (initialTab) setActiveTab(initialTab);
  }

  // Estados para Flashcards
  const [rawFlashcards, setRawFlashcards] = useState('');
  const [deckName, setDeckName] = useState('Geral');
  const [cardStats, setCardStats] = useState({ valid: 0, invalid: 0 });
  const [apkgStatus, setApkgStatus] = useState(null); // { loading, error, cards, decks, truncated, skipped }

  // Estados para Notas .md
  const [importedNotes, setImportedNotes] = useState([]);
  const [isDragging, setIsDragging] = useState(false);

  // --- PARSER DE FLASHCARDS ---
  const parseFlashcards = (text) => {
    const lines = text.split('\n');
    const validCards = [];
    let invalidCount = 0;

    lines.forEach((line) => {
      const trimmed = line.trim();
      if (!trimmed) return; // ignora linhas em branco

      // Divide pelo primeiro delimitador ';'
      const separatorIndex = trimmed.indexOf(';');
      if (separatorIndex === -1) {
        invalidCount++;
        return;
      }

      const front = trimmed.slice(0, separatorIndex).trim();
      const back = trimmed.slice(separatorIndex + 1).trim();

      if (front && back) {
        validCards.push({
          id: crypto.randomUUID(),
          front,
          back,
          deck: deckName.trim() || 'Geral',
          createdAt: new Date().toISOString(),
          // Campos prontos para repetição espaçada (ex: SM-2 / Anki)
          repetitions: 0,
          interval: 1,
          easeFactor: 2.5,
        });
      } else {
        invalidCount++;
      }
    });

    return { validCards, invalidCount };
  };

  const handleTextChange = (e) => {
    const text = e.target.value;
    setRawFlashcards(text);
    const { validCards, invalidCount } = parseFlashcards(text);
    setCardStats({ valid: validCards.length, invalid: invalidCount });
  };

  const handleApkgFileChange = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setApkgStatus({ loading: true, error: null, cards: [], decks: [] });
    try {
      const buffer = await file.arrayBuffer();
      const parsed = await parseAnkiApkg(buffer);
      setApkgStatus({
        loading: false,
        error: null,
        cards: parsed.cards,
        decks: parsed.decks,
        truncated: parsed.truncated,
        skipped: parsed.skipped,
      });
    } catch (err) {
      setApkgStatus({
        loading: false,
        error: err?.message || t('importer.apkgErr', 'Falha ao ler arquivo .apkg'),
        cards: [],
        decks: [],
      });
    } finally {
      e.target.value = '';
    }
  };

  const handleConfirmApkg = () => {
    if (!apkgStatus?.cards?.length) return;
    const ready = apkgStatus.cards.map((c) => ({
      id: typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID() : `apkg_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
      front: c.front,
      back: c.back,
      deck: c.deck || deckName.trim() || 'Anki',
      tags: c.tags || [],
      createdAt: new Date().toISOString(),
      repetitions: 0,
      interval: 1,
      easeFactor: 2.5,
    }));
    if (onImportCards) {
      onImportCards(ready);
    }
    setApkgStatus(null);
  };

  const handleConfirmFlashcards = () => {
    const { validCards } = parseFlashcards(rawFlashcards);
    if (validCards.length === 0) return;

    if (onImportCards) {
      onImportCards(validCards);
    }
    setRawFlashcards('');
    setCardStats({ valid: 0, invalid: 0 });
  };

  // --- PARSER DE ARQUIVOS .MD ---
  const handleFileUpload = async (files) => {
    const mdFiles = Array.from(files).filter(
      (file) => file.name.endsWith('.md') || file.name.endsWith('.markdown')
    );

    const parsedNotes = await Promise.all(
      mdFiles.map((file) => {
        return new Promise((resolve) => {
          const reader = new FileReader();
          reader.onload = (event) => {
            const content = event.target.result;
            // Remove a extensão .md para o título
            const title = file.name.replace(/\.(md|markdown)$/i, '');
            resolve({
              id: crypto.randomUUID(),
              title,
              content,
              htmlContent: markdownToTipTapHtml(content),
              size: file.size,
              updatedAt: new Date(file.lastModified || Date.now()).toISOString(),
            });
          };
          reader.readAsText(file);
        });
      })
    );

    setImportedNotes((prev) => [...prev, ...parsedNotes]);
  };

  const handleConfirmNotes = () => {
    if (importedNotes.length === 0) return;
    if (onImportNotes) {
      onImportNotes(importedNotes);
    }
    setImportedNotes([]);
  };

  return (
    <div className="w-full max-w-2xl mx-auto nx-sheet rounded-2xl shadow-xl overflow-hidden text-nx-bright">
      {/* Abas */}
      <div className="flex items-center justify-between border-b border-nx-border bg-nx-surface/90 p-2 gap-2">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setActiveTab('notes')}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg font-medium text-sm transition-all cursor-pointer ${
              activeTab === 'notes'
                ? 'nx-btn-primary shadow-xs'
                : 'text-nx-dim hover:text-nx-bright hover:bg-nx-depth'
            }`}
          >
            <FileText size={16} />
            {t('importer.tabNotes', 'Importar Notas (.md)')}
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('flashcards')}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg font-medium text-sm transition-all cursor-pointer ${
              activeTab === 'flashcards'
                ? 'nx-btn-primary shadow-xs'
                : 'text-nx-dim hover:text-nx-bright hover:bg-nx-depth'
            }`}
          >
            <Layers size={16} />
            {t('importer.tabFlashcards', 'Importar Flashcards (frente;verso)')}
          </button>
        </div>

        {onClose && (
          <button
            type="button"
            onClick={onClose}
            aria-label={t('importer.closeAria', 'Fechar importador')}
            className="p-2 rounded-lg text-nx-dim hover:text-nx-bright hover:bg-nx-depth transition-colors cursor-pointer"
          >
            <X size={16} />
          </button>
        )}
      </div>

      <div className="p-6">
        {/* ABA: FLASHCARDS */}
        {activeTab === 'flashcards' && (
          <div className="space-y-4">
            <div className="flex flex-wrap justify-between items-center gap-3">
              <div>
                <h3 className="text-base font-semibold text-nx-bright font-display">{t('importer.bulkTitle', 'Importação em Massa')}</h3>
                <p className="text-xs text-nx-dim">
                  {t('importer.bulkSub', 'Cole dezenas ou centenas de linhas no formato')}{' '}
                  <code className="text-[var(--nx-accent)] font-mono">frente;verso</code>
                </p>
              </div>
              <input
                type="text"
                placeholder={t('importer.deckPlaceholder', 'Baralho (ex: Italiano, Vocabulário)')}
                value={deckName}
                onChange={(e) => setDeckName(e.target.value)}
                className="bg-nx-depth border border-nx-border text-xs px-3 py-1.5 rounded-lg focus:outline-none focus:border-[var(--nx-accent)] text-nx-bright"
              />
            </div>

            <textarea
              rows={10}
              value={rawFlashcards}
              onChange={handleTextChange}
              placeholder={t('importer.cardsPlaceholder', 'cane;cachorro\ngatto;gato\nmela;maçã\nlibro;livro')}
              className="w-full bg-nx-depth border border-nx-border rounded-xl p-3 font-mono text-sm text-nx-bright focus:outline-none focus:border-[var(--nx-accent)] placeholder-nx-dim/50 resize-y"
            />

            {/* Prévia e Status */}
            <div className="flex flex-wrap items-center justify-between gap-3 text-xs">
              <div className="flex gap-4">
                <span className="flex items-center gap-1.5 text-[var(--nx-secondary)]">
                  <CheckCircle2 size={14} /> {t('importer.validCards', '{count} cartões identificados', { count: cardStats.valid })}
                </span>
                {cardStats.invalid > 0 && (
                  <span className="flex items-center gap-1.5 text-[var(--nx-warning)]">
                    <AlertCircle size={14} /> {t('importer.invalidLines', '{count} linhas ignoradas/inválidas', { count: cardStats.invalid })}
                  </span>
                )}
              </div>
              <button
                type="button"
                onClick={handleConfirmFlashcards}
                disabled={cardStats.valid === 0}
                className="px-4 py-2 nx-btn-primary disabled:opacity-40 text-xs font-bold rounded-lg transition-colors shadow-xs flex items-center gap-2 cursor-pointer"
              >
                {t('importer.insertCards', 'Inserir Flashcards ({count})', { count: cardStats.valid })}
              </button>
            </div>

            {/* Importação de Baralho Anki (.apkg) — E26 */}
            <div className="pt-4 border-t border-nx-border space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-xs font-bold text-nx-bright flex items-center gap-1.5">
                    <Package size={14} className="text-nx-primary" />
                    {t('importer.apkgTitle', 'Importar Baralho do Anki (.apkg)')}
                  </p>
                  <p className="text-[11px] text-nx-dim">
                    {t('importer.apkgSub', 'Lê coleções SQLite .anki21/.anki2 localmente (Basic e Cloze), com sanitização HTML.')}
                  </p>
                </div>
                <label className="px-3 py-1.5 rounded-lg bg-nx-surface border border-nx-border hover:border-nx-primary/50 text-xs font-semibold text-nx-bright cursor-pointer transition-colors">
                  <span>{t('importer.apkgSelectBtn', 'Selecionar .apkg')}</span>
                  <input
                    type="file"
                    data-testid="apkg-file-input"
                    accept=".apkg"
                    onChange={handleApkgFileChange}
                    className="hidden"
                  />
                </label>
              </div>

              {apkgStatus?.loading && (
                <p className="text-xs text-nx-dim">{t('importer.apkgLoading', 'Lendo pacote .apkg...')}</p>
              )}

              {apkgStatus?.error && (
                <div
                  data-testid="apkg-error-box"
                  className="p-2.5 rounded-lg bg-nx-error-bg border border-nx-error/30 text-xs text-nx-error flex items-start gap-2"
                >
                  <AlertCircle size={14} className="shrink-0 mt-0.5" />
                  <span>{apkgStatus.error}</span>
                </div>
              )}

              {apkgStatus && !apkgStatus.loading && !apkgStatus.error && apkgStatus.cards?.length > 0 && (
                <div
                  data-testid="apkg-preview-box"
                  className="p-3 rounded-xl bg-nx-depth border border-nx-border flex flex-wrap items-center justify-between gap-2 text-xs"
                >
                  <div className="space-y-0.5">
                    <p className="font-semibold text-nx-bright flex items-center gap-1.5">
                      <CheckCircle2 size={14} className="text-nx-secondary" />
                      {t('importer.apkgReady', '{cards} cartões em {decks} baralho(s)', {
                        cards: apkgStatus.cards.length,
                        decks: apkgStatus.decks.length,
                      })}
                    </p>
                    {apkgStatus.truncated && (
                      <p className="text-[11px] text-nx-warning">
                        {t('importer.apkgTruncated', 'Limitado aos primeiros 5.000 cartões por segurança.')}
                      </p>
                    )}
                  </div>
                  <button
                    type="button"
                    data-testid="btn-confirm-apkg"
                    onClick={handleConfirmApkg}
                    className="px-3.5 py-1.5 nx-btn-primary rounded-lg text-xs font-bold cursor-pointer"
                  >
                    {t('importer.insertCards', 'Inserir Flashcards ({count})', { count: apkgStatus.cards.length })}
                  </button>
                </div>
              )}
            </div>
          </div>
        )}

        {/* ABA: NOTAS .MD */}
        {activeTab === 'notes' && (
          <div className="space-y-4">
            <div>
              <h3 className="text-base font-semibold text-nx-bright font-display">{t('importer.mdTitle', 'Importar Arquivos Markdown')}</h3>
              <p className="text-xs text-nx-dim">
                {t('importer.mdSubStart', 'Carregue arquivos')} <code className="text-[var(--nx-secondary)] font-mono">.md</code>{' '}
                {t('importer.mdSubEnd', 'para converter em notas do sistema')}
              </p>
            </div>

            <label
              onDragOver={(e) => {
                e.preventDefault();
                setIsDragging(true);
              }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={(e) => {
                e.preventDefault();
                setIsDragging(false);
                if (e.dataTransfer.files) handleFileUpload(e.dataTransfer.files);
              }}
              className={`flex flex-col items-center justify-center border-2 border-dashed rounded-xl p-8 cursor-pointer transition-all ${
                isDragging
                  ? 'border-[var(--nx-secondary)] bg-[var(--nx-secondary)]/10'
                  : 'border-nx-border hover:border-[var(--nx-accent)] bg-nx-depth'
              }`}
            >
              <UploadCloud className="text-nx-dim mb-2" size={32} />
              <p className="text-sm text-nx-bright font-medium">{t('importer.dropText', 'Arraste seus arquivos .md aqui')}</p>
              <p className="text-xs text-nx-dim mt-1">{t('importer.dropSub', 'ou clique para selecionar do computador')}</p>
              <input
                type="file"
                accept=".md,.markdown"
                multiple
                className="hidden"
                onChange={(e) => e.target.files && handleFileUpload(e.target.files)}
              />
            </label>

            {importedNotes.length > 0 && (
              <div className="space-y-3">
                <div className="max-h-36 overflow-y-auto space-y-1.5 pr-1">
                  {importedNotes.map((note) => (
                    <div
                      key={note.id}
                      className="flex items-center justify-between bg-nx-depth border border-nx-border px-3 py-2 rounded-lg text-xs"
                    >
                      <span className="font-mono truncate max-w-xs text-nx-bright">
                        {note.title}.md
                      </span>
                      <span className="text-nx-dim">{(note.size / 1024).toFixed(1)} KB</span>
                    </div>
                  ))}
                </div>

                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={handleConfirmNotes}
                    className="px-4 py-2 nx-btn-primary rounded-lg font-medium text-sm transition-colors shadow-xs cursor-pointer"
                  >
                    {t('importer.saveNotes', 'Salvar {count} Nota(s)', { count: importedNotes.length })}
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

export default function ImporterModal({
  isOpen = true,
  onClose,
  initialTab = 'notes',
  onImportNotes,
  onImportCards,
}) {
  useEffect(() => {
    if (!isOpen || !onClose) return;
    const handleKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  if (!onClose) {
    return (
      <ContentImporter
        initialTab={initialTab}
        onImportNotes={onImportNotes}
        onImportCards={onImportCards}
      />
    );
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <ContentImporter
        initialTab={initialTab}
        onImportNotes={onImportNotes}
        onImportCards={onImportCards}
        onClose={onClose}
      />
    </div>
  );
}
