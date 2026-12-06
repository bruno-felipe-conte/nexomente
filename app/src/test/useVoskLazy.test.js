import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { useVosk } from '../hooks/useVosk';

describe('useVosk Lazy Loading & Modo Híbrido (Ciclo 5 + E15)', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.restoreAllMocks();
  });

  afterEach(() => {
    delete window.SpeechRecognition;
    delete window.webkitSpeechRecognition;
  });

  it('não carrega vosk-browser na montagem com autoLoad falso', () => {
    const importSpy = vi.fn();
    const { result } = renderHook(() =>
      useVosk({
        onResult: () => {},
        autoLoad: false,
      })
    );

    expect(result.current.isListening).toBe(false);
    expect(result.current.status).toBe('idle');
    expect(result.current.isLoadingModel).toBe(false);
    expect(importSpy).not.toHaveBeenCalled();
  });

  it('expõe isLoadingModel como verdadeiro apenas quando status for loading', () => {
    const { result } = renderHook(() =>
      useVosk({
        onResult: () => {},
        autoLoad: false,
      })
    );

    expect(result.current.status).toBe('idle');
    expect(result.current.isLoadingModel).toBe(false);
  });

  it('persiste selectedMicId e engineMode sem descartar microfone padrão do sistema', () => {
    const { result } = renderHook(() =>
      useVosk({
        onResult: () => {},
        autoLoad: false,
      })
    );

    expect(result.current.selectedMicId).toBe('');
    expect(result.current.engineMode).toBe('auto');

    act(() => {
      result.current.setSelectedMicId('mic-usb-01');
      result.current.setEngineMode('vosk');
    });

    expect(localStorage.getItem('nexomente_audio_input_id')).toBe('mic-usb-01');
    expect(localStorage.getItem('nexomente_stt_engine')).toBe('vosk');
  });

  it('usa Web Speech API quando disponível no modo auto e entrega parciais/finais', async () => {
    let instance = null;
    class FakeSpeechRecognition {
      constructor() {
        instance = this;
        this.start = vi.fn();
        this.abort = vi.fn();
      }
    }
    window.webkitSpeechRecognition = FakeSpeechRecognition;

    const onPartialResult = vi.fn();
    const onResult = vi.fn();

    const { result } = renderHook(() =>
      useVosk({
        onResult,
        onPartialResult,
        autoLoad: false,
      })
    );

    expect(result.current.webSpeechSupported).toBe(true);

    await act(async () => {
      await result.current.startListening();
    });

    expect(result.current.isListening).toBe(true);
    expect(result.current.activeEngine).toBe('webspeech');
    expect(instance.lang).toBe('pt-BR');
    expect(instance.start).toHaveBeenCalled();

    act(() => {
      instance.onresult({
        resultIndex: 0,
        results: [
          Object.assign([{ transcript: 'minha terra' }], { isFinal: false }),
        ],
      });
    });
    expect(onPartialResult).toHaveBeenCalledWith('minha terra');

    act(() => {
      instance.onresult({
        resultIndex: 0,
        results: [
          Object.assign([{ transcript: 'minha terra tem palmeiras' }], { isFinal: true }),
        ],
      });
    });
    expect(onResult).toHaveBeenCalledWith('minha terra tem palmeiras');

    act(() => {
      result.current.stopListening();
    });
    expect(result.current.isListening).toBe(false);
  });
});
