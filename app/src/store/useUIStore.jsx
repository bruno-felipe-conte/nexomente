import { create } from 'zustand';
import { recordBreadcrumb } from '../core/errorCenter';

/**
 * useUIStore — Gerenciamento de Estado da Interface.
 * Focado apenas em estados de UI (Navegação, Sidebar, Tema Vanilla-Reader, Modais).
 * Dados reais residem no useDBStore.
 */
const urlParams = typeof window !== 'undefined' && window.location ? new URLSearchParams(window.location.search) : null;
const initialUrlTab = urlParams?.get('tab');

const getInitialTourStatus = () => {
  if (initialUrlTab) return 'completed';
  if (typeof localStorage === 'undefined') return 'pending';
  const raw = localStorage.getItem('nexomente_tour_v1_status');
  if (raw === 'completed' || raw === 'skipped') return raw;
  if (localStorage.getItem('nexomente_onboarding_done') === 'true') return 'completed';
  return 'pending';
};

const getInitialOnboardingChoice = () => {
  if (initialUrlTab) return 'scratch';
  if (typeof localStorage === 'undefined') return null;
  const raw = localStorage.getItem('nexomente_onboarding_choice');
  if (raw === 'philosophy' || raw === 'scratch') return raw;
  if (localStorage.getItem('nexomente_onboarding_done') === 'true') return 'scratch';
  return null;
};

const getInitialShowDojo = () => {
  if (typeof localStorage === 'undefined') return true;
  return localStorage.getItem('nexomente_show_dojo') !== 'false';
};

const getInitialShowKora = () => {
  if (typeof localStorage === 'undefined') return true;
  return localStorage.getItem('nexomente_show_kora') !== 'false';
};

const getInitialChatAnimation = () => {
  if (typeof localStorage === 'undefined') return true;
  return localStorage.getItem('nexomente_chat_animation') !== 'false';
};

const getInitialTheme = () => {
  if (typeof window === 'undefined' || typeof localStorage === 'undefined') return 'vanilla';
  const saved = localStorage.getItem('nexomente_theme');
  const resolved = saved === 'roasted' ? 'roasted' : 'vanilla';
  if (typeof document !== 'undefined' && document.documentElement) {
    document.documentElement.setAttribute('data-theme', resolved);
  }
  return resolved;
};

export const useUIStore = create((set) => ({
  // Layout & Tema ("vanilla" = Papel & Café | "roasted" = Café Torrado / Luz de Velas)
  sidebarOpen: typeof window !== 'undefined' && window.innerWidth < 1024
    ? false
    : (typeof localStorage === 'undefined' || localStorage.getItem('nexomente_sidebar_open') !== 'false'),
  sidebarPinned: typeof window !== 'undefined' && typeof localStorage !== 'undefined'
    ? localStorage.getItem('nexomente_sidebar_pinned') === 'true'
    : false,
  loadingGlobal: false,
  theme: getInitialTheme(),

  // Navegação
  activeTab: initialUrlTab || 'dashboard',
  advancedSettingsOpen: false,
  advancedSettingsSection: null,

  // Onboarding & Tour Guiado (E22 / E25)
  onboardingCompleted: Boolean(initialUrlTab) || (typeof localStorage !== 'undefined' && localStorage.getItem('nexomente_onboarding_done') === 'true'),
  onboardingChoice: getInitialOnboardingChoice(),
  tourStatus: getInitialTourStatus(),
  tourActive: false,
  tourMode: 'brief',
  tourStepIndex: 0,
  chatResponseAnimation: getInitialChatAnimation(),

  // Módulos Opcionais (E25 — RF-E25-06)
  showDojo: getInitialShowDojo(),
  showKora: getInitialShowKora(),

  // Identidade do Usuário
  userName: (typeof localStorage !== 'undefined' && localStorage.getItem('nexomente_user_name')) || 'Visitante',

  // Ações pendentes de navegação cruzada
  pendingNoteAction: null,
  pendingNoteCategory: null,
  pendingChatNoteId: null,
  copilotInsertHandler: null,

  // Actions
  setPendingNoteAction: (action) => set({ pendingNoteAction: action }),
  setPendingNoteCategory: (cat) => set({ pendingNoteCategory: cat }),
  setPendingChatNoteId: (noteId) => set({ pendingChatNoteId: noteId }),
  setCopilotInsertHandler: (fn) => set({ copilotInsertHandler: typeof fn === 'function' ? fn : null }),
  setLoading: (loading) => set({ loadingGlobal: loading }),

  setTheme: (newTheme) => {
    const valid = newTheme === 'roasted' ? 'roasted' : 'vanilla';
    localStorage.setItem('nexomente_theme', valid);
    if (typeof document !== 'undefined') {
      document.documentElement.setAttribute('data-theme', valid);
    }
    set({ theme: valid });
  },

  toggleTheme: () =>
    set((state) => {
      const next = state.theme === 'vanilla' ? 'roasted' : 'vanilla';
      localStorage.setItem('nexomente_theme', next);
      if (typeof document !== 'undefined') {
        document.documentElement.setAttribute('data-theme', next);
      }
      return { theme: next };
    }),

  setUserName: (name) => {
    localStorage.setItem('nexomente_user_name', name);
    set({ userName: name });
  },

  toggleSidebar: () =>
    set((state) => {
      const newState = !state.sidebarOpen;
      localStorage.setItem('nexomente_sidebar_open', String(newState));
      return { sidebarOpen: newState };
    }),

  setSidebarPinned: (pinned) => {
    localStorage.setItem('nexomente_sidebar_pinned', String(pinned));
    set({ sidebarPinned: Boolean(pinned) });
  },

  toggleSidebarPinned: () =>
    set((state) => {
      const next = !state.sidebarPinned;
      localStorage.setItem('nexomente_sidebar_pinned', String(next));
      return { sidebarPinned: next };
    }),

  setActiveTab: (tab) => {
    recordBreadcrumb({ category: 'navigation', message: `Navegou para "${tab}"` });
    set((state) => ({
      activeTab: tab,
      advancedSettingsOpen: tab === 'settings' ? state.advancedSettingsOpen : false,
      advancedSettingsSection: tab === 'settings' ? state.advancedSettingsSection : null,
    }));
  },
  setAdvancedSettingsOpen: (open) => set({ advancedSettingsOpen: Boolean(open) }),
  openAdvancedSettings: (section = null) => set({
    advancedSettingsOpen: true,
    advancedSettingsSection: typeof section === 'string' ? section : null,
  }),
  closeAdvancedSettings: () => set({ advancedSettingsOpen: false, advancedSettingsSection: null }),
  openDiagnostics: () => {
    recordBreadcrumb({ category: 'navigation', message: 'Abriu Diagnóstico & Histórico de Erros' });
    set({ activeTab: 'settings', advancedSettingsOpen: true, advancedSettingsSection: 'diagnostics' });
  },

  setOnboardingChoice: (choice) => {
    const valid = choice === 'philosophy' || choice === 'scratch' ? choice : null;
    if (typeof localStorage !== 'undefined') {
      if (valid) localStorage.setItem('nexomente_onboarding_choice', valid);
      else localStorage.removeItem('nexomente_onboarding_choice');
    }
    set({ onboardingChoice: valid });
  },

  setShowDojo: (enabled) => {
    const resolved = Boolean(enabled);
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem('nexomente_show_dojo', String(resolved));
    }
    set({ showDojo: resolved });
  },

  toggleShowDojo: () =>
    set((state) => {
      const next = !state.showDojo;
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem('nexomente_show_dojo', String(next));
      }
      return { showDojo: next };
    }),

  setShowKora: (enabled) => {
    const resolved = Boolean(enabled);
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem('nexomente_show_kora', String(resolved));
    }
    set({ showKora: resolved });
  },

  toggleShowKora: () =>
    set((state) => {
      const next = !state.showKora;
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem('nexomente_show_kora', String(next));
      }
      return { showKora: next };
    }),

  completeOnboarding: () => {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem('nexomente_onboarding_done', 'true');
      localStorage.setItem('nexomente_tour_v1_status', 'completed');
    }
    set({ onboardingCompleted: true, tourStatus: 'completed' });
  },

  setChatResponseAnimation: (enabled) => {
    const resolved = Boolean(enabled);
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem('nexomente_chat_animation', String(resolved));
    }
    set({ chatResponseAnimation: resolved });
  },

  toggleChatResponseAnimation: () =>
    set((state) => {
      const next = !state.chatResponseAnimation;
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem('nexomente_chat_animation', String(next));
      }
      return { chatResponseAnimation: next };
    }),

  startTour: (mode = 'brief') =>
    set({
      tourActive: true,
      tourMode: mode === 'full' ? 'full' : 'brief',
      tourStepIndex: 0,
    }),

  goToTourStep: (index) =>
    set((state) => {
      if (!state.tourActive) return state;
      const safeIndex = Number.isFinite(index) ? Math.max(0, Math.floor(index)) : 0;
      return { tourStepIndex: safeIndex };
    }),

  nextTourStep: (totalSteps) =>
    set((state) => {
      if (!state.tourActive) return state;
      const maxIndex = Math.max(0, (totalSteps || 1) - 1);
      if (state.tourStepIndex >= maxIndex) {
        if (typeof localStorage !== 'undefined') {
          localStorage.setItem('nexomente_tour_v1_status', 'completed');
          localStorage.setItem('nexomente_onboarding_done', 'true');
        }
        return {
          tourActive: false,
          tourStepIndex: 0,
          tourStatus: 'completed',
          onboardingCompleted: true,
        };
      }
      return { tourStepIndex: state.tourStepIndex + 1 };
    }),

  prevTourStep: () =>
    set((state) => ({
      tourStepIndex: Math.max(0, state.tourStepIndex - 1),
    })),

  finishTour: (reason = 'completed') => {
    const validStatus = reason === 'skipped' ? 'skipped' : 'completed';
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem('nexomente_tour_v1_status', validStatus);
      localStorage.setItem('nexomente_onboarding_done', 'true');
    }
    set({
      tourActive: false,
      tourStepIndex: 0,
      tourStatus: validStatus,
      onboardingCompleted: true,
    });
  },
}));
