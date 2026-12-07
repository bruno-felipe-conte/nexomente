import React from 'react';
import { Layers, Sliders, Zap, ShieldAlert, RotateCcw, Info } from 'lucide-react';
import { useFSRSConfigStore } from '../../store/useFSRSConfigStore';
import FieldHelp from '../ui/FieldHelp';
import toast from 'react-hot-toast';
import { useTranslation } from '../../lib/i18n';

export default function FSRSSettings() {
  const { t } = useTranslation();
  const config = useFSRSConfigStore();
  const updateConfig = useFSRSConfigStore((s) => s.updateConfig);
  const resetToDefaults = useFSRSConfigStore((s) => s.resetToDefaults);

  const handleReset = () => {
    resetToDefaults();
    toast.success(t('settings.fsrs.resetToast', 'Parâmetros FSRS restaurados para os padrões!'));
  };

  return (
    <div className="space-y-8 animate-in fade-in duration-500">
      {/* Cabeçalho do Módulo */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-nx-border">
        <div>
          <h3 className="text-xl font-serif font-bold text-nx-bright flex items-center gap-2.5">
            <Layers className="text-nx-primary" size={22} />
            {t('settings.fsrs.title', 'Parâmetros Avançados de Flashcards & FSRS')}
          </h3>
          <p className="text-xs text-nx-dim mt-1">
            {t('settings.fsrs.subtitle', 'Controle fino de retenção de memória, intervalos de repetição espaçada e filtros de sanguessugas (leech). Passe o mouse sobre o (?) de cada campo para ver exemplos.')}
          </p>
        </div>
        <button
          onClick={handleReset}
          className="flex items-center gap-2 px-4 py-2 rounded-xl bg-nx-surface hover:bg-nx-overlay text-nx-dim hover:text-nx-bright text-xs font-semibold border border-nx-border transition-all self-start sm:self-auto cursor-pointer"
        >
          <RotateCcw size={14} />
          {t('settings.fsrs.resetBtn', 'Restaurar Padrões')}
        </button>
      </div>

      {/* Grid de Seções */}
      <div className="grid grid-cols-1 gap-6">

        {/* 1. Algoritmo e Taxa de Retenção */}
        <div className="p-6 rounded-2xl bg-nx-surface border border-nx-border space-y-6 shadow-sm">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-nx-bright font-bold text-sm">
              <Zap size={16} className="text-nx-accent" />
              <span>{t('settings.fsrs.retentionTitle', 'Taxa de Retenção Desejada (FSRS)')}</span>
              <FieldHelp
                title={t('settings.fsrs.retentionHelpTitle', 'Taxa de Retenção Desejada')}
                description={t('settings.fsrs.retentionHelpDesc', 'A probabilidade matemática mínima de você conseguir se lembrar do conteúdo de um card no exato dia em que ele for agendado para revisão.')}
                example={t('settings.fsrs.retentionHelpExample', 'Se definir em 90%, o algoritmo agenda a revisão para quando sua memória estiver prestes a esquecer (com 90% de chance de acerto). 80% reduz drasticamente as revisões mas você errará mais; 97% exige estudar todo dia.')}
                recommendation="90%"
                position="bottom"
                align="left"
              />
            </div>
            <span className="px-3 py-1 rounded-full text-xs font-mono font-bold bg-nx-primary-bg text-nx-primary border border-nx-primary/30">
              {Math.round(config.desiredRetention * 100)}%
            </span>
          </div>

          <div className="space-y-2">
            <input
              type="range"
              min="0.80"
              max="0.97"
              step="0.01"
              value={config.desiredRetention}
              onChange={(e) => updateConfig({ desiredRetention: parseFloat(e.target.value) })}
              className="w-full accent-nx-primary cursor-pointer"
            />
            <div className="flex justify-between text-[10px] text-nx-dim font-mono">
              <span>{t('settings.fsrs.retentionMin', '80% (Menos revisões, mais esquecimento)')}</span>
              <span>{t('settings.fsrs.retentionRec', '90% (Recomendado)')}</span>
              <span>{t('settings.fsrs.retentionMax', '97% (Máxima retenção, alto volume)')}</span>
            </div>
          </div>

          <p className="text-xs text-nx-dim leading-relaxed bg-nx-depth/60 p-3.5 rounded-xl border border-nx-border flex items-start gap-2.5">
            <Info size={16} className="text-nx-primary shrink-0 mt-0.5" />
            <span>
              {t('settings.fsrs.retentionInfo', 'O algoritmo otimiza o espaçamento entre revisões com base na probabilidade matemática de recordar a informação. 90% é o equilíbrio ideal comprovado pela neurociência da aprendizagem.')}
            </span>
          </p>
        </div>

        {/* 2. Passos de Aprendizado e Graduação */}
        <div className="p-6 rounded-2xl bg-nx-surface border border-nx-border space-y-6 shadow-sm">
          <div className="flex items-center gap-2 text-nx-bright font-bold text-sm">
            <Sliders size={16} className="text-nx-secondary" />
            {t('settings.fsrs.phasesTitle', 'Fases de Aprendizado & Intervalos')}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <div className="flex items-center gap-1.5">
                <label className="text-xs font-semibold text-nx-bright">{t('settings.fsrs.learningLabel', 'Passos de Aprendizado (minutos)')}</label>
                <FieldHelp
                  title={t('settings.fsrs.learningHelpTitle', 'Passos de Aprendizado')}
                  description={t('settings.fsrs.learningHelpDesc', 'Intervalos curtos (em minutos) pelos quais um card recém-criado deve passar antes de virar um card graduado (com intervalos em dias).')}
                  example={t('settings.fsrs.learningHelpExample', "Com '1, 10', ao ver um card novo e acertar, ele volta em 1 minuto; acertando de novo, volta em 10 minutos. Ao passar desses dois passos, ele é promovido para amanhã.")}
                  recommendation={t('settings.fsrs.learningHelpRec', '1, 10 min')}
                  position="bottom"
                  align="left"
                />
              </div>
              <input
                type="text"
                value={config.learningSteps}
                onChange={(e) => updateConfig({ learningSteps: e.target.value })}
                placeholder={t('settings.fsrs.learningPlaceholder', 'ex: 1, 10')}
                className="w-full bg-nx-depth border border-nx-border rounded-xl px-3.5 py-2.5 text-xs font-mono text-nx-bright focus:border-nx-primary focus:outline-none"
              />
              <span className="text-[10px] text-nx-dim">{t('settings.fsrs.learningHint', 'Separados por vírgula (ex: 1, 10 minutos).')}</span>
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center gap-1.5">
                <label className="text-xs font-semibold text-nx-bright">{t('settings.fsrs.relearningLabel', 'Passos de Reaprendizado (Lapse)')}</label>
                <FieldHelp
                  title={t('settings.fsrs.relearningLabel', 'Passos de Reaprendizado (Lapse)')}
                  description={t('settings.fsrs.relearningHelpDesc', 'Tempo de espera imediato (em minutos) quando você erra um card que já estava memorizado e maduro.')}
                  example={t('settings.fsrs.relearningHelpExample', "Se você colocar '10', ao errar um card antigo na sessão de estudos, ele voltará após 10 minutos na mesma sessão para refrescar a memória antes de você encerrar.")}
                  recommendation={t('settings.fsrs.relearningHelpRec', '10 min')}
                  position="bottom"
                  align="left"
                />
              </div>
              <input
                type="text"
                value={config.relearningSteps}
                onChange={(e) => updateConfig({ relearningSteps: e.target.value })}
                placeholder={t('settings.fsrs.relearningPlaceholder', 'ex: 10')}
                className="w-full bg-nx-depth border border-nx-border rounded-xl px-3.5 py-2.5 text-xs font-mono text-nx-bright focus:border-nx-primary focus:outline-none"
              />
              <span className="text-[10px] text-nx-dim">{t('settings.fsrs.relearningHint', 'Tempo para rever após esquecer um card maduro.')}</span>
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center gap-1.5">
                <label className="text-xs font-semibold text-nx-bright">{t('settings.fsrs.graduatingLabel', 'Intervalo de Graduação (Dias)')}</label>
                <FieldHelp
                  title={t('settings.fsrs.graduatingHelpTitle', 'Intervalo de Graduação')}
                  description={t('settings.fsrs.graduatingHelpDesc', 'Número de dias até a primeira revisão de longo prazo após você concluir com sucesso todos os passos de aprendizado.')}
                  example={t('settings.fsrs.graduatingHelpExample', "Se estiver '1', assim que você vencer os passos de 1 e 10 minutos hoje, o card só voltará a ser revisado amanhã.")}
                  recommendation={t('settings.fsrs.graduatingHelpRec', '1 dia')}
                  position="top"
                  align="left"
                />
              </div>
              <input
                type="number"
                min="1"
                max="30"
                value={config.graduatingInterval}
                onChange={(e) => updateConfig({ graduatingInterval: parseInt(e.target.value, 10) || 1 })}
                className="w-full bg-nx-depth border border-nx-border rounded-xl px-3.5 py-2.5 text-xs font-mono text-nx-bright focus:border-nx-primary focus:outline-none"
              />
              <span className="text-[10px] text-nx-dim">{t('settings.fsrs.graduatingHint', 'Dias para primeira revisão após completar os passos.')}</span>
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center gap-1.5">
                <label className="text-xs font-semibold text-nx-bright">{t('settings.fsrs.easyLabel', 'Intervalo Fácil (Dias)')}</label>
                <FieldHelp
                  title={t('settings.fsrs.easyHelpTitle', 'Intervalo Fácil')}
                  description={t('settings.fsrs.easyHelpDesc', "Intervalo em dias concedido quando você clica em 'Fácil' logo na primeira vez que vê um card inédito.")}
                  example={t('settings.fsrs.easyHelpExample', "Se você estiver estudando um termo básico que já domina completamente e clicar em 'Fácil', o card pula os passos de minutos e só reaparece daqui a 4 dias.")}
                  recommendation={t('settings.fsrs.easyHelpRec', '4 dias')}
                  position="top"
                  align="left"
                />
              </div>
              <input
                type="number"
                min="1"
                max="60"
                value={config.easyInterval}
                onChange={(e) => updateConfig({ easyInterval: parseInt(e.target.value, 10) || 4 })}
                className="w-full bg-nx-depth border border-nx-border rounded-xl px-3.5 py-2.5 text-xs font-mono text-nx-bright focus:border-nx-primary focus:outline-none"
              />
              <span className="text-[10px] text-nx-dim">{t('settings.fsrs.easyHint', 'Salto imediato se marcado Fácil no primeiro contato.')}</span>
            </div>
          </div>
        </div>

        {/* 3. Limites Diários & Sanguessugas (Leech) */}
        <div className="p-6 rounded-2xl bg-nx-surface border border-nx-border space-y-6 shadow-sm">
          <div className="flex items-center gap-2 text-nx-bright font-bold text-sm">
            <ShieldAlert size={16} className="text-nx-error" />
            {t('settings.fsrs.limitsTitle', 'Limites Diários & Detecção de Sanguessugas (Leech)')}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <div className="flex items-center gap-1.5">
                <label className="text-xs font-semibold text-nx-bright">{t('settings.fsrs.maxNewLabel', 'Novos Cards por Dia')}</label>
                <FieldHelp
                  title={t('settings.fsrs.maxNewLabel', 'Novos Cards por Dia')}
                  description={t('settings.fsrs.maxNewHelpDesc', 'O teto máximo de flashcards inéditos que o sistema libera para estudo a cada 24 horas.')}
                  example={t('settings.fsrs.maxNewHelpExample', "Se você criar ou importar 200 cards hoje e o limite for 20, você estudará apenas 20 novos hoje, 20 amanhã, etc., evitando um efeito 'bola de neve' de revisões nos próximos dias.")}
                  recommendation={t('settings.fsrs.maxNewHelpRec', '20 a 30')}
                  position="top"
                  align="left"
                />
              </div>
              <input
                type="number"
                min="0"
                max="200"
                value={config.maxNewCardsPerDay}
                onChange={(e) => updateConfig({ maxNewCardsPerDay: parseInt(e.target.value, 10) || 0 })}
                className="w-full bg-nx-depth border border-nx-border rounded-xl px-3.5 py-2.5 text-xs font-mono text-nx-bright focus:border-nx-primary focus:outline-none"
              />
              <span className="text-[10px] text-nx-dim">{t('settings.fsrs.maxNewHint', 'Teto diário para introdução de novos conteúdos.')}</span>
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center gap-1.5">
                <label className="text-xs font-semibold text-nx-bright">{t('settings.fsrs.maxRevLabel', 'Revisões Máximas por Dia')}</label>
                <FieldHelp
                  title={t('settings.fsrs.maxRevLabel', 'Revisões Máximas por Dia')}
                  description={t('settings.fsrs.maxRevHelpDesc', 'O limite diário de cards agendados para revisão que você aceita responder em um único dia.')}
                  example={t('settings.fsrs.maxRevHelpExample', 'Se você passou uma semana sem estudar e acumulou 300 revisões, mas seu teto é 100, o sistema só cobrará 100 hoje para evitar cansaço e frustração mental.')}
                  recommendation={t('settings.fsrs.maxRevHelpRec', '100 a 200')}
                  position="top"
                  align="left"
                />
              </div>
              <input
                type="number"
                min="0"
                max="1000"
                value={config.maxReviewsPerDay}
                onChange={(e) => updateConfig({ maxReviewsPerDay: parseInt(e.target.value, 10) || 0 })}
                className="w-full bg-nx-depth border border-nx-border rounded-xl px-3.5 py-2.5 text-xs font-mono text-nx-bright focus:border-nx-primary focus:outline-none"
              />
              <span className="text-[10px] text-nx-dim">{t('settings.fsrs.maxRevHint', 'Protege contra fadiga mental em dias sobrecarregados.')}</span>
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center gap-1.5">
                <label className="text-xs font-semibold text-nx-bright">{t('settings.fsrs.leechThreshLabel', 'Limite de Falhas (Leech Threshold)')}</label>
                <FieldHelp
                  title={t('settings.fsrs.leechThreshHelpTitle', 'Limite de Falhas (Leech)')}
                  description={t('settings.fsrs.leechThreshHelpDesc', "Total de vezes que você pode errar o mesmo card antes que o sistema o classifique como uma 'Sanguessuga' (card problemático).")}
                  example={t('settings.fsrs.leechThreshHelpExample', 'Se você errar um card 8 vezes, significa que a pergunta é longa, confusa ou mal formulada. O sistema detecta isso para você reescrever o card em vez de continuar decorando à força.')}
                  recommendation={t('settings.fsrs.leechThreshHelpRec', '8 falhas')}
                  position="top"
                  align="left"
                />
              </div>
              <input
                type="number"
                min="3"
                max="20"
                value={config.leechThreshold}
                onChange={(e) => updateConfig({ leechThreshold: parseInt(e.target.value, 10) || 8 })}
                className="w-full bg-nx-depth border border-nx-border rounded-xl px-3.5 py-2.5 text-xs font-mono text-nx-bright focus:border-nx-primary focus:outline-none"
              />
              <span className="text-[10px] text-nx-dim">{t('settings.fsrs.leechThreshHint', 'Número de erros para identificar um card com atrito de retenção.')}</span>
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center gap-1.5">
                <label className="text-xs font-semibold text-nx-bright">{t('settings.fsrs.leechActionLabel', 'Ação para Sanguessuga')}</label>
                <FieldHelp
                  title={t('settings.fsrs.leechActionLabel', 'Ação para Sanguessuga')}
                  description={t('settings.fsrs.leechActionHelpDesc', 'O comportamento automático do aplicativo assim que um card atinge o limite de falhas.')}
                  example={t('settings.fsrs.leechActionHelpExample', "'Apenas Etiquetar' adiciona a tag #leech no card para você filtrar depois. 'Suspender' pausa o card imediatamente, tirando-o do fluxo de revisões até você editá-lo.")}
                  recommendation={t('settings.fsrs.leechActionHelpRec', 'Apenas Etiquetar')}
                  position="top"
                  align="left"
                />
              </div>
              <select
                value={config.leechAction}
                onChange={(e) => updateConfig({ leechAction: e.target.value })}
                className="w-full bg-nx-depth border border-nx-border rounded-xl px-3.5 py-2.5 text-xs font-medium text-nx-bright focus:border-nx-primary focus:outline-none"
              >
                <option value="tag">{t('settings.fsrs.leechOptTag', 'Apenas Etiquetar (Tag #leech)')}</option>
                <option value="suspend">{t('settings.fsrs.leechOptSuspend', 'Suspender Card Automaticamente')}</option>
              </select>
              <span className="text-[10px] text-nx-dim">{t('settings.fsrs.leechHint', 'Cards suspensos não drenam tempo até serem reformulados.')}</span>
            </div>
          </div>
        </div>

      </div>
    </div>
  );
}
