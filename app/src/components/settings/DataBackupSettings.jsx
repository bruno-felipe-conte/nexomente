import React, { useState, useRef, useEffect } from 'react';
import PropTypes from 'prop-types';
import { Database, Trash2, Download, Upload, AlertTriangle, Sparkles, Lock } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import toast from 'react-hot-toast';
import Card from '../ui/Card';
import { purgeAllStorage, saveSnapshotToIndexedDB, loadSnapshotFromIndexedDB, loadSnapshotFromVault, saveSnapshotToVault } from '../../infra/db/DatabaseAdapter';
import { getDB, saveDB, useDBStore } from '../../store/useDBStore';
import { seedPhilosophyPack, PHILOSOPHY_SEED_FLAG } from '../../lib/db/philosophySeed';
import { useTranslation } from '../../lib/i18n';
import {
  encryptBackupPayload,
  decryptBackupPayload,
  isEncryptedBackup,
  MIN_BACKUP_PASSWORD_LENGTH,
} from '../../lib/storage/backupCrypto';
import {
  loadThreads as loadCopilotThreads,
  saveThreads as saveCopilotThreads,
  mergeImportedThreads as mergeCopilotThreads,
} from '../../lib/ai/copilotThreads';
import {
  mergeSqliteDatabases,
  createPreRestoreSafetySnapshot,
} from '../../lib/storage/backupMerge';
import { downloadVaultMarkdownZip } from '../../lib/storage/markdownExport';

const SQLITE_HEADER = 'SQLite format 3\u0000';

function bytesToBase64(bytes) {
  const chunkSize = 0x8000;
  let binary = '';
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode.apply(null, bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

function base64ToBytes(base64) {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function isValidSqliteHeader(bytes) {
  if (!bytes || bytes.length < SQLITE_HEADER.length) return false;
  let header = '';
  for (let i = 0; i < SQLITE_HEADER.length; i++) {
    header += String.fromCharCode(bytes[i]);
  }
  return header === SQLITE_HEADER;
}

export default function DataBackupSettings({ onModalOpenChange }) {
  const { t } = useTranslation();
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [deleteType, setDeleteType] = useState(null);
  const [confirmText, setConfirmText] = useState('');
  const [encryptExport, setEncryptExport] = useState(false);
  const [backupPassword, setBackupPassword] = useState('');
  const [pendingEncryptedEnvelope, setPendingEncryptedEnvelope] = useState(null);
  const [restorePassword, setRestorePassword] = useState('');
  const [restoreMode, setRestoreMode] = useState('merge');
  const fileInputRef = useRef(null);

  const openModal = (type) => {
    setDeleteType(type);
    setConfirmText('');
    setShowDeleteModal(true);
    onModalOpenChange?.(true);
  };

  const closeModal = () => {
    setShowDeleteModal(false);
    setConfirmText('');
    onModalOpenChange?.(false);
  };

  useEffect(() => {
    if (!showDeleteModal) return undefined;
    const handleEsc = (e) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        setShowDeleteModal(false);
        setConfirmText('');
        onModalOpenChange?.(false);
      }
    };
    window.addEventListener('keydown', handleEsc, true);
    return () => window.removeEventListener('keydown', handleEsc, true);
  }, [showDeleteModal, onModalOpenChange]);

  const handleExportMarkdownZip = () => {
    try {
      const notas = useDBStore.getState().Notas?.getAll?.() || [];
      const pastas = useDBStore.getState().Pastas?.getAll?.() || [];
      if (notas.length === 0) {
        toast.error(t('settings.backup.exportMdEmpty', 'Nenhuma nota disponível para exportar.'));
        return;
      }
      const res = downloadVaultMarkdownZip({ notas, pastas });
      toast.success(
        t('settings.backup.exportMdOk', '{count} nota(s) exportada(s) em Markdown (.zip)!', {
          count: res.fileCount,
        })
      );
    } catch {
      toast.error(t('settings.backup.exportMdErr', 'Erro ao exportar Vault em Markdown.'));
    }
  };

  const handleLoadPhilosophySeed = () => {
    const db = getDB();
    if (!db) {
      toast.error(t('settings.backup.dbNotReady', 'Banco de dados ainda não inicializado'));
      return;
    }
    const summary = seedPhilosophyPack(db);
    saveDB();
    try {
      localStorage.setItem(PHILOSOPHY_SEED_FLAG, 'applied');
    } catch { /* ignore */ }
    useDBStore.getState().incrementVersion?.();
    toast.success(t('settings.backup.seedPhilosophyLoaded', 'Pacote carregado: {notas} notas, {cards} cards e {poemas} textos de filósofos!', {
      notas: summary.notas,
      cards: summary.flashcards,
      poemas: summary.poemas,
    }));
  };

  const handleBackup = async () => {
    try {
      if (encryptExport && backupPassword.length < MIN_BACKUP_PASSWORD_LENGTH) {
        toast.error(
          t('settings.backup.passwordTooShort', 'Use uma senha com pelo menos 6 caracteres para cifrar o backup.')
        );
        return;
      }

      let bytes = null;

      const db = getDB();
      if (db && typeof db.export === 'function') {
        bytes = new Uint8Array(db.export());
      }

      if (!bytes || bytes.byteLength === 0) {
        bytes = await loadSnapshotFromVault();
      }
      if (!bytes || bytes.byteLength === 0) {
        bytes = await loadSnapshotFromIndexedDB();
      }

      const base64 = bytes && bytes.byteLength > 0 ? bytesToBase64(bytes) : '';

      const notas = useDBStore.getState().Notas?.getAll?.() || [];
      const flashcards = useDBStore.getState().Flashcards?.getAll?.() || [];
      const materias = useDBStore.getState().Materias?.getAll?.() || [];
      const pastas = useDBStore.getState().Pastas?.getAll?.() || [];

      const backupPayload = {
        app: 'NexoMente',
        version: '1.0.0',
        exportedAt: new Date().toISOString(),
        timestamp: Date.now(),
        sqliteBase64: base64,
        notas,
        flashcards,
        materias,
        pastas,
        copilotThreads: loadCopilotThreads(),
      };

      const finalOutput = encryptExport
        ? await encryptBackupPayload(backupPayload, backupPassword)
        : backupPayload;

      const blob = new Blob([JSON.stringify(finalOutput, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      const suffix = encryptExport ? '_encrypted' : '';
      a.download = `nexomente_backup_${new Date().toISOString().slice(0, 10)}${suffix}.json`;
      a.click();
      URL.revokeObjectURL(url);
      if (encryptExport) setBackupPassword('');
      toast.success(
        encryptExport
          ? t('settings.backup.exportEncOk', 'Backup cifrado exportado com sucesso!')
          : t('settings.backup.exportOk', 'Backup exportado com sucesso!')
      );
    } catch {
      toast.error(t('settings.backup.exportErr', 'Erro ao gerar backup'));
    }
  };

  const applyRestoredPayload = async (parsed) => {
    let mergeSummary = null;

    if (parsed?.sqliteBase64) {
      const bytes = base64ToBytes(String(parsed.sqliteBase64).trim());

      if (!isValidSqliteHeader(bytes)) {
        throw new Error('Arquivo de backup nao contem um banco SQLite valido');
      }

      const currentDb = getDB();
      if (restoreMode === 'merge' && currentDb && typeof window !== 'undefined' && typeof window.initSqlJs === 'function') {
        const SQL = await window.initSqlJs({ locateFile: (file) => `./${file}` });
        const incomingDb = new SQL.Database(bytes);
        try {
          mergeSummary = mergeSqliteDatabases(currentDb, incomingDb);
        } finally {
          incomingDb.close?.();
        }
        saveDB();
        useDBStore.getState().incrementVersion?.();
      } else {
        if (currentDb && typeof currentDb.export === 'function') {
          try {
            const safetyBytes = new Uint8Array(currentDb.export());
            await createPreRestoreSafetySnapshot(safetyBytes, {
              saveIndexedDB: saveSnapshotToIndexedDB,
              saveVault: saveSnapshotToVault,
            });
          } catch {
            // best-effort safety snapshot
          }
        }
        await saveSnapshotToIndexedDB(bytes, { updatedAt: Date.now() + 5000 });
        await saveSnapshotToVault(bytes);
      }
    } else if (Array.isArray(parsed?.notas)) {
      localStorage.setItem('nexomente_notas', JSON.stringify(parsed.notas));
    } else {
      throw new Error('Estrutura de backup inválida');
    }

    if (Array.isArray(parsed?.copilotThreads) && parsed.copilotThreads.length > 0) {
      const mergedThreads = mergeCopilotThreads(loadCopilotThreads(), parsed.copilotThreads);
      saveCopilotThreads(mergedThreads);
    }

    if (mergeSummary) {
      toast.success(
        t('settings.backup.mergeOk', 'Backup mesclado: {inserted} novo(s), {updated} atualizado(s), {skipped} mantido(s).', mergeSummary)
      );
      return;
    }

    toast.success(t('settings.backup.restoreOk', 'Backup restaurado com sucesso! Reiniciando ecossistema...'));
    setTimeout(() => {
      window.location.reload();
    }, 1000);
  };

  const handleConfirmDecryptRestore = async () => {
    if (!pendingEncryptedEnvelope) return;
    try {
      const decrypted = await decryptBackupPayload(pendingEncryptedEnvelope, restorePassword);
      setPendingEncryptedEnvelope(null);
      setRestorePassword('');
      onModalOpenChange?.(false);
      await applyRestoredPayload(decrypted);
    } catch {
      toast.error(t('settings.backup.decryptErr', 'Senha incorreta ou backup cifrado inválido.'));
    }
  };

  const handleRestaurarBackup = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = async (event) => {
      try {
        const rawContent = event.target?.result;
        if (!rawContent || typeof rawContent !== 'string') {
          throw new Error('Arquivo vazio ou ilegível');
        }

        let parsed;
        try {
          parsed = JSON.parse(rawContent);
        } catch {
          parsed = { sqliteBase64: rawContent.trim().replace(/^"|"$/g, '') };
        }

        if (isEncryptedBackup(parsed)) {
          setPendingEncryptedEnvelope(parsed);
          setRestorePassword('');
          onModalOpenChange?.(true);
          return;
        }

        await applyRestoredPayload(parsed);
      } catch {
        toast.error(t('settings.backup.restoreErr', 'Falha ao restaurar backup: arquivo corrompido'));
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleReset = async (type) => {
    if (confirmText !== 'CONFIRMAR') {
      toast.error(t('settings.backup.confirmErr', 'Digite CONFIRMAR para autorizar a exclusão'));
      return;
    }

    if (type === 'all') {
      await purgeAllStorage();
      window.location.reload();
    } else {
      const keysToKeep = [
        'nexomente_gemini_key',
        'nexomente_user_name',
        'nexomente_notif_study',
        'nexomente_ai_provider',
        'nexomente_embedded_path',
        'nexomente_locale',
        'nexomente_fsrs_config',
      ];
      const kept = keysToKeep.map((k) => ({ k, v: localStorage.getItem(k) }));
      await purgeAllStorage();
      kept.forEach((item) => {
        if (item.v) localStorage.setItem(item.k, item.v);
      });
      toast.success(t('settings.backup.softCleanOk', 'Dados de estudo limpos'));
      setTimeout(() => window.location.reload(), 1000);
    }
  };

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <Card className="bg-nx-depth/40 border-nx-border p-5 flex flex-col gap-4">
          <Database size={22} className="text-nx-secondary" />
          <div>
            <p className="text-sm font-bold text-nx-bright">{t('settings.backup.exportTitle', 'Exportar / Restaurar Backup')}</p>
            <p className="text-xs text-nx-dim mt-1">{t('settings.backup.exportSub', 'Gera ou restaura um arquivo JSON com todas as suas notas e flashcards.')}</p>
          </div>
          <div className="space-y-2 pt-1">
            <label className="flex items-center gap-2 text-xs text-nx-dim cursor-pointer select-none">
              <input
                type="checkbox"
                data-testid="backup-encrypt-toggle"
                checked={encryptExport}
                onChange={(e) => setEncryptExport(e.target.checked)}
                className="rounded border-nx-border text-nx-primary focus:ring-nx-primary"
              />
              <Lock size={12} className="text-nx-primary" />
              <span>{t('settings.backup.encryptToggle', 'Proteger backup com senha (AES-256-GCM)')}</span>
            </label>
            {encryptExport && (
              <input
                type="password"
                data-testid="backup-encrypt-password"
                value={backupPassword}
                onChange={(e) => setBackupPassword(e.target.value)}
                placeholder={t('settings.backup.encryptPlaceholder', 'Senha (mín. 6 caracteres)...')}
                className="w-full bg-nx-depth border border-nx-border rounded-xl px-3.5 py-2 text-xs font-mono text-nx-bright focus:border-nx-primary focus:outline-none"
              />
            )}
            <div className="pt-1 space-y-1">
              <span className="text-[10px] font-bold uppercase tracking-wider text-nx-dim block">
                {t('settings.backup.restoreModeLabel', 'Modo de restauração')}
              </span>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  data-testid="restore-mode-merge"
                  onClick={() => setRestoreMode('merge')}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition-colors cursor-pointer ${
                    restoreMode === 'merge'
                      ? 'bg-nx-primary-bg border-nx-primary text-nx-primary'
                      : 'bg-nx-surface border-nx-border text-nx-dim hover:text-nx-bright'
                  }`}
                >
                  {t('settings.backup.modeMerge', 'Mesclar (seguro)')}
                </button>
                <button
                  type="button"
                  data-testid="restore-mode-replace"
                  onClick={() => setRestoreMode('replace')}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition-colors cursor-pointer ${
                    restoreMode === 'replace'
                      ? 'bg-nx-error-bg border-nx-error/50 text-nx-error'
                      : 'bg-nx-surface border-nx-border text-nx-dim hover:text-nx-bright'
                  }`}
                >
                  {t('settings.backup.modeReplace', 'Substituir tudo')}
                </button>
              </div>
              <p className="text-[10px] text-nx-dim">
                {restoreMode === 'merge'
                  ? t('settings.backup.modeMergeHint', 'Adiciona registros ausentes e mantém a versão mais recente em conflitos.')
                  : t('settings.backup.modeReplaceHint', 'Cria uma cópia automática de segurança antes de substituir o banco atual.')}
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2 pt-1">
            <button
              type="button"
              onClick={handleBackup}
              className="flex items-center gap-2 px-4 py-2.5 bg-nx-surface hover:bg-nx-overlay border border-nx-border rounded-xl text-xs font-bold text-nx-bright transition-all cursor-pointer"
            >
              <Download size={14} /> {t('settings.backup.downloadBtn', 'Baixar Backup')}
            </button>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="flex items-center gap-2 px-4 py-2.5 bg-nx-surface hover:bg-nx-overlay border border-nx-border rounded-xl text-xs font-bold text-nx-bright transition-all cursor-pointer"
            >
              <Upload size={14} /> {t('settings.backup.restoreBtn', 'Restaurar Backup')}
            </button>
            <button
              type="button"
              data-testid="btn-export-markdown-zip"
              onClick={handleExportMarkdownZip}
              className="flex items-center gap-2 px-4 py-2.5 bg-nx-surface hover:bg-nx-overlay border border-nx-border rounded-xl text-xs font-bold text-nx-bright transition-all cursor-pointer"
            >
              <Download size={14} className="text-nx-secondary" /> {t('settings.backup.exportMdBtn', 'Exportar Vault (.md / .zip)')}
            </button>
            <button
              type="button"
              data-testid="load-philosophy-seed"
              onClick={handleLoadPhilosophySeed}
              className="flex items-center gap-2 px-4 py-2.5 bg-nx-surface hover:bg-nx-overlay border border-nx-border rounded-xl text-xs font-bold text-nx-bright transition-all cursor-pointer"
            >
              <Sparkles size={14} className="text-nx-primary" /> {t('settings.backup.seedPhilosophyBtn', 'Carregar 20 Filósofos')}
            </button>
            <input
              type="file"
              ref={fileInputRef}
              onChange={handleRestaurarBackup}
              accept=".json"
              className="hidden"
            />
          </div>
        </Card>

        <Card className="bg-nx-depth/40 border-nx-border p-5 flex flex-col gap-4">
          <Trash2 size={22} className="text-nx-error" />
          <div>
            <p className="text-sm font-bold text-nx-bright">{t('settings.backup.dangerTitle', 'Zona de Perigo')}</p>
            <p className="text-xs text-nx-dim mt-1">{t('settings.backup.dangerSub', 'Ações de exclusão permanente sobre o banco de dados.')}</p>
          </div>
          <div className="flex flex-wrap gap-2 pt-1">
            <button
              type="button"
              onClick={() => openModal('soft')}
              className="px-4 py-2.5 bg-nx-error-bg text-nx-error hover:bg-nx-error hover:text-white rounded-xl text-[10px] font-black uppercase tracking-widest transition-all cursor-pointer"
            >
              {t('settings.backup.cleanDataBtn', 'Limpar Dados')}
            </button>
            <button
              type="button"
              onClick={() => openModal('all')}
              className="px-4 py-2.5 border border-nx-error/30 text-nx-error hover:bg-nx-error-bg rounded-xl text-[10px] font-black uppercase tracking-widest transition-all cursor-pointer"
            >
              {t('settings.backup.resetAllBtn', 'Reset Total')}
            </button>
          </div>
        </Card>
      </div>

      {/* Modal de Senha para Backup Cifrado */}
      <AnimatePresence>
        {pendingEncryptedEnvelope && (
          <div
            role="dialog"
            aria-modal="true"
            aria-label={t('settings.backup.decryptModalTitle', 'Desbloquear Backup Cifrado')}
            className="fixed inset-0 z-[150] flex items-center justify-center p-6 backdrop-blur-xl bg-black/60"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="bg-nx-surface w-full max-w-md rounded-3xl border border-nx-border shadow-2xl p-8 text-center space-y-5"
            >
              <div className="w-14 h-14 bg-nx-primary-bg rounded-2xl flex items-center justify-center mx-auto text-nx-primary">
                <Lock size={28} />
              </div>
              <h2 className="text-xl font-serif font-bold text-nx-bright">
                {t('settings.backup.decryptModalTitle', 'Desbloquear Backup Cifrado')}
              </h2>
              <p className="text-xs text-nx-dim">
                {t('settings.backup.decryptModalDesc', 'Informe a senha usada na exportação para descriptografar seus dados.')}
              </p>
              <input
                type="password"
                value={restorePassword}
                onChange={(e) => setRestorePassword(e.target.value)}
                placeholder={t('settings.backup.decryptPlaceholder', 'Senha do backup...')}
                className="w-full bg-nx-depth border border-nx-border rounded-xl px-4 py-2.5 text-center text-xs font-mono text-nx-bright focus:outline-none focus:border-nx-primary"
              />
              <div className="flex flex-col gap-2 pt-1">
                <button
                  type="button"
                  disabled={!restorePassword}
                  onClick={handleConfirmDecryptRestore}
                  className="w-full py-3 nx-btn-primary rounded-xl font-black text-[11px] uppercase tracking-widest disabled:opacity-30 cursor-pointer"
                >
                  {t('settings.backup.decryptBtn', 'Descriptografar e Restaurar')}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setPendingEncryptedEnvelope(null);
                    setRestorePassword('');
                    onModalOpenChange?.(false);
                  }}
                  className="w-full py-3 bg-nx-depth text-nx-bright border border-nx-border rounded-xl font-black text-[11px] uppercase tracking-widest hover:bg-nx-overlay transition-all cursor-pointer"
                >
                  {t('settings.backup.cancelBtn', 'Cancelar')}
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Modal de Confirmação Crítica */}
      <AnimatePresence>
        {showDeleteModal && (
          <div
            role="dialog"
            aria-modal="true"
            aria-label={t('settings.backup.modalAria', 'Confirmação de exclusão permanente')}
            className="fixed inset-0 z-[150] flex items-center justify-center p-6 backdrop-blur-xl bg-black/60"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.9 }}
              className="bg-nx-surface w-full max-w-md rounded-3xl border border-nx-error/30 shadow-2xl p-8 text-center space-y-5"
            >
              <div className="w-16 h-16 bg-nx-error-bg rounded-2xl flex items-center justify-center mx-auto text-nx-error mb-2">
                <AlertTriangle size={32} />
              </div>
              <h2 className="text-xl font-serif font-bold text-nx-bright">{t('settings.backup.criticalTitle', 'Ação Crítica')}</h2>
              <p className="text-xs text-nx-dim">
                {t('settings.backup.criticalDescStart', 'Esta ação irá apagar seus dados permanentemente. Digite')}{' '}
                <strong className="text-nx-error font-mono font-black">CONFIRMAR</strong> {t('settings.backup.criticalDescEnd', 'para prosseguir.')}
              </p>
              <input
                type="text"
                value={confirmText}
                onChange={(e) => setConfirmText(e.target.value)}
                placeholder={t('settings.backup.confirmPlaceholder', 'Digite CONFIRMAR...')}
                className="w-full bg-nx-depth border border-nx-error/30 rounded-xl px-4 py-2.5 text-center text-xs font-mono text-nx-error font-bold uppercase tracking-widest focus:outline-none focus:border-nx-error"
              />
              <div className="flex flex-col gap-2 pt-2">
                <button
                  type="button"
                  disabled={confirmText !== 'CONFIRMAR'}
                  onClick={() => handleReset(deleteType)}
                  className="w-full py-3 bg-nx-error text-white rounded-xl font-black text-[11px] uppercase tracking-widest hover:opacity-90 transition-all disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer"
                >
                  {t('settings.backup.confirmBtn', 'Sim, Confirmar Exclusão')}
                </button>
                <button
                  type="button"
                  onClick={closeModal}
                  className="w-full py-3 bg-nx-depth text-nx-bright border border-nx-border rounded-xl font-black text-[11px] uppercase tracking-widest hover:bg-nx-overlay transition-all cursor-pointer"
                >
                  {t('settings.backup.cancelBtn', 'Cancelar')}
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}

DataBackupSettings.propTypes = {
  onModalOpenChange: PropTypes.func,
};
