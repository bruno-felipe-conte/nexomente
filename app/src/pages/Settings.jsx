import React, { useState, useRef, useMemo } from 'react';
import AIPerformancePanel from '../components/ai/AIPerformancePanel';
import FSRSSettings from '../components/settings/FSRSSettings';
import GeneralSettings from '../components/settings/GeneralSettings';
import Card from '../components/ui/Card';
import {
  User, Database, Trash2, Cpu,
  AlertTriangle, Sparkles, Download, Upload,
  Layers, Globe, Bell, Eye, EyeOff, Cloud,
  CheckCircle2, XCircle, Loader2, Server, ArrowRight
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { useUIStore } from '../store/useUIStore';
import { purgeAllStorage, saveSnapshotToIndexedDB, loadSnapshotFromIndexedDB } from '../infra/db/DatabaseAdapter';
import { getDB, useDBStore } from '../store/useDBStore';
import { httpProvider } from '../lib/ai/httpProvider';
import { setActiveProvider } from '../lib/ai/aiProvider';
import toast from 'react-hot-toast';

const PRESET_OPTIONS = [
  { id: 'gemini', label: '✨ Google Gemini', badge: 'Recomendado' },
  { id: 'openrouter', label: '🚀 OpenRouter' },
  { id: 'groq', label: '⚡ Groq' },
  { id: 'ollama', label: '🦙 Ollama' },
  { id: 'lmstudio', label: '💻 LM Studio' },
];

export default function Settings() {
  const { userName: globalUserName, setUserName: setGlobalUserName } = useUIStore();
  const [activeTab, setActiveTab] = useState('perf');
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [deleteType, setDeleteType] = useState(null);
  const [confirmText, setConfirmText] = useState('');

  // Estados Locais de UI
  const [embeddedPath, setEmbeddedPath] = useState(
    () => localStorage.getItem('nexomente_embedded_path') || './electron/models/gemma-4-E2B-it-GGUF/gemma-4-E2B-it-Q4_K_M.gguf'
  );
  const [aiProviderMode, setAiProviderMode] = useState(
    () => localStorage.getItem('nexomente_ai_provider') || 'embedded'
  );
  const [httpUrl, setHttpUrl] = useState(
    () => localStorage.getItem('nexomente_ai_http_url') || 'http://localhost:1234/v1'
  );
  const [httpApiKey, setHttpApiKey] = useState(
    () => localStorage.getItem('nexomente_ai_http_api_key') || ''
  );
  const [showApiKey, setShowApiKey] = useState(false);
  const [httpModel, setHttpModel] = useState(
    () => localStorage.getItem('nexomente_ai_http_model') || ''
  );
  const [selectedPreset, setSelectedPreset] = useState(() => {
    const url = (localStorage.getItem('nexomente_ai_http_url') || '').toLowerCase();
    const model = (localStorage.getItem('nexomente_ai_http_model') || '').toLowerCase();
    if (url.includes('googleapis') || model.includes('gemini')) return 'gemini';
    if (url.includes('openrouter')) return 'openrouter';
    if (url.includes('groq')) return 'groq';
    if (url.includes('11434') || model.includes('llama3.2')) return 'ollama';
    if (url.includes('1234') || model.includes('local-model')) return 'lmstudio';
    return null;
  });
  const [testingConnection, setTestingConnection] = useState(false);
  const [connectionStatus, setConnectionStatus] = useState(null);

  const [userName, setUserName] = useState(() => globalUserName);
  const [notifStudy, setNotifStudy] = useState(localStorage.getItem('nexomente_notif_study') === 'true');
  const fileInputRef = useRef(null);

  const handleProviderChange = (mode) => {
    setAiProviderMode(mode);
    setActiveProvider(mode);
    toast.success(`Provedor ativo alterado para ${mode === 'embedded' ? 'Motor Interno (GGUF)' : 'Provedores Externos / Nuvem (HTTP)'}`);
  };

  const handleSaveHttpConfig = () => {
    const cleanUrl = httpUrl.trim() || 'http://localhost:1234/v1';
    const cleanKey = httpApiKey.trim();
    const cleanModel = httpModel.trim();

    localStorage.setItem('nexomente_ai_http_url', cleanUrl);
    localStorage.setItem('nexomente_ai_http_api_key', cleanKey);
    localStorage.setItem('nexomente_ai_http_model', cleanModel);

    // Ativa automaticamente o modo HTTP no sistema
    setAiProviderMode('http');
    setActiveProvider('http');

    toast.success('Provedor Externo salvo e ativado como motor de IA principal!');
  };

  const handleTestConnection = async () => {
    setTestingConnection(true);
    setConnectionStatus(null);
    try {
      localStorage.setItem('nexomente_ai_http_url', httpUrl.trim() || 'http://localhost:1234/v1');
      localStorage.setItem('nexomente_ai_http_api_key', httpApiKey.trim());
      if (httpModel.trim()) {
        localStorage.setItem('nexomente_ai_http_model', httpModel.trim());
      }

      const res = await httpProvider.checkStatus();
      setConnectionStatus(res);
      if (res.status === 'online') {
        toast.success(`Conexão estabelecida com sucesso! (${res.models?.length || 0} modelos detectados)`);
      } else {
        toast.error(`Falha ao conectar: ${res.error || 'Servidor inacessível'}`);
      }
    } catch (err) {
      const errObj = { status: 'offline', error: err.message || 'Erro desconhecido' };
      setConnectionStatus(errObj);
      toast.error(`Erro ao testar conexão: ${err.message}`);
    } finally {
      setTestingConnection(false);
    }
  };

  const applyPreset = (preset) => {
    setSelectedPreset(preset);
    if (preset === 'gemini') {
      setHttpUrl('https://generativelanguage.googleapis.com/v1beta/openai');
      setHttpModel('gemini-2.5-flash');
      setAiProviderMode('http');
      setActiveProvider('http');
      toast('Preset Google Gemini selecionado e ativado! Cole sua chave e clique em Salvar.', { icon: '✨' });
    } else if (preset === 'openrouter') {
      setHttpUrl('https://openrouter.ai/api/v1');
      setHttpModel('google/gemini-2.5-flash');
      setAiProviderMode('http');
      setActiveProvider('http');
      toast('Preset OpenRouter aplicado e ativado!', { icon: '🚀' });
    } else if (preset === 'groq') {
      setHttpUrl('https://api.groq.com/openai/v1');
      setHttpModel('llama-3.3-70b-versatile');
      setAiProviderMode('http');
      setActiveProvider('http');
      toast('Preset Groq aplicado e ativado!', { icon: '⚡' });
    } else if (preset === 'ollama') {
      setHttpUrl('http://localhost:11434/v1');
      setHttpModel('llama3.2');
      setAiProviderMode('http');
      setActiveProvider('http');
      toast('Preset Ollama aplicado e ativado!', { icon: '🦙' });
    } else if (preset === 'lmstudio') {
      setHttpUrl('http://localhost:1234/v1');
      setHttpModel('local-model');
      setAiProviderMode('http');
      setActiveProvider('http');
      toast('Preset LM Studio aplicado e ativado!', { icon: '💻' });
    }
  };

  const keyMismatch = useMemo(() => {
    const trimmedKey = httpApiKey.trim();
    const trimmedUrl = httpUrl.trim().toLowerCase();
    if (!trimmedKey) return null;

    const isGeminiKey = trimmedKey.startsWith('AQ.') || trimmedKey.startsWith('AIza');
    const isGroqKey = trimmedKey.startsWith('gsk_');

    if (isGeminiKey && !trimmedUrl.includes('googleapis')) {
      return {
        type: 'gemini',
        message: 'A chave inserida (iniciada em AQ...) pertence ao Google Gemini, mas o endpoint atual não é do Gemini.',
        actionText: 'Trocar para Google Gemini',
        targetPreset: 'gemini'
      };
    }
    if (isGroqKey && !trimmedUrl.includes('groq')) {
      return {
        type: 'groq',
        message: 'A chave inserida (iniciada em gsk_...) pertence à Groq, mas o endpoint atual não é da Groq.',
        actionText: 'Trocar para Groq',
        targetPreset: 'groq'
      };
    }
    return null;
  }, [httpApiKey, httpUrl]);

  const saveConfig = (key, value) => {
    localStorage.setItem(key, value);
    toast.success('Configuração salva');
  };

  const handleBackup = async () => {
    try {
      let base64 = localStorage.getItem('nexomente_db') || '';

      // Tenta obter o snapshot binário do SQLite diretamente da instância ativa
      const db = getDB();
      if (db && typeof db.export === 'function') {
        const bytes = db.export();
        const chunkSize = 0x8000;
        let binary = '';
        for (let i = 0; i < bytes.length; i += chunkSize) {
          binary += String.fromCharCode.apply(null, bytes.subarray(i, i + chunkSize));
        }
        base64 = btoa(binary);
      } else {
        const idbBytes = await loadSnapshotFromIndexedDB();
        if (idbBytes && idbBytes.byteLength > 0) {
          const chunkSize = 0x8000;
          let binary = '';
          for (let i = 0; i < idbBytes.length; i += chunkSize) {
            binary += String.fromCharCode.apply(null, idbBytes.subarray(i, i + chunkSize));
          }
          base64 = btoa(binary);
        }
      }

      // Dados estruturados para interoperabilidade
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
      };

      const blob = new Blob([JSON.stringify(backupPayload, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `nexomente_backup_${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
      toast.success('Backup exportado com sucesso!');
    } catch (err) {
      console.error('Erro no backup:', err);
      toast.error('Erro ao gerar backup');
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
          // Pode ser o base64 puro legado
          parsed = { sqliteBase64: rawContent.trim().replace(/^"|"$/g, '') };
        }

        if (parsed?.sqliteBase64) {
          const base64 = parsed.sqliteBase64;
          localStorage.setItem('nexomente_db', base64);
          localStorage.setItem('nexomente_db_updated_at', String(Date.now() + 5000));

          // Grava também no IndexedDB para manter paridade absoluta
          try {
            const binary = atob(base64);
            const bytes = new Uint8Array(binary.length);
            for (let i = 0; i < binary.length; i++) {
              bytes[i] = binary.charCodeAt(i);
            }
            await saveSnapshotToIndexedDB(bytes, { updatedAt: Date.now() + 5000 });
          } catch (idbErr) {
            console.warn('Aviso: falha ao espelhar restauração no IndexedDB:', idbErr);
          }
        } else if (Array.isArray(parsed?.notas)) {
          // Backup em JSON legível de notas
          localStorage.setItem('nexomente_notas', JSON.stringify(parsed.notas));
        }

        toast.success('Backup restaurado com sucesso! Reiniciando ecossistema...');
        setTimeout(() => {
          window.location.reload();
        }, 1000);
      } catch (err) {
        console.error('Falha na restauração:', err);
        toast.error('Falha ao restaurar backup: arquivo corrompido');
      }
    };
    reader.readAsText(file);
  };

  const handleReset = async (type) => {
    if (confirmText !== 'CONFIRMAR') {
      toast.error('Digite CONFIRMAR para autorizar a exclusão');
      return;
    }

    if (type === 'all') {
      await purgeAllStorage();
      window.location.reload();
    } else {
      const keysToKeep = ['nexomente_gemini_key', 'nexomente_user_name', 'nexomente_notif_study', 'nexomente_ai_provider', 'nexomente_embedded_path', 'nexomente_locale', 'nexomente_fsrs_config'];
      const kept = keysToKeep.map(k => ({ k, v: localStorage.getItem(k) }));
      await purgeAllStorage();
      kept.forEach(item => { if (item.v) localStorage.setItem(item.k, item.v); });
      toast.success('Dados de estudo limpos');
      setTimeout(() => window.location.reload(), 1000);
    }
  };

  const TABS = [
    { id: 'perf', label: 'Inteligência Artificial', icon: Cpu },
    { id: 'flashcards', label: 'Flashcards & FSRS', icon: Layers },
    { id: 'general', label: 'Geral & Idioma', icon: Globe },
    { id: 'privacy', label: 'Dados & Backup', icon: Database },
    { id: 'profile', label: 'Perfil & Alertas', icon: User },
  ];

  return (
    <div className="main-content h-full overflow-y-auto scrollbar-none p-4 md:p-6 pb-24 lg:pb-6 space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-700 bg-nx-void">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 max-w-6xl mx-auto w-full pt-2">

        {/* Sidebar de Abas de Configuração */}
        <div className="lg:col-span-3 space-y-2">
          {TABS.map(item => {
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => setActiveTab(item.id)}
                className={`w-full flex items-center gap-3.5 px-4 py-3.5 rounded-2xl transition-all text-left border cursor-pointer ${
                  isActive
                    ? 'bg-nx-surface text-nx-bright border-nx-border shadow-sm'
                    : 'text-nx-dim border-transparent hover:bg-nx-overlay/60 hover:text-nx-bright'
                }`}
              >
                <item.icon size={18} className={isActive ? 'text-nx-primary' : ''} />
                <span className="text-xs font-bold tracking-tight">{item.label}</span>
              </button>
            );
          })}
        </div>

        {/* Conteúdo Dinâmico */}
        <div className="lg:col-span-9 space-y-8">

          {/* 1. Inteligência Artificial */}
          {activeTab === 'perf' && (
            <div className="space-y-8 animate-in fade-in duration-500">
              {/* Seletor de Provedor Ativo */}
              <div className="rounded-3xl p-6 bg-nx-surface border border-nx-border shadow-sm space-y-4">
                <div className="flex flex-col gap-1">
                  <span className="text-[10px] font-bold text-nx-primary uppercase tracking-widest">Hub de Inteligência Artificial Híbrido</span>
                  <h3 className="text-lg font-serif font-bold text-nx-bright">Provedor Ativo do Sistema</h3>
                  <p className="text-xs text-nx-dim">
                    Defina o motor primário para processar conversas no Copiloto, sugestão de tags e resumos cognitivos.
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                  <button
                    type="button"
                    onClick={() => handleProviderChange('embedded')}
                    className={`p-4 rounded-2xl border text-left transition-all cursor-pointer flex flex-col justify-between gap-3 ${
                      aiProviderMode === 'embedded'
                        ? 'bg-nx-primary-bg border-nx-primary ring-1 ring-nx-primary/30'
                        : 'bg-nx-depth/50 border-nx-border hover:border-nx-primary/50 text-nx-dim hover:text-nx-bright'
                    }`}
                  >
                    <div className="flex items-center justify-between w-full">
                      <div className="flex items-center gap-2.5">
                        <Cpu size={18} className={aiProviderMode === 'embedded' ? 'text-nx-primary' : 'text-nx-dim'} />
                        <span className="text-xs font-bold text-nx-bright">Motor Local Embutido</span>
                      </div>
                      {aiProviderMode === 'embedded' && (
                        <span className="px-2 py-0.5 rounded-full bg-nx-primary text-white text-[9px] font-black uppercase tracking-wider">
                          Ativo
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-nx-dim">
                      Gemma 4 / Llama GGUF 100% offline, soberano e executado direto no seu hardware.
                    </p>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleProviderChange('http')}
                    className={`p-4 rounded-2xl border text-left transition-all cursor-pointer flex flex-col justify-between gap-3 ${
                      aiProviderMode === 'http'
                        ? 'bg-nx-primary-bg border-nx-primary ring-1 ring-nx-primary/30'
                        : 'bg-nx-depth/50 border-nx-border hover:border-nx-primary/50 text-nx-dim hover:text-nx-bright'
                    }`}
                  >
                    <div className="flex items-center justify-between w-full">
                      <div className="flex items-center gap-2.5">
                        <Cloud size={18} className={aiProviderMode === 'http' ? 'text-nx-primary' : 'text-nx-dim'} />
                        <span className="text-xs font-bold text-nx-bright">Provedor Externo & Nuvem</span>
                      </div>
                      {aiProviderMode === 'http' && (
                        <span className="px-2 py-0.5 rounded-full bg-nx-primary text-white text-[9px] font-black uppercase tracking-wider">
                          Ativo
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-nx-dim">
                      OpenRouter, Groq, OpenAI, Ollama ou LM Studio com fallback resiliente para o motor local.
                    </p>
                  </button>
                </div>
              </div>

              {/* DLC: Provedores Externos & Nuvem */}
              <div className="rounded-3xl overflow-hidden bg-nx-surface border border-nx-border shadow-sm">
                <div className="p-7 space-y-6">
                  <div className="flex flex-col gap-1">
                    <h3 className="text-lg font-serif font-bold text-nx-bright flex items-center gap-2">
                      <Cloud size={20} className="text-nx-primary" />
                      DLC: Provedores Externos & Nuvem
                    </h3>
                    <p className="text-xs text-nx-dim">
                      Conecte endpoints OpenAI-compatíveis (OpenRouter, Groq, OpenAI, Ollama, LM Studio). Em caso de indisponibilidade ou falha remota, o NexoMente ativa fallback automático para a LLM local offline sem travar a interface.
                    </p>
                  </div>

                  <div className="space-y-4">
                    {/* Presets Rápidos */}
                    <div className="space-y-2 pb-1">
                      <label className="text-[10px] font-bold text-nx-dim uppercase tracking-widest flex items-center gap-1.5">
                        <Sparkles size={12} className="text-nx-primary" /> Presets Rápidos de Provedores
                      </label>
                      <div className="flex flex-wrap gap-2">
                        {PRESET_OPTIONS.map((item) => {
                          const isSelected = selectedPreset === item.id;
                          return (
                            <button
                              key={item.id}
                              type="button"
                              onClick={() => applyPreset(item.id)}
                              className={`px-3.5 py-2 rounded-xl text-xs font-semibold flex items-center gap-2 transition-all cursor-pointer border ${
                                isSelected
                                  ? 'bg-nx-primary-bg border-nx-primary text-nx-primary ring-2 ring-nx-primary/30 font-bold shadow-sm'
                                  : 'bg-nx-depth/60 hover:bg-nx-overlay border-nx-border text-nx-bright hover:border-nx-primary/50'
                              }`}
                            >
                              <span>{item.label}</span>
                              {item.badge && (
                                <span
                                  className={`text-[9px] px-1.5 py-0.5 rounded-full uppercase tracking-wider font-extrabold ${
                                    isSelected
                                      ? 'bg-nx-primary text-white'
                                      : 'bg-nx-primary-bg text-nx-primary border border-nx-primary/30'
                                  }`}
                                >
                                  {item.badge}
                                </span>
                              )}
                              {isSelected && (
                                <span className="w-1.5 h-1.5 rounded-full bg-nx-primary animate-pulse" />
                              )}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* URL Base */}
                    <div className="space-y-1.5">
                      <label className="text-[10px] font-bold text-nx-dim uppercase tracking-widest flex items-center gap-1.5">
                        <Server size={12} className="text-nx-primary" /> URL Base da API (Endpoint HTTP)
                      </label>
                      <input
                        type="text"
                        value={httpUrl}
                        onChange={e => setHttpUrl(e.target.value)}
                        placeholder="http://localhost:1234/v1"
                        className="w-full bg-nx-depth border border-nx-border rounded-xl px-4 py-2.5 text-xs font-mono text-nx-bright focus:border-nx-primary focus:outline-none"
                      />
                      <p className="text-[10px] text-nx-dim">
                        Google Gemini: <code>https://generativelanguage.googleapis.com/v1beta/openai</code> · OpenRouter: <code>https://openrouter.ai/api/v1</code> · LM Studio: <code>http://localhost:1234/v1</code>
                      </p>
                    </div>

                    {/* Chave de API (Bearer Token) */}
                    <div className="space-y-1.5">
                      <label className="text-[10px] font-bold text-nx-dim uppercase tracking-widest">
                        Chave de API (Authorization: Bearer)
                      </label>
                      <div className="relative">
                        <input
                          type={showApiKey ? 'text' : 'password'}
                          value={httpApiKey}
                          onChange={e => setHttpApiKey(e.target.value)}
                          placeholder="sk-or-v1-... (deixe em branco para servidores locais sem autenticação)"
                          className="w-full bg-nx-depth border border-nx-border rounded-xl px-4 py-2.5 pr-10 text-xs font-mono text-nx-bright focus:border-nx-primary focus:outline-none"
                        />
                        <button
                          type="button"
                          onClick={() => setShowApiKey(!showApiKey)}
                          className="absolute right-3 top-1/2 -translate-y-1/2 text-nx-dim hover:text-nx-bright transition-colors cursor-pointer"
                          title={showApiKey ? 'Ocultar chave de API' : 'Exibir chave de API'}
                        >
                          {showApiKey ? <EyeOff size={16} /> : <Eye size={16} />}
                        </button>
                      </div>

                      {/* Aviso de Incompatibilidade de Chave */}
                      {keyMismatch && (
                        <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 text-xs flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2.5">
                          <div className="flex items-center gap-2 text-nx-warning">
                            <AlertTriangle size={15} className="shrink-0 text-nx-warning" />
                            <span>{keyMismatch.message}</span>
                          </div>
                          <button
                            type="button"
                            onClick={() => applyPreset(keyMismatch.targetPreset)}
                            className="px-3 py-1 rounded-lg bg-nx-warning text-white font-bold text-[11px] shrink-0 hover:opacity-90 transition-colors cursor-pointer flex items-center gap-1 shadow-xs"
                          >
                            <span>{keyMismatch.actionText}</span>
                            <ArrowRight size={12} />
                          </button>
                        </div>
                      )}
                    </div>

                    {/* Identificador do Modelo */}
                    <div className="space-y-1.5">
                      <label className="text-[10px] font-bold text-nx-dim uppercase tracking-widest">
                        Identificador do Modelo (Model ID)
                      </label>
                      <input
                        type="text"
                        value={httpModel}
                        onChange={e => setHttpModel(e.target.value)}
                        placeholder="ex: anthropic/claude-3.5-sonnet, meta-llama/llama-3.3-70b-instruct, gpt-4o"
                        className="w-full bg-nx-depth border border-nx-border rounded-xl px-4 py-2.5 text-xs font-mono text-nx-bright focus:border-nx-primary focus:outline-none"
                      />
                      <p className="text-[10px] text-nx-dim">
                        Identificador enviado no payload <code>model</code> na rota <code>/chat/completions</code>.
                      </p>
                    </div>

                    {/* Ações e Status da Conexão */}
                    <div className="pt-2 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 border-t border-nx-border">
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          disabled={testingConnection}
                          onClick={handleTestConnection}
                          className="flex items-center justify-center gap-2 px-4 py-2.5 bg-nx-depth hover:bg-nx-overlay border border-nx-border rounded-xl text-xs font-bold text-nx-bright transition-all cursor-pointer disabled:opacity-50"
                        >
                          {testingConnection ? (
                            <>
                              <Loader2 size={14} className="animate-spin text-nx-primary" /> Testando...
                            </>
                          ) : (
                            <>
                              <Server size={14} /> Testar Conexão
                            </>
                          )}
                        </button>

                        <button
                          type="button"
                          onClick={handleSaveHttpConfig}
                          className="px-5 py-2.5 bg-nx-primary text-white rounded-xl font-bold text-xs hover:bg-nx-primary-hover transition-all cursor-pointer"
                        >
                          Salvar Configurações
                        </button>
                      </div>

                      {/* Badge de Status */}
                      {connectionStatus && (
                        <div className="flex items-center">
                          {connectionStatus.status === 'online' ? (
                            <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-nx-success-bg border border-nx-success/30 text-nx-success text-xs font-medium">
                              <CheckCircle2 size={14} />
                              <span>Online ({connectionStatus.models?.length || 0} modelos)</span>
                            </div>
                          ) : (
                            <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-nx-error-bg border border-nx-error/30 text-nx-error text-xs font-medium">
                              <XCircle size={14} />
                              <span>{connectionStatus.error || 'Offline'}</span>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </div>

              {/* Motor Interno GGUF */}
              <div className="rounded-3xl overflow-hidden bg-nx-surface border border-nx-border shadow-sm">
                <div className="p-7 space-y-6 border-b border-nx-border">
                  <div className="flex flex-col gap-1">
                    <h3 className="text-lg font-serif font-bold text-nx-bright flex items-center gap-2">
                      <Sparkles size={20} className="text-nx-primary" />
                      Motor de Inteligência Interno (Offline)
                    </h3>
                    <p className="text-xs text-nx-dim">
                      Inferência neural nativa e 100% privada com aceleração por GPU via GGUF (node-llama-cpp).
                    </p>
                  </div>

                  <div className="p-5 rounded-2xl border bg-nx-primary-bg border-nx-primary/30 ring-1 ring-nx-primary/15 flex items-center gap-4">
                    <div className="w-11 h-11 rounded-xl bg-nx-surface border border-nx-border flex items-center justify-center text-nx-primary shrink-0">
                      <Cpu size={22} />
                    </div>
                    <div>
                      <p className="text-sm font-bold text-nx-bright">LLM Local Embutida (Gemma 4 / Llama 3.2)</p>
                      <p className="text-xs text-nx-dim mt-0.5">Execução direta em hardware local sem envio de dados para a nuvem.</p>
                    </div>
                  </div>

                  <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="p-4 bg-nx-depth/50 border border-nx-border rounded-2xl space-y-3">
                    <div className="flex items-center justify-between text-nx-bright">
                      <div className="flex items-center gap-2">
                        <Sparkles size={14} className="text-nx-primary" />
                        <span className="text-[10px] font-bold uppercase tracking-widest">Caminho do Modelo GGUF Interno</span>
                      </div>
                    </div>
                    <div className="flex flex-col sm:flex-row gap-2">
                      <input
                        type="text"
                        value={embeddedPath}
                        onChange={e => setEmbeddedPath(e.target.value)}
                        placeholder="Caminho da pasta ou arquivo .gguf..."
                        className="flex-1 bg-nx-surface border border-nx-border rounded-xl px-4 py-2 text-xs font-mono text-nx-bright focus:border-nx-primary focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => saveConfig('nexomente_embedded_path', embeddedPath.trim())}
                        className="px-5 py-2 bg-nx-primary text-white rounded-xl font-bold text-xs hover:bg-nx-primary-hover transition-all cursor-pointer"
                      >
                        Salvar Caminho
                      </button>
                    </div>
                  </motion.div>
                </div>

                <div className="p-7 bg-nx-depth/40">
                  <AIPerformancePanel />
                </div>
              </div>
            </div>
          )}

          {/* 2. Flashcards & FSRS */}
          {activeTab === 'flashcards' && (
            <FSRSSettings />
          )}

          {/* 3. Geral & Idioma */}
          {activeTab === 'general' && (
            <GeneralSettings />
          )}

          {/* 4. Dados & Backup */}
          {activeTab === 'privacy' && (
            <div className="space-y-6 animate-in fade-in duration-500">
              <div className="flex flex-col gap-1 pb-2 border-b border-nx-border">
                <h3 className="text-xl font-serif font-bold text-nx-bright flex items-center gap-2.5">
                  <Database size={22} className="text-nx-secondary" />
                  Backup & Sincronização
                </h3>
                <p className="text-xs text-nx-dim">Exporte ou limpe seus dados locais e configurações.</p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <Card className="bg-nx-surface border-nx-border p-6 flex flex-col gap-4">
                  <Database size={24} className="text-nx-secondary" />
                  <div>
                    <p className="text-base font-bold text-nx-bright">Exportar / Restaurar Backup</p>
                    <p className="text-xs text-nx-dim mt-1">Gera ou restaura um arquivo JSON com todas as suas notas e flashcards.</p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 pt-2">
                    <button onClick={handleBackup} className="flex items-center gap-2 px-4 py-2.5 bg-nx-depth hover:bg-nx-overlay border border-nx-border rounded-xl text-xs font-bold text-nx-bright transition-all cursor-pointer">
                      <Download size={14} /> Baixar Backup
                    </button>
                    <button
                      onClick={() => fileInputRef.current?.click()}
                      className="flex items-center gap-2 px-4 py-2.5 bg-nx-depth hover:bg-nx-overlay border border-nx-border rounded-xl text-xs font-bold text-nx-bright transition-all cursor-pointer"
                    >
                      <Upload size={14} /> Restaurar Backup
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

                <Card className="bg-nx-surface border-nx-border p-6 flex flex-col gap-4">
                  <Trash2 size={24} className="text-nx-error" />
                  <div>
                    <p className="text-base font-bold text-nx-bright">Zona de Perigo</p>
                    <p className="text-xs text-nx-dim mt-1">Ações de exclusão permanente sobre o banco de dados.</p>
                  </div>
                  <div className="flex gap-2 pt-2">
                    <button onClick={() => { setDeleteType('soft'); setShowDeleteModal(true); }} className="px-4 py-2.5 bg-nx-error-bg text-nx-error hover:bg-nx-error hover:text-white rounded-xl text-[10px] font-black uppercase tracking-widest transition-all cursor-pointer">
                      Limpar Dados
                    </button>
                    <button onClick={() => { setDeleteType('all'); setShowDeleteModal(true); }} className="px-4 py-2.5 border border-nx-error/30 text-nx-error hover:bg-nx-error-bg rounded-xl text-[10px] font-black uppercase tracking-widest transition-all cursor-pointer">
                      Reset Total
                    </button>
                  </div>
                </Card>
              </div>
            </div>
          )}

          {/* 5. Perfil & Alertas */}
          {activeTab === 'profile' && (
            <div className="space-y-6 animate-in fade-in duration-500 max-w-2xl">
              <div className="flex flex-col gap-1 pb-2 border-b border-nx-border">
                <h3 className="text-xl font-serif font-bold text-nx-bright flex items-center gap-2.5">
                  <User size={22} className="text-nx-primary" />
                  Perfil do Usuário & Alertas
                </h3>
                <p className="text-xs text-nx-dim">Identidade no ecossistema e lembretes de revisão ativa.</p>
              </div>

              <div className="p-6 bg-nx-surface border border-nx-border rounded-2xl space-y-5 shadow-sm">
                <div className="flex flex-col gap-2">
                  <label className="text-[10px] font-bold text-nx-dim uppercase tracking-widest">Seu Nome / Apelido</label>
                  <input
                    type="text"
                    value={userName}
                    onChange={e => setUserName(e.target.value)}
                    className="bg-nx-depth border border-nx-border rounded-xl px-4 py-2.5 text-xs text-nx-bright focus:border-nx-primary focus:outline-none"
                  />
                </div>
                <button
                  onClick={() => {
                    setGlobalUserName(userName);
                    toast.success('Perfil atualizado com sucesso');
                  }}
                  className="w-full py-3 bg-nx-primary text-white rounded-xl font-black uppercase tracking-widest text-[11px] hover:bg-nx-primary-hover transition-all cursor-pointer"
                >
                  Salvar Perfil
                </button>
              </div>

              <div className="p-6 bg-nx-surface border border-nx-border rounded-2xl space-y-4 shadow-sm">
                <div className="flex items-center justify-between p-4 bg-nx-depth/60 rounded-xl border border-nx-border">
                  <div className="flex flex-col gap-1">
                    <span className="text-xs font-bold text-nx-bright flex items-center gap-2">
                      <Bell size={14} className="text-nx-accent" /> Lembretes de Revisão
                    </span>
                    <span className="text-[10px] text-nx-dim">Notificar na barra quando houver flashcards pendentes</span>
                  </div>
                  <button
                    onClick={() => { const v = !notifStudy; setNotifStudy(v); saveConfig('nexomente_notif_study', String(v)); }}
                    aria-label="Alternar lembretes de revisão"
                    className={`w-11 h-6 rounded-full p-1 transition-colors cursor-pointer ${notifStudy ? 'bg-nx-primary' : 'bg-nx-border'}`}
                  >
                    <div className={`w-4 h-4 bg-white rounded-full transition-transform ${notifStudy ? 'translate-x-5' : 'translate-x-0'}`} />
                  </button>
                </div>
              </div>
            </div>
          )}

        </div>
      </div>

      {/* Modal de Confirmação Crítica */}
      <AnimatePresence>
        {showDeleteModal && (
          <div className="fixed inset-0 z-[150] flex items-center justify-center p-6 backdrop-blur-xl bg-black/60">
            <motion.div
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.9 }}
              className="bg-nx-surface w-full max-w-md rounded-3xl border border-nx-error/30 shadow-2xl p-8 text-center space-y-5"
            >
              <div className="w-16 h-16 bg-nx-error-bg rounded-2xl flex items-center justify-center mx-auto text-nx-error mb-2">
                <AlertTriangle size={32} />
              </div>
              <h2 className="text-xl font-serif font-bold text-nx-bright">Ação Crítica</h2>
              <p className="text-xs text-nx-dim">
                Esta ação irá apagar seus dados permanentemente. Digite <strong className="text-nx-error font-mono font-black">CONFIRMAR</strong> para prosseguir.
              </p>
              <input
                type="text"
                value={confirmText}
                onChange={e => setConfirmText(e.target.value)}
                placeholder="Digite CONFIRMAR..."
                className="w-full bg-nx-depth border border-nx-error/30 rounded-xl px-4 py-2.5 text-center text-xs font-mono text-nx-error font-bold uppercase tracking-widest focus:outline-none focus:border-nx-error"
              />
              <div className="flex flex-col gap-2 pt-2">
                <button
                  disabled={confirmText !== 'CONFIRMAR'}
                  onClick={() => handleReset(deleteType)}
                  className="w-full py-3 bg-nx-error text-white rounded-xl font-black text-[11px] uppercase tracking-widest hover:opacity-90 transition-all disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer"
                >
                  Sim, Confirmar Exclusão
                </button>
                <button
                  onClick={() => {
                    setShowDeleteModal(false);
                    setConfirmText('');
                  }}
                  className="w-full py-3 bg-nx-depth text-nx-bright border border-nx-border rounded-xl font-black text-[11px] uppercase tracking-widest hover:bg-nx-overlay transition-all cursor-pointer"
                >
                  Cancelar
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}