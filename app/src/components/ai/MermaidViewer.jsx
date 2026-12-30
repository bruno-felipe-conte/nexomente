/**
 * @module MermaidViewer
 * @description Renderizador reativo de diagramas conceituais e fluxogramas Mermaid.js
 * com suporte a:
 * - Carregamento dinâmico (import('mermaid')) para preservar o chunk budget do Vite
 * - Tema escuro integrado (#0f172a, fonte monospace, estilo consistente com NexoMente)
 * - Sanitização de SVG contra XSS via DOMPurify ({ USE_PROFILES: { svg: true } })
 * - Controles de Zoom (0.5x a 2.5x) e Pan suave (arrastar para mover)
 * - Alternância entre exibição visual do diagrama e código-fonte raw
 * - Botão de cópia de código Mermaid com feedback tátil
 * - Fallback gracioso com <CodeSnippet> formatado e badge não-bloqueante em erros de sintaxe
 */

import React, { useState, useEffect, useRef, useCallback } from 'react';
import PropTypes from 'prop-types';
import DOMPurify from 'dompurify';
import { useUIStore } from '../../store/useUIStore';
import { useTranslation } from '../../lib/i18n';
import {
  ZoomIn,
  ZoomOut,
  RotateCcw,
  Code,
  Eye,
  Copy,
  Check,
  AlertTriangle,
  Terminal,
} from 'lucide-react';

let mermaidPromise = null;
let initializedTheme = null;

/**
 * Reseta o estado global do Mermaid para testes unitários
 */
export function resetMermaidState() {
  mermaidPromise = null;
  initializedTheme = null;
}

function getMermaidThemeConfig(appTheme) {
  const isDark = appTheme === 'roasted';
  if (isDark) {
    return {
      startOnLoad: false,
      theme: 'dark',
      themeVariables: {
        darkMode: true,
        background: '#1E1A18',
        mainBkg: '#27211D',
        nodeBorder: '#B85D3B',
        clusterBkg: '#2F2722',
        clusterBorder: '#473B34',
        defaultLinkColor: '#C7B8AA',
        titleColor: '#F5EDE4',
        primaryColor: '#2F2722',
        primaryTextColor: '#F5EDE4',
        primaryBorderColor: '#B85D3B',
        secondaryColor: '#3A302A',
        secondaryTextColor: '#F5EDE4',
        secondaryBorderColor: '#5C4D43',
        tertiaryColor: '#27211D',
        tertiaryTextColor: '#F5EDE4',
        tertiaryBorderColor: '#473B34',
        lineColor: '#C7B8AA',
        fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace',
        fontSize: '13px',
      },
      securityLevel: 'strict',
      suppressErrorRendering: true,
    };
  }
  return {
    startOnLoad: false,
    theme: 'base',
    themeVariables: {
      darkMode: false,
      background: '#FDFBF7',
      mainBkg: '#F4EFE6',
      nodeBorder: '#9A4A2E',
      clusterBkg: '#EFE8DC',
      clusterBorder: '#D6CBB8',
      defaultLinkColor: '#5E534B',
      titleColor: '#2C2623',
      primaryColor: '#F4EFE6',
      primaryTextColor: '#2C2623',
      primaryBorderColor: '#9A4A2E',
      secondaryColor: '#E8DFD1',
      secondaryTextColor: '#2C2623',
      secondaryBorderColor: '#C4B59E',
      tertiaryColor: '#FDFBF7',
      tertiaryTextColor: '#2C2623',
      tertiaryBorderColor: '#D6CBB8',
      lineColor: '#5E534B',
      fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace',
      fontSize: '13px',
    },
    securityLevel: 'strict',
    suppressErrorRendering: true,
  };
}

/**
 * Obtém ou inicializa a instância do Mermaid via dynamic import
 */
export async function getMermaidInstance(appTheme = 'vanilla') {
  const normalizedTheme = appTheme === 'roasted' ? 'roasted' : 'vanilla';
  if (!mermaidPromise) {
    mermaidPromise = import('mermaid').then((mod) => mod.default || mod);
  }
  const mermaid = await mermaidPromise;
  if (initializedTheme !== normalizedTheme && typeof mermaid.initialize === 'function') {
    mermaid.initialize(getMermaidThemeConfig(normalizedTheme));
    initializedTheme = normalizedTheme;
  }
  return mermaid;
}

/**
 * Componente CodeSnippet para exibição do código raw e fallback de erro
 */
export function CodeSnippet({ code, language = 'mermaid', errorBadge = null }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = useCallback(async () => {
    try {
      if (navigator?.clipboard?.writeText) {
        await navigator.clipboard.writeText(code);
      }
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Fallback silencioso se clipboard API falhar
      setCopied(false);
    }
  }, [code]);

  return (
    <div
      data-testid="mermaid-code-snippet"
      className="my-2.5 rounded-xl overflow-hidden border border-nx-border bg-nx-void/90 font-mono text-xs shadow-sm"
    >
      <div className="flex items-center justify-between px-3 py-1.5 bg-nx-surface/70 border-b border-nx-border text-[11px] text-nx-dim">
        <div className="flex items-center gap-2 font-medium">
          <Terminal size={12} className="text-nx-primary" />
          <span>{language}</span>
          {errorBadge && (
            <span
              data-testid="mermaid-error-badge"
              className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-medium bg-amber-500/15 text-amber-300 border border-amber-500/30"
            >
              <AlertTriangle size={11} className="text-amber-400" />
              {errorBadge}
            </span>
          )}
        </div>
        <button
          type="button"
          data-testid="snippet-copy-btn"
          aria-label="Copiar código"
          onClick={handleCopy}
          className="flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-semibold text-nx-dim hover:text-nx-bright hover:bg-nx-overlay transition-all cursor-pointer"
        >
          {copied ? <Check size={11} className="text-emerald-400" /> : <Copy size={11} />}
          <span>{copied ? 'Copiado!' : 'Copiar'}</span>
        </button>
      </div>
      <pre className="p-3 overflow-x-auto text-emerald-300 leading-relaxed font-mono">
        <code>{code}</code>
      </pre>
    </div>
  );
}

CodeSnippet.propTypes = {
  code: PropTypes.string.isRequired,
  language: PropTypes.string,
  errorBadge: PropTypes.string,
};

/**
 * Componente Principal MermaidViewer
 */
export default function MermaidViewer({ code }) {
  const { t } = useTranslation();
  const appTheme = useUIStore((s) => s.theme);
  const [renderState, setRenderState] = useState({ code: '', theme: '', svg: '', error: null });
  const [showRawCode, setShowRawCode] = useState(false);
  const [copied, setCopied] = useState(false);

  // Estados de Zoom e Pan (escala de 0.5x a 2.5x)
  const [scale, setScale] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [isPanning, setIsPanning] = useState(false);
  const dragStartRef = useRef({ x: 0, y: 0 });
  const viewportRef = useRef(null);

  const cleanCode = (code || '').trim();
  const isCurrent = renderState.code === cleanCode && renderState.theme === appTheme;
  const isLoading = Boolean(cleanCode) && !isCurrent;
  const svgContent = cleanCode && isCurrent ? renderState.svg : '';
  const renderError = !cleanCode
    ? t('mermaid.emptyCode', 'Código Mermaid vazio.')
    : isCurrent
      ? renderState.error
      : null;

  // Renderização assíncrona do diagrama
  useEffect(() => {
    let isMounted = true;

    if (!cleanCode) {
      return undefined;
    }

    const renderDiagram = async () => {
      const renderId = `mermaid_${Math.random().toString(36).substring(2, 9)}`;

      try {
        const mermaid = await getMermaidInstance(appTheme);
        const { svg } = await mermaid.render(renderId, cleanCode);

        if (!isMounted) return;

        // Sanitização estrita contra XSS preservando tags/atributos SVG
        const sanitized = DOMPurify.sanitize(svg, {
          USE_PROFILES: { svg: true },
        });

        setRenderState({ code: cleanCode, theme: appTheme, svg: sanitized, error: null });
      } catch (err) {
        if (!isMounted) return;

        // Limpeza de possíveis nós de erro injetados no document.body pelo Mermaid
        try {
          const dangling =
            document.getElementById('dmermaid') ||
            document.getElementById(`d${renderId}`) ||
            document.querySelector('[id^="dmermaid"]');
          if (dangling && dangling.parentNode) {
            dangling.parentNode.removeChild(dangling);
          }
        } catch {
          // Ignora se DOM indisponível
        }

        setRenderState({
          code: cleanCode,
          theme: appTheme,
          svg: '',
          error: err?.message || t('mermaid.syntaxError', 'Erro de sintaxe Mermaid'),
        });
      }
    };

    renderDiagram();

    return () => {
      isMounted = false;
    };
  }, [cleanCode, appTheme, t]);

  // Controles de Zoom (0.5x até 2.5x)
  const handleZoomIn = useCallback(() => {
    setScale((prev) => Math.min(2.5, Math.round((prev + 0.25) * 100) / 100));
  }, []);

  const handleZoomOut = useCallback(() => {
    setScale((prev) => Math.max(0.5, Math.round((prev - 0.25) * 100) / 100));
  }, []);

  const handleResetZoom = useCallback(() => {
    setScale(1);
    setPan({ x: 0, y: 0 });
  }, []);

  const isPanningRef = useRef(false);

  // Controles de Pan (Arrastar para navegar)
  const handlePointerDown = useCallback(
    (e) => {
      if (e.button !== 0 && e.buttons !== 1 && e.button !== undefined) return;
      isPanningRef.current = true;
      setIsPanning(true);
      const clientX = Number.isFinite(e.clientX) ? e.clientX : (Number.isFinite(e.pageX) ? e.pageX : 0);
      const clientY = Number.isFinite(e.clientY) ? e.clientY : (Number.isFinite(e.pageY) ? e.pageY : 0);
      dragStartRef.current = {
        x: clientX - (pan?.x || 0),
        y: clientY - (pan?.y || 0),
      };
      if (e.currentTarget?.setPointerCapture) {
        try {
          e.currentTarget.setPointerCapture(e.pointerId);
        } catch {
          /* ignore pointer capture error */
        }
      }
    },
    [pan]
  );

  const handlePointerMove = useCallback(
    (e) => {
      if (!isPanningRef.current) return;
      const clientX = Number.isFinite(e.clientX) ? e.clientX : (Number.isFinite(e.pageX) ? e.pageX : 0);
      const clientY = Number.isFinite(e.clientY) ? e.clientY : (Number.isFinite(e.pageY) ? e.pageY : 0);
      setPan({
        x: clientX - (dragStartRef.current?.x || 0),
        y: clientY - (dragStartRef.current?.y || 0),
      });
    },
    []
  );

  const handlePointerUp = useCallback(
    (e) => {
      isPanningRef.current = false;
      setIsPanning(false);
      if (e.currentTarget?.releasePointerCapture) {
        try {
          e.currentTarget.releasePointerCapture(e.pointerId);
        } catch {
          /* ignore pointer release error */
        }
      }
    },
    []
  );

  // Copiar código para a área de transferência
  const handleCopyCode = useCallback(async () => {
    try {
      if (navigator?.clipboard?.writeText) {
        await navigator.clipboard.writeText(cleanCode);
      }
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  }, [cleanCode]);

  // Fallback gracioso quando há erro de renderização
  if (renderError) {
    return (
      <div data-testid="mermaid-fallback">
        <CodeSnippet
          code={cleanCode}
          language="mermaid"
          errorBadge={t('mermaid.syntaxDegraded', 'Erro de sintaxe Mermaid (visualização degradada para código)')}
        />
      </div>
    );
  }

  return (
    <div
      data-testid="mermaid-viewer"
      className="my-3 rounded-xl border border-nx-border bg-nx-surface overflow-hidden shadow-sm flex flex-col font-mono text-xs"
    >
      {/* Barra de Ferramentas Superior */}
      <div className="flex items-center justify-between px-3 py-2 bg-nx-depth border-b border-nx-border text-[11px] text-nx-dim select-none">
        <div className="flex items-center gap-2">
          <span className="w-2 h-2 rounded-full bg-nx-primary" />
          <span className="font-semibold text-nx-bright">{t('mermaid.title', 'Diagrama Conceitual')}</span>
          <span className="text-[10px] text-nx-subtle font-mono">Mermaid.js</span>
        </div>

        {/* Ações e Controles */}
        <div className="flex items-center gap-1.5">
          {/* Zoom Controls */}
          <div className="flex items-center bg-nx-surface rounded-lg p-0.5 border border-nx-border mr-1">
            <button
              type="button"
              data-testid="zoom-out-btn"
              aria-label={t('mermaid.zoomOut', 'Diminuir zoom')}
              title={t('mermaid.zoomOutTitle', 'Diminuir zoom (mín 0.5x)')}
              onClick={handleZoomOut}
              disabled={scale <= 0.5}
              className="p-1 rounded text-nx-dim hover:text-nx-bright hover:bg-nx-overlay disabled:opacity-30 disabled:cursor-not-allowed transition-all"
            >
              <ZoomOut size={13} />
            </button>
            <span
              data-testid="zoom-level-indicator"
              className="px-1.5 text-[10px] font-semibold text-nx-primary min-w-[36px] text-center"
            >
              {Math.round(scale * 100)}%
            </span>
            <button
              type="button"
              data-testid="zoom-in-btn"
              aria-label={t('mermaid.zoomIn', 'Aumentar zoom')}
              title={t('mermaid.zoomInTitle', 'Aumentar zoom (máx 2.5x)')}
              onClick={handleZoomIn}
              disabled={scale >= 2.5}
              className="p-1 rounded text-nx-dim hover:text-nx-bright hover:bg-nx-overlay disabled:opacity-30 disabled:cursor-not-allowed transition-all"
            >
              <ZoomIn size={13} />
            </button>
            <button
              type="button"
              data-testid="zoom-reset-btn"
              aria-label={t('mermaid.zoomReset', 'Redefinir zoom')}
              title={t('mermaid.zoomResetTitle', 'Redefinir zoom (100%)')}
              onClick={handleResetZoom}
              className="p-1 ml-0.5 rounded text-nx-dim hover:text-nx-bright hover:bg-nx-overlay transition-all"
            >
              <RotateCcw size={12} />
            </button>
          </div>

          {/* Toggle Raw Code */}
          <button
            type="button"
            data-testid="toggle-code-btn"
            aria-label={t('mermaid.toggleCode', 'Alternar código fonte')}
            title={showRawCode ? t('mermaid.showDiagramTitle', 'Ver diagrama visual') : t('mermaid.showCodeTitle', 'Ver código-fonte Mermaid')}
            onClick={() => setShowRawCode((prev) => !prev)}
            className={`flex items-center gap-1 px-2 py-1 rounded-lg text-[10px] font-medium border transition-all ${
              showRawCode
                ? 'bg-nx-primary-bg text-nx-primary border-nx-primary/50'
                : 'bg-nx-surface text-nx-bright border-nx-border hover:bg-nx-overlay'
            }`}
          >
            {showRawCode ? <Eye size={12} /> : <Code size={12} />}
            <span>{showRawCode ? t('mermaid.diagramBtn', 'Diagrama') : t('mermaid.codeBtn', 'Código')}</span>
          </button>

          {/* Copiar Código */}
          <button
            type="button"
            data-testid="copy-code-btn"
            aria-label={t('mermaid.copyCode', 'Copiar código Mermaid')}
            title={t('mermaid.copyCode', 'Copiar código Mermaid')}
            onClick={handleCopyCode}
            className="flex items-center gap-1 px-2 py-1 rounded-lg text-[10px] font-medium bg-nx-surface text-nx-bright border border-nx-border hover:bg-nx-overlay transition-all cursor-pointer"
          >
            {copied ? <Check size={12} className="text-nx-success" /> : <Copy size={12} />}
            <span>{copied ? t('mermaid.copied', 'Copiado!') : t('mermaid.copy', 'Copiar')}</span>
          </button>
        </div>
      </div>

      {/* Área de Visualização do Diagrama ou Código */}
      {showRawCode ? (
        <pre className="p-4 bg-nx-void overflow-x-auto text-nx-bright text-xs leading-relaxed font-mono select-text">
          <code data-testid="raw-code-block">{cleanCode}</code>
        </pre>
      ) : (
        <div
          ref={viewportRef}
          data-testid="mermaid-viewport"
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          onMouseDown={handlePointerDown}
          onMouseMove={handlePointerMove}
          onMouseUp={handlePointerUp}
          onDoubleClick={handleResetZoom}
          className={`relative w-full h-[280px] bg-nx-surface overflow-hidden select-none flex items-center justify-center ${
            isPanning ? 'cursor-grabbing' : 'cursor-grab'
          }`}
        >
          {isLoading ? (
            <div className="flex flex-col items-center gap-2 text-nx-dim text-xs">
              <span className="w-5 h-5 border-2 border-nx-primary border-t-transparent rounded-full animate-spin" />
              <span>{t('mermaid.loading', 'Renderizando fluxograma...')}</span>
            </div>
          ) : (
            <div
              data-testid="mermaid-svg-container"
              style={{
                transform: `translate(${pan.x}px, ${pan.y}px) scale(${scale})`,
                transformOrigin: 'center center',
                transition: isPanning ? 'none' : 'transform 0.15s ease-out',
              }}
              className="mermaid-svg-wrapper flex items-center justify-center p-4 max-w-none"
              dangerouslySetInnerHTML={{ __html: svgContent }}
            />
          )}

          {/* Dica de interação sutil */}
          <div className="absolute bottom-1.5 right-2 px-1.5 py-0.5 rounded bg-nx-depth/90 border border-nx-border text-[10px] text-nx-dim pointer-events-none">
            {t('mermaid.panHint', 'Arraste para mover · Duplo clique para resetar')}
          </div>
        </div>
      )}
    </div>
  );
}

MermaidViewer.propTypes = {
  code: PropTypes.string,
};
