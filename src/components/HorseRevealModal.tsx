import React, { useEffect, useState } from 'react';
import type { HorseResult, ProvinceId } from '@shared/types';
import { soundEngine } from '../audio/soundEngine';
import { MahjongTile } from './MahjongTile';

interface HorseRevealModalProps {
  province: ProvinceId;
  horses: HorseResult[];
  onDone: () => void;
}

export const HorseRevealModal: React.FC<HorseRevealModalProps> = ({ province, horses, onDone }) => {
  const [revealedCount, setRevealedCount] = useState(0);
  const title = province === 'guangdong' ? '买马开奖仪式' : '扎鸟开奖仪式';
  const hitLabel = province === 'guangdong' ? '中马' : '中鸟';

  useEffect(() => {
    if (revealedCount < horses.length) {
      const t = setTimeout(() => {
        const cur = horses[revealedCount];
        if (cur?.isHit) soundEngine.playHorseHit();
        else soundEngine.playHorseMiss();
        setRevealedCount((c) => c + 1);
      }, 420);
      return () => clearTimeout(t);
    }
    const t2 = setTimeout(() => {
      onDone();
    }, 1050);
    return () => clearTimeout(t2);
  }, [revealedCount, horses, onDone]);

  const hitCount = horses.slice(0, revealedCount).filter((h) => h.isHit).length;

  return (
    <div className="modal-backdrop">
      <div
        className="glass-panel animate-fade-up"
        style={{
          width: '100%',
          maxWidth: 460,
          borderRadius: 24,
          padding: 26,
          textAlign: 'center',
        }}
      >
        <div style={{ fontSize: 13, color: 'var(--accent)', fontWeight: 700, letterSpacing: 2 }}>
          {province === 'guangdong' ? '1 / 5 / 9 / 东 / 红中 中马' : '1 / 5 / 9 / 庄位 中鸟'}
        </div>
        <h2 style={{ margin: '8px 0 18px', fontSize: 26, fontWeight: 900 }}>🐎 {title}</h2>

        <div style={{ display: 'flex', justifyContent: 'center', flexWrap: 'wrap', gap: 14, minHeight: 92 }}>
          {horses.map((h, idx) => {
            const shown = idx < revealedCount;
            return (
              <div
                key={idx}
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  gap: 6,
                }}
              >
                {shown ? (
                  <div className="animate-flip-tile">
                    <MahjongTile tile={h.tile} size="lg" highlight={h.isHit} />
                  </div>
                ) : (
                  <MahjongTile tile={h.tile} size="lg" faceDown />
                )}
                <span
                  style={{
                    fontSize: 12,
                    fontWeight: 800,
                    color: shown ? (h.isHit ? '#fde047' : 'var(--text-muted)') : 'transparent',
                  }}
                >
                  {h.isHit ? `🔥 ${hitLabel}!` : '未中'}
                </span>
              </div>
            );
          })}
        </div>

        <div style={{ marginTop: 18, fontSize: 17, fontWeight: 900, color: hitCount > 0 ? '#fde047' : 'var(--text-muted)' }}>
          {revealedCount < horses.length ? '正在翻牌…' : hitCount > 0 ? `恭喜！共中 ${hitCount} ${hitLabel}，得分 ×${1 + hitCount}！` : '差一点点，下次一定中！'}
        </div>

        <button
          type="button"
          className="btn-ghost"
          onClick={onDone}
          style={{ marginTop: 16, padding: '8px 18px', fontSize: 13 }}
        >
          跳过动画
        </button>
      </div>
    </div>
  );
};
