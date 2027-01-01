import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Compass,
  Eye,
  EyeOff,
  HelpCircle,
  Home,
  LayoutGrid,
  MessageCircle,
  Volume2,
  VolumeX,
  X,
  Zap,
} from 'lucide-react';
import { analyzeDiscardOptions, calculateShanten, getWaitingTiles, hasDingqueTile } from '@shared/evaluator';
import { buildVisibleCountsForSeat, getSelfActions } from '@shared/engine';
import { getCoreSuitLabel, getTileName, getTileSuit, getWildTileId, PROVINCE_MAP } from '@shared/tiles';
import type {
  ChatBubble,
  CoreSuit,
  PendingActionOption,
  ProvinceId,
  PublicGameState,
  PublicPlayerState,
} from '@shared/types';
import { soundEngine } from '../audio/soundEngine';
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

const RULE_GUIDE: Record<ProvinceId, string[]> = {
  guangdong: [
    '共 136 张（万筒条 + 东南西北中发白），不支持吃牌，可碰、杠、胡。',
    '开启「红中当鬼牌」时，红中可充当任意牌凑顺子/刻子/对子；无鬼胡牌额外加倍！',
    '胡牌后翻开「买马」牌：1/5/9/东风/红中 为中马，每中 1 马总分额外加倍。',
    '支持推倒胡、鸡平胡、碰碰胡、混一色、清一色、七小对、大三元、十三幺等番型。',
  ],
  guobiao: [
    '共 136 张，支持「吃（仅限上家）、碰、杠、胡」。',
    '覆盖 20+ 经典番型：十三幺、九莲宝灯、大四喜、大三元、清一色、七对、一条龙、三色三同顺、碰碰和、平和等。',
    '善用听牌雷达与「荐」角标，可以快速练熟进张与向听数！',
  ],
  sichuan: [
    '共 108 张（无字牌），不支持吃牌，采用「血战到底」玩法。',
    '开局必须选定一门「定缺」花色，手上有缺门牌时必须先打完缺门才能胡牌。',
    '刮风下雨（明杠/补杠/暗杠）即时结账；一家胡后其余玩家继续打，直到剩 ≤1 家或摸空。',
    '流局结算「查花猪」（留缺门重罚）和「查大叫」（未听牌赔听牌家）。',
  ],
  changsha: [
    '共 108 张（无字牌），支持吃、碰、杠、胡。',
    '开局检测「起手胡」：大四喜、板板胡（无2/5/8）、缺一色、六六顺直接爆金币！',
    '平胡必须用 2/5/8 做将；清一色、碰碰胡、将将胡、七小对等大胡豁免 258 将。',
    '胡牌后翻「扎鸟」牌，中 1/5/9 或庄位鸟翻倍。',
  ],
};

interface TableViewProps {
  state: PublicGameState;
  showRadar: boolean;
  handLayout: 'auto' | 'single' | 'double';
  onToggleRadar: () => void;
  onCycleHandLayout: () => void;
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
  handLayout,
  onToggleRadar,
  onCycleHandLayout,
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
  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  const [showChatMenu, setShowChatMenu] = useState(false);
  const [showHorseModal, setShowHorseModal] = useState(false);
  const [horseShownForRound, setHorseShownForRound] = useState<number>(-1);
  const [showLogDrawer, setShowLogDrawer] = useState(false);
  const [showRulesModal, setShowRulesModal] = useState(false);
  const [drawToast, setDrawToast] = useState<{ id: number; tile: number; note: string } | null>(null);
  const [isNarrowScreen, setIsNarrowScreen] = useState<boolean>(
    typeof window !== 'undefined' ? window.innerWidth <= 560 : false,
  );

  useEffect(() => {
    const onResize = () => setIsNarrowScreen(window.innerWidth <= 560);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  const useDoubleRow = handLayout === 'double' || (handLayout === 'auto' && isNarrowScreen);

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
    setSelectedKey(null);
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

  // Self actions (自摸 / 暗杠 / 补杠)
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

  // Discard analysis (shanten + waits + ukeire) when it's my turn
  const discardAnalysisList = useMemo(() => {
    if (!isMyTurn || me.hand.length % 3 !== 2) return [];
    return analyzeDiscardOptions(
      me.hand,
      { rules: state.rules, melds: me.melds, dingque: me.dingque },
      visibleCounts,
    );
  }, [isMyTurn, me.hand, me.melds, me.dingque, state.rules, visibleCounts]);

  const discardAnalysisMap = useMemo(() => {
    const map = new Map<number, (typeof discardAnalysisList)[number]>();
    for (const item of discardAnalysisList) map.set(item.tile, item);
    return map;
  }, [discardAnalysisList]);

  const bestDiscardTile = useMemo(() => {
    if (!isMyTurn || discardAnalysisList.length === 0) return null;
    // Prefer non-wildcard recommendation when not already winning
    const nonWild = discardAnalysisList.filter((o) => o.tile !== wildId);
    const top = nonWild.length > 0 ? nonWild[0] : discardAnalysisList[0];
    return top?.tile ?? null;
  }, [isMyTurn, discardAnalysisList, wildId]);

  // Current waits when holding 13 tiles
  const currentWaits = useMemo(() => {
    if (me.hand.length % 3 !== 1 || me.hasHu) return [];
    if (state.rules.province === 'sichuan' && hasDingqueTile(me.hand, me.dingque)) return [];
    return getWaitingTiles(me.hand.slice(), {
      rules: state.rules,
      melds: me.melds,
      dingque: me.dingque,
    });
  }, [me.hand, me.melds, me.dingque, me.hasHu, state.rules]);

  // Subtle Ting alert chime when entering waiting state
  const prevWaitsCountRef = useRef(0);
  useEffect(() => {
    if (currentWaits.length > 0 && prevWaitsCountRef.current === 0) {
      soundEngine.playTingAlert();
    }
    prevWaitsCountRef.current = currentWaits.length;
  }, [currentWaits.length]);

  // Prompt chime when claim options appear (chi/peng/gang/hu)
  const claimKeyRef = useRef('');
  useEffect(() => {
    if (myClaimOptions.length > 0 && state.pendingClaim) {
      const k = `${state.roundNumber}_${state.turnCount}_${state.pendingClaim.tile}_${state.pendingClaim.fromSeat}`;
      if (k !== claimKeyRef.current) {
        claimKeyRef.current = k;
        soundEngine.playClaimPrompt();
      }
    }
  }, [myClaimOptions.length, state.pendingClaim, state.roundNumber, state.turnCount]);

  // Draw toast & draw sound whenever a new tile is drawn by me
  const lastDrawKeyRef = useRef('');
  useEffect(() => {
    if (isMyTurn && me.drawnTile !== null && me.hand.length % 3 === 2) {
      const key = `${state.roundNumber}_${state.turnCount}_${me.drawnTile}`;
      if (key !== lastDrawKeyRef.current) {
        lastDrawKeyRef.current = key;
        soundEngine.playTileDraw();
        const canHu = selfActions.some((o) => o.type === 'hu');
        const canGang = selfActions.some((o) => o.type === 'gang');
        const note = canHu
          ? '🎉 可自摸胡牌！'
          : canGang
            ? '⚡ 可开杠加分！'
            : discardAnalysisList.some((o) => o.isTing)
              ? '✨ 本手可打牌听牌！'
              : '轮到你出牌';
        const id = Date.now();
        setDrawToast({ id, tile: me.drawnTile, note });
      }
    }
  }, [isMyTurn, me.drawnTile, me.hand.length, state.roundNumber, state.turnCount, selfActions, discardAnalysisList]);

  useEffect(() => {
    if (!drawToast) return;
    const t = setTimeout(() => setDrawToast(null), 2800);
    return () => clearTimeout(t);
  }, [drawToast]);

  // Claim decision advisor text
  const claimAdvisor = useMemo(() => {
    if (myClaimOptions.length === 0 || !state.pendingClaim) return null;
    if (myClaimOptions.some((o) => o.type === 'hu')) return '💡 能胡必胡，快点「胡」！';
    const tile = state.pendingClaim.tile;
    const curShanten = calculateShanten(me.hand, {
      rules: state.rules,
      melds: me.melds,
      dingque: me.dingque,
    });
    if (myClaimOptions.some((o) => o.type === 'gang')) return '💡 开杠有即时加分还能补牌，建议杠！';
    if (myClaimOptions.some((o) => o.type === 'peng')) {
      if (tile >= 27) return '💡 字牌碰牌加番，推荐碰！';
      if (curShanten <= 0) return '💡 你已听牌，碰牌可能破坏听口，慎重哦';
      return '💡 碰牌可加快成型，推荐考虑';
    }
    if (myClaimOptions.some((o) => o.type === 'chi')) {
      return curShanten <= 0 ? '💡 你已听牌，建议点「过」' : '💡 吃牌可补搭子，看自己手牌决定';
    }
    return null;
  }, [myClaimOptions, state.pendingClaim, me.hand, me.melds, me.dingque, state.rules]);

  // Separate newly drawn tile to always sit on the far right!
  const { sortedMainHand, drawnDisplayTile } = useMemo(() => {
    const arr = me.hand.slice();
    if (isMyTurn && me.drawnTile !== null && arr.length % 3 === 2) {
      const idx = arr.lastIndexOf(me.drawnTile);
      if (idx >= 0) {
        const [drawn] = arr.splice(idx, 1);
        return { sortedMainHand: arr, drawnDisplayTile: drawn };
      }
    }
    return { sortedMainHand: arr, drawnDisplayTile: null };
  }, [me.hand, me.drawnTile, isMyTurn]);

  const handItems = useMemo(() => {
    const items = sortedMainHand.map((tile, i) => ({
      key: `m_${i}_${tile}`,
      tile,
      isDrawn: false,
    }));
    if (drawnDisplayTile !== null) {
      items.push({ key: `d_${drawnDisplayTile}`, tile: drawnDisplayTile, isDrawn: true });
    }
    return items;
  }, [sortedMainHand, drawnDisplayTile]);

  // Split into 2 balanced rows on double-row mode (top 7, bottom rest including drawn tile)
  const handRows = useMemo(() => {
    if (!useDoubleRow || handItems.length <= 8) return [handItems];
    const split = 7;
    return [handItems.slice(0, split), handItems.slice(split)];
  }, [useDoubleRow, handItems]);

  const mustPlayDingque =
    state.rules.province === 'sichuan' &&
    me.dingque !== null &&
    hasDingqueTile(me.hand, me.dingque);

  const selectedItem = handItems.find((it) => it.key === selectedKey) ?? null;
  const selectedTile = selectedItem?.tile ?? null;
  const selectedAnalysis = selectedTile !== null ? discardAnalysisMap.get(selectedTile) : undefined;

  // How many copies of selected tile are visible in discard rivers / melds (excluding my own hand)
  const riverSeenCount = useMemo(() => {
    if (selectedTile === null) return 0;
    let c = 0;
    for (const p of state.players) {
      for (const d of p.discards) if (d === selectedTile) c++;
      for (const m of p.melds) for (const t of m.tiles) if (t === selectedTile) c++;
    }
    return c;
  }, [selectedTile, state.players]);

  const handleTileTap = (key: string, tile: number) => {
    if (!isMyTurn) return;
    if (mustPlayDingque && getTileSuit(tile) !== me.dingque) return;
    if (selectedKey === key) {
      setSelectedKey(null);
      onDiscard(tile);
    } else {
      soundEngine.playTileSelect();
      setSelectedKey(key);
    }
  };

  // Plain-language safety description for selected tile
  const safetyLabel = useMemo(() => {
    if (selectedTile === null) return '';
    if (riverSeenCount >= 3) return '绝张极安全';
    if (riverSeenCount === 2) return `熟张较安全(已见2)`;
    if (riverSeenCount === 1) return `半熟(已见1)`;
    return '生张小心点炮';
  }, [selectedTile, riverSeenCount]);

  // Persistent status guidance text above hand
  const guidanceText = useMemo(() => {
    if (state.phase === 'dingque') return '请先选择四川血战的【定缺】花色';
    if (state.phase === 'claim' && myClaimOptions.length > 0 && state.pendingClaim) {
      const fromName = state.players[state.pendingClaim.fromSeat]?.name ?? '对手';
      return `🔥 ${fromName}打出【${getTileName(state.pendingClaim.tile)}】，请选择操作`;
    }
    if (isMyTurn) {
      if (selfActions.some((o) => o.type === 'hu')) return '🎉 恭喜！可点右侧【自摸】直接胡牌！';
      if (mustPlayDingque) return `⚠️ 四川定缺：请先打出标「缺」的牌`;
      if (drawnDisplayTile !== null) return `刚摸到【${getTileName(drawnDisplayTile)}】· 点选抬起，再点打出`;
      return '轮到你出牌 · 点选抬起，再点一次打出';
    }
    if (currentWaits.length > 0) return `✨ 已听牌，等待 ${currentWaits.map(getTileName).join('、')}`;
    if (state.deckRemaining <= 8) return `🌊 牌墙告急（余 ${state.deckRemaining} 张），即将海底捞月！`;
    const curName = state.players[state.currentSeat]?.name ?? '对手';
    return `等待 ${curName} 思考出牌…`;
  }, [state.phase, state.pendingClaim, state.players, state.currentSeat, state.deckRemaining, myClaimOptions, isMyTurn, selfActions, mustPlayDingque, drawnDisplayTile, currentWaits]);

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
          gap: 2,
          minWidth: position === 'top' ? 150 : 48,
        }}
      >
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
              marginTop: position === 'top' ? 5 : 0,
              background: '#fffdf5',
              color: '#1e293b',
              padding: '5px 10px',
              borderRadius: 12,
              fontSize: 11.5,
              fontWeight: 700,
              whiteSpace: 'nowrap',
              maxWidth: 185,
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
            gap: 4,
            padding: position === 'top' ? '4px 10px' : '5px 3px',
            borderRadius: 12,
            background: isTurn ? 'rgba(250,204,21,0.22)' : 'rgba(6,24,19,0.72)',
            border: isTurn ? '1.5px solid #facc15' : '1px solid rgba(255,255,255,0.12)',
            boxShadow: isTurn ? '0 0 14px rgba(250,204,21,0.35)' : 'none',
            width: position === 'top' ? 'auto' : '100%',
            maxWidth: position === 'top' ? 250 : 88,
          }}
        >
          <div style={{ position: 'relative', fontSize: position === 'top' ? 20 : 18, lineHeight: 1 }}>
            {p.avatar}
            {isDealer && (
              <span
                style={{
                  position: 'absolute',
                  top: -5,
                  right: -7,
                  background: '#dc2626',
                  color: '#fff',
                  fontSize: 8.5,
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
                fontSize: 11,
                fontWeight: 800,
                maxWidth: position === 'top' ? 115 : 54,
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                whiteSpace: 'nowrap',
              }}
            >
              {p.name}
            </div>
            <div style={{ fontSize: 10.5, color: '#fde68a', fontWeight: 700 }}>
              {p.score}
              {p.dingque && (
                <span style={{ marginLeft: 3, color: '#fca5a5' }}>缺{getCoreSuitLabel(p.dingque)}</span>
              )}
              {p.hasHu && <span style={{ marginLeft: 3, color: '#86efac' }}>已胡</span>}
            </div>
          </div>
          {position === 'top' && (
            <div style={{ fontSize: 10.5, color: 'var(--text-muted)', marginLeft: 3 }}>
              {p.handCount}张
            </div>
          )}
        </div>

        {position === 'top' && (
          <div style={{ display: 'flex', gap: 1, marginTop: 1 }}>
            {Array.from({ length: Math.min(p.handCount, 14) }).map((_, i) => (
              <div
                key={i}
                style={{
                  width: 11,
                  height: 16,
                  borderRadius: 2.5,
                  background: 'linear-gradient(155deg, var(--tile-back-1), var(--tile-back-2))',
                  border: '1px solid rgba(255,255,255,0.22)',
                }}
              />
            ))}
          </div>
        )}

        {p.melds.length > 0 && (
          <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: 2, marginTop: 2 }}>
            {p.melds.map((m, mi) => (
              <div key={mi} style={{ display: 'inline-flex', gap: 0.5, background: 'rgba(0,0,0,0.25)', borderRadius: 4, padding: 1 }}>
                {m.tiles.map((t, ti) => (
                  <MahjongTile
                    key={ti}
                    tile={t}
                    size="xs"
                    faceDown={m.type === 'an_gang' && ti < 2}
                    matchHighlight={selectedTile !== null && !(m.type === 'an_gang' && ti < 2) && t === selectedTile}
                  />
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
    const tileW = isNarrowScreen ? 21 : 26;
    return (
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 1 }}>
        {label && <span style={{ fontSize: 9.5, color: 'var(--text-muted)', opacity: 0.72 }}>{label}</span>}
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            justifyContent: 'center',
            gap: 1.5,
            maxWidth: maxPerRow * tileW,
          }}
        >
          {p.discards.map((t, i) => {
            const isLast = state.lastDiscard?.seat === p.seat && i === p.discards.length - 1;
            const isMatch = selectedTile !== null && t === selectedTile;
            return (
              <MahjongTile
                key={`${p.seat}_${i}`}
                tile={t}
                size="xs"
                highlight={isLast}
                matchHighlight={isMatch && !isLast}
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
          padding: '6px 8px',
          background: 'rgba(4,16,13,0.72)',
          borderBottom: '1px solid var(--border-soft)',
          zIndex: 30,
          gap: 6,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, minWidth: 0 }}>
          <button
            type="button"
            className="btn-ghost"
            onClick={() => {
              soundEngine.playButtonClick();
              onBackToLobby();
            }}
            style={{ padding: '5px 8px', display: 'inline-flex', alignItems: 'center', gap: 3, fontSize: 11.5 }}
          >
            <Home size={14} />
            <span className="hidden-xs">大厅</span>
          </button>
          <div style={{ minWidth: 0 }}>
            <div style={{ fontSize: 12.5, fontWeight: 900, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
              {PROVINCE_MAP[state.rules.province].shortName} · 第{state.roundNumber}局
              {roomBadge && (
                <span
                  style={{
                    marginLeft: 5,
                    fontSize: 10,
                    background: 'var(--accent-soft)',
                    border: '1px solid var(--border-gold)',
                    color: 'var(--accent)',
                    padding: '1px 5px',
                    borderRadius: 5,
                  }}
                >
                  {roomBadge}
                </span>
              )}
            </div>
            <div style={{ fontSize: 10.5, color: 'var(--text-muted)' }}>
              余 <b style={{ color: '#fde047' }}>{state.deckRemaining}</b> 张
              {state.deadWallCount > 0 && ` · ${state.deadWallCount}${state.rules.province === 'guangdong' ? '马' : '鸟'}`}
              {wildId !== null && ' · 红中鬼'}
            </div>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
          <button
            type="button"
            className="btn-ghost"
            onClick={() => {
              soundEngine.playButtonClick();
              onCycleHandLayout();
            }}
            title="切换双排/单排手牌"
            style={{ padding: '5px 7px', fontSize: 11, display: 'inline-flex', alignItems: 'center', gap: 3, fontWeight: 700 }}
          >
            <LayoutGrid size={13} />
            {useDoubleRow ? '双排' : '单排'}
          </button>
          <button
            type="button"
            className="btn-ghost"
            onClick={() => {
              soundEngine.playButtonClick();
              onToggleRadar();
            }}
            title="听牌与推荐雷达"
            style={{
              padding: '5px 7px',
              fontSize: 11,
              display: 'inline-flex',
              alignItems: 'center',
              gap: 3,
              borderColor: showRadar ? 'var(--border-gold)' : 'var(--border-soft)',
              color: showRadar ? '#fde047' : 'var(--text-muted)',
            }}
          >
            {showRadar ? <Eye size={13} /> : <EyeOff size={13} />}
            <span className="hidden-xs">提示</span>
          </button>
          <button
            type="button"
            className="btn-ghost"
            onClick={() => {
              soundEngine.playButtonClick();
              setShowRulesModal(true);
            }}
            title="规则速查"
            style={{ padding: '5px 7px', fontSize: 11 }}
          >
            <HelpCircle size={13} />
          </button>
          <button
            type="button"
            className="btn-ghost"
            onClick={() => {
              soundEngine.playButtonClick();
              setShowLogDrawer((v) => !v);
            }}
            title="牌局战报"
            style={{ padding: '5px 7px', fontSize: 11 }}
          >
            <Zap size={13} />
          </button>
          <button
            type="button"
            className="btn-ghost"
            onClick={onToggleSound}
            title="音效开关"
            style={{ padding: '5px 7px', fontSize: 11 }}
          >
            {state.rules.soundEnabled ? <Volume2 size={13} /> : <VolumeX size={13} />}
          </button>
        </div>
      </header>

      {/* Main Table Grid */}
      <div className="table-grid">
        {/* Top Seat */}
        <div style={{ gridColumn: '1 / 4', display: 'flex', justifyContent: 'center', paddingTop: 1 }}>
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
            borderRadius: 18,
            border: '1px solid rgba(229,190,108,0.22)',
            background: 'rgba(0,0,0,0.16)',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
            alignItems: 'center',
            padding: isNarrowScreen ? 5 : 8,
            overflow: 'hidden',
            minHeight: 0,
          }}
        >
          {renderRiver(topP, '', isNarrowScreen ? 9 : 10)}

          <div
            style={{
              width: '100%',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 4,
              margin: '2px 0',
            }}
          >
            <div style={{ flex: 1, display: 'flex', justifyContent: 'flex-start' }}>
              {renderRiver(leftP, '', isNarrowScreen ? 4 : 5)}
            </div>

            <div
              style={{
                flexShrink: 0,
                width: isNarrowScreen ? 62 : 76,
                height: isNarrowScreen ? 62 : 76,
                borderRadius: 16,
                background: 'linear-gradient(145deg, rgba(8,28,22,0.92), rgba(16,52,41,0.92))',
                border: '1.5px solid var(--border-gold)',
                boxShadow: '0 6px 20px rgba(0,0,0,0.35)',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 1,
              }}
            >
              <Compass size={isNarrowScreen ? 13 : 16} color="#facc15" />
              <div style={{ fontSize: isNarrowScreen ? 10 : 11, fontWeight: 800, color: '#fde68a' }}>
                {state.phase === 'claim'
                  ? '响应中'
                  : state.phase === 'dingque'
                    ? '定缺中'
                    : isMyTurn
                      ? '轮到你'
                      : state.players[state.currentSeat]?.name.slice(0, 3)}
              </div>
              <div style={{ fontSize: 9.5, color: 'var(--text-muted)' }}>余 {state.deckRemaining}</div>
            </div>

            <div style={{ flex: 1, display: 'flex', justifyContent: 'flex-end' }}>
              {renderRiver(rightP, '', isNarrowScreen ? 4 : 5)}
            </div>
          </div>

          {renderRiver(me, '', isNarrowScreen ? 10 : 11)}

          {/* Floating Draw Toast ("摸到了什么牌") */}
          {drawToast && (
            <div
              key={drawToast.id}
              className="glass-panel animate-fade-up"
              style={{
                position: 'absolute',
                top: 8,
                left: '50%',
                transform: 'translateX(-50%)',
                padding: '6px 12px',
                borderRadius: 14,
                display: 'flex',
                alignItems: 'center',
                gap: 8,
                zIndex: 32,
                border: '1.5px solid #facc15',
                boxShadow: '0 8px 24px rgba(0,0,0,0.45)',
              }}
            >
              <MahjongTile tile={drawToast.tile} size="xs" highlight />
              <div style={{ lineHeight: 1.25 }}>
                <div style={{ fontSize: 12.5, fontWeight: 900, color: '#fde047' }}>
                  摸到【{getTileName(drawToast.tile)}】
                </div>
                <div style={{ fontSize: 10.5, color: '#d1fae5', fontWeight: 700 }}>{drawToast.note}</div>
              </div>
            </div>
          )}

          {/* Floating Selected Tile Analysis & Safety Tip */}
          {showRadar && selectedAnalysis && isMyTurn && (
            <div
              className="glass-panel animate-fade-up"
              style={{
                position: 'absolute',
                bottom: 5,
                left: '50%',
                transform: 'translateX(-50%)',
                padding: '6px 10px',
                borderRadius: 14,
                display: 'flex',
                alignItems: 'center',
                gap: 6,
                zIndex: 28,
                maxWidth: '96%',
                flexWrap: 'wrap',
                justifyContent: 'center',
              }}
            >
              <span style={{ fontSize: 11.5, fontWeight: 800, color: '#fde047' }}>
                打{getTileName(selectedAnalysis.tile)}：
                {selectedAnalysis.isTing
                  ? `听 ${selectedAnalysis.waitTotal} 张`
                  : `${selectedAnalysis.shanten}向听·进张${selectedAnalysis.ukeireTotal}`}
              </span>
              {selectedAnalysis.tile === bestDiscardTile && (
                <span style={{ fontSize: 10, background: '#0f766e', color: '#ccfbf1', padding: '1px 5px', borderRadius: 5, fontWeight: 800 }}>
                  推荐
                </span>
              )}
              <span style={{ fontSize: 10.5, color: riverSeenCount >= 2 ? '#86efac' : riverSeenCount === 1 ? '#fde68a' : '#fca5a5', fontWeight: 700 }}>
                {safetyLabel}
              </span>
              {selectedAnalysis.isTing && (
                <div style={{ display: 'inline-flex', alignItems: 'center', gap: 2 }}>
                  {selectedAnalysis.waits.slice(0, 6).map((w) => (
                    <MahjongTile key={w.tile} tile={w.tile} size="xs" badgeText={`${w.remaining}`} />
                  ))}
                </div>
              )}
              <span style={{ fontSize: 10.5, color: '#86efac', fontWeight: 700 }}>再点打出</span>
            </div>
          )}

          {/* Current Waits indicator (13 tiles) */}
          {showRadar && currentWaits.length > 0 && !isMyTurn && (
            <div
              className="glass-panel"
              style={{
                position: 'absolute',
                bottom: 5,
                left: '50%',
                transform: 'translateX(-50%)',
                padding: '4px 10px',
                borderRadius: 12,
                display: 'flex',
                alignItems: 'center',
                gap: 4,
                zIndex: 22,
                flexWrap: 'wrap',
                justifyContent: 'center',
                maxWidth: '96%',
              }}
            >
              <span style={{ fontSize: 11, fontWeight: 900, color: '#fde047' }}>已听：</span>
              {currentWaits.slice(0, 8).map((w) => (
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
            background: 'linear-gradient(180deg, rgba(4,16,13,0.3) 0%, rgba(4,16,13,0.9) 100%)',
            borderTop: '1px solid rgba(255,255,255,0.1)',
            borderRadius: '16px 16px 0 0',
            padding: '6px 8px 8px',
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
                right: 8,
                left: 8,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'flex-end',
                gap: 6,
                zIndex: 40,
                flexWrap: 'wrap',
                pointerEvents: 'none',
              }}
            >
              {showRadar && claimAdvisor && myClaimOptions.length > 0 && (
                <span
                  style={{
                    pointerEvents: 'auto',
                    background: 'rgba(6,24,19,0.92)',
                    border: '1px solid var(--border-gold)',
                    color: '#fde68a',
                    fontSize: 11,
                    fontWeight: 700,
                    padding: '4px 9px',
                    borderRadius: 999,
                  }}
                >
                  {claimAdvisor}
                </span>
              )}

              <div style={{ display: 'flex', gap: 6, pointerEvents: 'auto' }}>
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
                        padding: isHu ? '9px 18px' : '8px 14px',
                        fontSize: isHu ? 17 : 14,
                        fontWeight: 900,
                        borderRadius: 12,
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
                      padding: opt.type === 'hu' ? '9px 18px' : '8px 13px',
                      fontSize: opt.type === 'hu' ? 17 : 13,
                      fontWeight: 900,
                      borderRadius: 12,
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
            </div>
          )}

          {/* Persistent Smart Guidance Strip */}
          <div
            style={{
              textAlign: 'center',
              fontSize: 11.5,
              fontWeight: 700,
              color: isMyTurn ? '#fde68a' : 'var(--text-muted)',
              background: isMyTurn ? 'rgba(250,204,21,0.12)' : 'rgba(255,255,255,0.04)',
              border: isMyTurn ? '1px solid rgba(250,204,21,0.28)' : '1px solid transparent',
              borderRadius: 8,
              padding: '3px 8px',
              marginBottom: 6,
              whiteSpace: 'nowrap',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
            }}
          >
            {guidanceText}
          </div>

          {/* My Info Row + Melds + Chat */}
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 4, gap: 6 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, position: 'relative', minWidth: 0 }}>
              <div style={{ fontSize: 20, position: 'relative' }}>
                {me.avatar}
                {state.dealerSeat === mySeat && (
                  <span
                    style={{
                      position: 'absolute',
                      top: -4,
                      right: -6,
                      background: '#dc2626',
                      color: '#fff',
                      fontSize: 8.5,
                      fontWeight: 900,
                      padding: '0 3px',
                      borderRadius: 4,
                    }}
                  >
                    庄
                  </span>
                )}
              </div>
              <div style={{ fontSize: 12, fontWeight: 900, display: 'flex', alignItems: 'center', gap: 5, whiteSpace: 'nowrap' }}>
                <span>{me.name}</span>
                <span style={{ color: '#fde047' }}>{me.score}</span>
                {me.dingque && (
                  <span style={{ background: '#7f1d1d', color: '#fecaca', fontSize: 9.5, padding: '1px 5px', borderRadius: 5 }}>
                    缺{getCoreSuitLabel(me.dingque)}
                  </span>
                )}
              </div>

              {myBubble && (
                <div
                  key={myBubble.id}
                  className="animate-bubble"
                  style={{
                    position: 'absolute',
                    left: 0,
                    bottom: '130%',
                    background: '#fffdf5',
                    color: '#1e293b',
                    padding: '4px 9px',
                    borderRadius: 10,
                    fontSize: 11.5,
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

            <div style={{ display: 'flex', gap: 3, overflowX: 'auto' }} className="no-scrollbar">
              {me.melds.map((m, mi) => (
                <div
                  key={mi}
                  style={{
                    display: 'inline-flex',
                    gap: 1,
                    padding: '1px 2px',
                    borderRadius: 5,
                    background: 'rgba(0,0,0,0.32)',
                  }}
                >
                  {m.tiles.map((t, ti) => (
                    <MahjongTile key={ti} tile={t} size="xs" faceDown={m.type === 'an_gang' && ti < 2} />
                  ))}
                </div>
              ))}
            </div>

            <div style={{ position: 'relative' }}>
              <button
                type="button"
                className="btn-ghost"
                onClick={() => {
                  soundEngine.playButtonClick();
                  setShowChatMenu((v) => !v);
                }}
                style={{ padding: '4px 8px', display: 'inline-flex', alignItems: 'center', gap: 3, fontSize: 11.5 }}
              >
                <MessageCircle size={13} />
                吐槽
              </button>
              {showChatMenu && (
                <div
                  className="glass-panel animate-fade-up"
                  style={{
                    position: 'absolute',
                    right: 0,
                    bottom: '125%',
                    width: 210,
                    borderRadius: 14,
                    padding: 7,
                    zIndex: 55,
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 4,
                  }}
                >
                  {QUICK_CHATS.map((c, idx) => (
                    <button
                      key={idx}
                      type="button"
                      className="btn-ghost"
                      onClick={() => {
                        soundEngine.playChatPop();
                        onSendChat(c.text, c.emoji);
                        setShowChatMenu(false);
                      }}
                      style={{ textAlign: 'left', padding: '6px 9px', fontSize: 12, fontWeight: 700 }}
                    >
                      {c.emoji} {c.text}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* My Hand Tiles (Double-row big mode on phones, or Auto-fit Single-row) */}
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              gap: useDoubleRow ? 14 : 0,
              paddingTop: useDoubleRow ? 12 : 14,
              paddingBottom: 4,
              width: '100%',
            }}
          >
            {handRows.map((row, rowIdx) => (
              <div
                key={rowIdx}
                style={{
                  display: 'flex',
                  alignItems: 'flex-end',
                  justifyContent: 'center',
                  gap: useDoubleRow ? 4 : 'clamp(2px, 0.4vw, 4px)',
                  width: '100%',
                }}
              >
                {row.map((item) => {
                  const isDq =
                    state.rules.province === 'sichuan' &&
                    me.dingque !== null &&
                    getTileSuit(item.tile) === me.dingque;
                  const disabled = isMyTurn && mustPlayDingque && !isDq;
                  const isWild = wildId !== null && item.tile === wildId;
                  const analysis = discardAnalysisMap.get(item.tile);
                  const showTingDot = showRadar && isMyTurn && !!analysis?.isTing;
                  const hasAnyTing = discardAnalysisList.some((o) => o.isTing);
                  const isRec = showRadar && isMyTurn && !hasAnyTing && item.tile === bestDiscardTile;

                  return (
                    <div key={item.key} style={{ marginLeft: item.isDrawn ? 7 : 0 }}>
                      <MahjongTile
                        tile={item.tile}
                        size={useDoubleRow ? 'hand-double' : 'hand-single'}
                        selected={selectedKey === item.key}
                        disabled={disabled}
                        isWild={isWild}
                        isDingque={isDq}
                        isDrawn={item.isDrawn}
                        isRecommended={isRec}
                        showTingDot={showTingDot}
                        onClick={() => handleTileTap(item.key, item.tile)}
                      />
                    </div>
                  );
                })}
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Rules Quick-Check Modal */}
      {showRulesModal && (
        <div className="modal-backdrop" onClick={() => setShowRulesModal(false)}>
          <div
            className="glass-panel animate-fade-up"
            onClick={(e) => e.stopPropagation()}
            style={{ width: '100%', maxWidth: 420, borderRadius: 20, padding: 18 }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
              <b style={{ fontSize: 16, color: '#fde047' }}>📖 {PROVINCE_MAP[state.rules.province].name} · 规则速查</b>
              <button type="button" className="btn-ghost" onClick={() => setShowRulesModal(false)} style={{ padding: 5 }}>
                <X size={15} />
              </button>
            </div>
            <ul style={{ margin: 0, paddingLeft: 18, fontSize: 13.5, lineHeight: 1.7, color: 'var(--text-main)' }}>
              {RULE_GUIDE[state.rules.province].map((line, i) => (
                <li key={i} style={{ marginBottom: 6 }}>{line}</li>
              ))}
            </ul>
          </div>
        </div>
      )}

      {/* Battle Log Drawer */}
      {showLogDrawer && (
        <div
          className="glass-panel animate-fade-up no-scrollbar"
          style={{
            position: 'fixed',
            top: 52,
            right: 8,
            width: 250,
            maxHeight: '50dvh',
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

      <ActionBanner effect={state.actionEffect} />

      {state.phase === 'dingque' && me.dingque === null && (
        <DingqueOverlay hand={me.hand} onSelect={onDingque} />
      )}

      {showHorseModal && state.settlement && state.settlement.horses.length > 0 && (
        <HorseRevealModal
          province={state.rules.province}
          horses={state.settlement.horses}
          onDone={() => setShowHorseModal(false)}
        />
      )}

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
