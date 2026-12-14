import React, { useEffect, useRef } from 'react';
import PropTypes from 'prop-types';
import { FastForward } from 'lucide-react';
import CopilotMessageContent from './CopilotMessageContent';
import { useAnimatedStreamText } from '../../hooks/useAnimatedStreamText';
import { useTranslation } from '../../lib/i18n';

export default function AnimatedCopilotText({
  text = '',
  isStreaming = false,
  animate = false,
  enabled = true,
  isUser = false,
  onOpenWikiLink,
  onComplete,
  onAnimatingChange,
}) {
  const { t } = useTranslation();
  const { displayedText, isAnimating, skip } = useAnimatedStreamText({
    text,
    isStreaming,
    animate: !isUser && animate,
    enabled,
  });

  const completedRef = useRef(false);

  useEffect(() => {
    onAnimatingChange?.(isAnimating);
  }, [isAnimating, onAnimatingChange]);

  useEffect(() => {
    if (animate && !isStreaming && !isAnimating && !completedRef.current) {
      completedRef.current = true;
      onComplete?.();
    }
  }, [animate, isStreaming, isAnimating, onComplete]);

  if (!isUser && isStreaming && !text) {
    return (
      <div
        className="flex items-center gap-2 py-0.5 text-nx-dim text-[11px]"
        aria-live="polite"
        data-testid="copilot-typing-indicator"
      >
        <span className="inline-flex items-center gap-1" aria-hidden="true">
          <span className="nx-typing-dot" style={{ animationDelay: '0ms' }} />
          <span className="nx-typing-dot" style={{ animationDelay: '160ms' }} />
          <span className="nx-typing-dot" style={{ animationDelay: '320ms' }} />
        </span>
        <span>{t('copilot.generating', 'Gerando resposta...')}</span>
      </div>
    );
  }

  return (
    <div className="space-y-1.5">
      <div className="relative">
        <CopilotMessageContent
          content={displayedText}
          isUser={isUser}
          onOpenWikiLink={onOpenWikiLink}
        />
        {!isUser && (isStreaming || isAnimating) && (
          <span
            className="nx-chat-cursor inline-block w-1.5 h-3.5 bg-nx-primary ml-1 align-middle rounded-sm"
            aria-hidden="true"
          />
        )}
      </div>

      {!isUser && isAnimating && text && (
        <div className="flex justify-end">
          <button
            type="button"
            data-testid="copilot-skip-animation"
            onClick={skip}
            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-nx-depth/80 hover:bg-nx-overlay border border-nx-border/70 text-[10px] font-medium text-nx-dim hover:text-nx-bright transition-colors cursor-pointer"
          >
            <FastForward size={10} className="text-nx-primary" />
            <span>{t('copilot.skipAnimation', 'Mostrar tudo')}</span>
          </button>
        </div>
      )}
    </div>
  );
}

AnimatedCopilotText.propTypes = {
  text: PropTypes.string,
  isStreaming: PropTypes.bool,
  animate: PropTypes.bool,
  enabled: PropTypes.bool,
  isUser: PropTypes.bool,
  onOpenWikiLink: PropTypes.func,
  onComplete: PropTypes.func,
  onAnimatingChange: PropTypes.func,
};
