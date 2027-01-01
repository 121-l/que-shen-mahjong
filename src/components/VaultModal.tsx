import React, { useState } from 'react';
import { Coins, Sparkles, X } from 'lucide-react';
import { soundEngine } from '../audio/soundEngine';

interface VaultModalProps {
  currentCoins: number;
  vaultTotalAdded: number;
  onAddCoins: (amount: number, reason?: string) => void;
  onClose: () => void;
}

const PRESETS = [
  { label: '+1,000', amount: 1000 },
  { label: '+5,000', amount: 5000 },
  { label: '+20,000', amount: 20000 },
  { label: '+100,000', amount: 100000 },
];

const LUCKY_CODES: Record<string, { amount: number; msg: string }> = {
  发财: { amount: 8888, msg: '恭喜发财，大吉大利！+8,888 茶币已到账！' },
  '888': { amount: 8888, msg: '发发发！+8,888 茶币已到账！' },
  雀神: { amount: 66666, msg: '雀神降临，全场起立！+66,666 茶币已到账！' },
  老板大气: { amount: 18888, msg: '老板大气！+18,888 茶币奉上！' },
  自摸: { amount: 12888, msg: '把把自摸，买马全中！+12,888 茶币已到账！' },
};

export const VaultModal: React.FC<VaultModalProps> = ({
  currentCoins,
  vaultTotalAdded,
  onAddCoins,
  onClose,
}) => {
  const [customAmt, setCustomAmt] = useState('10000');
  const [luckyCode, setLuckyCode] = useState('');
  const [banner, setBanner] = useState<string | null>(null);

  const triggerGrant = (amt: number, msg: string) => {
    const safeAmt = Math.min(9999999, Math.max(1, Math.floor(amt)));
    soundEngine.playCoinGain();
    onAddCoins(safeAmt, msg);
    setBanner(msg);
    setTimeout(() => setBanner(null), 2600);
  };

  const handleCustom = () => {
    const n = Number(customAmt.replace(/[^\d]/g, ''));
    if (!Number.isFinite(n) || n <= 0) {
      setBanner('请输入大于 0 的数字金额哦');
      return;
    }
    triggerGrant(n, `🪙 自定义加款成功！+${n.toLocaleString()} 茶币`);
  };

  const handleSetMax = () => {
    const target = 999999;
    const delta = Math.max(0, target - currentCoins);
    if (delta === 0) {
      setBanner('已经是 999,999 满仓大佬啦！');
      return;
    }
    triggerGrant(delta, '👑 一键满仓！茶币已拉满至 999,999');
  };

  const handleCode = () => {
    const key = luckyCode.trim();
    const hit = LUCKY_CODES[key];
    if (hit) {
      triggerGrant(hit.amount, `🧧 ${hit.msg}`);
      setLuckyCode('');
    } else if (key) {
      setBanner('暗号不对哦~ 试试输入：发财 / 888 / 雀神 / 老板大气 / 自摸');
    }
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        className="glass-panel animate-fade-up"
        onClick={(e) => e.stopPropagation()}
        style={{
          width: '100%',
          maxWidth: 450,
          borderRadius: 24,
          padding: 22,
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Coins size={22} color="#facc15" />
            <h2 style={{ margin: 0, fontSize: 20, fontWeight: 900 }}>老板小金库 · 财神通道</h2>
          </div>
          <button type="button" className="btn-ghost" onClick={onClose} style={{ padding: 6 }}>
            <X size={16} />
          </button>
        </div>

        <div
          style={{
            background: 'rgba(250,204,21,0.12)',
            border: '1px solid var(--border-gold)',
            borderRadius: 14,
            padding: '10px 14px',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            marginBottom: 14,
          }}
        >
          <div>
            <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>当前茶币余额</div>
            <div style={{ fontSize: 22, fontWeight: 900, color: '#fde047' }}>
              {currentCoins.toLocaleString()}
            </div>
          </div>
          <div style={{ textAlign: 'right', fontSize: 11.5, color: 'var(--text-muted)' }}>
            累计提取<br />
            <b style={{ color: '#86efac' }}>+{vaultTotalAdded.toLocaleString()}</b>
          </div>
        </div>

        {banner && (
          <div
            className="animate-fade-up"
            style={{
              background: 'rgba(22,163,74,0.26)',
              border: '1px solid #4ade80',
              color: '#dcfce7',
              borderRadius: 12,
              padding: '8px 12px',
              marginBottom: 12,
              fontSize: 13,
              fontWeight: 800,
              textAlign: 'center',
            }}
          >
            {banner}
          </div>
        )}

        {/* Quick presets */}
        <div style={{ fontSize: 12.5, color: 'var(--text-muted)', marginBottom: 8 }}>一键快捷加钱：</div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 8, marginBottom: 10 }}>
          {PRESETS.map((p) => (
            <button
              key={p.amount}
              type="button"
              className="btn-gold"
              onClick={() => triggerGrant(p.amount, `🪙 已加款 ${p.label} 茶币！`)}
              style={{ padding: '10px 12px', fontSize: 15 }}
            >
              {p.label}
            </button>
          ))}
        </div>
        <button
          type="button"
          className="btn-ghost"
          onClick={handleSetMax}
          style={{
            width: '100%',
            padding: '9px 12px',
            fontSize: 13.5,
            fontWeight: 800,
            color: '#fde047',
            borderColor: 'var(--border-gold)',
            marginBottom: 14,
          }}
        >
          <Sparkles size={14} style={{ verticalAlign: -2, marginRight: 5 }} />
          一键拉满到 999,999
        </button>

        {/* Custom amount */}
        <div style={{ fontSize: 12.5, color: 'var(--text-muted)', marginBottom: 6 }}>自定义任意金额：</div>
        <div style={{ display: 'flex', gap: 8, marginBottom: 14 }}>
          <input
            type="text"
            inputMode="numeric"
            value={customAmt}
            onChange={(e) => setCustomAmt(e.target.value.replace(/[^\d]/g, '').slice(0, 7))}
            placeholder="输入金额"
            style={{
              flex: 1,
              background: 'rgba(0,0,0,0.32)',
              border: '1px solid var(--border-soft)',
              borderRadius: 10,
              padding: '9px 12px',
              color: '#fff',
              fontSize: 15,
              fontWeight: 800,
              outline: 'none',
            }}
          />
          <button type="button" className="btn-gold" onClick={handleCustom} style={{ padding: '9px 16px', fontSize: 14 }}>
            加钱
          </button>
        </div>

        {/* Fun lucky code */}
        <div style={{ fontSize: 12.5, color: 'var(--text-muted)', marginBottom: 6 }}>
          财神暗号（试试：发财 / 888 / 雀神 / 老板大气 / 自摸）：
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          <input
            type="text"
            value={luckyCode}
            onChange={(e) => setLuckyCode(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && handleCode()}
            placeholder="输入财神暗号领彩头"
            style={{
              flex: 1,
              background: 'rgba(0,0,0,0.32)',
              border: '1px solid var(--border-soft)',
              borderRadius: 10,
              padding: '9px 12px',
              color: '#fff',
              fontSize: 13.5,
              outline: 'none',
            }}
          />
          <button type="button" className="btn-ghost" onClick={handleCode} style={{ padding: '9px 14px', fontSize: 13, fontWeight: 800, borderColor: 'var(--border-gold)' }}>
            兑换
          </button>
        </div>

        <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 12, textAlign: 'center', opacity: 0.85 }}>
          小技巧：在大厅连续点击右上角「茶币余额」3 次也可随时打开本通道
        </div>
      </div>
    </div>
  );
};
