import React, { useState, useEffect, useRef } from 'react';
import {
  Cloud,
  FolderSync,
  FileLock2,
  Upload,
  Download,
  Lock,
  CheckCircle2,
  AlertCircle,
  Loader2,
} from 'lucide-react';
import toast from 'react-hot-toast';
import Card from '../ui/Card';
import { useTranslation } from '../../lib/i18n';
import { getDB, saveDB, useDBStore } from '../../store/useDBStore';
import { MIN_BACKUP_PASSWORD_LENGTH } from '../../lib/storage/backupCrypto';
import { getSecretSync, hydrateSecret, setSecret } from '../../lib/storage/secureStorage';
import {
  loadThreads as loadCopilotThreads,
  saveThreads as saveCopilotThreads,
} from '../../lib/ai/copilotThreads';
import {
  WEBDAV_SECRET_KEY,
  getSyncMeta,
  saveSyncMeta,
  buildEncryptedSyncEnvelope,
  parseAndApplySyncEnvelope,
  downloadSyncFile,
  pushToSyncFolder,
  pullFromSyncFolder,
  pushToWebDav,
  pullFromWebDav,
} from '../../lib/storage/syncEngine';

const MODES = [
  { id: 'file', icon: FileLock2, labelKey: 'settings.sync.modeFile', fallback: 'Arquivo Cifrado' },
  { id: 'folder', icon: FolderSync, labelKey: 'settings.sync.modeFolder', fallback: 'Pasta Sincronizada' },
  { id: 'webdav', icon: Cloud, labelKey: 'settings.sync.modeWebdav', fallback: 'WebDAV (HTTPS)' },
];

export default function SyncSettings() {
  const { t } = useTranslation();
  const [meta, setMeta] = useState(() => getSyncMeta());
  const [e2eePassword, setE2eePassword] = useState('');
  const [webdavUrl, setWebdavUrl] = useState(() => getSyncMeta().webdavUrl || '');
  const [webdavUser, setWebdavUser] = useState(() => getSyncMeta().webdavUser || '');
  const [webdavPassword, setWebdavPassword] = useState(() => getSecretSync(WEBDAV_SECRET_KEY));
  const [busy, setBusy] = useState(null); // 'push' | 'pull' | null
  const [statusMessage, setStatusMessage] = useState(null);
  const dirHandleRef = useRef(null);
  const fileInputRef = useRef(null);

  useEffect(() => {
    let active = true;
    hydrateSecret(WEBDAV_SECRET_KEY)
      .then((val) => {
        if (active && val) setWebdavPassword(val);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const persistMeta = (updates) => {
    const next = saveSyncMeta(updates);
    setMeta(next);
    return next;
  };

  const handleModeChange = (mode) => {
    setStatusMessage(null);
    persistMeta({ mode });
  };

  const handlePickFolder = async () => {
    try {
      if (typeof window !== 'undefined' && typeof window.electronAPI?.selectFolder === 'function') {
        const res = await window.electronAPI.selectFolder();
        const folderPath = res?.data?.path || res?.path || null;
        if (folderPath) {
          await window.electronAPI.setConfig?.('syncFolder', folderPath);
          persistMeta({ syncFolder: folderPath });
          toast.success(t('settings.sync.folderSelected', 'Pasta de sincronização configurada!'));
        }
        return;
      }
      if (typeof window !== 'undefined' && typeof window.showDirectoryPicker === 'function') {
        const handle = await window.showDirectoryPicker();
        dirHandleRef.current = handle;
        persistMeta({ syncFolder: handle.name || 'Pasta selecionada' });
        toast.success(t('settings.sync.folderSelected', 'Pasta de sincronização configurada!'));
        return;
      }
      toast.error(
        t('settings.sync.folderUnsupported', 'Use o modo "Arquivo Cifrado" ou o Desktop Electron neste navegador.')
      );
    } catch (err) {
      if (err?.name !== 'AbortError') {
        toast.error(err?.message || t('settings.sync.folderErr', 'Não foi possível selecionar a pasta.'));
      }
    }
  };

  const handleSaveWebDav = async () => {
    try {
      persistMeta({ webdavUrl: webdavUrl.trim(), webdavUser: webdavUser.trim() });
      await setSecret(WEBDAV_SECRET_KEY, webdavPassword);
      toast.success(t('settings.sync.webdavSaved', 'Credenciais WebDAV salvas com proteção local.'));
    } catch (err) {
      toast.error(err?.message || t('settings.sync.webdavSaveErr', 'Erro ao salvar credenciais WebDAV.'));
    }
  };

  const ensurePassword = () => {
    if (e2eePassword.length < MIN_BACKUP_PASSWORD_LENGTH) {
      toast.error(
        t('settings.sync.passwordMinErr', 'Informe uma senha E2EE com pelo menos 6 caracteres.')
      );
      return false;
    }
    return true;
  };

  const handlePush = async () => {
    if (!ensurePassword()) return;
    const db = getDB();
    if (!db || typeof db.export !== 'function') {
      toast.error(t('settings.backup.dbNotReady', 'Banco de dados ainda não inicializado'));
      return;
    }

    setBusy('push');
    setStatusMessage(null);
    try {
      const sqliteBytes = new Uint8Array(db.export());
      const envelope = await buildEncryptedSyncEnvelope({
        sqliteBytes,
        copilotThreads: loadCopilotThreads(),
        password: e2eePassword,
      });

      if (meta.mode === 'file') {
        downloadSyncFile(envelope);
      } else if (meta.mode === 'folder') {
        await pushToSyncFolder({ envelope, dirHandle: dirHandleRef.current });
      } else if (meta.mode === 'webdav') {
        await setSecret(WEBDAV_SECRET_KEY, webdavPassword);
        persistMeta({ webdavUrl: webdavUrl.trim(), webdavUser: webdavUser.trim() });
        await pushToWebDav({
          url: webdavUrl.trim(),
          username: webdavUser.trim(),
          password: webdavPassword,
          envelope,
        });
      }

      const nowIso = new Date().toISOString();
      persistMeta({ lastSyncAt: nowIso, lastDirection: 'push' });
      const msg = t('settings.sync.pushOk', 'Snapshot E2EE enviado com sucesso!');
      setStatusMessage({ ok: true, text: msg });
      toast.success(msg);
    } catch (err) {
      const msg = err?.message || t('settings.sync.pushErr', 'Falha ao enviar snapshot E2EE.');
      setStatusMessage({ ok: false, text: msg });
      toast.error(msg);
    } finally {
      setBusy(null);
    }
  };

  const applyEnvelope = async (envelope) => {
    const db = getDB();
    if (!db) {
      throw new Error(t('settings.backup.dbNotReady', 'Banco de dados ainda não inicializado'));
    }
    const result = await parseAndApplySyncEnvelope({
      envelope,
      password: e2eePassword,
      targetDb: db,
      currentThreads: loadCopilotThreads(),
    });
    saveDB();
    saveCopilotThreads(result.mergedThreads);
    useDBStore.getState().incrementVersion?.();
    const nowIso = new Date().toISOString();
    persistMeta({ lastSyncAt: nowIso, lastDirection: 'pull' });
    const msg = t(
      'settings.sync.pullOk',
      'Sync concluído: {inserted} novo(s), {updated} atualizado(s), {skipped} mantido(s).',
      result.mergeSummary
    );
    setStatusMessage({ ok: true, text: msg });
    toast.success(msg);
  };

  const handlePull = async () => {
    if (!ensurePassword()) return;
    if (meta.mode === 'file') {
      fileInputRef.current?.click();
      return;
    }
    setBusy('pull');
    setStatusMessage(null);
    try {
      const envelope =
        meta.mode === 'folder'
          ? await pullFromSyncFolder({ dirHandle: dirHandleRef.current })
          : await pullFromWebDav({
              url: webdavUrl.trim(),
              username: webdavUser.trim(),
              password: webdavPassword,
            });
      await applyEnvelope(envelope);
    } catch (err) {
      const msg = err?.message || t('settings.sync.pullErr', 'Falha ao puxar/mesclar snapshot E2EE.');
      setStatusMessage({ ok: false, text: msg });
      toast.error(msg);
    } finally {
      setBusy(null);
    }
  };

  const handleFilePull = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setBusy('pull');
    setStatusMessage(null);
    try {
      const envelope = JSON.parse(await file.text());
      await applyEnvelope(envelope);
    } catch (err) {
      const msg = err?.message || t('settings.sync.pullErr', 'Falha ao puxar/mesclar snapshot E2EE.');
      setStatusMessage({ ok: false, text: msg });
      toast.error(msg);
    } finally {
      setBusy(null);
    }
  };

  return (
    <Card className="bg-nx-depth/40 border-nx-border p-5 space-y-4" data-testid="sync-settings-card">
      <div className="space-y-1">
        <p className="text-sm font-bold text-nx-bright flex items-center gap-2">
          <FolderSync size={16} className="text-nx-primary" />
          {t('settings.sync.title', 'Sincronização Multi-Dispositivo (E2EE)')}
        </p>
        <p className="text-xs text-nx-dim">
          {t(
            'settings.sync.desc',
            'Opcional e sob seu controle: todo snapshot sai cifrado com AES-256-GCM e é mesclado sem sobrescrever notas mais recentes.'
          )}
        </p>
      </div>

      {/* Seletor de transporte */}
      <div className="flex flex-wrap gap-2">
        {MODES.map((m) => {
          const Icon = m.icon;
          const active = meta.mode === m.id;
          return (
            <button
              key={m.id}
              type="button"
              data-testid={`sync-mode-${m.id}`}
              onClick={() => handleModeChange(m.id)}
              className={`px-3 py-2 rounded-xl border text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer ${
                active
                  ? 'bg-nx-primary-bg border-nx-primary text-nx-primary'
                  : 'bg-nx-surface border-nx-border text-nx-dim hover:text-nx-bright'
              }`}
            >
              <Icon size={14} />
              <span>{t(m.labelKey, m.fallback)}</span>
            </button>
          );
        })}
      </div>

      {/* Senha E2EE (nunca persistida) */}
      <div className="space-y-1">
        <label className="text-[10px] font-bold uppercase tracking-wider text-nx-dim flex items-center gap-1">
          <Lock size={11} className="text-nx-primary" />
          {t('settings.sync.e2eePasswordLabel', 'Senha E2EE (não é salva no dispositivo)')}
        </label>
        <input
          type="password"
          data-testid="sync-e2ee-password"
          value={e2eePassword}
          onChange={(e) => setE2eePassword(e.target.value)}
          placeholder={t('settings.sync.e2eePasswordPlaceholder', 'Senha para cifrar/decifrar (mín. 6 caracteres)...')}
          className="w-full bg-nx-surface border border-nx-border rounded-xl px-3.5 py-2 text-xs font-mono text-nx-bright focus:border-nx-primary focus:outline-none"
        />
      </div>

      {/* Configurações específicas do modo */}
      {meta.mode === 'folder' && (
        <div className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-xl bg-nx-surface border border-nx-border">
          <div className="min-w-0 text-xs">
            <p className="font-semibold text-nx-bright">
              {meta.syncFolder || t('settings.sync.noFolder', 'Nenhuma pasta selecionada')}
            </p>
            <p className="text-[11px] text-nx-dim">
              {t('settings.sync.folderHint', 'Aponte para uma pasta do Google Drive, OneDrive, iCloud ou Syncthing.')}
            </p>
          </div>
          <button
            type="button"
            data-testid="btn-sync-pick-folder"
            onClick={handlePickFolder}
            className="px-3 py-1.5 rounded-lg bg-nx-depth border border-nx-border hover:border-nx-primary/50 text-xs font-semibold text-nx-bright cursor-pointer"
          >
            {t('settings.sync.pickFolderBtn', 'Escolher Pasta')}
          </button>
        </div>
      )}

      {meta.mode === 'webdav' && (
        <div className="space-y-2.5 p-3 rounded-xl bg-nx-surface border border-nx-border">
          <input
            type="url"
            data-testid="sync-webdav-url"
            value={webdavUrl}
            onChange={(e) => setWebdavUrl(e.target.value)}
            placeholder="https://seu-servidor/remote.php/dav/files/usuario/nexomente"
            className="w-full bg-nx-depth border border-nx-border rounded-lg px-3 py-2 text-xs font-mono text-nx-bright focus:border-nx-primary focus:outline-none"
          />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <input
              type="text"
              data-testid="sync-webdav-user"
              value={webdavUser}
              onChange={(e) => setWebdavUser(e.target.value)}
              placeholder={t('settings.sync.webdavUserPlaceholder', 'Usuário WebDAV')}
              className="w-full bg-nx-depth border border-nx-border rounded-lg px-3 py-2 text-xs text-nx-bright focus:border-nx-primary focus:outline-none"
            />
            <input
              type="password"
              data-testid="sync-webdav-password"
              value={webdavPassword}
              onChange={(e) => setWebdavPassword(e.target.value)}
              placeholder={t('settings.sync.webdavPassPlaceholder', 'Senha / App Token')}
              className="w-full bg-nx-depth border border-nx-border rounded-lg px-3 py-2 text-xs font-mono text-nx-bright focus:border-nx-primary focus:outline-none"
            />
          </div>
          <div className="flex justify-end">
            <button
              type="button"
              data-testid="btn-sync-save-webdav"
              onClick={handleSaveWebDav}
              className="px-3 py-1.5 rounded-lg bg-nx-depth border border-nx-border hover:border-nx-primary/50 text-xs font-semibold text-nx-bright cursor-pointer"
            >
              {t('settings.sync.saveWebdavBtn', 'Salvar Credenciais')}
            </button>
          </div>
        </div>
      )}

      {/* Ações Push / Pull */}
      <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            data-testid="btn-sync-push"
            disabled={busy !== null}
            onClick={handlePush}
            className="flex items-center gap-2 px-4 py-2.5 nx-btn-primary rounded-xl text-xs font-bold disabled:opacity-40 cursor-pointer"
          >
            {busy === 'push' ? <Loader2 size={14} className="animate-spin" /> : <Upload size={14} />}
            <span>{t('settings.sync.pushBtn', 'Enviar Alterações (Push)')}</span>
          </button>
          <button
            type="button"
            data-testid="btn-sync-pull"
            disabled={busy !== null}
            onClick={handlePull}
            className="flex items-center gap-2 px-4 py-2.5 bg-nx-surface hover:bg-nx-overlay border border-nx-border rounded-xl text-xs font-bold text-nx-bright disabled:opacity-40 cursor-pointer"
          >
            {busy === 'pull' ? <Loader2 size={14} className="animate-spin" /> : <Download size={14} />}
            <span>{t('settings.sync.pullBtn', 'Puxar e Mesclar (Pull)')}</span>
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept=".json"
            onChange={handleFilePull}
            className="hidden"
          />
        </div>

        {meta.lastSyncAt && (
          <span className="text-[11px] font-mono text-nx-dim">
            {t('settings.sync.lastSync', 'Último sync ({dir}): {time}', {
              dir: meta.lastDirection === 'pull' ? 'Pull' : 'Push',
              time: new Date(meta.lastSyncAt).toLocaleString(),
            })}
          </span>
        )}
      </div>

      {statusMessage && (
        <div
          data-testid="sync-status-message"
          className={`p-2.5 rounded-xl border text-xs flex items-center gap-2 ${
            statusMessage.ok
              ? 'bg-nx-success-bg border-nx-success/30 text-nx-success'
              : 'bg-nx-error-bg border-nx-error/30 text-nx-error'
          }`}
        >
          {statusMessage.ok ? <CheckCircle2 size={14} /> : <AlertCircle size={14} />}
          <span>{statusMessage.text}</span>
        </div>
      )}
    </Card>
  );
}
