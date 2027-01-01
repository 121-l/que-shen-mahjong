import React, { useRef } from 'react';
import {
  BookOpen,
  Gamepad2,
  Gift,
  Palette,
  Play,
  Smartphone,
  Sparkles,
  Trophy,
  Users,
  Wifi,
} from 'lucide-react';
import { AI_PROFILES } from '@shared/aiProfiles';
import { PROVINCE_LIST } from '@shared/tiles';
import type { AIDifficulty, GameRules, ProvinceId } from '@shared/types';
import { soundEngine } from '../audio/soundEngine';
import { DIFFICULTY_META, getRankTitle, hasPendingDailyReward, type PlayerProfile } from '../storage/profileStore';

interface LobbyViewProps {
  profile: PlayerProfile;
  opponentIds: string[];
  onUpdateRules: (patch: Partial<GameRules>) => void;
  onToggleOpponent: (id: string) => void;
  onStartOffline: () => void;
  onOpenOnline: () => void;
  onOpenPuzzles: () => void;
  onOpenProfile: (tab: 'profile' | 'theme' | 'ios') => void;
  onOpenDaily: () => void;
  onOpenVault: () => void;
}

export const LobbyView: React.FC<LobbyViewProps> = ({
  profile,
  opponentIds,
  onUpdateRules,
  onToggleOpponent,
  onStartOffline,
  onOpenOnline,
  onOpenPuzzles,
  onOpenProfile,
  onOpenDaily,
  onOpenVault,
}) => {
  const rules = profile.savedRules;
  const rank = getRankTitle(profile.xp);
  const puzzleCleared = Object.keys(profile.puzzleStars).length;
  const totalStars = Object.values(profile.puzzleStars).reduce((s, v) => s + v, 0);
  const hasDaily = hasPendingDailyReward(profile);

  // Triple-click coin badge opens the owner's private Vault modal
  const coinTapRef = useRef<{ count: number; ts: number }>({ count: 0, ts: 0 });
  const handleCoinSecretTap = (e: React.MouseEvent) => {
    e.stopPropagation();
    const now = Date.now();
    if (now - coinTapRef.current.ts > 1200) {
      coinTapRef.current = { count: 1, ts: now };
    } else {
      coinTapRef.current.count += 1;
      coinTapRef.current.ts = now;
    }
    if (coinTapRef.current.count >= 3) {
      coinTapRef.current = { count: 0, ts: 0 };
      soundEngine.playCoinGain();
      onOpenVault();
    } else {
      soundEngine.playButtonClick();
    }
  };

  return (
    <div className="app-shell felt-bg safe-area" style={{ padding: '14px 14px 28px' }}>
      <div style={{ width: '100%', maxWidth: 960, margin: '0 auto', position: 'relative', zIndex: 2 }}>
        {/* Header Bar */}
        <header
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: 10,
            marginBottom: 16,
            flexWrap: 'wrap',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <div
              style={{
                width: 48,
                height: 48,
                borderRadius: 14,
                background: 'linear-gradient(135deg,#fffdf5,#ebdcb9)',
                color: '#c82333',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: 30,
                fontWeight: 900,
                fontFamily: "'Kaiti SC', 'STKaiti', serif",
                boxShadow: '0 4px 0 var(--tile-rim), 0 8px 20px rgba(0,0,0,0.35)',
              }}
            >
              中
            </div>
            <div>
              <h1 style={{ margin: 0, fontSize: 23, fontWeight: 900, letterSpacing: 1 }}>
                雀神茶馆
              </h1>
              <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                离线单机 · 多省规则 · 性格AI · 好友联机 · iOS可装
              </div>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <button
              type="button"
              className="btn-ghost"
              onClick={() => {
                soundEngine.playButtonClick();
                onOpenDaily();
              }}
              style={{
                position: 'relative',
                padding: '7px 11px',
                display: 'inline-flex',
                alignItems: 'center',
                gap: 5,
                fontSize: 12.5,
                fontWeight: 800,
                borderColor: hasDaily ? '#facc15' : 'var(--border-soft)',
                color: hasDaily ? '#fde047' : 'var(--text-main)',
              }}
            >
              <Gift size={15} /> 每日领钱
              {hasDaily && (
                <span
                  className="animate-red-dot"
                  style={{
                    position: 'absolute',
                    top: -4,
                    right: -4,
                    width: 10,
                    height: 10,
                    borderRadius: '50%',
                    background: '#ef4444',
                    border: '1.5px solid #fff',
                  }}
                />
              )}
            </button>
            <button
              type="button"
              className="btn-ghost"
              onClick={() => onOpenProfile('profile')}
              style={{ padding: '7px 12px', display: 'inline-flex', alignItems: 'center', gap: 7, fontSize: 13 }}
            >
              <span style={{ fontSize: 18 }}>{profile.avatar}</span>
              <span style={{ fontWeight: 800 }}>{profile.nickname}</span>
              <span
                onClick={handleCoinSecretTap}
                title="连点3次打开老板小金库"
                style={{
                  color: '#fde047',
                  fontWeight: 900,
                  padding: '1px 6px',
                  borderRadius: 6,
                  background: 'rgba(250,204,21,0.14)',
                }}
              >
                🪙 {profile.coins.toLocaleString()}
              </span>
            </button>
            <button
              type="button"
              className="btn-ghost"
              onClick={() => onOpenProfile('theme')}
              style={{ padding: '8px 10px', display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: 12 }}
            >
              <Palette size={15} /> 换肤
            </button>
            <button
              type="button"
              className="btn-ghost"
              onClick={() => onOpenProfile('ios')}
              style={{
                padding: '8px 10px',
                display: 'inline-flex',
                alignItems: 'center',
                gap: 4,
                fontSize: 12,
                borderColor: 'var(--border-gold)',
                color: '#fde68a',
              }}
            >
              <Smartphone size={15} /> 装到iOS
            </button>
          </div>
        </header>

        {/* Quick Mode Banner */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
            gap: 12,
            marginBottom: 16,
          }}
        >
          <div className="glass-panel" style={{ borderRadius: 18, padding: 14, display: 'flex', alignItems: 'center', gap: 12 }}>
            <div style={{ fontSize: 32 }}>{rank.badge}</div>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ fontSize: 14, fontWeight: 900 }}>{rank.title}</div>
              <div style={{ fontSize: 11.5, color: 'var(--text-muted)', marginTop: 2 }}>
                胜场 {profile.wins}/{profile.games} · 最高 {profile.bestFan} 番
              </div>
              <div style={{ marginTop: 6, height: 6, background: 'rgba(255,255,255,0.12)', borderRadius: 99, overflow: 'hidden' }}>
                <div style={{ width: `${rank.progress}%`, height: '100%', background: 'linear-gradient(90deg,#facc15,#f97316)' }} />
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={onOpenOnline}
            className="card-panel"
            style={{
              padding: 14,
              display: 'flex',
              alignItems: 'center',
              gap: 12,
              cursor: 'pointer',
              color: 'var(--text-main)',
              textAlign: 'left',
              borderColor: 'rgba(56,189,248,0.45)',
            }}
          >
            <div
              style={{
                width: 44,
                height: 44,
                borderRadius: 12,
                background: 'rgba(56,189,248,0.18)',
                color: '#7dd3fc',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Wifi size={22} />
            </div>
            <div>
              <div style={{ fontSize: 15, fontWeight: 900 }}>好友联机开房</div>
              <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>6位房号 · 空位补AI · 弹幕互怼</div>
            </div>
          </button>

          <button
            type="button"
            onClick={onOpenPuzzles}
            className="card-panel"
            style={{
              padding: 14,
              display: 'flex',
              alignItems: 'center',
              gap: 12,
              cursor: 'pointer',
              color: 'var(--text-main)',
              textAlign: 'left',
              borderColor: 'rgba(250,204,21,0.4)',
            }}
          >
            <div
              style={{
                width: 44,
                height: 44,
                borderRadius: 12,
                background: 'rgba(250,204,21,0.16)',
                color: '#fde047',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Trophy size={22} />
            </div>
            <div>
              <div style={{ fontSize: 15, fontWeight: 900 }}>残局闯关试炼</div>
              <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                已通关 {puzzleCleared}/8 · ⭐ {totalStars}
              </div>
            </div>
          </button>
        </div>

        {/* Province Selection */}
        <section className="glass-panel" style={{ borderRadius: 22, padding: 18, marginBottom: 14 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 12 }}>
            <Sparkles size={18} color="#facc15" />
            <h2 style={{ margin: 0, fontSize: 17, fontWeight: 900 }}>选择省份玩法（支持完全离线）</h2>
          </div>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
              gap: 10,
            }}
          >
            {PROVINCE_LIST.map((p) => {
              const active = rules.province === p.id;
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => onUpdateRules({ province: p.id as ProvinceId })}
                  style={{
                    textAlign: 'left',
                    padding: 14,
                    borderRadius: 16,
                    cursor: 'pointer',
                    color: 'var(--text-main)',
                    background: active ? 'rgba(250,204,21,0.14)' : 'rgba(255,255,255,0.04)',
                    border: active ? '2px solid #facc15' : '1px solid var(--border-soft)',
                    transition: 'transform 0.12s ease, border-color 0.12s ease',
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span style={{ fontSize: 16, fontWeight: 900 }}>{p.name}</span>
                    <span
                      style={{
                        fontSize: 10,
                        fontWeight: 800,
                        padding: '2px 7px',
                        borderRadius: 999,
                        background: p.color,
                        color: '#fff',
                      }}
                    >
                      {p.tileCount}张
                    </span>
                  </div>
                  <div style={{ fontSize: 11.5, color: 'var(--text-muted)', marginTop: 6, lineHeight: 1.45 }}>
                    {p.subtitle}
                  </div>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4, marginTop: 8 }}>
                    {p.highlights.slice(0, 3).map((tag) => (
                      <span
                        key={tag}
                        style={{
                          fontSize: 10,
                          padding: '2px 6px',
                          borderRadius: 6,
                          background: 'rgba(255,255,255,0.08)',
                          color: active ? '#fde68a' : 'var(--text-muted)',
                        }}
                      >
                        {tag}
                      </span>
                    ))}
                  </div>
                </button>
              );
            })}
          </div>

          {/* Province-Specific Rule Toggles */}
          <div
            style={{
              marginTop: 14,
              paddingTop: 12,
              borderTop: '1px solid var(--border-soft)',
              display: 'flex',
              flexWrap: 'wrap',
              gap: 10,
              alignItems: 'center',
            }}
          >
            {rules.province === 'guangdong' && (
              <>
                <div style={{ display: 'inline-flex', gap: 4, background: 'rgba(0,0,0,0.25)', padding: 4, borderRadius: 10 }}>
                  {(['tuidaohu', 'jipinghu'] as const).map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => onUpdateRules({ gdSubMode: m })}
                      style={{
                        border: 'none',
                        borderRadius: 8,
                        padding: '6px 12px',
                        fontSize: 12.5,
                        fontWeight: 800,
                        cursor: 'pointer',
                        background: rules.gdSubMode === m ? '#facc15' : 'transparent',
                        color: rules.gdSubMode === m ? '#451a03' : 'var(--text-muted)',
                      }}
                    >
                      {m === 'tuidaohu' ? '推倒胡' : '鸡平胡'}
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  className="btn-ghost"
                  onClick={() => onUpdateRules({ gdWildcardRedDragon: !rules.gdWildcardRedDragon })}
                  style={{
                    padding: '7px 12px',
                    fontSize: 12.5,
                    fontWeight: 800,
                    borderColor: rules.gdWildcardRedDragon ? '#facc15' : 'var(--border-soft)',
                    color: rules.gdWildcardRedDragon ? '#fde047' : 'var(--text-muted)',
                  }}
                >
                  {rules.gdWildcardRedDragon ? '✓ 红中当鬼牌' : '无鬼牌'}
                </button>
              </>
            )}

            {(rules.province === 'guangdong' || rules.province === 'changsha') && (
              <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 12.5 }}>
                <span style={{ color: 'var(--text-muted)', fontWeight: 700 }}>
                  {rules.province === 'guangdong' ? '买马：' : '扎鸟：'}
                </span>
                {([0, 2, 4, 6] as const).map((n) => (
                  <button
                    key={n}
                    type="button"
                    onClick={() => onUpdateRules({ horseCount: n })}
                    style={{
                      padding: '5px 10px',
                      borderRadius: 8,
                      border: rules.horseCount === n ? '1px solid #facc15' : '1px solid var(--border-soft)',
                      background: rules.horseCount === n ? 'var(--accent-soft)' : 'rgba(255,255,255,0.05)',
                      color: rules.horseCount === n ? '#fde047' : 'var(--text-muted)',
                      fontWeight: 800,
                      cursor: 'pointer',
                      fontSize: 12,
                    }}
                  >
                    {n === 0 ? '不买' : `${n}${rules.province === 'guangdong' ? '马' : '鸟'}`}
                  </button>
                ))}
              </div>
            )}

            {rules.province === 'changsha' && (
              <button
                type="button"
                className="btn-ghost"
                onClick={() => onUpdateRules({ enableStartingHu: !rules.enableStartingHu })}
                style={{
                  padding: '7px 12px',
                  fontSize: 12.5,
                  fontWeight: 800,
                  borderColor: rules.enableStartingHu ? '#facc15' : 'var(--border-soft)',
                  color: rules.enableStartingHu ? '#fde047' : 'var(--text-muted)',
                }}
              >
                {rules.enableStartingHu ? '✓ 起手胡暴击' : '关闭起手胡'}
              </button>
            )}

            <button
              type="button"
              className="btn-ghost"
              onClick={() => onUpdateRules({ enableVoiceHints: !rules.enableVoiceHints })}
              style={{ padding: '7px 12px', fontSize: 12.5, fontWeight: 700 }}
            >
              {rules.enableVoiceHints ? '🔊 方言播报：开' : '🔇 方言播报：关'}
            </button>
          </div>
        </section>

        {/* AI Difficulty & Companion Picker */}
        <section className="glass-panel" style={{ borderRadius: 22, padding: 18, marginBottom: 16 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 12 }}>
            <Gamepad2 size={18} color="#facc15" />
            <h2 style={{ margin: 0, fontSize: 17, fontWeight: 900 }}>AI 陪玩难度与茶馆牌友</h2>
          </div>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))',
              gap: 8,
              marginBottom: 14,
            }}
          >
            {(['easy', 'medium', 'hard', 'master'] as AIDifficulty[]).map((diff) => {
              const meta = DIFFICULTY_META[diff];
              const active = rules.aiDifficulty === diff;
              return (
                <button
                  key={diff}
                  type="button"
                  onClick={() => onUpdateRules({ aiDifficulty: diff })}
                  style={{
                    padding: '10px 12px',
                    borderRadius: 14,
                    textAlign: 'left',
                    cursor: 'pointer',
                    color: 'var(--text-main)',
                    background: active ? 'rgba(250,204,21,0.16)' : 'rgba(255,255,255,0.04)',
                    border: active ? '2px solid #facc15' : '1px solid var(--border-soft)',
                  }}
                >
                  <div style={{ fontSize: 14, fontWeight: 900 }}>
                    {meta.emoji} {meta.label}
                  </div>
                  <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 3 }}>{meta.desc}</div>
                </button>
              );
            })}
          </div>

          <div style={{ fontSize: 12.5, color: 'var(--text-muted)', marginBottom: 8, display: 'flex', alignItems: 'center', gap: 6 }}>
            <Users size={14} /> 挑选 3 位性格牌友上桌（已选 {opponentIds.length}/3）：
          </div>
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(145px, 1fr))',
              gap: 8,
            }}
          >
            {AI_PROFILES.map((ai) => {
              const picked = opponentIds.includes(ai.id);
              return (
                <button
                  key={ai.id}
                  type="button"
                  onClick={() => onToggleOpponent(ai.id)}
                  style={{
                    padding: '10px',
                    borderRadius: 14,
                    textAlign: 'left',
                    cursor: 'pointer',
                    color: 'var(--text-main)',
                    background: picked ? 'rgba(16,185,129,0.18)' : 'rgba(255,255,255,0.04)',
                    border: picked ? `2px solid ${ai.accentColor}` : '1px solid var(--border-soft)',
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span style={{ fontSize: 13.5, fontWeight: 900 }}>
                      {ai.avatar} {ai.name}
                    </span>
                    {picked && <span style={{ fontSize: 10, color: '#86efac', fontWeight: 900 }}>已入座</span>}
                  </div>
                  <div style={{ fontSize: 10.5, color: '#fde68a', marginTop: 2 }}>{ai.titleTag} · {ai.styleTag}</div>
                </button>
              );
            })}
          </div>
        </section>

        {/* Big Start CTA */}
        <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
          <button
            type="button"
            className="btn-gold"
            onClick={onStartOffline}
            style={{
              flex: 2,
              minWidth: 220,
              padding: '16px 24px',
              fontSize: 19,
              borderRadius: 18,
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 10,
            }}
          >
            <Play size={22} fill="currentColor" />
            立即开台 · 离线单机人机局
          </button>
          <button
            type="button"
            className="btn-ghost"
            onClick={onOpenOnline}
            style={{
              flex: 1,
              minWidth: 160,
              padding: '16px 20px',
              fontSize: 16,
              fontWeight: 800,
              borderRadius: 18,
              borderColor: 'rgba(56,189,248,0.45)',
              color: '#bae6fd',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 8,
            }}
          >
            <Wifi size={18} />
            跟朋友联网玩
          </button>
        </div>

        <footer style={{ textAlign: 'center', marginTop: 18, fontSize: 11.5, color: 'var(--text-muted)', display: 'flex', justifyContent: 'center', gap: 12, flexWrap: 'wrap' }}>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
            <BookOpen size={13} /> 借鉴开源麻将牌理引擎，纯本地离线可玩
          </span>
          <span>• 支持 Safari 添加主屏幕 + Capacitor iOS 原生打包</span>
        </footer>
      </div>
    </div>
  );
};
