// @vitest-environment node
import fs from 'fs';
import path from 'path';
import { describe, it, expect, beforeEach } from 'vitest';
import { computeAdaptiveStep, findSafeSliceIndex } from '../hooks/useAnimatedStreamText';
import {
  TOUR_STORAGE_KEY,
  BRIEF_TOUR_STEPS,
  FULL_TOUR_STEPS,
  getTourSteps,
  computeTooltipPosition,
} from '../lib/tour/tourSteps';
import { DICTIONARIES } from '../lib/i18n';
import { useUIStore } from '../store/useUIStore';

const ROOT = process.cwd();

function boxOverlap(a, b, minGap = 0) {
  return !(
    a.right + minGap <= b.left ||
    a.left >= b.right + minGap ||
    a.bottom + minGap <= b.top ||
    a.top >= b.bottom + minGap
  );
}

describe('Etapa E22 — Animação Adaptativa no Chat & Sistema de Tour Guiado', () => {
  beforeEach(() => {
    const store = new Map();
    globalThis.localStorage = {
      getItem: (k) => (store.has(k) ? store.get(k) : null),
      setItem: (k, v) => store.set(k, String(v)),
      removeItem: (k) => store.delete(k),
      clear: () => store.clear(),
    };
    useUIStore.setState({
      activeTab: 'dashboard',
      onboardingCompleted: false,
      tourStatus: 'pending',
      tourActive: false,
      tourMode: 'brief',
      tourStepIndex: 0,
      chatResponseAnimation: true,
    });
  });

  it('computeAdaptiveStep escala passo proporcionalmente ao tamanho restante e deltaMs', () => {
    expect(computeAdaptiveStep(0)).toBe(0);
    expect(computeAdaptiveStep(-10)).toBe(0);

    const shortStep = computeAdaptiveStep(12, 16.67);
    const mediumStep = computeAdaptiveStep(140, 16.67);
    const longStep = computeAdaptiveStep(900, 16.67);
    expect(shortStep).toBeGreaterThanOrEqual(2);
    expect(mediumStep).toBeGreaterThan(shortStep);
    expect(longStep).toBeGreaterThan(mediumStep);

    const slowFrameStep = computeAdaptiveStep(500, 50);
    const normalFrameStep = computeAdaptiveStep(500, 16.67);
    expect(slowFrameStep).toBeGreaterThan(normalFrameStep);
    expect(computeAdaptiveStep(3, 100)).toBe(3);
  });

  it('findSafeSliceIndex preserva [[WikiLinks]] e fórmulas KaTeX $...$ inteiros', () => {
    const wikiSample = 'Consulte [[Redes Neurais Artificiais]] para revisar.';
    const openWikiIdx = wikiSample.indexOf('[[') + 8;
    const wikiSlice = findSafeSliceIndex(wikiSample, openWikiIdx);
    expect(wikiSlice).toBeGreaterThanOrEqual(wikiSample.indexOf(']]') + 2);

    const mathSample = 'A equação é $E = mc^2$ na física moderna.';
    const openMathIdx = mathSample.indexOf('$') + 4;
    const mathSlice = findSafeSliceIndex(mathSample, openMathIdx);
    expect(mathSlice).toBeGreaterThanOrEqual(mathSample.lastIndexOf('$') + 1);

    expect(findSafeSliceIndex(wikiSample, 999)).toBe(wikiSample.length);
    expect(findSafeSliceIndex(wikiSample, 0)).toBe(0);
  });

  it('BRIEF_TOUR_STEPS (6) e FULL_TOUR_STEPS (11) têm traduções nos 3 idiomas', () => {
    expect(BRIEF_TOUR_STEPS).toHaveLength(6);
    expect(FULL_TOUR_STEPS).toHaveLength(11);
    expect(getTourSteps('brief')).toBe(BRIEF_TOUR_STEPS);
    expect(getTourSteps('full')).toBe(FULL_TOUR_STEPS);

    for (const step of [...BRIEF_TOUR_STEPS, ...FULL_TOUR_STEPS]) {
      expect(step.id).toBeTruthy();
      expect(step.tab).toBeTruthy();
      expect(step.target).toMatch(/^\[data-tour="[^"]+"\]$/);

      for (const locale of ['pt-BR', 'en-US', 'es-ES']) {
        expect(DICTIONARIES[locale][step.titleKey], `${locale}:${step.titleKey}`).toBeTruthy();
        expect(DICTIONARIES[locale][step.descKey], `${locale}:${step.descKey}`).toBeTruthy();
        expect(DICTIONARIES[locale][step.tipKey], `${locale}:${step.tipKey}`).toBeTruthy();
      }
    }
  });

  it('computeTooltipPosition garante ausência de colisão geométrica com o alvo ou faz fallback centralizado', () => {
    const viewport = { width: 1280, height: 800 };
    const cardSize = { width: 348, height: 230 };
    const sampleTargets = [
      { left: 16, top: 80, right: 240, bottom: 124, width: 224, height: 44 }, // sidebar esquerda
      { left: 960, top: 14, right: 1120, bottom: 52, width: 160, height: 38 }, // header direito
      { left: 480, top: 720, right: 820, bottom: 780, width: 340, height: 60 }, // rodapé
    ];

    for (const target of sampleTargets) {
      const pos = computeTooltipPosition(target, viewport, cardSize);
      expect(pos.centered).toBe(false);
      const cardBox = {
        left: pos.left,
        top: pos.top,
        right: pos.left + pos.width,
        bottom: pos.top + cardSize.height,
      };
      expect(boxOverlap(cardBox, target, 4)).toBe(false);
      expect(cardBox.left).toBeGreaterThanOrEqual(16);
      expect(cardBox.top).toBeGreaterThanOrEqual(16);
      expect(cardBox.right).toBeLessThanOrEqual(viewport.width - 16);
      expect(cardBox.bottom).toBeLessThanOrEqual(viewport.height - 16);
    }

    // Alvo nulo ou viewport estreita cai no centro com segurança
    expect(computeTooltipPosition(null, viewport, cardSize).centered).toBe(true);
    const mobileCentered = computeTooltipPosition(
      { left: 10, top: 10, right: 350, bottom: 580, width: 340, height: 570 },
      { width: 360, height: 600 },
      cardSize
    );
    expect(mobileCentered.centered).toBe(true);
  });

  it('useUIStore gerencia ciclo completo do tour e toggle de animação do chat', () => {
    useUIStore.getState().startTour('brief');
    expect(useUIStore.getState().tourActive).toBe(true);
    expect(useUIStore.getState().tourMode).toBe('brief');
    expect(useUIStore.getState().tourStepIndex).toBe(0);

    useUIStore.getState().nextTourStep(6);
    expect(useUIStore.getState().tourStepIndex).toBe(1);
    useUIStore.getState().prevTourStep();
    expect(useUIStore.getState().tourStepIndex).toBe(0);

    useUIStore.getState().goToTourStep(5);
    useUIStore.getState().nextTourStep(6);
    expect(useUIStore.getState().tourActive).toBe(false);
    expect(useUIStore.getState().tourStatus).toBe('completed');
    expect(localStorage.getItem(TOUR_STORAGE_KEY)).toBe('completed');
    expect(localStorage.getItem('nexomente_onboarding_done')).toBe('true');

    useUIStore.getState().startTour('full');
    expect(useUIStore.getState().tourMode).toBe('full');
    useUIStore.getState().finishTour('skipped');
    expect(useUIStore.getState().tourActive).toBe(false);
    expect(useUIStore.getState().tourStatus).toBe('skipped');
    expect(localStorage.getItem(TOUR_STORAGE_KEY)).toBe('skipped');

    useUIStore.getState().toggleChatResponseAnimation();
    expect(useUIStore.getState().chatResponseAnimation).toBe(false);
    expect(localStorage.getItem('nexomente_chat_animation')).toBe('false');
  });

  it('contratos estruturais: App, BasicSettingsView, AICopilotDrawer, Sidebar e Header expõem integrações e âncoras', () => {
    const appSrc = fs.readFileSync(path.join(ROOT, 'app/src/App.jsx'), 'utf8');
    const settingsSrc = fs.readFileSync(path.join(ROOT, 'app/src/components/settings/BasicSettingsView.jsx'), 'utf8');
    const copilotSrc = fs.readFileSync(path.join(ROOT, 'app/src/components/ai/AICopilotDrawer.jsx'), 'utf8');
    const sidebarSrc = fs.readFileSync(path.join(ROOT, 'app/src/components/layout/Sidebar.jsx'), 'utf8');
    const headerSrc = fs.readFileSync(path.join(ROOT, 'app/src/components/layout/Header.jsx'), 'utf8');

    expect(appSrc).toContain('AppTourOverlay');
    expect(appSrc).toMatch(/startTour\(['"]brief['"]\)/);
    expect(settingsSrc).toContain('toggle-chat-animation');
    expect(settingsSrc).toContain('btn-start-brief-tour');
    expect(settingsSrc).toContain('btn-start-full-tour');
    expect(settingsSrc).toContain('data-tour="open-advanced-settings"');
    expect(copilotSrc).toContain('AnimatedCopilotText');
    expect(copilotSrc).toMatch(/isStreaming:\s*false,\s*animate:\s*false,/);
    expect(sidebarSrc).toContain('data-tour={`nav-${item.id}`}');
    expect(sidebarSrc).toContain('data-tour="sidebar-kora"');
    expect(headerSrc).toContain('data-tour="header-copilot"');
    expect(headerSrc).toContain('data-tour="header-pomodoro"');
    expect(headerSrc).toContain('data-tour="header-theme"');
  });
});
