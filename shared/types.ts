export type ProvinceId = 'guangdong' | 'guobiao' | 'sichuan' | 'changsha';
export type GuangdongSubMode = 'tuidaohu' | 'jipinghu';
export type AIDifficulty = 'easy' | 'medium' | 'hard' | 'master';
export type SuitName = 'wan' | 'tong' | 'tiao' | 'wind' | 'dragon';
export type CoreSuit = 'wan' | 'tong' | 'tiao';
export type ThemeId = 'emerald' | 'bamboo' | 'rosewood' | 'neon';

export interface TileInfo {
  id: number; // 0..33
  suit: SuitName;
  rank: number; // 1..9 for wan/tong/tiao, 1..4 for wind, 1..3 for dragon
  name: string;
  shortName: string;
  isHonor: boolean;
  isTerminal: boolean;
}

export interface GameRules {
  province: ProvinceId;
  gdSubMode: GuangdongSubMode;
  gdWildcardRedDragon: boolean;
  horseCount: 0 | 2 | 4 | 6;
  aiDifficulty: AIDifficulty;
  baseScore: number;
  maxRounds: number;
  enableStartingHu: boolean; // 长沙起手胡
  enableVoiceHints: boolean;
  soundEnabled: boolean;
}

export interface ProvinceMeta {
  id: ProvinceId;
  name: string;
  shortName: string;
  regionTag: string;
  subtitle: string;
  tileCount: number;
  allowChi: boolean;
  highlights: string[];
  color: string;
}

export type MeldType = 'chi' | 'peng' | 'ming_gang' | 'an_gang' | 'bu_gang';

export interface Meld {
  type: MeldType;
  tiles: number[]; // tile ids (0..33)
  fromSeat?: number;
  calledTile?: number;
}

export interface StartingHuResult {
  seat: number;
  playerName: string;
  patterns: string[];
  bonus: number;
}

export interface FanItem {
  name: string;
  fan: number;
  desc?: string;
}

export interface HorseResult {
  tile: number;
  isHit: boolean;
  seatBonus: boolean;
  label: string;
}

export interface WinEvaluation {
  isWin: boolean;
  patterns: FanItem[];
  totalFan: number;
  multiplier: number;
  basePoints: number;
  isBigHu: boolean;
  winType: 'zimo' | 'dianpao' | 'qianggang' | 'gangshangkaihua' | 'gangshangpao' | 'haidi';
  rootCount?: number; // 四川根数
}

export interface PlayerState {
  seat: number;
  id: string;
  name: string;
  isAI: boolean;
  aiProfileId?: string;
  avatar: string;
  accentColor: string;
  titleTag: string;
  dialect: 'yue' | 'chuan' | 'xiang' | 'mandarin';
  hand: number[];
  drawnTile: number | null;
  melds: Meld[];
  discards: number[];
  score: number;
  dingque: CoreSuit | null;
  hasHu: boolean;
  huInfo?: {
    winTile: number;
    fromSeat: number | null;
    evaluation: WinEvaluation;
  };
  connected: boolean;
  ready: boolean;
  gangCount: { ming: number; an: number; bu: number };
  lastBubble?: ChatBubble;
}

export type ActionType = 'hu' | 'gang' | 'peng' | 'chi' | 'pass';

export interface PendingActionOption {
  type: ActionType;
  tile: number;
  meldTiles?: number[]; // for chi/gang
  gangType?: 'ming_gang' | 'an_gang' | 'bu_gang';
  label: string;
  evaluation?: WinEvaluation;
}

export interface PendingClaim {
  fromSeat: number;
  tile: number;
  kind: 'discard' | 'bu_gang';
  optionsBySeat: Record<number, PendingActionOption[]>;
  respondedSeats: Record<number, PendingActionOption>;
}

export type GamePhase =
  | 'waiting'
  | 'dingque'
  | 'starting_hu'
  | 'draw'
  | 'play'
  | 'claim'
  | 'round_end';

export interface ChatBubble {
  id: string;
  seat: number;
  senderName: string;
  text: string;
  emoji?: string;
  mood: 'neutral' | 'happy' | 'taunt' | 'shock' | 'win' | 'lose' | 'chat';
  createdAt: number;
}

export interface SettlementRecord {
  roundNumber: number;
  isDraw: boolean;
  winners: {
    seat: number;
    name: string;
    hand: number[];
    melds: Meld[];
    winTile: number;
    fromSeat: number | null;
    evaluation: WinEvaluation;
    delta: number;
  }[];
  losers?: number[];
  horses: HorseResult[];
  horseHitCount: number;
  startingHus: StartingHuResult[];
  deltaBySeat: number[];
  extraNotes: string[];
  aiComment?: {
    seat: number;
    name: string;
    avatar: string;
    text: string;
  };
  endedAt: number;
}

export interface GameLogEntry {
  id: string;
  seat?: number;
  text: string;
  kind: 'info' | 'action' | 'win' | 'gang' | 'dingque' | 'horse';
  timestamp: number;
}

export interface GameState {
  roomId: string;
  rules: GameRules;
  phase: GamePhase;
  roundNumber: number;
  dealerSeat: number;
  windRound: number; // 0=东 1=南 2=西 3=北
  currentSeat: number;
  deck: number[];
  deckTotal: number;
  deadWallCount: number;
  players: PlayerState[];
  lastDiscard: { seat: number; tile: number } | null;
  pendingClaim: PendingClaim | null;
  lastDrawWasGang: boolean;
  turnCount: number;
  startingHus: StartingHuResult[];
  settlement: SettlementRecord | null;
  scoreHistory: number[][];
  logs: GameLogEntry[];
  actionEffect: {
    id: string;
    seat: number;
    label: string;
    sublabel?: string;
    kind: 'chi' | 'peng' | 'gang' | 'hu' | 'zimo' | 'starting_hu' | 'rain' | 'wind';
    timestamp: number;
  } | null;
  bubbles: ChatBubble[];
  rngSeed?: number;
}

// Public state hides other seats' hands and exact deck order
export interface PublicPlayerState extends Omit<PlayerState, 'hand' | 'drawnTile'> {
  hand: number[]; // full for self (or at round_end), empty for hidden
  handCount: number;
  drawnTile: number | null; // visible for self only
  hasDrawnTile: boolean;
}

export interface PublicGameState extends Omit<GameState, 'deck' | 'players'> {
  deckRemaining: number;
  viewerSeat: number;
  players: PublicPlayerState[];
}

export interface DiscardOptionAnalysis {
  tile: number;
  shanten: number;
  waits: { tile: number; remaining: number }[];
  waitTotal: number;
  ukeire: { tile: number; remaining: number }[];
  ukeireTotal: number;
  isTing: boolean;
  scoreHint: number;
}

export interface AIProfile {
  id: string;
  name: string;
  avatar: string;
  accentColor: string;
  dialect: 'yue' | 'chuan' | 'xiang' | 'mandarin';
  titleTag: string;
  bio: string;
  styleTag: string;
  tendency: {
    bigHandWeight: number; // 偏好做大牌
    defenseWeight: number; // 避炮防守意识
    aggression: number; // 碰杠积极度
    chiPreference: number; // 吃牌意愿
    flushBias: number; // 混/清一色倾向
    pairBias: number; // 七对/碰碰胡倾向
  };
  lines: {
    start: string[];
    peng: string[];
    gang: string[];
    chi: string[];
    hu: string[];
    zimo: string[];
    dianpao: string[];
    dingque: string[];
    reactToEmoji: string[];
  };
}

export interface PuzzleDef {
  id: string;
  title: string;
  difficulty: 1 | 2 | 3;
  province: ProvinceId;
  gdWildcardRedDragon?: boolean;
  subtitle: string;
  hand: number[]; // 14 tiles (or 13 with drawn)
  melds?: Meld[];
  discardsContext: number[];
  answerTiles: number[]; // acceptable optimal discards
  expectedWaits: number[];
  explanation: string;
  rewardScore: number;
}

// WebSocket protocol messages
export type ClientMessage =
  | { type: 'create_room'; clientId: string; playerName: string; avatar?: string; rules?: Partial<GameRules> }
  | { type: 'join_room'; roomId: string; clientId: string; playerName: string; avatar?: string }
  | { type: 'leave_room' }
  | { type: 'update_rules'; rules: Partial<GameRules> }
  | { type: 'fill_ai' }
  | { type: 'kick_ai'; seat: number }
  | { type: 'toggle_ready' }
  | { type: 'start_game' }
  | { type: 'next_round' }
  | { type: 'action_dingque'; suit: CoreSuit }
  | { type: 'action_discard'; tile: number }
  | { type: 'action_self_gang'; tile: number; gangType: 'an_gang' | 'bu_gang' }
  | { type: 'action_self_hu' }
  | { type: 'action_claim'; option: PendingActionOption }
  | { type: 'send_chat'; text: string; emoji?: string }
  | { type: 'ping' };

export type ServerMessage =
  | { type: 'room_joined'; roomId: string; seat: number; hostSeat: number; state: PublicGameState }
  | { type: 'state_update'; hostSeat: number; state: PublicGameState }
  | { type: 'chat_bubble'; bubble: ChatBubble }
  | { type: 'error'; message: string }
  | { type: 'left_room' }
  | { type: 'pong' };
