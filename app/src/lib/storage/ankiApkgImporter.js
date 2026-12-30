/**
 * ankiApkgImporter.js — Importador client-side de baralhos Anki (.apkg) (E26 / RF-E26-03).
 *
 * - Prioriza collection.anki21 sobre collection.anki2.
 * - Detecta collection.anki21b (zstd) com mensagem clara para exportar no formato compatível.
 * - Sanitiza HTML de campos contra XSS (DOMPurify quando disponível + fallback seguro).
 * - Preserva sintaxe Cloze ({{c1::...}}) e ignora mídia [sound:...].
 */

import DOMPurify from 'dompurify';
import { extractZipEntries } from './zipCodec.js';

export const MAX_APKG_CARDS = 5000;
const FIELD_SEPARATOR = '\x1f';

function decodeEntities(text) {
  return String(text || '')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&amp;/gi, '&');
}

/**
 * Sanitiza HTML de um campo Anki e converte para texto limpo seguro.
 */
export function cleanAnkiFieldHtml(raw = '') {
  let str = String(raw ?? '');
  if (!str) return '';

  // Remove referências de mídia que não existem no Vault
  str = str.replace(/\[sound:[^\]]+\]/gi, '');

  // Converte quebras HTML semânticas antes de remover tags
  str = str
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(div|p|li|tr|h[1-6])>/gi, '\n');

  // Remove completamente blocos script/style mesmo antes do DOMPurify (garantia em Node sem DOM)
  str = str.replace(/<(script|style)[^>]*>[\s\S]*?<\/\1>/gi, '');

  if (typeof DOMPurify?.sanitize === 'function') {
    str = DOMPurify.sanitize(str, { ALLOWED_TAGS: [], ALLOWED_ATTR: [] });
  } else {
    str = str.replace(/<[^>]+>/g, '');
  }

  return decodeEntities(str)
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function safeJsonParse(raw, fallback = {}) {
  try {
    const parsed = JSON.parse(String(raw || '{}'));
    return parsed && typeof parsed === 'object' ? parsed : fallback;
  } catch {
    return fallback;
  }
}

async function resolveInitSqlJs(providedFn) {
  if (typeof providedFn === 'function') return providedFn;
  if (typeof window !== 'undefined' && typeof window.initSqlJs === 'function') {
    return () => window.initSqlJs({ locateFile: (file) => `./${file}` });
  }
  const mod = await import('sql.js');
  const fn = mod.default || mod;
  return () => fn();
}

/**
 * Faz o parse de um arquivo .apkg em memória (ArrayBuffer ou Uint8Array).
 */
export async function parseAnkiApkg(
  arrayBuffer,
  { initSqlJsFn = null, maxCards = MAX_APKG_CARDS } = {}
) {
  const bytes = arrayBuffer instanceof Uint8Array ? arrayBuffer : new Uint8Array(arrayBuffer);
  const entries = await extractZipEntries(bytes, {
    filter: (name) =>
      name === 'collection.anki21' ||
      name === 'collection.anki2' ||
      name === 'collection.anki21b',
  });

  const anki21 = entries.get('collection.anki21');
  const anki2 = entries.get('collection.anki2');
  const anki21b = entries.get('collection.anki21b');

  if (!anki21 && !anki2) {
    if (anki21b) {
      throw new Error(
        'Formato .apkg moderno (collection.anki21b / zstd) não suportado diretamente. No Anki, exporte marcando a opção "Suporte para versões antigas do Anki".'
      );
    }
    throw new Error('Arquivo .apkg inválido: coleção SQLite (collection.anki21/anki2) não encontrada.');
  }

  const dbBytes = anki21 || anki2;
  const initFn = await resolveInitSqlJs(initSqlJsFn);
  const SQL = await initFn();
  const db = new SQL.Database(dbBytes);

  try {
    let decksMap = {};
    let modelsMap = {};

    try {
      const colRes = db.exec('SELECT decks, models FROM col LIMIT 1');
      if (colRes?.[0]?.values?.[0]) {
        decksMap = safeJsonParse(colRes[0].values[0][0], {});
        modelsMap = safeJsonParse(colRes[0].values[0][1], {});
      }
    } catch {
      // Schemas mínimos podem não ter JSON em decks/models
    }

    const queryLimit = Math.max(1, Number(maxCards) || MAX_APKG_CARDS) + 1;
    const rowsRes = db.exec(
      `SELECT n.id, n.mid, n.flds, n.tags, c.did, c.ord
       FROM cards c
       JOIN notes n ON c.nid = n.id
       LIMIT ${queryLimit}`
    );

    const rows = rowsRes?.[0]?.values || [];
    const truncated = rows.length > maxCards;
    const slice = truncated ? rows.slice(0, maxCards) : rows;

    const seenNoteOrd = new Set();
    const deckNamesSet = new Set();
    const cards = [];
    let skipped = 0;

    for (const row of slice) {
      const [nid, mid, fldsRaw, tagsRaw, did, ord] = row;
      const dedupeKey = `${nid}:${ord}`;
      if (seenNoteOrd.has(dedupeKey)) {
        skipped += 1;
        continue;
      }
      seenNoteOrd.add(dedupeKey);

      const model = modelsMap[String(mid)] || {};
      const deckObj = decksMap[String(did)] || {};
      const deckName = cleanAnkiFieldHtml(deckObj.name || 'Anki') || 'Anki';

      const parts = String(fldsRaw || '').split(FIELD_SEPARATOR).map(cleanAnkiFieldHtml);
      const isCloze =
        Number(model.type) === 1 || /\{\{c\d+::/.test(parts[0] || '');

      let front = parts[0] || '';
      let back = '';

      if (isCloze) {
        back = parts.slice(1).filter(Boolean).join('\n\n') || front.replace(/\{\{c\d+::([^}:]+)(?:::[^}]*)?\}\}/g, '$1');
      } else {
        back = parts.slice(1).filter(Boolean).join('\n\n');
      }

      if (!front || !back) {
        skipped += 1;
        continue;
      }

      const tags = String(tagsRaw || '')
        .trim()
        .split(/\s+/)
        .filter(Boolean);

      deckNamesSet.add(deckName);
      cards.push({ front, back, deck: deckName, tags });
    }

    return {
      cards,
      decks: Array.from(deckNamesSet),
      truncated,
      skipped,
    };
  } finally {
    db.close?.();
  }
}
