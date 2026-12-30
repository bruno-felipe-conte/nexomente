import { useState, useEffect, useRef } from 'react';
import PropTypes from 'prop-types';
import { Home, FileText, Layers, GitBranch, Menu, Mic, Settings, Sparkles } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { useUIStore } from '../../store/useUIStore';
import { useTranslation } from '../../lib/i18n';
import KoraProfileModal from '../gamification/KoraProfileModal';

export default function BottomNav({ currentPage, onNavigate }) {
  const { t } = useTranslation();
  const showDojo = useUIStore((s) => s.showDojo);
  const showKora = useUIStore((s) => s.showKora);
  const [menuOpen, setMenuOpen] = useState(false);
  const [koraModalOpen, setKoraModalOpen] = useState(false);
  const menuRef = useRef(null);

  useEffect(() => {
    if (!menuOpen) return undefined;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') setMenuOpen(false);
    };
    const onClickOutside = (e) => {
      if (menuRef.current && !menuRef.current.contains(e.target)) {
        setMenuOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    document.addEventListener('mousedown', onClickOutside);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('mousedown', onClickOutside);
    };
  }, [menuOpen]);

  const NAV_ITEMS = [
    { id: 'dashboard', icon: Home, label: t('nav.bottom.dashboard', 'Início') },
    { id: 'notes', icon: FileText, label: t('nav.bottom.notes', 'Notas') },
    { id: 'flashcards', icon: Layers, label: t('nav.bottom.cards', 'Cards') },
    { id: 'graph', icon: GitBranch, label: t('nav.bottom.graph', 'Grafo') },
  ];

  const isMenuRouteActive = currentPage === 'poemas' || currentPage === 'settings';

  const handleSelect = (pageId) => {
    setMenuOpen(false);
    onNavigate(pageId);
  };

  return (
    <>
    <nav
      ref={menuRef}
      aria-label={t('bottom.nav.aria', 'Navegação Inferior Mobile')}
      className="lg:hidden fixed bottom-0 left-0 right-0 z-[100] bg-nx-surface/95 backdrop-blur-md border-t border-nx-border shadow-[0_-4px_24px_rgba(44,38,35,0.08)] select-none"
    >
      <AnimatePresence>
        {menuOpen && (
          <motion.div
            data-testid="bottom-nav-menu-sheet"
            initial={{ opacity: 0, y: 10, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 8, scale: 0.96 }}
            transition={{ duration: 0.16 }}
            className="absolute bottom-full right-3 mb-2 min-w-[172px] p-1.5 rounded-2xl bg-nx-surface border border-nx-border shadow-xl space-y-1"
            role="menu"
          >
            {showDojo && (
              <button
                type="button"
                role="menuitem"
                data-testid="bottom-nav-menu-dojo"
                onClick={() => handleSelect('poemas')}
                className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
                  currentPage === 'poemas'
                    ? 'bg-nx-primary-bg text-nx-primary'
                    : 'text-nx-bright hover:bg-nx-overlay/70'
                }`}
              >
                <Mic size={16} />
                <span>{t('nav.bottom.dojo', 'Dojo')}</span>
              </button>
            )}
            {showKora && (
              <button
                type="button"
                role="menuitem"
                data-testid="bottom-nav-menu-kora"
                onClick={() => {
                  setMenuOpen(false);
                  setKoraModalOpen(true);
                }}
                className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-xs font-semibold text-nx-bright hover:bg-nx-overlay/70 transition-colors cursor-pointer"
              >
                <Sparkles size={16} className="text-nx-secondary" />
                <span>Kora</span>
              </button>
            )}
            <button
              type="button"
              role="menuitem"
              data-testid="bottom-nav-menu-settings"
              onClick={() => handleSelect('settings')}
              className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
                currentPage === 'settings'
                  ? 'bg-nx-primary-bg text-nx-primary'
                  : 'text-nx-bright hover:bg-nx-overlay/70'
              }`}
            >
              <Settings size={16} />
              <span>{t('nav.settings', 'Configurações')}</span>
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="w-full flex items-center justify-around px-2 pb-safe pt-1.5 h-16 max-w-lg mx-auto">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = currentPage === item.id;

          return (
            <button
              key={item.id}
              type="button"
              onClick={() => handleSelect(item.id)}
              className="relative flex flex-col items-center justify-center min-w-[56px] py-1 transition-colors cursor-pointer group"
            >
              {isActive && (
                <motion.div
                  layoutId="bottom-nav-indicator"
                  className="absolute -top-1.5 w-8 h-[2.5px] rounded-full bg-nx-primary"
                  transition={{ type: 'spring', stiffness: 500, damping: 35 }}
                />
              )}

              <div
                className={`flex items-center justify-center w-10 h-7 rounded-lg transition-colors ${
                  isActive
                    ? 'bg-nx-primary-bg text-nx-primary'
                    : 'text-nx-dim group-hover:text-nx-bright group-hover:bg-nx-overlay/60'
                }`}
              >
                <Icon size={18} strokeWidth={isActive ? 2.4 : 1.8} />
              </div>

              <span
                className={`text-[11px] font-sans font-semibold tracking-tight truncate mt-0.5 ${
                  isActive ? 'text-nx-primary font-bold' : 'text-nx-dim group-hover:text-nx-text'
                }`}
              >
                {item.label}
              </span>
            </button>
          );
        })}

        <button
          type="button"
          data-testid="bottom-nav-menu"
          aria-expanded={menuOpen}
          aria-haspopup="menu"
          onClick={() => setMenuOpen((prev) => !prev)}
          className="relative flex flex-col items-center justify-center min-w-[56px] py-1 transition-colors cursor-pointer group"
        >
          {isMenuRouteActive && (
            <motion.div
              layoutId="bottom-nav-indicator"
              className="absolute -top-1.5 w-8 h-[2.5px] rounded-full bg-nx-primary"
              transition={{ type: 'spring', stiffness: 500, damping: 35 }}
            />
          )}

          <div
            className={`flex items-center justify-center w-10 h-7 rounded-lg transition-colors ${
              menuOpen || isMenuRouteActive
                ? 'bg-nx-primary-bg text-nx-primary'
                : 'text-nx-dim group-hover:text-nx-bright group-hover:bg-nx-overlay/60'
            }`}
          >
            <Menu size={18} strokeWidth={menuOpen || isMenuRouteActive ? 2.4 : 1.8} />
          </div>

          <span
            className={`text-[11px] font-sans font-semibold tracking-tight truncate mt-0.5 ${
              menuOpen || isMenuRouteActive
                ? 'text-nx-primary font-bold'
                : 'text-nx-dim group-hover:text-nx-text'
            }`}
          >
            {t('nav.bottom.menu', 'Menu')}
          </span>
        </button>
      </div>
    </nav>
    <KoraProfileModal
      isOpen={koraModalOpen}
      onClose={() => setKoraModalOpen(false)}
      onNavigate={handleSelect}
    />
    </>
  );
}

BottomNav.propTypes = {
  currentPage: PropTypes.string,
  onNavigate: PropTypes.func.isRequired,
};
