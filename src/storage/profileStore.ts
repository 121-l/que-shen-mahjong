import type { AIDifficulty, GameRules, ProvinceId, ThemeId } from '@shared/types';
import { DEFAULT_RULES } from '@shared/engine';

export type DailyTaskId = 'play_1' | 'win_1' | 'zimo_or_gang_1' | 'puzzle_1';

export interface DailyTaskState {
  id: DailyTaskId;
  title: string;
  target: number;
  progress: number;
  reward: number;
  claimed: boolean;
}

export interface PlayerProfile {
  clientId: string;
  nickname: string;
  avatar: string;
  theme: ThemeId;
  coins: number;
  xp: number;
  wins: number;
  games: number;
  zimoCount: number;
  bestFan: number;
  bestPattern: string;
  streak: number;
  puzzleStars: Record<string, number>;
  savedRules: GameRules;
  showRadar: boolean;
  handLayout: 'auto' | 'single' | 'double';
  serverUrl: string;
  // Daily rewards & tasks
  lastCheckInDate: string; // YYYY-MM-DD
  checkInStreak: number; // 1..7 cycle
  dailyTasksDate: string; // YYYY-MM-DD
  dailyTasks: DailyTaskState[];
  reliefDate: string;
  reliefUsed: number; // max 3 per day
  vaultTotalAdded: number;
  history: {
    id: string;
    date: string;
    province: ProvinceId;
    delta: number;
    won: boolean;
    patterns: string[];
  }[];
}

export const CHECKIN_REWARDS = [500, 800, 1200, 1600, 2200, 3000, 5888];
export const MAX_DAILY_RELIEF = 3;
export const RELIEF_AMOUNT = 1000;

export function getTodayKey(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function createDefaultDailyTasks(): DailyTaskState[] {
  return [
    { id: 'play_1', title: '完成 1 局麻将', target: 1, progress: 0, reward: 300, claimed: false },
    { id: 'win_1', title: '赢得 1 局胡牌', target: 1, progress: 0, reward: 600, claimed: false },
    { id: 'zimo_or_gang_1', title: '自摸或开杠 1 次', target: 1, progress: 0, reward: 800, claimed: false },
    { id: 'puzzle_1', title: '通关 1 关残局', target: 1, progress: 0, reward: 500, claimed: false },
  ];
}

const STORAGE_KEY = 'queshen_mahjong_profile_v1';

function createClientId(): string {
  return `qs_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 9)}`;
}

export function getDefaultProfile(): PlayerProfile {
  return {
    clientId: createClientId(),
    nickname: '茶馆雀友',
    avatar: '🀄',
    theme: 'emerald',
    coins: 2000,
    xp: 0,
    wins: 0,
    games: 0,
    zimoCount: 0,
    bestFan: 0,
    bestPattern: '暂未胡牌',
    streak: 0,
    puzzleStars: {},
    savedRules: { ...DEFAULT_RULES },
    showRadar: true,
    handLayout: 'auto',
    serverUrl: '',
    lastCheckInDate: '',
    checkInStreak: 0,
    dailyTasksDate: getTodayKey(),
    dailyTasks: createDefaultDailyTasks(),
    reliefDate: getTodayKey(),
    reliefUsed: 0,
    vaultTotalAdded: 0,
    history: [],
  };
}

export function ensureDailyFresh(profile: PlayerProfile): PlayerProfile {
  const today = getTodayKey();
  const next = { ...profile };
  if (next.dailyTasksDate !== today || !Array.isArray(next.dailyTasks) || next.dailyTasks.length === 0) {
    next.dailyTasksDate = today;
    next.dailyTasks = createDefaultDailyTasks();
  }
  if (next.reliefDate !== today) {
    next.reliefDate = today;
    next.reliefUsed = 0;
  }
  return next;
}

export function hasPendingDailyReward(profile: PlayerProfile): boolean {
  const today = getTodayKey();
  if (profile.lastCheckInDate !== today) return true;
  if (profile.dailyTasks.some((t) => t.progress >= t.target && !t.claimed)) return true;
  if (profile.coins < 200 && (profile.reliefDate !== today || profile.reliefUsed < MAX_DAILY_RELIEF)) {
    return true;
  }
  return false;
}

export function loadProfile(): PlayerProfile {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return getDefaultProfile();
    const parsed = JSON.parse(raw) as Partial<PlayerProfile>;
    const merged: PlayerProfile = {
      ...getDefaultProfile(),
      ...parsed,
      savedRules: { ...DEFAULT_RULES, ...(parsed.savedRules ?? {}) },
      puzzleStars: parsed.puzzleStars ?? {},
      history: Array.isArray(parsed.history) ? parsed.history.slice(0, 30) : [],
      dailyTasks: Array.isArray(parsed.dailyTasks) && parsed.dailyTasks.length > 0
        ? parsed.dailyTasks
        : createDefaultDailyTasks(),
    };
    return ensureDailyFresh(merged);
  } catch {
    return getDefaultProfile();
  }
}

export function saveProfile(profile: PlayerProfile) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(profile));
  } catch {
    // ignore storage quota errors
  }
}

export function incrementDailyTask(
  tasks: DailyTaskState[],
  id: DailyTaskId,
  amount = 1,
): DailyTaskState[] {
  return tasks.map((t) =>
    t.id === id ? { ...t, progress: Math.min(t.target, t.progress + amount) } : t,
  );
}

export function getRankTitle(xp: number): { title: string; badge: string; nextXp: number; progress: number } {
  const ranks = [
    { min: 0, title: '茶客新手', badge: '🍵' },
    { min: 150, title: '街坊雀手', badge: '🀄' },
    { min: 400, title: '茶楼高手', badge: '🔥' },
    { min: 800, title: '一方雀豪', badge: '💎' },
    { min: 1400, title: '省际雀王', badge: '👑' },
    { min: 2200, title: '绝代雀神', badge: '🐉' },
  ];
  let idx = 0;
  for (let i = 0; i < ranks.length; i++) {
    if (xp >= ranks[i].min) idx = i;
  }
  const cur = ranks[idx];
  const next = ranks[idx + 1]?.min ?? cur.min + 1000;
  const progress = idx === ranks.length - 1 ? 100 : Math.min(100, Math.round(((xp - cur.min) / (next - cur.min)) * 100));
  return { title: cur.title, badge: cur.badge, nextXp: next, progress };
}

export const DIFFICULTY_META: Record<AIDifficulty, { label: string; emoji: string; desc: string }> = {
  easy: { label: '新手茶客', emoji: '🐣', desc: '轻松娱乐，偶有失误，最适合练手' },
  medium: { label: '街头雀友', emoji: '😎', desc: '懂牌理会进张，有来有往刚刚好' },
  hard: { label: '雀馆老炮', emoji: '🦊', desc: '会做大牌也懂看牌河避炮' },
  master: { label: '牌桌宗师', emoji: '🐉', desc: '精算期望值与危险度，极具挑战' },
};

export const THEME_META: { id: ThemeId; name: string; desc: string; swatch: string }[] = [
  { id: 'emerald', name: '翡翠玉桌', desc: '经典岭南茶楼质感', swatch: 'linear-gradient(135deg,#146850,#07221b)' },
  { id: 'bamboo', name: '川味竹韵', desc: '竹青木框，清爽护眼', swatch: 'linear-gradient(135deg,#3b7a3c,#142214)' },
  { id: 'rosewood', name: '紫檀雅阁', desc: '国风红木，富贵大气', swatch: 'linear-gradient(135deg,#7d2738,#1f1014)' },
  { id: 'neon', name: '霓虹夜雀', desc: '赛博蓝紫，深夜潮局', swatch: 'linear-gradient(135deg,#312e81,#0b0e1e)' },
];
