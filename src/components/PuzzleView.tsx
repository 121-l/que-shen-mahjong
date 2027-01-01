import React, { useState } from 'react';
import { ArrowLeft, CheckCircle2, HelpCircle, RotateCcw, Star, XCircle } from 'lucide-react';
import { MAHJONG_PUZZLES } from '@shared/puzzles';
import { getTileName, PROVINCE_MAP } from '@shared/tiles';
import type { PuzzleDef } from '@shared/types';
import { soundEngine } from '../audio/soundEngine';
import { MahjongTile } from './MahjongTile';

interface PuzzleViewProps {
  puzzleStars: Record<string, number>;
  onSolve: (puzzleId: string, stars: number, reward: number) => void;
  onBack: () => void;
}

export const PuzzleView: React.FC<PuzzleViewProps> = ({ puzzleStars, onSolve, onBack }) => {
  const [active, setActive] = useState<PuzzleDef | null>(null);
  const [selectedIdx, setSelectedIdx] = useState<number | null>(null);
  const [attempts, setAttempts] = useState(0);
  const [result, setResult] = useState<'idle' | 'correct' | 'wrong'>('idle');
  const [wrongTile, setWrongTile] = useState<number | null>(null);

  const openPuzzle = (p: PuzzleDef) => {
    setActive(p);
    setSelectedIdx(null);
    setAttempts(0);
    setResult('idle');
    setWrongTile(null);
  };

  const handleConfirm = (idx: number, tile: number) => {
    if (!active || result === 'correct') return;
    if (selectedIdx !== idx) {
      soundEngine.playTileClick(1.1);
      setSelectedIdx(idx);
      return;
    }

    if (active.answerTiles.includes(tile)) {
      soundEngine.playAction('hu');
      const stars = attempts === 0 ? 3 : attempts === 1 ? 2 : 1;
      setResult('correct');
      onSolve(active.id, stars, active.rewardScore);
    } else {
      soundEngine.playTileClick(0.65);
      setAttempts((a) => a + 1);
      setWrongTile(tile);
      setResult('wrong');
      setSelectedIdx(null);
    }
  };

  if (active) {
    const wildId = active.province === 'guangdong' && active.gdWildcardRedDragon ? 31 : null;
    const isLast = MAHJONG_PUZZLES[MAHJONG_PUZZLES.length - 1].id === active.id;
    const nextIdx = MAHJONG_PUZZLES.findIndex((p) => p.id === active.id) + 1;

    return (
      <div className="app-shell felt-bg safe-area" style={{ padding: 14 }}>
        <div style={{ width: '100%', maxWidth: 760, margin: '0 auto', position: 'relative', zIndex: 2 }}>
          <header style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
            <button type="button" className="btn-ghost" onClick={() => setActive(null)} style={{ padding: '7px 12px', display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: 13 }}>
              <ArrowLeft size={16} /> 关卡列表
            </button>
            <span style={{ fontSize: 12.5, color: 'var(--accent)', fontWeight: 800 }}>
              {PROVINCE_MAP[active.province].name} · 奖励 +{active.rewardScore} 茶币
            </span>
          </header>

          <div className="glass-panel animate-fade-up" style={{ borderRadius: 22, padding: 20 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
              <h2 style={{ margin: 0, fontSize: 21, fontWeight: 900 }}>{active.title}</h2>
              <div style={{ color: '#facc15', fontSize: 14 }}>
                {'★'.repeat(active.difficulty)}{'☆'.repeat(3 - active.difficulty)}
              </div>
            </div>
            <p style={{ margin: '8px 0 16px', fontSize: 13.5, color: 'var(--text-muted)' }}>
              {active.subtitle}（轻点选中，再点一次确认打出）
            </p>

            {/* River context */}
            {active.discardsContext.length > 0 && (
              <div
                style={{
                  background: 'rgba(0,0,0,0.24)',
                  borderRadius: 14,
                  padding: '10px 14px',
                  marginBottom: 16,
                  display: 'flex',
                  alignItems: 'center',
                  gap: 10,
                  flexWrap: 'wrap',
                }}
              >
                <span style={{ fontSize: 12, color: 'var(--text-muted)', fontWeight: 700 }}>牌河参考：</span>
                <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
                  {active.discardsContext.map((t, i) => (
                    <MahjongTile key={i} tile={t} size="sm" />
                  ))}
                </div>
              </div>
            )}

            {/* Hand */}
            <div
              className="no-scrollbar"
              style={{
                display: 'flex',
                flexWrap: 'wrap',
                justifyContent: 'center',
                gap: 5,
                padding: '22px 8px 16px',
                background: 'rgba(0,0,0,0.2)',
                borderRadius: 16,
                marginBottom: 16,
              }}
            >
              {active.hand.map((tile, idx) => (
                <MahjongTile
                  key={`${tile}_${idx}`}
                  tile={tile}
                  size="hand"
                  selected={selectedIdx === idx}
                  isWild={wildId !== null && tile === wildId}
                  onClick={() => handleConfirm(idx, tile)}
                />
              ))}
            </div>

            {result === 'wrong' && (
              <div
                className="animate-fade-up"
                style={{
                  background: 'rgba(185,28,28,0.24)',
                  border: '1px solid rgba(248,113,113,0.55)',
                  borderRadius: 14,
                  padding: 12,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 10,
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13.5, color: '#fecaca' }}>
                  <XCircle size={18} />
                  打【{wrongTile !== null ? getTileName(wrongTile) : ''}】不是最优解哦，再仔细看看牌型！
                </div>
                <button
                  type="button"
                  className="btn-ghost"
                  onClick={() => setResult('idle')}
                  style={{ padding: '5px 10px', fontSize: 12, display: 'inline-flex', alignItems: 'center', gap: 4 }}
                >
                  <RotateCcw size={13} /> 重试
                </button>
              </div>
            )}

            {result === 'correct' && (
              <div
                className="animate-fade-up"
                style={{
                  background: 'rgba(22,163,74,0.2)',
                  border: '1px solid rgba(74,222,128,0.55)',
                  borderRadius: 16,
                  padding: 16,
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 18, fontWeight: 900, color: '#86efac', marginBottom: 8 }}>
                  <CheckCircle2 size={22} />
                  绝妙一手！恭喜过关！
                  <span style={{ color: '#fde047', marginLeft: 'auto', fontSize: 15 }}>
                    {'⭐'.repeat(attempts === 0 ? 3 : attempts === 1 ? 2 : 1)}
                  </span>
                </div>
                <p style={{ margin: '0 0 12px', fontSize: 13.5, lineHeight: 1.6 }}>
                  {active.explanation}
                </p>

                <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap', marginBottom: 14 }}>
                  <span style={{ fontSize: 12.5, fontWeight: 800, color: '#fde047' }}>
                    {active.expectedWaits.length >= 20
                      ? `听牌：全场 ${active.expectedWaits.length} 种牌全听！`
                      : '听牌：'}
                  </span>
                  {active.expectedWaits.length < 20 &&
                    active.expectedWaits.map((w) => (
                      <MahjongTile key={w} tile={w} size="sm" />
                    ))}
                </div>

                <div style={{ display: 'flex', gap: 10 }}>
                  <button type="button" className="btn-ghost" onClick={() => setActive(null)} style={{ flex: 1, padding: 10, fontSize: 14 }}>
                    返回列表
                  </button>
                  {!isLast && (
                    <button
                      type="button"
                      className="btn-gold"
                      onClick={() => openPuzzle(MAHJONG_PUZZLES[nextIdx])}
                      style={{ flex: 2, padding: 10, fontSize: 15 }}
                    >
                      挑战下一关 →
                    </button>
                  )}
                </div>
              </div>
            )}

            {result === 'idle' && (
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12, color: 'var(--text-muted)' }}>
                <HelpCircle size={14} /> 提示：第一次尝试就答对可获得满星 ⭐⭐⭐！
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="app-shell felt-bg safe-area" style={{ padding: 14 }}>
      <div style={{ width: '100%', maxWidth: 820, margin: '0 auto', position: 'relative', zIndex: 2 }}>
        <header style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
          <button type="button" className="btn-ghost" onClick={onBack} style={{ padding: '8px 12px', display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 13 }}>
            <ArrowLeft size={16} /> 返回大厅
          </button>
          <div style={{ fontSize: 13, fontWeight: 800, color: '#fde047' }}>
            ⭐ {Object.values(puzzleStars).reduce((a, b) => a + b, 0)} / {MAHJONG_PUZZLES.length * 3}
          </div>
        </header>

        <div className="glass-panel" style={{ borderRadius: 22, padding: 20, marginBottom: 14 }}>
          <h2 style={{ margin: '0 0 6px', fontSize: 22, fontWeight: 900 }}>🧩 残局闯关 · 雀神试炼</h2>
          <p style={{ margin: 0, fontSize: 13, color: 'var(--text-muted)' }}>
            精选 8 道经典多面听、红中鬼牌、清一色、长沙 258 将与国标九莲宝灯残局，边玩边变强！
          </p>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(230px, 1fr))', gap: 12 }}>
          {MAHJONG_PUZZLES.map((p, idx) => {
            const stars = puzzleStars[p.id] ?? 0;
            return (
              <button
                key={p.id}
                type="button"
                className="card-panel"
                onClick={() => openPuzzle(p)}
                style={{
                  padding: 16,
                  textAlign: 'left',
                  cursor: 'pointer',
                  color: 'var(--text-main)',
                  borderColor: stars > 0 ? 'rgba(250,204,21,0.5)' : 'var(--border-soft)',
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                  <span style={{ fontSize: 11, fontWeight: 800, color: 'var(--accent)' }}>
                    第 {idx + 1} 关 · {PROVINCE_MAP[p.province].shortName}
                  </span>
                  <div style={{ display: 'inline-flex', gap: 2 }}>
                    {[1, 2, 3].map((s) => (
                      <Star
                        key={s}
                        size={14}
                        fill={s <= stars ? '#facc15' : 'none'}
                        color={s <= stars ? '#facc15' : 'rgba(255,255,255,0.28)'}
                      />
                    ))}
                  </div>
                </div>
                <div style={{ fontSize: 15, fontWeight: 900, marginBottom: 4 }}>{p.title}</div>
                <div style={{ fontSize: 12, color: 'var(--text-muted)', lineHeight: 1.4 }}>{p.subtitle}</div>
                <div style={{ marginTop: 10, fontSize: 11.5, color: '#86efac', fontWeight: 700 }}>
                  通关奖励 +{p.rewardScore} 茶币
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
