import { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { useUIStore } from '../store/useUIStore';
import { useDBStore } from '../store/useDBStore';
import { useNotes } from '../hooks/useNotes';
import { useTranslation } from '../lib/i18n';
import cytoscape from 'cytoscape';
import {
  Compass,
  GitBranch,
  ZoomIn,
  ZoomOut,
  Maximize2,
  Filter,
  Search,
  ExternalLink,
  Sparkles,
  Link2,
} from 'lucide-react';
import toast from 'react-hot-toast';
import CosmicGraphCanvas from '../components/graph/CosmicGraphCanvas';
import { safeDestroyCy, isCyDestroyed } from '../components/graph/cyLifecycle';

// 1. Utilitário de leitura das variáveis de design tokens do tema
const cssVar = (n, fallback = '') => {
  if (typeof document === 'undefined') return fallback;
  return getComputedStyle(document.documentElement).getPropertyValue(n).trim() || fallback;
};

// 2. Estilo do Cytoscape refinado (Obsidian Style)
export const graphStyle = () => [
  {
    selector: 'node',
    style: {
      'background-color': cssVar('--nx-text', '#2E2722'),
      'background-opacity': 0.6,
      // Tamanho cresce com o número de conexões (como no Obsidian)
      width: 'mapData(degree, 0, 12, 10, 28)',
      height: 'mapData(degree, 0, 12, 10, 28)',
      label: 'data(label)',
      'font-family': 'Plus Jakarta Sans, sans-serif',
      'font-size': 10,
      'font-weight': '600',
      color: cssVar('--nx-text', '#2E2722'),
      'text-valign': 'bottom',
      'text-margin-y': 5,
      'text-opacity': 0, // Rótulo oculto por padrão (aparece com zoom, hover ou seleção)
      'text-wrap': 'ellipsis',
      'text-max-width': 110,
      'border-width': 0,
      'transition-property': 'background-color, background-opacity, opacity, width, height, border-width, border-color',
      'transition-duration': '0.18s',
    },
  },
  // Rótulos visíveis por zoom, hover ou seleção
  {
    selector: 'node.show-label',
    style: {
      'text-opacity': 0.88,
    },
  },
  // Nó selecionado
  {
    selector: 'node:selected',
    style: {
      'background-color': cssVar('--nx-primary', '#B85D43'),
      'background-opacity': 1,
      'border-width': 3,
      'border-color': cssVar('--nx-primary', '#B85D43'),
      'border-opacity': 0.45,
      'text-opacity': 1,
    },
  },

  // Cores por tipo de nota (sincronizadas com o design system Vanilla/Roasted)
  { selector: 'node[tipo="nota"]', style: { 'background-color': cssVar('--nx-primary', '#B85D43') } },
  { selector: 'node[tipo="livro"]', style: { 'background-color': cssVar('--nx-secondary', '#5A7D68') } },
  { selector: 'node[tipo="ideia"]', style: { 'background-color': cssVar('--nx-accent', '#B8832E') } },
  { selector: 'node[tipo="estudo"]', style: { 'background-color': '#4A6B82' } },
  { selector: 'node[tipo="biblia"]', style: { 'background-color': '#825E3B' } },
  { selector: 'node[tipo="diario"]', style: { 'background-color': '#8C6D58' } },
  { selector: 'node[tipo="lembrete"]', style: { 'background-color': '#A64B38' } },

  // Nós Fantasmas (Obsidian Ghost Nodes: links [[WikiLink]] cuja nota ainda não foi criada)
  {
    selector: 'node[?ghost]',
    style: {
      'background-color': cssVar('--nx-dim', '#5C5144'),
      'background-opacity': 0.22,
      'border-width': 1.5,
      'border-style': 'dashed',
      'border-color': cssVar('--nx-border', '#D2C5B0'),
      opacity: 0.55,
    },
  },

  // Arestas leves e curvas estilo Obsidian
  {
    selector: 'edge',
    style: {
      width: 1,
      'line-color': cssVar('--nx-border', '#D2C5B0'),
      'line-opacity': 0.72,
      'curve-style': 'bezier',
      'control-point-step-size': 28,
      'transition-property': 'line-color, width, line-opacity',
      'transition-duration': '0.15s',
    },
  },
  {
    selector: 'edge[tipo="wikilink"]',
    style: {
      width: 1.4,
      'line-color': cssVar('--nx-primary', '#B85D43'),
      'line-opacity': 0.85,
    },
  },
  {
    selector: 'edge[tipo="tag"]',
    style: {
      width: 0.8,
      'line-color': cssVar('--nx-border', '#D2C5B0'),
      'line-opacity': 0.45,
    },
  },

  // Foco & Destaque (Dimming interativo)
  { selector: '.dim', style: { opacity: 0.12 } },
  {
    selector: 'edge.hl',
    style: {
      'line-color': cssVar('--nx-primary', '#B85D43'),
      width: 1.8,
      'line-opacity': 1,
    },
  },
  {
    selector: 'node.hl',
    style: {
      'background-opacity': 1,
      'text-opacity': 1,
    },
  },
];

// 3. Layout de Forças COSE afinado estilo galáxias do Obsidian (sempre centralizado no viewport)
export const forceLayout = (animate = true, shouldFit = true) => ({
  name: 'cose',
  animate: animate ? 'end' : false,
  animationDuration: 500,
  randomize: false,
  fit: shouldFit,
  padding: 56,
  nodeRepulsion: () => 9500,
  idealEdgeLength: () => 110,
  edgeElasticity: () => 60,
  gravity: 0.9,
  gravityRange: 3.8,
  numIter: 1000,
  componentSpacing: 80,
  coolingFactor: 0.95,
});

// 4. Aplicação do cálculo do grau dos nós
export function applyDegrees(cy) {
  if (!cy) return;
  cy.nodes().forEach((n) => {
    n.data('degree', n.degree());
  });
}

// 5. Interações estilo Obsidian (hover focado, rótulos adaptativos por zoom, física no drag)
/**
 * Destrói uma instância Cytoscape com segurança (ver cyLifecycle.js).
 */
export { safeDestroyCy };

export function wireGraphInteractions(cy, layoutRef = null) {
  if (!cy) return;

  const updateLabels = () => {
    if (isCyDestroyed(cy)) return;
    cy.nodes().toggleClass('show-label', cy.zoom() > 1.25);
  };

  cy.on('mouseover', 'node', (e) => {
    if (isCyDestroyed(cy)) return;
    const n = e.target;
    const hood = n.closedNeighborhood();
    cy.elements().addClass('dim');
    hood.removeClass('dim');
    hood.nodes().addClass('hl show-label');
    hood.edges().addClass('hl');
    if (cy.container()) cy.container().style.cursor = 'pointer';
  });

  cy.on('mouseout', 'node', () => {
    if (isCyDestroyed(cy)) return;
    cy.elements().removeClass('dim hl');
    updateLabels();
    if (cy.container()) cy.container().style.cursor = 'default';
  });

  cy.on('zoom', updateLabels);
  updateLabels();

  cy.on('dragfree', 'node', () => {
    if (isCyDestroyed(cy)) return;
    const dragLayout = cy.layout(forceLayout(false, false));
    if (layoutRef && typeof layoutRef === 'object') {
      layoutRef.current = dragLayout;
    }
    dragLayout.run();
  });
}

const tipoCores = {
  nota: '#B85D43',
  livro: '#5A7D68',
  ideia: '#B8832E',
  diario: '#8C6D58',
  biblia: '#825E3B',
  estudo: '#4A6B82',
  lembrete: '#A64B38',
};

export default function Graph() {
  const dbVersion = useDBStore((s) => s.version);
  const dbNotasRepo = useDBStore((s) => s.Notas);
  const db = useDBStore((s) => s.db);
  const dbLoading = useDBStore((s) => s.loading);
  const { notas: summaryNotas } = useNotes();

  // Usa notas completas (getAll) para extrair todos os [[WikiLinks]] apenas quando version muda
  const notas = useMemo(() => {
    if (dbNotasRepo && !dbLoading && db && typeof dbNotasRepo.getAll === 'function') {
      void dbVersion;
      return dbNotasRepo.getAll() || [];
    }
    return summaryNotas || [];
  }, [dbNotasRepo, dbLoading, db, dbVersion, summaryNotas]);

  const { t } = useTranslation();
  const setActiveTab = useUIStore((s) => s.setActiveTab);
  const setPendingNoteAction = useUIStore((s) => s.setPendingNoteAction);

  const containerRef = useRef(null);
  const cyRef = useRef(null);
  const layoutRunRef = useRef(null);
  const cosmicRef = useRef(null);
  const [notaSelecionada, setNotaSelecionada] = useState(null);
  const [layout, setLayout] = useState('cose');
  const [buscaNo, setBuscaNo] = useState('');
  const [clusterAtivo, setClusterAtivo] = useState('todos');
  const [viewEngine, setViewEngine] = useState(() => {
    return localStorage.getItem('nexomente_graph_view_engine') || 'cosmic';
  });
  const [filtros, setFiltros] = useState({
    nota: true,
    livro: true,
    ideia: true,
    diario: true,
    biblia: true,
    estudo: true,
  });

  const handleToggleEngine = (newEngine) => {
    setViewEngine(newEngine);
    localStorage.setItem('nexomente_graph_view_engine', newEngine);
    if (newEngine === 'cosmic' && cyRef.current) {
      safeDestroyCy(cyRef.current, layoutRunRef.current);
      layoutRunRef.current = null;
      cyRef.current = null;
    }
  };

  // Extração robusta de [[WikiLinks]] (captura [[Nota]], [[Nota|alias]] e [[Nota#seção]])
  const extrairLinks = useCallback((conteudo) => {
    if (!conteudo) return [];
    const regex = /\[\[([^\]|#]+)(?:[|#][^\]]*)?\]\]/g;
    const links = [];
    let match;
    while ((match = regex.exec(conteudo)) !== null) {
      const linkLimpo = match[1]?.trim();
      if (linkLimpo && !links.includes(linkLimpo)) {
        links.push(linkLimpo);
      }
    }
    return links;
  }, []);

  const extrairTags = useCallback((nota) => {
    let parsed = [];
    if (Array.isArray(nota?.tags)) {
      parsed = nota.tags;
    } else if (nota?.tags) {
      try {
        const res = JSON.parse(nota.tags || '[]');
        if (Array.isArray(res)) parsed = res;
      } catch {
        parsed = [];
      }
    }

    const bodyText = typeof nota?.conteudo === 'string' ? nota.conteudo : '';
    const inlineMatches = [];
    if (bodyText) {
      const regex = /(?:^|\s)#([a-zA-Z\u00C0-\u017F][a-zA-Z0-9_\-\u00C0-\u017F]{1,29})\b/g;
      let m;
      while ((m = regex.exec(bodyText)) !== null) {
        inlineMatches.push(m[1].toLowerCase());
      }
    }

    return Array.from(new Set([...parsed, ...inlineMatches].filter(Boolean)));
  }, []);

  // Memoização estrita dos nós e arestas compartilhados por ambos os motores
  const { graphNodes, graphEdges, elementos, totalArestasCount } = useMemo(() => {
    const elems = [];
    const gNodes = [];
    const gEdges = [];
    let arestasCount = 0;
    const ghostMap = new Map();

    // 1. Adiciona nós existentes do Vault
    notas.forEach((nota) => {
      if (filtros[nota.tipo] === false) return;
      const tags = extrairTags(nota);
      const isSocratic = Boolean(
        tags.some((t) => typeof t === 'string' && /socrat/i.test(t)) ||
        (nota.tipo && /socrat/i.test(nota.tipo)) ||
        (nota.titulo && /socrát|socratic/i.test(nota.titulo))
      );

      const nodeData = {
        id: nota.id,
        label: nota.titulo || 'Sem título',
        tipo: nota.tipo || 'nota',
        materia: nota.materia || '',
        ghost: false,
        conteudo: nota.conteudo,
        tags,
        isSocratic,
      };

      elems.push({ data: nodeData });
      gNodes.push(nodeData);
    });

    // 2. Conexões semânticas por Tags compartilhadas
    const tagsMap = {};
    notas.forEach((nota) => {
      if (filtros[nota.tipo] === false) return;
      const tags = extrairTags(nota);
      tags.forEach((tag) => {
        if (!tagsMap[tag]) tagsMap[tag] = [];
        tagsMap[tag].push(nota.id);
      });
    });

    Object.values(tagsMap).forEach((notaIds) => {
      if (notaIds.length > 1) {
        for (let i = 0; i < notaIds.length - 1; i++) {
          const edgeId = `edge_tag_${notaIds[i]}_${notaIds[i + 1]}`;
          const edgeData = {
            id: edgeId,
            source: notaIds[i],
            target: notaIds[i + 1],
            tipo: 'tag',
          };
          elems.push({ data: edgeData });
          gEdges.push(edgeData);
          arestasCount++;
        }
      }
    });

    // 3. Conexões diretas por [[WikiLinks]] + Resolução de Nós Fantasmas (Obsidian)
    notas.forEach((nota) => {
      if (filtros[nota.tipo] === false) return;
      const links = extrairLinks(nota.conteudo);

      links.forEach((linkTexto) => {
        const linkLower = linkTexto.toLowerCase();

        // Resolução case-insensitive e com trim
        const notaDestino = notas.find(
          (n) => (n.titulo || '').trim().toLowerCase() === linkLower
        );

        if (notaDestino) {
          if (notaDestino.id !== nota.id && filtros[notaDestino.tipo] !== false) {
            const edgeId = `edge_wl_${nota.id}_${notaDestino.id}`;
            const edgeData = {
              id: edgeId,
              source: nota.id,
              target: notaDestino.id,
              tipo: 'wikilink',
            };
            elems.push({ data: edgeData });
            gEdges.push(edgeData);
            arestasCount++;
          }
        } else {
          // Nó fantasma (link referenciado sem nota criada no Vault)
          const ghostId = `ghost_${linkLower.replace(/\s+/g, '_')}`;
          if (!ghostMap.has(ghostId)) {
            ghostMap.set(ghostId, true);
            const ghostNodeData = {
              id: ghostId,
              label: linkTexto,
              tipo: 'fantasma',
              ghost: true,
              conteudo: '',
              tags: [],
              isSocratic: false,
            };
            elems.push({ data: ghostNodeData });
            gNodes.push(ghostNodeData);
          }
          const edgeId = `edge_ghost_${nota.id}_${ghostId}`;
          const edgeData = {
            id: edgeId,
            source: nota.id,
            target: ghostId,
            tipo: 'wikilink',
          };
          elems.push({ data: edgeData });
          gEdges.push(edgeData);
          arestasCount++;
        }
      });
    });

    return {
      graphNodes: gNodes,
      graphEdges: gEdges,
      elementos: elems,
      totalArestasCount: arestasCount,
    };
  }, [notas, filtros, extrairLinks, extrairTags]);

  const totalArestas = totalArestasCount;

  // Montagem e inicialização do Grafo Cytoscape (somente ativo sob o motor clássico)
  useEffect(() => {
    if (viewEngine !== 'cytoscape') {
      if (cyRef.current) {
        safeDestroyCy(cyRef.current, layoutRunRef.current);
        layoutRunRef.current = null;
        cyRef.current = null;
      }
      return;
    }

    if (!containerRef.current || notas.length === 0) return;

    if (cyRef.current) {
      safeDestroyCy(cyRef.current, layoutRunRef.current);
      layoutRunRef.current = null;
    }

    const cy = cytoscape({
      container: containerRef.current,
      elements: elementos,
      style: graphStyle(),
      minZoom: 0.3,
      maxZoom: 3,
      wheelSensitivity: 0.25,
    });

    cyRef.current = cy;

    // Ordem de montagem estrita
    applyDegrees(cy);
    const activeLayout = layout === 'cose'
      ? cy.layout(forceLayout(true, true))
      : cy.layout({ name: layout, animate: true, animationDuration: 500, fit: true, padding: 48 });
    layoutRunRef.current = activeLayout;
    activeLayout.run();
    wireGraphInteractions(cy, layoutRunRef);

    // Garante que, ao terminar o layout físico, todos os clusters fiquem perfeitamente centralizados
    cy.on('layoutstop', () => {
      if (typeof cy.destroyed === 'function' && cy.destroyed()) return;
      cy.animate({
        fit: { padding: 48 },
        duration: 300,
      });
    });

    // Observer para atualizar cores do grafo quando alternar entre Vanilla e Roasted
    const themeObserver = new MutationObserver(() => {
      if (typeof cy.destroyed === 'function' && cy.destroyed()) return;
      cy.style(graphStyle());
    });
    themeObserver.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['data-theme', 'class'],
    });

    // ResizeObserver: Garante que os clusters permaneçam centralizados caso a tela ou painel mude de tamanho
    const resizeObserver = new ResizeObserver(() => {
      const current = cyRef.current;
      if (current && !(typeof current.destroyed === 'function' && current.destroyed())) {
        current.resize();
        current.fit(undefined, 48);
      }
    });

    if (containerRef.current) {
      resizeObserver.observe(containerRef.current);
    }

    // Seleção de nós
    cy.on('tap', 'node', (evt) => {
      const node = evt.target;
      const data = node.data();
      if (data.ghost) {
        setNotaSelecionada({
          id: null,
          titulo: data.label,
          tipo: 'fantasma',
          ghost: true,
          conteudo: `Esta nota foi mencionada via [[${data.label}]], mas ainda não existe no seu Vault. Clique em "+ Criar Nota" para materializá-la.`,
          tags: [],
        });
      } else {
        const nota = notas.find((n) => n.id === node.id());
        if (nota) setNotaSelecionada(nota);
      }
    });

    cy.on('tap', (evt) => {
      if (evt.target === cy) {
        setNotaSelecionada(null);
      }
    });

    return () => {
      themeObserver.disconnect();
      resizeObserver.disconnect();
      if (cyRef.current) {
        safeDestroyCy(cyRef.current, layoutRunRef.current);
        layoutRunRef.current = null;
        cyRef.current = null;
      }
    };
  }, [viewEngine, notas, filtros, layout, elementos]);

  const zoomIn = () => {
    if (viewEngine === 'cosmic') {
      cosmicRef.current?.zoomIn();
    } else if (!isCyDestroyed(cyRef.current)) {
      cyRef.current.zoom(cyRef.current.zoom() * 1.25);
    }
  };

  const zoomOut = () => {
    if (viewEngine === 'cosmic') {
      cosmicRef.current?.zoomOut();
    } else if (!isCyDestroyed(cyRef.current)) {
      cyRef.current.zoom(cyRef.current.zoom() / 1.25);
    }
  };

  const reset = () => {
    if (viewEngine === 'cosmic') {
      cosmicRef.current?.reset();
    } else if (!isCyDestroyed(cyRef.current)) {
      cyRef.current.fit(undefined, 48);
      cyRef.current.center();
    }
  };

  const handleBuscarNo = (termo) => {
    setBuscaNo(termo);
    if (!termo.trim()) return;

    const lower = termo.toLowerCase();

    if (viewEngine === 'cytoscape' && !isCyDestroyed(cyRef.current)) {
      const targetNode = cyRef.current.nodes().find((node) =>
        node.data('label')?.toLowerCase().includes(lower)
      );

      if (targetNode) {
        cyRef.current.nodes().unselect();
        targetNode.select();
        cyRef.current.animate({
          center: { eles: targetNode },
          zoom: 1.5,
          duration: 400,
        });
        const data = targetNode.data();
        if (data.ghost) {
          setNotaSelecionada({
            id: null,
            titulo: data.label,
            tipo: 'fantasma',
            ghost: true,
            conteudo: `Esta nota foi mencionada via [[${data.label}]], mas ainda não existe no seu Vault. Clique em "+ Criar Nota" para materializá-la.`,
            tags: [],
          });
        } else {
          const nota = notas.find((n) => n.id === targetNode.id());
          if (nota) setNotaSelecionada(nota);
        }
      }
    } else if (viewEngine === 'cosmic') {
      const matching = graphNodes.find((n) => n.label.toLowerCase().includes(lower));
      if (matching) {
        if (matching.ghost) {
          setNotaSelecionada({
            id: null,
            titulo: matching.label,
            tipo: 'fantasma',
            ghost: true,
            conteudo: `Esta nota foi mencionada via [[${matching.label}]], mas ainda não existe no seu Vault. Clique em "+ Criar Nota" para materializá-la.`,
            tags: [],
          });
        } else {
          const nota = notas.find((n) => n.id === matching.id);
          if (nota) {
            setNotaSelecionada(nota);
            cosmicRef.current?.focusNode?.(nota.id);
          }
        }
      }
    }
  };

  const abrirNoEditor = (nota) => {
    if (!nota || !nota.id || nota.ghost) {
      setPendingNoteAction({ action: 'create', title: nota?.titulo || '' });
      setActiveTab('notes');
      return;
    }
    setPendingNoteAction({ noteId: nota.id });
    setActiveTab('notes');
  };

  const totalNotas = useMemo(() => {
    return notas.filter((n) => filtros[n.tipo] !== false).length;
  }, [notas, filtros]);

  const clustersDisponiveis = useMemo(() => {
    const counts = new Map();
    graphNodes.forEach((n) => {
      if (n.ghost) return;
      const tags = Array.isArray(n.tags) ? n.tags : [];
      const fallbackTag = tags.length > 1 && String(tags[0]).toLowerCase() === 'filosofia'
        ? tags[1]
        : tags[0];
      const cl = n.materia || fallbackTag || n.tipo;
      if (cl) counts.set(cl, (counts.get(cl) || 0) + 1);
    });
    return Array.from(counts.entries())
      .map(([id, count]) => ({ id, label: `${id} (${count})` }))
      .slice(0, 6);
  }, [graphNodes]);

  const noInspecionado = notaSelecionada || notas[0] || null;
  const backlinksExtraidos = useMemo(() => {
    if (!noInspecionado) return [];
    return extrairLinks(noInspecionado.conteudo);
  }, [noInspecionado, extrairLinks]);

  const incomingLinks = useMemo(() => {
    if (!noInspecionado?.titulo) return [];
    const targetLower = noInspecionado.titulo.trim().toLowerCase();
    return notas
      .filter((n) => {
        if (n.id === noInspecionado.id) return false;
        return extrairLinks(n.conteudo).some((l) => l.toLowerCase() === targetLower);
      })
      .map((n) => ({ id: n.id, titulo: n.titulo }));
  }, [noInspecionado, notas, extrairLinks]);

  const totalSinapsesNo = backlinksExtraidos.length + incomingLinks.length;

  const tagsInspecionadas = useMemo(() => {
    if (!noInspecionado) return [];
    return extrairTags(noInspecionado);
  }, [noInspecionado, extrairTags]);

  const selecionarEFecharFoco = (notaAlvo) => {
    if (!notaAlvo) return;
    setNotaSelecionada(notaAlvo);
    if (viewEngine === 'cosmic') {
      cosmicRef.current?.focusNode?.(notaAlvo.id);
    }
  };

  return (
    <div className="h-full flex flex-col bg-nx-void text-nx-bright font-ui p-3 sm:p-5 gap-4 overflow-auto pb-24 lg:pb-5">
      {/* Layout Principal Amplo (8/4 cols em xl, 9/3 em 2xl) */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 flex-1 min-h-[560px]">
        {/* Canvas Interativo do Atlas de Conhecimento com Controles Editoriais Flutuantes */}
        <div className="xl:col-span-8 2xl:col-span-9 nx-card bg-nx-depth border-nx-border relative flex flex-col overflow-hidden min-h-[520px]">
          {/* Ilha Superior Flutuante (Papel & Café / Café Torrado) */}
          <div className="absolute top-3 left-3 right-3 z-20 flex flex-wrap items-center justify-between gap-2 pointer-events-none">
            {/* Esquerda: Motor + Agrupamentos */}
            <div className="flex flex-wrap items-center gap-1.5 pointer-events-auto">
              <div className="flex items-center bg-nx-surface border border-nx-border rounded-xl p-0.5 shadow-sm">
                <button
                  type="button"
                  onClick={() => handleToggleEngine('cosmic')}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold flex items-center gap-1.5 transition-all cursor-pointer ${
                    viewEngine === 'cosmic'
                      ? 'bg-[var(--nx-primary)] text-[#FDFBF7] shadow-xs'
                      : 'text-nx-dim hover:text-nx-bright hover:bg-nx-overlay'
                  }`}
                  title="Visualizador Atlas 2D Canvas (LearnHarness)"
                >
                  <Compass size={12} />
                  <span className="hidden sm:inline">Atlas</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleToggleEngine('cytoscape')}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold flex items-center gap-1.5 transition-all cursor-pointer ${
                    viewEngine === 'cytoscape'
                      ? 'bg-[var(--nx-primary)] text-[#FDFBF7] shadow-xs'
                      : 'text-nx-dim hover:text-nx-bright hover:bg-nx-overlay'
                  }`}
                  title="Visualizador Clássico (Cytoscape)"
                >
                  <GitBranch size={12} />
                  <span className="hidden sm:inline">Clássico</span>
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-1 bg-nx-surface border border-nx-border rounded-xl px-1.5 py-1 shadow-sm max-w-full overflow-x-auto scrollbar-none">
                <button
                  type="button"
                  onClick={() => setClusterAtivo('todos')}
                  className={`px-2.5 py-0.5 rounded-lg text-[10.5px] font-semibold transition-all cursor-pointer shrink-0 ${
                    clusterAtivo === 'todos'
                      ? 'bg-[var(--nx-primary)] text-[#FDFBF7]'
                      : 'text-nx-dim hover:text-nx-bright hover:bg-nx-overlay'
                  }`}
                >
                  {t('graph.all_clusters')} ({totalNotas})
                </button>
                {clustersDisponiveis.map((cl) => (
                  <button
                    key={cl.id}
                    type="button"
                    onClick={() => setClusterAtivo(cl.id)}
                    className={`px-2 py-0.5 rounded-lg text-[10.5px] font-medium transition-all cursor-pointer shrink-0 ${
                      clusterAtivo === cl.id
                        ? 'bg-[var(--nx-accent)] text-[#FDFBF7]'
                        : 'text-nx-dim hover:text-nx-bright hover:bg-nx-overlay'
                    }`}
                  >
                    {cl.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Direita: Busca + Tipos */}
            <div className="flex flex-wrap items-center gap-1.5 pointer-events-auto">
              <div className="relative">
                <Search size={13} className="absolute left-2.5 top-2 text-nx-dim" />
                <input
                  type="text"
                  placeholder="Buscar nó..."
                  value={buscaNo}
                  onChange={(e) => handleBuscarNo(e.target.value)}
                  className="pl-7 pr-2.5 py-1.5 bg-nx-surface border border-nx-border rounded-xl text-[11px] text-nx-bright placeholder:text-nx-dim focus:outline-none focus:border-[var(--nx-primary)] w-32 md:w-44 shadow-sm"
                />
              </div>

              {viewEngine === 'cytoscape' && (
                <select
                  value={layout}
                  onChange={(e) => setLayout(e.target.value)}
                  aria-label="Layout do grafo"
                  className="px-2.5 py-1.5 bg-nx-surface border border-nx-border rounded-xl text-[11px] text-nx-bright focus:outline-none focus:border-[var(--nx-primary)] cursor-pointer shadow-sm"
                >
                  <option value="cose">COSE (Força)</option>
                  <option value="circle">Círculo</option>
                  <option value="grid">Grade</option>
                  <option value="concentric">Concêntrico</option>
                  <option value="breadthfirst">Hierarquia</option>
                </select>
              )}

              <div className="hidden md:flex items-center gap-1 bg-nx-surface border border-nx-border rounded-xl px-2 py-1 shadow-sm">
                <Filter size={11} className="text-nx-dim mr-0.5" />
                {Object.keys(filtros).map((tipo) => (
                  <button
                    key={tipo}
                    type="button"
                    onClick={() => setFiltros((f) => ({ ...f, [tipo]: !f[tipo] }))}
                    className={`px-1.5 py-0.5 rounded-md text-[10px] font-semibold flex items-center gap-1 border transition-all cursor-pointer ${
                      filtros[tipo]
                        ? 'bg-nx-depth border-nx-border text-nx-bright'
                        : 'bg-transparent border-transparent opacity-45 text-nx-dim hover:opacity-75'
                    }`}
                  >
                    <span
                      className="w-1.5 h-1.5 rounded-full shrink-0"
                      style={{ backgroundColor: tipoCores[tipo] || 'var(--nx-accent)' }}
                    />
                    <span>{tipo.charAt(0).toUpperCase() + tipo.slice(1)}</span>
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Motor de Renderização Principal */}
          {notas.length === 0 ? (
            <div className="flex-1 relative flex flex-col items-center justify-center bg-nx-depth/40 p-8 text-center">
              <div className="w-14 h-14 rounded-2xl bg-nx-depth border border-nx-border flex items-center justify-center mb-3 text-[var(--nx-accent)]">
                <GitBranch size={26} />
              </div>
              <h3 className="text-sm font-bold text-nx-bright mb-1 font-display">
                Seu Grafo Neural está vazio
              </h3>
              <p className="text-xs text-nx-dim max-w-sm mb-4">
                Crie notas no Vault e conecte conceitos usando <code className="text-[var(--nx-accent)] font-mono">[[WikiLinks]]</code> ou tags para visualizar suas sinapses aqui.
              </p>
              <button
                type="button"
                onClick={() => {
                  setPendingNoteAction({ action: 'create' });
                  setActiveTab('notes');
                }}
                className="px-4 py-2 rounded-xl nx-btn-primary text-xs font-bold transition-colors cursor-pointer"
              >
                + Criar Primeira Nota
              </button>
            </div>
          ) : viewEngine === 'cosmic' ? (
            <CosmicGraphCanvas
              ref={cosmicRef}
              nodes={graphNodes}
              edges={graphEdges}
              onSelectNode={(node) => {
                if (!node) {
                  setNotaSelecionada(null);
                  return;
                }
                if (node.ghost) {
                  setNotaSelecionada({
                    id: null,
                    titulo: node.label,
                    tipo: 'fantasma',
                    ghost: true,
                    conteudo: `Esta nota foi mencionada via [[${node.label}]], mas ainda não existe no seu Vault. Clique em "+ Criar Nota" para materializá-la.`,
                    tags: [],
                  });
                } else {
                  const found = notas.find((n) => n.id === node.id);
                  if (found) setNotaSelecionada(found);
                }
              }}
              selectedNodeId={notaSelecionada?.id}
              searchFilter={buscaNo}
              activeTag={clusterAtivo}
            />
          ) : (
            <div ref={containerRef} className="flex-1 nx-graph-canvas min-h-[480px] transition-colors" />
          )}

          {/* Ilha Inferior Esquerda: Telemetria Discreta */}
          <div className="absolute bottom-3 left-3 z-20 px-3 py-1.5 rounded-xl bg-nx-surface border border-nx-border text-[11px] font-mono text-nx-dim shadow-sm pointer-events-none flex items-center gap-2">
            <span className="text-nx-bright font-semibold">
              {totalNotas} nós • {totalArestas} conexões
            </span>
            <span className="text-nx-border hidden sm:inline">•</span>
            <span className="text-[var(--nx-primary)] hidden sm:inline">
              {viewEngine === 'cosmic' ? 'Passe o mouse para iluminar sinapses' : 'Cytoscape Clássico'}
            </span>
          </div>

          {/* Ilha Inferior Direita: Controles de Zoom */}
          <div className="absolute bottom-3 right-3 z-20 flex items-center gap-1 bg-nx-surface border border-nx-border rounded-xl p-1 shadow-sm">
            <button
              type="button"
              onClick={zoomIn}
              aria-label="Aumentar zoom"
              title="Aumentar zoom"
              className="p-1.5 rounded-lg text-nx-text hover:bg-nx-overlay hover:text-nx-bright transition-colors cursor-pointer"
            >
              <ZoomIn size={15} />
            </button>
            <button
              type="button"
              onClick={zoomOut}
              aria-label="Diminuir zoom"
              title="Diminuir zoom"
              className="p-1.5 rounded-lg text-nx-text hover:bg-nx-overlay hover:text-nx-bright transition-colors cursor-pointer"
            >
              <ZoomOut size={15} />
            </button>
            <button
              type="button"
              onClick={reset}
              aria-label="Centralizar visão"
              title="Ajustar visão ao grafo"
              className="px-2 py-1.5 rounded-lg text-[11px] font-medium text-nx-text hover:bg-nx-overlay hover:text-nx-bright flex items-center gap-1 transition-colors cursor-pointer"
            >
              <Maximize2 size={13} />
              <span className="hidden sm:inline">Ajustar</span>
            </button>
          </div>
        </div>

        {/* Coluna Direita (Inspetor Unificado Editorial) */}
        <aside className="xl:col-span-4 2xl:col-span-3 nx-sheet rounded-2xl p-5 flex flex-col justify-between gap-4">
          <div className="space-y-4 overflow-y-auto pr-0.5 scrollbar-thin">
            {/* Cabeçalho do Nó */}
            <div className="flex items-start justify-between gap-3 pb-3 border-b border-nx-border">
              <div className="min-w-0">
                <div className="flex items-center gap-2 mb-1.5">
                  <span
                    className={`inline-block px-2 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wider border ${
                      noInspecionado?.ghost
                        ? 'bg-nx-depth text-nx-dim border-nx-border border-dashed'
                        : 'bg-[var(--nx-accent)]/15 text-[var(--nx-accent)] border-[var(--nx-accent)]/30'
                    }`}
                  >
                    {noInspecionado?.ghost ? 'Nó Fantasma' : t('graph.selected_node')}
                  </span>
                  <span className="text-[10px] font-mono text-nx-dim">
                    {totalSinapsesNo} sinapses
                  </span>
                </div>
                <h2 className="text-lg font-bold text-nx-bright font-display leading-snug">
                  {noInspecionado ? noInspecionado.titulo || 'Sem título' : 'Nenhum nó selecionado'}
                </h2>
                {noInspecionado?.materia && (
                  <p className="text-[11px] text-nx-dim mt-0.5">{noInspecionado.materia}</p>
                )}
              </div>

              <button
                type="button"
                onClick={() => abrirNoEditor(noInspecionado)}
                className="px-3 py-1.5 rounded-xl nx-btn-primary text-xs font-bold flex items-center gap-1.5 cursor-pointer shrink-0"
              >
                <ExternalLink size={13} />
                <span>{noInspecionado?.ghost ? '+ Criar' : noInspecionado ? t('graph.open_note') : '+ Nota'}</span>
              </button>
            </div>

            {/* Resumo textual limpo */}
            <p className="text-xs text-nx-dim leading-relaxed line-clamp-4 font-display">
              {noInspecionado
                ? (noInspecionado.conteudo || '').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim().substring(0, 260) || 'Nota sem conteúdo textual.'
                : 'Selecione uma nota no grafo para inspecionar seu resumo e conexões.'}
            </p>

            {/* Citações diretas (Saída) */}
            <div>
              <p className="text-[10px] font-bold uppercase tracking-wider text-nx-dim mb-2 flex items-center gap-1">
                <Link2 size={11} />
                <span>Citações diretas ({backlinksExtraidos.length})</span>
              </p>
              {backlinksExtraidos.length === 0 ? (
                <p className="text-[11px] text-nx-dim italic">Nenhum [[WikiLink]] de saída nesta nota.</p>
              ) : (
                <div className="flex flex-wrap gap-1.5">
                  {backlinksExtraidos.map((link) => (
                    <button
                      key={link}
                      type="button"
                      onClick={() => {
                        const linkLower = link.toLowerCase();
                        const encontrada = notas.find(
                          (n) => (n.titulo || '').trim().toLowerCase() === linkLower
                        );
                        if (encontrada) {
                          selecionarEFecharFoco(encontrada);
                        } else {
                          toast(`WikiLink [[${link}]] ainda não possui nota criada`, { icon: '🔗' });
                        }
                      }}
                      className="px-2.5 py-1 rounded-lg bg-nx-depth hover:bg-nx-overlay border border-nx-border text-[var(--nx-accent)] text-[11px] font-mono transition-colors cursor-pointer"
                    >
                      [[{link}]]
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Referenciado por (Entrada) */}
            <div>
              <p className="text-[10px] font-bold uppercase tracking-wider text-nx-dim mb-2 flex items-center gap-1">
                <GitBranch size={11} />
                <span>Referenciado por ({incomingLinks.length})</span>
              </p>
              {incomingLinks.length === 0 ? (
                <p className="text-[11px] text-nx-dim italic">Nenhuma outra nota aponta para este nó ainda.</p>
              ) : (
                <div className="flex flex-wrap gap-1.5">
                  {incomingLinks.map((src) => (
                    <button
                      key={src.id}
                      type="button"
                      onClick={() => {
                        const encontrada = notas.find((n) => n.id === src.id);
                        if (encontrada) selecionarEFecharFoco(encontrada);
                      }}
                      className="px-2.5 py-1 rounded-lg bg-nx-depth hover:bg-nx-overlay border border-nx-border text-nx-bright text-[11px] font-medium transition-colors cursor-pointer"
                    >
                      ← {src.titulo}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Tags semânticas */}
            <div>
              <p className="text-[10px] font-bold uppercase tracking-wider text-nx-dim mb-2">
                Tags Semânticas
              </p>
              <div className="flex flex-wrap gap-1">
                {tagsInspecionadas.length > 0 ? (
                  tagsInspecionadas.map((tag) => (
                    <span
                      key={tag}
                      className="px-2 py-0.5 rounded-md bg-nx-depth border border-nx-border text-nx-dim text-[10px] font-mono"
                    >
                      #{tag}
                    </span>
                  ))
                ) : (
                  <span className="text-[11px] text-nx-dim italic">Sem tags cadastradas</span>
                )}
              </div>
            </div>
          </div>

          {/* Rodapé do Inspetor */}
          <div className="pt-3 border-t border-nx-border flex items-center justify-between gap-2 shrink-0">
            <span className="text-[11px] text-nx-dim">
              IA: <kbd className="px-1.5 py-0.5 rounded bg-nx-depth border border-nx-border text-nx-bright font-mono text-[10px]">Ctrl+J</kbd>
            </span>
            <button
              type="button"
              onClick={() => window.dispatchEvent(new CustomEvent('toggle-copilot'))}
              className="px-3.5 py-2 rounded-xl nx-btn-secondary text-xs font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <Sparkles size={13} className="text-[var(--nx-accent)]" />
              <span>Consultar Copiloto</span>
            </button>
          </div>
        </aside>
      </div>
    </div>
  );
}
