import React, { useState } from 'react';
import { ArrowLeft, Bot, Copy, Play, RefreshCw, Share2, Wifi } from 'lucide-react';
import { PROVINCE_LIST } from '@shared/tiles';
import type { GameRules, PublicGameState } from '@shared/types';
import { DIFFICULTY_META } from '../storage/profileStore';

interface OnlineRoomViewProps {
  status: 'connecting' | 'open' | 'closed' | 'error';
  serverUrl: string;
  onServerUrlChange: (url: string) => void;
  roomState: PublicGameState | null;
  roomId: string | null;
  mySeat: number;
  hostSeat: number;
  errorMsg: string | null;
  initialJoinCode?: string;
  onCreateRoom: () => void;
  onJoinRoom: (code: string) => void;
  onLeaveRoom: () => void;
  onFillAI: () => void;
  onKickAI: (seat: number) => void;
  onUpdateRules: (rules: Partial<GameRules>) => void;
  onStartGame: () => void;
  onBack: () => void;
}

export const OnlineRoomView: React.FC<OnlineRoomViewProps> = ({
  status,
  serverUrl,
  onServerUrlChange,
  roomState,
  roomId,
  mySeat,
  hostSeat,
  errorMsg,
  initialJoinCode = '',
  onCreateRoom,
  onJoinRoom,
  onLeaveRoom,
  onFillAI,
  onKickAI,
  onUpdateRules,
  onStartGame,
  onBack,
}) => {
  const [joinCode, setJoinCode] = useState(initialJoinCode);
  const [copied, setCopied] = useState(false);

  const isHost = mySeat === hostSeat;

  const copyInvite = async () => {
    if (!roomId) return;
    const url = `${window.location.origin}${window.location.pathname}?room=${roomId}`;
    const text = `来雀神茶馆一起打麻将！房号：${roomId}\n直达链接：${url}`;
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      window.prompt('复制下面的邀请信息发给朋友：', text);
    }
  };

  return (
    <div className="app-shell felt-bg safe-area" style={{ padding: 16 }}>
      <div style={{ width: '100%', maxWidth: 680, margin: '0 auto', position: 'relative', zIndex: 2 }}>
        <header style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
          <button
            type="button"
            className="btn-ghost"
            onClick={roomId ? onLeaveRoom : onBack}
            style={{ padding: '8px 12px', display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 13 }}
          >
            <ArrowLeft size={16} />
            {roomId ? '退出房间' : '返回大厅'}
          </button>
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 12.5, color: status === 'open' ? '#86efac' : '#fde68a' }}>
            <Wifi size={14} />
            {status === 'open' ? '已连接' : status === 'connecting' ? '连接中…' : '待连接'}
          </div>
        </header>

        {errorMsg && (
          <div
            style={{
              background: 'rgba(185,28,28,0.28)',
              border: '1px solid rgba(248,113,113,0.6)',
              color: '#fecaca',
              borderRadius: 12,
              padding: '10px 14px',
              marginBottom: 14,
              fontSize: 13,
              fontWeight: 700,
            }}
          >
            ⚠️ {errorMsg}
          </div>
        )}

        {/* Lobby before entering a room */}
        {!roomId || !roomState ? (
          <div className="glass-panel animate-fade-up" style={{ borderRadius: 22, padding: 22 }}>
            <h2 style={{ margin: '0 0 6px', fontSize: 22, fontWeight: 900 }}>🌐 好友联机茶馆</h2>
            <p style={{ margin: '0 0 18px', fontSize: 13, color: 'var(--text-muted)' }}>
              建房后把 6 位房号或链接发给朋友（同一 Wi-Fi 下直接输局域网地址即可连，也支持部署到云端公网开黑！）。
            </p>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 12, marginBottom: 18 }}>
              <button
                type="button"
                className="btn-gold"
                onClick={onCreateRoom}
                style={{ padding: '18px 16px', fontSize: 17, borderRadius: 16 }}
              >
                ➕ 创建新房间
              </button>

              <div
                style={{
                  background: 'rgba(255,255,255,0.06)',
                  border: '1px solid var(--border-soft)',
                  borderRadius: 16,
                  padding: 10,
                  display: 'flex',
                  gap: 8,
                  alignItems: 'center',
                }}
              >
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  placeholder="输入6位房号"
                  value={joinCode}
                  onChange={(e) => setJoinCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  style={{
                    flex: 1,
                    background: 'rgba(0,0,0,0.28)',
                    border: '1px solid var(--border-soft)',
                    borderRadius: 10,
                    padding: '10px 12px',
                    color: '#fff',
                    fontSize: 16,
                    fontWeight: 800,
                    letterSpacing: 2,
                    textAlign: 'center',
                    outline: 'none',
                  }}
                />
                <button
                  type="button"
                  className="btn-gold"
                  disabled={joinCode.length !== 6}
                  onClick={() => onJoinRoom(joinCode)}
                  style={{ padding: '11px 16px', fontSize: 14 }}
                >
                  加入
                </button>
              </div>
            </div>

            <div style={{ background: 'rgba(0,0,0,0.22)', borderRadius: 14, padding: 12 }}>
              <div style={{ fontSize: 12, color: 'var(--text-muted)', marginBottom: 6 }}>
                联机服务器地址（留空默认自动连接当前站点 / 本机 3001 端口）：
              </div>
              <input
                type="text"
                placeholder="例如：wss://your-app.onrender.com/ws 或 ws://192.168.1.8:3001/ws"
                value={serverUrl}
                onChange={(e) => onServerUrlChange(e.target.value)}
                style={{
                  width: '100%',
                  background: 'rgba(0,0,0,0.32)',
                  border: '1px solid var(--border-soft)',
                  borderRadius: 10,
                  padding: '9px 12px',
                  color: '#fff',
                  fontSize: 12.5,
                  outline: 'none',
                }}
              />
              <div style={{ fontSize: 11.5, color: 'var(--text-muted)', marginTop: 8, lineHeight: 1.5 }}>
                💡 Windows 本地快速开黑：在项目目录运行 <code>.\start-lan.ps1</code>，iPhone 连同一个 Wi-Fi 打开脚本打印的链接即可进房。
              </div>
            </div>
          </div>
        ) : (
          /* Waiting Room */
          <div className="glass-panel animate-fade-up" style={{ borderRadius: 22, padding: 20 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10, marginBottom: 16 }}>
              <div>
                <div style={{ fontSize: 12, color: 'var(--accent)', fontWeight: 700 }}>房间已就绪</div>
                <div style={{ fontSize: 30, fontWeight: 900, letterSpacing: 4, color: '#fde047' }}>
                  {roomId}
                </div>
              </div>
              <button
                type="button"
                className="btn-ghost"
                onClick={copyInvite}
                style={{
                  padding: '9px 14px',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 6,
                  fontSize: 13,
                  borderColor: 'var(--border-gold)',
                }}
              >
                {copied ? <RefreshCw size={14} /> : <Share2 size={14} />}
                {copied ? '已复制邀请！' : '复制邀请链接'}
                <Copy size={13} />
              </button>
            </div>

            {/* 4 Seats */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 10, marginBottom: 16 }}>
              {[0, 1, 2, 3].map((seat) => {
                const p = roomState.players.find((pl) => pl.seat === seat);
                return (
                  <div
                    key={seat}
                    style={{
                      padding: 14,
                      borderRadius: 14,
                      background: p ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.22)',
                      border: p
                        ? seat === mySeat
                          ? '1.5px solid #facc15'
                          : '1px solid var(--border-soft)'
                        : '1px dashed rgba(255,255,255,0.2)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      minHeight: 68,
                    }}
                  >
                    {p ? (
                      <>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                          <span style={{ fontSize: 26 }}>{p.avatar}</span>
                          <div>
                            <div style={{ fontSize: 14, fontWeight: 900 }}>
                              {p.name}
                              {seat === hostSeat && (
                                <span style={{ marginLeft: 6, fontSize: 10, background: '#f59e0b', color: '#451a03', padding: '1px 5px', borderRadius: 4 }}>
                                  房主
                                </span>
                              )}
                            </div>
                            <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                              {p.isAI ? `AI · ${p.titleTag}` : p.connected ? '在线' : '重连中'}
                            </div>
                          </div>
                        </div>
                        {isHost && p.isAI && (
                          <button
                            type="button"
                            className="btn-ghost"
                            onClick={() => onKickAI(seat)}
                            style={{ padding: '4px 8px', fontSize: 11 }}
                          >
                            移除
                          </button>
                        )}
                      </>
                    ) : (
                      <div style={{ width: '100%', textAlign: 'center', fontSize: 12.5, color: 'var(--text-muted)' }}>
                        座位 {seat + 1} · 等待好友加入
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            {/* Rules Summary / Host Controls */}
            <div style={{ background: 'rgba(0,0,0,0.2)', borderRadius: 14, padding: 12, marginBottom: 16 }}>
              <div style={{ fontSize: 12.5, fontWeight: 800, color: 'var(--accent)', marginBottom: 8 }}>
                当前规则：{PROVINCE_LIST.find((p) => p.id === roomState.rules.province)?.name} · AI难度：{DIFFICULTY_META[roomState.rules.aiDifficulty].label}
              </div>
              {isHost && (
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                  {PROVINCE_LIST.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      className="btn-ghost"
                      onClick={() => onUpdateRules({ province: p.id })}
                      style={{
                        padding: '5px 10px',
                        fontSize: 12,
                        borderColor: roomState.rules.province === p.id ? '#facc15' : undefined,
                        color: roomState.rules.province === p.id ? '#fde047' : undefined,
                      }}
                    >
                      {p.shortName}
                    </button>
                  ))}
                  {roomState.rules.province === 'guangdong' && (
                    <button
                      type="button"
                      className="btn-ghost"
                      onClick={() => onUpdateRules({ gdWildcardRedDragon: !roomState.rules.gdWildcardRedDragon })}
                      style={{ padding: '5px 10px', fontSize: 12 }}
                    >
                      {roomState.rules.gdWildcardRedDragon ? '✓ 红中鬼' : '无鬼'}
                    </button>
                  )}
                </div>
              )}
            </div>

            {isHost ? (
              <div style={{ display: 'flex', gap: 10 }}>
                <button
                  type="button"
                  className="btn-ghost"
                  onClick={onFillAI}
                  disabled={roomState.players.length >= 4}
                  style={{
                    flex: 1,
                    padding: '12px 14px',
                    fontSize: 14,
                    fontWeight: 800,
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: 6,
                  }}
                >
                  <Bot size={16} /> 一键补 AI
                </button>
                <button
                  type="button"
                  className="btn-gold"
                  onClick={onStartGame}
                  disabled={roomState.players.length < 4}
                  style={{
                    flex: 2,
                    padding: '12px 14px',
                    fontSize: 16,
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: 6,
                  }}
                >
                  <Play size={18} fill="currentColor" />
                  开始对局（{roomState.players.length}/4）
                </button>
              </div>
            ) : (
              <div style={{ textAlign: 'center', fontSize: 13.5, color: 'var(--text-muted)', padding: 8 }}>
                等待房主开始对局…
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
