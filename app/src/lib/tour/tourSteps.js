export const TOUR_STORAGE_KEY = 'nexomente_tour_v1_status';

export const BRIEF_TOUR_STEPS = [
  {
    id: 'brief-dashboard',
    tab: 'dashboard',
    target: '[data-tour="nav-dashboard"]',
    icon: 'dashboard',
    titleKey: 'tour.brief.dashboard.title',
    titleFallback: 'Seu Painel Inicial',
    descKey: 'tour.brief.dashboard.desc',
    descFallback: 'Veja aqui seu resumo diário de revisões, metas e consistência de estudos em um único lugar.',
    tipKey: 'tour.brief.dashboard.tip',
    tipFallback: 'Atalho rápido: Ctrl+1',
  },
  {
    id: 'brief-notes',
    tab: 'dashboard',
    target: '[data-tour="nav-notes"]',
    icon: 'notes',
    titleKey: 'tour.brief.notes.title',
    titleFallback: 'Notas & Vault Conectado',
    descKey: 'tour.brief.notes.desc',
    descFallback: 'Escreva notas em Markdown e conecte ideias usando [[WikiLinks]] entre assuntos.',
    tipKey: 'tour.brief.notes.tip',
    tipFallback: 'Atalho rápido: Ctrl+2',
  },
  {
    id: 'brief-flashcards',
    tab: 'dashboard',
    target: '[data-tour="nav-flashcards"]',
    icon: 'flashcards',
    titleKey: 'tour.brief.flashcards.title',
    titleFallback: 'Flashcards FSRS & Forja IA',
    descKey: 'tour.brief.flashcards.desc',
    descFallback: 'Pratique memorização espaçada inteligente ou gere novos cartões com IA na aba Forja.',
    tipKey: 'tour.brief.flashcards.tip',
    tipFallback: 'Atalho rápido: Ctrl+3',
  },
  {
    id: 'brief-graph',
    tab: 'dashboard',
    target: '[data-tour="nav-graph"]',
    icon: 'graph',
    titleKey: 'tour.brief.graph.title',
    titleFallback: 'Grafo de Conhecimento',
    descKey: 'tour.brief.graph.desc',
    descFallback: 'Explore visualmente como suas notas e matérias se conectam em rede.',
    tipKey: 'tour.brief.graph.tip',
    tipFallback: 'Atalho rápido: Ctrl+4',
  },
  {
    id: 'brief-copilot',
    tab: 'dashboard',
    target: '[data-tour="header-copilot"]',
    icon: 'copilot',
    titleKey: 'tour.brief.copilot.title',
    titleFallback: 'Copiloto Neural Global',
    descKey: 'tour.brief.copilot.desc',
    descFallback: 'Converse com seu tutor IA a qualquer momento, use voz, anexe notas (@nota) e salve sínteses no Vault.',
    tipKey: 'tour.brief.copilot.tip',
    tipFallback: 'Atalho rápido: Ctrl+J',
  },
  {
    id: 'brief-settings',
    tab: 'dashboard',
    target: '[data-tour="nav-settings"]',
    icon: 'settings',
    titleKey: 'tour.brief.settings.title',
    titleFallback: 'Configurações & Tour Completo',
    descKey: 'tour.brief.settings.desc',
    descFallback: 'Esqueceu alguma função? Em Configurações você pode rever este guia ou fazer o Tour Completo passo a passo.',
    tipKey: 'tour.brief.settings.tip',
    tipFallback: 'Guia completo sempre disponível em Configurações',
  },
];

export const FULL_TOUR_STEPS = [
  {
    id: 'full-dashboard',
    tab: 'dashboard',
    target: '[data-tour="nav-dashboard"]',
    icon: 'dashboard',
    titleKey: 'tour.full.dashboard.title',
    titleFallback: '1. Dashboard — Central de Telemetria',
    descKey: 'tour.full.dashboard.desc',
    descFallback: 'Acompanhe sessões do dia, flashcards pendentes e a seção colapsável de Consistência Anual & Metas.',
    tipKey: 'tour.full.dashboard.tip',
    tipFallback: 'Sempre acessível por Ctrl+1',
  },
  {
    id: 'full-notes',
    tab: 'notes',
    target: '[data-tour="nav-notes"]',
    icon: 'notes',
    titleKey: 'tour.full.notes.title',
    titleFallback: '2. Notas — Editor Rico & [[WikiLinks]]',
    descKey: 'tour.full.notes.desc',
    descFallback: 'Crie notas organizadas por matéria e digite [[ para ligar conceitos e alimentar automaticamente o Grafo.',
    tipKey: 'tour.full.notes.tip',
    tipFallback: 'Use Alt+N para criar uma nova nota rápido',
  },
  {
    id: 'full-flashcards',
    tab: 'flashcards',
    target: '[data-tour="nav-flashcards"]',
    icon: 'flashcards',
    titleKey: 'tour.full.flashcards.title',
    titleFallback: '3. Flashcards FSRS & Forja IA',
    descKey: 'tour.full.flashcards.desc',
    descFallback: 'Revise com algoritmo FSRS adaptativo, consulte o Banco de Cartões ou gere baralhos na aba Forja IA.',
    tipKey: 'tour.full.flashcards.tip',
    tipFallback: 'Sempre acessível por Ctrl+3',
  },
  {
    id: 'full-poemas',
    tab: 'poemas',
    target: '[data-tour="nav-poemas"]',
    icon: 'poemas',
    titleKey: 'tour.full.poemas.title',
    titleFallback: '4. Poemas & Treino de Recitação',
    descKey: 'tour.full.poemas.desc',
    descFallback: 'Memorize textos e poemas por estrofes com leitura guiada e acompanhamento de voz offline (Vosk).',
    tipKey: 'tour.full.poemas.tip',
    tipFallback: 'Ideal para memorização literal e oratória',
  },
  {
    id: 'full-graph',
    tab: 'graph',
    target: '[data-tour="nav-graph"]',
    icon: 'graph',
    titleKey: 'tour.full.graph.title',
    titleFallback: '5. Grafo Neural Interativo',
    descKey: 'tour.full.graph.desc',
    descFallback: 'Filtre por matéria, busque nós centrais e clique em qualquer ponto para abrir a nota correspondente.',
    tipKey: 'tour.full.graph.tip',
    tipFallback: 'Sempre acessível por Ctrl+4',
  },
  {
    id: 'full-pomodoro',
    tab: 'dashboard',
    target: '[data-tour="header-pomodoro"]',
    icon: 'pomodoro',
    titleKey: 'tour.full.pomodoro.title',
    titleFallback: '6. Timer Pomodoro Global',
    descKey: 'tour.full.pomodoro.desc',
    descFallback: 'Inicie blocos de foco de qualquer tela pela Topbar e ganhe XP ao concluir sessões de estudo.',
    tipKey: 'tour.full.pomodoro.tip',
    tipFallback: 'Funciona em segundo plano enquanto você estuda',
  },
  {
    id: 'full-copilot',
    tab: 'dashboard',
    target: '[data-tour="header-copilot"]',
    icon: 'copilot',
    titleKey: 'tour.full.copilot.title',
    titleFallback: '7. Copiloto Neural (Modo Assistente & Socrático)',
    descKey: 'tour.full.copilot.desc',
    descFallback: 'Alterne entre Assistente RAG e Tutor Socrático, anexe múltiplas notas com @nota e exporte conversas para o Vault.',
    tipKey: 'tour.full.copilot.tip',
    tipFallback: 'Abra ou feche de qualquer tela com Ctrl+J',
  },
  {
    id: 'full-theme',
    tab: 'dashboard',
    target: '[data-tour="header-theme"]',
    icon: 'theme',
    titleKey: 'tour.full.theme.title',
    titleFallback: '8. Tema Papel & Café / Café Torrado',
    descKey: 'tour.full.theme.desc',
    descFallback: 'Alterne instantaneamente entre o modo diurno editorial e o modo noturno de alto conforto visual.',
    tipKey: 'tour.full.theme.tip',
    tipFallback: 'Disponível na Topbar e em Configurações',
  },
  {
    id: 'full-kora',
    tab: 'dashboard',
    target: '[data-tour="sidebar-kora"]',
    icon: 'kora',
    titleKey: 'tour.full.kora.title',
    titleFallback: '9. Kora & Evolução (XP)',
    descKey: 'tour.full.kora.desc',
    descFallback: 'Sua companheira de estudos reage ao ritmo de revisões, pomodoros concluídos e ofensiva diária.',
    tipKey: 'tour.full.kora.tip',
    tipFallback: 'Clique no card da Kora na barra lateral para ver detalhes',
  },
  {
    id: 'full-settings-basic',
    tab: 'settings',
    target: '[data-tour="settings-tour-card"]',
    icon: 'settings',
    titleKey: 'tour.full.settingsBasic.title',
    titleFallback: '10. Preferências & Tours Sob Demanda',
    descKey: 'tour.full.settingsBasic.desc',
    descFallback: 'Aqui você ajusta nome, idioma, lembretes, animação do chat e pode reiniciar o Tour Breve ou Completo quando quiser.',
    tipKey: 'tour.full.settingsBasic.tip',
    tipFallback: 'Tudo organizado em um só lugar',
  },
  {
    id: 'full-settings-advanced',
    tab: 'settings',
    target: '[data-tour="open-advanced-settings"]',
    icon: 'advanced',
    titleKey: 'tour.full.settingsAdvanced.title',
    titleFallback: '11. Configurações Avançadas (IA, FSRS & Backup)',
    descKey: 'tour.full.settingsAdvanced.desc',
    descFallback: 'Configure provedor IA (GGUF local ou API HTTP), parâmetros FSRS, backup cifrado por senha e diagnóstico do app.',
    tipKey: 'tour.full.settingsAdvanced.tip',
    tipFallback: 'Pronto! Você já domina todo o NexoMente.',
  },
];

export function getTourSteps(mode = 'brief') {
  return mode === 'full' ? FULL_TOUR_STEPS : BRIEF_TOUR_STEPS;
}

function rectsOverlap(a, b, gap = 0) {
  return !(
    a.right + gap <= b.left ||
    a.left >= b.right + gap ||
    a.bottom + gap <= b.top ||
    a.top >= b.bottom + gap
  );
}

/**
 * Calcula posição do card de tour evitando sobreposição com targetRect e bordas da viewport.
 */
export function computeTooltipPosition(
  targetRect,
  viewport = { width: 1280, height: 800 },
  tooltipSize = { width: 340, height: 220 },
  margin = 16,
  gap = 14
) {
  const vw = Math.max(320, viewport?.width || 1280);
  const vh = Math.max(320, viewport?.height || 800);
  const cardW = Math.min(tooltipSize?.width || 340, vw - margin * 2);
  const cardH = Math.min(tooltipSize?.height || 220, vh - margin * 2);

  const centeredPos = {
    centered: true,
    placement: 'center',
    top: Math.max(margin, Math.round((vh - cardH) / 2)),
    left: Math.max(margin, Math.round((vw - cardW) / 2)),
    width: cardW,
  };

  if (
    !targetRect ||
    !Number.isFinite(targetRect.width) ||
    !Number.isFinite(targetRect.height) ||
    targetRect.width <= 0 ||
    targetRect.height <= 0
  ) {
    return centeredPos;
  }

  const clampX = (x) => Math.max(margin, Math.min(vw - cardW - margin, Math.round(x)));
  const clampY = (y) => Math.max(margin, Math.min(vh - cardH - margin, Math.round(y)));

  const targetCenterX = targetRect.left + targetRect.width / 2;
  const targetCenterY = targetRect.top + targetRect.height / 2;

  const candidates = [
    {
      placement: 'right',
      left: Math.round(targetRect.right + gap),
      top: clampY(targetCenterY - cardH / 2),
    },
    {
      placement: 'bottom',
      left: clampX(targetCenterX - cardW / 2),
      top: Math.round(targetRect.bottom + gap),
    },
    {
      placement: 'left',
      left: Math.round(targetRect.left - cardW - gap),
      top: clampY(targetCenterY - cardH / 2),
    },
    {
      placement: 'top',
      left: clampX(targetCenterX - cardW / 2),
      top: Math.round(targetRect.top - cardH - gap),
    },
  ];

  for (const cand of candidates) {
    const insideViewport =
      cand.left >= margin &&
      cand.top >= margin &&
      cand.left + cardW <= vw - margin &&
      cand.top + cardH <= vh - margin;

    if (!insideViewport) continue;

    const candBox = {
      left: cand.left,
      top: cand.top,
      right: cand.left + cardW,
      bottom: cand.top + cardH,
    };

    if (!rectsOverlap(candBox, targetRect, Math.max(4, Math.floor(gap / 2)))) {
      return {
        centered: false,
        placement: cand.placement,
        top: cand.top,
        left: cand.left,
        width: cardW,
      };
    }
  }

  return centeredPos;
}
