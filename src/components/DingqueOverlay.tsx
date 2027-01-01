import React from 'react';
import { recommendDingqueSuit } from '@shared/evaluator';
import { getTileSuit } from '@shared/tiles';
import type { CoreSuit } from '@shared/types';

interface DingqueOverlayProps {
  hand: number[];
  onSelect: (suit: CoreSuit) => void;
}

const SUIT_OPTIONS: { id: CoreSuit; label: string; sample: string; color: string }[] = [
  { id: 'wan', label: '缺万子', sample: '萬', color: '#dc2626' },
  { id: 'tong', label: '缺筒子', sample: '●', color: '#2563eb' },
  { id: 'tiao', label: '缺条子', sample: '竹', color: '#16a34a' },
];

export const DingqueOverlay: React.FC<DingqueOverlayProps> = ({ hand, onSelect }) => {
  const recommended = recommendDingqueSuit(hand);

  return (
    <div className="modal-backdrop">
      <div
        className="glass-panel animate-fade-up"
        style={{
          width: '100%',
          maxWidth: 420,
          borderRadius: 22,
          padding: 24,
          textAlign: 'center',
        }}
      >
        <div style={{ fontSize: 13, color: 'var(--accent)', fontWeight: 700, letterSpacing: 2 }}>
          四川血战 · 开局必选
        </div>
        <h2 style={{ margin: '6px 0 8px', fontSize: 24, fontWeight: 900 }}>请选择定缺花色</h2>
        <p style={{ margin: '0 0 20px', fontSize: 13, color: 'var(--text-muted)' }}>
          必须先打光缺门花色才能胡牌，已为你智能标出最弱一门
        </p>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 12 }}>
          {SUIT_OPTIONS.map((opt) => {
            const count = hand.filter((t) => getTileSuit(t) === opt.id).length;
            const isRec = opt.id === recommended;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => onSelect(opt.id)}
                className={isRec ? 'animate-pulse-glow' : ''}
                style={{
                  position: 'relative',
                  padding: '16px 10px',
                  borderRadius: 16,
                  border: isRec ? '2px solid #facc15' : '1px solid var(--border-soft)',
                  background: isRec ? 'rgba(250,204,21,0.14)' : 'rgba(255,255,255,0.06)',
                  color: 'var(--text-main)',
                  cursor: 'pointer',
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  gap: 6,
                }}
              >
                {isRec && (
                  <span
                    style={{
                      position: 'absolute',
                      top: -10,
                      background: '#facc15',
                      color: '#451a03',
                      fontSize: 11,
                      fontWeight: 900,
                      padding: '2px 8px',
                      borderRadius: 999,
                    }}
                  >
                    推荐
                  </span>
                )}
                <span
                  style={{
                    fontSize: 32,
                    fontWeight: 900,
                    color: opt.color,
                    background: '#fffdf5',
                    width: 52,
                    height: 52,
                    borderRadius: 12,
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    boxShadow: '0 4px 0 #cbd5e1',
                  }}
                >
                  {opt.sample}
                </span>
                <span style={{ fontSize: 15, fontWeight: 800, marginTop: 4 }}>{opt.label}</span>
                <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>手牌 {count} 张</span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
