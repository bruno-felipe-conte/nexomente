import { describe, it, expect } from 'vitest';
import {
  SOCRATIC_SYSTEM_PROMPT,
  SOCRATIC_MODE_KEY,
  isCompliantSocraticTurn,
  isCleanPedagogicalResponse,
  buildSocraticPrompt,
  getGenerateMapAndPracticePrompt,
} from '../lib/ai/socraticPrompts.js';

describe('Socratic Map & Practice Prompt Builder', () => {
  it('constrói prompt de mapa e prática com tópico e contexto', () => {
    const topic = 'Entropia e Segunda Lei da Termodinâmica';
    const context = 'Nota: Entropia mede o grau de dispersão de energia.';
    const prompt = getGenerateMapAndPracticePrompt(topic, context);

    expect(prompt).toContain('FLUXOGRAMA DEDUTIVO DE RACIOCÍNIO (MERMAID)');
    expect(prompt).toContain('flowchart TD');
    expect(prompt).toContain('classDef current fill:#6366f1');
    expect(prompt).toContain('SÍNTESE CONCEITUAL');
    expect(prompt).toContain('DESAFIOS E TESTES PRÁTICOS (3 a 5 exercícios)');
    expect(prompt).toContain(topic);
    expect(prompt).toContain(context);
  });

  it('constrói prompt padrão gracioso quando tópico e contexto forem omitidos', () => {
    const prompt = getGenerateMapAndPracticePrompt();

    expect(prompt).toContain('FLUXOGRAMA DEDUTIVO DE RACIOCÍNIO (MERMAID)');
    expect(prompt).toContain('SÍNTESE CONCEITUAL');
    expect(prompt).toContain('DESAFIOS E TESTES PRÁTICOS');
  });

  it('preserva os prompts e regras socráticas do LearnHarness', () => {
    expect(SOCRATIC_SYSTEM_PROMPT).toContain('LearnHarness');
    expect(SOCRATIC_SYSTEM_PROMPT).toContain('Árvore Mínima');
    expect(SOCRATIC_SYSTEM_PROMPT).toContain('Checagem Obrigatória');
    expect(SOCRATIC_MODE_KEY).toBe('nexomente_copilot_mode');
    expect(isCompliantSocraticTurn('O que você conclui sobre a entropia no universo?')).toBe(true);
    expect(isCompliantSocraticTurn('Aqui está o resumo.')).toBe(false);
  });
});
