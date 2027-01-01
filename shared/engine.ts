import { aiChooseClaim, aiChooseDingque, aiChooseDiscard, aiShouldSelfGang } from './ai.ts';
import { AI_PROFILES, pickDefaultOpponents, pickRandomLine } from './aiProfiles.ts';
import {
  canHu,
  detectChangshaStartingHu,
  evaluateHorses,
  evaluateWinHand,
  getAllChiCombos,
  getWaitingTiles,
  hasDingqueTile,
} from './evaluator.ts';
import {
  buildDeck,
  getCoreSuitLabel,
  getTileName,
  getTileSuit,
  getWildTileId,
  PROVINCE_MAP,
  shuffleDeck,
  sortHand,
  tilesToCounts,
} from './tiles.ts';
import type {
  AIProfile,
  ChatBubble,
  CoreSuit,
  GameLogEntry,
  GameRules,
  GameState,
  HorseResult,
  PendingActionOption,
  PlayerState,
  PublicGameState,
  PublicPlayerState,
  SettlementRecord,
  StartingHuResult,
} from './types.ts';

let uidCounter = 1;
function nextUid(prefix = 'id'): string {
  uidCounter += 1;
  return `${prefix}_${Date.now().toString(36)}_${uidCounter}`;
}

export const DEFAULT_RULES: GameRules = {
  province: 'guangdong',
  gdSubMode: 'tuidaohu',
  gdWildcardRedDragon: true,
  horseCount: 4,
  aiDifficulty: 'medium',
  baseScore: 10,
  maxRounds: 8,
  enableStartingHu: true,
  enableVoiceHints: true,
  soundEnabled: true,
};

function addLog(state: GameState, text: string, kind: GameLogEntry['kind'] = 'info', seat?: number) {
  state.logs.push({
    id: nextUid('log'),
    seat,
    text,
    kind,
    timestamp: Date.now(),
  });
  if (state.logs.length > 60) {
    state.logs.splice(0, state.logs.length - 60);
  }
}

export function pushBubble(
  state: GameState,
  seat: number,
  text: string,
  mood: ChatBubble['mood'] = 'neutral',
  emoji?: string,
): ChatBubble {
  const player = state.players[seat];
  const bubble: ChatBubble = {
    id: nextUid('bub'),
    seat,
    senderName: player?.name ?? '雀友',
    text,
    emoji,
    mood,
    createdAt: Date.now(),
  };
  if (player) {
    player.lastBubble = bubble;
  }
  state.bubbles.push(bubble);
  if (state.bubbles.length > 24) {
    state.bubbles.splice(0, state.bubbles.length - 24);
  }
  return bubble;
}

function setActionEffect(
  state: GameState,
  seat: number,
  label: string,
  kind: NonNullable<GameState['actionEffect']>['kind'],
  sublabel?: string,
) {
  state.actionEffect = {
    id: nextUid('fx'),
    seat,
    label,
    sublabel,
    kind,
    timestamp: Date.now(),
  };
}

function sortPlayerHand(state: GameState, player: PlayerState) {
  const wildId = getWildTileId(state.rules.province, state.rules.gdWildcardRedDragon);
  player.hand = sortHand(player.hand, { wildTileId: wildId, dingque: player.dingque });
}

function createPlayerFromProfile(seat: number, profile: AIProfile): PlayerState {
  return {
    seat,
    id: `ai_${profile.id}_${seat}`,
    name: profile.name,
    isAI: true,
    aiProfileId: profile.id,
    avatar: profile.avatar,
    accentColor: profile.accentColor,
    titleTag: profile.titleTag,
    dialect: profile.dialect,
    hand: [],
    drawnTile: null,
    melds: [],
    discards: [],
    score: 1000,
    dingque: null,
    hasHu: false,
    connected: true,
    ready: true,
    gangCount: { ming: 0, an: 0, bu: 0 },
  };
}

export function createOfflineGameState(options: {
  playerName?: string;
  playerAvatar?: string;
  rules?: Partial<GameRules>;
  opponentIds?: string[];
}): GameState {
  const rules: GameRules = { ...DEFAULT_RULES, ...(options.rules ?? {}) };
  const defaults = pickDefaultOpponents(rules.province);
  const pickedProfiles: AIProfile[] = [0, 1, 2].map((i) => {
    const id = options.opponentIds?.[i];
    return AI_PROFILES.find((p) => p.id === id) ?? defaults[i];
  });

  const human: PlayerState = {
    seat: 0,
    id: 'local_human',
    name: options.playerName?.trim() || '我（茶客）',
    isAI: false,
    avatar: options.playerAvatar || '🀄',
    accentColor: '#eab308',
    titleTag: '本桌东道',
    dialect: rules.province === 'guangdong' ? 'yue' : rules.province === 'sichuan' ? 'chuan' : rules.province === 'changsha' ? 'xiang' : 'mandarin',
    hand: [],
    drawnTile: null,
    melds: [],
    discards: [],
    score: 1000,
    dingque: null,
    hasHu: false,
    connected: true,
    ready: true,
    gangCount: { ming: 0, an: 0, bu: 0 },
  };

  const players: PlayerState[] = [
    human,
    createPlayerFromProfile(1, pickedProfiles[0]),
    createPlayerFromProfile(2, pickedProfiles[1]),
    createPlayerFromProfile(3, pickedProfiles[2]),
  ];

  const state: GameState = {
    roomId: 'OFFLINE',
    rules,
    phase: 'waiting',
    roundNumber: 0,
    dealerSeat: 0,
    windRound: 0,
    currentSeat: 0,
    deck: [],
    deckTotal: PROVINCE_MAP[rules.province].tileCount,
    deadWallCount: 0,
    players,
    lastDiscard: null,
    pendingClaim: null,
    lastDrawWasGang: false,
    turnCount: 0,
    startingHus: [],
    settlement: null,
    scoreHistory: [[1000, 1000, 1000, 1000]],
    logs: [],
    actionEffect: null,
    bubbles: [],
  };

  return startNewRound(state);
}

export function createRoomGameState(roomId: string, rules?: Partial<GameRules>): GameState {
  const merged: GameRules = { ...DEFAULT_RULES, ...(rules ?? {}) };
  return {
    roomId,
    rules: merged,
    phase: 'waiting',
    roundNumber: 0,
    dealerSeat: 0,
    windRound: 0,
    currentSeat: 0,
    deck: [],
    deckTotal: PROVINCE_MAP[merged.province].tileCount,
    deadWallCount: 0,
    players: [],
    lastDiscard: null,
    pendingClaim: null,
    lastDrawWasGang: false,
    turnCount: 0,
    startingHus: [],
    settlement: null,
    scoreHistory: [],
    logs: [],
    actionEffect: null,
    bubbles: [],
  };
}

export function cloneState(state: GameState): GameState {
  return structuredClone(state);
}

export function nextActiveSeat(state: GameState, fromSeat: number): number {
  for (let step = 1; step <= 4; step++) {
    const s = (fromSeat + step) % 4;
    if (!state.players[s].hasHu) return s;
  }
  return fromSeat;
}

export function activePlayerCount(state: GameState): number {
  return state.players.filter((p) => !p.hasHu).length;
}

export function getHorseReserveCount(rules: GameRules): number {
  if (rules.province === 'guangdong' || rules.province === 'changsha') {
    return rules.horseCount;
  }
  return 0;
}

export function startNewRound(prev: GameState, rand: () => number = Math.random): GameState {
  const state = cloneState(prev);
  state.roundNumber += 1;
  state.windRound = Math.floor((state.roundNumber - 1) / 4) % 4;
  state.settlement = null;
  state.pendingClaim = null;
  state.lastDiscard = null;
  state.lastDrawWasGang = false;
  state.turnCount = 0;
  state.startingHus = [];
  state.actionEffect = null;

  const deck = shuffleDeck(buildDeck(state.rules.province), rand);
  state.deckTotal = deck.length;
  state.deadWallCount = getHorseReserveCount(state.rules);
  state.deck = deck;

  for (const p of state.players) {
    p.hand = [];
    p.drawnTile = null;
    p.melds = [];
    p.discards = [];
    p.dingque = null;
    p.hasHu = false;
    p.huInfo = undefined;
    p.gangCount = { ming: 0, an: 0, bu: 0 };
    p.lastBubble = undefined;
  }
  state.bubbles = [];

  // Deal 13 tiles to each player, dealer gets 14th
  for (let i = 0; i < 13; i++) {
    for (let s = 0; s < 4; s++) {
      const seat = (state.dealerSeat + s) % 4;
      state.players[seat].hand.push(state.deck.pop()!);
    }
  }
  const dealer = state.players[state.dealerSeat];
  const dealerDraw = state.deck.pop()!;
  dealer.hand.push(dealerDraw);
  dealer.drawnTile = dealerDraw;

  for (const p of state.players) {
    sortPlayerHand(state, p);
  }

  state.currentSeat = state.dealerSeat;
  addLog(
    state,
    `第 ${state.roundNumber} 局开始 · ${PROVINCE_MAP[state.rules.province].name} · 庄家：${dealer.name}`,
    'info',
  );

  // One playful opening greeting from a random AI
  const aiPlayers = state.players.filter((p) => p.isAI);
  if (aiPlayers.length > 0) {
    const speaker = aiPlayers[Math.floor(rand() * aiPlayers.length)];
    pushBubble(state, speaker.seat, pickRandomLine(speaker.aiProfileId, 'start', rand), 'happy');
  }

  // Changsha 起手胡 detection
  if (state.rules.province === 'changsha' && state.rules.enableStartingHu) {
    const results: StartingHuResult[] = [];
    for (const p of state.players) {
      const check = detectChangshaStartingHu(p.hand);
      if (check.patterns.length > 0) {
        results.push({
          seat: p.seat,
          playerName: p.name,
          patterns: check.patterns,
          bonus: check.bonus,
        });
      }
    }
    if (results.length > 0) {
      state.startingHus = results;
      for (const r of results) {
        const gain = state.rules.baseScore * Math.max(1, Math.round(r.bonus / 3));
        for (const p of state.players) {
          if (p.seat === r.seat) p.score += gain * 3;
          else p.score -= gain;
        }
        addLog(state, `起手胡！${r.playerName} 亮出【${r.patterns.join('、')}】各家付 ${gain}`, 'win', r.seat);
        setActionEffect(state, r.seat, '起手胡', 'starting_hu', r.patterns.join(' · '));
      }
    }
  }

  // Sichuan must do dingque first
  if (state.rules.province === 'sichuan') {
    state.phase = 'dingque';
    addLog(state, '四川血战：请各位选择【定缺】花色', 'dingque');
  } else {
    state.phase = 'play';
  }

  return state;
}

export function applyDingque(prev: GameState, seat: number, suit: CoreSuit): GameState {
  if (prev.phase !== 'dingque') return prev;
  const state = cloneState(prev);
  const p = state.players[seat];
  if (!p || p.dingque !== null) return prev;
  p.dingque = suit;
  sortPlayerHand(state, p);
  addLog(state, `${p.name} 定缺【${getCoreSuitLabel(suit)}】`, 'dingque', seat);
  if (p.isAI && Math.random() < 0.45) {
    pushBubble(state, seat, pickRandomLine(p.aiProfileId, 'dingque'), 'neutral');
  }
  if (state.players.every((pl) => pl.dingque !== null)) {
    state.phase = 'play';
    addLog(state, '全员定缺完成，血战正式开始！', 'info');
  }
  return state;
}

function drawTileForSeat(state: GameState, seat: number, fromGang = false): boolean {
  const usableRemaining = state.deck.length - state.deadWallCount;
  if (usableRemaining <= 0) {
    finishAsDraw(state);
    return false;
  }
  const tile = fromGang ? state.deck.shift()! : state.deck.pop()!;
  const p = state.players[seat];
  p.hand.push(tile);
  p.drawnTile = tile;
  sortPlayerHand(state, p);
  state.currentSeat = seat;
  state.lastDrawWasGang = fromGang;
  state.phase = 'play';
  state.turnCount += 1;
  return true;
}

export function getSelfActions(state: GameState, seat: number): PendingActionOption[] {
  if (state.phase !== 'play' || state.currentSeat !== seat) return [];
  const p = state.players[seat];
  if (p.hasHu) return [];
  const options: PendingActionOption[] = [];

  // Self Hu (自摸 / 杠上开花 / 海底捞月)
  const usableLeft = state.deck.length - state.deadWallCount;
  const winType = state.lastDrawWasGang
    ? 'gangshangkaihua'
    : usableLeft <= 0
      ? 'haidi'
      : 'zimo';
  const ev = evaluateWinHand({
    handTiles: p.hand,
    winTile: p.drawnTile ?? p.hand[p.hand.length - 1],
    melds: p.melds,
    rules: state.rules,
    winType,
    dingque: p.dingque,
    dealerSeat: state.dealerSeat,
    playerSeat: seat,
    windRound: state.windRound,
  });
  if (ev.isWin) {
    options.push({
      type: 'hu',
      tile: p.drawnTile ?? p.hand[p.hand.length - 1],
      label: winType === 'gangshangkaihua' ? '杠上花' : '自摸',
      evaluation: ev,
    });
  }

  // Self Gang (暗杠 / 补杠) — disallow gang if tile is dingque in Sichuan
  if (usableLeft > 0) {
    const counts = tilesToCounts(p.hand);
    for (let t = 0; t < 34; t++) {
      if (state.rules.province === 'sichuan' && p.dingque && getTileSuit(t) === p.dingque) continue;
      if (counts[t] === 4) {
        options.push({
          type: 'gang',
          tile: t,
          gangType: 'an_gang',
          meldTiles: [t, t, t, t],
          label: `暗杠 ${getTileName(t)}`,
        });
      }
    }
    for (const m of p.melds) {
      if (m.type === 'peng' && counts[m.tiles[0]] >= 1) {
        const t = m.tiles[0];
        if (state.rules.province === 'sichuan' && p.dingque && getTileSuit(t) === p.dingque) continue;
        options.push({
          type: 'gang',
          tile: t,
          gangType: 'bu_gang',
          meldTiles: [t, t, t, t],
          label: `补杠 ${getTileName(t)}`,
        });
      }
    }
  }

  return options;
}

function buildClaimOptionsForDiscard(state: GameState, fromSeat: number, tile: number): Record<number, PendingActionOption[]> {
  const map: Record<number, PendingActionOption[]> = {};
  const allowChi = PROVINCE_MAP[state.rules.province].allowChi;
  const usableLeft = state.deck.length - state.deadWallCount;
  const nextSeat = nextActiveSeat(state, fromSeat);

  for (const p of state.players) {
    if (p.seat === fromSeat || p.hasHu) continue;
    const opts: PendingActionOption[] = [];

    // 1. Hu (荣和 / 放炮 / 海底 / 杠上炮)
    const testHand = p.hand.concat(tile);
    const winType = state.lastDrawWasGang && state.rules.province === 'sichuan'
      ? 'gangshangpao'
      : usableLeft <= 0
        ? 'haidi'
        : 'dianpao';
    const ev = evaluateWinHand({
      handTiles: testHand,
      winTile: tile,
      melds: p.melds,
      rules: state.rules,
      winType,
      dingque: p.dingque,
      dealerSeat: state.dealerSeat,
      playerSeat: p.seat,
      windRound: state.windRound,
    });
    if (ev.isWin) {
      opts.push({
        type: 'hu',
        tile,
        label: '胡',
        evaluation: ev,
      });
    }

    const isDq = state.rules.province === 'sichuan' && p.dingque && getTileSuit(tile) === p.dingque;
    if (!isDq) {
      const counts = tilesToCounts(p.hand);
      // 2. Ming Gang
      if (counts[tile] >= 3 && usableLeft > 0) {
        opts.push({
          type: 'gang',
          tile,
          gangType: 'ming_gang',
          meldTiles: [tile, tile, tile, tile],
          label: '明杠',
        });
      }
      // 3. Peng
      if (counts[tile] >= 2) {
        opts.push({
          type: 'peng',
          tile,
          meldTiles: [tile, tile, tile],
          label: '碰',
        });
      }
      // 4. Chi (only next seat & allowed province & no dingque)
      if (allowChi && p.seat === nextSeat) {
        const combos = getAllChiCombos(p.hand, tile);
        for (const c of combos) {
          opts.push({
            type: 'chi',
            tile,
            meldTiles: c,
            label: `吃 ${c.map((x) => getTileName(x)).join('')}`,
          });
        }
      }
    }

    if (opts.length > 0) {
      opts.push({ type: 'pass', tile, label: '过' });
      map[p.seat] = opts;
    }
  }

  return map;
}

export function applyDiscard(prev: GameState, seat: number, tile: number): GameState {
  if (prev.phase !== 'play' || prev.currentSeat !== seat) return prev;
  const state = cloneState(prev);
  const p = state.players[seat];
  const idx = p.hand.indexOf(tile);
  if (idx === -1) return prev;

  // Enforce Sichuan dingque: if player still holds dingque tiles, must discard one of them
  if (state.rules.province === 'sichuan' && p.dingque) {
    if (hasDingqueTile(p.hand, p.dingque) && getTileSuit(tile) !== p.dingque) {
      return prev;
    }
  }

  p.hand.splice(idx, 1);
  p.drawnTile = null;
  p.discards.push(tile);
  sortPlayerHand(state, p);

  state.lastDiscard = { seat, tile };
  addLog(state, `${p.name} 打出 ${getTileName(tile)}`, 'info', seat);

  const claims = buildClaimOptionsForDiscard(state, seat, tile);
  if (Object.keys(claims).length > 0) {
    state.pendingClaim = {
      fromSeat: seat,
      tile,
      kind: 'discard',
      optionsBySeat: claims,
      respondedSeats: {},
    };
    state.phase = 'claim';
    return state;
  }

  // Nobody can claim: next active player draws
  const next = nextActiveSeat(state, seat);
  drawTileForSeat(state, next, false);
  return state;
}

export function applySelfGang(
  prev: GameState,
  seat: number,
  tile: number,
  gangType: 'an_gang' | 'bu_gang',
): GameState {
  if (prev.phase !== 'play' || prev.currentSeat !== seat) return prev;
  const state = cloneState(prev);
  const p = state.players[seat];

  if (gangType === 'an_gang') {
    const counts = tilesToCounts(p.hand);
    if (counts[tile] < 4) return prev;
    for (let i = 0; i < 4; i++) {
      const idx = p.hand.indexOf(tile);
      if (idx >= 0) p.hand.splice(idx, 1);
    }
    p.drawnTile = null;
    p.melds.push({ type: 'an_gang', tiles: [tile, tile, tile, tile] });
    p.gangCount.an += 1;

    // Immediate payout for gang (下雨 / 暗杠奖)
    const payEach = state.rules.baseScore * (state.rules.province === 'sichuan' ? 2 : 1);
    const activeOthers = state.players.filter((o) => o.seat !== seat && !o.hasHu);
    for (const o of activeOthers) {
      o.score -= payEach;
      p.score += payEach;
    }

    addLog(
      state,
      `${p.name} 暗杠 ${getTileName(tile)}（${state.rules.province === 'sichuan' ? '下雨' : '暗杠'} +${payEach * activeOthers.length}）`,
      'gang',
      seat,
    );
    setActionEffect(state, seat, state.rules.province === 'sichuan' ? '下雨' : '暗杠', 'rain', getTileName(tile));
    if (p.isAI) pushBubble(state, seat, pickRandomLine(p.aiProfileId, 'gang'), 'happy');

    drawTileForSeat(state, seat, true);
    return state;
  }

  // Bu gang (补杠) — check for rob-the-kong (抢杠胡) first!
  const meld = p.melds.find((m) => m.type === 'peng' && m.tiles[0] === tile);
  const idx = p.hand.indexOf(tile);
  if (!meld || idx === -1) return prev;

  const robOptions: Record<number, PendingActionOption[]> = {};
  for (const o of state.players) {
    if (o.seat === seat || o.hasHu) continue;
    const ev = evaluateWinHand({
      handTiles: o.hand.concat(tile),
      winTile: tile,
      melds: o.melds,
      rules: state.rules,
      winType: 'qianggang',
      dingque: o.dingque,
      dealerSeat: state.dealerSeat,
      playerSeat: o.seat,
      windRound: state.windRound,
    });
    if (ev.isWin) {
      robOptions[o.seat] = [
        { type: 'hu', tile, label: '抢杠胡', evaluation: ev },
        { type: 'pass', tile, label: '过' },
      ];
    }
  }

  if (Object.keys(robOptions).length > 0) {
    state.pendingClaim = {
      fromSeat: seat,
      tile,
      kind: 'bu_gang',
      optionsBySeat: robOptions,
      respondedSeats: {},
    };
    state.phase = 'claim';
    addLog(state, `${p.name} 试图补杠 ${getTileName(tile)}，触发抢杠检查！`, 'gang', seat);
    return state;
  }

  // Complete bu_gang immediately
  executeBuGangComplete(state, seat, tile);
  return state;
}

function executeBuGangComplete(state: GameState, seat: number, tile: number) {
  const p = state.players[seat];
  const meld = p.melds.find((m) => m.type === 'peng' && m.tiles[0] === tile);
  const idx = p.hand.indexOf(tile);
  if (!meld || idx === -1) return;
  p.hand.splice(idx, 1);
  p.drawnTile = null;
  meld.type = 'bu_gang';
  meld.tiles = [tile, tile, tile, tile];
  p.gangCount.bu += 1;

  const payEach = state.rules.baseScore;
  const activeOthers = state.players.filter((o) => o.seat !== seat && !o.hasHu);
  for (const o of activeOthers) {
    o.score -= payEach;
    p.score += payEach;
  }
  addLog(
    state,
    `${p.name} 补杠 ${getTileName(tile)}（${state.rules.province === 'sichuan' ? '刮风' : '明杠'} +${payEach * activeOthers.length}）`,
    'gang',
    seat,
  );
  setActionEffect(state, seat, state.rules.province === 'sichuan' ? '刮风' : '杠', 'wind', getTileName(tile));
  if (p.isAI) pushBubble(state, seat, pickRandomLine(p.aiProfileId, 'gang'), 'happy');

  drawTileForSeat(state, seat, true);
}

export function applySelfHu(prev: GameState, seat: number): GameState {
  if (prev.phase !== 'play' || prev.currentSeat !== seat) return prev;
  const state = cloneState(prev);
  const p = state.players[seat];
  const winTile = p.drawnTile ?? p.hand[p.hand.length - 1];
  const usableLeft = state.deck.length - state.deadWallCount;
  const winType = state.lastDrawWasGang
    ? 'gangshangkaihua'
    : usableLeft <= 0
      ? 'haidi'
      : 'zimo';

  const ev = evaluateWinHand({
    handTiles: p.hand,
    winTile,
    melds: p.melds,
    rules: state.rules,
    winType,
    dingque: p.dingque,
    dealerSeat: state.dealerSeat,
    playerSeat: seat,
    windRound: state.windRound,
  });
  if (!ev.isWin) return prev;

  settleWinners(state, [{ seat, winTile, fromSeat: null, evaluation: ev }], false);
  return state;
}

export function applyClaimResponse(prev: GameState, seat: number, option: PendingActionOption): GameState {
  if (prev.phase !== 'claim' || !prev.pendingClaim) return prev;
  const allowed = prev.pendingClaim.optionsBySeat[seat];
  if (!allowed || prev.pendingClaim.respondedSeats[seat]) return prev;

  const state = cloneState(prev);
  const claim = state.pendingClaim!;
  claim.respondedSeats[seat] = option;

  // Check if all claim seats responded
  const pendingSeats = Object.keys(claim.optionsBySeat).map(Number);
  const allResponded = pendingSeats.every((s) => !!claim.respondedSeats[s]);

  // Early short-circuit: if someone responded with hu, wait only for other potential hu seats
  const huCapableSeats = pendingSeats.filter((s) =>
    claim.optionsBySeat[s].some((o) => o.type === 'hu'),
  );
  const allHuResponded = huCapableSeats.every((s) => !!claim.respondedSeats[s]);
  const anyHuChosen = huCapableSeats.some((s) => claim.respondedSeats[s]?.type === 'hu');

  if (!(allResponded || (anyHuChosen && allHuResponded))) {
    return state;
  }

  // Resolve priority: hu > gang/peng > chi
  const huWinners = pendingSeats
    .filter((s) => claim.respondedSeats[s]?.type === 'hu')
    .map((s) => {
      const chosen = claim.respondedSeats[s]!;
      const p = state.players[s];
      const ev =
        chosen.evaluation ??
        evaluateWinHand({
          handTiles: p.hand.concat(claim.tile),
          winTile: claim.tile,
          melds: p.melds,
          rules: state.rules,
          winType: claim.kind === 'bu_gang' ? 'qianggang' : 'dianpao',
          dingque: p.dingque,
          dealerSeat: state.dealerSeat,
          playerSeat: s,
          windRound: state.windRound,
        });
      return { seat: s, winTile: claim.tile, fromSeat: claim.fromSeat, evaluation: ev };
    });

  state.pendingClaim = null;

  if (huWinners.length > 0) {
    if (claim.kind === 'bu_gang') {
      // Remove the robbed tile from caller's hand
      const caller = state.players[claim.fromSeat];
      const idx = caller.hand.indexOf(claim.tile);
      if (idx >= 0) caller.hand.splice(idx, 1);
      caller.drawnTile = null;
    } else {
      // Pop tile from discarder's discard river
      const disc = state.players[claim.fromSeat].discards;
      if (disc.length > 0 && disc[disc.length - 1] === claim.tile) disc.pop();
    }
    settleWinners(state, huWinners, claim.kind === 'bu_gang');
    return state;
  }

  // If it was a bu_gang and nobody robbed it, complete the bu_gang!
  if (claim.kind === 'bu_gang') {
    executeBuGangComplete(state, claim.fromSeat, claim.tile);
    return state;
  }

  // Check gang / peng
  const pengOrGangSeat = pendingSeats.find((s) => {
    const t = claim.respondedSeats[s]?.type;
    return t === 'gang' || t === 'peng';
  });
  if (pengOrGangSeat !== undefined) {
    const chosen = claim.respondedSeats[pengOrGangSeat]!;
    const p = state.players[pengOrGangSeat];
    const fromP = state.players[claim.fromSeat];
    if (fromP.discards.length > 0 && fromP.discards[fromP.discards.length - 1] === claim.tile) {
      fromP.discards.pop();
    }
    state.lastDiscard = null;

    if (chosen.type === 'gang') {
      for (let i = 0; i < 3; i++) {
        const idx = p.hand.indexOf(claim.tile);
        if (idx >= 0) p.hand.splice(idx, 1);
      }
      p.melds.push({
        type: 'ming_gang',
        tiles: [claim.tile, claim.tile, claim.tile, claim.tile],
        fromSeat: claim.fromSeat,
        calledTile: claim.tile,
      });
      p.gangCount.ming += 1;

      const pay = state.rules.baseScore * 2;
      fromP.score -= pay;
      p.score += pay;

      addLog(
        state,
        `${p.name} 明杠 ${fromP.name} 的 ${getTileName(claim.tile)}（+${pay}）`,
        'gang',
        pengOrGangSeat,
      );
      setActionEffect(state, pengOrGangSeat, state.rules.province === 'sichuan' ? '刮风' : '杠', 'gang', getTileName(claim.tile));
      if (p.isAI) pushBubble(state, pengOrGangSeat, pickRandomLine(p.aiProfileId, 'gang'), 'happy');

      drawTileForSeat(state, pengOrGangSeat, true);
      return state;
    }

    // Peng
    for (let i = 0; i < 2; i++) {
      const idx = p.hand.indexOf(claim.tile);
      if (idx >= 0) p.hand.splice(idx, 1);
    }
    p.melds.push({
      type: 'peng',
      tiles: [claim.tile, claim.tile, claim.tile],
      fromSeat: claim.fromSeat,
      calledTile: claim.tile,
    });
    sortPlayerHand(state, p);
    state.currentSeat = pengOrGangSeat;
    state.lastDrawWasGang = false;
    state.phase = 'play';
    addLog(state, `${p.name} 碰 ${getTileName(claim.tile)}`, 'action', pengOrGangSeat);
    setActionEffect(state, pengOrGangSeat, '碰', 'peng', getTileName(claim.tile));
    if (p.isAI) pushBubble(state, pengOrGangSeat, pickRandomLine(p.aiProfileId, 'peng'), 'happy');
    return state;
  }

  // Check chi
  const chiSeat = pendingSeats.find((s) => claim.respondedSeats[s]?.type === 'chi');
  if (chiSeat !== undefined) {
    const chosen = claim.respondedSeats[chiSeat]!;
    const p = state.players[chiSeat];
    const fromP = state.players[claim.fromSeat];
    if (fromP.discards.length > 0 && fromP.discards[fromP.discards.length - 1] === claim.tile) {
      fromP.discards.pop();
    }
    state.lastDiscard = null;
    const combo = chosen.meldTiles ?? [claim.tile, claim.tile, claim.tile];
    let removedCalled = false;
    for (const t of combo) {
      if (t === claim.tile && !removedCalled) {
        removedCalled = true;
        continue;
      }
      const idx = p.hand.indexOf(t);
      if (idx >= 0) p.hand.splice(idx, 1);
    }
    p.melds.push({
      type: 'chi',
      tiles: combo,
      fromSeat: claim.fromSeat,
      calledTile: claim.tile,
    });
    sortPlayerHand(state, p);
    state.currentSeat = chiSeat;
    state.lastDrawWasGang = false;
    state.phase = 'play';
    addLog(state, `${p.name} 吃 ${combo.map(getTileName).join('')}`, 'action', chiSeat);
    setActionEffect(state, chiSeat, '吃', 'chi', getTileName(claim.tile));
    if (p.isAI) pushBubble(state, chiSeat, pickRandomLine(p.aiProfileId, 'chi'), 'happy');
    return state;
  }

  // All passed -> next active seat draws
  const next = nextActiveSeat(state, claim.fromSeat);
  drawTileForSeat(state, next, false);
  return state;
}

function settleWinners(
  state: GameState,
  winners: { seat: number; winTile: number; fromSeat: number | null; evaluation: ReturnType<typeof evaluateWinHand> }[],
  isRobKong: boolean,
) {
  const deltaBySeat = [0, 0, 0, 0];
  let horses: HorseResult[] = [];
  let horseHitCount = 0;

  // Flip horses/birds for Guangdong & Changsha (only ends round immediately)
  if ((state.rules.province === 'guangdong' || state.rules.province === 'changsha') && state.deadWallCount > 0) {
    const horseTiles: number[] = [];
    const n = Math.min(state.deadWallCount, state.deck.length);
    for (let i = 0; i < n; i++) {
      horseTiles.push(state.deck.shift()!);
    }
    const primarySeat = winners[0].seat;
    horses = evaluateHorses(horseTiles, state.rules.province, (primarySeat - state.dealerSeat + 4) % 4);
    horseHitCount = horses.filter((h) => h.isHit).length;
    addLog(
      state,
      `${state.rules.province === 'guangdong' ? '买马' : '扎鸟'}开奖：${horses.map((h) => `${getTileName(h.tile)}${h.isHit ? '✓' : ''}`).join('、')}（中 ${horseHitCount}）`,
      'horse',
    );
  }

  const horseMult = 1 + horseHitCount;
  const isSichuan = state.rules.province === 'sichuan';

  for (const w of winners) {
    const player = state.players[w.seat];
    const perPayer = Math.round(w.evaluation.basePoints * horseMult);
    player.hasHu = true;
    player.huInfo = {
      winTile: w.winTile,
      fromSeat: w.fromSeat,
      evaluation: w.evaluation,
    };
    if (w.fromSeat !== null && !player.hand.includes(w.winTile)) {
      player.hand.push(w.winTile);
    }
    sortPlayerHand(state, player);

    if (w.fromSeat === null) {
      // Self draw: every other active player pays
      const payers = state.players.filter((o) => o.seat !== w.seat && (!isSichuan || !o.hasHu));
      for (const o of payers) {
        o.score -= perPayer;
        deltaBySeat[o.seat] -= perPayer;
        player.score += perPayer;
        deltaBySeat[w.seat] += perPayer;
      }
      setActionEffect(state, w.seat, '自摸', 'zimo', w.evaluation.patterns[0]?.name);
      addLog(
        state,
        `🎉 ${player.name} 自摸！【${w.evaluation.patterns.map((p) => p.name).join(' · ')}】+${deltaBySeat[w.seat]}`,
        'win',
        w.seat,
      );
      if (player.isAI) pushBubble(state, w.seat, pickRandomLine(player.aiProfileId, 'zimo'), 'win');
    } else {
      // Discard win: discarder pays (double for non-Sichuan Guangdong convenience? keep clear 2x base or 3x)
      const fromP = state.players[w.fromSeat];
      const discardPay = isSichuan ? perPayer : perPayer * 2;
      fromP.score -= discardPay;
      deltaBySeat[w.fromSeat] -= discardPay;
      player.score += discardPay;
      deltaBySeat[w.seat] += discardPay;

      setActionEffect(state, w.seat, isRobKong ? '抢杠胡' : '胡牌', 'hu', w.evaluation.patterns[0]?.name);
      addLog(
        state,
        `🎉 ${player.name} ${isRobKong ? '抢杠胡' : '胡'} ${fromP.name} 的 ${getTileName(w.winTile)}！【${w.evaluation.patterns.map((p) => p.name).join(' · ')}】+${discardPay}`,
        'win',
        w.seat,
      );
      if (player.isAI) pushBubble(state, w.seat, pickRandomLine(player.aiProfileId, 'hu'), 'win');
      if (fromP.isAI) pushBubble(state, fromP.seat, pickRandomLine(fromP.aiProfileId, 'dianpao'), 'lose');
    }
  }

  // Sichuan blood battle: continue if >= 2 active players left and deck has tiles
  if (isSichuan && activePlayerCount(state) >= 2 && state.deck.length - state.deadWallCount > 0) {
    const startFrom = winners[winners.length - 1].fromSeat ?? winners[0].seat;
    const next = nextActiveSeat(state, startFrom);
    drawTileForSeat(state, next, false);
    addLog(state, `血战继续！剩余 ${activePlayerCount(state)} 位雀友奋战中…`, 'info');
    return;
  }

  // End the round and build settlement
  const allWinners = state.players
    .filter((p) => p.hasHu && p.huInfo)
    .map((p) => ({
      seat: p.seat,
      name: p.name,
      hand: p.hand.slice(),
      melds: p.melds.slice(),
      winTile: p.huInfo!.winTile,
      fromSeat: p.huInfo!.fromSeat,
      evaluation: p.huInfo!.evaluation,
      delta: deltaBySeat[p.seat],
    }));

  const extraNotes: string[] = [];
  if (isSichuan && activePlayerCount(state) >= 2) {
    applySichuanDrawPenalties(state, deltaBySeat, extraNotes);
  }

  // Pick a witty AI post-round comment
  const commenter = state.players.find((p) => p.isAI && (winners.some((w) => w.seat === p.seat) || true));
  const aiComment = commenter
    ? {
        seat: commenter.seat,
        name: commenter.name,
        avatar: commenter.avatar,
        text: winners.some((w) => w.seat === commenter.seat)
          ? pickRandomLine(commenter.aiProfileId, winners[0].fromSeat === null ? 'zimo' : 'hu')
          : pickRandomLine(commenter.aiProfileId, 'dianpao'),
      }
    : undefined;

  state.settlement = {
    roundNumber: state.roundNumber,
    isDraw: allWinners.length === 0,
    winners: allWinners,
    losers: winners.filter((w) => w.fromSeat !== null).map((w) => w.fromSeat!),
    horses,
    horseHitCount,
    startingHus: state.startingHus,
    deltaBySeat,
    extraNotes,
    aiComment,
    endedAt: Date.now(),
  };

  state.scoreHistory.push(state.players.map((p) => p.score));
  // Dealer rotation: winner stays dealer if dealer won, else advance
  if (!winners.some((w) => w.seat === state.dealerSeat)) {
    state.dealerSeat = (state.dealerSeat + 1) % 4;
  }
  state.phase = 'round_end';
}

function applySichuanDrawPenalties(state: GameState, deltaBySeat: number[], extraNotes: string[]) {
  const active = state.players.filter((p) => !p.hasHu);
  const pigs = active.filter((p) => p.dingque && hasDingqueTile(p.hand, p.dingque));
  const nonPigs = active.filter((p) => !pigs.includes(p));

  // 查花猪: pigs pay each non-pig
  if (pigs.length > 0 && nonPigs.length > 0) {
    const fine = state.rules.baseScore * 8;
    for (const pig of pigs) {
      for (const np of nonPigs) {
        pig.score -= fine;
        np.score += fine;
        deltaBySeat[pig.seat] -= fine;
        deltaBySeat[np.seat] += fine;
      }
      extraNotes.push(`查花猪：${pig.name} 手留缺门，赔付每家 ${fine}`);
      addLog(state, `🐷 查花猪：${pig.name} 赔付每家 ${fine}`, 'action', pig.seat);
    }
  }

  // 查大叫: non-waiting players pay waiting players
  const waiting = nonPigs.filter(
    (p) => getWaitingTiles(p.hand.slice(), { rules: state.rules, melds: p.melds, dingque: p.dingque }).length > 0,
  );
  const notWaiting = nonPigs.filter((p) => !waiting.includes(p));
  if (waiting.length > 0 && notWaiting.length > 0) {
    const fine = state.rules.baseScore * 4;
    for (const nw of notWaiting) {
      for (const wp of waiting) {
        nw.score -= fine;
        wp.score += fine;
        deltaBySeat[nw.seat] -= fine;
        deltaBySeat[wp.seat] += fine;
      }
      extraNotes.push(`查大叫：${nw.name} 未听牌，赔付听牌家 ${fine}`);
      addLog(state, `📢 查大叫：${nw.name} 赔付听牌家 ${fine}`, 'action', nw.seat);
    }
  }
}

function finishAsDraw(state: GameState) {
  const deltaBySeat = [0, 0, 0, 0];
  const extraNotes: string[] = [];

  if (state.rules.province === 'sichuan') {
    applySichuanDrawPenalties(state, deltaBySeat, extraNotes);
  } else {
    extraNotes.push('牌墙摸空，本局荒庄流局');
  }

  const allWinners = state.players
    .filter((p) => p.hasHu && p.huInfo)
    .map((p) => ({
      seat: p.seat,
      name: p.name,
      hand: p.hand.slice(),
      melds: p.melds.slice(),
      winTile: p.huInfo!.winTile,
      fromSeat: p.huInfo!.fromSeat,
      evaluation: p.huInfo!.evaluation,
      delta: deltaBySeat[p.seat],
    }));

  const settlement: SettlementRecord = {
    roundNumber: state.roundNumber,
    isDraw: allWinners.length === 0,
    winners: allWinners,
    horses: [],
    horseHitCount: 0,
    startingHus: state.startingHus,
    deltaBySeat,
    extraNotes,
    endedAt: Date.now(),
  };

  state.settlement = settlement;
  state.scoreHistory.push(state.players.map((p) => p.score));
  state.dealerSeat = (state.dealerSeat + 1) % 4;
  state.phase = 'round_end';
  addLog(state, allWinners.length === 0 ? '本局荒庄流局' : '血战摸空，结算完毕', 'info');
}

// Execute one single AI step (for offline timers & server ticks)
export function stepAI(prev: GameState): { state: GameState; acted: boolean; actionKind?: string } {
  const diff = prev.rules.aiDifficulty;

  if (prev.phase === 'dingque') {
    const aiSeat = prev.players.find((p) => p.isAI && p.dingque === null)?.seat;
    if (aiSeat !== undefined) {
      const suit = aiChooseDingque(prev.players[aiSeat], diff);
      return { state: applyDingque(prev, aiSeat, suit), acted: true, actionKind: 'dingque' };
    }
    return { state: prev, acted: false };
  }

  if (prev.phase === 'claim' && prev.pendingClaim) {
    const aiSeat = Object.keys(prev.pendingClaim.optionsBySeat)
      .map(Number)
      .find((s) => prev.players[s].isAI && !prev.pendingClaim!.respondedSeats[s]);
    if (aiSeat !== undefined) {
      const opts = prev.pendingClaim.optionsBySeat[aiSeat];
      const chosen = aiChooseClaim(prev, aiSeat, opts, diff);
      return { state: applyClaimResponse(prev, aiSeat, chosen), acted: true, actionKind: chosen.type };
    }
    return { state: prev, acted: false };
  }

  if (prev.phase === 'play') {
    const seat = prev.currentSeat;
    const p = prev.players[seat];
    if (!p.isAI || p.hasHu) return { state: prev, acted: false };

    const selfOpts = getSelfActions(prev, seat);
    const huOpt = selfOpts.find((o) => o.type === 'hu');
    if (huOpt) {
      return { state: applySelfHu(prev, seat), acted: true, actionKind: 'hu' };
    }
    const gangOpt = selfOpts.find((o) => o.type === 'gang');
    if (
      gangOpt &&
      (gangOpt.gangType === 'an_gang' || gangOpt.gangType === 'bu_gang') &&
      aiShouldSelfGang(prev, seat, gangOpt.tile, gangOpt.gangType, diff)
    ) {
      return {
        state: applySelfGang(prev, seat, gangOpt.tile, gangOpt.gangType),
        acted: true,
        actionKind: 'gang',
      };
    }

    const tile = aiChooseDiscard(prev, seat, diff);
    return { state: applyDiscard(prev, seat, tile), acted: true, actionKind: 'discard' };
  }

  return { state: prev, acted: false };
}

// Sanitize private hand & deck info for a given viewer seat
export function sanitizeStateForSeat(state: GameState, viewerSeat: number): PublicGameState {
  const revealAll = state.phase === 'round_end';
  const publicPlayers: PublicPlayerState[] = state.players.map((p) => {
    const visible = p.seat === viewerSeat || revealAll || p.hasHu;
    return {
      ...p,
      hand: visible ? p.hand.slice() : [],
      handCount: p.hand.length,
      drawnTile: visible ? p.drawnTile : null,
      hasDrawnTile: p.drawnTile !== null,
    };
  });

  // Hide claim options for other seats
  const sanitizedClaim = state.pendingClaim
    ? {
        ...state.pendingClaim,
        optionsBySeat:
          viewerSeat >= 0 && state.pendingClaim.optionsBySeat[viewerSeat]
            ? { [viewerSeat]: state.pendingClaim.optionsBySeat[viewerSeat] }
            : {},
      }
    : null;

  const { deck, players: _players, ...rest } = state;
  return {
    ...rest,
    deckRemaining: Math.max(0, deck.length - state.deadWallCount),
    viewerSeat,
    players: publicPlayers,
    pendingClaim: sanitizedClaim,
  };
}

export function buildVisibleCountsForSeat(state: PublicGameState, seat: number): number[] {
  const counts = new Array(34).fill(0);
  const me = state.players[seat];
  if (me) {
    for (const t of me.hand) counts[t]++;
  }
  for (const p of state.players) {
    for (const t of p.discards) counts[t]++;
    for (const m of p.melds) {
      for (const t of m.tiles) counts[t]++;
    }
  }
  return counts;
}
