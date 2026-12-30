/**
 * markdownExport.js — Exportação em lote do Vault para Markdown (.md em .zip) (E26 / RF-E26-02).
 *
 * Preserva [[wikilinks]], estrutura de pastas sanitizada e metadados em frontmatter YAML seguro.
 * Zero dependências externas (utiliza zipCodec.js).
 */

import { createZipArchive } from './zipCodec.js';

const WINDOWS_RESERVED = /^(con|prn|aux|nul|com[1-9]|lpt[1-9])$/i;

function decodeHtmlEntities(text) {
  return String(text || '')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&amp;/gi, '&');
}

function stripTags(html) {
  return String(html || '').replace(/<[^>]+>/g, '');
}

/**
 * Converte HTML do TipTap para Markdown limpo preservando [[wikilinks]].
 */
export function htmlToMarkdown(html = '') {
  const raw = String(html || '').replace(/\r\n/g, '\n');
  if (!raw.trim()) return '';

  // Se já for texto/markdown puro sem tags HTML comuns, preserva como está
  if (!/<\/?[a-z][\s\S]*>/i.test(raw)) {
    return raw.trim();
  }

  let md = raw;

  // Blocos de código <pre><code>...</code></pre>
  md = md.replace(/<pre[^>]*>\s*<code[^>]*>([\s\S]*?)<\/code>\s*<\/pre>/gi, (_m, code) => {
    const clean = decodeHtmlEntities(stripTags(code)).replace(/\n$/, '');
    return `\n\n\`\`\`\n${clean}\n\`\`\`\n\n`;
  });

  // Títulos h1..h6
  for (let level = 6; level >= 1; level -= 1) {
    const re = new RegExp(`<h${level}[^>]*>([\\s\\S]*?)<\\/h${level}>`, 'gi');
    const prefix = '#'.repeat(level);
    md = md.replace(re, (_m, inner) => `\n\n${prefix} ${decodeHtmlEntities(stripTags(inner)).trim()}\n\n`);
  }

  // Citações
  md = md.replace(/<blockquote[^>]*>([\s\S]*?)<\/blockquote>/gi, (_m, inner) => {
    const clean = decodeHtmlEntities(stripTags(inner.replace(/<\/?p[^>]*>/gi, '\n'))).trim();
    const quoted = clean
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean)
      .map((line) => `> ${line}`)
      .join('\n');
    return quoted ? `\n\n${quoted}\n\n` : '';
  });

  // Listas ordenadas e não ordenadas
  md = md.replace(/<ol[^>]*>([\s\S]*?)<\/ol>/gi, (_m, body) => {
    let idx = 0;
    const items = body.replace(/<li[^>]*>([\s\S]*?)<\/li>/gi, (_lm, li) => {
      idx += 1;
      const text = decodeHtmlEntities(stripTags(li.replace(/<\/?p[^>]*>/gi, ''))).trim();
      return `${idx}. ${text}\n`;
    });
    return `\n\n${items.trimEnd()}\n\n`;
  });

  md = md.replace(/<ul[^>]*>([\s\S]*?)<\/ul>/gi, (_m, body) => {
    const items = body.replace(/<li[^>]*>([\s\S]*?)<\/li>/gi, (_lm, li) => {
      const text = decodeHtmlEntities(stripTags(li.replace(/<\/?p[^>]*>/gi, ''))).trim();
      return `- ${text}\n`;
    });
    return `\n\n${items.trimEnd()}\n\n`;
  });

  // Links <a href="...">texto</a>
  md = md.replace(/<a[^>]*href=["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi, (_m, href, inner) => {
    const label = decodeHtmlEntities(stripTags(inner)).trim();
    return label ? `[${label}](${href})` : href;
  });

  // Formatação inline
  md = md.replace(/<(strong|b)[^>]*>([\s\S]*?)<\/\1>/gi, '**$2**');
  md = md.replace(/<(em|i)[^>]*>([\s\S]*?)<\/\1>/gi, '*$2*');
  md = md.replace(/<code[^>]*>([\s\S]*?)<\/code>/gi, (_m, inner) => `\`${decodeHtmlEntities(inner)}\``);
  md = md.replace(/<mark[^>]*>([\s\S]*?)<\/mark>/gi, '==$1==');

  // Quebras e parágrafos
  md = md.replace(/<hr\s*\/?>/gi, '\n\n---\n\n');
  md = md.replace(/<br\s*\/?>/gi, '\n');
  md = md.replace(/<\/p>/gi, '\n\n');
  md = md.replace(/<p[^>]*>/gi, '');
  md = md.replace(/<\/div>/gi, '\n');
  md = md.replace(/<div[^>]*>/gi, '');

  // Remove tags residuais e decodifica entidades
  md = decodeHtmlEntities(stripTags(md));

  // Normaliza linhas em branco mantendo [[wikilinks]] intactos
  return md
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

/**
 * Sanitiza um segmento de nome de arquivo/pasta contra path traversal e caracteres inválidos.
 */
export function sanitizeFileSegment(rawName, fallback = 'nota') {
  const cleaned = String(rawName || '')
    .normalize('NFKC')
    .split('')
    .filter((ch) => {
      const code = ch.charCodeAt(0);
      if (code < 32 || code === 127) return false;
      return !'<>:"/\\|?*'.includes(ch);
    })
    .join('')
    .replace(/\.\.+/g, '.')
    .replace(/^\.+|\.+$/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 80);

  if (!cleaned || WINDOWS_RESERVED.test(cleaned)) {
    return fallback;
  }
  return cleaned;
}

/**
 * Constrói o conteúdo Markdown de uma nota com frontmatter YAML seguro.
 */
export function buildNoteMarkdown(note = {}, folderName = '') {
  const tags = Array.isArray(note.tags)
    ? note.tags.map((t) => String(t))
    : [];

  const frontmatter = [
    '---',
    `titulo: ${JSON.stringify(String(note.titulo || 'Sem título'))}`,
    `tipo: ${JSON.stringify(String(note.tipo || 'nota'))}`,
    folderName ? `pasta: ${JSON.stringify(String(folderName))}` : null,
    `tags: ${JSON.stringify(tags)}`,
    note.criado_em ? `criado_em: ${JSON.stringify(String(note.criado_em))}` : null,
    note.atualizado_em ? `atualizado_em: ${JSON.stringify(String(note.atualizado_em))}` : null,
    '---',
  ]
    .filter(Boolean)
    .join('\n');

  const body = htmlToMarkdown(note.conteudo || '');
  return `${frontmatter}\n\n${body}\n`;
}

/**
 * Empacota todo o Vault (notas + pastas) em um arquivo ZIP contendo .md compatíveis com Obsidian/Logseq.
 */
export function buildVaultMarkdownZip({ notas = [], pastas = [], now = new Date() } = {}) {
  const activeNotes = (notas || []).filter(
    (n) => n && !['deletado', 'lixeira'].includes(n.status)
  );
  const folderMap = new Map();
  for (const p of pastas || []) {
    if (p?.id && p.id !== 'pasta_raiz') {
      folderMap.set(p.id, sanitizeFileSegment(p.nome, 'pasta'));
    }
  }

  const usedPaths = new Set();
  const entries = [];
  const indexLines = [
    '# NexoMente — Exportação do Vault em Markdown',
    '',
    `- Exportado em: ${now.toISOString()}`,
    `- Total de notas: ${activeNotes.length}`,
    '',
    '## Notas',
    '',
  ];

  for (const note of activeNotes) {
    const folderSlug = note.pasta_id && folderMap.has(note.pasta_id)
      ? folderMap.get(note.pasta_id)
      : '';
    const baseName = sanitizeFileSegment(note.titulo, 'nota');
    let candidate = folderSlug ? `${folderSlug}/${baseName}.md` : `${baseName}.md`;
    let suffix = 2;

    while (usedPaths.has(candidate.toLowerCase())) {
      candidate = folderSlug
        ? `${folderSlug}/${baseName}-${suffix}.md`
        : `${baseName}-${suffix}.md`;
      suffix += 1;
    }

    usedPaths.add(candidate.toLowerCase());
    entries.push({
      name: candidate,
      data: buildNoteMarkdown(note, folderSlug),
    });
    indexLines.push(`- [[${note.titulo || baseName}]] (\`${candidate}\`)`);
  }

  entries.unshift({
    name: 'README.md',
    data: `${indexLines.join('\n')}\n`,
  });

  const dateStamp = now.toISOString().slice(0, 10);
  const filename = `nexomente-vault-${dateStamp}.zip`;
  const bytes = createZipArchive(entries, { now });

  return {
    bytes,
    fileCount: activeNotes.length,
    filename,
    paths: entries.map((e) => e.name),
  };
}

/**
 * Dispara o download do ZIP de notas Markdown no navegador/Electron.
 */
export function downloadVaultMarkdownZip({ notas = [], pastas = [] } = {}) {
  const result = buildVaultMarkdownZip({ notas, pastas });
  if (typeof document !== 'undefined' && typeof URL !== 'undefined' && typeof Blob !== 'undefined') {
    const blob = new Blob([result.bytes], { type: 'application/zip' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = result.filename;
    a.click();
    URL.revokeObjectURL(url);
  }
  return result;
}
