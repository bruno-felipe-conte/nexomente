import React, { useState, useEffect, useCallback } from 'react';
import PropTypes from 'prop-types';
import {
  ArrowLeft, Cpu, Layers, Database, FolderSync, Activity, Keyboard, ChevronDown
} from 'lucide-react';
import AIProviderSettings from './AIProviderSettings';
import FSRSSettings from './FSRSSettings';
import DataBackupSettings from './DataBackupSettings';
import SyncSettings from './SyncSettings';
import DiagnosticsSettings from './DiagnosticsSettings';
import ShortcutsReference from './ShortcutsReference';
import { useTranslation } from '../../lib/i18n';
import { useUIStore } from '../../store/useUIStore';

// Slot de extensão declarativo para seções avançadas (sem barra de abas)
export const ADVANCED_SECTIONS = [
  {
    id: 'ai',
    titleKey: 'settings.sections.aiTitle',
    title: 'Inteligência Artificial',
    subtitleKey: 'settings.sections.aiSub',
    subtitle: 'Provedor local GGUF, nuvem HTTP, presets e desempenho de hardware',
    icon: Cpu,
  },
  {
    id: 'fsrs',
    titleKey: 'settings.sections.fsrsTitle',
    title: 'Flashcards & FSRS',
    subtitleKey: 'settings.sections.fsrsSub',
    subtitle: 'Retenção de memória, passos de aprendizado e filtro de sanguessugas',
    icon: Layers,
  },
  {
    id: 'data',
    titleKey: 'settings.sections.dataTitle',
    title: 'Dados & Backup',
    subtitleKey: 'settings.sections.dataSub',
    subtitle: 'Exportação, restauração JSON/SQLite e zona de perigo',
    icon: Database,
  },
  {
    id: 'sync',
    titleKey: 'settings.sections.syncTitle',
    title: 'Sincronização E2EE',
    subtitleKey: 'settings.sections.syncSub',
    subtitle: 'Arquivo cifrado, pasta sincronizada ou WebDAV (opt-in)',
    icon: FolderSync,
  },
  {
    id: 'diagnostics',
    titleKey: 'settings.sections.diagTitle',
    title: 'Diagnóstico & Histórico de Erros',
    subtitleKey: 'settings.sections.diagSub',
    subtitle: 'Registro de falhas, causas, consequências e exportação para análise',
    icon: Activity,
  },
  {
    id: 'shortcuts',
    titleKey: 'settings.sections.shortcutsTitle',
    title: 'Atalhos de Teclado',
    subtitleKey: 'settings.sections.shortcutsSub',
    subtitle: 'Navegação rápida e produtividade no ecossistema',
    icon: Keyboard,
  },
];

export default function AdvancedSettingsFocusView({ onClose }) {
  const { t } = useTranslation();
  const requestedSection = useUIStore((s) => s.advancedSettingsSection);
  const [openSections, setOpenSections] = useState(() => ({
    ai: requestedSection ? requestedSection === 'ai' : true,
    fsrs: requestedSection === 'fsrs',
    data: requestedSection === 'data',
    sync: requestedSection === 'sync',
    diagnostics: requestedSection === 'diagnostics',
    shortcuts: requestedSection === 'shortcuts',
  }));
  const [isCriticalModalOpen, setIsCriticalModalOpen] = useState(false);
  const [prevRequestedSection, setPrevRequestedSection] = useState(requestedSection);

  if (requestedSection !== prevRequestedSection) {
    setPrevRequestedSection(requestedSection);
    if (requestedSection) {
      setOpenSections((prev) => (
        prev[requestedSection]
          ? prev
          : { ...prev, [requestedSection]: true }
      ));
    }
  }

  const toggleSection = (id) => {
    setOpenSections((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const handleModalOpenChange = useCallback((isOpen) => {
    setIsCriticalModalOpen(Boolean(isOpen));
  }, []);

  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && !isCriticalModalOpen) {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose, isCriticalModalOpen]);

  const renderSectionContent = (id) => {
    if (id === 'ai') return <AIProviderSettings />;
    if (id === 'fsrs') return <FSRSSettings />;
    if (id === 'data') return <DataBackupSettings onModalOpenChange={handleModalOpenChange} />;
    if (id === 'sync') return <SyncSettings />;
    if (id === 'diagnostics') return <DiagnosticsSettings />;
    if (id === 'shortcuts') return <ShortcutsReference />;
    return null;
  };

  return (
    <div
      data-testid="advanced-settings-focus-view"
      className="h-full w-full overflow-y-auto scrollbar-none bg-nx-void text-nx-text"
    >
      {/* Barra superior 100% pura: apenas seta apontando para a esquerda no canto superior esquerdo */}
      <div
        style={{ WebkitAppRegion: 'drag' }}
        className="sticky top-0 z-40 h-14 px-4 flex items-center bg-nx-void/90 backdrop-blur-md"
      >
        <button
          type="button"
          onClick={onClose}
          data-testid="close-advanced-settings"
          aria-label={t('settings.advanced.back', 'Voltar para configurações básicas')}
          title={t('settings.advanced.backTitle', 'Voltar (Esc)')}
          style={{ WebkitAppRegion: 'no-drag' }}
          className="w-11 h-11 rounded-xl flex items-center justify-center text-nx-dim hover:text-nx-bright hover:bg-nx-overlay/80 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-nx-primary"
        >
          <ArrowLeft size={20} />
        </button>
      </div>

      {/* Conteúdo centralizado sem abas, organizado em blocos expansíveis */}
      <div className="max-w-3xl mx-auto w-full px-4 md:px-6 pt-2 pb-16 space-y-4">
        <div className="pb-2">
          <h2 className="text-2xl font-serif font-bold text-nx-bright tracking-tight">
            {t('settings.advanced.title', 'Configurações Avançadas')}
          </h2>
          <p className="text-xs text-nx-dim mt-1">
            {t('settings.advanced.subtitle', 'Controles técnicos do motor neural, algoritmo FSRS, integridade de dados e atalhos.')}
          </p>
        </div>

        <div className="space-y-3">
          {ADVANCED_SECTIONS.map((section) => {
            const Icon = section.icon;
            const isOpen = Boolean(openSections[section.id]);
            return (
              <section
                key={section.id}
                data-testid={`advanced-section-${section.id}`}
                className="bg-nx-surface border border-nx-border rounded-2xl shadow-sm overflow-hidden"
              >
                <button
                  type="button"
                  onClick={() => toggleSection(section.id)}
                  aria-expanded={isOpen}
                  aria-controls={`advanced-panel-${section.id}`}
                  data-testid={`toggle-section-${section.id}`}
                  className="w-full p-5 flex items-center justify-between gap-4 text-left hover:bg-nx-overlay/40 transition-colors cursor-pointer"
                >
                  <div className="flex items-center gap-3.5 min-w-0">
                    <div className="w-10 h-10 rounded-xl bg-nx-depth border border-nx-border flex items-center justify-center text-nx-primary shrink-0">
                      <Icon size={18} />
                    </div>
                    <div className="min-w-0">
                      <h3 className="text-sm font-bold text-nx-bright">{t(section.titleKey, section.title)}</h3>
                      <p className="text-xs text-nx-dim truncate">{t(section.subtitleKey, section.subtitle)}</p>
                    </div>
                  </div>
                  <ChevronDown
                    size={18}
                    className={`text-nx-dim transition-transform duration-200 shrink-0 ${
                      isOpen ? 'rotate-180 text-nx-primary' : ''
                    }`}
                  />
                </button>

                {isOpen && (
                  <div
                    id={`advanced-panel-${section.id}`}
                    className="px-5 pb-5 pt-2 border-t border-nx-border"
                  >
                    {renderSectionContent(section.id)}
                  </div>
                )}
              </section>
            );
          })}
        </div>
      </div>
    </div>
  );
}

AdvancedSettingsFocusView.propTypes = {
  onClose: PropTypes.func.isRequired,
};
