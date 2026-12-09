/**
 * Utilitários de formatação, download e cópia de relatórios diagnósticos (E14).
 */
import { redactSensitiveText } from './errorSanitizer.js';

export const DIAGNOSTICS_SCHEMA_VERSION = '1.0.0';

function safeString(val, max = 4000) {
  return redactSensitiveText(val ?? '', max);
}

/**
 * Gera payload JSON estruturado pronto para investigação técnica.
 */
export function buildDiagnosticsJson(entries = [], stats = {}, environment = {}) {
  const payload = {
    schemaVersion: DIAGNOSTICS_SCHEMA_VERSION,
    exportedAt: new Date().toISOString(),
    summary: {
      total: stats.total ?? entries.length,
      critical: stats.critical ?? 0,
      error: stats.error ?? 0,
      warn: stats.warn ?? 0,
      byModule: stats.byModule ?? {},
    },
    environment,
    entries,
  };
  return JSON.stringify(payload, null, 2);
}

/**
 * Formata uma única ocorrência de erro em Markdown legível.
 */
export function buildSingleErrorMarkdown(entry) {
  if (!entry) return '';
  const lines = [
    `### [${String(entry.severity || 'error').toUpperCase()}] ${safeString(entry.title || entry.message, 300)}`,
    `- **ID:** \`${entry.id || '-'}\` | **Código:** \`${entry.code || 'ERR_UNKNOWN'}\``,
    `- **Quando:** ${entry.timestamp || '-'}${entry.lastSeenAt && entry.lastSeenAt !== entry.timestamp ? ` (última ocorrência: ${entry.lastSeenAt})` : ''}`,
    `- **Ocorrências:** ${entry.occurrences || 1}`,
    `- **Módulo / Origem:** \`${entry.module || 'app'}\` (${entry.source || 'renderer'})${entry.route ? ` | **Tela:** \`${entry.route}\`` : ''}`,
    `- **O quê (Mensagem):** ${safeString(entry.message, 1000)}`,
    `- **Por quê (Causa):** ${safeString(entry.cause || 'Causa não especificada pelo módulo.', 1000)}`,
    `- **Consequência:** ${safeString(entry.consequence || 'Pode impactar a operação atual.', 1000)}`,
  ];

  if (entry.action) {
    lines.push(`- **Ação:** ${safeString(entry.action, 300)}`);
  }

  if (Array.isArray(entry.breadcrumbs) && entry.breadcrumbs.length > 0) {
    lines.push('- **Trilha recente (Breadcrumbs):**');
    for (const crumb of entry.breadcrumbs) {
      lines.push(`  - \`${crumb.ts || '-'}\` [${crumb.category || 'app'}] ${safeString(crumb.message, 300)}`);
    }
  }

  if (entry.stack) {
    lines.push('', '<details><summary>Stack Trace</summary>', '', '```text', safeString(entry.stack, 4000), '```', '</details>');
  }

  if (entry.componentStack) {
    lines.push('', '<details><summary>React Component Stack</summary>', '', '```text', safeString(entry.componentStack, 4000), '```', '</details>');
  }

  return lines.join('\n');
}

/**
 * Gera relatório Markdown completo com resumo executivo e ocorrências ordenadas.
 */
export function buildDiagnosticsMarkdown(entries = [], stats = {}, environment = {}) {
  const exportedAt = new Date().toISOString();
  const header = [
    '# Relatório de Diagnóstico — NexoMente',
    '',
    `- **Exportado em:** ${exportedAt}`,
    `- **Versão do Schema:** ${DIAGNOSTICS_SCHEMA_VERSION}`,
    `- **Ambiente:** ${environment.runtime || 'web'} | versão ${environment.appVersion || '1.1.2'} | tema \`${environment.theme || '-'}\` | idioma \`${environment.locale || '-'}\` | provedor IA \`${environment.aiProvider || '-'}\``,
    `- **Resumo:** ${stats.total ?? entries.length} registro(s) — ${stats.critical ?? 0} crítico(s), ${stats.error ?? 0} erro(s), ${stats.warn ?? 0} aviso(s)`,
    '',
    '---',
    '',
  ];

  if (!entries.length) {
    header.push('_Nenhum erro ou aviso registrado até o momento._');
    return header.join('\n');
  }

  const body = entries.map((entry) => buildSingleErrorMarkdown(entry)).join('\n\n---\n\n');
  return `${header.join('\n')}${body}\n`;
}

/**
 * Dispara download de arquivo de texto no navegador.
 */
export function downloadTextFile(content, filename, mimeType = 'text/plain;charset=utf-8') {
  if (typeof document === 'undefined' || typeof Blob === 'undefined') return false;
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.style.display = 'none';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => {
    try {
      URL.revokeObjectURL(url);
    } catch { /* ignore */ }
  }, 500);
  return true;
}

/**
 * Copia texto para a área de transferência com fallback seguro para ambientes sem Clipboard API.
 */
export async function copyTextToClipboard(text) {
  try {
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch { /* fallback abaixo */ }

  if (typeof document === 'undefined') return false;
  try {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.setAttribute('readonly', '');
    textarea.style.position = 'fixed';
    textarea.style.opacity = '0';
    document.body.appendChild(textarea);
    textarea.select();
    const ok = typeof document.execCommand === 'function' ? document.execCommand('copy') : false;
    document.body.removeChild(textarea);
    return Boolean(ok);
  } catch {
    return false;
  }
}
