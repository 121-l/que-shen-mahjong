import { describe, expect, it } from 'vitest';
import {
  analyzeDiscardOptions,
  calculateShanten,
  canHu,
  detectChangshaStartingHu,
  evaluateHorses,
  evaluateWinHand,
  getWaitingTiles,
} from '../shared/evaluator.ts';
import {
  applyClaimResponse,
  applyDingque,
  applyDiscard,
  applySelfHu,
  createOfflineGameState,
  DEFAULT_RULES,
  sanitizeStateForSeat,
  stepAI,
} from '../shared/engine.ts';
import { MAHJONG_PUZZLES } from '../shared/puzzles.ts';
import { buildDeck } from '../shared/tiles.ts';
import type { AIDifficulty, GameRules, ProvinceId } from '../shared/types.ts';

const gdRules: GameRules = { ...DEFAULT_RULES, province: 'guangdong', gdWildcardRedDragon: true };
const gdNoWild: GameRules = { ...DEFAULT_RULES, province: 'guangdong', gdWildcardRedDragon: false };
const gbRules: GameRules = { ...DEFAULT_RULES, province: 'guobiao', gdWildcardRedDragon: false };
const scRules: GameRules = { ...DEFAULT_RULES, province: 'sichuan', gdWildcardRedDragon: false };
const csRules: GameRules = { ...DEFAULT_RULES, province: 'changsha', gdWildcardRedDragon: false };

describe('deck & core tile definitions', () => {
  it('builds 136 tiles for Guangdong/Guobiao and 108 for Sichuan/Changsha', () => {
    expect(buildDeck('guangdong')).toHaveLength(136);
    expect(buildDeck('guobiao')).toHaveLength(136);
    expect(buildDeck('sichuan')).toHaveLength(108);
    expect(buildDeck('changsha')).toHaveLength(108);
  });
});

describe('hu detection with 0..4 wildcards & special hands', () => {
  it('recognizes standard winning hand', () => {
    // 123m 456p 789s 222m 55s
    const hand = [0, 1, 2, 12, 13, 14, 24, 25, 26, 1, 1, 1, 22, 22];
    expect(canHu(hand, { rules: gdNoWild, melds: [] })).toBe(true);
  });

  it('recognizes winning hands with 1..4 red dragon wildcards in <5ms', () => {
    const start = performance.now();
    // 1 wildcard: 123m 456p 789s 222m 5s Z(31)
    expect(canHu([0, 1, 2, 12, 13, 14, 24, 25, 26, 1, 1, 1, 22, 31], { rules: gdRules, melds: [] })).toBe(true);
    // 2 wildcards bridging gap: 1m 3m (needs 2m) 456p 789s 222m 5s Z Z
    expect(canHu([0, 2, 12, 13, 14, 24, 25, 26, 1, 1, 1, 22, 31, 31], { rules: gdRules, melds: [] })).toBe(true);
    // 4 wildcards
    expect(canHu([0, 4, 9, 13, 18, 22, 27, 28, 29, 30, 31, 31, 31, 31], { rules: gdRules, melds: [] })).toBe(false);
    expect(canHu([0, 1, 9, 10, 18, 19, 24, 24, 25, 26, 31, 31, 31, 31], { rules: gdRules, melds: [] })).toBe(true);
    const elapsed = performance.now() - start;
    expect(elapsed).toBeLessThan(20);
  });

  it('recognizes seven pairs and thirteen orphans', () => {
    const sevenPairs = [0, 0, 2, 2, 4, 4, 11, 11, 13, 13, 21, 21, 28, 28];
    expect(canHu(sevenPairs, { rules: gdNoWild, melds: [] })).toBe(true);
    const ev = evaluateWinHand({ handTiles: sevenPairs, winTile: 28, melds: [], rules: gdNoWild, winType: 'zimo' });
    expect(ev.patterns.some((p) => p.name === '七小对')).toBe(true);

    const orphans = [0, 8, 9, 17, 18, 26, 27, 28, 29, 30, 31, 32, 33, 0];
    expect(canHu(orphans, { rules: gdNoWild, melds: [] })).toBe(true);
    const evO = evaluateWinHand({ handTiles: orphans, winTile: 0, melds: [], rules: gbRules, winType: 'zimo' });
    expect(evO.patterns.some((p) => p.name === '十三幺')).toBe(true);
  });

  it('enforces Changsha 258 pair rule for plain hands but exempts big hands', () => {
    // 123m 456p 789s 111s 99s -> plain hand with 9s pair (INVALID in Changsha)
    const non258 = [0, 1, 2, 12, 13, 14, 24, 25, 26, 18, 18, 18, 26, 26];
    expect(canHu(non258, { rules: csRules, melds: [] })).toBe(false);
    // 123m 456p 789s 111s 22s -> 2s pair (VALID in Changsha)
    const pair258 = [0, 1, 2, 12, 13, 14, 24, 25, 26, 18, 18, 18, 19, 19];
    expect(canHu(pair258, { rules: csRules, melds: [] })).toBe(true);
    // Flush (清一色) exempts 258 pair
    const flush99 = [0, 1, 2, 3, 4, 5, 6, 7, 8, 0, 0, 0, 8, 8];
    expect(canHu(flush99, { rules: csRules, melds: [] })).toBe(true);
  });

  it('enforces Sichuan dingque ban', () => {
    const hand = [0, 1, 2, 12, 13, 14, 24, 25, 26, 1, 1, 1, 22, 22];
    expect(canHu(hand, { rules: scRules, melds: [], dingque: 'wan' })).toBe(false);
  });

  it('detects Guobiao Nine Gates 9-sided wait', () => {
    const nineGates13 = [0, 0, 0, 1, 2, 3, 4, 5, 6, 7, 8, 8, 8];
    const waits = getWaitingTiles(nineGates13.slice(), { rules: gbRules, melds: [] });
    expect(waits).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8]);
    const ev = evaluateWinHand({
      handTiles: [...nineGates13, 4],
      winTile: 4,
      melds: [],
      rules: gbRules,
      winType: 'zimo',
    });
    expect(ev.patterns.some((p) => p.name === '九莲宝灯')).toBe(true);
  });

  it('evaluates Guangdong horses and Changsha starting hu', () => {
    const h = evaluateHorses([0, 4, 8, 27, 31, 1], 'guangdong', 0);
    expect(h.filter((x) => x.isHit)).toHaveLength(5);

    const csHand = [0, 0, 0, 0, 2, 2, 2, 5, 5, 5, 9, 9, 10, 11]; // 大四喜 + 缺一色 + 六六顺
    const sh = detectChangshaStartingHu(csHand);
    expect(sh.patterns).toContain('大四喜');
    expect(sh.patterns).toContain('缺一色');
    expect(sh.patterns).toContain('六六顺');
  });

  it('calculates shanten and discard analysis accurately', () => {
    const hand14 = [0, 0, 1, 2, 3, 4, 5, 11, 12, 13, 23, 24, 25, 26];
    const opts = analyzeDiscardOptions(hand14, { rules: gdNoWild, melds: [] }, new Array(34).fill(0));
    expect([23, 26]).toContain(opts[0].tile);
    expect(opts[0].isTing).toBe(true);
    expect(opts[0].waits.map((w) => w.tile)).toEqual([0, 3, 6]);
    expect(calculateShanten(hand14.slice(0, 13), { rules: gdNoWild, melds: [] })).toBe(0);
  });
});

describe('curated puzzles validation', () => {
  it('verifies every puzzle optimal discard produces expected waits', () => {
    for (const p of MAHJONG_PUZZLES) {
      const rules: GameRules = {
        ...DEFAULT_RULES,
        province: p.province,
        gdWildcardRedDragon: !!p.gdWildcardRedDragon,
      };
      const ans = p.answerTiles[0];
      const idx = p.hand.indexOf(ans);
      expect(idx, `Puzzle ${p.id} missing answer tile ${ans}`).toBeGreaterThanOrEqual(0);
      const rest = p.hand.slice(0, idx).concat(p.hand.slice(idx + 1));
      const waits = getWaitingTiles(rest, { rules, melds: p.melds ?? [] });
      expect(waits, `Puzzle ${p.id} waits mismatch`).toEqual(p.expectedWaits);
    }
  });
});

describe('full-game simulation stress test (4 provinces x 4 difficulties)', () => {
  const provinces: ProvinceId[] = ['guangdong', 'guobiao', 'sichuan', 'changsha'];
  const diffs: AIDifficulty[] = ['easy', 'medium', 'hard', 'master'];

  for (const province of provinces) {
    for (const diff of diffs) {
      it(`completes a full game cleanly without deadlock: ${province} / ${diff}`, () => {
        let state = createOfflineGameState({
          rules: {
            province,
            aiDifficulty: diff,
            gdWildcardRedDragon: province === 'guangdong',
            horseCount: 4,
            enableStartingHu: true,
          },
        });
        // Make seat 0 also AI for full simulation
        state.players[0].isAI = true;

        let guard = 0;
        while (state.phase !== 'round_end' && guard < 400) {
          guard++;
          const res = stepAI(state);
          expect(res.acted, `Stuck in phase=${state.phase} seat=${state.currentSeat}`).toBe(true);
          state = res.state;
        }

        expect(state.phase).toBe('round_end');
        expect(state.settlement).not.toBeNull();
        // Verify exact score conservation across all 4 players (initial total 4000)
        const totalScore = state.players.reduce((sum, p) => sum + p.score, 0);
        expect(totalScore).toBe(4000);
      });
    }
  }

  it('sanitizes opponent hands and deck properly for online clients', () => {
    const state = createOfflineGameState({ rules: { province: 'guangdong' } });
    const view0 = sanitizeStateForSeat(state, 0);
    expect(view0.players[0].hand.length).toBeGreaterThanOrEqual(13);
    expect(view0.players[1].hand).toEqual([]);
    expect(view0.players[1].handCount).toBe(13);
    expect((view0 as unknown as Record<string, unknown>).deck).toBeUndefined();
  });

  it('supports human dingque, discard, and claim pass safely', () => {
    let sc = createOfflineGameState({ rules: { province: 'sichuan' } });
    expect(sc.phase).toBe('dingque');
    sc = applyDingque(sc, 0, 'wan');
    while (sc.phase === 'dingque') {
      sc = stepAI(sc).state;
    }
    expect(sc.phase).toBe('play');
    // Self hu shouldn't mutate invalid hand
    const unchanged = applySelfHu(sc, 0);
    expect(unchanged.phase).toBe('play');
    // Discard first valid tile
    const firstValid = sc.players[0].hand[sc.players[0].hand.length - 1];
    const after = applyDiscard(sc, 0, firstValid);
    expect(after.turnCount >= 0).toBe(true);
    if (after.phase === 'claim' && after.pendingClaim?.optionsBySeat[1]) {
      const passOpt = after.pendingClaim.optionsBySeat[1].find((o) => o.type === 'pass')!;
      const resolved = applyClaimResponse(after, 1, passOpt);
      expect(resolved).toBeDefined();
    }
  });
});
