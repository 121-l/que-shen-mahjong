import React from 'react';
import { getTileInfo } from '@shared/tiles';

interface MahjongTileProps {
  tile: number;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'hand' | 'hand-single' | 'hand-double';
  faceDown?: boolean;
  selected?: boolean;
  highlight?: boolean;
  matchHighlight?: boolean;
  disabled?: boolean;
  isWild?: boolean;
  isDingque?: boolean;
  isDrawn?: boolean;
  isRecommended?: boolean;
  showTingDot?: boolean;
  badgeText?: string;
  onClick?: () => void;
  onDoubleClick?: () => void;
  className?: string;
  title?: string;
}

const CN_WAN = ['一', '二', '三', '四', '五', '六', '七', '八', '九'];
const WINDS = ['東', '南', '西', '北'];

const TONG_LAYOUTS: Record<number, { x: number; y: number; r: number; c: string }[]> = {
  1: [{ x: 50, y: 68, r: 28, c: '#c82333' }],
  2: [
    { x: 50, y: 40, r: 19, c: '#15803d' },
    { x: 50, y: 96, r: 19, c: '#1d4ed8' },
  ],
  3: [
    { x: 28, y: 32, r: 14, c: '#1d4ed8' },
    { x: 50, y: 68, r: 14, c: '#c82333' },
    { x: 72, y: 104, r: 14, c: '#15803d' },
  ],
  4: [
    { x: 30, y: 38, r: 15, c: '#1d4ed8' },
    { x: 70, y: 38, r: 15, c: '#15803d' },
    { x: 30, y: 98, r: 15, c: '#15803d' },
    { x: 70, y: 98, r: 15, c: '#1d4ed8' },
  ],
  5: [
    { x: 28, y: 35, r: 13.5, c: '#1d4ed8' },
    { x: 72, y: 35, r: 13.5, c: '#15803d' },
    { x: 50, y: 68, r: 13.5, c: '#c82333' },
    { x: 28, y: 101, r: 13.5, c: '#15803d' },
    { x: 72, y: 101, r: 13.5, c: '#1d4ed8' },
  ],
  6: [
    { x: 31, y: 32, r: 13, c: '#15803d' },
    { x: 69, y: 32, r: 13, c: '#15803d' },
    { x: 31, y: 68, r: 13, c: '#c82333' },
    { x: 69, y: 68, r: 13, c: '#c82333' },
    { x: 31, y: 104, r: 13, c: '#c82333' },
    { x: 69, y: 104, r: 13, c: '#c82333' },
  ],
  7: [
    { x: 26, y: 27, r: 11, c: '#15803d' },
    { x: 50, y: 36, r: 11, c: '#15803d' },
    { x: 74, y: 45, r: 11, c: '#15803d' },
    { x: 32, y: 76, r: 11.5, c: '#c82333' },
    { x: 68, y: 76, r: 11.5, c: '#c82333' },
    { x: 32, y: 108, r: 11.5, c: '#c82333' },
    { x: 68, y: 108, r: 11.5, c: '#c82333' },
  ],
  8: [
    { x: 31, y: 26, r: 11.5, c: '#1d4ed8' },
    { x: 69, y: 26, r: 11.5, c: '#1d4ed8' },
    { x: 31, y: 54, r: 11.5, c: '#1d4ed8' },
    { x: 69, y: 54, r: 11.5, c: '#1d4ed8' },
    { x: 31, y: 82, r: 11.5, c: '#1d4ed8' },
    { x: 69, y: 82, r: 11.5, c: '#1d4ed8' },
    { x: 31, y: 110, r: 11.5, c: '#1d4ed8' },
    { x: 69, y: 110, r: 11.5, c: '#1d4ed8' },
  ],
  9: [
    { x: 24, y: 30, r: 11, c: '#1d4ed8' },
    { x: 50, y: 30, r: 11, c: '#1d4ed8' },
    { x: 76, y: 30, r: 11, c: '#1d4ed8' },
    { x: 24, y: 68, r: 11, c: '#c82333' },
    { x: 50, y: 68, r: 11, c: '#c82333' },
    { x: 76, y: 68, r: 11, c: '#c82333' },
    { x: 24, y: 106, r: 11, c: '#15803d' },
    { x: 50, y: 106, r: 11, c: '#15803d' },
    { x: 76, y: 106, r: 11, c: '#15803d' },
  ],
};

function renderTongPip(x: number, y: number, r: number, color: string, key: number) {
  return (
    <g key={key}>
      <circle cx={x} cy={y} r={r} fill={color} />
      <circle cx={x} cy={y} r={r * 0.72} fill="#fffdf6" />
      <circle cx={x} cy={y} r={r * 0.5} fill={color} />
      <circle cx={x} cy={y} r={r * 0.22} fill="#fffdf6" />
      {r > 20 && (
        <>
          <circle cx={x} cy={y} r={r * 0.85} fill="none" stroke="#fffdf6" strokeWidth="2.5" strokeDasharray="4 4" />
          <circle cx={x} cy={y} r={r * 0.34} fill="#15803d" />
          <circle cx={x} cy={y} r={r * 0.14} fill="#facc15" />
        </>
      )}
    </g>
  );
}

function renderBambooStick(x: number, y: number, h: number, color: string, key: number, tilt = 0) {
  const w = h > 34 ? 11 : 9.5;
  return (
    <g key={key} transform={`translate(${x}, ${y}) rotate(${tilt})`}>
      <rect x={-w / 2} y={-h / 2} width={w} height={h} rx={w / 2} fill={color} />
      <rect x={-w / 2 + 1.5} y={-h / 2 + 2} width={w * 0.28} height={h - 4} rx={1.5} fill="rgba(255,255,255,0.28)" />
      <rect x={-w / 2 - 1} y={-h * 0.04} width={w + 2} height={3.5} rx={1.5} fill="#fffdf6" />
      <rect x={-w / 2 - 1} y={-h * 0.04 + 1} width={w + 2} height={1.8} rx={1} fill={color} />
    </g>
  );
}

function renderYaoJi() {
  return (
    <g>
      <circle cx="50" cy="70" r="36" fill="rgba(21,128,61,0.08)" />
      <path d="M50 84 L32 114 L43 108 L50 118 L57 108 L68 114 Z" fill="#15803d" />
      <circle cx="38" cy="108" r="3.5" fill="#c82333" />
      <circle cx="62" cy="108" r="3.5" fill="#c82333" />
      <ellipse cx="50" cy="74" rx="18" ry="22" fill="#16a34a" />
      <ellipse cx="50" cy="78" rx="11" ry="13" fill="#fef08a" />
      <path d="M32 66 Q18 76 34 88 Q36 78 39 70 Z" fill="#15803d" />
      <path d="M68 66 Q82 76 66 88 Q64 78 61 70 Z" fill="#15803d" />
      <circle cx="50" cy="44" r="14" fill="#15803d" />
      <path d="M46 31 Q50 18 58 24 Q52 29 53 32" fill="#c82333" />
      <path d="M62 42 L74 46 L61 50 Z" fill="#dc2626" />
      <circle cx="55" cy="42" r="3.2" fill="#fffdf6" />
      <circle cx="56" cy="42" r="1.6" fill="#111827" />
      <path d="M42 68 Q50 74 58 68" fill="none" stroke="#dc2626" strokeWidth="3.5" strokeLinecap="round" />
    </g>
  );
}

const TIAO_LAYOUTS: Record<number, { x: number; y: number; h: number; c: string; tilt?: number }[]> = {
  2: [
    { x: 50, y: 40, h: 42, c: '#15803d' },
    { x: 50, y: 96, h: 42, c: '#15803d' },
  ],
  3: [
    { x: 50, y: 38, h: 36, c: '#15803d' },
    { x: 30, y: 96, h: 36, c: '#15803d' },
    { x: 70, y: 96, h: 36, c: '#15803d' },
  ],
  4: [
    { x: 32, y: 40, h: 38, c: '#15803d' },
    { x: 68, y: 40, h: 38, c: '#15803d' },
    { x: 32, y: 96, h: 38, c: '#1d4ed8' },
    { x: 68, y: 96, h: 38, c: '#15803d' },
  ],
  5: [
    { x: 26, y: 38, h: 34, c: '#1d4ed8' },
    { x: 74, y: 38, h: 34, c: '#15803d' },
    { x: 50, y: 68, h: 32, c: '#c82333' },
    { x: 26, y: 98, h: 34, c: '#15803d' },
    { x: 74, y: 98, h: 34, c: '#1d4ed8' },
  ],
  6: [
    { x: 28, y: 39, h: 38, c: '#15803d' },
    { x: 50, y: 39, h: 38, c: '#15803d' },
    { x: 72, y: 39, h: 38, c: '#15803d' },
    { x: 28, y: 97, h: 38, c: '#15803d' },
    { x: 50, y: 97, h: 38, c: '#15803d' },
    { x: 72, y: 97, h: 38, c: '#15803d' },
  ],
  7: [
    { x: 50, y: 29, h: 30, c: '#c82333' },
    { x: 26, y: 68, h: 32, c: '#1d4ed8' },
    { x: 50, y: 68, h: 32, c: '#15803d' },
    { x: 74, y: 68, h: 32, c: '#1d4ed8' },
    { x: 26, y: 106, h: 32, c: '#15803d' },
    { x: 50, y: 106, h: 32, c: '#15803d' },
    { x: 74, y: 106, h: 32, c: '#15803d' },
  ],
  8: [
    { x: 22, y: 39, h: 35, c: '#15803d' },
    { x: 42, y: 39, h: 35, c: '#15803d', tilt: -22 },
    { x: 58, y: 39, h: 35, c: '#15803d', tilt: 22 },
    { x: 78, y: 39, h: 35, c: '#15803d' },
    { x: 22, y: 97, h: 35, c: '#15803d' },
    { x: 42, y: 97, h: 35, c: '#15803d', tilt: 22 },
    { x: 58, y: 97, h: 35, c: '#15803d', tilt: -22 },
    { x: 78, y: 97, h: 35, c: '#15803d' },
  ],
  9: [
    { x: 24, y: 29, h: 30, c: '#c82333' },
    { x: 50, y: 29, h: 30, c: '#1d4ed8' },
    { x: 76, y: 29, h: 30, c: '#15803d' },
    { x: 24, y: 68, h: 30, c: '#c82333' },
    { x: 50, y: 68, h: 30, c: '#1d4ed8' },
    { x: 76, y: 68, h: 30, c: '#15803d' },
    { x: 24, y: 107, h: 30, c: '#c82333' },
    { x: 50, y: 107, h: 30, c: '#1d4ed8' },
    { x: 76, y: 107, h: 30, c: '#15803d' },
  ],
};

function TileFaceSvg({ tile }: { tile: number }) {
  if (tile >= 0 && tile <= 8) {
    return (
      <svg viewBox="0 0 100 136" style={{ width: '92%', height: '92%' }}>
        <text
          x="50"
          y="58"
          textAnchor="middle"
          fill="#1f2937"
          fontSize="54"
          fontWeight="900"
          fontFamily="'Kaiti SC', 'STKaiti', 'KaiTi', 'Songti SC', serif"
        >
          {CN_WAN[tile]}
        </text>
        <text
          x="50"
          y="113"
          textAnchor="middle"
          fill="#c82333"
          fontSize="52"
          fontWeight="900"
          fontFamily="'Kaiti SC', 'STKaiti', 'KaiTi', 'Songti SC', serif"
        >
          萬
        </text>
      </svg>
    );
  }

  if (tile >= 9 && tile <= 17) {
    const rank = tile - 8;
    const layout = TONG_LAYOUTS[rank] ?? [];
    return (
      <svg viewBox="0 0 100 136" style={{ width: '92%', height: '92%' }}>
        {layout.map((p, i) => renderTongPip(p.x, p.y, p.r, p.c, i))}
      </svg>
    );
  }

  if (tile >= 18 && tile <= 26) {
    const rank = tile - 17;
    return (
      <svg viewBox="0 0 100 136" style={{ width: '92%', height: '92%' }}>
        {rank === 1
          ? renderYaoJi()
          : (TIAO_LAYOUTS[rank] ?? []).map((b, i) => renderBambooStick(b.x, b.y, b.h, b.c, i, b.tilt))}
      </svg>
    );
  }

  if (tile >= 27 && tile <= 30) {
    return (
      <svg viewBox="0 0 100 136" style={{ width: '92%', height: '92%' }}>
        <text
          x="50"
          y="88"
          textAnchor="middle"
          fill="#111827"
          fontSize="68"
          fontWeight="900"
          fontFamily="'Kaiti SC', 'STKaiti', 'KaiTi', 'Songti SC', serif"
        >
          {WINDS[tile - 27]}
        </text>
      </svg>
    );
  }

  if (tile === 31) {
    return (
      <svg viewBox="0 0 100 136" style={{ width: '92%', height: '92%' }}>
        <text
          x="50"
          y="91"
          textAnchor="middle"
          fill="#c82333"
          fontSize="72"
          fontWeight="900"
          fontFamily="'Kaiti SC', 'STKaiti', 'KaiTi', 'Songti SC', serif"
        >
          中
        </text>
      </svg>
    );
  }
  if (tile === 32) {
    return (
      <svg viewBox="0 0 100 136" style={{ width: '92%', height: '92%' }}>
        <text
          x="50"
          y="91"
          textAnchor="middle"
          fill="#15803d"
          fontSize="70"
          fontWeight="900"
          fontFamily="'Kaiti SC', 'STKaiti', 'KaiTi', 'Songti SC', serif"
        >
          發
        </text>
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 100 136" style={{ width: '92%', height: '92%' }}>
      <rect x="16" y="18" width="68" height="100" rx="10" fill="none" stroke="#1d4ed8" strokeWidth="7" />
      <rect x="25" y="27" width="50" height="82" rx="6" fill="none" stroke="#60a5fa" strokeWidth="2.5" strokeDasharray="6 4" />
    </svg>
  );
}

export const MahjongTile: React.FC<MahjongTileProps> = ({
  tile,
  size = 'md',
  faceDown = false,
  selected = false,
  highlight = false,
  matchHighlight = false,
  disabled = false,
  isWild = false,
  isDingque = false,
  isDrawn = false,
  isRecommended = false,
  showTingDot = false,
  badgeText,
  onClick,
  onDoubleClick,
  className = '',
  title,
}) => {
  const info = getTileInfo(tile);
  const sizeClass = `mj-tile-${size}`;

  if (faceDown) {
    return (
      <div className={`mj-tile mj-tile-back ${sizeClass} ${className}`}>
        <div
          style={{
            width: '72%',
            height: '76%',
            borderRadius: 4,
            border: '1px solid rgba(255,255,255,0.2)',
            background: 'radial-gradient(circle, rgba(255,255,255,0.08), transparent)',
          }}
        />
      </div>
    );
  }

  return (
    <button
      type="button"
      onClick={disabled ? undefined : onClick}
      onDoubleClick={disabled ? undefined : onDoubleClick}
      title={title ?? info.name}
      aria-label={info.name}
      className={[
        'mj-tile',
        sizeClass,
        onClick && !disabled ? 'mj-tile-interactive' : '',
        selected ? 'mj-tile-selected' : '',
        highlight ? 'mj-tile-highlight' : '',
        matchHighlight ? 'mj-tile-match' : '',
        isDrawn ? 'mj-tile-drawn' : '',
        disabled ? 'mj-tile-disabled' : '',
        isWild ? 'mj-tile-wild' : '',
        isDingque ? 'mj-tile-dq' : '',
        className,
      ]
        .filter(Boolean)
        .join(' ')}
      style={{
        padding: 0,
        outline: 'none',
        cursor: onClick && !disabled ? 'pointer' : 'default',
      }}
    >
      <TileFaceSvg tile={tile} />

      {isDrawn && (
        <span
          style={{
            position: 'absolute',
            top: -10,
            left: '50%',
            transform: 'translateX(-50%)',
            background: 'linear-gradient(135deg,#fde047,#f59e0b)',
            color: '#451a03',
            fontSize: 8.5,
            fontWeight: 900,
            padding: '0 4px',
            borderRadius: 5,
            lineHeight: 1.35,
            whiteSpace: 'nowrap',
            boxShadow: '0 2px 6px rgba(0,0,0,0.45)',
          }}
        >
          刚摸
        </span>
      )}

      {isWild && (
        <span
          style={{
            position: 'absolute',
            top: 2,
            right: 2,
            background: 'linear-gradient(135deg,#f59e0b,#dc2626)',
            color: '#fff',
            fontSize: size === 'xs' || size === 'sm' ? 7 : 9,
            fontWeight: 900,
            padding: '0 3px',
            borderRadius: 4,
            lineHeight: 1.35,
            boxShadow: '0 1px 3px rgba(0,0,0,0.4)',
          }}
        >
          鬼
        </span>
      )}

      {isDingque && !isWild && (
        <span
          style={{
            position: 'absolute',
            top: 2,
            left: 2,
            background: '#991b1b',
            color: '#fee2e2',
            fontSize: 8,
            fontWeight: 800,
            padding: '0 3px',
            borderRadius: 3,
            lineHeight: 1.3,
          }}
        >
          缺
        </span>
      )}

      {showTingDot && !isDrawn && (
        <span
          style={{
            position: 'absolute',
            top: -5,
            left: '50%',
            transform: 'translateX(-50%)',
            width: 9,
            height: 9,
            borderRadius: '50%',
            background: '#facc15',
            border: '1.5px solid #451a03',
            boxShadow: '0 0 8px rgba(250,204,21,0.9)',
          }}
        />
      )}

      {isRecommended && !showTingDot && !isDrawn && (
        <span
          style={{
            position: 'absolute',
            top: -8,
            left: '50%',
            transform: 'translateX(-50%)',
            background: 'linear-gradient(135deg,#2dd4bf,#0f766e)',
            color: '#ecfeff',
            fontSize: 8,
            fontWeight: 900,
            padding: '0 4px',
            borderRadius: 4,
            lineHeight: 1.35,
            whiteSpace: 'nowrap',
            boxShadow: '0 1px 4px rgba(0,0,0,0.45)',
          }}
        >
          荐
        </span>
      )}

      {badgeText && (
        <span
          style={{
            position: 'absolute',
            bottom: 1,
            right: 1,
            background: 'rgba(15,23,42,0.85)',
            color: '#fde68a',
            fontSize: 8,
            fontWeight: 800,
            padding: '0 3px',
            borderRadius: 3,
            lineHeight: 1.3,
          }}
        >
          {badgeText}
        </span>
      )}
    </button>
  );
};
