/**
 * app/src/components/graph/CosmicGraphCanvas.jsx
 *
 * Visualizador Atlas Editorial em HTML5 Canvas 2D nativo de alto desempenho:
 * - Paleta dinâmica sincronizada com os temas Papel & Café (vanilla) e Café Torrado (roasted).
 * - Regiões de constelação em aquarela suave com curvas spline (sem polígonos duros).
 * - Física pré-aquecida com resolução anti-sobreposição e auto-fit ao viewport.
 * - Arestas curvas orgânicas (Bézier quadrática) e iluminação de vizinhança no hover.
 * - Rótulos em pílulas editoriais com prevenção de colisão geométrica.
 * - Renderização orientada a dirty-flag (0% CPU quando ocioso).
 */

import React, { useRef, useEffect, useCallback, useMemo, forwardRef, useImperativeHandle } from 'react';
import { getClusterHue, computeClusterHull } from './clusterGeometry';
import { Sparkles } from 'lucide-react';

// Cache de posições entre visitas à aba do Grafo (evita recalcular 75 passos de física a cada troca)
const persistedLayoutCache = new Map();

// Paleta terrosa de fallback por tipo de nota
const TIPO_COLORS = {
  nota: '#B85D43',
  livro: '#5A7D68',
  ideia: '#B8832E',
  estudo: '#53738A',
  biblia: '#896043',
  diario: '#8C6D58',
  lembrete: '#A64B38',
  fantasma: '#7A7268',
};

const VANILLA_CONSTELLATIONS = [
  { h: 14, s: 48, l: 49 },   // Terracota Editorial (#B85D43)
  { h: 144, s: 17, l: 42 },  // Verde-Sálvia (#5A7D68)
  { h: 37, s: 60, l: 45 },   // Mostarda / Cobre (#B8832E)
  { h: 205, s: 25, l: 43 },  // Azul-Ardósia (#53738A)
  { h: 26, s: 34, l: 40 },   // Sépia / Mogno (#896043)
  { h: 82, s: 20, l: 41 },   // Oliva (#6A7E54)
];

const ROASTED_CONSTELLATIONS = [
  { h: 14, s: 55, l: 58 },   // Terracota Aquecida (#CE7458)
  { h: 144, s: 20, l: 54 },  // Verde-Sálvia Claro (#769E86)
  { h: 35, s: 61, l: 56 },   // Âmbar / Cobre (#D49B4B)
  { h: 204, s: 27, l: 56 },  // Azul-Ardósia Claro (#7295AD)
  { h: 25, s: 36, l: 54 },   // Canela / Sépia (#B58261)
  { h: 82, s: 22, l: 53 },   // Oliva Claro (#8CA06C)
];

function readCssToken(styles, name, fallback) {
  const val = styles ? styles.getPropertyValue(name).trim() : '';
  return val || fallback;
}

function readEditorialTheme() {
  const isDoc = typeof document !== 'undefined' && document.documentElement;
  const themeName = isDoc ? document.documentElement.getAttribute('data-theme') : 'vanilla';
  const isRoasted = themeName === 'roasted';
  const styles = isDoc && typeof window !== 'undefined' && typeof window.getComputedStyle === 'function'
    ? window.getComputedStyle(document.documentElement)
    : null;

  if (isRoasted) {
    return {
      isRoasted: true,
      bgCenter: '#26221E',
      bgMid: readCssToken(styles, '--nx-depth', '#211D1A'),
      bgEdge: readCssToken(styles, '--nx-void', '#1C1917'),
      dotColor: 'rgba(179, 166, 152, 0.14)',
      primary: readCssToken(styles, '--nx-primary', '#CE7458'),
      primaryGlow: 'rgba(206, 116, 88, 0.28)',
      primaryLine: 'rgba(220, 132, 104, 0.94)',
      accent: readCssToken(styles, '--nx-accent', '#D49B4B'),
      surface: readCssToken(styles, '--nx-depth', '#231F1C'),
      border: readCssToken(styles, '--nx-border', '#423A33'),
      text: readCssToken(styles, '--nx-text', '#DFD6C7'),
      bright: readCssToken(styles, '--nx-bright', '#F4EFE6'),
      dim: readCssToken(styles, '--nx-dim', '#B3A698'),
      tagEdgeIdle: 'rgba(179, 166, 152, 0.16)',
      tagEdgeActive: 'rgba(223, 214, 199, 0.52)',
      tagEdgeDim: 'rgba(179, 166, 152, 0.04)',
      wikiEdgeDim: 'rgba(206, 116, 88, 0.07)',
      clusterFillAlpha: 0.095,
      clusterStrokeAlpha: 0.26,
      clusterLabelAlpha: 0.82,
      pillBg: 'rgba(42, 37, 33, 0.92)',
      pillHoverBg: 'rgba(53, 47, 42, 0.98)',
      pillSelectedBg: readCssToken(styles, '--nx-primary', '#CE7458'),
      pillBorder: 'rgba(66, 58, 51, 0.95)',
      pillText: '#DFD6C7',
      pillHoverText: '#F4EFE6',
      pillSelectedText: '#FDFBF7',
      constellations: ROASTED_CONSTELLATIONS,
    };
  }

  return {
    isRoasted: false,
    bgCenter: '#FAF6EE',
    bgMid: readCssToken(styles, '--nx-void', '#F4EFE6'),
    bgEdge: readCssToken(styles, '--nx-depth', '#EAE2D2'),
    dotColor: 'rgba(138, 126, 110, 0.24)',
    primary: readCssToken(styles, '--nx-primary', '#B85D43'),
    primaryGlow: 'rgba(184, 93, 67, 0.24)',
    primaryLine: 'rgba(184, 93, 67, 0.92)',
    accent: readCssToken(styles, '--nx-accent', '#B8832E'),
    surface: readCssToken(styles, '--nx-surface', '#FFFFFF'),
    border: readCssToken(styles, '--nx-border', '#D2C5B0'),
    text: readCssToken(styles, '--nx-text', '#2E2722'),
    bright: readCssToken(styles, '--nx-bright', '#1D1713'),
    dim: readCssToken(styles, '--nx-dim', '#5C5144'),
    tagEdgeIdle: 'rgba(138, 126, 110, 0.20)',
    tagEdgeActive: 'rgba(92, 81, 68, 0.58)',
    tagEdgeDim: 'rgba(138, 126, 110, 0.05)',
    wikiEdgeDim: 'rgba(184, 93, 67, 0.08)',
    clusterFillAlpha: 0.065,
    clusterStrokeAlpha: 0.24,
    clusterLabelAlpha: 0.78,
    pillBg: 'rgba(255, 253, 249, 0.92)',
    pillHoverBg: 'rgba(255, 255, 255, 0.98)',
    pillSelectedBg: readCssToken(styles, '--nx-primary', '#B85D43'),
    pillBorder: 'rgba(210, 197, 176, 0.92)',
    pillText: '#2E2722',
    pillHoverText: '#1D1713',
    pillSelectedText: '#FDFBF7',
    constellations: VANILLA_CONSTELLATIONS,
  };
}

function getConstellationHsl(clusterName, theme) {
  const palette = theme?.constellations || VANILLA_CONSTELLATIONS;
  const hueIdx = getClusterHue(clusterName) % palette.length;
  return palette[hueIdx];
}

function getConstellationColor(clusterName, fallbackTipo, theme) {
  if (!clusterName) {
    return TIPO_COLORS[fallbackTipo] || theme?.primary || '#B85D43';
  }
  const c = getConstellationHsl(clusterName, theme);
  return `hsl(${c.h}, ${c.s}%, ${c.l}%)`;
}

function hashEdgeSign(str = '') {
  let h = 0;
  for (let i = 0; i < str.length; i++) {
    h = (h * 31 + str.charCodeAt(i)) | 0;
  }
  return h % 2 === 0 ? 1 : -1;
}

function drawEditorialDotGrid(ctx, camX, camY, k, width, height, dotColor) {
  const baseStep = k < 0.55 ? 88 : 44;
  const minWX = (0 - camX) / k;
  const maxWX = (width - camX) / k;
  const minWY = (0 - camY) / k;
  const maxWY = (height - camY) / k;

  const startX = Math.floor(minWX / baseStep) * baseStep;
  const endX = Math.ceil(maxWX / baseStep) * baseStep;
  const startY = Math.floor(minWY / baseStep) * baseStep;
  const endY = Math.ceil(maxWY / baseStep) * baseStep;

  const cols = Math.max(1, Math.floor((endX - startX) / baseStep) + 1);
  const rows = Math.max(1, Math.floor((endY - startY) / baseStep) + 1);
  const stepFactor = cols * rows > 1600 ? Math.ceil(Math.sqrt((cols * rows) / 1600)) : 1;
  const step = baseStep * stepFactor;

  const sz = 1.6 / Math.max(0.5, k);
  const half = sz / 2;
  ctx.fillStyle = dotColor;

  for (let gx = startX; gx <= endX; gx += step) {
    for (let gy = startY; gy <= endY; gy += step) {
      ctx.fillRect(gx - half, gy - half, sz, sz);
    }
  }
}

function renderEditorialBackgroundGrid(ctx, camX, camY, k, width, height, dotColor, dotPatternCacheRef) {
  const baseStep = k < 0.55 ? 88 : 44;
  if (
    typeof ctx.createPattern === 'function' &&
    typeof document !== 'undefined' &&
    dotPatternCacheRef
  ) {
    const cacheKey = `${baseStep}|${dotColor}`;
    if (dotPatternCacheRef.current.key !== cacheKey) {
      const tile = document.createElement('canvas');
      tile.width = baseStep;
      tile.height = baseStep;
      const tCtx = tile.getContext?.('2d');
      if (tCtx) {
        tCtx.fillStyle = dotColor;
        tCtx.fillRect(Math.floor(baseStep / 2) - 1, Math.floor(baseStep / 2) - 1, 2, 2);
        dotPatternCacheRef.current = {
          key: cacheKey,
          pattern: ctx.createPattern(tile, 'repeat'),
        };
      }
    }

    if (dotPatternCacheRef.current.pattern) {
      const minWX = (0 - camX) / k;
      const maxWX = (width - camX) / k;
      const minWY = (0 - camY) / k;
      const maxWY = (height - camY) / k;
      ctx.fillStyle = dotPatternCacheRef.current.pattern;
      ctx.fillRect(minWX, minWY, maxWX - minWX, maxWY - minWY);
      return;
    }
  }

  drawEditorialDotGrid(ctx, camX, camY, k, width, height, dotColor);
}

function drawSmoothClosedPath(ctx, points) {
  if (!points || points.length < 3) return;
  const hasQuad = typeof ctx.quadraticCurveTo === 'function';
  ctx.beginPath();

  if (!hasQuad) {
    ctx.moveTo(points[0].x, points[0].y);
    for (let i = 1; i < points.length; i++) {
      ctx.lineTo(points[i].x, points[i].y);
    }
    ctx.closePath();
    return;
  }

  const firstMidX = (points[points.length - 1].x + points[0].x) / 2;
  const firstMidY = (points[points.length - 1].y + points[0].y) / 2;
  ctx.moveTo(firstMidX, firstMidY);

  for (let i = 0; i < points.length; i++) {
    const curr = points[i];
    const next = points[(i + 1) % points.length];
    const midX = (curr.x + next.x) / 2;
    const midY = (curr.y + next.y) / 2;
    ctx.quadraticCurveTo(curr.x, curr.y, midX, midY);
  }
  ctx.closePath();
}

function drawCurvedEdge(ctx, a, b, curvature) {
  ctx.beginPath();
  ctx.moveTo(a.x, a.y);

  if (typeof ctx.quadraticCurveTo !== 'function' || Math.abs(curvature) < 0.5) {
    ctx.lineTo(b.x, b.y);
    return { midX: (a.x + b.x) / 2, midY: (a.y + b.y) / 2 };
  }

  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len = Math.hypot(dx, dy) || 1;
  const nx = -dy / len;
  const ny = dx / len;
  const ctrlX = (a.x + b.x) / 2 + nx * curvature;
  const ctrlY = (a.y + b.y) / 2 + ny * curvature;

  ctx.quadraticCurveTo(ctrlX, ctrlY, b.x, b.y);
  // Ponto médio real da curva quadrática para indicador sutil
  const midX = 0.25 * a.x + 0.5 * ctrlX + 0.25 * b.x;
  const midY = 0.25 * a.y + 0.5 * ctrlY + 0.25 * b.y;
  return { midX, midY };
}

function drawRoundedPill(ctx, x, y, w, h, r) {
  const radius = Math.min(r, h / 2, w / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.arc(x + w - radius, y + radius, radius, -Math.PI / 2, 0);
  ctx.lineTo(x + w, y + h - radius);
  ctx.arc(x + w - radius, y + h - radius, radius, 0, Math.PI / 2);
  ctx.lineTo(x + radius, y + h);
  ctx.arc(x + radius, y + h - radius, radius, Math.PI / 2, Math.PI);
  ctx.lineTo(x, y + radius);
  ctx.arc(x + radius, y + radius, radius, Math.PI, Math.PI * 1.5);
  ctx.closePath();
}

function boxesOverlap(a, b, margin = 4) {
  return !(
    a.x + a.w + margin < b.x ||
    b.x + b.w + margin < a.x ||
    a.y + a.h + margin < b.y ||
    b.y + b.h + margin < a.y
  );
}

const CosmicGraphCanvas = forwardRef(function CosmicGraphCanvas(
  {
    nodes = [],
    edges = [],
    onSelectNode,
    selectedNodeId,
    searchFilter = '',
    activeTag = 'todos',
    className = '',
  },
  ref
) {
  const canvasRef = useRef(null);
  const containerRef = useRef(null);
  const cameraRef = useRef({ x: 0, y: 0, k: 1.0 });
  const hasFittedOnceRef = useRef(false);

  const layoutNodesRef = useRef(new Map());
  const interactionRef = useRef({
    isDragging: false,
    dragMode: null, // 'pan' | 'node'
    draggedNodeId: null,
    startX: 0,
    startY: 0,
    lastMouseX: 0,
    lastMouseY: 0,
    hoveredNodeId: null,
  });

  const isDirtyRef = useRef(true);
  const rafIdRef = useRef(null);
  const simEnergyRef = useRef(1.0);
  const dotPatternCacheRef = useRef({ key: null, pattern: null });
  const clusterHullsCacheRef = useRef(new Map());
  const hullDirtyRef = useRef(true);
  const themeRef = useRef(null);
  if (!themeRef.current) {
    themeRef.current = readEditorialTheme();
  }

  const renderLoopRef = useRef(null);

  const markDirty = useCallback(() => {
    isDirtyRef.current = true;
    if (!rafIdRef.current && renderLoopRef.current) {
      rafIdRef.current = requestAnimationFrame(renderLoopRef.current);
    }
  }, []);

  useEffect(() => {
    themeRef.current = readEditorialTheme();
    markDirty();
    if (typeof document === 'undefined' || typeof MutationObserver === 'undefined') return undefined;
    const themeObserver = new MutationObserver(() => {
      themeRef.current = readEditorialTheme();
      markDirty();
    });
    themeObserver.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['data-theme', 'class'],
    });
    return () => themeObserver.disconnect();
  }, [markDirty]);

  // Garante repintura imediata ao alterar seleção, busca ou filtro de agrupamento
  useEffect(() => {
    markDirty();
  }, [selectedNodeId, searchFilter, activeTag, markDirty]);

  // Preserva posições calculadas ao desmontar para retorno instantâneo à aba
  useEffect(() => {
    const layoutMap = layoutNodesRef.current;
    return () => {
      for (const [id, item] of layoutMap.entries()) {
        persistedLayoutCache.set(id, { x: item.x, y: item.y });
      }
    };
  }, []);

  const normalizedNodes = useMemo(() => {
    return (nodes || []).map((n) => {
      const data = n.data || n;
      const id = String(data.id || n.id);
      const label = data.label || data.titulo || 'Sem título';
      const tipo = data.tipo || 'nota';
      const tags = Array.isArray(data.tags) ? data.tags : [];
      const ghost = Boolean(data.ghost);
      const isSocratic = Boolean(
        data.isSocratic ||
        n.isSocratic ||
        tipo === 'socratic' ||
        tags.some((t) => typeof t === 'string' && /socrat/i.test(t)) ||
        /socrát|socratic/i.test(label)
      );

      // Agrupa por matéria quando disponível; senão pela tag específica mais representativa
      const fallbackTag = tags.length > 1 && String(tags[0]).toLowerCase() === 'filosofia'
        ? tags[1]
        : tags[0];
      const cluster = data.materia || fallbackTag || tipo;

      return {
        id,
        label,
        tipo,
        tags,
        ghost,
        isSocratic,
        cluster,
        original: n,
      };
    });
  }, [nodes]);

  const normalizedEdges = useMemo(() => {
    return (edges || []).map((e) => {
      const data = e.data || e;
      return {
        id: data.id || `${data.source}->${data.target}`,
        source: String(data.source),
        target: String(data.target),
        tipo: data.tipo || 'normal',
      };
    });
  }, [edges]);

  const clustersMap = useMemo(() => {
    const map = new Map();
    normalizedNodes.forEach((node) => {
      const cl = node.cluster || 'Cosmos';
      if (!map.has(cl)) map.set(cl, []);
      map.get(cl).push(node);
    });
    return map;
  }, [normalizedNodes]);

  const nodeClusterLookup = useMemo(() => {
    const map = new Map();
    normalizedNodes.forEach((n) => map.set(n.id, n.cluster));
    return map;
  }, [normalizedNodes]);

  const nodeByIdMap = useMemo(() => {
    const map = new Map();
    normalizedNodes.forEach((n) => map.set(n.id, n));
    return map;
  }, [normalizedNodes]);

  const clusterCentroidsRef = useRef(new Map());

  /**
   * Calcula escala e deslocamento da câmera para enquadrar todos os nós visíveis com folga
   */
  const fitCameraToNodes = useCallback(() => {
    if (!containerRef.current) return;
    const rect = containerRef.current.getBoundingClientRect();
    const width = rect.width || 640;
    const height = rect.height || 480;
    const items = Array.from(layoutNodesRef.current.values());

    if (items.length === 0) {
      cameraRef.current = { x: width / 2, y: height / 2, k: 1.0 };
      markDirty();
      return;
    }

    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;

    for (const item of items) {
      const pad = item.radius + 38;
      if (item.x - pad < minX) minX = item.x - pad;
      if (item.x + pad > maxX) maxX = item.x + pad;
      if (item.y - pad < minY) minY = item.y - pad;
      if (item.y + pad > maxY) maxY = item.y + pad;
    }

    const spanW = Math.max(180, maxX - minX);
    const spanH = Math.max(180, maxY - minY);
    const padX = 64;
    const padTop = 88;
    const padBottom = 56;
    const availW = Math.max(120, width - padX * 2);
    const availH = Math.max(120, height - padTop - padBottom);
    const fitK = Math.min(1.18, Math.max(0.45, Math.min(availW / spanW, availH / spanH)));
    const centerX = (minX + maxX) / 2;
    const centerY = (minY + maxY) / 2;
    const screenCenterY = padTop + availH / 2;

    cameraRef.current = {
      x: width / 2 - centerX * fitK,
      y: screenCenterY - centerY * fitK,
      k: fitK,
    };
    markDirty();
  }, [markDirty]);

  useImperativeHandle(ref, () => ({
    zoomIn: () => {
      if (containerRef.current) {
        const rect = containerRef.current.getBoundingClientRect();
        const cx = rect.width / 2;
        const cy = rect.height / 2;
        const cam = cameraRef.current;
        const nextK = Math.min(3.8, cam.k * 1.25);
        const wx = (cx - cam.x) / cam.k;
        const wy = (cy - cam.y) / cam.k;
        cam.x = cx - wx * nextK;
        cam.y = cy - wy * nextK;
        cam.k = nextK;
      } else {
        cameraRef.current.k = Math.min(3.8, cameraRef.current.k * 1.25);
      }
      markDirty();
    },
    zoomOut: () => {
      if (containerRef.current) {
        const rect = containerRef.current.getBoundingClientRect();
        const cx = rect.width / 2;
        const cy = rect.height / 2;
        const cam = cameraRef.current;
        const nextK = Math.max(0.25, cam.k / 1.25);
        const wx = (cx - cam.x) / cam.k;
        const wy = (cy - cam.y) / cam.k;
        cam.x = cx - wx * nextK;
        cam.y = cy - wy * nextK;
        cam.k = nextK;
      } else {
        cameraRef.current.k = Math.max(0.25, cameraRef.current.k / 1.25);
      }
      markDirty();
    },
    reset: () => {
      fitCameraToNodes();
    },
    focusNode: (nodeId) => {
      const pos = layoutNodesRef.current.get(String(nodeId));
      if (!pos || !containerRef.current) return;
      const rect = containerRef.current.getBoundingClientRect();
      const targetK = Math.max(cameraRef.current.k, 1.05);
      cameraRef.current = {
        x: rect.width / 2 - pos.x * targetK,
        y: rect.height / 2 - pos.y * targetK,
        k: targetK,
      };
      markDirty();
    },
  }), [fitCameraToNodes, markDirty]);

  /**
   * Um passo de simulação física (repulsão calibrada, colisão anti-sobreposição e molas por constelação)
   */
  const stepPhysics = useCallback(() => {
    if (simEnergyRef.current <= 0.004) {
      return false;
    }

    const layout = layoutNodesRef.current;
    const items = Array.from(layout.values());
    const count = items.length;
    if (count <= 1) {
      simEnergyRef.current = 0;
      return false;
    }

    let totalMovement = 0;
    const energy = simEnergyRef.current;

    // 1. Repulsão de Coulomb calibrada + anti-colisão explícita para evitar bolos no centro
    for (let i = 0; i < count; i++) {
      const a = items[i];
      for (let j = i + 1; j < count; j++) {
        const b = items[j];
        let dx = b.x - a.x;
        let dy = b.y - a.y;
        let distSq = dx * dx + dy * dy;
        if (distSq < 1) {
          dx = (i % 2 === 0 ? 1 : -1) * 1.5;
          dy = (j % 2 === 0 ? -1 : 1) * 1.5;
          distSq = dx * dx + dy * dy;
        }

        const dist = Math.sqrt(distSq);
        if (distSq < 190000) {
          const force = (5400 / (distSq + 420)) * energy;
          const fx = (dx / dist) * force;
          const fy = (dy / dist) * force;
          a.vx -= fx;
          a.vy -= fy;
          b.vx += fx;
          b.vy += fy;
        }

        // Separação mínima garantida para respirar nós e rótulos
        const minDist = a.radius + b.radius + 54;
        if (dist < minDist) {
          const push = ((minDist - dist) / minDist) * 1.35 * Math.max(0.35, energy);
          const px = (dx / dist) * push;
          const py = (dy / dist) * push;
          a.vx -= px;
          a.vy -= py;
          b.vx += px;
          b.vy += py;
        }
      }
    }

    // 2. Atração por arestas (mais curta dentro do mesmo cluster, mais longa entre constelações)
    normalizedEdges.forEach((edge) => {
      const a = layout.get(edge.source);
      const b = layout.get(edge.target);
      if (!a || !b) return;

      const sameCluster = nodeClusterLookup.get(edge.source) === nodeClusterLookup.get(edge.target);
      const targetLen = edge.tipo === 'wikilink'
        ? (sameCluster ? 115 : 195)
        : (sameCluster ? 140 : 235);
      const stiffness = edge.tipo === 'wikilink' ? 0.028 : 0.01;

      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const dist = Math.hypot(dx, dy) || 1;
      const force = (dist - targetLen) * stiffness * energy;
      const fx = (dx / dist) * force;
      const fy = (dy / dist) * force;
      a.vx += fx;
      a.vy += fy;
      b.vx -= fx;
      b.vy -= fy;
    });

    // 3. Atração gentil ao centro da constelação + gravidade global fraca
    const centers = clusterCentroidsRef.current;
    for (let i = 0; i < count; i++) {
      const a = items[i];
      if (interactionRef.current.isDragging && interactionRef.current.draggedNodeId === a.id) {
        continue;
      }

      const clName = nodeClusterLookup.get(a.id);
      const clCenter = centers.get(clName);
      if (clCenter) {
        a.vx += (clCenter.x - a.x) * 0.012 * energy;
        a.vy += (clCenter.y - a.y) * 0.012 * energy;
      }

      a.vx -= a.x * 0.0022 * energy;
      a.vy -= a.y * 0.0022 * energy;

      a.vx *= 0.8;
      a.vy *= 0.8;

      a.x += a.vx;
      a.y += a.vy;
      totalMovement += Math.abs(a.vx) + Math.abs(a.vy);
    }

    simEnergyRef.current *= 0.945;
    if (totalMovement < 0.06 || simEnergyRef.current < 0.004) {
      simEnergyRef.current = 0;
      return false;
    }

    return true;
  }, [normalizedEdges, nodeClusterLookup]);

  /**
   * Inicializa posições por constelação e executa pré-aquecimento para surgir já organizado
   */
  useEffect(() => {
    const layout = layoutNodesRef.current;
    const currentIds = new Set(normalizedNodes.map((n) => n.id));
    let hasNewNodes = false;

    for (const [id] of layout.entries()) {
      if (!currentIds.has(id)) {
        layout.delete(id);
      }
    }

    const clusterNames = Array.from(clustersMap.keys());
    const clusterCenters = new Map();
    const totalClusters = Math.max(1, clusterNames.length);

    clusterNames.forEach((name, idx) => {
      const angle = (idx / totalClusters) * Math.PI * 2 - Math.PI / 4;
      const radius = totalClusters > 1 ? 235 + (idx % 2) * 55 : 0;
      clusterCenters.set(name, {
        x: Math.cos(angle) * radius,
        y: Math.sin(angle) * radius,
      });
    });
    clusterCentroidsRef.current = clusterCenters;

    // Distribuição em espiral áurea dentro da constelação (com restauração do cache entre abas)
    const clusterOffsets = new Map();
    normalizedNodes.forEach((node) => {
      const localIdx = clusterOffsets.get(node.cluster) || 0;
      clusterOffsets.set(node.cluster, localIdx + 1);

      if (!layout.has(node.id)) {
        const cachedPos = persistedLayoutCache.get(node.id);
        if (cachedPos) {
          layout.set(node.id, {
            id: node.id,
            x: cachedPos.x,
            y: cachedPos.y,
            vx: 0,
            vy: 0,
            radius: node.isSocratic ? 14 : Math.min(18, Math.max(8, 8 + (node.tags?.length || 0) * 1.2)),
            degree: 0,
          });
        } else {
          hasNewNodes = true;
          const center = clusterCenters.get(node.cluster) || { x: 0, y: 0 };
          const goldenAngle = localIdx * 2.3999632; // Ângulo áureo em radianos
          const localDist = 42 + Math.sqrt(localIdx + 1) * 44;

          layout.set(node.id, {
            id: node.id,
            x: center.x + Math.cos(goldenAngle) * localDist,
            y: center.y + Math.sin(goldenAngle) * localDist,
            vx: 0,
            vy: 0,
            radius: node.isSocratic ? 14 : Math.min(18, Math.max(8, 8 + (node.tags?.length || 0) * 1.2)),
            degree: 0,
          });
        }
      }
    });

    const degreeMap = new Map();
    normalizedEdges.forEach((edge) => {
      degreeMap.set(edge.source, (degreeMap.get(edge.source) || 0) + 1);
      degreeMap.set(edge.target, (degreeMap.get(edge.target) || 0) + 1);
    });

    for (const [id, item] of layout.entries()) {
      const deg = degreeMap.get(id) || 0;
      item.degree = deg;
      const node = nodeByIdMap.get(id);
      if (node && !node.isSocratic) {
        item.radius = Math.min(21, Math.max(8, 8 + Math.sqrt(deg) * 2.7));
      }
    }

    hullDirtyRef.current = true;

    // Pré-aquecimento síncrono apenas para nós verdadeiramente inéditos
    if (hasNewNodes && normalizedNodes.length > 1) {
      simEnergyRef.current = 1.0;
      for (let step = 0; step < 75; step++) {
        if (!stepPhysics()) break;
      }
      simEnergyRef.current = 0.2;
    } else {
      simEnergyRef.current = 0;
    }

    for (const [id, item] of layout.entries()) {
      persistedLayoutCache.set(id, { x: item.x, y: item.y });
    }

    if (!hasFittedOnceRef.current || hasNewNodes) {
      hasFittedOnceRef.current = true;
      fitCameraToNodes();
    }
    markDirty();
  }, [normalizedNodes, normalizedEdges, clustersMap, nodeByIdMap, stepPhysics, fitCameraToNodes, markDirty]);

  /**
   * Renderização principal no Canvas 2D
   */
  const render = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = window.devicePixelRatio || 1;
    const width = canvas.width / dpr;
    const height = canvas.height / dpr;
    const theme = themeRef.current || readEditorialTheme();

    const isSimulating = stepPhysics();

    ctx.save();
    // Fundo editorial quente (Papel & Café ou Café Torrado)
    ctx.fillStyle = theme.bgEdge;
    ctx.fillRect(0, 0, width, height);

    const bgGrad = ctx.createRadialGradient(
      width * 0.5,
      height * 0.45,
      Math.min(width, height) * 0.08,
      width * 0.5,
      height * 0.5,
      Math.max(width, height) * 0.85
    );
    bgGrad.addColorStop(0, theme.bgCenter);
    bgGrad.addColorStop(0.62, theme.bgMid);
    bgGrad.addColorStop(1, theme.bgEdge);
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, width, height);

    // Estado vazio canônico
    if (normalizedNodes.length === 0) {
      renderEditorialBackgroundGrid(ctx, 0, 0, 1, width, height, theme.dotColor, dotPatternCacheRef);

      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = theme.primary;
      ctx.font = 'bold 16px "Plus Jakarta Sans", sans-serif';
      ctx.fillText('Nenhum nó no campo de visão estelar', width / 2, height / 2 - 12);

      ctx.fillStyle = theme.dim;
      ctx.font = '12px "Plus Jakarta Sans", sans-serif';
      ctx.fillText(
        'Crie notas no Vault ou conecte conceitos usando [[WikiLinks]] para expandir seu atlas',
        width / 2,
        height / 2 + 16
      );

      ctx.restore();
      isDirtyRef.current = false;
      return;
    }

    const { x: camX, y: camY, k } = cameraRef.current;
    ctx.translate(camX, camY);
    ctx.scale(k, k);

    // 1. Grade pontilhada editorial com CanvasPattern em cache
    renderEditorialBackgroundGrid(ctx, camX, camY, k, width, height, theme.dotColor, dotPatternCacheRef);

    const layout = layoutNodesRef.current;
    const hoveredId = interactionRef.current.hoveredNodeId;
    const selectedId = selectedNodeId ? String(selectedNodeId) : null;
    const activeFocusId = hoveredId || selectedId;

    const connectedNodeIds = new Set();
    if (activeFocusId) {
      connectedNodeIds.add(activeFocusId);
      normalizedEdges.forEach((e) => {
        if (e.source === activeFocusId) connectedNodeIds.add(e.target);
        if (e.target === activeFocusId) connectedNodeIds.add(e.source);
      });
    }

    // 2. Áreas de Constelação em Aquarela Suave (Convex Hulls cacheados quando parado)
    const totalClustersCount = clustersMap.size;
    const shouldRecomputeHulls =
      isSimulating ||
      interactionRef.current.dragMode === 'node' ||
      hullDirtyRef.current ||
      clusterHullsCacheRef.current.size !== totalClustersCount;

    if (shouldRecomputeHulls) {
      const nextHulls = new Map();
      for (const [clusterName, clNodes] of clustersMap.entries()) {
        if (clNodes.length === 0) continue;
        const points = [];
        let centroidX = 0;
        let centroidY = 0;

        clNodes.forEach((n) => {
          const pos = layout.get(n.id);
          if (pos) {
            points.push({ x: pos.x, y: pos.y });
            centroidX += pos.x;
            centroidY += pos.y;
          }
        });

        if (points.length === 0) continue;
        centroidX /= points.length;
        centroidY /= points.length;

        let maxR = 90;
        for (const p of points) {
          const d = Math.hypot(p.x - centroidX, p.y - centroidY) + 52;
          if (d > maxR) maxR = d;
        }

        const hull = totalClustersCount > 1 ? computeClusterHull(points, 48) : [];
        nextHulls.set(clusterName, { centroidX, centroidY, maxR, hull });
      }
      clusterHullsCacheRef.current = nextHulls;
      hullDirtyRef.current = false;
    }

    for (const [clusterName] of clustersMap.entries()) {
      const cachedCluster = clusterHullsCacheRef.current.get(clusterName);
      if (!cachedCluster) continue;

      const { centroidX, centroidY, maxR, hull } = cachedCluster;
      const { h, s, l } = getConstellationHsl(clusterName, theme);
      const isClusterFiltered = activeTag !== 'todos' && clusterName !== activeTag;
      const washAlpha = isClusterFiltered ? 0.015 : theme.clusterFillAlpha;

      const washGrad = ctx.createRadialGradient(centroidX, centroidY, 10, centroidX, centroidY, maxR * 1.15);
      washGrad.addColorStop(0, `hsla(${h}, ${s}%, ${l}%, ${washAlpha})`);
      washGrad.addColorStop(0.68, `hsla(${h}, ${s}%, ${l}%, ${washAlpha * 0.45})`);
      washGrad.addColorStop(1, `hsla(${h}, ${s}%, ${l}%, 0)`);

      if (totalClustersCount > 1 && hull.length >= 3) {
        drawSmoothClosedPath(ctx, hull);
        ctx.fillStyle = washGrad;
        ctx.fill();
        const strokeL = theme.isRoasted ? Math.min(72, l + 8) : Math.max(30, l - 6);
        ctx.strokeStyle = `hsla(${h}, ${s}%, ${strokeL}%, ${isClusterFiltered ? 0.05 : theme.clusterStrokeAlpha})`;
        ctx.lineWidth = 1.05 / k;
        ctx.setLineDash([4 / k, 4 / k]);
        ctx.stroke();
        ctx.setLineDash([]);
      } else {
        ctx.fillStyle = washGrad;
        ctx.beginPath();
        ctx.arc(centroidX, centroidY, maxR * 1.15, 0, Math.PI * 2);
        ctx.fill();
      }

      // Título editorial do agrupamento quando zoom afastado e múltiplos clusters
      const galaxyOpacity = Math.max(0, Math.min(1, (1.05 - k) / 0.5));
      if (totalClustersCount > 1 && galaxyOpacity > 0.05 && !isClusterFiltered) {
        ctx.save();
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.font = `600 ${Math.max(11, 13 / Math.sqrt(k))}px "Lora", Georgia, serif`;
        const titleL = theme.isRoasted ? Math.min(78, l + 14) : Math.max(28, l - 10);
        ctx.fillStyle = `hsla(${h}, ${s}%, ${titleL}%, ${galaxyOpacity * theme.clusterLabelAlpha})`;
        ctx.fillText(String(clusterName).toUpperCase(), centroidX, centroidY - maxR * 0.65);
        ctx.restore();
      }
    }

    // 3. Arestas Curvas Orgânicas com Lookup O(1) e Iluminação de Hover
    normalizedEdges.forEach((edge) => {
      const a = layout.get(edge.source);
      const b = layout.get(edge.target);
      if (!a || !b) return;

      const sourceNode = nodeByIdMap.get(edge.source);
      const targetNode = nodeByIdMap.get(edge.target);
      const isClusterMuted =
        activeTag !== 'todos' &&
        sourceNode?.cluster !== activeTag &&
        targetNode?.cluster !== activeTag;

      const isConnected =
        !activeFocusId ||
        (connectedNodeIds.has(edge.source) && connectedNodeIds.has(edge.target));
      const isDimmed = isClusterMuted || (activeFocusId && !isConnected);

      const dist = Math.hypot(b.x - a.x, b.y - a.y);
      const curveMag = Math.min(36, Math.max(8, dist * 0.12)) * hashEdgeSign(edge.id);

      const { midX, midY } = drawCurvedEdge(ctx, a, b, curveMag);

      if (edge.tipo === 'wikilink') {
        if (isConnected && activeFocusId && !isDimmed) {
          // Primeiro passe: halo quente ao redor da conexão ativa
          ctx.strokeStyle = theme.primaryGlow;
          ctx.lineWidth = 5.5 / k;
          ctx.stroke();

          // Segundo passe: traço nítido terracota
          drawCurvedEdge(ctx, a, b, curveMag);
          ctx.strokeStyle = theme.primaryLine;
          ctx.lineWidth = 2.2 / k;
          ctx.stroke();

          // Ponto sináptico no ponto médio da aresta destacada
          ctx.beginPath();
          ctx.arc(midX, midY, 2.8 / k, 0, Math.PI * 2);
          ctx.fillStyle = theme.primary;
          ctx.fill();
          ctx.beginPath();
          ctx.arc(midX, midY, 1.1 / k, 0, Math.PI * 2);
          ctx.fillStyle = theme.surface;
          ctx.fill();
        } else if (isDimmed) {
          ctx.strokeStyle = theme.wikiEdgeDim;
          ctx.lineWidth = 0.9 / k;
          ctx.stroke();
        } else {
          ctx.save();
          ctx.globalAlpha = 0.36;
          ctx.strokeStyle = getConstellationColor(sourceNode?.cluster, sourceNode?.tipo, theme);
          ctx.lineWidth = 1.35 / k;
          ctx.stroke();
          ctx.restore();
        }
      } else {
        ctx.strokeStyle = isDimmed
          ? theme.tagEdgeDim
          : isConnected && activeFocusId
          ? theme.tagEdgeActive
          : theme.tagEdgeIdle;
        ctx.lineWidth = (isConnected && activeFocusId ? 1.5 : 0.75) / k;
        ctx.stroke();
      }
    });

    // 4. Nós Editoriais Táteis com Iluminação da Vizinhança Conectada
    normalizedNodes.forEach((node) => {
      const pos = layout.get(node.id);
      if (!pos) return;

      const isHovered = hoveredId === node.id;
      const isSelected = selectedId === node.id;
      const isClusterFiltered = activeTag !== 'todos' && node.cluster !== activeTag;
      const isFocused = !isClusterFiltered && (!activeFocusId || connectedNodeIds.has(node.id));
      const isConnectedNeighbor = Boolean(
        activeFocusId && connectedNodeIds.has(node.id) && !isHovered && !isSelected
      );
      const isMatchingSearch =
        Boolean(searchFilter.trim()) &&
        node.label.toLowerCase().includes(searchFilter.toLowerCase().trim());

      const r = pos.radius;
      const alpha = isFocused ? 1.0 : 0.16;

      if (node.isSocratic) {
        if (isHovered || isSelected || isConnectedNeighbor) {
          const glowGrad = ctx.createRadialGradient(pos.x, pos.y, r * 0.2, pos.x, pos.y, r * 2.7);
          glowGrad.addColorStop(0, theme.primaryGlow);
          glowGrad.addColorStop(1, 'rgba(184, 131, 46, 0)');
          ctx.fillStyle = glowGrad;
          ctx.beginPath();
          ctx.arc(pos.x, pos.y, r * 2.7, 0, Math.PI * 2);
          ctx.fill();
        }

        ctx.save();
        ctx.translate(pos.x, pos.y);
        ctx.globalAlpha = alpha;
        ctx.fillStyle = isSelected ? theme.primary : theme.accent;
        ctx.strokeStyle = theme.surface;
        ctx.lineWidth = 1.6 / k;

        const starR = r * 1.28;
        const innerR = starR * 0.36;
        ctx.beginPath();
        for (let s = 0; s < 8; s++) {
          const currentRadius = s % 2 === 0 ? starR : innerR;
          const a = (s * Math.PI) / 4;
          const px = Math.cos(a) * currentRadius;
          const py = Math.sin(a) * currentRadius;
          if (s === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = theme.surface;
        ctx.beginPath();
        ctx.arc(0, 0, innerR * 0.68, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      } else if (node.ghost) {
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.beginPath();
        ctx.arc(pos.x, pos.y, r, 0, Math.PI * 2);
        ctx.fillStyle = theme.surface;
        ctx.fill();
        ctx.strokeStyle = theme.dim;
        ctx.lineWidth = 1.3 / k;
        ctx.setLineDash([3 / k, 3 / k]);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.restore();
      } else {
        const { h, s, l } = getConstellationHsl(node.cluster, theme);

        // Halo apenas quando há hover, seleção ou vizinho conectado em foco
        if (isHovered || isSelected) {
          const haloR = r * 2.5;
          const haloGrad = ctx.createRadialGradient(pos.x, pos.y, r * 0.35, pos.x, pos.y, haloR);
          haloGrad.addColorStop(0, theme.primaryGlow);
          haloGrad.addColorStop(1, 'rgba(184, 93, 67, 0)');
          ctx.fillStyle = haloGrad;
          ctx.beginPath();
          ctx.arc(pos.x, pos.y, haloR, 0, Math.PI * 2);
          ctx.fill();
        } else if (isConnectedNeighbor && isFocused) {
          const haloR = r * 2.1;
          const haloGrad = ctx.createRadialGradient(pos.x, pos.y, r * 0.35, pos.x, pos.y, haloR);
          haloGrad.addColorStop(0, `hsla(${h}, ${s}%, ${l}%, 0.34)`);
          haloGrad.addColorStop(1, `hsla(${h}, ${s}%, ${l}%, 0)`);
          ctx.fillStyle = haloGrad;
          ctx.beginPath();
          ctx.arc(pos.x, pos.y, haloR, 0, Math.PI * 2);
          ctx.fill();
        }

        // Anel discreto para hubs altamente conectados
        if (pos.degree >= 4) {
          ctx.beginPath();
          ctx.arc(pos.x, pos.y, r + 4.5 / k, 0, Math.PI * 2);
          ctx.strokeStyle = `hsla(${h}, ${s}%, ${l}%, ${0.32 * alpha})`;
          ctx.lineWidth = 0.9 / k;
          ctx.stroke();
        }

        // Disco editorial fosco (gradiente só em foco; sólido nos nós ociosos/esmaecidos)
        ctx.beginPath();
        ctx.arc(pos.x, pos.y, r, 0, Math.PI * 2);
        if (isFocused && (isHovered || isSelected || isConnectedNeighbor)) {
          const discGrad = ctx.createRadialGradient(
            pos.x - r * 0.25,
            pos.y - r * 0.25,
            r * 0.1,
            pos.x,
            pos.y,
            r
          );
          discGrad.addColorStop(0, `hsla(${h}, ${s}%, ${Math.min(78, l + 6)}%, ${alpha})`);
          discGrad.addColorStop(1, `hsla(${h}, ${s}%, ${Math.max(24, l - 4)}%, ${alpha})`);
          ctx.fillStyle = discGrad;
        } else {
          ctx.fillStyle = `hsla(${h}, ${s}%, ${l}%, ${alpha})`;
        }
        ctx.fill();

        // Anel de recorte na cor de superfície para separação limpa das arestas
        ctx.save();
        ctx.globalAlpha = isFocused ? 0.95 : 0.25;
        ctx.strokeStyle = theme.surface;
        ctx.lineWidth = 2.0 / k;
        ctx.stroke();
        ctx.restore();

        // Anel externo de foco, seleção, busca ou vizinho iluminado
        if (isHovered || isSelected || isMatchingSearch) {
          ctx.beginPath();
          ctx.arc(pos.x, pos.y, r + 4.5 / k, 0, Math.PI * 2);
          ctx.strokeStyle = isMatchingSearch ? theme.accent : theme.primary;
          ctx.lineWidth = 2.2 / k;
          ctx.stroke();
        } else if (isConnectedNeighbor && isFocused) {
          ctx.save();
          ctx.globalAlpha = 0.68;
          ctx.beginPath();
          ctx.arc(pos.x, pos.y, r + 3.2 / k, 0, Math.PI * 2);
          ctx.strokeStyle = theme.primary;
          ctx.lineWidth = 1.4 / k;
          ctx.stroke();
          ctx.restore();
        }
      }
    });

    // 5. Rótulos em Pílulas Editoriais com Anti-Sobreposição
    const showNoteLabels = k >= 0.42;
    const placedLabels = [];
    const prioritizedNodes = [...normalizedNodes].sort((a, b) => {
      const score = (n) => {
        if (selectedId === n.id) return 10000;
        if (hoveredId === n.id) return 9000;
        if (searchFilter.trim() && n.label.toLowerCase().includes(searchFilter.toLowerCase().trim())) return 8000;
        if (connectedNodeIds.has(n.id)) return 1000 + (layout.get(n.id)?.degree || 0);
        return layout.get(n.id)?.degree || 0;
      };
      return score(b) - score(a);
    });

    for (const node of prioritizedNodes) {
      const pos = layout.get(node.id);
      if (!pos) continue;

      const isHovered = hoveredId === node.id;
      const isSelected = selectedId === node.id;
      const isClusterFiltered = activeTag !== 'todos' && node.cluster !== activeTag;
      const isFocused = !isClusterFiltered && (!activeFocusId || connectedNodeIds.has(node.id));
      const isMatchingSearch =
        Boolean(searchFilter.trim()) &&
        node.label.toLowerCase().includes(searchFilter.toLowerCase().trim());

      const forceLabel = isHovered || isSelected || isMatchingSearch;
      if ((!showNoteLabels && !forceLabel) || !isFocused) continue;

      const fontSize = (forceLabel ? 11.5 : 10.2) / Math.sqrt(Math.max(0.6, k));
      ctx.save();
      ctx.font = `${forceLabel ? '700' : '600'} ${fontSize}px "Plus Jakarta Sans", sans-serif`;
      const textWidth = ctx.measureText(node.label)?.width || node.label.length * fontSize * 0.55;
      const padX = 7 / Math.max(0.65, k);
      const padY = 3 / Math.max(0.65, k);
      const pillW = textWidth + padX * 2;
      const pillH = fontSize + padY * 2;
      const pillX = pos.x - pillW / 2;
      const pillY = pos.y + pos.radius + 5 / k;

      const box = { x: pillX, y: pillY, w: pillW, h: pillH };
      const collides = !forceLabel && placedLabels.some((prev) => boxesOverlap(box, prev, 4 / k));
      if (collides) {
        ctx.restore();
        continue;
      }

      placedLabels.push(box);

      // Pílula editorial sob o rótulo alinhada aos tokens Vanilla/Roasted
      drawRoundedPill(ctx, pillX, pillY, pillW, pillH, pillH / 2);
      ctx.fillStyle = isSelected
        ? theme.pillSelectedBg
        : isHovered
        ? theme.pillHoverBg
        : theme.pillBg;
      ctx.fill();

      ctx.strokeStyle = isSelected || isHovered ? theme.primary : theme.pillBorder;
      ctx.lineWidth = (isSelected || isHovered ? 1.25 : 0.9) / k;
      ctx.stroke();

      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = isSelected
        ? theme.pillSelectedText
        : isHovered
        ? theme.pillHoverText
        : theme.pillText;
      ctx.fillText(node.label, pos.x, pillY + pillH / 2);
      ctx.restore();
    }

    ctx.restore();

    if (isSimulating) {
      if (renderLoopRef.current) {
        rafIdRef.current = requestAnimationFrame(renderLoopRef.current);
      }
    } else {
      for (const [id, item] of layout.entries()) {
        persistedLayoutCache.set(id, { x: item.x, y: item.y });
      }
      isDirtyRef.current = false;
      rafIdRef.current = null;
    }
  }, [
    stepPhysics,
    normalizedNodes,
    normalizedEdges,
    clustersMap,
    nodeByIdMap,
    selectedNodeId,
    searchFilter,
    activeTag,
  ]);

  const renderLoop = useCallback(() => {
    rafIdRef.current = null;
    if (isDirtyRef.current || simEnergyRef.current > 0.004) {
      render();
    }
  }, [render]);

  useEffect(() => {
    renderLoopRef.current = renderLoop;
  }, [renderLoop]);

  useEffect(() => {
    const handleResize = () => {
      const container = containerRef.current;
      const canvas = canvasRef.current;
      if (!container || !canvas) return;

      const rect = container.getBoundingClientRect();
      const dpr = window.devicePixelRatio || 1;

      canvas.width = rect.width * dpr;
      canvas.height = rect.height * dpr;
      canvas.style.width = `${rect.width}px`;
      canvas.style.height = `${rect.height}px`;

      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.scale(dpr, dpr);
      }
      fitCameraToNodes();
    };

    handleResize();
    const observer = new ResizeObserver(handleResize);
    if (containerRef.current) {
      observer.observe(containerRef.current);
    }

    return () => {
      observer.disconnect();
      if (rafIdRef.current) {
        cancelAnimationFrame(rafIdRef.current);
        rafIdRef.current = null;
      }
    };
  }, [fitCameraToNodes]);

  const screenToWorld = useCallback((screenX, screenY) => {
    const { x: camX, y: camY, k } = cameraRef.current;
    return {
      x: (screenX - camX) / k,
      y: (screenY - camY) / k,
    };
  }, []);

  const findNodeAt = useCallback(
    (screenX, screenY) => {
      const world = screenToWorld(screenX, screenY);
      const layout = layoutNodesRef.current;
      const k = cameraRef.current.k;

      for (let i = normalizedNodes.length - 1; i >= 0; i--) {
        const node = normalizedNodes[i];
        const pos = layout.get(node.id);
        if (pos) {
          const hitRadius = Math.max(14, pos.radius + 7 / k);
          const dist = Math.hypot(pos.x - world.x, pos.y - world.y);
          if (dist <= hitRadius) {
            return node;
          }
        }
      }
      return null;
    },
    [screenToWorld, normalizedNodes]
  );

  const handleMouseDown = useCallback(
    (e) => {
      const rect = canvasRef.current?.getBoundingClientRect();
      if (!rect) return;
      const mouseX = e.clientX - rect.left;
      const mouseY = e.clientY - rect.top;

      const hitNode = findNodeAt(mouseX, mouseY);
      const interaction = interactionRef.current;

      interaction.startX = mouseX;
      interaction.startY = mouseY;
      interaction.lastMouseX = mouseX;
      interaction.lastMouseY = mouseY;
      interaction.isDragging = true;

      if (hitNode) {
        interaction.dragMode = 'node';
        interaction.draggedNodeId = hitNode.id;
      } else {
        interaction.dragMode = 'pan';
        interaction.draggedNodeId = null;
      }
    },
    [findNodeAt]
  );

  const handleMouseMove = useCallback(
    (e) => {
      const rect = canvasRef.current?.getBoundingClientRect();
      if (!rect) return;
      const mouseX = e.clientX - rect.left;
      const mouseY = e.clientY - rect.top;

      const interaction = interactionRef.current;
      const dx = mouseX - interaction.lastMouseX;
      const dy = mouseY - interaction.lastMouseY;

      interaction.lastMouseX = mouseX;
      interaction.lastMouseY = mouseY;

      if (interaction.isDragging) {
        if (interaction.dragMode === 'pan') {
          cameraRef.current.x += dx;
          cameraRef.current.y += dy;
          markDirty();
        } else if (interaction.dragMode === 'node' && interaction.draggedNodeId) {
          const pos = layoutNodesRef.current.get(interaction.draggedNodeId);
          if (pos) {
            pos.x += dx / cameraRef.current.k;
            pos.y += dy / cameraRef.current.k;
            pos.vx = 0;
            pos.vy = 0;
            simEnergyRef.current = Math.max(simEnergyRef.current, 0.35);
            markDirty();
          }
        }
      } else {
        const hitNode = findNodeAt(mouseX, mouseY);
        const newHoveredId = hitNode ? hitNode.id : null;
        if (newHoveredId !== interaction.hoveredNodeId) {
          interaction.hoveredNodeId = newHoveredId;
          if (canvasRef.current) {
            canvasRef.current.style.cursor = hitNode ? 'pointer' : 'grab';
          }
          markDirty();
        }
      }
    },
    [findNodeAt, markDirty]
  );

  const handleMouseUp = useCallback(
    (e) => {
      const rect = canvasRef.current?.getBoundingClientRect();
      const interaction = interactionRef.current;

      if (rect && interaction.isDragging) {
        const mouseX = e.clientX - rect.left;
        const mouseY = e.clientY - rect.top;
        const distDragged = Math.hypot(mouseX - interaction.startX, mouseY - interaction.startY);

        if (distDragged < 4) {
          const hitNode = findNodeAt(mouseX, mouseY);
          if (hitNode) {
            onSelectNode?.(hitNode.original || hitNode);
          } else {
            onSelectNode?.(null);
          }
        }
      }

      interaction.isDragging = false;
      interaction.dragMode = null;
      interaction.draggedNodeId = null;
    },
    [findNodeAt, onSelectNode]
  );

  const handleWheel = useCallback(
    (e) => {
      e.preventDefault();
      const rect = canvasRef.current?.getBoundingClientRect();
      if (!rect) return;

      const mouseX = e.clientX - rect.left;
      const mouseY = e.clientY - rect.top;

      const cam = cameraRef.current;
      const worldBefore = {
        x: (mouseX - cam.x) / cam.k,
        y: (mouseY - cam.y) / cam.k,
      };

      const zoomFactor = Math.exp(-e.deltaY * 0.0018);
      const nextK = Math.max(0.25, Math.min(3.8, cam.k * zoomFactor));

      cam.x = mouseX - worldBefore.x * nextK;
      cam.y = mouseY - worldBefore.y * nextK;
      cam.k = nextK;

      markDirty();
    },
    [markDirty]
  );

  return (
    <div
      ref={containerRef}
      className={`relative w-full h-full flex-1 overflow-hidden select-none bg-nx-depth ${className}`}
    >
      <canvas
        ref={canvasRef}
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
        onMouseLeave={handleMouseUp}
        onWheel={handleWheel}
        className="w-full h-full block cursor-grab active:cursor-grabbing"
      />
      {normalizedNodes.length === 0 && (
        <div className="absolute inset-0 flex flex-col items-center justify-center p-8 text-center pointer-events-none">
          <div className="w-14 h-14 rounded-2xl bg-nx-surface border border-nx-border flex items-center justify-center mb-3 text-[var(--nx-primary)] shadow-sm">
            <Sparkles size={24} />
          </div>
          <h3 className="text-sm font-bold text-nx-bright mb-1 font-display">
            Nenhum nó no campo de visão estelar
          </h3>
          <p className="text-xs text-nx-dim max-w-sm">
            Crie notas no Vault ou conecte conceitos usando [[WikiLinks]] para expandir seu atlas.
          </p>
        </div>
      )}
    </div>
  );
});

export default CosmicGraphCanvas;
