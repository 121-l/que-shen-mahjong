import React, { useState } from 'react';
import { Check, Gift, LifeBuoy, Sparkles, X } from 'lucide-react';
import { soundEngine } from '../audio/soundEngine';
import {
  CHECKIN_REWARDS,
  getTodayKey,
  MAX_DAILY_RELIEF,
  RELIEF_AMOUNT,
  type DailyTaskId,
  type PlayerProfile,
} from '../storage/profileStore';

interface DailyRewardModalProps {
  profile: PlayerProfile;
  onCheckIn: () => number;
  onClaimTask: (id: DailyTaskId) => number;
  onClaimRelief: () => number;
  onClose: () => void;
}

export const DailyRewardModal: React.FC<DailyRewardModalProps> = ({
  profile,
  onCheckIn,
  onClaimTask,
  onClaimRelief,
  onClose,
}) => {
  const [toast, setToast] = useState<string | null>(null);
  const today = getTodayKey();
  const checkedToday = profile.lastCheckInDate === today;
  const nextStreakDay = checkedToday
    ? ((Math.max(1, profile.checkInStreak) - 1) % 7) + 1
    : (profile.checkInStreak % 7) + 1;

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 2200);
  };

  const handleCheckIn = () => {
    if (checkedToday) return;
    const gain = onCheckIn();
    if (gain > 0) {
      soundEngine.playCoinGain();
      showToast(`🎉 签到成功！茶币 +${gain.toLocaleString()}`);
    }
  };

  const handleTask = (id: DailyTaskId) => {
    const gain = onClaimTask(id);
    if (gain > 0) {
      soundEngine.playCoinGain();
      showToast(`🪙 任务奖励到账 +${gain.toLocaleString()}`);
    }
  };

  const handleRelief = () => {
    const gain = onClaimRelief();
    if (gain > 0) {
      soundEngine.playCoinGain();
      showToast(`🛟 低保补助已发放 +${gain.toLocaleString()}`);
    }
  };

  const reliefLeft = Math.max(0, MAX_DAILY_RELIEF - (profile.reliefDate === today ? profile.reliefUsed : 0));

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        className="glass-panel animate-fade-up no-scrollbar"
        onClick={(e) => e.stopPropagation()}
        style={{
          width: '100%',
          maxWidth: 520,
          maxHeight: '86dvh',
          overflowY: 'auto',
          borderRadius: 24,
          padding: 20,
          position: 'relative',
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Gift size={22} color="#facc15" />
            <h2 style={{ margin: 0, fontSize: 20, fontWeight: 900 }}>每日茶币福利</h2>
          </div>
          <button type="button" className="btn-ghost" onClick={onClose} style={{ padding: 6 }}>
            <X size={16} />
          </button>
        </div>

        {toast && (
          <div
            className="animate-fade-up"
            style={{
              background: 'rgba(22,163,74,0.28)',
              border: '1px solid #4ade80',
              color: '#dcfce7',
              borderRadius: 12,
              padding: '9px 12px',
              marginBottom: 12,
              fontSize: 13.5,
              fontWeight: 800,
              textAlign: 'center',
            }}
          >
            {toast}
          </div>
        )}

        {/* 7-Day Check-In */}
        <div style={{ background: 'rgba(0,0,0,0.24)', borderRadius: 16, padding: 14, marginBottom: 14 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
            <span style={{ fontSize: 14, fontWeight: 900, color: '#fde047' }}>
              <Sparkles size={14} style={{ verticalAlign: -2, marginRight: 4 }} />
              7 日连签大礼（已连签 {checkedToday ? nextStreakDay : profile.checkInStreak} 天）
            </span>
          </div>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(4, 1fr)',
              gap: 8,
              marginBottom: 12,
            }}
          >
            {CHECKIN_REWARDS.map((amt, i) => {
              const day = i + 1;
              const isClaimed = checkedToday ? day <= nextStreakDay : day < nextStreakDay;
              const isToday = !checkedToday && day === nextStreakDay;
              return (
                <div
                  key={day}
                  style={{
                    gridColumn: day === 7 ? 'span 2' : undefined,
                    padding: '9px 6px',
                    borderRadius: 12,
                    textAlign: 'center',
                    background: isToday
                      ? 'rgba(250,204,21,0.22)'
                      : isClaimed
                        ? 'rgba(34,197,94,0.16)'
                        : 'rgba(255,255,255,0.05)',
                    border: isToday
                      ? '2px solid #facc15'
                      : isClaimed
                        ? '1px solid rgba(74,222,128,0.45)'
                        : '1px solid var(--border-soft)',
                  }}
                >
                  <div style={{ fontSize: 11, color: 'var(--text-muted)', fontWeight: 700 }}>
                    第 {day} 天 {day === 7 ? '👑' : ''}
                  </div>
                  <div style={{ fontSize: 14, fontWeight: 900, color: isClaimed ? '#86efac' : '#fde047', marginTop: 2 }}>
                    {isClaimed ? <Check size={14} style={{ verticalAlign: -2 }} /> : '+'}
                    {amt}
                  </div>
                </div>
              );
            })}
          </div>

          <button
            type="button"
            className={checkedToday ? 'btn-ghost' : 'btn-gold animate-pulse-glow'}
            disabled={checkedToday}
            onClick={handleCheckIn}
            style={{ width: '100%', padding: '11px 16px', fontSize: 15, fontWeight: 900 }}
          >
            {checkedToday ? '今日已签到 · 明天再来领大礼' : `立即签到领取 +${CHECKIN_REWARDS[nextStreakDay - 1]} 茶币`}
          </button>
        </div>

        {/* Daily Tasks */}
        <div style={{ marginBottom: 12 }}>
          <div style={{ fontSize: 14, fontWeight: 900, marginBottom: 8 }}>📋 每日任务（每天 0 点刷新）</div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {profile.dailyTasks.map((t) => {
              const done = t.progress >= t.target;
              return (
                <div
                  key={t.id}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 10,
                    padding: '10px 12px',
                    borderRadius: 14,
                    background: 'rgba(255,255,255,0.06)',
                    border: done && !t.claimed ? '1px solid #facc15' : '1px solid var(--border-soft)',
                  }}
                >
                  <div>
                    <div style={{ fontSize: 13.5, fontWeight: 800 }}>{t.title}</div>
                    <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>
                      进度 {t.progress}/{t.target} · 奖励 <b style={{ color: '#fde047' }}>+{t.reward}</b> 茶币
                    </div>
                  </div>
                  {t.claimed ? (
                    <span style={{ fontSize: 12, color: '#86efac', fontWeight: 800 }}>已领取 ✓</span>
                  ) : done ? (
                    <button
                      type="button"
                      className="btn-gold"
                      onClick={() => handleTask(t.id)}
                      style={{ padding: '7px 14px', fontSize: 12.5 }}
                    >
                      领取
                    </button>
                  ) : (
                    <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>进行中</span>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Bankruptcy Relief */}
        {profile.coins < 200 && (
          <div
            style={{
              background: 'rgba(56,189,248,0.14)',
              border: '1px solid rgba(56,189,248,0.45)',
              borderRadius: 14,
              padding: 12,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 10,
            }}
          >
            <div style={{ fontSize: 12.5 }}>
              <div style={{ fontWeight: 900, color: '#7dd3fc' }}>
                <LifeBuoy size={14} style={{ verticalAlign: -2, marginRight: 4 }} />
                茶馆破产补助（今日剩 {reliefLeft}/{MAX_DAILY_RELIEF} 次）
              </div>
              <div style={{ color: 'var(--text-muted)', marginTop: 2 }}>
                余额不足 200 时免费领 +{RELIEF_AMOUNT} 东山再起！
              </div>
            </div>
            <button
              type="button"
              className="btn-gold"
              disabled={reliefLeft <= 0}
              onClick={handleRelief}
              style={{ padding: '8px 14px', fontSize: 12.5, whiteSpace: 'nowrap' }}
            >
              领 {RELIEF_AMOUNT}
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
