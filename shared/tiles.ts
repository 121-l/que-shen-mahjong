import type { CoreSuit, ProvinceId, ProvinceMeta, SuitName, TileInfo } from './types.ts';

const CN_NUMS = ['一', '二', '三', '四', '五', '六', '七', '八', '九'];
const WIND_NAMES = ['东', '南', '西', '北'];
const DRAGON_NAMES = ['红中', '发财', '白板'];
const DRAGON_SHORT = ['中', '发', '白'];

export const TOTAL_TILE_KINDS = 34;

export const PROVINCE_LIST: ProvinceMeta[] = [
  {
    id: 'guangdong',
    name: '广东麻将',
    shortName: '广东',
    regionTag: '岭南茶楼',
    subtitle: '推倒胡 / 鸡平胡 · 可选红中鬼牌 + 买马开奖',
    tileCount: 136,
    allowChi: false,
    highlights: ['推倒胡/鸡平胡', '红中万能鬼牌', '买马翻倍', '粤语茶楼音效'],
    color: '#0f766e',
  },
  {
    id: 'guobiao',
    name: '大众 / 国标麻将',
    shortName: '国标',
    regionTag: '经典竞技',
    subtitle: '支持吃牌 · 20+经典番型 · 一条龙/十三幺/大三元',
    tileCount: 136,
    allowChi: true,
    highlights: ['支持吃牌', '经典番型齐全', '九莲宝灯', '牌理进张训练'],
    color: '#1d4ed8',
  },
  {
    id: 'sichuan',
    name: '四川麻将 · 血战到底',
    shortName: '四川',
    regionTag: '川渝茶馆',
    subtitle: '108张无字 · 定缺一门 · 刮风下雨 · 一家胡继续打',
    tileCount: 108,
    allowChi: false,
    highlights: ['血战到底', '开局定缺', '刮风下雨即时结', '查花猪查大叫'],
    color: '#b91c1c',
  },
  {
    id: 'changsha',
    name: '长沙麻将 · 扎鸟',
    shortName: '长沙',
    regionTag: '湘江雀社',
    subtitle: '108张无字 · 起手胡四大喜 · 258做将 · 扎鸟翻倍',
    tileCount: 108,
    allowChi: true,
    highlights: ['起手胡暴击', '2/5/8做将', '扎鸟开奖', '节奏刺激'],
    color: '#b45309',
  },
];

export const PROVINCE_MAP: Record<ProvinceId, ProvinceMeta> = Object.fromEntries(
  PROVINCE_LIST.map((p) => [p.id, p]),
) as Record<ProvinceId, ProvinceMeta>;

export function getTileInfo(id: number): TileInfo {
  if (id >= 0 && id <= 8) {
    const rank = id + 1;
    return {
      id,
      suit: 'wan',
      rank,
      name: `${CN_NUMS[id]}万`,
      shortName: `${rank}万`,
      isHonor: false,
      isTerminal: rank === 1 || rank === 9,
    };
  }
  if (id >= 9 && id <= 17) {
    const r = id - 9;
    const rank = r + 1;
    return {
      id,
      suit: 'tong',
      rank,
      name: `${CN_NUMS[r]}筒`,
      shortName: `${rank}筒`,
      isHonor: false,
      isTerminal: rank === 1 || rank === 9,
    };
  }
  if (id >= 18 && id <= 26) {
    const r = id - 18;
    const rank = r + 1;
    return {
      id,
      suit: 'tiao',
      rank,
      name: `${CN_NUMS[r]}条`,
      shortName: `${rank}条`,
      isHonor: false,
      isTerminal: rank === 1 || rank === 9,
    };
  }
  if (id >= 27 && id <= 30) {
    const r = id - 27;
    return {
      id,
      suit: 'wind',
      rank: r + 1,
      name: `${WIND_NAMES[r]}风`,
      shortName: WIND_NAMES[r],
      isHonor: true,
      isTerminal: false,
    };
  }
  const r = Math.max(0, Math.min(2, id - 31));
  return {
    id: 31 + r,
    suit: 'dragon',
    rank: r + 1,
    name: DRAGON_NAMES[r],
    shortName: DRAGON_SHORT[r],
    isHonor: true,
    isTerminal: false,
  };
}

export const ALL_TILE_INFOS: TileInfo[] = Array.from({ length: TOTAL_TILE_KINDS }, (_, i) => getTileInfo(i));

export function getTileSuit(id: number): SuitName {
  if (id < 9) return 'wan';
  if (id < 18) return 'tong';
  if (id < 27) return 'tiao';
  if (id < 31) return 'wind';
  return 'dragon';
}

export function getTileRank(id: number): number {
  if (id < 9) return id + 1;
  if (id < 18) return id - 9 + 1;
  if (id < 27) return id - 18 + 1;
  if (id < 31) return id - 27 + 1;
  return id - 31 + 1;
}

export function getCoreSuitLabel(suit: CoreSuit): string {
  return suit === 'wan' ? '万' : suit === 'tong' ? '筒' : '条';
}

export function isCoreSuit(suit: SuitName): suit is CoreSuit {
  return suit === 'wan' || suit === 'tong' || suit === 'tiao';
}

export function isTerminalOrHonor(id: number): boolean {
  if (id >= 27) return true;
  const r = id % 9;
  return r === 0 || r === 8;
}

export function is258(id: number): boolean {
  if (id >= 27) return false;
  const rank = (id % 9) + 1;
  return rank === 2 || rank === 5 || rank === 8;
}

export function getAllowedTileKinds(province: ProvinceId): number[] {
  const max = province === 'sichuan' || province === 'changsha' ? 27 : 34;
  return Array.from({ length: max }, (_, i) => i);
}

export function buildDeck(province: ProvinceId): number[] {
  const kinds = getAllowedTileKinds(province);
  const deck: number[] = [];
  for (const k of kinds) {
    for (let c = 0; c < 4; c++) {
      deck.push(k);
    }
  }
  return deck;
}

export function shuffleDeck(deck: number[], rand: () => number = Math.random): number[] {
  const arr = deck.slice();
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export function sortHand(
  tiles: number[],
  options?: { wildTileId?: number | null; dingque?: CoreSuit | null },
): number[] {
  const wild = options?.wildTileId ?? null;
  const dq = options?.dingque ?? null;
  return tiles.slice().sort((a, b) => {
    const aWild = wild !== null && a === wild ? -1 : 0;
    const bWild = wild !== null && b === wild ? -1 : 0;
    if (aWild !== bWild) return aWild - bWild;

    const aDq = dq !== null && getTileSuit(a) === dq ? 1 : 0;
    const bDq = dq !== null && getTileSuit(b) === dq ? 1 : 0;
    if (aDq !== bDq) return aDq - bDq;

    return a - b;
  });
}

export function tilesToCounts(tiles: number[]): number[] {
  const counts = new Array(TOTAL_TILE_KINDS).fill(0);
  for (const t of tiles) {
    if (t >= 0 && t < TOTAL_TILE_KINDS) counts[t]++;
  }
  return counts;
}

export function getWildTileId(province: ProvinceId, gdWildcardRedDragon: boolean): number | null {
  return province === 'guangdong' && gdWildcardRedDragon ? 31 : null;
}

export function getTileName(id: number): string {
  return getTileInfo(id).name;
}
