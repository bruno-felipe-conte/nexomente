/**
 * @module App
 * @description Ponto de entrada do frontend do NexoMente.
 * Responsável por orquestrar o layout principal (Sidebar + Header + Main),
 * gerenciar atalhos globais de teclado (ex: navegação de abas),
 * e prover Code Splitting nativo através de `React.lazy` e `<Suspense>`.
 * Todo o roteamento é baseado em estado (`currentPage`) e ouvintes de eventos customizados (`navigate`).
 */
import { useState, useEffect, useLayoutEffect, useRef, useCallback, lazy, Suspense } from "react";
import PropTypes from "prop-types";
import toast, { Toaster } from "react-hot-toast";
import Sidebar from "./components/layout/Sidebar";
import Header from "./components/layout/Header";
import { useUIStore } from "./store/useUIStore";
import ErrorBoundary from "./components/ErrorBoundary";
import BottomNav from "./components/layout/BottomNav";
import { useTamagotchiStore } from "./store/useTamagotchiStore";
import { useTranslation } from "./lib/i18n";
import { initAppDefaults } from "./lib/bootstrap/appDefaults";
import { useDBStore } from "./store/useDBStore";
import {
  getReminderConfig,
  checkAndNotifyDueCards,
} from "./lib/reminders/studyReminders";
import {
  ingestExternalError,
  setErrorToastHandler,
  syncElectronDiagnostics,
} from "./core/errorCenter";

// Code Splitting — cada página e overlay pesado carrega sob demanda ou via prefetch ocioso
const PAGE_LOADERS = {
  dashboard: () => import("./pages/Dashboard"),
  notes: () => import("./pages/Notas"),
  flashcards: () => import("./pages/Flashcards"),
  graph: () => import("./pages/Graph"),
  settings: () => import("./pages/Settings"),
  poemas: () => import("./pages/Poemas"),
};

const prefetchedPages = new Map();
function prefetchPage(pageId) {
  const loader = PAGE_LOADERS[pageId];
  if (!loader || prefetchedPages.has(pageId)) return;
  const promise = loader().catch(() => {
    prefetchedPages.delete(pageId);
  });
  prefetchedPages.set(pageId, promise);
}

const Dashboard = lazy(PAGE_LOADERS.dashboard);
const Notas = lazy(PAGE_LOADERS.notes);
const Flashcards = lazy(PAGE_LOADERS.flashcards);
const Graph = lazy(PAGE_LOADERS.graph);
const Settings = lazy(PAGE_LOADERS.settings);
const Poemas = lazy(PAGE_LOADERS.poemas);
const AICopilotDrawer = lazy(() => import("./components/ai/AICopilotDrawer"));
const LevelUpOverlay = lazy(() => import("./components/gamification/LevelUpOverlay"));
const AppTourOverlay = lazy(() => import("./components/tour/AppTourOverlay"));

import PageSkeleton from "./components/ui/PageSkeleton";

// Páginas reais navegáveis (Alt+←/→)
const PAGES = ["dashboard", "notes", "flashcards", "poemas", "graph", "settings"];

// Rotas abolidas → destino real (utilitários viram componentes globais ou abas internas)
const LEGACY_ROUTES = {
  ai: "copilot", // Chat Neural → Drawer global (Ctrl+J)
  study: "pomodoro", // Sala de Estudos → Popover do Timer na Topbar
  gerador: "forja", // Forja IA → aba dentro de Flashcards
  statistics: "anual", // Métricas → seção colapsável do Dashboard
};

// Fallback enquanto o chunk carrega
function PageLoader({ variant = "workspace" }) {
  return <PageSkeleton variant={variant} />;
}

PageLoader.propTypes = {
  variant: PropTypes.string,
};

function App() {
  const { t } = useTranslation();
  const sidebarOpen = useUIStore((s) => s.sidebarOpen);
  const toggleSidebar = useUIStore((s) => s.toggleSidebar);
  const loadingGlobal = useUIStore((s) => s.loadingGlobal);
  const currentPage = useUIStore((s) => s.activeTab);
  const setCurrentPage = useUIStore((s) => s.setActiveTab);
  const setPendingNoteAction = useUIStore((s) => s.setPendingNoteAction);
  const advancedSettingsOpen = useUIStore((s) => s.advancedSettingsOpen);
  const isImmersiveSettingsFocus = currentPage === "settings" && advancedSettingsOpen;
  const onboardingCompleted = useUIStore((s) => s.onboardingCompleted);
  const onboardingChoice = useUIStore((s) => s.onboardingChoice);
  const dbVersion = useDBStore((s) => s.version);
  const tourStatus = useUIStore((s) => s.tourStatus);
  const tourActive = useUIStore((s) => s.tourActive);
  const startTour = useUIStore((s) => s.startTour);

  // Dispara automaticamente o Tour Breve apenas no 1º acesso após escolha inicial (ou se já houver conteúdo no cofre)
  useEffect(() => {
    if (
      loadingGlobal ||
      isImmersiveSettingsFocus ||
      onboardingCompleted ||
      tourStatus !== "pending" ||
      tourActive
    ) {
      return undefined;
    }
    const dbState = useDBStore.getState();
    const hasContent =
      (dbState.Notas?.getAll?.()?.length || 0) > 0 ||
      (dbState.Flashcards?.getAll?.()?.length || 0) > 0;
    if (!onboardingChoice && !hasContent) {
      return undefined;
    }
    const timer = setTimeout(() => {
      const ui = useUIStore.getState();
      if (!ui.loadingGlobal && !ui.onboardingCompleted && ui.tourStatus === "pending" && !ui.tourActive) {
        startTour("brief");
      }
    }, 650);
    return () => clearTimeout(timer);
  }, [loadingGlobal, isImmersiveSettingsFocus, onboardingCompleted, onboardingChoice, dbVersion, tourStatus, tourActive, startTour]);

  // Agendador leve de lembretes locais (RF-E25-01)
  useEffect(() => {
    const tick = () => {
      const cfg = getReminderConfig();
      if (!cfg.enabled) return;
      const cards = useDBStore.getState().Flashcards?.getAll?.() || [];
      const nowIso = new Date().toISOString();
      const dueCount = cards.filter((c) => !c.next_review || c.next_review <= nowIso).length;
      checkAndNotifyDueCards({
        dueCount,
        config: cfg,
        title: t("settings.reminders.notifTitle", "NexoMente — Revisões Pendentes"),
        bodyBuilder: (count) =>
          t("settings.reminders.notifBody", "Você tem {count} flashcard(s) aguardando revisão hoje.", { count }),
      });
    };
    tick();
    const intervalId = setInterval(tick, 60000);
    return () => clearInterval(intervalId);
  }, [t]);

  // Pré-aquecimento silencioso dos chunks de navegação em período ocioso após o boot
  useEffect(() => {
    const targets = ["notes", "graph", "flashcards", "poemas", "settings"];
    if (typeof window !== "undefined" && typeof window.requestIdleCallback === "function") {
      const idleId = window.requestIdleCallback(() => {
        targets.forEach(prefetchPage);
      }, { timeout: 2500 });
      return () => window.cancelIdleCallback?.(idleId);
    }
    const timer = setTimeout(() => {
      targets.forEach(prefetchPage);
    }, 1200);
    return () => clearTimeout(timer);
  }, []);

  const [isCopilotOpen, setIsCopilotOpen] = useState(() => {
    if (typeof window !== "undefined") {
      return new URLSearchParams(window.location.search).get("copilot") === "open";
    }
    return false;
  });
  const [copilotMounted, setCopilotMounted] = useState(() => {
    if (typeof window !== "undefined") {
      return new URLSearchParams(window.location.search).get("copilot") === "open";
    }
    return false;
  });
  const [copilotLaunchDetail, setCopilotLaunchDetail] = useState(null);

  const handleSetCopilotOpen = useCallback((open) => {
    const resolved = Boolean(open);
    if (resolved) setCopilotMounted(true);
    setIsCopilotOpen(resolved);
  }, []);

  const handleToggleCopilot = useCallback(() => {
    setCopilotMounted(true);
    setIsCopilotOpen((v) => !v);
  }, []);

  // Configurações Padrão de Inicialização desacopladas via bootstrap modular
  useLayoutEffect(() => {
    useTamagotchiStore.getState().checkDailyStatus();
    initAppDefaults();
    if (useDBStore.getState().init) {
      useDBStore.getState().init();
    }
  }, []);

  // Diagnóstico global: sincroniza Electron Main e notifica erros relevantes com atalho
  useEffect(() => {
    syncElectronDiagnostics();
    const unsubElectron = typeof window !== "undefined" && typeof window.electronAPI?.onDiagnosticError === "function"
      ? window.electronAPI.onDiagnosticError((entry) => ingestExternalError(entry))
      : null;

    setErrorToastHandler((entry) => {
      toast.custom(
        (toastObj) => (
          <div
            role="alert"
            className="max-w-md w-full bg-nx-overlay border border-nx-error/40 text-nx-bright rounded-2xl shadow-lg p-3.5 flex items-start gap-3"
          >
            <div className="flex-1 min-w-0">
              <p className="text-xs font-bold text-nx-error">{entry.title}</p>
              <p className="text-[11px] text-nx-dim mt-0.5 leading-snug">{entry.consequence}</p>
            </div>
            <button
              type="button"
              onClick={() => {
                toast.dismiss(toastObj.id);
                useUIStore.getState().openDiagnostics?.();
              }}
              className="px-2.5 py-1 rounded-lg bg-nx-surface border border-nx-border text-[11px] font-semibold text-nx-bright hover:border-nx-primary cursor-pointer shrink-0"
            >
              Ver detalhes
            </button>
          </div>
        ),
        { duration: 6000 }
      );
    });

    return () => {
      setErrorToastHandler(null);
      if (typeof unsubElectron === "function") unsubElectron();
    };
  }, []);

  // Event listeners para navegação
  useEffect(() => {
    const handleNavigate = (e) => {
      if (["dashboard", "notes", "flashcards", "graph", "settings", "poemas", ...Object.keys(LEGACY_ROUTES)].includes(e.detail)) {
        setCurrentPage(e.detail);
      }
    };
    const handleToggleCopilot = (e) => {
      const uiState = useUIStore.getState();
      if (uiState.activeTab === "settings" && uiState.advancedSettingsOpen) {
        return;
      }
      if (e?.detail && (e.detail.note || e.detail.selectedSnippet || e.detail.initialPrompt)) {
        setCopilotLaunchDetail(e.detail);
      }
      if (e?.detail?.open !== undefined) {
        handleSetCopilotOpen(Boolean(e.detail.open));
      } else {
        handleToggleCopilot();
      }
    };
    window.addEventListener("navigate", handleNavigate);
    window.addEventListener("toggle-copilot", handleToggleCopilot);
    return () => {
      window.removeEventListener("navigate", handleNavigate);
      window.removeEventListener("toggle-copilot", handleToggleCopilot);
    };
  }, [setCurrentPage, handleSetCopilotOpen, handleToggleCopilot]);

  // Rotas legadas viram componentes globais / abas internas — useLayoutEffect para setState síncrono
  const lastValidPageRef = useRef("dashboard");
  useLayoutEffect(() => {
    if (!LEGACY_ROUTES[currentPage]) {
      lastValidPageRef.current = currentPage;
      return;
    }
    const acao = LEGACY_ROUTES[currentPage];
    const targetPage = lastValidPageRef.current;
    queueMicrotask(() => {
      if (acao === "copilot") {
        setCurrentPage(targetPage);
        handleSetCopilotOpen(true);
      } else if (acao === "pomodoro") {
        setCurrentPage(targetPage);
        window.dispatchEvent(new CustomEvent("toggle-pomodoro"));
      } else if (acao === "forja") {
        sessionStorage.setItem("nexomente_flashcards_tab", "forja");
        setCurrentPage("flashcards");
        window.dispatchEvent(new CustomEvent("flashcards-tab", { detail: "forja" }));
      } else if (acao === "anual") {
        sessionStorage.setItem("nexomente_dashboard_anual", "1");
        setCurrentPage("dashboard");
        window.dispatchEvent(new CustomEvent("dashboard-anual"));
      }
    });
  }, [currentPage, setCurrentPage, handleSetCopilotOpen]);

  // Atalhos de teclado globais (Tarefa 6.1)
  const pageIndex = PAGES.indexOf(currentPage);

  useEffect(() => {
    const ATALHOS = {
      "1": "dashboard",
      "2": "notes",
      "3": "flashcards",
      "4": "poemas",
      "5": "graph",
      "6": "settings",
    };
    const handler = (e) => {
      if (isImmersiveSettingsFocus) return;
      if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === "n") {
        e.preventDefault();
        setPendingNoteAction({ action: "create" });
        setCurrentPage("notes");
        return;
      }

      const tag = document.activeElement?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || document.activeElement?.isContentEditable) return;

      if ((e.ctrlKey || e.metaKey) && !e.shiftKey && ATALHOS[e.key]) {
        e.preventDefault();
        setCurrentPage(ATALHOS[e.key]);
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "b") {
        e.preventDefault();
        toggleSidebar();
        return;
      }
      // Alt+ArrowLeft / Alt+ArrowRight para navegação global entre abas sem conflitar com Flashcards/Poemas
      if (e.altKey && e.key === "ArrowLeft" && pageIndex > 0) {
        e.preventDefault();
        setCurrentPage(PAGES[pageIndex - 1]);
      } else if (e.altKey && e.key === "ArrowRight" && pageIndex < PAGES.length - 1) {
        e.preventDefault();
        setCurrentPage(PAGES[pageIndex + 1]);
      }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [toggleSidebar, setCurrentPage, setPendingNoteAction, pageIndex, isImmersiveSettingsFocus]);

  if (loadingGlobal) {
    return (
      <div className="flex h-full w-full bg-nx-void items-center justify-center">
        <div className="text-center">
          <div className="w-12 h-12 border-4 border-nx-primary border-t-transparent rounded-full animate-spin mx-auto mb-4 shadow-glow-primary"></div>
          <p className="text-nx-dim font-mono text-[10px] uppercase tracking-widest">{t('app.loading', 'Iniciando Rede Neural...')}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-full w-full nx-app-bg relative overflow-hidden text-nx-text selection:bg-nx-primary/30">
      <Suspense fallback={null}>
        <LevelUpOverlay />
      </Suspense>
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:absolute focus:z-50 focus:p-4 focus:bg-nx-surface focus:text-nx-primary focus:rounded-br-lg"
      >
        Pular para o conteúdo principal
      </a>

      <Toaster
        position="top-center"
        toastOptions={{
          duration: 3000,
          style: {
            background: "var(--nx-overlay)",
            color: "var(--nx-bright)",
            border: "1px solid var(--nx-border)",
            fontSize: "13px",
            fontFamily: "var(--nx-font-ui)",
          },
          success: { iconTheme: { primary: "var(--nx-success)", secondary: "var(--nx-void)" } },
          error: { iconTheme: { primary: "var(--nx-error)", secondary: "var(--nx-void)" }, duration: 5000 },
        }}
      />

      {!isImmersiveSettingsFocus && (
        <Sidebar
          isOpen={sidebarOpen}
          currentPage={currentPage}
          onNavigate={setCurrentPage}
          onPrefetch={prefetchPage}
          onCloseMobile={toggleSidebar}
          className="z-[100]"
        />
      )}

      <div className="flex flex-col flex-1 min-w-0 relative h-full overflow-hidden">
        {!isImmersiveSettingsFocus && (
          <Header
            title={currentPage}
            onToggleSidebar={toggleSidebar}
            onNavigate={setCurrentPage}
            onToggleCopilot={handleToggleCopilot}
          />
        )}

        <main
          id="main-content"
          className={`main-content flex-1 overflow-hidden focus:outline-none relative z-10 w-full min-h-0 ${!isImmersiveSettingsFocus ? 'pb-16 lg:pb-0' : ''}`}
          tabIndex="-1"
        >
          <ErrorBoundary context={currentPage} key={currentPage}>
            <Suspense fallback={<PageLoader variant={currentPage === "dashboard" ? "grid" : "workspace"} />}>
              <div key={currentPage} className="h-full w-full nx-page-enter">
                {currentPage === "dashboard" && <Dashboard />}
                {currentPage === "notes" && <Notas />}
                {currentPage === "flashcards" && <Flashcards />}
                {currentPage === "graph" && <Graph />}
                {currentPage === "settings" && <Settings />}
                {currentPage === "poemas" && <Poemas />}
              </div>
            </Suspense>
          </ErrorBoundary>
        </main>

        {!isImmersiveSettingsFocus && (
          <BottomNav currentPage={currentPage} onNavigate={setCurrentPage} />
        )}
      </div>

      {/* Copiloto Neural Global (Slide-over Drawer) */}
      {!isImmersiveSettingsFocus && (copilotMounted || isCopilotOpen) && (
        <Suspense fallback={null}>
          <AICopilotDrawer
            isOpen={isCopilotOpen}
            onClose={() => setIsCopilotOpen(false)}
            initialDetail={copilotLaunchDetail}
          />
        </Suspense>
      )}

      {/* Tour Guiado Interativo (Lazy) */}
      {!isImmersiveSettingsFocus && tourActive && (
        <Suspense fallback={null}>
          <AppTourOverlay />
        </Suspense>
      )}
    </div>
  );
}

export default App;
