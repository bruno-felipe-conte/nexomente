import React, { useState, useEffect } from 'react';
import PropTypes from 'prop-types';
import {
  User, Palette, Globe, Bell, Check, SlidersHorizontal, ChevronRight, Sparkles, Compass, BookOpen, Calendar, Layers
} from 'lucide-react';
import toast from 'react-hot-toast';
import { useUIStore } from '../../store/useUIStore';
import { useTranslation } from '../../lib/i18n';
import { getErrorStats, subscribeErrorHistory } from '../../core/errorCenter';
import {
  getReminderConfig,
  saveReminderConfig,
  downloadStudyReminderIcs,
  getNotificationPermissionStatus,
  requestNotificationPermission,
} from '../../lib/reminders/studyReminders';

const LANGUAGES = [
  { id: 'pt-BR', label: 'Português (Brasil)', flag: '🇧🇷', desc: 'Interface e prompts em português' },
  { id: 'en-US', label: 'English (US)', flag: '🇺🇸', desc: 'Interface and English prompts' },
  { id: 'es-ES', label: 'Español', flag: '🇪🇸', desc: 'Interfaz y prompts en español' },
];

export default function BasicSettingsView({ onOpenAdvanced }) {
  const {
    userName: globalUserName,
    setUserName: setGlobalUserName,
    theme,
    toggleTheme,
    chatResponseAnimation,
    toggleChatResponseAnimation,
    showDojo,
    toggleShowDojo,
    showKora,
    toggleShowKora,
    startTour,
  } = useUIStore();
  const { locale, setLocale, t } = useTranslation();

  const [userName, setUserName] = useState(() => globalUserName);
  const [notifStudy, setNotifStudy] = useState(() => getReminderConfig().enabled);
  const [notifTime, setNotifTime] = useState(() => getReminderConfig().time);
  const [notifPermission, setNotifPermission] = useState(() => getNotificationPermissionStatus());
  const [errorCount, setErrorCount] = useState(() => {
    const s = getErrorStats();
    return s.critical + s.error;
  });

  useEffect(() => {
    return subscribeErrorHistory(() => {
      const s = getErrorStats();
      setErrorCount(s.critical + s.error);
    });
  }, []);

  const handleSaveProfile = () => {
    setGlobalUserName(userName);
    toast.success(t('settings.profile.updated', 'Perfil atualizado com sucesso'));
  };

  const handleSelectLanguage = (langId) => {
    setLocale(langId);
    toast.success(`${LANGUAGES.find((l) => l.id === langId)?.label || langId}`);
  };

  const handleToggleNotif = async () => {
    const next = !notifStudy;
    if (next) {
      const perm = await requestNotificationPermission();
      setNotifPermission(perm);
    }
    setNotifStudy(next);
    saveReminderConfig({ enabled: next, time: notifTime });
    toast.success(t('settings.saved', 'Configuração salva'));
  };

  const handleReminderTimeChange = (e) => {
    const val = e.target.value;
    setNotifTime(val);
    saveReminderConfig({ enabled: notifStudy, time: val });
  };

  const handleDownloadIcs = () => {
    downloadStudyReminderIcs({
      time: notifTime,
      title: t('settings.reminders.icsEventTitle', 'NexoMente — Revisão Diária'),
      description: t('settings.reminders.icsEventDesc', 'Hora da sua revisão espaçada (FSRS) e leitura de notas no NexoMente.'),
    });
    toast.success(t('settings.reminders.icsDownloaded', 'Rotina exportada para Agenda (.ics)!'));
  };

  return (
    <div className="main-content h-full overflow-y-auto scrollbar-thin bg-nx-void">
      <div className="max-w-3xl mx-auto w-full px-4 pt-3 pb-6 md:px-6 md:pt-4 space-y-3">
        {/* Cabeçalho Compacto */}
        <header className="flex flex-wrap items-baseline justify-between gap-2 pb-1">
          <h2 className="text-lg font-serif font-bold text-nx-bright tracking-tight">{t('settings.title', 'Configurações')}</h2>
          <p className="text-xs text-nx-dim">
            {t('settings.basic.subtitle', 'Preferências essenciais do seu ambiente de estudos.')}
          </p>
        </header>

        {/* 1 & 2. Perfil + Aparência lado a lado em >= md */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {/* 1. Perfil */}
          <section className="p-3.5 bg-nx-surface border border-nx-border rounded-2xl shadow-sm space-y-2.5">
            <div className="flex items-center gap-2 text-sm font-bold text-nx-bright">
              <User size={16} className="text-nx-primary" />
              <span>{t('settings.profile.title', 'Perfil')}</span>
            </div>
            <div className="flex flex-col sm:flex-row gap-2">
              <input
                type="text"
                aria-label={t('settings.profile.label', 'Seu Nome / Apelido')}
                value={userName}
                onChange={(e) => setUserName(e.target.value)}
                placeholder={t('settings.profile.placeholder', 'Seu nome ou apelido...')}
                className="flex-1 min-w-0 bg-nx-depth border border-nx-border rounded-xl px-3 py-2 text-xs text-nx-bright focus:border-nx-primary focus:outline-none"
              />
              <button
                type="button"
                onClick={handleSaveProfile}
                className="px-3.5 py-2 bg-nx-primary text-white rounded-xl font-bold text-xs hover:bg-nx-primary-hover transition-all cursor-pointer shrink-0"
              >
                {t('settings.profile.save', 'Salvar Perfil')}
              </button>
            </div>
          </section>

          {/* 2. Aparência */}
          <section className="p-3.5 bg-nx-surface border border-nx-border rounded-2xl shadow-sm space-y-2.5">
            <div className="flex items-center gap-2 text-sm font-bold text-nx-bright">
              <Palette size={16} className="text-nx-primary" />
              <span>{t('settings.appearance.title', 'Aparência')}</span>
            </div>
            <div className="p-2.5 rounded-xl bg-nx-depth/50 border border-nx-border flex items-center justify-between gap-2.5">
              <div className="min-w-0">
                <p className="text-xs font-bold text-nx-bright truncate">
                  {theme === 'roasted'
                    ? t('settings.appearance.roasted', 'Modo Café Torrado')
                    : t('settings.appearance.vanilla', 'Modo Papel & Café')}
                </p>
                <p className="text-[11px] text-nx-dim mt-0.5 truncate">
                  {theme === 'roasted'
                    ? t('settings.appearance.roastedSub', 'Noturno / Luz de Velas')
                    : t('settings.appearance.vanillaSub', 'Diurno / Vanilla-Reader')}
                </p>
              </div>
              <button
                type="button"
                onClick={toggleTheme}
                className="nx-btn-primary px-3 py-1.5 text-xs font-semibold cursor-pointer shrink-0"
              >
                {t('settings.appearance.toggle', 'Alternar Tema')}
              </button>
            </div>
          </section>
        </div>

        {/* 3. Idioma */}
        <section className="p-3.5 bg-nx-surface border border-nx-border rounded-2xl shadow-sm space-y-2">
          <div className="flex items-center gap-2 text-sm font-bold text-nx-bright">
            <Globe size={16} className="text-nx-secondary" />
            <span>{t('settings.language.title', 'Idioma')}</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            {LANGUAGES.map((item) => {
              const isSelected = locale === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleSelectLanguage(item.id)}
                  className={`flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl border transition-all cursor-pointer ${
                    isSelected
                      ? 'bg-nx-overlay border-nx-primary text-nx-bright shadow-sm ring-1 ring-nx-primary'
                      : 'bg-nx-depth/40 border-nx-border text-nx-dim hover:bg-nx-overlay/60 hover:text-nx-bright'
                  }`}
                >
                  <span className="flex items-center gap-2 min-w-0">
                    <span className="text-base shrink-0">{item.flag}</span>
                    <span className="text-xs font-bold text-nx-bright truncate">{item.label}</span>
                  </span>
                  {isSelected && (
                    <span className="w-4 h-4 rounded-full bg-nx-primary flex items-center justify-center text-white shrink-0">
                      <Check size={10} strokeWidth={3} />
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </section>

        {/* 4. Notificações & Experiência */}
        <section className="p-3.5 bg-nx-surface border border-nx-border rounded-2xl shadow-sm space-y-3">
          <div className="space-y-2.5">
            <div className="flex items-center justify-between gap-4">
              <div className="flex flex-col gap-0.5">
                <span className="text-sm font-bold text-nx-bright flex items-center gap-2">
                  <Bell size={16} className="text-nx-accent" /> {t('settings.reminders.title', 'Lembretes de Revisão')}
                </span>
                <span className="text-xs text-nx-dim">
                  {t('settings.reminders.desc', 'Notifica localmente com o app aberto no horário escolhido quando houver flashcards pendentes.')}
                </span>
              </div>
              <button
                type="button"
                data-testid="toggle-reminders"
                onClick={handleToggleNotif}
                aria-label={t('settings.reminders.label', 'Alternar lembretes de revisão')}
                aria-pressed={notifStudy}
                className={`w-11 h-6 rounded-full p-1 transition-colors cursor-pointer shrink-0 ${
                  notifStudy ? 'bg-nx-primary' : 'bg-nx-border'
                }`}
              >
                <div
                  className={`w-4 h-4 bg-white rounded-full transition-transform ${
                    notifStudy ? 'translate-x-5' : 'translate-x-0'
                  }`}
                />
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 pl-0 sm:pl-6">
              {notifStudy && (
                <label className="inline-flex items-center gap-2 text-xs text-nx-dim">
                  <span>{t('settings.reminders.timeLabel', 'Horário diário:')}</span>
                  <input
                    type="time"
                    data-testid="reminder-time-input"
                    value={notifTime}
                    onChange={handleReminderTimeChange}
                    className="bg-nx-depth border border-nx-border rounded-lg px-2 py-1 text-xs font-mono text-nx-bright focus:border-nx-primary focus:outline-none"
                  />
                </label>
              )}
              <button
                type="button"
                data-testid="btn-download-ics"
                onClick={handleDownloadIcs}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-nx-depth border border-nx-border hover:border-nx-primary/50 text-xs font-semibold text-nx-bright transition-colors cursor-pointer"
              >
                <Calendar size={13} className="text-nx-primary" />
                <span>{t('settings.reminders.icsBtn', 'Adicionar rotina à Agenda (.ics)')}</span>
              </button>
              {notifStudy && notifPermission === 'denied' && (
                <span className="text-[11px] text-nx-warning">
                  {t('settings.reminders.permDenied', 'Permissão de notificação bloqueada no navegador; use o arquivo .ics.')}
                </span>
              )}
              {notifStudy && notifPermission === 'unsupported' && (
                <span className="text-[11px] text-nx-dim">
                  {t('settings.reminders.permUnsupported', 'Notificações indisponíveis neste navegador; use o arquivo .ics.')}
                </span>
              )}
            </div>
          </div>

          <div className="pt-3 border-t border-nx-border/60 flex items-center justify-between gap-4">
            <div className="flex flex-col gap-0.5">
              <span className="text-sm font-bold text-nx-bright flex items-center gap-2">
                <Sparkles size={16} className="text-nx-primary" /> {t('settings.chatAnim.title', 'Animação das Respostas no Chat')}
              </span>
              <span className="text-xs text-nx-dim">
                {t('settings.chatAnim.desc', 'Revelar progressivamente as respostas do Copiloto com efeito suave de digitação.')}
              </span>
            </div>
            <button
              type="button"
              data-testid="toggle-chat-animation"
              onClick={toggleChatResponseAnimation}
              aria-label={t('settings.chatAnim.label', 'Alternar animação das respostas no chat')}
              aria-pressed={chatResponseAnimation}
              className={`w-11 h-6 rounded-full p-1 transition-colors cursor-pointer shrink-0 ${
                chatResponseAnimation ? 'bg-nx-primary' : 'bg-nx-border'
              }`}
            >
              <div
                className={`w-4 h-4 bg-white rounded-full transition-transform ${
                  chatResponseAnimation ? 'translate-x-5' : 'translate-x-0'
                }`}
              />
            </button>
          </div>

          <div className="pt-3 border-t border-nx-border/60 space-y-2.5">
            <span className="text-xs font-bold uppercase tracking-wider text-nx-dim flex items-center gap-1.5">
              <Layers size={13} className="text-nx-secondary" />
              {t('settings.modules.title', 'Módulos Opcionais')}
            </span>
            <div className="flex items-center justify-between gap-4">
              <div className="flex flex-col gap-0.5">
                <span className="text-sm font-bold text-nx-bright">{t('settings.modules.dojoTitle', 'Dojo de Poesia & Oratória')}</span>
                <span className="text-xs text-nx-dim">{t('settings.modules.dojoDesc', 'Exibir o Dojo na navegação e no painel inicial.')}</span>
              </div>
              <button
                type="button"
                data-testid="toggle-show-dojo"
                onClick={toggleShowDojo}
                aria-label={t('settings.modules.dojoLabel', 'Alternar exibição do Dojo')}
                aria-pressed={showDojo}
                className={`w-11 h-6 rounded-full p-1 transition-colors cursor-pointer shrink-0 ${
                  showDojo ? 'bg-nx-primary' : 'bg-nx-border'
                }`}
              >
                <div className={`w-4 h-4 bg-white rounded-full transition-transform ${showDojo ? 'translate-x-5' : 'translate-x-0'}`} />
              </button>
            </div>
            <div className="flex items-center justify-between gap-4">
              <div className="flex flex-col gap-0.5">
                <span className="text-sm font-bold text-nx-bright">{t('settings.modules.koraTitle', 'Companheiro Kora (Gamificação)')}</span>
                <span className="text-xs text-nx-dim">{t('settings.modules.koraDesc', 'Exibir o card da Kora (nível e XP) na barra lateral.')}</span>
              </div>
              <button
                type="button"
                data-testid="toggle-show-kora"
                onClick={toggleShowKora}
                aria-label={t('settings.modules.koraLabel', 'Alternar exibição da Kora')}
                aria-pressed={showKora}
                className={`w-11 h-6 rounded-full p-1 transition-colors cursor-pointer shrink-0 ${
                  showKora ? 'bg-nx-primary' : 'bg-nx-border'
                }`}
              >
                <div className={`w-4 h-4 bg-white rounded-full transition-transform ${showKora ? 'translate-x-5' : 'translate-x-0'}`} />
              </button>
            </div>
          </div>
        </section>

        {/* 5. Guia & Tour Interativo */}
        <section
          data-tour="settings-tour-card"
          data-testid="settings-tour-card"
          className="p-3.5 bg-nx-surface border border-nx-border rounded-2xl shadow-sm space-y-2.5"
        >
          <div className="flex flex-col gap-0.5">
            <span className="text-sm font-bold text-nx-bright flex items-center gap-2">
              <Compass size={16} className="text-nx-primary" /> {t('settings.tour.title', 'Guia & Tour do App')}
            </span>
            <span className="text-xs text-nx-dim">
              {t('settings.tour.desc', 'Esqueceu alguma função? Reveja o resumo rápido ou explore todo o ecossistema passo a passo.')}
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              data-testid="btn-start-brief-tour"
              onClick={() => startTour('brief')}
              className="px-3.5 py-2 rounded-xl bg-nx-depth border border-nx-border hover:border-nx-primary/50 text-xs font-semibold text-nx-bright transition-colors cursor-pointer inline-flex items-center gap-1.5"
            >
              <Compass size={14} className="text-nx-secondary" />
              <span>{t('settings.tour.briefBtn', 'Rever Tour Breve (6 passos)')}</span>
            </button>
            <button
              type="button"
              data-testid="btn-start-full-tour"
              onClick={() => startTour('full')}
              className="px-3.5 py-2 rounded-xl bg-nx-primary hover:bg-nx-primary-hover text-white text-xs font-bold transition-colors cursor-pointer inline-flex items-center gap-1.5"
            >
              <BookOpen size={14} />
              <span>{t('settings.tour.fullBtn', 'Iniciar Tour Completo (11 passos)')}</span>
            </button>
          </div>
        </section>

        {/* 6. Gatilho Único para Modo Foco Avançado */}
        <div className="pt-2 border-t border-nx-border">
          <button
            type="button"
            data-testid="open-advanced-settings"
            data-tour="open-advanced-settings"
            aria-label={t('settings.advanced.cardAria', 'Abrir configurações avançadas')}
            onClick={onOpenAdvanced}
            className="w-full p-3 bg-nx-surface hover:bg-nx-overlay/70 border border-nx-border hover:border-nx-primary/40 rounded-2xl transition-all cursor-pointer flex items-center justify-between gap-3 text-left group shadow-sm"
          >
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-9 h-9 rounded-xl bg-nx-depth border border-nx-border flex items-center justify-center text-nx-dim group-hover:text-nx-primary transition-colors shrink-0">
                <SlidersHorizontal size={17} />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="text-sm font-bold text-nx-bright">{t('settings.advanced.cardTitle', 'Avançado')}</span>
                  {errorCount > 0 && (
                    <span
                      data-testid="advanced-error-badge"
                      className="px-2 py-0.5 rounded-full bg-nx-error/15 border border-nx-error/30 text-[10px] font-bold text-nx-error"
                    >
                      {errorCount === 1
                        ? t('settings.advanced.errorOne', '1 erro')
                        : t('settings.advanced.errorMany', '{count} erros', { count: errorCount })}
                    </span>
                  )}
                </div>
                <span className="block text-xs text-nx-dim leading-snug">
                  {t('settings.advanced.cardDesc', 'IA local e nuvem, FSRS, backup, diagnóstico de erros e reset')}
                </span>
              </div>
            </div>
            <ChevronRight
              size={18}
              className="text-nx-dim group-hover:text-nx-primary group-hover:translate-x-0.5 transition-all shrink-0"
            />
          </button>
        </div>
      </div>
    </div>
  );
}

BasicSettingsView.propTypes = {
  onOpenAdvanced: PropTypes.func.isRequired,
};
