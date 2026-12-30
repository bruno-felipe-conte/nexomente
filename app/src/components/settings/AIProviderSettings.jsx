import React, { useState, useMemo, useEffect } from 'react';
import { motion } from 'framer-motion';
import {
  Cpu, Cloud, Sparkles, Server, Eye, EyeOff,
  AlertTriangle, ArrowRight, Loader2, CheckCircle2, XCircle
} from 'lucide-react';
import toast from 'react-hot-toast';
import AIPerformancePanel from '../ai/AIPerformancePanel';
import { httpProvider } from '../../lib/ai/httpProvider';
import { setActiveProvider } from '../../lib/ai/aiProvider';
import { getSecretSync, hydrateSecret, setSecret } from '../../lib/storage/secureStorage';
import { diagnoseLocalEndpointError } from '../../lib/ai/aiDiagnostics';
import { useTranslation } from '../../lib/i18n';

const PRESET_OPTIONS = [
  { id: 'gemini', label: '✨ Google Gemini', badgeKey: 'settings.ai.recommended', badge: 'Recomendado' },
  { id: 'openrouter', label: '🚀 OpenRouter' },
  { id: 'groq', label: '⚡ Groq' },
  { id: 'ollama', label: '🦙 Ollama' },
  { id: 'lmstudio', label: '💻 LM Studio' },
];

export default function AIProviderSettings() {
  const { t } = useTranslation();
  const [embeddedPath, setEmbeddedPath] = useState(
    () => localStorage.getItem('nexomente_embedded_path') || ''
  );
  const [aiProviderMode, setAiProviderMode] = useState(
    () => localStorage.getItem('nexomente_ai_provider') || 'embedded'
  );
  const [httpUrl, setHttpUrl] = useState(
    () => localStorage.getItem('nexomente_ai_http_url') || 'http://localhost:1234/v1'
  );
  const [httpApiKey, setHttpApiKey] = useState(
    () => getSecretSync('nexomente_ai_http_api_key')
  );

  useEffect(() => {
    let active = true;
    hydrateSecret('nexomente_ai_http_api_key').then((val) => {
      if (active && val) setHttpApiKey(val);
    }).catch(() => {});
    return () => { active = false; };
  }, []);
  // Sempre inicia mascarado ao montar o componente (RNF-01)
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
  const [connectionDiag, setConnectionDiag] = useState(null);

  const handleProviderChange = (mode) => {
    setAiProviderMode(mode);
    setActiveProvider(mode);
    toast.success(t('settings.ai.providerChanged', 'Provedor ativo alterado para {mode}', {
      mode: mode === 'embedded'
        ? t('settings.ai.modeLocalLabel', 'Motor Interno (GGUF)')
        : t('settings.ai.modeHttpLabel', 'Provedores Externos / Nuvem (HTTP)'),
    }));
  };

  const handleSaveHttpConfig = async () => {
    const cleanUrl = httpUrl.trim() || 'http://localhost:1234/v1';
    const cleanKey = httpApiKey.trim();
    const cleanModel = httpModel.trim();

    localStorage.setItem('nexomente_ai_http_url', cleanUrl);
    await setSecret('nexomente_ai_http_api_key', cleanKey);
    localStorage.setItem('nexomente_ai_http_model', cleanModel);

    setAiProviderMode('http');
    setActiveProvider('http');

    toast.success(t('settings.ai.httpSaved', 'Provedor Externo salvo e ativado como motor de IA principal!'));
  };

  const handleTestConnection = async () => {
    setTestingConnection(true);
    setConnectionStatus(null);
    setConnectionDiag(null);
    const targetUrl = httpUrl.trim() || 'http://localhost:1234/v1';
    try {
      localStorage.setItem('nexomente_ai_http_url', targetUrl);
      await setSecret('nexomente_ai_http_api_key', httpApiKey.trim());
      if (httpModel.trim()) {
        localStorage.setItem('nexomente_ai_http_model', httpModel.trim());
      }

      const res = await httpProvider.checkStatus();
      setConnectionStatus(res);
      if (res.status === 'online') {
        toast.success(t('settings.ai.connOk', 'Conexão estabelecida com sucesso! ({count} modelos detectados)', { count: res.models?.length || 0 }));
      } else {
        setConnectionDiag(diagnoseLocalEndpointError(targetUrl, res.error));
        toast.error(t('settings.ai.connFail', 'Falha ao conectar: {error}', { error: res.error || t('settings.ai.serverUnreachable', 'Servidor inacessível') }));
      }
    } catch (err) {
      const errObj = { status: 'offline', error: err.message || 'Erro desconhecido' };
      setConnectionStatus(errObj);
      setConnectionDiag(diagnoseLocalEndpointError(targetUrl, err));
      toast.error(t('settings.ai.connErr', 'Erro ao testar conexão: {error}', { error: err.message }));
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
      toast(t('settings.ai.presetGemini', 'Preset Google Gemini selecionado e ativado! Cole sua chave e clique em Salvar.'), { icon: '✨' });
    } else if (preset === 'openrouter') {
      setHttpUrl('https://openrouter.ai/api/v1');
      setHttpModel('google/gemini-2.5-flash');
      setAiProviderMode('http');
      setActiveProvider('http');
      toast(t('settings.ai.presetOpenRouter', 'Preset OpenRouter aplicado e ativado!'), { icon: '🚀' });
    } else if (preset === 'groq') {
      setHttpUrl('https://api.groq.com/openai/v1');
      setHttpModel('llama-3.3-70b-versatile');
      setAiProviderMode('http');
      setActiveProvider('http');
      toast(t('settings.ai.presetGroq', 'Preset Groq aplicado e ativado!'), { icon: '⚡' });
    } else if (preset === 'ollama') {
      setHttpUrl('http://localhost:11434/v1');
      setHttpModel('llama3.2');
      setAiProviderMode('http');
      setActiveProvider('http');
      toast(t('settings.ai.presetOllama', 'Preset Ollama aplicado e ativado!'), { icon: '🦙' });
    } else if (preset === 'lmstudio') {
      setHttpUrl('http://localhost:1234/v1');
      setHttpModel('local-model');
      setAiProviderMode('http');
      setActiveProvider('http');
      toast(t('settings.ai.presetLmStudio', 'Preset LM Studio aplicado e ativado!'), { icon: '💻' });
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
        message: t('settings.ai.mismatchGemini', 'A chave inserida (iniciada em AQ...) pertence ao Google Gemini, mas o endpoint atual não é do Gemini.'),
        actionText: t('settings.ai.mismatchGeminiBtn', 'Trocar para Google Gemini'),
        targetPreset: 'gemini'
      };
    }
    if (isGroqKey && !trimmedUrl.includes('groq')) {
      return {
        type: 'groq',
        message: t('settings.ai.mismatchGroq', 'A chave inserida (iniciada em gsk_...) pertence à Groq, mas o endpoint atual não é da Groq.'),
        actionText: t('settings.ai.mismatchGroqBtn', 'Trocar para Groq'),
        targetPreset: 'groq'
      };
    }
    return null;
  }, [httpApiKey, httpUrl, t]);

  const handleSaveEmbeddedPath = () => {
    localStorage.setItem('nexomente_embedded_path', embeddedPath.trim());
    toast.success(t('settings.ai.pathSaved', 'Configuração salva'));
  };

  return (
    <div className="space-y-6">
      {/* Seletor de Provedor Ativo */}
      <div className="rounded-2xl p-5 bg-nx-depth/40 border border-nx-border space-y-4">
        <div className="flex flex-col gap-1">
          <span className="text-[10px] font-bold text-nx-primary uppercase tracking-widest">{t('settings.ai.hubTag', 'Hub de Inteligência Artificial Híbrido')}</span>
          <h4 className="text-base font-serif font-bold text-nx-bright">{t('settings.ai.activeProviderTitle', 'Provedor Ativo do Sistema')}</h4>
          <p className="text-xs text-nx-dim">
            {t('settings.ai.activeProviderSub', 'Defina o motor primário para processar conversas no Copiloto, sugestão de tags e resumos cognitivos.')}
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
          <button
            type="button"
            onClick={() => handleProviderChange('embedded')}
            className={`p-4 rounded-2xl border text-left transition-all cursor-pointer flex flex-col justify-between gap-3 ${
              aiProviderMode === 'embedded'
                ? 'bg-nx-primary-bg border-nx-primary ring-1 ring-nx-primary/30'
                : 'bg-nx-surface border-nx-border hover:border-nx-primary/50 text-nx-dim hover:text-nx-bright'
            }`}
          >
            <div className="flex items-center justify-between w-full">
              <div className="flex items-center gap-2.5">
                <Cpu size={18} className={aiProviderMode === 'embedded' ? 'text-nx-primary' : 'text-nx-dim'} />
                <span className="text-xs font-bold text-nx-bright">{t('settings.ai.localTitle', 'Motor Local Embutido')}</span>
              </div>
              {aiProviderMode === 'embedded' && (
                <span className="px-2 py-0.5 rounded-full bg-nx-primary text-white text-[9px] font-black uppercase tracking-wider">
                  {t('settings.ai.activeBadge', 'Ativo')}
                </span>
              )}
            </div>
            <p className="text-[11px] text-nx-dim">
              {t('settings.ai.localDesc', 'Gemma 4 / Llama GGUF 100% offline, soberano e executado direto no seu hardware.')}
            </p>
          </button>

          <button
            type="button"
            onClick={() => handleProviderChange('http')}
            className={`p-4 rounded-2xl border text-left transition-all cursor-pointer flex flex-col justify-between gap-3 ${
              aiProviderMode === 'http'
                ? 'bg-nx-primary-bg border-nx-primary ring-1 ring-nx-primary/30'
                : 'bg-nx-surface border-nx-border hover:border-nx-primary/50 text-nx-dim hover:text-nx-bright'
            }`}
          >
            <div className="flex items-center justify-between w-full">
              <div className="flex items-center gap-2.5">
                <Cloud size={18} className={aiProviderMode === 'http' ? 'text-nx-primary' : 'text-nx-dim'} />
                <span className="text-xs font-bold text-nx-bright">{t('settings.ai.httpTitle', 'Provedor Externo & Nuvem')}</span>
              </div>
              {aiProviderMode === 'http' && (
                <span className="px-2 py-0.5 rounded-full bg-nx-primary text-white text-[9px] font-black uppercase tracking-wider">
                  {t('settings.ai.activeBadge', 'Ativo')}
                </span>
              )}
            </div>
            <p className="text-[11px] text-nx-dim">
              {t('settings.ai.httpDesc', 'OpenRouter, Groq, OpenAI, Ollama ou LM Studio com fallback resiliente para o motor local.')}
            </p>
          </button>
        </div>
      </div>

      {/* DLC: Provedores Externos & Nuvem */}
      <div className="rounded-2xl overflow-hidden bg-nx-depth/40 border border-nx-border p-5 space-y-5">
        <div className="flex flex-col gap-1">
          <h4 className="text-base font-serif font-bold text-nx-bright flex items-center gap-2">
            <Cloud size={18} className="text-nx-primary" />
            {t('settings.ai.dlcTitle', 'DLC: Provedores Externos & Nuvem')}
          </h4>
          <p className="text-xs text-nx-dim">
            {t('settings.ai.dlcSub', 'Conecte endpoints OpenAI-compatíveis (OpenRouter, Groq, OpenAI, Ollama, LM Studio). Em caso de indisponibilidade ou falha remota, o NexoMente ativa fallback automático para a LLM local offline sem travar a interface.')}
          </p>
        </div>

        <div className="space-y-4">
          {/* Presets Rápidos */}
          <div className="space-y-2 pb-1">
            <label className="text-[10px] font-bold text-nx-dim uppercase tracking-widest flex items-center gap-1.5">
              <Sparkles size={12} className="text-nx-primary" /> {t('settings.ai.presetsLabel', 'Presets Rápidos de Provedores')}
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
                        : 'bg-nx-surface hover:bg-nx-overlay border-nx-border text-nx-bright hover:border-nx-primary/50'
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
                        {item.badgeKey ? t(item.badgeKey, item.badge) : item.badge}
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
              <Server size={12} className="text-nx-primary" /> {t('settings.ai.baseUrlLabel', 'URL Base da API (Endpoint HTTP)')}
            </label>
            <input
              type="text"
              value={httpUrl}
              onChange={(e) => setHttpUrl(e.target.value)}
              placeholder="http://localhost:1234/v1"
              className="w-full bg-nx-surface border border-nx-border rounded-xl px-4 py-2.5 text-xs font-mono text-nx-bright focus:border-nx-primary focus:outline-none"
            />
            <p className="text-[10px] text-nx-dim">
              Google Gemini: <code>https://generativelanguage.googleapis.com/v1beta/openai</code> · OpenRouter: <code>https://openrouter.ai/api/v1</code> · LM Studio: <code>http://localhost:1234/v1</code>
            </p>
          </div>

          {/* Chave de API (Bearer Token) */}
          <div className="space-y-1.5">
            <label className="text-[10px] font-bold text-nx-dim uppercase tracking-widest">
              {t('settings.ai.apiKeyLabel', 'Chave de API (Authorization: Bearer)')}
            </label>
            <div className="relative">
              <input
                type={showApiKey ? 'text' : 'password'}
                value={httpApiKey}
                onChange={(e) => setHttpApiKey(e.target.value)}
                placeholder={t('settings.ai.apiKeyPlaceholder', 'sk-or-v1-... (deixe em branco para servidores locais sem autenticação)')}
                className="w-full bg-nx-surface border border-nx-border rounded-xl px-4 py-2.5 pr-10 text-xs font-mono text-nx-bright focus:border-nx-primary focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setShowApiKey((v) => !v)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-nx-dim hover:text-nx-bright transition-colors cursor-pointer"
                title={showApiKey ? t('settings.ai.hideKey', 'Ocultar chave de API') : t('settings.ai.showKey', 'Exibir chave de API')}
                aria-label={showApiKey ? t('settings.ai.hideKey', 'Ocultar chave de API') : t('settings.ai.showKey', 'Exibir chave de API')}
              >
                {showApiKey ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>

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
              {t('settings.ai.modelIdLabel', 'Identificador do Modelo (Model ID)')}
            </label>
            <input
              type="text"
              value={httpModel}
              onChange={(e) => setHttpModel(e.target.value)}
              placeholder={t('settings.ai.modelIdPlaceholder', 'ex: anthropic/claude-3.5-sonnet, meta-llama/llama-3.3-70b-instruct, gpt-4o')}
              className="w-full bg-nx-surface border border-nx-border rounded-xl px-4 py-2.5 text-xs font-mono text-nx-bright focus:border-nx-primary focus:outline-none"
            />
            <p className="text-[10px] text-nx-dim">
              {t('settings.ai.modelIdHintStart', 'Identificador enviado no payload')} <code>model</code> {t('settings.ai.modelIdHintMid', 'na rota')} <code>/chat/completions</code>.
            </p>
          </div>

          {/* Ações e Status da Conexão */}
          <div className="pt-2 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 border-t border-nx-border">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={testingConnection}
                onClick={handleTestConnection}
                className="flex items-center justify-center gap-2 px-4 py-2.5 bg-nx-surface hover:bg-nx-overlay border border-nx-border rounded-xl text-xs font-bold text-nx-bright transition-all cursor-pointer disabled:opacity-50"
              >
                {testingConnection ? (
                  <>
                    <Loader2 size={14} className="animate-spin text-nx-primary" /> {t('settings.ai.testing', 'Testando...')}
                  </>
                ) : (
                  <>
                    <Server size={14} /> {t('settings.ai.testConn', 'Testar Conexão')}
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={handleSaveHttpConfig}
                className="px-5 py-2.5 bg-nx-primary text-white rounded-xl font-bold text-xs hover:bg-nx-primary-hover transition-all cursor-pointer"
              >
                {t('settings.ai.saveConfig', 'Salvar Configurações')}
              </button>
            </div>

            {connectionStatus && (
              <div className="flex items-center">
                {connectionStatus.status === 'online' ? (
                  <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-nx-success-bg border border-nx-success/30 text-nx-success text-xs font-medium">
                    <CheckCircle2 size={14} />
                    <span>{t('settings.ai.onlineModels', 'Online ({count} modelos)', { count: connectionStatus.models?.length || 0 })}</span>
                  </div>
                ) : (
                  <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-nx-error-bg border border-nx-error/30 text-nx-error text-xs font-medium">
                    <XCircle size={14} />
                    <span>{connectionStatus.error || t('settings.ai.offlineLabel', 'Offline')}</span>
                  </div>
                )}
              </div>
            )}
          </div>
          {connectionDiag && connectionStatus?.status !== 'online' && (
            <div
              data-testid="ai-connection-diag"
              className="p-3 rounded-xl bg-nx-warning-bg border border-nx-warning/30 text-xs space-y-1"
            >
              <p className="font-bold text-nx-bright flex items-center gap-1.5">
                <AlertTriangle size={13} className="text-nx-warning shrink-0" />
                <span>{t(connectionDiag.titleKey, connectionDiag.titleFallback)}</span>
              </p>
              <p className="text-nx-dim leading-relaxed">
                {t(connectionDiag.hintKey, connectionDiag.hintFallback)}
              </p>
            </div>
          )}
        </div>
      </div>

      {/* Motor Interno GGUF */}
      <div className="rounded-2xl overflow-hidden bg-nx-depth/40 border border-nx-border">
        <div className="p-5 space-y-5 border-b border-nx-border">
          <div className="flex flex-col gap-1">
            <h4 className="text-base font-serif font-bold text-nx-bright flex items-center gap-2">
              <Sparkles size={18} className="text-nx-primary" />
              {t('settings.ai.internalTitle', 'Motor de Inteligência Interno (Offline)')}
            </h4>
            <p className="text-xs text-nx-dim">
              {t('settings.ai.internalSub', 'Inferência neural nativa e 100% privada com aceleração por GPU via GGUF (node-llama-cpp).')}
            </p>
          </div>

          <div className="p-4 rounded-2xl border bg-nx-primary-bg border-nx-primary/30 ring-1 ring-nx-primary/15 flex items-center gap-4">
            <div className="w-10 h-10 rounded-xl bg-nx-surface border border-nx-border flex items-center justify-center text-nx-primary shrink-0">
              <Cpu size={20} />
            </div>
            <div>
              <p className="text-sm font-bold text-nx-bright">{t('settings.ai.internalCardTitle', 'LLM Local Embutida (Gemma 4 / Llama 3.2)')}</p>
              <p className="text-xs text-nx-dim mt-0.5">{t('settings.ai.internalCardSub', 'Execução direta em hardware local sem envio de dados para a nuvem.')}</p>
            </div>
          </div>

          <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="p-4 bg-nx-surface border border-nx-border rounded-2xl space-y-3">
            <div className="flex items-center gap-2 text-nx-bright">
              <Sparkles size={14} className="text-nx-primary" />
              <span className="text-[10px] font-bold uppercase tracking-widest">{t('settings.ai.ggufPathLabel', 'Caminho do Modelo GGUF Interno')}</span>
            </div>
            <div className="flex flex-col sm:flex-row gap-2">
              <input
                type="text"
                value={embeddedPath}
                onChange={(e) => setEmbeddedPath(e.target.value)}
                placeholder={t('settings.ai.ggufPathPlaceholder', 'Caminho da pasta ou arquivo .gguf...')}
                className="flex-1 bg-nx-depth border border-nx-border rounded-xl px-4 py-2 text-xs font-mono text-nx-bright focus:border-nx-primary focus:outline-none"
              />
              <button
                type="button"
                onClick={handleSaveEmbeddedPath}
                className="px-5 py-2 bg-nx-primary text-white rounded-xl font-bold text-xs hover:bg-nx-primary-hover transition-all cursor-pointer"
              >
                {t('settings.ai.savePath', 'Salvar Caminho')}
              </button>
            </div>
          </motion.div>
        </div>

        <div className="p-5 bg-nx-surface/40">
          <AIPerformancePanel />
        </div>
      </div>
    </div>
  );
}
