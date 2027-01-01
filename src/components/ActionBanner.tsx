import React from 'react';
import type { GameState } from '@shared/types';

interface ActionBannerProps {
  effect: GameState['actionEffect'];
}

export const ActionBanner: React.FC<ActionBannerProps> = ({ effect }) => {
  if (!effect) return null;

  const isWin = effect.kind === 'hu' || effect.kind === 'zimo' || effect.kind === 'starting_hu';
  const isGang = effect.kind === 'gang' || effect.kind === 'rain' || effect.kind === 'wind';

  const grad = isWin
    ? 'linear-gradient(180deg, #fff6b8 0%, #fbbf24 50%, #dc2626 100%)'
    : isGang
      ? 'linear-gradient(180deg, #e0f2fe 0%, #38bdf8 55%, #1d4ed8 100%)'
      : 'linear-gradient(180deg, #fef9c3 0%, #f59e0b 100%)';

  return (
    <div
      key={effect.id}
      className="animate-banner"
      style={{
        position: 'fixed',
        top: '44%',
        left: '50%',
        zIndex: 80,
        pointerEvents: 'none',
        textAlign: 'center',
      }}
    >
      <div
        style={{
          fontSize: isWin ? 'clamp(52px, 14vw, 88px)' : 'clamp(44px, 11vw, 72px)',
          fontWeight: 900,
          letterSpacing: 6,
          fontFamily: "'Kaiti SC', 'STKaiti', 'KaiTi', serif",
          background: grad,
          WebkitBackgroundClip: 'text',
          WebkitTextFillColor: 'transparent',
          filter: isWin
            ? 'drop-shadow(0 6px 18px rgba(220,38,38,0.75)) drop-shadow(0 2px 0 rgba(0,0,0,0.8))'
            : 'drop-shadow(0 5px 14px rgba(0,0,0,0.85))',
        }}
      >
        {effect.label}
      </div>
      {effect.sublabel && (
        <div
          style={{
            marginTop: -6,
            display: 'inline-block',
            background: 'rgba(0,0,0,0.68)',
            border: '1px solid rgba(250,204,21,0.55)',
            color: '#fde68a',
            padding: '4px 16px',
            borderRadius: 999,
            fontSize: 15,
            fontWeight: 800,
            letterSpacing: 1,
          }}
        >
          {effect.sublabel}
        </div>
      )}
    </div>
  );
};
