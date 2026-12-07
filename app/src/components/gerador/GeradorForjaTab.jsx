import { useEffect } from 'react';
import { Sparkles, Upload, Wand2, BookOpen } from 'lucide-react';
import { motion } from 'framer-motion';
import toast from 'react-hot-toast';
import QuestaoCard from './QuestaoCard';
import { useTranslation } from '../../lib/i18n';

export default function GeradorForjaTab({
  step,
  setStep,
  textoInput,
  setTextoInput,
  fileInputRef,
  configIA,
  setConfigIA,
  materias = [],
  bancas = [],
  handleGerarIA,
  progresso,
  questoes,
  atualizarQuestao,
  handleCriarFlashcard,
  deletarQuestao,
  setAba
}) {
  const { t } = useTranslation();
  useEffect(() => {
    const textoSalvo = sessionStorage.getItem('nexomente_forja_texto');
    if (textoSalvo && setTextoInput) {
      setTextoInput(textoSalvo);
      sessionStorage.removeItem('nexomente_forja_texto');
    }
  }, [setTextoInput]);

  return (
    <div className="h-full max-w-6xl mx-auto flex flex-col">
      {/* STEP 1: ENTRADA */}
      {step === 1 && (
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          className="h-full flex flex-col space-y-6"
        >
          <div className="flex-1 flex flex-col min-h-0 bg-nx-surface border border-nx-border rounded-[1.5rem] overflow-hidden group focus-within:border-nx-primary/50 transition-all shadow-sm">
            <textarea
              value={textoInput}
              onChange={(e) => setTextoInput(e.target.value)}
              placeholder={t('forja.placeholder', 'Deposite aqui seu material de estudo para que a inteligência forje questões personalizadas...')}
              className="flex-1 w-full p-8 sm:p-10 bg-transparent resize-none text-nx-bright focus:outline-none text-base sm:text-lg leading-relaxed scrollbar-thin placeholder:text-nx-dim/60"
            />

            {/* Toolbar de Utilidades */}
            <div className="px-6 sm:px-8 py-4 bg-nx-depth border-t border-nx-border flex items-center justify-between">
              <div className="flex items-center gap-4 sm:gap-6">
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.12em] text-nx-bright hover:text-nx-primary transition-colors cursor-pointer"
                >
                  <Upload size={14} /> {t('forja.importFile', 'Importar Arquivo')}
                </button>
                <div className="h-3 w-[1px] bg-nx-border" />
                <span className="text-[10px] text-nx-dim font-semibold uppercase tracking-[0.16em]">.txt, .md, .pdf</span>
              </div>

              <div className="flex items-center gap-4">
                <div className="flex items-center gap-2 px-3 py-1 bg-nx-surface rounded-lg border border-nx-border">
                  <span className="text-[11px] font-bold tabular-nums text-nx-bright">{textoInput.length.toLocaleString()}</span>
                  <span className="text-[10px] font-semibold text-nx-dim uppercase tracking-tight">{t('forja.chars', 'Caracteres')}</span>
                </div>
              </div>
            </div>
          </div>

          <div className="flex justify-end pb-4">
            <button
              type="button"
              onClick={() => setStep(2)}
              disabled={!textoInput.trim()}
              className="group flex items-center gap-3 px-8 sm:px-12 py-4 bg-nx-primary text-white rounded-2xl font-bold uppercase tracking-[0.15em] text-xs hover:opacity-95 shadow-sm active:scale-95 transition-all cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
            >
              {t('forja.configure', 'Configurar Forja')}
              <Wand2 size={16} />
            </button>
          </div>
        </motion.div>
      )}

      {/* STEP 2: CONFIGURAR */}
      {step === 2 && (
        <motion.div
          initial={{ opacity: 0, x: 20 }}
          animate={{ opacity: 1, x: 0 }}
          className="h-full flex flex-col justify-center space-y-8 pb-8"
        >
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            {/* Volume */}
            <div className="p-6 bg-surface-card/40 border border-surface-border rounded-[2.5rem] space-y-4">
              <span className="text-xs font-bold uppercase tracking-widest text-text-lo text-center block">{t('forja.volume', 'Volume')}</span>
              <div className="flex flex-col gap-2">
                {[5, 10, 15, 20].map(v => (
                  <button
                    key={v}
                    onClick={() => setConfigIA(prev => ({ ...prev, quantidade: v }))}
                    className={`w-full py-2.5 rounded-xl text-[11px] font-bold uppercase tracking-widest transition-all border
                      ${configIA.quantidade === v ? 'bg-color-gerador/20 border-color-gerador text-color-gerador shadow-lg shadow-color-gerador/10' : 'bg-surface-elevated border-transparent text-text-lo hover:text-text-mid'}`}
                  >
                    {t('forja.questionsCount', '{count} Questões', { count: v })}
                  </button>
                ))}
              </div>
            </div>

            {/* Tipo */}
            <div className="p-6 bg-surface-card/40 border border-surface-border rounded-[2.5rem] space-y-5">
              <span className="text-xs font-bold uppercase tracking-widest text-text-lo text-center block">{t('forja.format', 'Formato')}</span>
              <div className="flex flex-col gap-2">
                {[
                  { id: 'multipla-escolha', key: 'forja.format.mc', fallback: 'multipla escolha' },
                  { id: 'v-f', key: 'forja.format.tf', fallback: 'v f' },
                  { id: 'discursiva', key: 'forja.format.essay', fallback: 'discursiva' },
                ].map(fmt => (
                  <button
                    key={fmt.id}
                    onClick={() => setConfigIA(prev => ({ ...prev, tipo: fmt.id }))}
                    className={`w-full py-2.5 rounded-xl text-[11px] font-bold uppercase tracking-widest transition-all border
                      ${configIA.tipo === fmt.id ? 'bg-color-gerador/20 border-color-gerador text-color-gerador shadow-lg shadow-color-gerador/10' : 'bg-surface-elevated border-transparent text-text-lo hover:text-text-mid'}`}
                  >
                    {t(fmt.key, fmt.fallback)}
                  </button>
                ))}
              </div>
            </div>

            {/* Rigor */}
            <div className="p-6 bg-surface-card/40 border border-surface-border rounded-[2.5rem] space-y-5">
              <span className="text-xs font-bold uppercase tracking-widest text-text-lo text-center block">{t('forja.rigor', 'Rigor')}</span>
              <div className="flex flex-col gap-2">
                {[
                  { id: 'fácil', key: 'forja.rigor.easy', fallback: 'fácil' },
                  { id: 'médio', key: 'forja.rigor.medium', fallback: 'médio' },
                  { id: 'difícil', key: 'forja.rigor.hard', fallback: 'difícil' },
                ].map(dif => (
                  <button
                    key={dif.id}
                    onClick={() => setConfigIA(prev => ({ ...prev, dificuldade: dif.id }))}
                    className={`w-full py-2.5 rounded-xl text-[11px] font-bold uppercase tracking-widest transition-all border
                      ${configIA.dificuldade === dif.id ? 'bg-color-gerador/20 border-color-gerador text-color-gerador shadow-lg shadow-color-gerador/10' : 'bg-surface-elevated border-transparent text-text-lo hover:text-text-mid'}`}
                  >
                    {t(dif.key, dif.fallback)}
                  </button>
                ))}
              </div>
            </div>

            {/* Cérebro (Motor Local) */}
            <div className="p-6 bg-surface-card/40 border border-surface-border rounded-[2.5rem] space-y-5">
              <span className="text-xs font-bold uppercase tracking-widest text-text-lo text-center block">{t('forja.brain', 'Cérebro da Forja')}</span>
              <div className="flex flex-col gap-2">
                <div className="w-full py-3 px-4 flex items-center justify-center gap-2 rounded-xl text-[11px] font-bold uppercase tracking-widest bg-color-gerador/20 border border-color-gerador text-color-gerador shadow-lg shadow-color-gerador/10">
                  <Sparkles size={14} />
                  {t('forja.localEngine', 'Motor Interno GGUF')}
                </div>
              </div>
            </div>
          </div>

          {/* Seletores de Matéria, Banca e Filtro BM25 de Tópico */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="p-5 bg-surface-card/40 border border-surface-border rounded-3xl flex items-center justify-between gap-4">
              <span className="text-xs font-bold uppercase tracking-widest text-text-lo shrink-0">{t('forja.subject', 'Matéria')}</span>
              <select
                value={configIA.materia || ''}
                onChange={(e) => setConfigIA(prev => ({ ...prev, materia: e.target.value }))}
                className="flex-1 bg-surface-elevated border border-surface-border rounded-xl px-4 py-2.5 text-xs font-bold text-text-hi outline-none focus:border-color-gerador/50 cursor-pointer"
              >
                <option value="">{t('forja.subjectGeneral', 'Geral / Automática')}</option>
                {materias.map(m => (
                  <option key={m.id || m.nome} value={m.nome}>{m.nome}</option>
                ))}
              </select>
            </div>
            <div className="p-5 bg-surface-card/40 border border-surface-border rounded-3xl flex items-center justify-between gap-4">
              <span className="text-xs font-bold uppercase tracking-widest text-text-lo shrink-0">{t('forja.bank', 'Banca')}</span>
              <select
                value={configIA.banca || 'Geral'}
                onChange={(e) => setConfigIA(prev => ({ ...prev, banca: e.target.value }))}
                className="flex-1 bg-surface-elevated border border-surface-border rounded-xl px-4 py-2.5 text-xs font-bold text-text-hi outline-none focus:border-color-gerador/50 cursor-pointer"
              >
                <option value="Geral">{t('forja.bankGeneral', 'Geral')}</option>
                {bancas.map(b => (
                  <option key={b.key || b.nome} value={b.nome}>{b.nome}</option>
                ))}
              </select>
            </div>
            <div className="p-5 bg-surface-card/40 border border-surface-border rounded-3xl flex items-center justify-between gap-4">
              <span className="text-xs font-bold uppercase tracking-widest text-text-lo shrink-0">{t('forja.bm25', 'Foco BM25')}</span>
              <input
                type="text"
                value={configIA.topico || ''}
                onChange={(e) => setConfigIA(prev => ({ ...prev, topico: e.target.value }))}
                placeholder={t('forja.bm25Placeholder', 'Todo o documento ou tópico...')}
                className="flex-1 bg-surface-elevated border border-surface-border rounded-xl px-4 py-2.5 text-xs font-bold text-text-hi outline-none focus:border-color-gerador/50 placeholder:text-text-lo/40"
              />
            </div>
          </div>

          <div className="flex flex-col items-center gap-6">
            <div className="flex gap-4">
              <button onClick={() => setStep(1)} className="px-10 py-5 bg-surface-elevated text-text-mid rounded-2xl font-black uppercase tracking-widest text-[10px] hover:text-text-hi transition-all">{t('forja.back', 'Voltar')}</button>
              <button onClick={handleGerarIA} className="px-16 py-5 bg-color-gerador text-surface-base rounded-2xl font-black uppercase tracking-[0.2em] text-sm shadow-xl shadow-color-gerador/30 hover:scale-105 active:scale-95 transition-all">{t('forja.forgeNow', 'Forjar Agora')}</button>
            </div>
          </div>
        </motion.div>
      )}

      {/* STEP 3: GERAR */}
      {step === 3 && (
        <div className="h-full flex flex-col items-center justify-center space-y-10">
          <div className="relative">
            <div className="w-32 h-32 rounded-full border-4 border-surface-border border-t-color-gerador animate-spin" />
            <Wand2 size={40} className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 text-color-gerador animate-pulse" />
          </div>
          <div className="text-center space-y-3">
            <h2 className="font-display text-3xl font-black text-text-hi uppercase tracking-tighter">{t('forja.forging', 'Forjando Conhecimento...')}</h2>
            <div className="w-64 h-1.5 bg-surface-card rounded-full overflow-hidden mx-auto">
              <motion.div className="h-full bg-color-gerador" animate={{ width: `${progresso}%` }} />
            </div>
            <span className="text-[10px] font-black text-color-gerador uppercase tracking-widest tabular-nums">{progresso}%</span>
          </div>
        </div>
      )}

      {/* STEP 4: REVISAR */}
      {step === 4 && (
        <div className="h-full flex flex-col space-y-6 overflow-hidden">
          <div className="flex items-center justify-between shrink-0 flex-wrap gap-4">
            <div>
              <h2 className="font-display text-2xl font-black text-text-hi uppercase tracking-tighter">{t('forja.reviewBatch', 'Revisão do Lote')}</h2>
              <p className="text-[10px] text-text-lo/60 font-mono uppercase tracking-wider mt-0.5">
                {t('forja.forgedReady', '{count} questões forjadas prontas para uso', { count: Math.min(questoes.length, configIA.quantidade) })}
              </p>
            </div>
            <div className="flex items-center gap-3">
              <button
                onClick={() => {
                  const lote = questoes.slice(0, configIA.quantidade);
                  let criados = 0;
                  lote.forEach(q => {
                    if (handleCriarFlashcard(q.id, true)) criados++;
                  });
                  toast.success(t('forja.addedToast', '{count} flashcards adicionados ao baralho!', { count: criados }));
                }}
                className="px-6 py-4 bg-surface-card border border-white/10 hover:border-accent-main/30 text-text-hi rounded-2xl font-black uppercase tracking-widest text-[10px] flex items-center gap-2 hover:bg-white/5 transition-all cursor-pointer"
              >
                <BookOpen size={14} className="text-accent-main" />
                {t('forja.convertAll', 'Converter Todas em Cards')}
              </button>
              <button
                onClick={() => {
                  toast.success(t('forja.successToast', 'Flashcards forjados com sucesso!'));
                  setAba('revisar');
                  setStep(1);
                }}
                className="px-8 py-4 bg-color-gerador text-surface-base rounded-2xl font-black uppercase tracking-widest text-[10px] hover:scale-105 active:scale-95 transition-all cursor-pointer shadow-lg shadow-color-gerador/20"
              >
                {t('forja.finishSave', 'Concluir e Salvar')}
              </button>
            </div>
          </div>
          <div className="flex-1 overflow-y-auto pr-4 scrollbar-thin scrollbar-thumb-surface-border scrollbar-track-transparent space-y-6">
            {questoes.slice(0, configIA.quantidade).map((q) => (
              <QuestaoCard key={q.id} questao={q} onEditar={atualizarQuestao} onCriarFlashcard={handleCriarFlashcard} onDeletar={deletarQuestao} />
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
