import React from 'react';

const SHORTCUTS = [
  { label: 'Virar Flashcard', keys: 'Espaço' },
  { label: 'Classificar Card (FSRS)', keys: '1, 2, 3, 4' },
  { label: 'Buscar Globalmente', keys: 'Ctrl + K' },
  { label: 'Abrir Copiloto Neural', keys: 'Ctrl + J' },
  { label: 'Nova Nota Rápida', keys: 'Ctrl + Shift + N' },
  { label: 'Alternar Barra Lateral', keys: 'Ctrl + B' },
];

export default function ShortcutsReference() {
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
