import React, { useState } from 'react';
import { Coins, Palette, Smartphone, User, X } from 'lucide-react';
import { PROVINCE_MAP } from '@shared/tiles';
import type { ThemeId } from '@shared/types';
import { getRankTitle, THEME_META, type PlayerProfile } from '../storage/profileStore';

interface ProfileAndGuideModalProps {
  initialTab: 'profile' | 'theme' | 'ios';
  profile: PlayerProfile;
  onUpdateProfile: (patch: Partial<PlayerProfile>) => void;
  onOpenVault: () => void;
  onClose: () => void;
}

const AVATAR_OPTIONS = ['🀄', '🐉', '🐼', '🦊', '🍵', '👑', '🧧', '🔥'];

export const ProfileAndGuideModal: React.FC<ProfileAndGuideModalProps> = ({
  initialTab,
  profile,
  onUpdateProfile,
  onOpenVault,
  onClose,
}) => {
  const [tab, setTab] = useState<'profile' | 'theme' | 'ios'>(initialTab);
  const rank = getRankTitle(profile.xp);

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        className="glass-panel animate-fade-up no-scrollbar"
        onClick={(e) => e.stopPropagation()}
        style={{
          width: '100%',
          maxWidth: 560,
          maxHeight: '86dvh',
          overflowY: 'auto',
          borderRadius: 24,
          padding: 20,
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
          <div style={{ display: 'flex', gap: 6 }}>
            <button
              type="button"
              className="btn-ghost"
              onClick={() => setTab('profile')}
              style={{
                padding: '7px 12px',
                fontSize: 13,
                display: 'inline-flex',
                alignItems: 'center',
                gap: 5,
                borderColor: tab === 'profile' ? '#facc15' : undefined,
                color: tab === 'profile' ? '#fde047' : undefined,
              }}
            >
              <User size={14} /> 档案
            </button>
            <button
              type="button"
              className="btn-ghost"
              onClick={() => setTab('theme')}
              style={{
                padding: '7px 12px',
                fontSize: 13,
                display: 'inline-flex',
                alignItems: 'center',
                gap: 5,
                borderColor: tab === 'theme' ? '#facc15' : undefined,
                color: tab === 'theme' ? '#fde047' : undefined,
              }}
            >
              <Palette size={14} /> 换肤
            </button>
            <button
              type="button"
              className="btn-ghost"
              onClick={() => setTab('ios')}
              style={{
                padding: '7px 12px',
                fontSize: 13,
                display: 'inline-flex',
                alignItems: 'center',
                gap: 5,
                borderColor: tab === 'ios' ? '#facc15' : undefined,
                color: tab === 'ios' ? '#fde047' : undefined,
              }}
            >
              <Smartphone size={14} /> 安装到iOS
            </button>
          </div>
          <button type="button" className="btn-ghost" onClick={onClose} style={{ padding: 6 }}>
            <X size={16} />
          </button>
        </div>

        {tab === 'profile' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div style={{ background: 'rgba(255,255,255,0.06)', borderRadius: 16, padding: 14 }}>
              <div style={{ fontSize: 12, color: 'var(--text-muted)', marginBottom: 6 }}>昵称与头像</div>
              <input
                type="text"
                maxLength={12}
                value={profile.nickname}
                onChange={(e) => onUpdateProfile({ nickname: e.target.value })}
                style={{
                  width: '100%',
                  background: 'rgba(0,0,0,0.3)',
                  border: '1px solid var(--border-soft)',
                  borderRadius: 10,
                  padding: '9px 12px',
                  color: '#fff',
                  fontSize: 15,
                  fontWeight: 700,
                  marginBottom: 10,
                  outline: 'none',
                }}
              />
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                {AVATAR_OPTIONS.map((av) => (
                  <button
                    key={av}
                    type="button"
                    onClick={() => onUpdateProfile({ avatar: av })}
                    style={{
                      fontSize: 22,
                      width: 40,
                      height: 40,
                      borderRadius: 10,
                      border: profile.avatar === av ? '2px solid #facc15' : '1px solid var(--border-soft)',
                      background: profile.avatar === av ? 'var(--accent-soft)' : 'rgba(255,255,255,0.05)',
                      cursor: 'pointer',
                    }}
                  >
                    {av}
                  </button>
                ))}
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8 }}>
              <div style={{ background: 'rgba(0,0,0,0.22)', borderRadius: 12, padding: 12, textAlign: 'center' }}>
                <div style={{ fontSize: 20, fontWeight: 900, color: '#fde047' }}>{profile.coins}</div>
                <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>茶馆筹码</div>
              </div>
              <div style={{ background: 'rgba(0,0,0,0.22)', borderRadius: 12, padding: 12, textAlign: 'center' }}>
                <div style={{ fontSize: 20, fontWeight: 900, color: '#86efac' }}>
                  {profile.games > 0 ? `${Math.round((profile.wins / profile.games) * 100)}%` : '0%'}
                </div>
                <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>胜率（{profile.wins}/{profile.games}）</div>
              </div>
              <div style={{ background: 'rgba(0,0,0,0.22)', borderRadius: 12, padding: 12, textAlign: 'center' }}>
                <div style={{ fontSize: 20, fontWeight: 900, color: '#7dd3fc' }}>{profile.bestFan}番</div>
                <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>最高番数</div>
              </div>
            </div>

            <div style={{ fontSize: 13, color: 'var(--text-muted)' }}>
              当前段位：<b style={{ color: '#fde047' }}>{rank.badge} {rank.title}</b>（经验 {profile.xp} / 最高牌型：{profile.bestPattern}）
            </div>

            <button
              type="button"
              className="btn-gold"
              onClick={onOpenVault}
              style={{
                width: '100%',
                padding: '10px 14px',
                fontSize: 14,
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 6,
              }}
            >
              <Coins size={16} /> 老板小金库（加钱 / 财神暗号）
            </button>

            {profile.history.length > 0 && (
              <div>
                <div style={{ fontSize: 13, fontWeight: 800, marginBottom: 8 }}>最近战绩</div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                  {profile.history.slice(0, 8).map((h) => (
                    <div
                      key={h.id}
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        padding: '8px 10px',
                        borderRadius: 10,
                        background: 'rgba(255,255,255,0.05)',
                        fontSize: 12,
                      }}
                    >
                      <span>
                        {PROVINCE_MAP[h.province].shortName} · {h.won ? `胡(${h.patterns[0] || '平胡'})` : '未胡'}
                      </span>
                      <span style={{ fontWeight: 900, color: h.delta >= 0 ? '#86efac' : '#fca5a5' }}>
                        {h.delta >= 0 ? `+${h.delta}` : h.delta}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {tab === 'theme' && (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 10 }}>
            {THEME_META.map((t) => {
              const active = profile.theme === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => onUpdateProfile({ theme: t.id as ThemeId })}
                  style={{
                    padding: 14,
                    borderRadius: 16,
                    textAlign: 'left',
                    cursor: 'pointer',
                    color: 'var(--text-main)',
                    background: 'rgba(255,255,255,0.05)',
                    border: active ? '2px solid #facc15' : '1px solid var(--border-soft)',
                  }}
                >
                  <div style={{ height: 48, borderRadius: 10, background: t.swatch, marginBottom: 10, border: '1px solid rgba(255,255,255,0.16)' }} />
                  <div style={{ fontSize: 14.5, fontWeight: 900 }}>
                    {t.name} {active && '✓'}
                  </div>
                  <div style={{ fontSize: 11.5, color: 'var(--text-muted)', marginTop: 2 }}>{t.desc}</div>
                </button>
              );
            })}
          </div>
        )}

        {tab === 'ios' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14, fontSize: 13.5, lineHeight: 1.6 }}>
            <div style={{ background: 'rgba(16,185,129,0.16)', border: '1px solid rgba(52,211,153,0.45)', borderRadius: 14, padding: 14 }}>
              <div style={{ fontWeight: 900, fontSize: 15, color: '#6ee7b7', marginBottom: 6 }}>
                方式一（最推荐 · 30秒搞定 · 免证书）：Safari PWA 离线安装
              </div>
              <ol style={{ margin: 0, paddingLeft: 18 }}>
                <li>在 Windows 运行 <code>.\start-lan.ps1</code>（或把网页部署到 HTTPS 域名）。</li>
                <li>用 iPhone 的 <b>Safari 浏览器</b> 打开页面。</li>
                <li>点击底部 <b>「分享」按钮</b> → 选择 <b>「添加到主屏幕」</b>。</li>
                <li>点击主屏幕上的 <b>「雀神茶馆」</b> 图标启动，全屏无地址栏，<b>断网也能离线打麻将！</b></li>
              </ol>
            </div>

            <div style={{ background: 'rgba(56,189,248,0.14)', border: '1px solid rgba(56,189,248,0.4)', borderRadius: 14, padding: 14 }}>
              <div style={{ fontWeight: 900, fontSize: 15, color: '#7dd3fc', marginBottom: 6 }}>
                方式二（原生 App 打包）：GitHub Actions 云端编译 iOS IPA
              </div>
              <p style={{ margin: '0 0 6px', color: 'var(--text-muted)' }}>
                项目已内置 <code>capacitor.config.ts</code>、原生 <code>ios/</code> 工程与 <code>.github/workflows/ios-build.yml</code>。
              </p>
              <ol style={{ margin: 0, paddingLeft: 18 }}>
                <li>将本工程推送到你的 GitHub 仓库。</li>
                <li>在 GitHub 网页打开 <b>Actions → Build iOS IPA → Run workflow</b>（使用云端 macOS 自动构建）。</li>
                <li>下载生成的 <b>QueShen-Mahjong-Unsigned.ipa</b>，通过 <b>Sideloadly / AltStore</b> 装到 iPhone！</li>
              </ol>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
