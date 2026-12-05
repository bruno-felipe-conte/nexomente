import React from 'react';
import { useTranslation } from '../../lib/i18n';

export default function ShortcutsReference() {
  const { t } = useTranslation();

  const SHORTCUTS = [
    { label: t('shortcuts.navPages', 'Navegar entre páginas'), keys: 'Ctrl + 1..6' },
    { label: t('shortcuts.prevNext', 'Página Anterior / Próxima'), keys: 'Alt + ← / →' },
    { label: t('shortcuts.flip', 'Virar Flashcard'), keys: 'Espaço' },
    { label: t('shortcuts.rate', 'Classificar Card (FSRS)'), keys: '1, 2, 3, 4' },
    { label: t('shortcuts.search', 'Buscar Globalmente'), keys: 'Ctrl + K' },
    { label: t('shortcuts.copilot', 'Abrir Copiloto Neural'), keys: 'Ctrl + J' },
    { label: t('shortcuts.newNote', 'Nova Nota Rápida'), keys: 'Ctrl + Shift + N' },
    { label: t('shortcuts.sidebar', 'Alternar Barra Lateral'), keys: 'Ctrl + B' },
  ];

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
      {SHORTCUTS.map((item) => (
        <div
          key={item.keys}
          className="p-3 bg-nx-depth/50 border border-nx-border rounded-xl flex items-center justify-between gap-3"
        >
          <span className="text-nx-dim">{item.label}</span>
          <kbd className="px-2 py-1 bg-nx-surface border border-nx-border rounded font-mono text-[10px] text-nx-bright shrink-0">
            {item.keys}
          </kbd>
        </div>
      ))}
    </div>
  );
}
