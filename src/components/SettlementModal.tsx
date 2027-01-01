import React from 'react';
import { getWildTileId } from '@shared/tiles';
import type { PublicGameState } from '@shared/types';
import { MahjongTile } from './MahjongTile';

interface SettlementModalProps {
  state: PublicGameState;
  onNextRound: () => void;
  onBackToLobby: () => void;
}

export const SettlementModal: React.FC<SettlementModalProps> = ({
  state,
  onNextRound,
  onBackToLobby,
}) => {
  const s = state.settlement;
  if (!s) return null;

  const wildId = getWildTileId(state.rules.province, state.rules.gdWildcardRedDragon);
  const myDelta = s.deltaBySeat[state.viewerSeat] ?? 0;
  const didIWin = s.winners.some((w) => w.seat === state.viewerSeat);

  return (
    <div className="modal-backdrop">
      <div
        className="glass-panel animate-fade-up no-scrollbar"
        style={{
          width: '100%',
          maxWidth: 640,
          maxHeight: '88dvh',
          overflowY: 'auto',
          borderRadius: 24,
          padding: '22px 20px',
        }}
      >
        <div style={{ textAlign: 'center', marginBottom: 16 }}>
          <div style={{ fontSize: 13, color: 'var(--accent)', fontWeight: 700, letterSpacing: 1.5 }}>
            第 {s.roundNumber} 局结算
          </div>
          <h2
            style={{
              margin: '6px 0',
              fontSize: 28,
              fontWeight: 900,
              color: s.isDraw ? '#e2e8f0' : didIWin ? '#fde047' : '#fca5a5',
            }}
          >
            {s.isDraw ? '荒庄流局' : didIWin ? '🎉 恭喜胡牌！' : `${s.winners[0]?.name} 拔得头筹`}
          </h2>
          <div style={{ fontSize: 15, fontWeight: 800, color: myDelta >= 0 ? '#86efac' : '#fca5a5' }}>
            本局战绩：{myDelta >= 0 ? `+${myDelta}` : myDelta} 分
          </div>
        </div>

        {/* Starting Hu bonuses (Changsha) */}
        {s.startingHus.length > 0 && (
          <div
            style={{
              background: 'rgba(245,158,11,0.14)',
              border: '1px solid rgba(245,158,11,0.4)',
              borderRadius: 12,
              padding: '8px 12px',
              marginBottom: 12,
              fontSize: 13,
            }}
          >
            {s.startingHus.map((sh, i) => (
              <div key={i}>
                ⚡ 起手胡：<b>{sh.playerName}</b> — {sh.patterns.join('、')}
              </div>
            ))}
          </div>
        )}

        {/* Winning hands */}
        {s.winners.map((w) => (
          <div
            key={w.seat}
            style={{
              background: 'rgba(255,255,255,0.06)',
              border: '1px solid var(--border-gold)',
              borderRadius: 16,
              padding: 14,
              marginBottom: 12,
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
              <div style={{ fontWeight: 900, fontSize: 16 }}>
                {state.players[w.seat]?.avatar} {w.name}
                <span
                  style={{
                    marginLeft: 8,
                    fontSize: 12,
                    padding: '2px 8px',
                    borderRadius: 999,
                    background: w.fromSeat === null ? '#dc2626' : '#d97706',
                    color: '#fff',
                  }}
                >
                  {w.fromSeat === null ? '自摸' : '接炮胡'}
                </span>
              </div>
              <div style={{ color: '#fde047', fontWeight: 900, fontSize: 17 }}>
                {w.evaluation.multiplier}倍 {s.horseHitCount > 0 ? `×马${1 + s.horseHitCount}` : ''}
              </div>
            </div>

            {/* Melds + Hand */}
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, alignItems: 'center', marginBottom: 10 }}>
              {w.melds.map((m, mi) => (
                <div
                  key={mi}
                  style={{
                    display: 'inline-flex',
                    gap: 1,
                    padding: '2px 4px',
                    borderRadius: 6,
                    background: 'rgba(0,0,0,0.28)',
                  }}
                >
                  {m.tiles.map((t, ti) => (
                    <MahjongTile
                      key={ti}
                      tile={t}
                      size="sm"
                      faceDown={m.type === 'an_gang' && ti < 2}
                    />
                  ))}
                </div>
              ))}
              <div style={{ display: 'inline-flex', flexWrap: 'wrap', gap: 2 }}>
                {w.hand.map((t, hi) => (
                  <MahjongTile
                    key={hi}
                    tile={t}
                    size="sm"
                    isWild={wildId !== null && t === wildId}
                    highlight={t === w.winTile && hi === w.hand.lastIndexOf(w.winTile)}
                  />
                ))}
              </div>
            </div>

            {/* Fan tags */}
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
              {w.evaluation.patterns.map((p, pi) => (
                <span
                  key={pi}
                  style={{
                    background: 'var(--accent-soft)',
                    border: '1px solid var(--border-gold)',
                    color: '#fde68a',
                    padding: '3px 10px',
                    borderRadius: 999,
                    fontSize: 12,
                    fontWeight: 800,
                  }}
                >
                  {p.name} {p.fan > 0 ? `+${p.fan}番` : ''}
                </span>
              ))}
            </div>
          </div>
        ))}

        {/* Horses / Birds summary */}
        {s.horses.length > 0 && (
          <div style={{ marginBottom: 12, display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <span style={{ fontSize: 13, fontWeight: 800, color: 'var(--accent)' }}>
              {state.rules.province === 'guangdong' ? '买马结果' : '扎鸟结果'}（中{s.horseHitCount}）：
            </span>
            {s.horses.map((h, i) => (
              <MahjongTile key={i} tile={h.tile} size="xs" highlight={h.isHit} />
            ))}
          </div>
        )}

        {/* Extra notes (查花猪 / 查大叫) */}
        {s.extraNotes.length > 0 && (
          <div
            style={{
              background: 'rgba(255,255,255,0.05)',
              borderRadius: 12,
              padding: '8px 12px',
              marginBottom: 12,
              fontSize: 12.5,
              color: 'var(--text-muted)',
            }}
          >
            {s.extraNotes.map((n, i) => (
              <div key={i}>• {n}</div>
            ))}
          </div>
        )}

        {/* Scoreboard */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(2, 1fr)',
            gap: 8,
            marginBottom: 14,
          }}
        >
          {state.players.map((p) => {
            const d = s.deltaBySeat[p.seat] ?? 0;
            return (
              <div
                key={p.seat}
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  padding: '9px 12px',
                  borderRadius: 12,
                  background: p.seat === state.viewerSeat ? 'rgba(240,193,90,0.14)' : 'rgba(255,255,255,0.05)',
                  border: p.seat === state.viewerSeat ? '1px solid var(--border-gold)' : '1px solid transparent',
                }}
              >
                <div style={{ fontSize: 13.5, fontWeight: 700 }}>
                  {p.avatar} {p.name}
                </div>
                <div style={{ textAlign: 'right' }}>
                  <div style={{ fontSize: 13, fontWeight: 900, color: d > 0 ? '#86efac' : d < 0 ? '#fca5a5' : 'var(--text-muted)' }}>
                    {d > 0 ? `+${d}` : d}
                  </div>
                  <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>总分 {p.score}</div>
                </div>
              </div>
            );
          })}
        </div>

        {/* AI witty comment */}
        {s.aiComment && (
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 10,
              background: 'rgba(0,0,0,0.28)',
              padding: '10px 14px',
              borderRadius: 14,
              marginBottom: 16,
              fontSize: 13,
            }}
          >
            <span style={{ fontSize: 22 }}>{s.aiComment.avatar}</span>
            <div>
              <b style={{ color: 'var(--accent)' }}>{s.aiComment.name}：</b>
              {s.aiComment.text}
            </div>
          </div>
        )}

        <div style={{ display: 'flex', gap: 10 }}>
          <button
            type="button"
            className="btn-ghost"
            onClick={onBackToLobby}
            style={{ flex: 1, padding: '12px 14px', fontSize: 15, fontWeight: 700 }}
          >
            返回茶馆
          </button>
          <button
            type="button"
            className="btn-gold"
            onClick={onNextRound}
            style={{ flex: 2, padding: '12px 14px', fontSize: 16 }}
          >
            再来一局 🔥
          </button>
        </div>
      </div>
    </div>
  );
};
