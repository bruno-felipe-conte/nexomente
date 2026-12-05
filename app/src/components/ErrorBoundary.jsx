import { log } from '../core/log.js';
import { reportError } from '../core/errorCenter.js';
import { buildSingleErrorMarkdown, copyTextToClipboard } from '../core/errorExport.js';
import { useUIStore } from '../store/useUIStore.jsx';
import { Component } from 'react';
import * as Sentry from '@sentry/react';
import PropTypes from 'prop-types';
import { AlertTriangle, RotateCcw, Home, Terminal, Copy, Check, Activity } from 'lucide-react';

class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null, errorInfo: null, recordedEntry: null, copied: false };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }

  componentDidCatch(error, errorInfo) {
    log.error(`── [ErrorBoundary:${this.props.context || 'App'}] CRITICAL ERROR ──`);
    log.error("Error:", error);
    log.error("Stack:", errorInfo.componentStack);

    const recordedEntry = reportError({
      error,
      severity: 'critical',
      module: 'ui',
      code: 'ERR_REACT_BOUNDARY',
      title: `Falha de renderização em ${this.props.context || 'App'}`,
      message: error?.message || 'Erro de renderização no componente',
      cause: error?.message || 'Exceção inesperada durante a renderização React.',
      consequence: 'Este módulo foi isolado pelo ErrorBoundary para proteger o restante da sessão.',
      action: `Renderização da tela/contexto "${this.props.context || 'App'}"`,
      componentStack: errorInfo?.componentStack || '',
      silent: true,
    });
    
    if (import.meta.env.VITE_SENTRY_DSN) {
      Sentry.captureException(error, {
        tags: { context: this.props.context || 'App' },
        extra: { componentStack: errorInfo.componentStack }
      });
    }
    
    this.setState({ errorInfo, recordedEntry });
  }

  handleReset = () => {
    this.setState({ hasError: false, error: null, errorInfo: null, recordedEntry: null, copied: false });
  };

  handleCopyReport = async () => {
    const entry = this.state.recordedEntry || {
      id: 'boundary-crash',
      severity: 'critical',
      module: 'ui',
      code: 'ERR_REACT_BOUNDARY',
      timestamp: new Date().toISOString(),
      title: `Falha de renderização em ${this.props.context || 'App'}`,
      message: this.state.error?.message || String(this.state.error || ''),
      cause: this.state.error?.message || '',
      consequence: 'Módulo isolado para proteger o restante do app.',
      stack: this.state.error?.stack || '',
      componentStack: this.state.errorInfo?.componentStack || '',
    };
    const ok = await copyTextToClipboard(buildSingleErrorMarkdown(entry));
    if (ok) {
      this.setState({ copied: true });
      setTimeout(() => this.setState({ copied: false }), 2500);
    }
  };

  handleOpenDiagnostics = () => {
    this.handleReset();
    try {
      useUIStore.getState().openDiagnostics?.();
    } catch { /* ignore */ }
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-[400px] flex items-center justify-center p-6 text-nx-bright font-ui w-full h-full">
          <div className="max-w-xl w-full nx-panel p-10 border-nx-error/30 bg-nx-error/5 space-y-8 text-center shadow-glow-error">
            <div className="w-20 h-20 bg-nx-error/20 rounded-full flex items-center justify-center mx-auto text-nx-error animate-pulse">
              <AlertTriangle size={40} />
            </div>
            
            <div className="space-y-2">
              <h2 className="text-nx-2xl font-display font-black tracking-tight uppercase">Falha na Matriz</h2>
              <p className="text-nx-dim text-nx-md">
                Ocorreu um erro crítico em <span className="text-nx-error font-mono font-bold">"{this.props.context || 'App'}"</span>.
              </p>
            </div>

            {this.state.error && (
              <div className="bg-nx-void/80 border border-nx-error/20 rounded-nx-md p-6 text-left overflow-hidden group">
                <div className="flex items-center gap-2 mb-3 text-nx-error opacity-70">
                  <Terminal size={14} />
                  <p className="text-[10px] font-mono font-black uppercase tracking-widest">Stack Trace Diagnostic</p>
                </div>
                <div className="overflow-auto max-h-40 custom-scrollbar">
                  <code className="text-nx-bright/80 text-[10px] whitespace-pre-wrap font-mono leading-relaxed">
                    {this.state.error.toString()}
                    {this.state.errorInfo?.componentStack}
                  </code>
                </div>
              </div>
            )}

            <div className="flex flex-col sm:flex-row gap-3 justify-center">
              <button 
                onClick={this.handleReset}
                className="flex-1 flex items-center justify-center gap-2 px-6 py-3.5 bg-nx-primary text-white rounded-nx-sm font-mono font-bold text-xs hover:scale-105 transition-all shadow-lg cursor-pointer"
              >
                <RotateCcw size={16} /> Restaurar Módulo
              </button>
              <button 
                onClick={() => window.location.reload()}
                className="flex-1 flex items-center justify-center gap-2 px-6 py-3.5 bg-nx-surface border border-nx-border text-nx-bright rounded-nx-sm font-mono font-bold text-xs hover:bg-nx-void transition-all cursor-pointer"
              >
                <Home size={16} /> Recarregar App
              </button>
            </div>

            <div className="flex flex-wrap gap-3 justify-center pt-1">
              <button
                type="button"
                data-testid="boundary-copy-report"
                onClick={this.handleCopyReport}
                className="flex items-center justify-center gap-2 px-4 py-2 bg-nx-surface border border-nx-border text-nx-dim hover:text-nx-bright rounded-xl text-xs font-medium transition-colors cursor-pointer"
              >
                {this.state.copied ? <Check size={14} className="text-nx-success" /> : <Copy size={14} />}
                {this.state.copied ? 'Relatório Copiado' : 'Copiar Relatório'}
              </button>
              <button
                type="button"
                data-testid="boundary-open-diagnostics"
                onClick={this.handleOpenDiagnostics}
                className="flex items-center justify-center gap-2 px-4 py-2 bg-nx-surface border border-nx-border text-nx-dim hover:text-nx-primary rounded-xl text-xs font-medium transition-colors cursor-pointer"
              >
                <Activity size={14} /> Abrir Diagnóstico
              </button>
            </div>

            <p className="text-[9px] font-mono text-nx-subtle uppercase tracking-[0.3em] pt-4 opacity-50">
              NexoMente Stability Protocol v1.1
            </p>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}

ErrorBoundary.propTypes = {
  context: PropTypes.string,
  children: PropTypes.node,
};

export default ErrorBoundary;
