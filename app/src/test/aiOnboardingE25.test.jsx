import React from 'react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { getDefaultAIProvider } from '../lib/bootstrap/appDefaults';
import { diagnoseLocalEndpointError } from '../lib/ai/aiDiagnostics';
import AIOnboardingCard from '../components/ai/AIOnboardingCard';

describe('E25 — IA híbrida no 1º uso & diagnóstico CORS (RF-E25-03)', () => {
  beforeEach(() => {
    localStorage.clear();
    delete window.electronAPI;
  });

  afterEach(() => {
    delete window.electronAPI;
  });

  it('seleciona default por ambiente (http no Web SPA, embedded no Electron)', () => {
    expect(getDefaultAIProvider()).toBe('http');
    window.electronAPI = { embeddedChat: () => Promise.resolve({}) };
    expect(getDefaultAIProvider()).toBe('embedded');
  });

  it('diagnostica CORS, Ollama offline, LM Studio offline e auth 401 sem expor API keys', () => {
    const cors = diagnoseLocalEndpointError('http://localhost:11434/v1?key=sk-secret', 'Blocked by CORS policy');
    expect(cors.code).toBe('cors');
    expect(cors.endpoint).not.toContain('sk-secret');

    const ollama = diagnoseLocalEndpointError('http://localhost:11434/v1', 'Failed to fetch');
    expect(ollama.code).toBe('ollama_offline');

    const lm = diagnoseLocalEndpointError('http://localhost:1234/v1', 'ECONNREFUSED');
    expect(lm.code).toBe('lmstudio_offline');

    const auth = diagnoseLocalEndpointError('https://api.groq.com/openai/v1', '401 Unauthorized');
    expect(auth.code).toBe('auth');
  });

  it('renderiza as 3 opções claras no AIOnboardingCard e persiste dispensa', () => {
    const onUseWithoutAI = vi.fn();
    const onOpenAISettings = vi.fn();
    render(<AIOnboardingCard onUseWithoutAI={onUseWithoutAI} onOpenAISettings={onOpenAISettings} />);

    expect(screen.getByTestId('ai-onboarding-card')).toBeTruthy();
    expect(screen.getByTestId('btn-ai-onboard-none')).toBeTruthy();
    expect(screen.getByTestId('btn-ai-onboard-cloud')).toBeTruthy();
    expect(screen.getByTestId('btn-ai-onboard-local')).toBeTruthy();

    fireEvent.click(screen.getByTestId('btn-ai-onboard-none'));
    expect(localStorage.getItem('nexomente_ai_onboarding_done')).toBe('true');
    expect(onUseWithoutAI).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByTestId('btn-ai-onboard-cloud'));
    expect(onOpenAISettings).toHaveBeenCalledWith('cloud');
  });
});
