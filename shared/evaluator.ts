import {
  getAllowedTileKinds,
  getTileInfo,
  getTileRank,
  getTileSuit,
  getWildTileId,
  is258,
  isTerminalOrHonor,
  TOTAL_TILE_KINDS,
  tilesToCounts,
} from './tiles.ts';
import type {
  CoreSuit,
  DiscardOptionAnalysis,
  FanItem,
  GameRules,
  HorseResult,
  Meld,
  WinEvaluation,
} from './types.ts';

// --- Fast memoized suit wildcard solver (base-5 integer key) ---
const POW5 = [1, 5, 25, 125, 625, 3125, 15625, 78125, 390625];
const suitNoPairCache = new Map<number, number>();
const suitWithPairCache = new Map<number, number>();

function encodeSuit(counts: number[], start: number, len: number): number {
  let key = 0;
  for (let i = 0; i < len; i++) {
    key += counts[start + i] * POW5[i];
  }
  return key;
}

// Minimum wildcards needed to partition a single numbered suit (length 9) into sets (no pair)
function minWildsNoPairNumbered(counts: number[], start: number, len = 9): number {
  const key = encodeSuit(counts, start, len);
  const cached = suitNoPairCache.get(key);
  if (cached !== undefined) return cached;

  let first = -1;
  for (let i = 0; i < len; i++) {
    if (counts[start + i] > 0) {
      first = i;
      break;
    }
  }
  if (first === -1) {
    suitNoPairCache.set(key, 0);
    return 0;
  }

  const idx = start + first;
  const c = counts[idx];
  let best = 10;

  // Triplet with (3 - c) wilds (or if c >= 3, take 3)
  if (c >= 3) {
    counts[idx] -= 3;
    best = Math.min(best, minWildsNoPairNumbered(counts, start, len));
    counts[idx] += 3;
  } else if (c === 2) {
    counts[idx] = 0;
    best = Math.min(best, 1 + minWildsNoPairNumbered(counts, start, len));
    counts[idx] = 2;
  } else {
    counts[idx] = 0;
    best = Math.min(best, 2 + minWildsNoPairNumbered(counts, start, len));
    counts[idx] = 1;
  }

  // Sequence starting at `first`
  if (first <= len - 3 && best > 0) {
    const c1 = counts[idx + 1];
    const c2 = counts[idx + 2];
    const used1 = c1 > 0 ? 1 : 0;
    const used2 = c2 > 0 ? 1 : 0;
    const needWild = (1 - used1) + (1 - used2);
    if (needWild <= 1) {
      counts[idx] -= 1;
      if (used1) counts[idx + 1] -= 1;
      if (used2) counts[idx + 2] -= 1;
      best = Math.min(best, needWild + minWildsNoPairNumbered(counts, start, len));
      counts[idx] += 1;
      if (used1) counts[idx + 1] += 1;
      if (used2) counts[idx + 2] += 1;
    }
  }

  // Sequence starting at `first - 1` (using a wild for first - 1) if first >= 1 and first <= len - 2
  // Wait: because we always eliminate the lowest non-zero index `first`, any sequence covering `first`
  // with a tile below `first` must use a wildcard at `first - 1`, which strictly costs >= 1 wild.
  // Checking it guarantees completeness when wilds bridge gaps like (2,3) -> (1,2,3) or (8,9) -> (7,8,9).
  if (first >= 1 && first <= len - 2 && best > 1) {
    const c2 = counts[idx + 1];
    if (c2 > 0) {
      counts[idx] -= 1;
      counts[idx + 1] -= 1;
      best = Math.min(best, 1 + minWildsNoPairNumbered(counts, start, len));
      counts[idx] += 1;
      counts[idx + 1] += 1;
    }
  }

  suitNoPairCache.set(key, best);
  return best;
}

function minWildsNoPairHonor(counts: number[], start: number, len: number): number {
  let need = 0;
  for (let i = 0; i < len; i++) {
    const r = counts[start + i] % 3;
    if (r === 1) need += 2;
    else if (r === 2) need += 1;
  }
  return need;
}

function minWildsWithPairNumbered(
  counts: number[],
  start: number,
  require258: boolean,
): number {
  const key = encodeSuit(counts, start, 9) * 2 + (require258 ? 1 : 0);
  const cached = suitWithPairCache.get(key);
  if (cached !== undefined) return cached;

  let best = 10;
  // Option A: pair formed inside this suit using 2 tiles or 1 tile + 1 wild
  for (let i = 0; i < 9; i++) {
    if (require258 && !(i === 1 || i === 4 || i === 7)) continue;
    const c = counts[start + i];
    if (c >= 2) {
      counts[start + i] -= 2;
      best = Math.min(best, minWildsNoPairNumbered(counts, start, 9));
      counts[start + i] += 2;
    } else if (c === 1) {
      counts[start + i] -= 1;
      best = Math.min(best, 1 + minWildsNoPairNumbered(counts, start, 9));
      counts[start + i] += 1;
    }
    if (best === 0) break;
  }
  // Option B: pair formed purely by 2 wildcards (if allowed)
  if (!require258 || true) {
    best = Math.min(best, 2 + minWildsNoPairNumbered(counts, start, 9));
  }

  suitWithPairCache.set(key, best);
  return best;
}

function minWildsWithPairHonor(counts: number[], start: number, len: number): number {
  let best = 2 + minWildsNoPairHonor(counts, start, len);
  for (let i = 0; i < len; i++) {
    const c = counts[start + i];
    if (c >= 2) {
      counts[start + i] -= 2;
      best = Math.min(best, minWildsNoPairHonor(counts, start, len));
      counts[start + i] += 2;
    } else if (c === 1) {
      counts[start + i] -= 1;
      best = Math.min(best, 1 + minWildsNoPairHonor(counts, start, len));
      counts[start + i] += 1;
    }
  }
  return best;
}

export function canFormStandardHand(
  counts: number[],
  wildCount: number,
  require258Pair = false,
): boolean {
  const tmp = counts.slice();
  // Quick total check
  let total = wildCount;
  for (let i = 0; i < TOTAL_TILE_KINDS; i++) total += tmp[i];
  if (total % 3 !== 2) return false;

  const noPair = [
    minWildsNoPairNumbered(tmp, 0, 9),
    minWildsNoPairNumbered(tmp, 9, 9),
    minWildsNoPairNumbered(tmp, 18, 9),
    minWildsNoPairHonor(tmp, 27, 4),
    minWildsNoPairHonor(tmp, 31, 3),
  ];

  // If the pair is purely 2 wildcards (valid even for 258 rule because wild can be 2/5/8)
  const sumNoPair = noPair[0] + noPair[1] + noPair[2] + noPair[3] + noPair[4];
  if (sumNoPair + 2 <= wildCount) return true;

  // Otherwise try placing pair in each suit
  for (let g = 0; g < 5; g++) {
    if (require258Pair && g >= 3) continue;
    let withPairCost: number;
    if (g === 0) withPairCost = minWildsWithPairNumbered(tmp, 0, require258Pair);
    else if (g === 1) withPairCost = minWildsWithPairNumbered(tmp, 9, require258Pair);
    else if (g === 2) withPairCost = minWildsWithPairNumbered(tmp, 18, require258Pair);
    else if (g === 3) withPairCost = minWildsWithPairHonor(tmp, 27, 4);
    else withPairCost = minWildsWithPairHonor(tmp, 31, 3);

    const needed = sumNoPair - noPair[g] + withPairCost;
    if (needed <= wildCount) return true;
  }
  return false;
}

export function isSevenPairs(counts: number[], wildCount: number, meldCount: number): boolean {
  if (meldCount !== 0) return false;
  let total = wildCount;
  let singles = 0;
  for (let i = 0; i < TOTAL_TILE_KINDS; i++) {
    total += counts[i];
    if (counts[i] % 2 === 1) singles++;
  }
  if (total !== 14) return false;
  return singles <= wildCount && (wildCount - singles) % 2 === 0;
}

const THIRTEEN_ORPHANS = [0, 8, 9, 17, 18, 26, 27, 28, 29, 30, 31, 32, 33];

export function isThirteenOrphans(counts: number[], wildCount: number, meldCount: number): boolean {
  if (meldCount !== 0) return false;
  let total = wildCount;
  for (let i = 0; i < TOTAL_TILE_KINDS; i++) {
    total += counts[i];
    if (counts[i] > 0 && !THIRTEEN_ORPHANS.includes(i)) return false;
  }
  if (total !== 14) return false;
  let missingKinds = 0;
  let hasPair = false;
  for (const t of THIRTEEN_ORPHANS) {
    if (counts[t] === 0) missingKinds++;
    else if (counts[t] >= 2) hasPair = true;
  }
  const rem = wildCount - missingKinds;
  if (rem < 0) return false;
  return hasPair || rem >= 1;
}

export function countAllSuitsInfo(handTiles: number[], melds: Meld[]) {
  const all = handTiles.slice();
  for (const m of melds) {
    for (const t of m.tiles) all.push(t);
  }
  let hasWan = false;
  let hasTong = false;
  let hasTiao = false;
  let hasHonor = false;
  for (const t of all) {
    const s = getTileSuit(t);
    if (s === 'wan') hasWan = true;
    else if (s === 'tong') hasTong = true;
    else if (s === 'tiao') hasTiao = true;
    else hasHonor = true;
  }
  const numSuitCount = (hasWan ? 1 : 0) + (hasTong ? 1 : 0) + (hasTiao ? 1 : 0);
  return { all, hasWan, hasTong, hasTiao, hasHonor, numSuitCount };
}

export function hasDingqueTile(tiles: number[], dingque: CoreSuit | null): boolean {
  if (!dingque) return false;
  return tiles.some((t) => getTileSuit(t) === dingque);
}

// Check if hand (excluding wildcards inside counts) forms a PengPengHu (all triplets + pair)
function isAllTriplets(counts: number[], wildCount: number, melds: Meld[]): boolean {
  if (melds.some((m) => m.type === 'chi')) return false;
  let need = 0;
  let total = wildCount;
  const mods: number[] = [];
  for (let i = 0; i < TOTAL_TILE_KINDS; i++) {
    total += counts[i];
    const r = counts[i] % 3;
    if (r === 1) mods.push(2);
    else if (r === 2) mods.push(1);
  }
  if (total % 3 !== 2) return false;
  // Choose one kind to be the pair
  // Base cost if all become triplets:
  for (const m of mods) need += m;
  if (need + 2 <= wildCount) return true; // wild pair
  for (let i = 0; i < TOTAL_TILE_KINDS; i++) {
    if (counts[i] >= 2) {
      const r = counts[i] % 3;
      const oldCost = r === 1 ? 2 : r === 2 ? 1 : 0;
      const r2 = (counts[i] - 2) % 3;
      const newCost = r2 === 1 ? 2 : r2 === 2 ? 1 : 0;
      if (need - oldCost + newCost <= wildCount) return true;
    } else if (counts[i] === 1) {
      // 1 tile + 1 wild = pair
      if (need - 2 + 1 <= wildCount) return true;
    }
  }
  return false;
}

// Check exact decomposition of pure (wild-free or after wild check) counts for detailed patterns
interface HandDecomp {
  pair: number;
  sets: { type: 'triplet' | 'seq'; tile: number }[];
}

function findDecompositions(
  counts: number[],
  sets: { type: 'triplet' | 'seq'; tile: number }[],
  results: HandDecomp[],
  pair: number,
) {
  if (results.length >= 6) return;
  let first = -1;
  for (let i = 0; i < TOTAL_TILE_KINDS; i++) {
    if (counts[i] > 0) {
      first = i;
      break;
    }
  }
  if (first === -1) {
    results.push({ pair, sets: sets.slice() });
    return;
  }
  if (counts[first] >= 3) {
    counts[first] -= 3;
    sets.push({ type: 'triplet', tile: first });
    findDecompositions(counts, sets, results, pair);
    sets.pop();
    counts[first] += 3;
  }
  if (first < 27 && first % 9 <= 6 && counts[first + 1] > 0 && counts[first + 2] > 0) {
    counts[first]--;
    counts[first + 1]--;
    counts[first + 2]--;
    sets.push({ type: 'seq', tile: first });
    findDecompositions(counts, sets, results, pair);
    sets.pop();
    counts[first]++;
    counts[first + 1]++;
    counts[first + 2]++;
  }
}

function getAllDecompositions(counts: number[]): HandDecomp[] {
  const results: HandDecomp[] = [];
  const tmp = counts.slice();
  for (let i = 0; i < TOTAL_TILE_KINDS; i++) {
    if (tmp[i] >= 2) {
      tmp[i] -= 2;
      findDecompositions(tmp, [], results, i);
      tmp[i] += 2;
    }
  }
  return results;
}

function isAll258(tiles: number[], melds: Meld[]): boolean {
  const all = [...tiles, ...melds.flatMap((m) => m.tiles)];
  return all.length > 0 && all.every((t) => is258(t));
}

function isFullFlush(nonWildTiles: number[], melds: Meld[]): boolean {
  const suits = countAllSuitsInfo(nonWildTiles, melds);
  return suits.numSuitCount === 1 && !suits.hasHonor;
}

function isHalfFlush(nonWildTiles: number[], melds: Meld[]): boolean {
  const suits = countAllSuitsInfo(nonWildTiles, melds);
  return suits.numSuitCount === 1 && suits.hasHonor;
}

function isAllHonors(nonWildTiles: number[], melds: Meld[]): boolean {
  const all = [...nonWildTiles, ...melds.flatMap((m) => m.tiles)];
  return all.length > 0 && all.every((t) => t >= 27);
}

function isNineGates(counts: number[], wildCount: number, meldCount: number): boolean {
  if (meldCount !== 0 || wildCount > 0) return false;
  for (const offset of [0, 9, 18]) {
    let other = 0;
    for (let i = 0; i < TOTAL_TILE_KINDS; i++) {
      if (i < offset || i >= offset + 9) other += counts[i];
    }
    if (other > 0) continue;
    const req = [3, 1, 1, 1, 1, 1, 1, 1, 3];
    let ok = true;
    let extra = 0;
    for (let r = 0; r < 9; r++) {
      const diff = counts[offset + r] - req[r];
      if (diff < 0) {
        ok = false;
        break;
      }
      extra += diff;
    }
    if (ok && extra === 1) return true;
  }
  return false;
}

export interface HuCheckContext {
  rules: GameRules;
  melds: Meld[];
  dingque?: CoreSuit | null;
}

export function canHu(handTiles: number[], ctx: HuCheckContext): boolean {
  const { rules, melds, dingque } = ctx;
  if (rules.province === 'sichuan' && hasDingqueTile(handTiles, dingque ?? null)) {
    return false;
  }

  const wildId = getWildTileId(rules.province, rules.gdWildcardRedDragon);
  let wildCount = 0;
  const counts = new Array(TOTAL_TILE_KINDS).fill(0);
  const nonWild: number[] = [];

  for (const t of handTiles) {
    if (wildId !== null && t === wildId) {
      wildCount++;
    } else {
      counts[t]++;
      nonWild.push(t);
    }
  }

  // Seven pairs (valid in all 4 provinces when no melds)
  if (isSevenPairs(counts, wildCount, melds.length)) {
    return true;
  }

  // Thirteen orphans (Guangdong & Guobiao)
  if ((rules.province === 'guangdong' || rules.province === 'guobiao') && isThirteenOrphans(counts, wildCount, melds.length)) {
    return true;
  }

  // Changsha 258 pair rule, exempted for big hands (清一色/碰碰胡/将将胡/全求人)
  if (rules.province === 'changsha') {
    if (canFormStandardHand(counts, wildCount, true)) return true;
    const isBigExempt =
      isFullFlush(nonWild, melds) ||
      isAllTriplets(counts, wildCount, melds) ||
      isAll258(nonWild, melds) ||
      handTiles.length === 2;
    if (isBigExempt && canFormStandardHand(counts, wildCount, false)) return true;
    return false;
  }

  return canFormStandardHand(counts, wildCount, false);
}

// --- Full win evaluation with province-specific fan scoring ---
export interface EvalWinInput {
  handTiles: number[]; // includes winTile
  winTile: number;
  melds: Meld[];
  rules: GameRules;
  winType: WinEvaluation['winType'];
  dingque?: CoreSuit | null;
  dealerSeat?: number;
  playerSeat?: number;
  windRound?: number;
}

export function evaluateWinHand(input: EvalWinInput): WinEvaluation {
  const { handTiles, melds, rules, winType, dingque, playerSeat = 0, windRound = 0 } = input;
  const empty: WinEvaluation = {
    isWin: false,
    patterns: [],
    totalFan: 0,
    multiplier: 0,
    basePoints: 0,
    isBigHu: false,
    winType,
  };

  if (!canHu(handTiles, { rules, melds, dingque })) {
    return empty;
  }

  const wildId = getWildTileId(rules.province, rules.gdWildcardRedDragon);
  let wildCount = 0;
  const counts = new Array(TOTAL_TILE_KINDS).fill(0);
  const nonWild: number[] = [];
  for (const t of handTiles) {
    if (wildId !== null && t === wildId) {
      wildCount++;
    } else {
      counts[t]++;
      nonWild.push(t);
    }
  }

  const sevenPairs = isSevenPairs(counts, wildCount, melds.length);
  const thirteenOrphans =
    (rules.province === 'guangdong' || rules.province === 'guobiao') &&
    isThirteenOrphans(counts, wildCount, melds.length);
  const allTriplets = isAllTriplets(counts, wildCount, melds);
  const fullFlush = isFullFlush(nonWild, melds);
  const halfFlush = isHalfFlush(nonWild, melds);
  const allHonors = isAllHonors(nonWild, melds);
  const nineGates = isNineGates(counts, wildCount, melds.length);
  const isConcealed = melds.every((m) => m.type === 'an_gang');
  const decomps = wildCount === 0 && !sevenPairs && !thirteenOrphans ? getAllDecompositions(counts) : [];
  const allCountsWithMelds = tilesToCounts([...nonWild, ...melds.flatMap((m) => m.tiles)]);
  const rootCount = allCountsWithMelds.filter((c) => c === 4).length;

  const patterns: FanItem[] = [];
  const add = (name: string, fan: number, desc?: string) => patterns.push({ name, fan, desc });

  // Helper checks for winds / dragons
  const dragonTriplets = [31, 32, 33].filter(
    (d) =>
      melds.some((m) => m.tiles[0] === d) ||
      (wildCount === 0 ? counts[d] >= 3 : counts[d] >= 3),
  ).length;
  const dragonPair = [31, 32, 33].some((d) => counts[d] === 2);
  const windTriplets = [27, 28, 29, 30].filter(
    (w) => melds.some((m) => m.tiles[0] === w) || counts[w] >= 3,
  ).length;
  const windPair = [27, 28, 29, 30].some((w) => counts[w] === 2);

  if (rules.province === 'guangdong') {
    if (thirteenOrphans) add('十三幺', 13, '国士无双，封顶大牌');
    else if (allHonors) add('字一色', 10);
    else if (dragonTriplets === 3) add('大三元', 8);
    else if (dragonTriplets === 2 && dragonPair) add('小三元', 5);

    if (fullFlush) add('清一色', 4);
    else if (halfFlush) add('混一色', 2);

    if (sevenPairs) {
      if (rootCount >= 1) add('豪华七对', 4);
      else add('七小对', 2);
    } else if (allTriplets && !thirteenOrphans) {
      add('碰碰胡', 2);
    }

    if (winType === 'gangshangkaihua') add('杠上开花', 2);
    if (winType === 'qianggang') add('抢杠胡', 2);
    if (winType === 'haidi') add('海底捞月', 2);
    if (winType === 'zimo') add('自摸', 1);

    if (rules.gdWildcardRedDragon && wildCount === 0) {
      add('无鬼加倍', 1, '不用红中鬼牌更硬气');
    }

    if (patterns.length === 0) {
      add(rules.gdSubMode === 'tuidaohu' ? '推倒胡' : '鸡胡', 1);
    } else if (
      rules.gdSubMode === 'jipinghu' &&
      patterns.every((p) => p.name === '自摸')
    ) {
      add('平胡', 1);
    }

    const totalFan = patterns.reduce((s, p) => s + p.fan, 0);
    const cappedFan = Math.min(totalFan, 13);
    const multiplier = Math.min(64, Math.pow(2, Math.max(0, cappedFan - 1)));
    const isBigHu = cappedFan >= 4 || thirteenOrphans || allHonors || dragonTriplets === 3 || fullFlush;
    return {
      isWin: true,
      patterns,
      totalFan: cappedFan,
      multiplier,
      basePoints: rules.baseScore * multiplier,
      isBigHu,
      winType,
    };
  }

  if (rules.province === 'sichuan') {
    if (fullFlush) add('清一色', 2);
    if (sevenPairs) {
      if (rootCount >= 1) add('龙七对', 3);
      else add('七对', 2);
    } else if (allTriplets) {
      add('对对胡', 1);
    }
    if (handTiles.length === 2) add('金钩钓', 1);
    if (allCountsWithMelds.every((c, id) => c === 0 || isTerminalOrHonor(id) || false)) {
      // ignore
    }
    const allTerminalsCheck = decomps.some(
      (d) =>
        isTerminalOrHonor(d.pair) &&
        d.sets.every((s) =>
          s.type === 'triplet' ? isTerminalOrHonor(s.tile) : s.tile % 9 === 0 || s.tile % 9 === 6,
        ) &&
        melds.every((m) => m.tiles.some((t) => isTerminalOrHonor(t))),
    );
    if (allTerminalsCheck) add('带幺九', 2);

    if (isAll258(nonWild, melds) && allTriplets) add('将对', 3);
    if (winType === 'gangshangkaihua') add('杠上开花', 1);
    if (winType === 'gangshangpao') add('杠上炮', 1);
    if (winType === 'qianggang') add('抢杠胡', 1);
    if (winType === 'haidi') add('海底捞月', 1);
    if (winType === 'zimo') add('自摸', 0, '三家均付');

    const effectiveRoots = sevenPairs ? Math.max(0, rootCount - 1) : rootCount;
    if (effectiveRoots > 0) add(`根 ×${effectiveRoots}`, effectiveRoots);

    if (patterns.length === 0 || patterns.every((p) => p.fan === 0)) {
      add('平胡', 0);
    }
    const totalFan = Math.min(5, patterns.reduce((s, p) => s + p.fan, 0));
    const multiplier = Math.pow(2, totalFan);
    return {
      isWin: true,
      patterns,
      totalFan,
      multiplier,
      basePoints: rules.baseScore * multiplier,
      isBigHu: totalFan >= 2,
      winType,
      rootCount,
    };
  }

  if (rules.province === 'changsha') {
    if (fullFlush) add('清一色', 6);
    if (sevenPairs) {
      if (rootCount >= 1) add('豪华七小对', 12);
      else add('七小对', 6);
    }
    if (allTriplets) add('碰碰胡', 6);
    if (isAll258(nonWild, melds)) add('将将胡', 6);
    if (handTiles.length === 2) add('全求人', 6);
    if (winType === 'gangshangkaihua') add('杠上开花', 6);
    if (winType === 'qianggang') add('抢杠胡', 6);
    if (winType === 'haidi') add('海底捞月', 6);
    if (patterns.length === 0) add('平胡', 1);
    if (winType === 'zimo' && patterns[0].name !== '平胡') add('自摸', 2);

    const isBigHu = patterns.some((p) => p.fan >= 6);
    const totalFan = patterns.reduce((s, p) => s + p.fan, 0);
    const multiplier = Math.min(32, isBigHu ? Math.max(3, Math.round(totalFan / 2)) : 1);
    return {
      isWin: true,
      patterns,
      totalFan,
      multiplier,
      basePoints: rules.baseScore * multiplier,
      isBigHu,
      winType,
    };
  }

  // Default: Guobiao / Dazhong classic rules
  if (thirteenOrphans) add('十三幺', 88);
  else if (nineGates) add('九莲宝灯', 88);
  else if (windTriplets === 4) add('大四喜', 88);
  else if (dragonTriplets === 3) add('大三元', 88);
  else if (allHonors) add('字一色', 64);
  else if (windTriplets === 3 && windPair) add('小四喜', 64);
  else if (dragonTriplets === 2 && dragonPair) add('小三元', 64);

  if (fullFlush && !nineGates) add('清一色', 24);
  if (sevenPairs) add('七对', 24);

  // Pure Straight (一条龙)
  const hasPureStraight = decomps.some((d) => {
    const seqs = [
      ...d.sets.filter((s) => s.type === 'seq').map((s) => s.tile),
      ...melds.filter((m) => m.type === 'chi').map((m) => Math.min(...m.tiles)),
    ];
    return [0, 9, 18].some((o) => seqs.includes(o) && seqs.includes(o + 3) && seqs.includes(o + 6));
  });
  if (hasPureStraight) add('清龙(一条龙)', 16);

  // Mixed Triple Chow (三色三同顺)
  const hasMixedTripleChow = decomps.some((d) => {
    const seqs = [
      ...d.sets.filter((s) => s.type === 'seq').map((s) => s.tile),
      ...melds.filter((m) => m.type === 'chi').map((m) => Math.min(...m.tiles)),
    ];
    for (let r = 0; r <= 6; r++) {
      if (seqs.includes(r) && seqs.includes(9 + r) && seqs.includes(18 + r)) return true;
    }
    return false;
  });
  if (hasMixedTripleChow) add('三色三同顺', 8);

  if (winType === 'haidi') add('妙手回春/海底捞月', 8);
  if (winType === 'gangshangkaihua') add('杠上开花', 8);
  if (winType === 'qianggang') add('抢杠和', 8);
  if (allTriplets && !allHonors && windTriplets < 4) add('碰碰和', 6);
  if (halfFlush) add('混一色', 6);
  if (handTiles.length === 2) add('全求人', 6);
  if (isConcealed && winType !== 'zimo') add('门前清', 2);
  if (isConcealed && winType === 'zimo') add('不求人', 4);
  if (allCountsWithMelds.every((c, id) => c === 0 || !isTerminalOrHonor(id))) add('断幺九', 2);

  // Dragon / Seat Wind / Prevalent Wind Pungs
  if (dragonTriplets > 0 && dragonTriplets < 3 && !(dragonTriplets === 2 && dragonPair)) {
    add(`箭刻 ×${dragonTriplets}`, 2 * dragonTriplets);
  }
  const seatWindTile = 27 + (playerSeat % 4);
  const roundWindTile = 27 + (windRound % 4);
  if (melds.some((m) => m.tiles[0] === seatWindTile) || counts[seatWindTile] >= 3) {
    add('门风刻', 2);
  }
  if (
    roundWindTile !== seatWindTile &&
    (melds.some((m) => m.tiles[0] === roundWindTile) || counts[roundWindTile] >= 3)
  ) {
    add('圈风刻', 2);
  }

  // All Chows (平和)
  const isAllChows =
    !sevenPairs &&
    decomps.some(
      (d) =>
        d.pair < 27 &&
        d.sets.every((s) => s.type === 'seq') &&
        melds.every((m) => m.type === 'chi'),
    );
  if (isAllChows) add('平和', 2);
  if (winType === 'zimo' && !isConcealed) add('自摸', 1);

  if (patterns.length === 0) add('经典平胡', 1);

  const totalFan = patterns.reduce((s, p) => s + p.fan, 0);
  const multiplier = Math.min(64, Math.max(1, Math.round(totalFan / 2)));
  return {
    isWin: true,
    patterns,
    totalFan,
    multiplier,
    basePoints: rules.baseScore * multiplier,
    isBigHu: totalFan >= 8,
    winType,
  };
}

// --- Waiting tiles & Shanten calculation ---
export function getWaitingTiles(hand13: number[], ctx: HuCheckContext): number[] {
  const kinds = getAllowedTileKinds(ctx.rules.province);
  const counts = tilesToCounts(hand13);
  const waits: number[] = [];
  for (const k of kinds) {
    if (counts[k] >= 4) continue;
    hand13.push(k);
    if (canHu(hand13, ctx)) {
      waits.push(k);
    }
    hand13.pop();
  }
  return waits;
}

// Fast heuristic-exact shanten calculator (standard + 7-pairs)
// Returns -1 for winning hand, 0 for tenpai (ting), 1 for 1-shanten, etc.
function shantenSevenPairs(counts: number[], wildCount: number, meldCount: number): number {
  if (meldCount > 0) return 99;
  let pairs = 0;
  let kinds = 0;
  for (let i = 0; i < TOTAL_TILE_KINDS; i++) {
    if (counts[i] >= 2) pairs += Math.min(2, Math.floor(counts[i] / 2));
    if (counts[i] > 0) kinds++;
  }
  // Effective pairs capped at 7; wildcards convert singles into pairs
  const singles = kinds - Math.min(kinds, pairs);
  const boost = Math.min(wildCount, singles);
  const extraWildPairs = Math.floor(Math.max(0, wildCount - boost) / 2);
  const totalPairs = Math.min(7, pairs + boost + extraWildPairs);
  const effectiveKinds = Math.min(7, kinds + extraWildPairs);
  return 6 - totalPairs + Math.max(0, 7 - effectiveKinds);
}

// Fast standard shanten using greedy+branching meld/taatsu extractor
function calcStandardShantenNoWild(counts: number[], needMelds: number): number {
  let best = 8;

  function dfs(idx: number, melds: number, taatsu: number, hasPair: number) {
    // Upper bound pruning
    const maxTaatsu = needMelds - melds;
    const effTaatsu = Math.min(taatsu, maxTaatsu);
    const s = 2 * (needMelds - melds) - effTaatsu - hasPair;
    if (s < best) best = s;

    if (idx >= TOTAL_TILE_KINDS) return;
    if (counts[idx] === 0) {
      dfs(idx + 1, melds, taatsu, hasPair);
      return;
    }

    const c = counts[idx];
    // 1. Triplet
    if (c >= 3 && melds < needMelds) {
      counts[idx] -= 3;
      dfs(idx, melds + 1, taatsu, hasPair);
      counts[idx] += 3;
    }
    // 2. Sequence
    if (idx < 27 && idx % 9 <= 6 && counts[idx + 1] > 0 && counts[idx + 2] > 0 && melds < needMelds) {
      counts[idx]--;
      counts[idx + 1]--;
      counts[idx + 2]--;
      dfs(idx, melds + 1, taatsu, hasPair);
      counts[idx]++;
      counts[idx + 1]++;
      counts[idx + 2]++;
    }
    // 3. Pair as head
    if (c >= 2 && hasPair === 0) {
      counts[idx] -= 2;
      dfs(idx, melds, taatsu, 1);
      counts[idx] += 2;
    }
    // 4. Pair as taatsu
    if (c >= 2 && melds + taatsu < needMelds) {
      counts[idx] -= 2;
      dfs(idx, melds, taatsu + 1, hasPair);
      counts[idx] += 2;
    }
    // 5. Adjacent taatsu (r, r+1)
    if (idx < 27 && idx % 9 <= 7 && counts[idx + 1] > 0 && melds + taatsu < needMelds) {
      counts[idx]--;
      counts[idx + 1]--;
      dfs(idx, melds, taatsu + 1, hasPair);
      counts[idx]++;
      counts[idx + 1]++;
    }
    // 6. Kanchan taatsu (r, r+2)
    if (idx < 27 && idx % 9 <= 6 && counts[idx + 2] > 0 && melds + taatsu < needMelds) {
      counts[idx]--;
      counts[idx + 2]--;
      dfs(idx, melds, taatsu + 1, hasPair);
      counts[idx]++;
      counts[idx + 2]++;
    }
    // 7. Skip one tile
    counts[idx]--;
    dfs(idx, melds, taatsu, hasPair);
    counts[idx]++;
  }

  dfs(0, 0, 0, 0);
  return best;
}

export function calculateShanten(handTiles: number[], ctx: HuCheckContext): number {
  const { rules, melds, dingque } = ctx;
  const dqPenalty =
    rules.province === 'sichuan' && dingque
      ? handTiles.filter((t) => getTileSuit(t) === dingque).length
      : 0;

  if (handTiles.length % 3 === 2 && canHu(handTiles, ctx)) {
    return -1;
  }

  const wildId = getWildTileId(rules.province, rules.gdWildcardRedDragon);
  let wildCount = 0;
  const counts = new Array(TOTAL_TILE_KINDS).fill(0);
  for (const t of handTiles) {
    if (wildId !== null && t === wildId) wildCount++;
    else counts[t]++;
  }

  // Filter out dingque tiles when calculating structural distance, add them back as extra discards
  if (rules.province === 'sichuan' && dingque) {
    for (let i = 0; i < 27; i++) {
      if (getTileSuit(i) === dingque) counts[i] = 0;
    }
  }

  const needMelds = 4 - melds.length;
  // Standard shanten with wildcards subtracted (each wildcard reduces shanten by up to 1)
  const rawStd = calcStandardShantenNoWild(counts.slice(), needMelds);
  const stdShanten = Math.max(0, rawStd - wildCount);
  const spShanten = shantenSevenPairs(counts, wildCount, melds.length);
  const base = Math.min(stdShanten, spShanten);

  // If 13 tiles and waiting, verify exact tenpai
  if (handTiles.length % 3 === 1 && dqPenalty === 0 && getWaitingTiles(handTiles.slice(), ctx).length > 0) {
    return 0;
  }

  return base + dqPenalty;
}

export function analyzeDiscardOptions(
  hand14: number[],
  ctx: HuCheckContext,
  visibleCounts: number[],
): DiscardOptionAnalysis[] {
  const seen = new Set<number>();
  const results: DiscardOptionAnalysis[] = [];
  const allowed = getAllowedTileKinds(ctx.rules.province);

  for (let i = 0; i < hand14.length; i++) {
    const tile = hand14[i];
    if (seen.has(tile)) continue;
    seen.add(tile);

    const rest = hand14.slice(0, i).concat(hand14.slice(i + 1));
    const shanten = calculateShanten(rest, ctx);
    let waits: { tile: number; remaining: number }[] = [];
    let waitTotal = 0;
    let ukeire: { tile: number; remaining: number }[] = [];
    let ukeireTotal = 0;

    if (shanten === 0) {
      const waitIds = getWaitingTiles(rest.slice(), ctx);
      waits = waitIds.map((id) => {
        const rem = Math.max(0, 4 - (visibleCounts[id] ?? 0));
        waitTotal += rem;
        return { tile: id, remaining: rem };
      });
      ukeire = waits;
      ukeireTotal = waitTotal;
    } else if (shanten <= 2) {
      const restCounts = tilesToCounts(rest);
      for (const k of allowed) {
        const rem = Math.max(0, 4 - (visibleCounts[k] ?? 0));
        if (rem <= 0 || restCounts[k] >= 4) continue;
        rest.push(k);
        const s2 = calculateShanten(rest, ctx);
        rest.pop();
        if (s2 < shanten) {
          ukeire.push({ tile: k, remaining: rem });
          ukeireTotal += rem;
        }
      }
    }

    results.push({
      tile,
      shanten,
      waits,
      waitTotal,
      ukeire,
      ukeireTotal,
      isTing: waits.length > 0,
      scoreHint: (10 - shanten) * 100 + ukeireTotal * 4 + waitTotal * 12,
    });
  }

  results.sort((a, b) => {
    if (a.shanten !== b.shanten) return a.shanten - b.shanten;
    if (a.waitTotal !== b.waitTotal) return b.waitTotal - a.waitTotal;
    return b.ukeireTotal - a.ukeireTotal;
  });

  return results;
}

// --- Guangdong 买马 / Changsha 扎鸟 ---
// Standard 1/5/9/Dong/Hongzhong hit rule
export function evaluateHorses(
  horseTiles: number[],
  province: GameRules['province'],
  winnerOffsetFromDealer = 0,
): HorseResult[] {
  return horseTiles.map((tile) => {
    const info = getTileInfo(tile);
    let isHit = false;
    let label = '';
    if (province === 'guangdong') {
      if (tile === 31) {
        isHit = true;
        label = '红中大马！';
      } else if (tile === 27) {
        isHit = true;
        label = '东风中马！';
      } else if (!info.isHonor && [1, 5, 9].includes(info.rank)) {
        isHit = true;
        label = `${info.name}中马！`;
      } else {
        label = `${info.name}（未中）`;
      }
    } else if (province === 'changsha') {
      if (!info.isHonor && [1, 5, 9].includes(info.rank)) {
        isHit = true;
        label = `${info.name}中鸟！`;
      } else if (!info.isHonor && (info.rank - 1) % 4 === winnerOffsetFromDealer % 4) {
        isHit = true;
        label = `${info.name}坐庄鸟！`;
      } else {
        label = `${info.name}（空鸟）`;
      }
    } else {
      label = info.name;
    }
    return {
      tile,
      isHit,
      seatBonus: false,
      label,
    };
  });
}

// --- Changsha 起手胡 detection ---
export function detectChangshaStartingHu(hand: number[]): { patterns: string[]; bonus: number } {
  const counts = tilesToCounts(hand);
  const patterns: string[] = [];
  let bonus = 0;

  // 大四喜 (4 of a kind)
  const quads = counts.filter((c) => c === 4).length;
  if (quads > 0) {
    patterns.push(quads > 1 ? `大四喜×${quads}` : '大四喜');
    bonus += 6 * quads;
  }

  // 板板胡 (no 2, 5, 8)
  if (!hand.some((t) => is258(t))) {
    patterns.push('板板胡');
    bonus += 6;
  }

  // 缺一色 (missing one of wan/tong/tiao)
  const suits = countAllSuitsInfo(hand, []);
  if (suits.numSuitCount <= 2) {
    patterns.push('缺一色');
    bonus += 6;
  }

  // 六六顺 (two triplets)
  const trips = counts.filter((c) => c >= 3).length;
  if (trips >= 2) {
    patterns.push('六六顺');
    bonus += 6;
  }

  return { patterns, bonus };
}

// --- Sichuan smart recommended dingque ---
export function recommendDingqueSuit(hand: number[]): CoreSuit {
  const scores: Record<CoreSuit, number> = { wan: 0, tong: 0, tiao: 0 };
  const counts: Record<CoreSuit, number> = { wan: 0, tong: 0, tiao: 0 };
  for (const t of hand) {
    const s = getTileSuit(t);
    if (s === 'wan' || s === 'tong' || s === 'tiao') {
      counts[s]++;
      scores[s] += 10;
    }
  }
  // Reward connectivity slightly
  const tc = tilesToCounts(hand);
  for (let i = 0; i < 27; i++) {
    if (tc[i] === 0) continue;
    const s = getTileSuit(i) as CoreSuit;
    if (tc[i] >= 2) scores[s] += 6;
    if (i % 9 <= 7 && tc[i + 1] > 0) scores[s] += 3;
    if (i % 9 <= 6 && tc[i + 2] > 0) scores[s] += 1.5;
  }
  const suits: CoreSuit[] = ['wan', 'tong', 'tiao'];
  suits.sort((a, b) => scores[a] - scores[b] || counts[a] - counts[b]);
  return suits[0];
}

// Export helper for tests/UI
export function getAllChiCombos(hand: number[], tile: number): number[][] {
  if (tile >= 27) return [];
  const rank = getTileRank(tile);
  const c = tilesToCounts(hand);
  const combos: number[][] = [];
  if (rank >= 3 && c[tile - 2] > 0 && c[tile - 1] > 0) {
    combos.push([tile - 2, tile - 1, tile]);
  }
  if (rank >= 2 && rank <= 8 && c[tile - 1] > 0 && c[tile + 1] > 0) {
    combos.push([tile - 1, tile, tile + 1]);
  }
  if (rank <= 7 && c[tile + 1] > 0 && c[tile + 2] > 0) {
    combos.push([tile, tile + 1, tile + 2]);
  }
  return combos;
}
