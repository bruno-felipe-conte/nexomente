import { useState, useEffect, useRef, useCallback } from 'react';

export function prefersReducedMotion() {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }
  try {
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  } catch {
    return false;
  }
}

export function computeAdaptiveStep(remainingChars, deltaMs = 16.67) {
  if (!Number.isFinite(remainingChars) || remainingChars <= 0) return 0;

  let baseStep;
  if (remainingChars <= 20) {
    baseStep = Math.max(2, Math.ceil(remainingChars * 0.35));
  } else if (remainingChars <= 150) {
    baseStep = Math.max(4, Math.ceil(remainingChars * 0.14));
  } else if (remainingChars <= 600) {
    baseStep = Math.max(8, Math.ceil(remainingChars * 0.08));
  } else {
    baseStep = Math.max(16, Math.ceil(remainingChars * 0.06));
  }

  const normalizedDelta = Number.isFinite(deltaMs) && deltaMs > 0 ? deltaMs : 16.67;
  const frameScale = Math.min(4, Math.max(1, normalizedDelta / 16.67));
  return Math.min(remainingChars, Math.ceil(baseStep * frameScale));
}

export function findSafeSliceIndex(fullText, targetIndex) {
  if (typeof fullText !== 'string') return 0;
  const totalLen = fullText.length;
  if (!Number.isFinite(targetIndex) || targetIndex <= 0) return 0;
  if (targetIndex >= totalLen) return totalLen;

  let safeIdx = Math.floor(targetIndex);

  // Evita quebrar no meio de [[WikiLink]]
  const before = fullText.slice(0, safeIdx);
  const lastOpenWiki = before.lastIndexOf('[[');
  const lastCloseWiki = before.lastIndexOf(']]');
  if (lastOpenWiki !== -1 && lastOpenWiki > lastCloseWiki) {
    const closingIdx = fullText.indexOf(']]', safeIdx);
    if (closingIdx !== -1 && closingIdx - safeIdx <= 60) {
      safeIdx = closingIdx + 2;
    } else {
      safeIdx = lastOpenWiki;
    }
  }

  if (safeIdx >= totalLen) return totalLen;

  // Evita quebrar fórmula KaTeX inline $...$ ou display $$...$$ quando fechamento está próximo
  const currentBefore = fullText.slice(0, safeIdx);
  let unescapedDollarCount = 0;
  for (let i = 0; i < currentBefore.length; i += 1) {
    if (currentBefore[i] === '$' && (i === 0 || currentBefore[i - 1] !== '\\')) {
      if (currentBefore[i + 1] === '$') {
        i += 1;
      }
      unescapedDollarCount += 1;
    }
  }
  if (unescapedDollarCount % 2 === 1) {
    const nextDollar = fullText.indexOf('$', safeIdx);
    if (nextDollar !== -1 && nextDollar - safeIdx <= 80) {
      const afterClosing = fullText[nextDollar + 1] === '$' ? nextDollar + 2 : nextDollar + 1;
      safeIdx = Math.min(totalLen, afterClosing);
    }
  }

  if (safeIdx >= totalLen) return totalLen;

  // Alinhamento suave ao próximo espaço para evitar cortar palavras curtas ao meio
  if (safeIdx > 0 && !/\s/.test(fullText[safeIdx]) && !/\s/.test(fullText[safeIdx - 1])) {
    const lookahead = fullText.slice(safeIdx, Math.min(totalLen, safeIdx + 10));
    const spaceOffset = lookahead.search(/\s/);
    if (spaceOffset > 0) {
      safeIdx += spaceOffset + 1;
    }
  }

  return Math.min(totalLen, Math.max(0, safeIdx));
}

/**
 * Hook de animação typewriter suave e adaptativa a ~60fps para respostas do chat.
 */
export function useAnimatedStreamText({
  text = '',
  isStreaming = false,
  animate = false,
  enabled = true,
}) {
  const safeText = typeof text === 'string' ? text : String(text || '');
  const reduced = prefersReducedMotion();
  const shouldAnimate = Boolean(animate && enabled && !reduced);

  const [revealedLen, setRevealedLen] = useState(() => (shouldAnimate ? 0 : safeText.length));
  const [skipped, setSkipped] = useState(false);

  const revealedRef = useRef(shouldAnimate ? 0 : safeText.length);
  const textRef = useRef(safeText);

  useEffect(() => {
    textRef.current = safeText;

    if (!shouldAnimate || skipped) {
      revealedRef.current = safeText.length;
      return undefined;
    }

    if (typeof window === 'undefined' || typeof window.requestAnimationFrame !== 'function') {
      return undefined;
    }

    if (revealedRef.current > safeText.length) {
      revealedRef.current = safeText.length;
    }

    if (revealedRef.current >= safeText.length) {
      return undefined;
    }

    let rafId = 0;
    let lastTs = 0;

    const tick = (ts) => {
      const targetText = textRef.current;
      const total = targetText.length;
      const current = revealedRef.current > total ? 0 : revealedRef.current;

      if (current >= total) {
        return;
      }

      const deltaMs = lastTs ? ts - lastTs : 16.67;
      lastTs = ts;

      const step = computeAdaptiveStep(total - current, deltaMs);
      const nextRaw = Math.min(total, current + step);
      const nextSafe = findSafeSliceIndex(targetText, nextRaw);
      const finalIdx = nextSafe > current ? nextSafe : nextRaw;

      revealedRef.current = finalIdx;
      setRevealedLen(finalIdx);

      if (finalIdx < total) {
        rafId = window.requestAnimationFrame(tick);
      }
    };

    rafId = window.requestAnimationFrame(tick);
    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [safeText, shouldAnimate, skipped]);

  const skip = useCallback(() => {
    revealedRef.current = textRef.current.length;
    setSkipped(true);
    setRevealedLen(textRef.current.length);
  }, []);

  if (!shouldAnimate || skipped) {
    return {
      displayedText: safeText,
      isAnimating: Boolean(isStreaming && !skipped && shouldAnimate),
      skip,
    };
  }

  const hasRaf = typeof window !== 'undefined' && typeof window.requestAnimationFrame === 'function';
  if (!hasRaf) {
    return {
      displayedText: safeText,
      isAnimating: Boolean(isStreaming),
      skip,
    };
  }

  const clampedLen = Math.min(revealedLen, safeText.length);
  const displayedText = clampedLen >= safeText.length ? safeText : safeText.slice(0, clampedLen);
  const isAnimating = Boolean(isStreaming || clampedLen < safeText.length);

  return { displayedText, isAnimating, skip };
}
