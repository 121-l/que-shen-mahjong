import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

const outDir = path.resolve(process.cwd(), 'public', 'icons');
fs.mkdirSync(outDir, { recursive: true });

// Minimal pure-JS CRC32 & PNG encoder (zero native deps, produces valid RGBA PNGs for iOS)
const crcTable = new Uint32Array(256);
for (let n = 0; n < 256; n++) {
  let c = n;
  for (let k = 0; k < 8; k++) {
    c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
  }
  crcTable[n] = c >>> 0;
}

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c = crcTable[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, 'ascii');
  const crcBuf = Buffer.alloc(4);
  const combined = Buffer.concat([typeBuf, data]);
  crcBuf.writeUInt32BE(crc32(combined), 0);
  return Buffer.concat([len, combined, crcBuf]);
}

function encodePng(width, height, rgba) {
  const stride = width * 4;
  const raw = Buffer.alloc((stride + 1) * height);
  for (let y = 0; y < height; y++) {
    raw[y * (stride + 1)] = 0; // filter none
    rgba.copy(raw, y * (stride + 1) + 1, y * stride, (y + 1) * stride);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;
  const idat = zlib.deflateSync(raw, { level: 9 });
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', ihdr),
    chunk('IDAT', idat),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

function clamp(v, lo = 0, hi = 1) {
  return v < lo ? lo : v > hi ? hi : v;
}

function mix(a, b, t) {
  return a + (b - a) * t;
}

function roundedRectSDF(px, py, cx, cy, hw, hh, r) {
  const dx = Math.abs(px - cx) - hw + r;
  const dy = Math.abs(py - cy) - hh + r;
  return Math.hypot(Math.max(dx, 0), Math.max(dy, 0)) + Math.min(Math.max(dx, dy), 0) - r;
}

function smoothAlpha(dist, aa = 0.008) {
  return clamp(0.5 - dist / aa);
}

function blend(dst, r, g, b, a) {
  const sa = clamp(a);
  if (sa <= 0) return;
  const inv = 1 - sa;
  dst[0] = r * sa + dst[0] * inv;
  dst[1] = g * sa + dst[1] * inv;
  dst[2] = b * sa + dst[2] * inv;
  dst[3] = 255;
}

function renderIcon(size, maskable = false) {
  const buf = Buffer.alloc(size * size * 4);
  const aa = 1.6 / size;
  const tileScale = maskable ? 0.86 : 1.0;

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const u = (x + 0.5) / size;
      const v = (y + 0.5) / size;

      // Rich emerald jade radial+linear gradient background
      const grad = clamp(u * 0.55 + v * 0.55);
      const radial = Math.hypot(u - 0.5, v - 0.42);
      const glow = clamp(1 - radial * 1.45);
      const px = [
        mix(18, 8, grad) + glow * 16,
        mix(88, 34, grad) + glow * 26,
        mix(70, 29, grad) + glow * 18,
        255,
      ];

      // Subtle gold outer frame
      const frameDist = roundedRectSDF(u, v, 0.5, 0.5, 0.43, 0.43, 0.14);
      const frameStroke = Math.abs(frameDist) - 0.009;
      if (frameStroke < aa) {
        blend(px, 224, 186, 102, smoothAlpha(frameStroke, aa) * 0.72);
      }

      // Centered coords for tile
      const tu = (u - 0.5) / tileScale + 0.5;
      const tv = (v - 0.5) / tileScale + 0.5;

      // Drop shadow under tile
      const shDist = roundedRectSDF(tu, tv, 0.5, 0.57, 0.245, 0.32, 0.075);
      if (shDist < 0.07) {
        const sAlpha = clamp(1 - Math.max(shDist, 0) / 0.07) * 0.38;
        blend(px, 0, 12, 9, sAlpha);
      }

      // 3D Jade green tile back layer
      const backDist = roundedRectSDF(tu, tv, 0.5, 0.535, 0.238, 0.315, 0.068);
      if (backDist < aa) {
        const bt = clamp((tv - 0.22) / 0.65);
        blend(px, mix(26, 12, bt), mix(132, 86, bt), mix(98, 65, bt), smoothAlpha(backDist, aa));
      }

      // Ivory tile front face
      const faceDist = roundedRectSDF(tu, tv, 0.5, 0.478, 0.236, 0.305, 0.066);
      if (faceDist < aa) {
        const ft = clamp((tv - 0.17) / 0.61);
        const cr = mix(255, 236, ft);
        const cg = mix(253, 224, ft);
        const cb = mix(244, 196, ft);
        blend(px, cr, cg, cb, smoothAlpha(faceDist, aa));

        // Inner thin gold engraved border
        const inBorder = Math.abs(roundedRectSDF(tu, tv, 0.5, 0.478, 0.19, 0.255, 0.036)) - 0.004;
        if (inBorder < aa) {
          blend(px, 210, 173, 94, smoothAlpha(inBorder, aa) * 0.45);
        }

        // Subtle gloss highlight top
        if (tv < 0.30 && faceDist < -0.015) {
          blend(px, 255, 255, 255, (0.30 - tv) * 1.4);
        }
      }

      // Crisp calligraphy-styled Red Zhong (中) glyph
      const stemDist = roundedRectSDF(tu, tv, 0.5, 0.48, 0.025, 0.195, 0.014);
      const boxOuter = roundedRectSDF(tu, tv, 0.5, 0.452, 0.145, 0.088, 0.022);
      const boxInner = roundedRectSDF(tu, tv, 0.5, 0.452, 0.102, 0.050, 0.012);
      const boxDist = Math.max(boxOuter, -boxInner);
      const zhongDist = Math.min(stemDist, boxDist);
      if (zhongDist < aa) {
        const zGrad = clamp((tv - 0.28) / 0.4);
        blend(px, mix(218, 175, zGrad), mix(42, 24, zGrad), mix(52, 34, zGrad), smoothAlpha(zhongDist, aa));
      }

      // Decorative gold sparkle badge (top-right corner of tile)
      const spDist = Math.hypot(tu - 0.74, tv - 0.20) - 0.042;
      if (spDist < aa) {
        blend(px, 244, 198, 92, smoothAlpha(spDist, aa));
      }
      const spInDist = Math.hypot(tu - 0.74, tv - 0.20) - 0.018;
      if (spInDist < aa) {
        blend(px, 255, 242, 194, smoothAlpha(spInDist, aa));
      }

      const idx = (y * size + x) * 4;
      buf[idx] = Math.round(clamp(px[0], 0, 255));
      buf[idx + 1] = Math.round(clamp(px[1], 0, 255));
      buf[idx + 2] = Math.round(clamp(px[2], 0, 255));
      buf[idx + 3] = 255;
    }
  }
  return encodePng(size, size, buf);
}

fs.writeFileSync(path.join(outDir, 'apple-touch-icon.png'), renderIcon(180, false));
fs.writeFileSync(path.join(outDir, 'icon-192.png'), renderIcon(192, true));
fs.writeFileSync(path.join(outDir, 'icon-512.png'), renderIcon(512, true));
console.log('Generated PNG icons in', outDir);
