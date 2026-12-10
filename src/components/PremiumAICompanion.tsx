import React, { useEffect, useRef, useState } from 'react';
import { Bot, Sparkles, X } from 'lucide-react';

interface PremiumAICompanionProps {
  onOpen: () => void;
}

export const PremiumAICompanion: React.FC<PremiumAICompanionProps> = ({ onOpen }) => {
  const [gaze, setGaze] = useState({ x: 0, y: 0 });
  const [hintOpen, setHintOpen] = useState(false);
  const orbRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const followPointer = (event: PointerEvent) => {
      const orb = orbRef.current;
      if (!orb) return;
      const rect = orb.getBoundingClientRect();
      const dx = (event.clientX - (rect.left + rect.width / 2)) / Math.max(1, rect.width * 1.6);
      const dy = (event.clientY - (rect.top + rect.height / 2)) / Math.max(1, rect.height * 1.6);
      setGaze({ x: Math.max(-1, Math.min(1, dx)), y: Math.max(-1, Math.min(1, dy)) });
    };
    window.addEventListener('pointermove', followPointer, { passive: true });
    return () => window.removeEventListener('pointermove', followPointer);
  }, []);

  return (
    <div className="ys-ai-companion" onMouseEnter={() => setHintOpen(true)} onMouseLeave={() => setHintOpen(false)}>
      {hintOpen && (
        <div className="ys-ai-companion-hint">
          <span className="ys-ai-hint-kicker"><Sparkles size={11} /> ORBIT ASSISTANT</span>
          <strong>Need a hand?</strong>
          <span>I'm one click away whenever you need help.</span>
        </div>
      )}
      <button
        type="button"
        className="ys-ai-orb-button"
        ref={orbRef}
        onClick={onOpen}
        aria-label="Open AI assistant"
        title="Open AI assistant"
      >
        <span className="ys-ai-orb-halo" />
        <span className="ys-ai-orb-core">
          <span className="ys-ai-face">
            <span className="ys-ai-eye" style={{ transform: `translate(${gaze.x * 3}px, ${gaze.y * 2}px)` }} />
            <span className="ys-ai-eye" style={{ transform: `translate(${gaze.x * 3}px, ${gaze.y * 2}px)` }} />
            <span className="ys-ai-smile" />
          </span>
        </span>
        <span className="ys-ai-orb-status" />
      </button>
      <button type="button" className="ys-ai-companion-label" onClick={onOpen}>
        <Bot size={13} /> Ask AI
      </button>
    </div>
  );
};
