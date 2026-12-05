import React, { useState, useEffect, useMemo } from 'react';
import {
  Activity,
  AlertOctagon,
  AlertTriangle,
  Check,
  ChevronDown,
  Copy,
  Download,
  FileJson,
  FileText,
  Search,
  Trash2,
} from 'lucide-react';
import toast from 'react-hot-toast';
import {
  clearErrorHistory,
  collectEnvironmentSnapshot,
  getErrorHistory,
  getErrorStats,
  subscribeErrorHistory,
} from '../../core/errorCenter';
import {
  buildDiagnosticsJson,
  buildDiagnosticsMarkdown,
  buildSingleErrorMarkdown,
  copyTextToClipboard,
  downloadTextFile,
} from '../../core/errorExport';
import { useTranslation } from '../../lib/i18n';

const SEVERITY_BADGES = {
  critical: {
    label: 'Crítico',
    className: 'bg-nx-error/15 text-nx-error border-nx-error/30',
  },
  error: {
    label: 'Erro',
    className: 'bg-nx-error/10 text-nx-error border-nx-error/25',
  },
  warn: {
    label: 'Aviso',
    className: 'bg-nx-warning/15 text-nx-warning border-nx-warning/30',
  },
};

function formatDateTime(iso) {
  if (!iso) return '-';
  try {
    return new Date(iso).toLocaleString('pt-BR', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });
  } catch {
    return iso;
  }
}

export default function DiagnosticsSettings() {
  const { t } = useTranslation();
  const [allEntries, setAllEntries] = useState(() => getErrorHistory());
  const [stats, setStats] = useState(() => getErrorStats());
  const [severityFilter, setSeverityFilter] = useState('all');
  const [moduleFilter, setModuleFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [expandedIds, setExpandedIds] = useState({});
  const [confirmClear, setConfirmClear] = useState(false);
  const [copiedId, setCopiedId] = useState(null);

  useEffect(() => {
    const sync = () => {
      setAllEntries(getErrorHistory());
      setStats(getErrorStats());
    };
    sync();
    return subscribeErrorHistory(sync);
  }, []);

  const availableModules = useMemo(() => {
    const set = new Set(allEntries.map((item) => item.module).filter(Boolean));
    return ['all', ...Array.from(set).sort()];
  }, [allEntries]);

  const filteredEntries = useMemo(() => {
    const q = search.trim().toLowerCase();
    return allEntries.filter((item) => {
      if (severityFilter !== 'all' && item.severity !== severityFilter) return false;
      if (moduleFilter !== 'all' && item.module !== moduleFilter) return false;
      if (!q) return true;
      const haystack = [
        item.title,
        item.message,
        item.cause,
        item.consequence,
        item.module,
        item.code,
        item.route,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [allEntries, severityFilter, moduleFilter, search]);

  const toggleExpand = (id) => {
    setExpandedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const handleExportJson = () => {
    const env = collectEnvironmentSnapshot();
    const content = buildDiagnosticsJson(filteredEntries, stats, env);
    const stamp = new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-');
    downloadTextFile(content, `nexomente-diagnostico-${stamp}.json`, 'application/json;charset=utf-8');
    toast.success('Histórico exportado em JSON');
  };

  const handleExportMarkdown = () => {
    const env = collectEnvironmentSnapshot();
    const content = buildDiagnosticsMarkdown(filteredEntries, stats, env);
    const stamp = new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-');
    downloadTextFile(content, `nexomente-diagnostico-${stamp}.md`, 'text/markdown;charset=utf-8');
    toast.success('Relatório exportado em Markdown');
  };

  const handleCopySummary = async () => {
    const env = collectEnvironmentSnapshot();
    const content = buildDiagnosticsMarkdown(filteredEntries, stats, env);
    const ok = await copyTextToClipboard(content);
    if (ok) {
      toast.success('Diagnóstico copiado para a área de transferência');
    } else {
      toast.error('Não foi possível copiar automaticamente');
    }
  };

  const handleCopySingle = async (entry) => {
    const ok = await copyTextToClipboard(buildSingleErrorMarkdown(entry));
    if (ok) {
      setCopiedId(entry.id);
      toast.success('Ocorrência copiada');
      setTimeout(() => setCopiedId((curr) => (curr === entry.id ? null : curr)), 2000);
    }
  };

  const handleConfirmClear = () => {
    clearErrorHistory();
    setConfirmClear(false);
    toast.success('Histórico de erros limpo');
  };

  return (
    <div data-testid="diagnostics-settings-panel" className="space-y-4">
      {/* Resumo compacto */}
      <div className="grid grid-cols-3 gap-2.5">
        <div className="p-3 rounded-xl bg-nx-depth/60 border border-nx-border">
          <span className="text-[11px] text-nx-dim block">Total registrado</span>
          <strong data-testid="diagnostics-stat-total" className="text-lg font-bold text-nx-bright">
            {stats.total}
          </strong>
        </div>
        <div className="p-3 rounded-xl bg-nx-depth/60 border border-nx-border">
          <span className="text-[11px] text-nx-dim flex items-center gap-1">
            <AlertOctagon size={12} className="text-nx-error" /> Erros & Críticos
          </span>
          <strong data-testid="diagnostics-stat-errors" className="text-lg font-bold text-nx-error">
            {stats.critical + stats.error}
          </strong>
        </div>
        <div className="p-3 rounded-xl bg-nx-depth/60 border border-nx-border">
          <span className="text-[11px] text-nx-dim flex items-center gap-1">
            <AlertTriangle size={12} className="text-nx-warning" /> Avisos / Fallbacks
          </span>
          <strong data-testid="diagnostics-stat-warns" className="text-lg font-bold text-nx-warning">
            {stats.warn}
          </strong>
        </div>
      </div>

      {/* Barra de ações de exportação e limpeza */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            data-testid="export-diagnostics-json"
            onClick={handleExportJson}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-nx-primary text-white text-xs font-semibold hover:bg-nx-primary-hover transition-colors cursor-pointer"
          >
            <FileJson size={14} /> {t('settings.diagnostics.exportJson', 'Exportar JSON')}
          </button>
          <button
            type="button"
            data-testid="export-diagnostics-md"
            onClick={handleExportMarkdown}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-nx-depth border border-nx-border text-nx-bright text-xs font-semibold hover:border-nx-primary/50 transition-colors cursor-pointer"
          >
            <FileText size={14} /> {t('settings.diagnostics.exportMd', 'Exportar Relatório (.md)')}
          </button>
          <button
            type="button"
            data-testid="copy-diagnostics"
            onClick={handleCopySummary}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-nx-depth border border-nx-border text-nx-bright text-xs font-semibold hover:border-nx-primary/50 transition-colors cursor-pointer"
          >
            <Copy size={14} /> {t('settings.diagnostics.copySummary', 'Copiar Resumo')}
          </button>
        </div>

        {allEntries.length > 0 && !confirmClear && (
          <button
            type="button"
            data-testid="clear-diagnostics"
            onClick={() => setConfirmClear(true)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-nx-error/10 border border-nx-error/30 text-nx-error text-xs font-semibold hover:bg-nx-error/20 transition-colors cursor-pointer"
          >
            <Trash2 size={14} /> {t('settings.diagnostics.clear', 'Limpar Histórico')}
          </button>
        )}

        {confirmClear && (
          <div className="inline-flex items-center gap-2 bg-nx-error/10 border border-nx-error/30 rounded-xl px-2.5 py-1">
            <span className="text-[11px] font-medium text-nx-error">Apagar registros?</span>
            <button
              type="button"
              data-testid="confirm-clear-diagnostics"
              onClick={handleConfirmClear}
              className="px-2 py-0.5 rounded-lg bg-nx-error text-white text-[11px] font-bold cursor-pointer"
            >
              Confirmar
            </button>
            <button
              type="button"
              onClick={() => setConfirmClear(false)}
              className="px-2 py-0.5 rounded-lg bg-nx-surface border border-nx-border text-nx-dim text-[11px] cursor-pointer"
            >
              Cancelar
            </button>
          </div>
        )}
      </div>

      {/* Filtros & Busca */}
      <div className="flex flex-col sm:flex-row gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          {[
            { id: 'all', label: 'Todos' },
            { id: 'critical', label: 'Críticos' },
            { id: 'error', label: 'Erros' },
            { id: 'warn', label: 'Avisos' },
          ].map((sev) => (
            <button
              key={sev.id}
              type="button"
              data-testid={`filter-severity-${sev.id}`}
              onClick={() => setSeverityFilter(sev.id)}
              className={`px-2.5 py-1.5 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
                severityFilter === sev.id
                  ? 'bg-nx-primary text-white border-nx-primary'
                  : 'bg-nx-depth/50 text-nx-dim border-nx-border hover:text-nx-bright'
              }`}
            >
              {sev.label}
            </button>
          ))}
        </div>

        <select
          aria-label="Filtrar por módulo"
          data-testid="filter-module-select"
          value={moduleFilter}
          onChange={(e) => setModuleFilter(e.target.value)}
          className="bg-nx-depth border border-nx-border rounded-xl px-2.5 py-1.5 text-xs text-nx-bright focus:border-nx-primary focus:outline-none"
        >
          {availableModules.map((mod) => (
            <option key={mod} value={mod}>
              {mod === 'all' ? 'Todos os módulos' : mod}
            </option>
          ))}
        </select>

        <div className="relative flex-1 min-w-[160px]">
          <Search size={13} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-nx-dim pointer-events-none" />
          <input
            type="text"
            aria-label="Buscar no histórico de erros"
            data-testid="diagnostics-search-input"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar causa, código, módulo..."
            className="w-full bg-nx-depth border border-nx-border rounded-xl pl-8 pr-3 py-1.5 text-xs text-nx-bright focus:border-nx-primary focus:outline-none"
          />
        </div>
      </div>

      {/* Lista de Ocorrências */}
      {allEntries.length === 0 ? (
        <div
          data-testid="diagnostics-empty-state"
          className="p-6 rounded-xl bg-nx-depth/40 border border-dashed border-nx-border text-center space-y-1.5"
        >
          <Activity size={22} className="mx-auto text-nx-dim" />
          <p className="text-xs font-semibold text-nx-bright">
            {t('settings.diagnostics.empty', 'Nenhum erro ou aviso registrado até o momento.')}
          </p>
          <p className="text-[11px] text-nx-dim">
            Qualquer falha ou fallback automático será registrado aqui com causa, consequência e contexto para exportação.
          </p>
        </div>
      ) : filteredEntries.length === 0 ? (
        <div className="p-5 rounded-xl bg-nx-depth/40 border border-nx-border text-center text-xs text-nx-dim">
          {t('settings.diagnostics.emptyFiltered', 'Nenhum registro encontrado para os filtros aplicados.')}
        </div>
      ) : (
        <div className="space-y-2.5 max-h-[420px] overflow-y-auto pr-1 scrollbar-thin">
          {filteredEntries.map((entry) => {
            const badge = SEVERITY_BADGES[entry.severity] || SEVERITY_BADGES.error;
            const isExpanded = Boolean(expandedIds[entry.id]);

            return (
              <article
                key={entry.id}
                data-testid={`diagnostic-entry-${entry.id}`}
                className="rounded-xl bg-nx-depth/50 border border-nx-border overflow-hidden"
              >
                <button
                  type="button"
                  aria-expanded={isExpanded}
                  onClick={() => toggleExpand(entry.id)}
                  className="w-full p-3 text-left flex items-start justify-between gap-3 hover:bg-nx-overlay/40 transition-colors cursor-pointer"
                >
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className={`px-2 py-0.5 rounded-md border text-[10px] font-bold uppercase ${badge.className}`}>
                        {badge.label}
                      </span>
                      <span className="px-2 py-0.5 rounded-md bg-nx-surface border border-nx-border text-[10px] font-mono text-nx-dim">
                        {entry.module}
                      </span>
                      <span className="text-[10px] font-mono text-nx-dim">{entry.code}</span>
                      {entry.occurrences > 1 && (
                        <span className="px-1.5 py-0.5 rounded-md bg-nx-primary/15 text-nx-primary text-[10px] font-bold">
                          ×{entry.occurrences}
                        </span>
                      )}
                    </div>
                    <h4 className="text-xs font-bold text-nx-bright leading-snug">{entry.title}</h4>
                    <p className="text-[11px] text-nx-dim leading-snug">
                      <strong className="text-nx-bright">Consequência:</strong> {entry.consequence}
                    </p>
                  </div>

                  <div className="flex flex-col items-end gap-1 shrink-0">
                    <time
                      dateTime={entry.lastSeenAt || entry.timestamp}
                      title={entry.timestamp}
                      className="text-[10px] font-mono text-nx-dim"
                    >
                      {formatDateTime(entry.lastSeenAt || entry.timestamp)}
                    </time>
                    <ChevronDown
                      size={15}
                      className={`text-nx-dim transition-transform ${isExpanded ? 'rotate-180 text-nx-primary' : ''}`}
                    />
                  </div>
                </button>

                {isExpanded && (
                  <div className="px-3 pb-3 pt-2 border-t border-nx-border bg-nx-void/40 space-y-2 text-[11px]">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                      <div>
                        <span className="font-bold text-nx-bright block">O quê (Mensagem):</span>
                        <p className="text-nx-dim break-words">{entry.message}</p>
                      </div>
                      <div>
                        <span className="font-bold text-nx-bright block">Por quê (Causa):</span>
                        <p className="text-nx-dim break-words">{entry.cause}</p>
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-x-4 gap-y-1 text-[10.5px] text-nx-dim">
                      <span><strong>Origem:</strong> {entry.source}</span>
                      {entry.route && <span><strong>Tela:</strong> {entry.route}</span>}
                      {entry.action && <span><strong>Ação:</strong> {entry.action}</span>}
                      {entry.environment?.runtime && <span><strong>Ambiente:</strong> {entry.environment.runtime}</span>}
                    </div>

                    {Array.isArray(entry.breadcrumbs) && entry.breadcrumbs.length > 0 && (
                      <div>
                        <span className="font-bold text-nx-bright block mb-1">Trilha recente antes do erro:</span>
                        <ul className="space-y-0.5 pl-3 list-disc text-nx-dim">
                          {entry.breadcrumbs.slice(-5).map((crumb, idx) => (
                            <li key={`${entry.id}-crumb-${idx}`}>
                              <span className="font-mono text-[10px]">[{crumb.category}]</span> {crumb.message}
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}

                    {(entry.stack || entry.componentStack) && (
                      <pre className="p-2 rounded-lg bg-nx-void border border-nx-border text-[10px] font-mono text-nx-dim overflow-x-auto max-h-36 whitespace-pre-wrap break-words">
                        {entry.stack || entry.componentStack}
                      </pre>
                    )}

                    <div className="flex justify-end pt-1">
                      <button
                        type="button"
                        onClick={() => handleCopySingle(entry)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-nx-surface border border-nx-border text-[11px] font-medium text-nx-bright hover:border-nx-primary/50 cursor-pointer"
                      >
                        {copiedId === entry.id ? <Check size={12} className="text-nx-success" /> : <Download size={12} />}
                        {copiedId === entry.id ? 'Copiado' : 'Copiar este erro'}
                      </button>
                    </div>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}

      <p className="text-[10.5px] text-nx-dim">
        Segredos (chaves de API, tokens Bearer) e caminhos pessoais são ocultados automaticamente antes da gravação e exportação. Retenção local: até 500 registros ou 30 dias.
      </p>
    </div>
  );
}
