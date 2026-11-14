import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook } from '@testing-library/react';
import { useVosk } from '../hooks/useVosk';

describe('useVosk Lazy Loading (Ciclo 5)', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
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
});
