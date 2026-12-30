import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import React from 'react';
import toast from 'react-hot-toast';
import SyncSettings from '../components/settings/SyncSettings';
import AdvancedSettingsFocusView, { ADVANCED_SECTIONS } from '../components/settings/AdvancedSettingsFocusView';

vi.mock('react-hot-toast', () => {
  const fn = vi.fn();
  fn.success = vi.fn();
  fn.error = vi.fn();
  return { default: fn };
});

describe('E27 — SyncSettings UI & Slot ADVANCED_SECTIONS (RF-E27-04)', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.clearAllMocks();
  });

  it('renderiza SyncSettings com os 3 modos e mantém campo de senha E2EE mascarado', () => {
    render(<SyncSettings />);

    expect(screen.getByTestId('sync-settings-card')).toBeTruthy();
    expect(screen.getByTestId('sync-mode-file')).toBeTruthy();
    expect(screen.getByTestId('sync-mode-folder')).toBeTruthy();
    expect(screen.getByTestId('sync-mode-webdav')).toBeTruthy();

    const pwdInput = screen.getByTestId('sync-e2ee-password');
    expect(pwdInput.getAttribute('type')).toBe('password');

    // Alterna para Pasta Sincronizada
    fireEvent.click(screen.getByTestId('sync-mode-folder'));
    expect(screen.getByTestId('btn-sync-pick-folder')).toBeTruthy();

    // Alterna para WebDAV
    fireEvent.click(screen.getByTestId('sync-mode-webdav'));
    expect(screen.getByTestId('sync-webdav-url')).toBeTruthy();
    expect(screen.getByTestId('sync-webdav-user')).toBeTruthy();
    expect(screen.getByTestId('sync-webdav-password').getAttribute('type')).toBe('password');
  });

  it('exige senha E2EE mínima de 6 caracteres e nunca salva a senha no localStorage', () => {
    render(<SyncSettings />);

    const pwdInput = screen.getByTestId('sync-e2ee-password');
    fireEvent.change(pwdInput, { target: { value: '12345' } });
    fireEvent.click(screen.getByTestId('btn-sync-push'));

    expect(toast.error).toHaveBeenCalledTimes(1);
    const metaRaw = localStorage.getItem('nexomente_sync_meta_v1') || '';
    expect(metaRaw).not.toContain('12345');
  });

  it('expõe a seção sync no slot ADVANCED_SECTIONS e expande SyncSettings em AdvancedSettingsFocusView', () => {
    expect(ADVANCED_SECTIONS.some((s) => s.id === 'sync')).toBe(true);

    render(<AdvancedSettingsFocusView onClose={() => {}} />);
    const toggle = screen.getByTestId('toggle-section-sync');
    expect(toggle).toBeTruthy();
    expect(screen.queryByTestId('sync-settings-card')).toBeNull();

    fireEvent.click(toggle);
    expect(screen.getByTestId('sync-settings-card')).toBeTruthy();
  });
});
