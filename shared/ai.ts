import { AI_PROFILE_MAP, AI_PROFILES } from './aiProfiles.ts';
import {
  analyzeDiscardOptions,
  calculateShanten,
  recommendDingqueSuit,
} from './evaluator.ts';
import { getTileSuit, getWildTileId, tilesToCounts } from './tiles.ts';
import type {
  AIDifficulty,
  CoreSuit,
  GameState,
  PendingActionOption,
  PlayerState,
} from './types.ts';

function buildVisibleCounts(state: GameState, seat: number): number[] {
  const counts = new Array(34).fill(0);
  const me = state.players[seat];
  for (const t of me.hand) counts[t]++;
  for (const p of state.players) {
    for (const t of p.discards) counts[t]++;
    for (const m of p.melds) {
      for (const t of m.tiles) counts[t]++;
    }
  }
  return counts;
}

// Compute danger score of discarding `tile` (higher = riskier)
function estimateTileDanger(state: GameState, seat: number, tile: number): number {
  const visible = buildVisibleCounts(state, seat);
  const remaining = Math.max(0, 4 - visible[tile]);
  if (remaining === 0) return 0; // dead tile (绝张)

  let danger = 0;
  // Middle tiles (3-7) are naturally more dangerous
  if (tile < 27) {
    const r = (tile % 9) + 1;
    if (r >= 4 && r <= 6) danger += 12;
    else if (r === 3 || r === 7) danger += 8;
    else if (r === 2 || r === 8) danger += 4;
    else danger += 2;
  } else {
    danger += remaining >= 2 ? 3 : 0.5;
  }

  const tileSuit = getTileSuit(tile);
  for (const opp of state.players) {
    if (opp.seat === seat || opp.hasHu) continue;
    // Genbutsu (safe against opponent if already in their discards)
    if (opp.discards.includes(tile)) {
      danger -= 5;
      continue;
    }
    // Check flush danger: opponent discarded lots of other suits and none of this suit
    const oppDiscardCount = opp.discards.length;
    if (oppDiscardCount >= 4) {
      const sameSuitDiscards = opp.discards.filter((d) => getTileSuit(d) === tileSuit).length;
      if (sameSuitDiscards === 0 && (tileSuit === 'wan' || tileSuit === 'tong' || tileSuit === 'tiao')) {
        danger += 16;
      }
    }
    // Melds expose threat
    if (opp.melds.length >= 2) {
      danger += 8;
    }
    // Late game amplification
    if (state.turnCount >= 22) {
      danger += 6;
    }
  }

  return Math.max(0, danger);
}

// Check how much discarding `tile` helps or hurts a big-hand route (flush/pair)
function estimateBigHandSynergy(hand: number[], tile: number, profileId?: string): number {
  const profile = (profileId && AI_PROFILE_MAP[profileId]) || AI_PROFILES[0];
  const counts = tilesToCounts(hand);
  let bonus = 0;

  // Flush bias: reward discarding minority suits when one suit dominates
  const suitCounts: Record<string, number> = { wan: 0, tong: 0, tiao: 0, honor: 0 };
  for (const t of hand) {
    const s = getTileSuit(t);
    if (s === 'wan' || s === 'tong' || s === 'tiao') suitCounts[s]++;
    else suitCounts.honor++;
  }
  const domSuit = ['wan', 'tong', 'tiao'].reduce((a, b) => (suitCounts[a] >= suitCounts[b] ? a : b));
  const domCount = suitCounts[domSuit];
  const tileSuit = getTileSuit(tile);

  if (domCount >= 6) {
    if (tileSuit !== domSuit && tileSuit !== 'wind' && tileSuit !== 'dragon') {
      bonus += profile.tendency.flushBias * 18;
    } else if (tileSuit === domSuit) {
      bonus -= profile.tendency.flushBias * 10;
    }
  }

  // Pair bias: avoid breaking pairs/triplets
  if (counts[tile] === 1) bonus += profile.tendency.pairBias * 5;
  if (counts[tile] >= 2) bonus -= profile.tendency.pairBias * 12;

  return bonus;
}

export function aiChooseDingque(player: PlayerState, difficulty: AIDifficulty): CoreSuit {
  if (difficulty === 'easy' && Math.random() < 0.25) {
    const suits: CoreSuit[] = ['wan', 'tong', 'tiao'];
    return suits[Math.floor(Math.random() * 3)];
  }
  return recommendDingqueSuit(player.hand);
}

export function aiChooseDiscard(
  state: GameState,
  seat: number,
  difficulty: AIDifficulty,
): number {
  const player = state.players[seat];
  const hand = player.hand.slice();
  const wildId = getWildTileId(state.rules.province, state.rules.gdWildcardRedDragon);

  // Sichuan: must discard dingque tiles first
  if (state.rules.province === 'sichuan' && player.dingque) {
    const dqTiles = hand.filter((t) => getTileSuit(t) === player.dingque);
    if (dqTiles.length > 0) {
      return dqTiles[Math.floor(Math.random() * dqTiles.length)];
    }
  }

  const visible = buildVisibleCounts(state, seat);
  const options = analyzeDiscardOptions(
    hand,
    { rules: state.rules, melds: player.melds, dingque: player.dingque },
    visible,
  );

  // Never discard wildcard if possible
  const safeOptions = options.filter((o) => o.tile !== wildId);
  const pool = safeOptions.length > 0 ? safeOptions : options;

  if (difficulty === 'easy') {
    // Novice: sometimes picks a suboptimal tile
    if (Math.random() < 0.38 && pool.length > 1) {
      const idx = Math.min(pool.length - 1, Math.floor(Math.random() * Math.min(5, pool.length)));
      return pool[idx].tile;
    }
    return pool[0].tile;
  }

  if (difficulty === 'medium') {
    // Street player: best shanten + ukeire, slight randomness among ties
    const top = pool.filter((o) => o.shanten === pool[0].shanten);
    return top[0].tile;
  }

  const profile = (player.aiProfileId && AI_PROFILE_MAP[player.aiProfileId]) || AI_PROFILES[0];
  const defScale = difficulty === 'master' ? 1.55 : 0.9;
  const bigHandScale = difficulty === 'master' ? 0.7 : 1.1;

  let bestTile = pool[0].tile;
  let bestScore = -Infinity;
  const minShanten = pool[0].shanten;

  for (const opt of pool) {
    // Don't sacrifice too much shanten unless big-hand lover
    if (opt.shanten > minShanten + 1) continue;

    let score = (10 - opt.shanten) * 140;
    score += opt.waitTotal * (difficulty === 'master' ? 22 : 16);
    score += opt.ukeireTotal * (difficulty === 'master' ? 6 : 4.5);

    // Big-hand personality bonus
    score += estimateBigHandSynergy(hand, opt.tile, player.aiProfileId) * bigHandScale;

    // Defense penalty (avoid dealing into opponents)
    const danger = estimateTileDanger(state, seat, opt.tile);
    score -= danger * profile.tendency.defenseWeight * defScale;

    // Slight tie-breaker preferring honors/isolated terminals early
    if (state.turnCount < 10 && opt.tile >= 27) {
      score += 4;
    }

    if (score > bestScore) {
      bestScore = score;
      bestTile = opt.tile;
    }
  }

  return bestTile;
}

export function aiChooseClaim(
  state: GameState,
  seat: number,
  options: PendingActionOption[],
  difficulty: AIDifficulty,
): PendingActionOption {
  const passOpt = options.find((o) => o.type === 'pass') ?? {
    type: 'pass' as const,
    tile: state.pendingClaim?.tile ?? 0,
    label: '过',
  };
  const huOpt = options.find((o) => o.type === 'hu');
  if (huOpt) return huOpt; // Always win if possible!

  const player = state.players[seat];
  const profile = (player.aiProfileId && AI_PROFILE_MAP[player.aiProfileId]) || AI_PROFILES[0];
  const curShanten = calculateShanten(player.hand, {
    rules: state.rules,
    melds: player.melds,
    dingque: player.dingque,
  });

  // Never gang/peng/chi dingque suit in Sichuan
  const validOpts = options.filter((o) => {
    if (o.type === 'pass') return false;
    if (state.rules.province === 'sichuan' && player.dingque) {
      if (getTileSuit(o.tile) === player.dingque) return false;
    }
    return true;
  });

  if (validOpts.length === 0) return passOpt;

  if (difficulty === 'easy') {
    // Novice loves calling everything blindly
    const gang = validOpts.find((o) => o.type === 'gang');
    if (gang && Math.random() < 0.7) return gang;
    const peng = validOpts.find((o) => o.type === 'peng');
    if (peng && Math.random() < 0.65) return peng;
    const chi = validOpts.find((o) => o.type === 'chi');
    if (chi && Math.random() < 0.5) return chi;
    return passOpt;
  }

  const gangOpt = validOpts.find((o) => o.type === 'gang');
  if (gangOpt) {
    // Gang is usually very rewarding in Guangdong/Sichuan/Changsha
    if (curShanten <= 1 && Math.random() < 0.65 + profile.tendency.aggression * 0.25) {
      return gangOpt;
    }
    if (state.rules.province === 'sichuan' && state.deck.length > 12) {
      return gangOpt;
    }
    if (Math.random() < profile.tendency.aggression * 0.8) {
      return gangOpt;
    }
  }

  const pengOpt = validOpts.find((o) => o.type === 'peng');
  if (pengOpt) {
    // Check if peng improves shanten or creates dragon/wind triplet
    const isDragonOrWind = pengOpt.tile >= 27;
    if (isDragonOrWind && Math.random() < 0.85) return pengOpt;
    if (curShanten >= 1 && Math.random() < 0.5 + profile.tendency.aggression * 0.35) {
      return pengOpt;
    }
  }

  const chiOpt = validOpts.find((o) => o.type === 'chi');
  if (chiOpt && difficulty !== 'master') {
    if (Math.random() < profile.tendency.chiPreference * 0.65) {
      return chiOpt;
    }
  } else if (chiOpt && difficulty === 'master') {
    // Master evaluates whether chi strictly reduces shanten
    const nextHand = player.hand.slice();
    const toRemove = (chiOpt.meldTiles ?? []).filter((t, i, arr) => t !== chiOpt.tile || arr.indexOf(t) !== i);
    for (const r of toRemove) {
      const idx = nextHand.indexOf(r);
      if (idx >= 0) nextHand.splice(idx, 1);
    }
    const nextShanten = calculateShanten(nextHand, {
      rules: state.rules,
      melds: [...player.melds, { type: 'chi', tiles: chiOpt.meldTiles ?? [] }],
      dingque: player.dingque,
    });
    if (nextShanten < curShanten) return chiOpt;
  }

  return passOpt;
}

export function aiShouldSelfGang(
  state: GameState,
  seat: number,
  tile: number,
  gangType: 'an_gang' | 'bu_gang',
  difficulty: AIDifficulty,
): boolean {
  const player = state.players[seat];
  if (state.rules.province === 'sichuan' && player.dingque && getTileSuit(tile) === player.dingque) {
    return false;
  }
  if (gangType === 'an_gang') {
    // Concealed gang is almost always good
    return state.deck.length > 4 && (difficulty === 'easy' ? Math.random() < 0.7 : true);
  }
  // Bu-gang risks qianggang; master checks late game
  if (difficulty === 'master' && state.turnCount > 28) return false;
  return state.deck.length > 4 && Math.random() < 0.8;
}
