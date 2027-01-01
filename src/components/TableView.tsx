import React, { useEffect, useMemo, useState } from 'react';
import {
  Compass,
  Eye,
  EyeOff,
  Home,
  MessageCircle,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react';
import { analyzeDiscardOptions, getWaitingTiles, hasDingqueTile } from '@shared/evaluator';
import { buildVisibleCountsForSeat, getSelfActions } from '@shared/engine';
import { getCoreSuitLabel, getTileName, getTileSuit, getWildTileId, PROVINCE_MAP } from '@shared/tiles';
import type {
  ChatBubble,
  CoreSuit,
  PendingActionOption,
  PublicGameState,
  PublicPlayerState,
} from '@shared/types';
import { ActionBanner } from './ActionBanner';
import { DingqueOverlay } from './DingqueOverlay';
import { HorseRevealModal } from './HorseRevealModal';
import { MahjongTile } from './MahjongTile';
import { SettlementModal } from './SettlementModal';

const QUICK_CHATS = [
  { emoji: '☕', text: '饮茶先，慢慢打！' },
  { emoji: '🔥', text: '快点出牌，手痒了！' },
  { emoji: '🙏', text: '求一张自摸好不好！' },
  { emoji: '😏', text: '这把我看你要点炮咯！' },
  { emoji: '😱', text: '哇，你做大牌啊！' },
  { emoji: '🍀', text: '好运来，买马全中！' },
];

interface TableViewProps {
  state: PublicGameState;
  showRadar: boolean;
  onToggleRadar: () => void;
  onToggleSound: () => void;
  onDiscard: (tile: number) => void;
  onSelfHu: () => void;
  onSelfGang: (tile: number, gangType: 'an_gang' | 'bu_gang') => void;
  onClaim: (opt: PendingActionOption) => void;
  onDingque: (suit: CoreSuit) => void;
  onNextRound: () => void;
  onSendChat: (text: string, emoji?: string) => void;
  onBackToLobby: () => void;
  activeBubbles: Record<number, ChatBubble>;
  roomBadge?: string;
}

export const TableView: React.FC<TableViewProps> = ({
  state,
  showRadar,
  onToggleRadar,
  onToggleSound,
  onDiscard,
  onSelfHu,
  onSelfGang,
  onClaim,
  onDingque,
  onNextRound,
  onSendChat,
  onBackToLobby,
  activeBubbles,
  roomBadge,
}) => {
  const [selectedIdx, setSelectedIdx] = useState<number | null>(null);
  const [showChatMenu, setShowChatMenu] = useState(false);
  const [showHorseModal, setShowHorseModal] = useState(false);
  const [horseShownForRound, setHorseShownForRound] = useState<number>(-1);
  const [showLogDrawer, setShowLogDrawer] = useState(false);

  const mySeat = state.viewerSeat;
  const me = state.players[mySeat] ?? state.players[0];
  const rightSeat = (mySeat + 1) % 4;
  const topSeat = (mySeat + 2) % 4;
  const leftSeat = (mySeat + 3) % 4;
  const rightP = state.players[rightSeat];
  const topP = state.players[topSeat];
  const leftP = state.players[leftSeat];

  const wildId = getWildTileId(state.rules.province, state.rules.gdWildcardRedDragon);
  const isMyTurn = state.phase === 'play' && state.currentSeat === mySeat && !me.hasHu;
  const myClaimOptions =
    state.phase === 'claim' && state.pendingClaim && !state.pendingClaim.respondedSeats[mySeat]
      ? state.pendingClaim.optionsBySeat[mySeat] ?? []
      : [];

  // Reset tile selection on turn change
  useEffect(() => {
    setSelectedIdx(null);
  }, [state.phase, state.currentSeat, state.roundNumber, me.hand.length]);

  // Trigger Horse / Bird flip ceremony before settlement
  useEffect(() => {
    if (
      state.phase === 'round_end' &&
      state.settlement &&
      state.settlement.horses.length > 0 &&
      horseShownForRound !== state.roundNumber
    ) {
      setShowHorseModal(true);
      setHorseShownForRound(state.roundNumber);
    }
  }, [state.phase, state.settlement, state.roundNumber, horseShownForRound]);

  // Visible counts for radar & waits
  const visibleCounts = useMemo(
    () => buildVisibleCountsForSeat(state, mySeat),
    [state, mySeat],
  );

  // Discard analysis (shanten + waits + ukeire) when it's my turn
  const discardAnalysisMap = useMemo(() => {
    const map = new Map<number, ReturnType<typeof analyzeDiscardOptions>[number]>();
    if (!isMyTurn || me.hand.length % 3 !== 2) return map;
    const list = analyzeDiscardOptions(
      me.hand,
      { rules: state.rules, melds: me.melds, dingque: me.dingque },
      visibleCounts,
    );
    for (const item of list) map.set(item.tile, item);
    return map;
  }, [isMyTurn, me.hand, me.melds, me.dingque, state.rules, visibleCounts]);

  // Current waits when holding 13 tiles (waiting for opponents)
  const currentWaits = useMemo(() => {
    if (me.hand.length % 3 !== 1 || me.hasHu) return [];
    if (state.rules.province === 'sichuan' && hasDingqueTile(me.hand, me.dingque)) return [];
    return getWaitingTiles(me.hand.slice(), {
      rules: state.rules,
      melds: me.melds,
      dingque: me.dingque,
    });
  }, [me.hand, me.melds, me.dingque, me.hasHu, state.rules]);

  // Self actions (自摸 / 暗杠 / 补杠) — reconstruct GameState-like shape minimally
  const selfActions = useMemo(() => {
    if (!isMyTurn) return [];
    return getSelfActions(
      {
        ...(state as unknown as Parameters<typeof getSelfActions>[0]),
        deck: new Array(state.deckRemaining + state.deadWallCount).fill(0),
      },
      mySeat,
    );
  }, [isMyTurn, state, mySeat]);

  const mustPlayDingque =
    state.rules.province === 'sichuan' &&
    me.dingque !== null &&
    hasDingqueTile(me.hand, me.dingque);

  const selectedTile = selectedIdx !== null ? me.hand[selectedIdx] : null;
  const selectedAnalysis = selectedTile !== null ? discardAnalysisMap.get(selectedTile) : undefined;

  const handleTileTap = (idx: number, tile: number) => {
    if (!isMyTurn) return;
    if (mustPlayDingque && getTileSuit(tile) !== me.dingque) return;
    if (selectedIdx === idx) {
      setSelectedIdx(null);
      onDiscard(tile);
    } else {
      setSelectedIdx(idx);
    }
  };

  const renderOpponentCard = (p: PublicPlayerState | undefined, position: 'top' | 'left' | 'right') => {
    if (!p) return null;
    const isTurn = state.phase === 'play' && state.currentSeat === p.seat;
    const bubble = activeBubbles[p.seat];
    const isDealer = state.dealerSeat === p.seat;

    return (
      <div
        style={{
          position: 'relative',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          gap: 3,
          minWidth: position === 'top' ? 160 : 54,
        }}
      >
        {/* AI Chat Bubble */}
        {bubble && (
          <div
            key={bubble.id}
            className="animate-bubble"
            style={{
              position: 'absolute',
              zIndex: 45,
              top: position === 'top' ? '100%' : -8,
              left: position === 'left' ? '105%' : position === 'right' ? 'auto' : '50%',
              right: position === 'right' ? '105%' : 'auto',
              transform: position === 'top' ? 'translateX(-50%)' : 'none',
              marginTop: position === 'top' ? 6 : 0,
              background: '#fffdf5',
              color: '#1e293b',
              padding: '6px 11px',
              borderRadius: 12,
              fontSize: 12,
              fontWeight: 700,
              whiteSpace: 'nowrap',
              maxWidth: 190,
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              boxShadow: '0 6px 18px rgba(0,0,0,0.35)',
              border: '1.5px solid #e5be6c',
              pointerEvents: 'none',
            }}
          >
            {bubble.emoji ? `${bubble.emoji} ` : ''}
            {bubble.text}
          </div>
        )}

        <div
          style={{
            display: 'flex',
            flexDirection: position === 'top' ? 'row' : 'column',
            alignItems: 'center',
            gap: 5,
            padding: position === 'top' ? '5px 12px' : '6px 4px',
            borderRadius: 14,
            background: isTurn ? 'rgba(250,204,21,0.22)' : 'rgba(6,24,19,0.72)',
            border: isTurn ? '1.5px solid #facc15' : '1px solid rgba(255,255,255,0.12)',
            boxShadow: isTurn ? '0 0 16px rgba(250,204,21,0.35)' : 'none',
            width: position === 'top' ? 'auto' : '100%',
            maxWidth: position === 'top' ? 260 : 96,
          }}
        >
          <div style={{ position: 'relative', fontSize: 22, lineHeight: 1 }}>
            {p.avatar}
            {isDealer && (
              <span
                style={{
                  position: 'absolute',
                  top: -5,
                  right: -7,
                  background: '#dc2626',
                  color: '#fff',
                  fontSize: 9,
                  fontWeight: 900,
                  padding: '0 3px',
                  borderRadius: 4,
                }}
              >
                庄
              </span>
            )}
          </div>
          <div style={{ textAlign: position === 'top' ? 'left' : 'center', minWidth: 0 }}>
            <div
              style={{
                fontSize: 12,
                fontWeight: 800,
                maxWidth: position === 'top' ? 120 : 68,
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                whiteSpace: 'nowrap',
              }}
            >
              {p.name}
            </div>
            <div style={{ fontSize: 11, color: '#fde68a', fontWeight: 700 }}>
              {p.score}
              {p.dingque && (
                <span style={{ marginLeft: 4, color: '#fca5a5' }}>缺{getCoreSuitLabel(p.dingque)}</span>
              )}
              {p.hasHu && <span style={{ marginLeft: 4, color: '#86efac' }}>已胡</span>}
            </div>
          </div>
          {position === 'top' && (
            <div style={{ fontSize: 11, color: 'var(--text-muted)', marginLeft: 4 }}>
              {p.handCount}张
            </div>
          )}
        </div>

        {/* Opponent hidden hand tiles */}
        {position === 'top' && (
          <div style={{ display: 'flex', gap: 1, marginTop: 2 }}>
            {Array.from({ length: Math.min(p.handCount, 14) }).map((_, i) => (
              <div
                key={i}
                style={{
                  width: 14,
                  height: 20,
                  borderRadius: 3,
                  background: 'linear-gradient(155deg, var(--tile-back-1), var(--tile-back-2))',
                  border: '1px solid rgba(255,255,255,0.22)',
                }}
              />
            ))}
          </div>
        )}

        {/* Opponent Melds */}
        {p.melds.length > 0 && (
          <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: 3, marginTop: 2 }}>
            {p.melds.map((m, mi) => (
              <div key={mi} style={{ display: 'inline-flex', gap: 0.5, background: 'rgba(0,0,0,0.25)', borderRadius: 4, padding: 1 }}>
                {m.tiles.map((t, ti) => (
                  <MahjongTile key={ti} tile={t} size="xs" faceDown={m.type === 'an_gang' && ti < 2} />
                ))}
              </div>
            ))}
          </div>
        )}
      </div>
    );
  };

  const renderRiver = (p: PublicPlayerState | undefined, label: string, maxPerRow = 8) => {
    if (!p || p.discards.length === 0) return null;
    return (
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 2 }}>
        <span style={{ fontSize: 10, color: 'var(--text-muted)', opacity: 0.75 }}>{label}</span>
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            justifyContent: 'center',
            gap: 2,
            maxWidth: maxPerRow * 26,
          }}
        >
          {p.discards.map((t, i) => {
            const isLast =
              state.lastDiscard?.seat === p.seat && i === p.discards.length - 1;
            return (
              <MahjongTile
                key={`${p.seat}_${i}`}
                tile={t}
                size="xs"
                highlight={isLast}
                isWild={wildId !== null && t === wildId}
              />
            );
          })}
        </div>
      </div>
    );
  };

  const myBubble = activeBubbles[mySeat];

  return (
    <div
      className="app-shell felt-bg safe-area"
      style={{ height: '100dvh', overflow: 'hidden', position: 'relative' }}
    >
      {/* Top Bar */}
      <header
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: '8px 12px',
          background: 'rgba(4,16,13,0.68)',
          borderBottom: '1px solid var(--border-soft)',
          zIndex: 30,
          gap: 8,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
          <button
            type="button"
            className="btn-ghost"
            onClick={onBackToLobby}
            style={{ padding: '6px 9px', display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: 12 }}
          >
            <Home size={15} />
            大厅
          </button>
          <div style={{ minWidth: 0 }}>
            <div style={{ fontSize: 13, fontWeight: 900, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
              {PROVINCE_MAP[state.rules.province].shortName}麻将 · 第{state.roundNumber}局
              {roomBadge && (
                <span
                  style={{
                    marginLeft: 6,
                    fontSize: 11,
                    background: 'var(--accent-soft)',
                    border: '1px solid var(--border-gold)',
                    color: 'var(--accent)',
                    padding: '1px 6px',
                    borderRadius: 6,
                  }}
                >
                  {roomBadge}
                </span>
              )}
            </div>
            <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>
              余牌 <b style={{ color: '#fde047' }}>{state.deckRemaining}</b> 张
              {state.deadWallCount > 0 && ` · 预留${state.deadWallCount}${state.rules.province === 'guangdong' ? '马' : '鸟'}`}
              {wildId !== null && ' · 红中鬼'}
            </div>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <button
            type="button"
            className="btn-ghost"
            onClick={onToggleRadar}
            title="听牌雷达"
            style={{
              padding: '6px 9px',
              fontSize: 12,
              display: 'inline-flex',
              alignItems: 'center',
              gap: 4,
              borderColor: showRadar ? 'var(--border-gold)' : 'var(--border-soft)',
              color: showRadar ? '#fde047' : 'var(--text-muted)',
            }}
          >
            {showRadar ? <Eye size={14} /> : <EyeOff size={14} />}
            <span className="hidden-xs">雷达</span>
          </button>
          <button
            type="button"
            className="btn-ghost"
            onClick={() => setShowLogDrawer((v) => !v)}
            title="牌局战报"
            style={{ padding: '6px 9px', fontSize: 12 }}
          >
            <Zap size={14} />
          </button>
          <button
            type="button"
            className="btn-ghost"
            onClick={onToggleSound}
            title="音效开关"
            style={{ padding: '6px 9px', fontSize: 12 }}
          >
            {state.rules.soundEnabled ? <Volume2 size={14} /> : <VolumeX size={14} />}
          </button>
        </div>
      </header>

      {/* Main Table Grid */}
      <div className="table-grid">
        {/* Top Seat */}
        <div style={{ gridColumn: '1 / 4', display: 'flex', justifyContent: 'center', paddingTop: 2 }}>
          {renderOpponentCard(topP, 'top')}
        </div>

        {/* Left Seat */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          {renderOpponentCard(leftP, 'left')}
        </div>

        {/* Center Felt & Discard Rivers */}
        <div
          style={{
            position: 'relative',
            borderRadius: 20,
            border: '1px solid rgba(229,190,108,0.22)',
            background: 'rgba(0,0,0,0.16)',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
            alignItems: 'center',
            padding: 8,
            overflow: 'hidden',
            minHeight: 0,
          }}
        >
          {/* Top river */}
          {renderRiver(topP, topP?.name ?? '对家', 10)}

          {/* Middle row: left river + compass + right river */}
          <div
            style={{
              width: '100%',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 6,
              margin: '4px 0',
            }}
          >
            <div style={{ flex: 1, display: 'flex', justifyContent: 'flex-start' }}>
              {renderRiver(leftP, '', 5)}
            </div>

            {/* Center Compass */}
            <div
              style={{
                flexShrink: 0,
                width: 78,
                height: 78,
                borderRadius: 18,
                background: 'linear-gradient(145deg, rgba(8,28,22,0.92), rgba(16,52,41,0.92))',
                border: '1.5px solid var(--border-gold)',
                boxShadow: '0 6px 20px rgba(0,0,0,0.35)',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 2,
              }}
            >
              <Compass size={16} color="#facc15" />
              <div style={{ fontSize: 11, fontWeight: 800, color: '#fde68a' }}>
                {state.phase === 'claim'
                  ? '等待响应'
                  : state.phase === 'dingque'
                    ? '定缺中'
                    : isMyTurn
                      ? '轮到你'
                      : state.players[state.currentSeat]?.name.slice(0, 4)}
              </div>
              <div style={{ fontSize: 10, color: 'var(--text-muted)' }}>余 {state.deckRemaining}</div>
            </div>

            <div style={{ flex: 1, display: 'flex', justifyContent: 'flex-end' }}>
              {renderRiver(rightP, '', 5)}
            </div>
          </div>

          {/* My discard river */}
          {renderRiver(me, '我的牌河', 11)}

          {/* Optional Floating Discard Analysis Tip */}
          {showRadar && selectedAnalysis && isMyTurn && (
            <div
              className="glass-panel animate-fade-up"
              style={{
                position: 'absolute',
                bottom: 8,
                left: '50%',
                transform: 'translateX(-50%)',
                padding: '6px 12px',
                borderRadius: 14,
                display: 'flex',
                alignItems: 'center',
                gap: 8,
                zIndex: 25,
                maxWidth: '94%',
                flexWrap: 'wrap',
                justifyContent: 'center',
              }}
            >
              <span style={{ fontSize: 12, fontWeight: 800, color: '#fde047' }}>
                打{getTileName(selectedAnalysis.tile)}：
                {selectedAnalysis.isTing
                  ? `听 ${selectedAnalysis.waitTotal} 张`
                  : `${selectedAnalysis.shanten}向听 · 进张${selectedAnalysis.ukeireTotal}`}
              </span>
              {selectedAnalysis.isTing && (
                <div style={{ display: 'inline-flex', alignItems: 'center', gap: 3 }}>
                  {selectedAnalysis.waits.slice(0, 8).map((w) => (
                    <MahjongTile key={w.tile} tile={w.tile} size="xs" badgeText={`${w.remaining}`} />
                  ))}
                </div>
              )}
              <span style={{ fontSize: 11, color: '#86efac', fontWeight: 700 }}>再点一次打出</span>
            </div>
          )}

          {/* Current Waits indicator (13 tiles) */}
          {showRadar && currentWaits.length > 0 && !isMyTurn && (
            <div
              className="glass-panel"
              style={{
                position: 'absolute',
                bottom: 8,
                left: '50%',
                transform: 'translateX(-50%)',
                padding: '5px 12px',
                borderRadius: 12,
                display: 'flex',
                alignItems: 'center',
                gap: 6,
                zIndex: 22,
              }}
            >
              <span style={{ fontSize: 12, fontWeight: 900, color: '#fde047' }}>已听牌！等待：</span>
              {currentWaits.slice(0, 9).map((w) => (
                <MahjongTile
                  key={w}
                  tile={w}
                  size="xs"
                  badgeText={`${Math.max(0, 4 - (visibleCounts[w] ?? 0))}`}
                />
              ))}
            </div>
          )}
        </div>

        {/* Right Seat */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          {renderOpponentCard(rightP, 'right')}
        </div>

        {/* Bottom Player Area */}
        <div
          style={{
            gridColumn: '1 / 4',
            background: 'linear-gradient(180deg, rgba(4,16,13,0.2) 0%, rgba(4,16,13,0.82) 100%)',
            borderTop: '1px solid rgba(255,255,255,0.08)',
            borderRadius: '18px 18px 0 0',
            padding: '8px 10px 10px',
            position: 'relative',
          }}
        >
          {/* Action Buttons Bar (Claim or Self Hu/Gang) */}
          {(myClaimOptions.length > 0 || selfActions.length > 0) && (
            <div
              className="animate-fade-up"
              style={{
                position: 'absolute',
                top: -54,
                right: 12,
                display: 'flex',
                gap: 8,
                zIndex: 40,
                flexWrap: 'wrap',
                justifyContent: 'flex-end',
              }}
            >
              {myClaimOptions.map((opt, i) => {
                const isHu = opt.type === 'hu';
                const isPass = opt.type === 'pass';
                return (
                  <button
                    key={i}
                    type="button"
                    onClick={() => onClaim(opt)}
                    className={isHu ? 'btn-gold animate-pulse-glow' : isPass ? 'btn-ghost' : 'btn-gold'}
                    style={{
                      padding: isHu ? '10px 22px' : '9px 16px',
                      fontSize: isHu ? 18 : 15,
                      fontWeight: 900,
                      borderRadius: 14,
                      background: isHu
                        ? 'linear-gradient(135deg,#fde047,#dc2626)'
                        : opt.type === 'gang'
                          ? 'linear-gradient(135deg,#38bdf8,#1d4ed8)'
                          : opt.type === 'peng'
                            ? 'linear-gradient(135deg,#fcd34d,#d97706)'
                            : undefined,
                      color: isHu || opt.type === 'gang' ? '#fff' : undefined,
                    }}
                  >
                    {opt.label}
                  </button>
                );
              })}

              {selfActions.map((opt, i) => (
                <button
                  key={`self_${i}`}
                  type="button"
                  onClick={() => {
                    if (opt.type === 'hu') onSelfHu();
                    else if (opt.type === 'gang' && (opt.gangType === 'an_gang' || opt.gangType === 'bu_gang')) {
                      onSelfGang(opt.tile, opt.gangType);
                    }
                  }}
                  className={opt.type === 'hu' ? 'btn-gold animate-pulse-glow' : 'btn-gold'}
                  style={{
                    padding: opt.type === 'hu' ? '10px 22px' : '9px 16px',
                    fontSize: opt.type === 'hu' ? 18 : 14,
                    fontWeight: 900,
                    borderRadius: 14,
                    background:
                      opt.type === 'hu'
                        ? 'linear-gradient(135deg,#fde047,#dc2626)'
                        : 'linear-gradient(135deg,#38bdf8,#1d4ed8)',
                    color: '#fff',
                  }}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          )}

          {/* My Info Row + Melds + Chat */}
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8, gap: 8 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, position: 'relative' }}>
              <div style={{ fontSize: 24, position: 'relative' }}>
                {me.avatar}
                {state.dealerSeat === mySeat && (
                  <span
                    style={{
                      position: 'absolute',
                      top: -4,
                      right: -6,
                      background: '#dc2626',
                      color: '#fff',
                      fontSize: 9,
                      fontWeight: 900,
                      padding: '0 3px',
                      borderRadius: 4,
                    }}
                  >
                    庄
                  </span>
                )}
              </div>
              <div>
                <div style={{ fontSize: 13, fontWeight: 900, display: 'flex', alignItems: 'center', gap: 6 }}>
                  {me.name}
                  <span style={{ color: '#fde047' }}>{me.score}分</span>
                  {me.dingque && (
                    <span
                      style={{
                        background: '#7f1d1d',
                        color: '#fecaca',
                        fontSize: 10,
                        padding: '1px 6px',
                        borderRadius: 6,
                      }}
                    >
                      缺{getCoreSuitLabel(me.dingque)}
                    </span>
                  )}
                  {me.hasHu && (
                    <span style={{ background: '#166534', color: '#bbf7d0', fontSize: 10, padding: '1px 6px', borderRadius: 6 }}>
                      已胡观战
                    </span>
                  )}
                </div>
                {mustPlayDingque && isMyTurn && (
                  <div style={{ fontSize: 11, color: '#fca5a5', fontWeight: 700 }}>
                    四川血战：请先打出标「缺」的牌
                  </div>
                )}
              </div>

              {myBubble && (
                <div
                  key={myBubble.id}
                  className="animate-bubble"
                  style={{
                    position: 'absolute',
                    left: 0,
                    bottom: '125%',
                    background: '#fffdf5',
                    color: '#1e293b',
                    padding: '5px 10px',
                    borderRadius: 10,
                    fontSize: 12,
                    fontWeight: 700,
                    whiteSpace: 'nowrap',
                    border: '1.5px solid #e5be6c',
                    zIndex: 45,
                  }}
                >
                  {myBubble.emoji} {myBubble.text}
                </div>
              )}
            </div>

            {/* My Melds */}
            <div style={{ display: 'flex', gap: 4, overflowX: 'auto' }} className="no-scrollbar">
              {me.melds.map((m, mi) => (
                <div
                  key={mi}
                  style={{
                    display: 'inline-flex',
                    gap: 1,
                    padding: '2px 3px',
                    borderRadius: 6,
                    background: 'rgba(0,0,0,0.32)',
                  }}
                >
                  {m.tiles.map((t, ti) => (
                    <MahjongTile key={ti} tile={t} size="xs" faceDown={m.type === 'an_gang' && ti < 2} />
                  ))}
                </div>
              ))}
            </div>

            {/* Quick Chat Button */}
            <div style={{ position: 'relative' }}>
              <button
                type="button"
                className="btn-ghost"
                onClick={() => setShowChatMenu((v) => !v)}
                style={{ padding: '6px 10px', display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: 12 }}
              >
                <MessageCircle size={15} />
                吐槽
              </button>
              {showChatMenu && (
                <div
                  className="glass-panel animate-fade-up"
                  style={{
                    position: 'absolute',
                    right: 0,
                    bottom: '125%',
                    width: 220,
                    borderRadius: 14,
                    padding: 8,
                    zIndex: 55,
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 5,
                  }}
                >
                  {QUICK_CHATS.map((c, idx) => (
                    <button
                      key={idx}
                      type="button"
                      className="btn-ghost"
                      onClick={() => {
                        onSendChat(c.text, c.emoji);
                        setShowChatMenu(false);
                      }}
                      style={{
                        textAlign: 'left',
                        padding: '7px 10px',
                        fontSize: 12.5,
                        fontWeight: 700,
                      }}
                    >
                      {c.emoji} {c.text}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* My Hand Tiles */}
          <div
            className="no-scrollbar"
            style={{
              display: 'flex',
              alignItems: 'flex-end',
              justifyContent: 'center',
              gap: 'clamp(2px, 0.5vw, 4px)',
              paddingTop: 18,
              paddingBottom: 6,
              overflowX: 'auto',
            }}
          >
            {me.hand.map((tile, idx) => {
              const isDq =
                state.rules.province === 'sichuan' &&
                me.dingque !== null &&
                getTileSuit(tile) === me.dingque;
              const disabled = isMyTurn && mustPlayDingque && !isDq;
              const isWild = wildId !== null && tile === wildId;
              const analysis = discardAnalysisMap.get(tile);
              const showTingDot = showRadar && isMyTurn && !!analysis?.isTing;
              const isDrawnGap =
                me.drawnTile === tile && idx === me.hand.lastIndexOf(tile) && me.hand.length % 3 === 2;

              return (
                <div
                  key={`${tile}_${idx}`}
                  style={{ marginLeft: isDrawnGap ? 8 : 0 }}
                >
                  <MahjongTile
                    tile={tile}
                    size="hand"
                    selected={selectedIdx === idx}
                    disabled={disabled}
                    isWild={isWild}
                    isDingque={isDq}
                    showTingDot={showTingDot}
                    onClick={() => handleTileTap(idx, tile)}
                  />
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Battle Log Drawer */}
      {showLogDrawer && (
        <div
          className="glass-panel animate-fade-up no-scrollbar"
          style={{
            position: 'fixed',
            top: 58,
            right: 10,
            width: 260,
            maxHeight: '52dvh',
            overflowY: 'auto',
            borderRadius: 16,
            padding: 12,
            zIndex: 55,
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
            <b style={{ fontSize: 13, color: 'var(--accent)' }}>📜 牌局战报</b>
            <button type="button" className="btn-ghost" onClick={() => setShowLogDrawer(false)} style={{ padding: '2px 8px', fontSize: 11 }}>
              关闭
            </button>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 5, fontSize: 12 }}>
            {state.logs.slice().reverse().slice(0, 22).map((l) => (
              <div key={l.id} style={{ color: l.kind === 'win' ? '#fde047' : l.kind === 'gang' ? '#7dd3fc' : 'var(--text-muted)' }}>
                {l.text}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Action Effect Banner */}
      <ActionBanner effect={state.actionEffect} />

      {/* Sichuan Dingque Picker */}
      {state.phase === 'dingque' && me.dingque === null && (
        <DingqueOverlay hand={me.hand} onSelect={onDingque} />
      )}

      {/* Horse / Bird Reveal Ceremony */}
      {showHorseModal && state.settlement && state.settlement.horses.length > 0 && (
        <HorseRevealModal
          province={state.rules.province}
          horses={state.settlement.horses}
          onDone={() => setShowHorseModal(false)}
        />
      )}

      {/* Settlement Modal */}
      {state.phase === 'round_end' && !showHorseModal && state.settlement && (
        <SettlementModal
          state={state}
          onNextRound={onNextRound}
          onBackToLobby={onBackToLobby}
        />
      )}
    </div>
  );
};
