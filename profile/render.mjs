import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import * as simpleIcons from 'simple-icons';
import subsetFont from 'subset-font';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const CONFIG_PATH = path.join(__dirname, 'config.json');
const DATA_PATH = path.join(__dirname, 'data', 'github.json');
const CARDS_DIR = path.join(__dirname, 'cards');
const README_PATH = path.join(ROOT, 'README.md');

const FONT_REGULAR_PATH = path.join(
  ROOT,
  'node_modules',
  '@fontsource',
  'jetbrains-mono',
  'files',
  'jetbrains-mono-latin-400-normal.woff2',
);
const FONT_BOLD_PATH = path.join(
  ROOT,
  'node_modules',
  '@fontsource',
  'jetbrains-mono',
  'files',
  'jetbrains-mono-latin-700-normal.woff2',
);

const LOOP_SECONDS = 12;

// 6x9 chunky bold bitmap pixel font (6 bits wide, 9 rows tall)
const PIXEL_FONT_6X9 = {
  A: ['011110', '111111', '110011', '110011', '111111', '111111', '110011', '110011', '110011'],
  B: ['111110', '111111', '110011', '110011', '111110', '110011', '110011', '111111', '111110'],
  C: ['011110', '111111', '110011', '110000', '110000', '110000', '110011', '111111', '011110'],
  D: ['111100', '111110', '110011', '110011', '110011', '110011', '110011', '111110', '111100'],
  E: ['111111', '111111', '110000', '110000', '111110', '111110', '110000', '111111', '111111'],
  F: ['111111', '111111', '110000', '110000', '111110', '111110', '110000', '110000', '110000'],
  G: ['011110', '111111', '110011', '110000', '110111', '110011', '110011', '111111', '011110'],
  H: ['110011', '110011', '110011', '110011', '111111', '111111', '110011', '110011', '110011'],
  I: ['111111', '111111', '001100', '001100', '001100', '001100', '001100', '111111', '111111'],
  J: ['001111', '001111', '000011', '000011', '000011', '110011', '110011', '111111', '011110'],
  K: ['110011', '110110', '111100', '111000', '111000', '111100', '110110', '110011', '110011'],
  L: ['110000', '110000', '110000', '110000', '110000', '110000', '110000', '111111', '111111'],
  M: ['110011', '111111', '111111', '110111', '110011', '110011', '110011', '110011', '110011'],
  N: ['110011', '111011', '111111', '111111', '110111', '110011', '110011', '110011', '110011'],
  O: ['011110', '111111', '110011', '110011', '110011', '110011', '110011', '111111', '011110'],
  P: ['111110', '111111', '110011', '110011', '111111', '111110', '110000', '110000', '110000'],
  Q: ['011110', '111111', '110011', '110011', '110011', '110111', '110110', '111111', '011101'],
  R: ['111110', '111111', '110011', '110011', '111110', '111100', '110110', '110011', '110011'],
  S: ['011111', '111111', '110000', '110000', '011110', '000011', '000011', '111111', '111110'],
  T: ['111111', '111111', '001100', '001100', '001100', '001100', '001100', '001100', '001100'],
  U: ['110011', '110011', '110011', '110011', '110011', '110011', '110011', '111111', '011110'],
  V: ['110011', '110011', '110011', '110011', '110011', '110011', '011110', '011110', '001100'],
  W: ['110011', '110011', '110011', '110011', '110011', '110111', '111111', '111111', '110011'],
  X: ['110011', '110011', '011110', '001100', '001100', '001100', '011110', '110011', '110011'],
  Y: ['110011', '110011', '110011', '011110', '001100', '001100', '001100', '001100', '001100'],
  Z: ['111111', '111111', '000011', '000110', '001100', '011000', '110000', '111111', '111111'],
  '0': ['011110', '111111', '110011', '110111', '111111', '111011', '110011', '111111', '011110'],
  '1': ['001100', '011100', '111100', '001100', '001100', '001100', '001100', '111111', '111111'],
  '2': ['011110', '111111', '110011', '000011', '001110', '011100', '110000', '111111', '111111'],
  '3': ['111110', '111111', '000011', '000011', '011110', '000011', '000011', '111111', '111110'],
  '4': ['000110', '001110', '011110', '110110', '111111', '111111', '000110', '000110', '000110'],
  '5': ['111111', '111111', '110000', '111110', '000011', '000011', '000011', '111111', '111110'],
  '6': ['011110', '111111', '110000', '111110', '111111', '110011', '110011', '111111', '011110'],
  '7': ['111111', '111111', '000011', '000110', '001100', '001100', '001100', '001100', '001100'],
  '8': ['011110', '111111', '110011', '110011', '011110', '110011', '110011', '111111', '011110'],
  '9': ['011110', '111111', '110011', '110011', '111111', '011111', '000011', '111111', '011110'],
  ' ': ['000000', '000000', '000000', '000000', '000000', '000000', '000000', '000000', '000000'],
  '-': ['000000', '000000', '000000', '000000', '111111', '000000', '000000', '000000', '000000'],
  '.': ['000000', '000000', '000000', '000000', '000000', '000000', '000000', '001100', '001100'],
  '_': ['000000', '000000', '000000', '000000', '000000', '000000', '000000', '000000', '111111'],
};

// 5x7 bitmap pixel font (columns per row, 5 bits wide, 7 rows tall)
const PIXEL_FONT_5X7 = {
  A: ['01110', '10001', '10001', '11111', '10001', '10001', '10001'],
  B: ['11110', '10001', '10001', '11110', '10001', '10001', '11110'],
  C: ['01110', '10001', '10000', '10000', '10000', '10001', '01110'],
  D: ['11110', '10001', '10001', '10001', '10001', '10001', '11110'],
  E: ['11111', '10000', '10000', '11110', '10000', '10000', '11111'],
  F: ['11111', '10000', '10000', '11110', '10000', '10000', '10000'],
  G: ['01110', '10001', '10000', '10111', '10001', '10001', '01110'],
  H: ['10001', '10001', '10001', '11111', '10001', '10001', '10001'],
  I: ['01110', '00100', '00100', '00100', '00100', '00100', '01110'],
  J: ['00111', '00010', '00010', '00010', '10010', '10010', '01100'],
  K: ['10001', '10010', '10100', '11000', '10100', '10010', '10001'],
  L: ['10000', '10000', '10000', '10000', '10000', '10000', '11111'],
  M: ['10001', '11011', '10101', '10101', '10001', '10001', '10001'],
  N: ['10001', '11001', '10101', '10011', '10001', '10001', '10001'],
  O: ['01110', '10001', '10001', '10001', '10001', '10001', '01110'],
  P: ['11110', '10001', '10001', '11110', '10000', '10000', '10000'],
  Q: ['01110', '10001', '10001', '10001', '10101', '10010', '01101'],
  R: ['11110', '10001', '10001', '11110', '10100', '10010', '10001'],
  S: ['01111', '10000', '10000', '01110', '00001', '00001', '11110'],
  T: ['11111', '00100', '00100', '00100', '00100', '00100', '00100'],
  U: ['10001', '10001', '10001', '10001', '10001', '10001', '01110'],
  V: ['10001', '10001', '10001', '10001', '10001', '01010', '00100'],
  W: ['10001', '10001', '10001', '10101', '10101', '11011', '10001'],
  X: ['10001', '10001', '01010', '00100', '01010', '10001', '10001'],
  Y: ['10001', '10001', '01010', '00100', '00100', '00100', '00100'],
  Z: ['11111', '00001', '00010', '00100', '01000', '10000', '11111'],
  '0': ['01110', '10011', '10101', '10101', '11001', '10001', '01110'],
  '1': ['00100', '01100', '00100', '00100', '00100', '00100', '01110'],
  '2': ['01110', '10001', '00001', '00110', '01000', '10000', '11111'],
  '3': ['11110', '00001', '00001', '01110', '00001', '00001', '11110'],
  '4': ['00010', '00110', '01010', '10010', '11111', '00010', '00010'],
  '5': ['11111', '10000', '11110', '00001', '00001', '10001', '01110'],
  '6': ['01110', '10000', '10000', '11110', '10001', '10001', '01110'],
  '7': ['11111', '00001', '00010', '00100', '01000', '01000', '01000'],
  '8': ['01110', '10001', '10001', '01110', '10001', '10001', '01110'],
  '9': ['01110', '10001', '10001', '01111', '00001', '00001', '01110'],
  ' ': ['00000', '00000', '00000', '00000', '00000', '00000', '00000'],
  '-': ['00000', '00000', '00000', '11111', '00000', '00000', '00000'],
  '.': ['00000', '00000', '00000', '00000', '00000', '01100', '01100'],
  '_': ['00000', '00000', '00000', '00000', '00000', '00000', '11111'],
};

const FALLBACK_ICONS = {
  linkedin: {
    hex: '0A66C2',
    svg: '<path d="M4.98 3.5C4.98 4.88 3.87 6 2.5 6S0 4.88 0 3.5 1.12 1 2.5 1s2.48 1.12 2.48 2.5zM.5 8.5h4V23h-4V8.5zm7.5 0h3.8v2h.05c.53-1 1.83-2.05 3.77-2.05 4.03 0 4.78 2.65 4.78 6.1V23h-4v-7.3c0-1.74-.03-3.98-2.42-3.98-2.43 0-2.8 1.9-2.8 3.85V23h-4V8.5z"/>',
  },
  email: {
    hex: 'EA4335',
    svg: '<path fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" d="M3 5h18a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1H3a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1zm0 1 9 7 9-7"/>',
  },
  default: {
    hex: 'E1141A',
    svg: '<rect x="3" y="3" width="8" height="8" rx="1.5"/><rect x="13" y="3" width="8" height="8" rx="1.5"/><rect x="3" y="13" width="8" height="8" rx="1.5"/><rect x="13" y="13" width="8" height="8" rx="1.5"/>',
  },
};

function escapeXml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function seededRandom(seedStr) {
  let h = 2166136261;
  for (let i = 0; i < seedStr.length; i += 1) {
    h ^= seedStr.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return () => {
    h += 0x6d2b79f5;
    let t = Math.imul(h ^ (h >>> 15), 1 | h);
    t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function buildSampleData(username) {
  const days = [];
  const today = new Date();
  const totalDays = 364;
  const rng = seededRandom(`${username}-sample-calendar`);

  for (let i = totalDays; i >= 0; i -= 1) {
    const d = new Date(today);
    d.setUTCDate(d.getUTCDate() - i);
    const iso = d.toISOString().slice(0, 10);
    const weekday = d.getUTCDay();
    // Create a clean sample streak window in the middle of the year
    const inStreak = i >= 120 && i <= 137;
    const count = inStreak
      ? Math.floor(rng() * 7) + 3
      : rng() < 0.42
        ? Math.floor(rng() * 6) + 1
        : 0;
    const level =
      count === 0
        ? 'NONE'
        : count <= 2
          ? 'FIRST_QUARTILE'
          : count <= 4
            ? 'SECOND_QUARTILE'
            : count <= 7
              ? 'THIRD_QUARTILE'
              : 'FOURTH_QUARTILE';
    days.push({ date: iso, weekday, contributionCount: count, contributionLevel: level });
  }

  // Group into weeks starting on Sunday
  const weeks = [];
  let currentWeek = [];
  for (const day of days) {
    if (day.weekday === 0 && currentWeek.length > 0) {
      weeks.push({ contributionDays: currentWeek });
      currentWeek = [];
    }
    currentWeek.push(day);
  }
  if (currentWeek.length > 0) weeks.push({ contributionDays: currentWeek });

  return {
    isSample: true,
    username,
    stats: {
      commits: 342,
      pullRequests: 28,
      issues: 19,
      stars: 46,
      repos: 14,
      followers: 24,
    },
    languages: [
      { name: 'Python', color: '#3572A5', size: 42000, percentage: 42 },
      { name: 'TypeScript', color: '#3178c6', size: 28000, percentage: 28 },
      { name: 'Kotlin', color: '#A97BFF', size: 15000, percentage: 15 },
      { name: 'Shell', color: '#89e051', size: 8000, percentage: 8 },
      { name: 'Other', color: '#8b949e', size: 7000, percentage: 7 },
    ],
    calendar: {
      totalContributions: days.reduce((s, d) => s + d.contributionCount, 0),
      weeks,
    },
    streak: {
      totalContributions: days.reduce((s, d) => s + d.contributionCount, 0),
      currentStreak: 5,
      currentStart: days[days.length - 5].date,
      currentEnd: days[days.length - 1].date,
      longestStreak: 18,
      longestStart: days[days.length - 138].date,
      longestEnd: days[days.length - 121].date,
    },
  };
}

function getPalette(config, theme) {
  const base = config.colors[theme];
  const isDark = theme === 'dark';
  return {
    ...base,
    isDark,
    chipBg: isDark ? '#201113' : '#F3E6DE',
    chipBorder: isDark ? '#3B2023' : '#E2C6BE',
    accent: base.squares[3],
    accentStrong: base.squares[4],
    empty: base.squares[0],
  };
}

function resolveSimpleIcon(slug) {
  if (!slug) return null;
  const clean = slug.toLowerCase().replace(/[^a-z0-9]/g, '');
  const exportName = `si${clean.charAt(0).toUpperCase()}${clean.slice(1)}`;
  return simpleIcons[exportName] ?? null;
}

function contrastSafeHex(hex, isDark, fallbackColor) {
  if (!hex) return fallbackColor;
  const clean = hex.replace(/^#/, '');
  const r = parseInt(clean.slice(0, 2), 16) / 255;
  const g = parseInt(clean.slice(2, 4), 16) / 255;
  const b = parseInt(clean.slice(4, 6), 16) / 255;
  const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  if (isDark && lum < 0.14) return '#FFFFFF';
  if (!isDark && lum > 0.82) return '#1E0B0C';
  return `#${clean}`;
}

function renderIconSvg(slug, x, y, size, palette) {
  const icon = resolveSimpleIcon(slug);
  if (icon) {
    const color = contrastSafeHex(icon.hex, palette.isDark, palette.text);
    const scale = size / 24;
    return `<g transform="translate(${x}, ${y}) scale(${scale.toFixed(4)})" fill="${color}"><path d="${icon.path}"/></g>`;
  }
  const fallback = FALLBACK_ICONS[slug?.toLowerCase()] ?? FALLBACK_ICONS.default;
  const color = contrastSafeHex(fallback.hex, palette.isDark, palette.text);
  const scale = size / 24;
  return `<g transform="translate(${x}, ${y}) scale(${scale.toFixed(4)})" fill="${color}" color="${color}">${fallback.svg}</g>`;
}

function mixHex(hexA, hexB, t) {
  const parse = (h) => [
    parseInt(h.slice(1, 3), 16),
    parseInt(h.slice(3, 5), 16),
    parseInt(h.slice(5, 7), 16),
  ];
  const [r1, g1, b1] = parse(hexA);
  const [r2, g2, b2] = parse(hexB);
  const clamp = (n) => Math.max(0, Math.min(255, Math.round(n)));
  const hex = (n) => clamp(n).toString(16).padStart(2, '0');
  return `#${hex(r1 + (r2 - r1) * t)}${hex(g1 + (g2 - g1) * t)}${hex(b1 + (b2 - b1) * t)}`;
}

function buildAvatarShades(palette) {
  // 7 distinct shades of the accent for the 40x40 portrait grid.
  // Light mode keeps skin highlights clean and crisp while preserving midtone/feature definition.
  // Dark mode uses a deep-to-bright crimson ramp so portrait features read naturally on dark card.
  const sq = palette.squares;
  if (!palette.isDark) {
    return [
      '#FAD8D2',
      '#F4B0A8',
      '#EB7A72',
      sq[3],
      '#C20F15',
      sq[4],
      '#6E060A',
    ];
  }
  return [
    mixHex(sq[1], palette.card, 0.15),
    sq[1],
    sq[2],
    mixHex(sq[2], sq[3], 0.55),
    sq[3],
    sq[4],
    mixHex(sq[4], '#FBF3EC', 0.24),
  ];
}

async function sampleAvatarGrid(config) {
  const avatarCfg = config.avatar ?? {};
  const avatarPath = path.resolve(ROOT, avatarCfg.path ?? 'profile/avatar.jpg');
  const rawMeta = await sharp(avatarPath).metadata();
  const w = rawMeta.width;
  const h = rawMeta.height;

  let pipeline = sharp(avatarPath).ensureAlpha();

  // Optionally mask outside a centered circle (removes circular avatar frames cleanly)
  if (avatarCfg.circleMaskRadius) {
    const r = Math.min(w, h) * avatarCfg.circleMaskRadius;
    const cx = w / 2;
    const cy = h / 2;
    const { data, info } = await pipeline.raw().toBuffer({ resolveWithObject: true });
    const out = Buffer.from(data);
    for (let y = 0; y < info.height; y += 1) {
      for (let x = 0; x < info.width; x += 1) {
        const dx = x - cx;
        const dy = y - cy;
        if (dx * dx + dy * dy > r * r) {
          const idx = (y * info.width + x) * 4;
          out[idx] = 255;
          out[idx + 1] = 255;
          out[idx + 2] = 255;
          out[idx + 3] = 255;
        }
      }
    }
    pipeline = sharp(out, { raw: { width: info.width, height: info.height, channels: 4 } });
  }

  if (avatarCfg.crop) {
    const c = avatarCfg.crop;
    pipeline = pipeline.extract({
      left: Math.round(w * (c.left ?? 0)),
      top: Math.round(h * (c.top ?? 0)),
      width: Math.round(w * (c.width ?? 1)),
      height: Math.round(h * (c.height ?? 1)),
    });
  }

  const { data } = await pipeline
    .flatten({ background: '#ffffff' })
    .grayscale()
    .sharpen({ sigma: 1.8, m1: 1.5, m2: 2.0 })
    .resize(40, 40, { fit: 'cover', kernel: 'lanczos3' })
    .raw()
    .toBuffer({ resolveWithObject: true });

  // Stretch non-background contrast and apply light gamma curve so facial features pop crisply
  const pixels = Array.from(data);
  const fgValues = pixels.filter((v) => v < 232);
  const minV = fgValues.length ? Math.min(...fgValues) : 0;
  const maxV = fgValues.length ? Math.max(...fgValues) : 231;
  const span = Math.max(40, maxV - minV);

  return pixels.map((lum) => {
    if (lum >= 232) return -1; // plain background -> empty square
    const norm = Math.pow(Math.max(0, Math.min(1, (lum - minV) / span)), 0.68);
    // darkness: 0 = lightest skin highlight, 6 = darkest hair/eyes/glasses
    return Math.min(6, Math.max(0, Math.round((1 - norm) * 6)));
  });
}

function wrapText(text, maxChars) {
  const words = text.split(/\s+/).filter(Boolean);
  const lines = [];
  let current = '';
  for (const word of words) {
    if (!current) {
      current = word;
    } else if (current.length + 1 + word.length <= maxChars) {
      current += ` ${word}`;
    } else {
      lines.push(current);
      current = word;
    }
  }
  if (current) lines.push(current);
  return lines;
}

function shortHash(text) {
  return crypto.createHash('sha1').update(text).digest('hex').slice(0, 7);
}

function formatDateRange(start, end) {
  if (!start || !end) return 'No active streak';
  const fmt = (iso) => {
    const [y, m, d] = iso.split('-').map(Number);
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    return `${months[m - 1]} ${d}, ${y}`;
  };
  return start === end ? fmt(start) : `${fmt(start)} – ${fmt(end)}`;
}

async function embedFonts(fontRegularBuf, fontBoldBuf, svgBody) {
  // Strip XML tags and collect visible characters used in this card
  const textOnly = svgBody
    .replace(/<style[\s\S]*?<\/style>/g, '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'");

  const chars = [...new Set([...textOnly, ' ', '0', '1', '2', '3', '4', '5', '6', '7', '8', '9', '%', '.'])].join('');
  const [subReg, subBold] = await Promise.all([
    subsetFont(fontRegularBuf, chars, { targetFormat: 'woff2' }),
    subsetFont(fontBoldBuf, chars, { targetFormat: 'woff2' }),
  ]);

  return `
    @font-face {
      font-family: 'JetBrains Mono';
      font-style: normal;
      font-weight: 400;
      src: url(data:font/woff2;base64,${subReg.toString('base64')}) format('woff2');
    }
    @font-face {
      font-family: 'JetBrains Mono';
      font-style: normal;
      font-weight: 700;
      src: url(data:font/woff2;base64,${subBold.toString('base64')}) format('woff2');
    }
  `;
}

function baseCardShell(width, height, palette, extraCss, body) {
  return {
    width,
    height,
    css: `
      text { font-family: 'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, monospace; }
      .sq-pop {
        transform-box: fill-box;
        transform-origin: center;
        animation: sqPop ${LOOP_SECONDS}s cubic-bezier(0.22, 1, 0.36, 1) infinite both;
      }
      .fade-in {
        animation: fadeSeq ${LOOP_SECONDS}s ease-out infinite both;
      }
      @keyframes sqPop {
        0% { opacity: 0; transform: scale(0.15); }
        5% { opacity: 1; transform: scale(1.08); }
        8%, 85% { opacity: 1; transform: scale(1); }
        93%, 100% { opacity: 0; transform: scale(0.15); }
      }
      @keyframes fadeSeq {
        0% { opacity: 0; transform: translateY(4px); }
        6%, 85% { opacity: 1; transform: translateY(0); }
        93%, 100% { opacity: 0; transform: translateY(3px); }
      }
      @media (prefers-reduced-motion: reduce) {
        *, *::before, *::after {
          animation: none !important;
          transition: none !important;
        }
      }
      ${extraCss}
    `,
    body: `
      <rect x="0.75" y="0.75" width="${width - 1.5}" height="${height - 1.5}" rx="16" fill="${palette.card}" stroke="${palette.border}" stroke-width="1.5"/>
      ${body}
    `,
  };
}

function sampleBadge(x, y, palette) {
  return `
    <g transform="translate(${x}, ${y})">
      <rect width="102" height="22" rx="6" fill="${palette.chipBg}" stroke="${palette.chipBorder}" stroke-width="1"/>
      <rect x="8" y="7" width="8" height="8" rx="2" fill="${palette.accent}"/>
      <text x="22" y="15" font-size="10.5" font-weight="700" fill="${palette.secondary}">Sample data</text>
    </g>
  `;
}

function cardHeaderBar(title, subtitle, width, palette, showSample = false) {
  const badge = showSample ? sampleBadge(width - 128, 22, palette) : '';
  const titleX = 52;
  const cmdX = titleX + title.length * 11.4 + 18;
  return `
    <g class="fade-in" style="animation-delay: 0.05s">
      <rect x="30" y="25" width="13" height="13" rx="3" fill="${palette.accent}"/>
      <text x="${titleX}" y="38" font-size="18.5" font-weight="700" fill="${palette.text}">${escapeXml(title)}</text>
      ${subtitle ? `<text x="${cmdX}" y="38" font-size="15.5" fill="${palette.secondary}">${escapeXml(subtitle)}</text>` : ''}
      ${badge}
    </g>
  `;
}

// 1. HEADER CARD (1280 x 420)
function renderHeaderCard(config, palette, avatarPixels) {
  const W = 1280;
  const H = 420;
  const shades = buildAvatarShades(palette);

  // Left: 40x40 avatar square grid (340x340 at x=42, y=40)
  const avatarX = 42;
  const avatarY = 40;
  const cellPitch = 8.5;
  const cellSize = 7;
  const avatarRects = [];

  for (let row = 0; row < 40; row += 1) {
    for (let col = 0; col < 40; col += 1) {
      const shadeIdx = avatarPixels[row * 40 + col];
      const x = (avatarX + col * cellPitch).toFixed(1);
      const y = (avatarY + row * cellPitch).toFixed(1);
      const delay = ((row + col) * 0.018).toFixed(2);
      if (shadeIdx < 0) {
        const bgOpacity = palette.isDark ? 0.58 : 0.72;
        avatarRects.push(
          `<rect class="sq-pop" x="${x}" y="${y}" width="${cellSize}" height="${cellSize}" rx="1.6" fill="${palette.empty}" opacity="${bgOpacity}" style="animation-delay:${delay}s"/>`,
        );
      } else {
        // Flip shade mapping in dark mode so hair/features and skin retain strong contrast
        const mappedIdx = palette.isDark ? 6 - shadeIdx : shadeIdx;
        avatarRects.push(
          `<rect class="sq-pop" x="${x}" y="${y}" width="${cellSize}" height="${cellSize}" rx="1.6" fill="${shades[mappedIdx]}" style="animation-delay:${delay}s"/>`,
        );
      }
    }
  }

  // Right: Chunky 6x9 (default) or 5x7 Pixel Name Grid
  const rawName = (config.shortName || config.username || 'DEV').toUpperCase().slice(0, 8);
  const use5x7 = config.nameStyle === '5x7';
  const fontMap = use5x7 ? PIXEL_FONT_5X7 : PIXEL_FONT_6X9;
  const charW = use5x7 ? 5 : 6;
  const charH = use5x7 ? 7 : 9;
  const letterCols = rawName.length * charW + Math.max(0, rawName.length - 1);
  const padCols = 1;
  const totalCols = letterCols + padCols * 2;
  const totalRows = charH + 2;
  const nameMatrix = Array.from({ length: totalRows }, () => Array(totalCols).fill(false));

  for (let idx = 0; idx < rawName.length; idx += 1) {
    const glyph = fontMap[rawName[idx]] ?? fontMap[' '];
    const startCol = padCols + idx * (charW + 1);
    for (let r = 0; r < charH; r += 1) {
      for (let c = 0; c < charW; c += 1) {
        if (glyph[r][c] === '1') {
          nameMatrix[r + 1][startCol + c] = true;
        }
      }
    }
  }

  const gridOriginX = 434;
  const gridOriginY = 40;
  const availWidth = W - gridOriginX - 40;
  const pitch = Math.min(20, Math.floor(availWidth / totalCols));
  const sqSize = Math.max(10, pitch - 3);
  const rng = seededRandom(`header-name-${rawName}`);
  const nameSquares = [];
  const restingNameColor = palette.squares[3];

  for (let r = 0; r < totalRows; r += 1) {
    for (let c = 0; c < totalCols; c += 1) {
      const x = gridOriginX + c * pitch;
      const y = gridOriginY + r * pitch;
      const isLetter = nameMatrix[r][c];
      const randomLevel = rng() < 0.45 ? 0 : Math.floor(rng() * 4) + 1;
      const delay = (0.15 + c * 0.028 + r * 0.012).toFixed(2);
      const sweepDelay = (0.9 + c * 0.024).toFixed(2);

      nameSquares.push(
        `<rect class="name-rand" x="${x}" y="${y}" width="${sqSize}" height="${sqSize}" rx="2.5" fill="${palette.squares[randomLevel]}" style="animation-delay:${delay}s"/>`,
      );

      if (isLetter) {
        nameSquares.push(
          `<rect class="name-lit" x="${x}" y="${y}" width="${sqSize}" height="${sqSize}" rx="2.5" fill="${restingNameColor}" style="animation-delay:${delay}s"/>`,
        );
        nameSquares.push(
          `<rect class="name-sweep" x="${x}" y="${y}" width="${sqSize}" height="${sqSize}" rx="2.5" fill="${palette.isDark ? '#FBF3EC' : '#FF8E8A'}" style="animation-delay:${sweepDelay}s"/>`,
        );
      } else {
        nameSquares.push(
          `<rect class="name-empty" x="${x}" y="${y}" width="${sqSize}" height="${sqSize}" rx="2.5" fill="${palette.empty}" style="animation-delay:${delay}s"/>`,
        );
      }
    }
  }

  const infoY = gridOriginY + totalRows * pitch + 54;

  const extraCss = `
    .name-rand {
      opacity: 0;
      animation: nameRand ${LOOP_SECONDS}s ease-in-out infinite both;
    }
    .name-empty {
      opacity: 0.56;
      animation: nameEmpty ${LOOP_SECONDS}s ease-out infinite both;
    }
    .name-lit {
      transform-box: fill-box;
      transform-origin: center;
      animation: nameLit ${LOOP_SECONDS}s cubic-bezier(0.22, 1, 0.36, 1) infinite both;
    }
    .name-sweep {
      opacity: 0;
      animation: nameSweep ${LOOP_SECONDS}s ease-in-out infinite both;
    }
    @keyframes nameRand {
      0%, 4% { opacity: 0.9; }
      10%, 86% { opacity: 0; }
      94%, 100% { opacity: 0.9; }
    }
    @keyframes nameEmpty {
      0%, 4% { opacity: 0; }
      10%, 86% { opacity: 0.56; }
      94%, 100% { opacity: 0; }
    }
    @keyframes nameLit {
      0%, 5% { opacity: 0; transform: scale(0.3); }
      11% { opacity: 1; transform: scale(1.1); }
      14%, 86% { opacity: 1; transform: scale(1); }
      94%, 100% { opacity: 0; transform: scale(0.3); }
    }
    @keyframes nameSweep {
      0%, 16% { opacity: 0; }
      22% { opacity: 0.55; }
      30%, 100% { opacity: 0; }
    }
    @media (prefers-reduced-motion: reduce) {
      .name-rand, .name-sweep { opacity: 0 !important; }
      .name-empty { opacity: 0.56 !important; }
      .name-lit { opacity: 1 !important; transform: scale(1) !important; }
    }
  `;

  const body = `
    <g>
      ${avatarRects.join('\n      ')}
    </g>
    <g>
      ${nameSquares.join('\n      ')}
    </g>
    <g class="fade-in" style="animation-delay: 0.85s">
      <text x="${gridOriginX}" y="${infoY}" font-size="22.5" font-weight="700" fill="${palette.text}">${escapeXml(config.role || '')}</text>
      <g transform="translate(${gridOriginX}, ${infoY + 24})">
        <rect width="12" height="12" rx="3" y="3" fill="${palette.accent}"/>
        <text x="20" y="14.5" font-size="17.5" fill="${palette.secondary}">${escapeXml(config.location)} · @${escapeXml(config.username)}</text>
      </g>
    </g>
  `;

  return baseCardShell(W, H, palette, extraCss, body);
}

// 2. ABOUT CARD (1280 x 336)
function renderAboutCard(config, palette) {
  const W = 1280;
  const rows = config.about ?? [];
  const rowGap = 58;
  const startY = 86;
  const H = Math.max(270, startY + rows.length * rowGap + 24);
  const lineTop = startY + 8;
  const lineBottom = startY + (rows.length - 1) * rowGap + 8;
  const lineLen = Math.max(10, lineBottom - lineTop);

  const extraCss = `
    .branch-line {
      stroke-dasharray: ${lineLen};
      stroke-dashoffset: 0;
      animation: branchDraw ${LOOP_SECONDS}s ease-out infinite both;
    }
    @keyframes branchDraw {
      0% { stroke-dashoffset: ${lineLen}; opacity: 0.4; }
      18%, 86% { stroke-dashoffset: 0; opacity: 1; }
      94%, 100% { stroke-dashoffset: ${lineLen}; opacity: 0.3; }
    }
  `;

  const rowsSvg = rows
    .map((item, idx) => {
      const y = startY + idx * rowGap;
      const delay = (0.2 + idx * 0.28).toFixed(2);
      const hash = shortHash(`${item.date}:${item.message}`);
      const isHead = idx === 0;
      const msgX = isHead ? 326 : 168;
      const node = isHead
        ? `<rect class="sq-pop" x="49" y="${y + 1}" width="14" height="14" rx="3.5" fill="${palette.card}" stroke="${palette.accent}" stroke-width="2.5" style="animation-delay:${delay}s"/>`
        : `<rect class="sq-pop" x="49" y="${y + 1}" width="14" height="14" rx="3.5" fill="${palette.accent}" style="animation-delay:${delay}s"/>`;
      return `
        <g>
          ${node}
          <g class="fade-in" style="animation-delay:${delay}s">
            <text x="82" y="${y + 14}" font-size="17" fill="${palette.secondary}">${hash}</text>
            ${
              isHead
                ? `<text x="166" y="${y + 14}" font-size="17" font-weight="700" fill="${palette.accent}">(HEAD -&gt; main)</text>`
                : ''
            }
            <text x="${msgX}" y="${y + 14}" font-size="18.5" fill="${palette.text}">${escapeXml(item.message)}</text>
            <text x="${W - 34}" y="${y + 14}" text-anchor="end" font-size="16" fill="${palette.secondary}">${escapeXml(item.date)}</text>
          </g>
        </g>
      `;
    })
    .join('\n');

  const body = `
    ${cardHeaderBar('about', 'git log --graph', W, palette)}
    <line class="branch-line" x1="56" y1="${lineTop}" x2="56" y2="${lineBottom}" stroke="${palette.accent}" stroke-width="2.5" stroke-linecap="round"/>
    ${rowsSvg}
  `;

  return baseCardShell(W, H, palette, extraCss, body);
}

// 3. STACK CARD (1280 x 374)
function renderStackCard(config, palette) {
  const W = 1280;
  const tools = (config.stack ?? []).slice(0, 16);
  const cols = 8;
  const rows = Math.ceil(tools.length / cols);
  const tileW = 136;
  const tileH = 120;
  const gap = 14;
  const marginX = (W - (cols * tileW + (cols - 1) * gap)) / 2;
  const startY = 76;
  const H = startY + rows * tileH + (rows - 1) * gap + 28;

  const extraCss = `
    .tile-flip {
      transform-box: fill-box;
      transform-origin: center;
      animation: tileFlip ${LOOP_SECONDS}s cubic-bezier(0.22, 1, 0.36, 1) infinite both;
    }
    @keyframes tileFlip {
      0% { opacity: 0; transform: perspective(500px) rotateY(88deg) scale(0.85); }
      7%, 85% { opacity: 1; transform: perspective(500px) rotateY(0deg) scale(1); }
      93%, 100% { opacity: 0; transform: perspective(500px) rotateY(-88deg) scale(0.85); }
    }
  `;

  const tilesSvg = tools
    .map((tool, idx) => {
      const r = Math.floor(idx / cols);
      const c = idx % cols;
      const x = marginX + c * (tileW + gap);
      const y = startY + r * (tileH + gap);
      const delay = (0.12 + idx * 0.08).toFixed(2);
      return `
        <g class="tile-flip" style="animation-delay:${delay}s">
          <rect x="${x}" y="${y}" width="${tileW}" height="${tileH}" rx="12" fill="${palette.chipBg}" stroke="${palette.border}" stroke-width="1.2"/>
          ${renderIconSvg(tool.icon || tool.name, x + tileW / 2 - 20, y + 22, 40, palette)}
          <text x="${x + tileW / 2}" y="${y + 95}" text-anchor="middle" font-size="15.5" font-weight="700" fill="${palette.text}">${escapeXml(tool.name)}</text>
        </g>
      `;
    })
    .join('\n');

  const body = `
    ${cardHeaderBar('stack', `ls ~/stack | wc -l  ${tools.length}`, W, palette)}
    ${tilesSvg}
  `;

  return baseCardShell(W, H, palette, extraCss, body);
}

// 4. STATS CARD (630 x 390)
function renderStatsCard(data, palette) {
  const W = 630;
  const H = 390;
  const stats = data.stats;
  const metrics = [
    { label: 'Commits', value: stats.commits },
    { label: 'PRs', value: stats.pullRequests },
    { label: 'Issues', value: stats.issues },
    { label: 'Stars', value: stats.stars },
    { label: 'Repos', value: stats.repos },
  ];

  const maxBlocks = 10;
  const colW = 88;
  const colGap = 26;
  const startX = (W - (metrics.length * colW + (metrics.length - 1) * colGap)) / 2;
  const baseBottomY = 330;
  const blockH = 16;
  const blockGap = 4;

  const extraCss = `
    .block-drop {
      transform-box: fill-box;
      transform-origin: center;
      animation: blockDrop ${LOOP_SECONDS}s cubic-bezier(0.22, 1, 0.36, 1) infinite both;
    }
    @keyframes blockDrop {
      0% { opacity: 0; transform: translateY(-22px) scale(0.9); }
      6%, 85% { opacity: 1; transform: translateY(0) scale(1); }
      93%, 100% { opacity: 0; transform: translateY(-10px) scale(0.9); }
    }
  `;

  const columnsSvg = metrics
    .map((m, colIdx) => {
      const x = startX + colIdx * (colW + colGap);
      const count =
        m.value <= 0
          ? 1
          : Math.min(maxBlocks, Math.max(2, Math.round((Math.log10(m.value + 1) / 3.0) * maxBlocks)));

      const blocks = [];
      for (let b = 0; b < maxBlocks; b += 1) {
        const y = baseBottomY - (b + 1) * (blockH + blockGap);
        if (b < count) {
          const shadeIdx = m.value <= 0 ? 0 : Math.min(4, Math.floor((b / maxBlocks) * 3) + 2);
          const delay = (0.15 + colIdx * 0.14 + b * 0.08).toFixed(2);
          blocks.push(
            `<rect class="block-drop" x="${x + 12}" y="${y}" width="64" height="${blockH}" rx="4" fill="${palette.squares[shadeIdx]}" style="animation-delay:${delay}s"/>`,
          );
        } else {
          blocks.push(
            `<rect x="${x + 12}" y="${y}" width="64" height="${blockH}" rx="4" fill="${palette.empty}" opacity="0.28"/>`,
          );
        }
      }

      const topY = baseBottomY - count * (blockH + blockGap) - 12;
      const valDelay = (0.25 + colIdx * 0.14 + count * 0.08).toFixed(2);
      return `
        <g>
          ${blocks.join('\n          ')}
          <text class="fade-in" x="${x + colW / 2}" y="${topY}" text-anchor="middle" font-size="22" font-weight="700" fill="${palette.text}" style="animation-delay:${valDelay}s">${m.value}</text>
          <text x="${x + colW / 2}" y="${baseBottomY + 26}" text-anchor="middle" font-size="16" font-weight="700" fill="${palette.secondary}">${m.label}</text>
        </g>
      `;
    })
    .join('\n');

  const body = `
    ${cardHeaderBar('stats', `${stats.followers} ${stats.followers === 1 ? 'follower' : 'followers'}`, W, palette, Boolean(data.isSample))}
    ${columnsSvg}
  `;

  return baseCardShell(W, H, palette, extraCss, body);
}

// 5. LANGUAGES CARD (630 x 380)
function allocate100Squares(languages) {
  if (!languages.length) {
    return [{ name: 'None', percentage: 100, count: 100 }];
  }
  const top = languages.slice(0, 4);
  const restPct = languages.slice(4).reduce((s, l) => s + l.percentage, 0);
  const items = top.map((l) => ({ name: l.name, percentage: l.percentage }));
  if (restPct > 0.5) {
    items.push({ name: 'Other', percentage: restPct });
  }

  const totalPct = items.reduce((s, l) => s + l.percentage, 0) || 100;
  const exact = items.map((l) => (l.percentage / totalPct) * 100);
  const floored = exact.map((v) => Math.floor(v));
  let remainder = 100 - floored.reduce((s, v) => s + v, 0);

  const order = exact
    .map((v, i) => ({ i, frac: v - floored[i] }))
    .sort((a, b) => b.frac - a.frac);

  for (let k = 0; k < remainder; k += 1) {
    floored[order[k % order.length].i] += 1;
  }

  return items.map((item, i) => ({
    ...item,
    count: floored[i],
  }));
}

function renderLanguagesCard(data, palette) {
  const W = 630;
  const H = 390;
  const allocated = allocate100Squares(data.languages ?? []);

  // Distinct shades from the red palette per rank
  const rankColors = palette.isDark
    ? [palette.squares[4], palette.squares[3], palette.squares[2], palette.squares[1], mixHex(palette.squares[1], palette.card, 0.35)]
    : [palette.squares[4], palette.squares[3], palette.squares[2], palette.squares[1], mixHex(palette.border, palette.card, 0.2)];

  const gridCells = [];
  for (let i = 0; i < allocated.length; i += 1) {
    for (let k = 0; k < allocated[i].count; k += 1) {
      gridCells.push(rankColors[i % rankColors.length]);
    }
  }
  while (gridCells.length < 100) gridCells.push(palette.empty);

  const gridX = 34;
  const gridY = 88;
  const pitch = 25;
  const sq = 21;

  const rectsSvg = gridCells
    .slice(0, 100)
    .map((fill, idx) => {
      const r = Math.floor(idx / 10);
      const c = idx % 10;
      const x = gridX + c * pitch;
      const y = gridY + r * pitch;
      const delay = (0.12 + idx * 0.018).toFixed(2);
      return `<rect class="sq-pop" x="${x}" y="${y}" width="${sq}" height="${sq}" rx="4" fill="${fill}" style="animation-delay:${delay}s"/>`;
    })
    .join('\n');

  const legendX = 310;
  const legendY = 98;
  const legendSvg = allocated
    .map((item, idx) => {
      const y = legendY + idx * 48;
      const color = rankColors[idx % rankColors.length];
      const delay = (0.25 + idx * 0.16).toFixed(2);
      return `
        <g class="fade-in" style="animation-delay:${delay}s">
          <rect x="${legendX}" y="${y}" width="18" height="18" rx="4" fill="${color}"/>
          <text x="${legendX + 28}" y="${y + 15}" font-size="18.5" font-weight="700" fill="${palette.text}">${escapeXml(item.name)}</text>
          <text x="${W - 34}" y="${y + 15}" text-anchor="end" font-size="17" font-weight="700" fill="${palette.secondary}">${item.percentage.toFixed(1)}%</text>
          <rect x="${legendX + 28}" y="${y + 27}" width="${W - 34 - (legendX + 28)}" height="5" rx="2.5" fill="${palette.empty}" opacity="0.45"/>
          <rect x="${legendX + 28}" y="${y + 27}" width="${Math.max(5, ((W - 34 - (legendX + 28)) * item.count) / 100).toFixed(1)}" height="5" rx="2.5" fill="${color}"/>
        </g>
      `;
    })
    .join('\n');

  const body = `
    ${cardHeaderBar('languages', '100 squares · 1% each', W, palette, Boolean(data.isSample))}
    ${rectsSvg}
    ${legendSvg}
  `;

  return baseCardShell(W, H, palette, '', body);
}

// 6. STREAK CARD (1280 x 342)
function renderStreakCard(data, palette) {
  const W = 1280;
  const H = 342;
  const weeks = (data.calendar?.weeks ?? []).slice(-53);
  const streak = data.streak ?? {};
  const longestStart = streak.longestStart;
  const longestEnd = streak.longestEnd;

  const levelMap = {
    NONE: 0,
    FIRST_QUARTILE: 1,
    SECOND_QUARTILE: 2,
    THIRD_QUARTILE: 3,
    FOURTH_QUARTILE: 4,
  };

  const graphX = 34;
  const graphY = 108;
  const pitch = 15.5;
  const sq = 12;
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const monthLabels = [];
  let lastMonth = -1;

  const dayRects = [];
  let streakStep = 0;

  weeks.forEach((week, wIdx) => {
    const days = week.contributionDays ?? [];
    if (days.length > 0) {
      const m = Number(days[0].date.slice(5, 7)) - 1;
      if (m !== lastMonth && wIdx < weeks.length - 2) {
        lastMonth = m;
        monthLabels.push(
          `<text x="${graphX + wIdx * pitch}" y="${graphY - 12}" font-size="13.5" fill="${palette.secondary}">${months[m]}</text>`,
        );
      }
    }

    for (const day of days) {
      const x = graphX + wIdx * pitch;
      const y = graphY + day.weekday * pitch;
      const lvl = levelMap[day.contributionLevel] ?? (day.contributionCount > 0 ? 2 : 0);
      const inLongest =
        longestStart &&
        longestEnd &&
        day.date >= longestStart &&
        day.date <= longestEnd &&
        day.contributionCount > 0;

      const baseDelay = (0.08 + wIdx * 0.018 + day.weekday * 0.01).toFixed(2);
      dayRects.push(
        `<rect class="sq-pop" x="${x}" y="${y}" width="${sq}" height="${sq}" rx="2.5" fill="${palette.squares[lvl]}" style="animation-delay:${baseDelay}s"/>`,
      );

      if (inLongest) {
        const sDelay = (1.15 + streakStep * 0.06).toFixed(2);
        streakStep += 1;
        dayRects.push(
          `<rect class="streak-lit" x="${x - 0.5}" y="${y - 0.5}" width="${sq + 1}" height="${sq + 1}" rx="2.8" fill="${palette.accentStrong}" stroke="${palette.text}" stroke-width="1" style="animation-delay:${sDelay}s"/>`,
        );
      }
    }
  });

  const panelX = 884;
  const panelW = W - panelX - 32;
  const statBoxes = [
    {
      title: 'Total Contributions',
      value: String(streak.totalContributions ?? data.calendar?.totalContributions ?? 0),
      sub: 'Last 12 months',
      highlight: false,
    },
    {
      title: 'Current Streak',
      value: `${streak.currentStreak ?? 0} ${(streak.currentStreak ?? 0) === 1 ? 'day' : 'days'}`,
      sub: formatDateRange(streak.currentStart, streak.currentEnd),
      highlight: false,
    },
    {
      title: 'Longest Streak',
      value: `${streak.longestStreak ?? 0} ${(streak.longestStreak ?? 0) === 1 ? 'day' : 'days'}`,
      sub: formatDateRange(streak.longestStart, streak.longestEnd),
      highlight: true,
    },
  ];

  const extraCss = `
    .streak-lit {
      transform-box: fill-box;
      transform-origin: center;
      animation: streakLit ${LOOP_SECONDS}s cubic-bezier(0.22, 1, 0.36, 1) infinite both;
    }
    @keyframes streakLit {
      0%, 6% { opacity: 0; transform: scale(0.4); }
      11% { opacity: 1; transform: scale(1.25); }
      15%, 86% { opacity: 1; transform: scale(1); }
      93%, 100% { opacity: 0; transform: scale(0.4); }
    }
    @media (prefers-reduced-motion: reduce) {
      .streak-lit { opacity: 1 !important; transform: scale(1) !important; }
    }
  `;

  const panelsSvg = statBoxes
    .map((box, idx) => {
      const y = 76 + idx * 80;
      const delay = (0.35 + idx * 0.22).toFixed(2);
      return `
        <g class="fade-in" style="animation-delay:${delay}s">
          <rect x="${panelX}" y="${y}" width="${panelW}" height="70" rx="10" fill="${palette.chipBg}" stroke="${box.highlight ? palette.accent : palette.border}" stroke-width="${box.highlight ? 1.5 : 1}"/>
          <text x="${panelX + 16}" y="${y + 24}" font-size="14" font-weight="700" fill="${box.highlight ? palette.accent : palette.secondary}">${escapeXml(box.title)}</text>
          <text x="${panelX + 16}" y="${y + 52}" font-size="22.5" font-weight="700" fill="${palette.text}">${escapeXml(box.value)}</text>
          <text x="${panelX + panelW - 14}" y="${y + 50}" text-anchor="end" font-size="13" fill="${palette.secondary}">${escapeXml(box.sub)}</text>
        </g>
      `;
    })
    .join('\n');

  const legendY = graphY + 7 * pitch + 28;
  const legendSvg = `
    <g class="fade-in" style="animation-delay:0.4s">
      <text x="${graphX}" y="${legendY}" font-size="14" fill="${palette.secondary}">Less</text>
      ${palette.squares
        .map(
          (c, i) =>
            `<rect x="${graphX + 42 + i * 17}" y="${legendY - 12}" width="13" height="13" rx="2.5" fill="${c}"/>`,
        )
        .join('')}
      <text x="${graphX + 132}" y="${legendY}" font-size="14" fill="${palette.secondary}">More</text>
      <rect x="${graphX + 194}" y="${legendY - 12}" width="13" height="13" rx="2.5" fill="${palette.accentStrong}" stroke="${palette.text}" stroke-width="1"/>
      <text x="${graphX + 214}" y="${legendY}" font-size="14" fill="${palette.text}">Longest streak</text>
    </g>
  `;

  const body = `
    ${cardHeaderBar('streak', '53 weeks', W, palette, Boolean(data.isSample))}
    ${monthLabels.join('\n    ')}
    ${dayRects.join('\n    ')}
    ${legendSvg}
    ${panelsSvg}
  `;

  return baseCardShell(W, H, palette, extraCss, body);
}

// 7A. PROJECTS HEADING CARD (1280 x 86)
function renderProjectsHeadingCard(config, palette) {
  const W = 1280;
  const H = 86;
  const squares = Array.from({ length: 8 }, (_, i) => {
    const x = W - 32 - (8 - i) * 16;
    const delay = (0.1 + i * 0.08).toFixed(2);
    return `<rect class="sq-pop" x="${x}" y="36" width="12" height="12" rx="2.5" fill="${palette.squares[(i % 4) + 1]}" style="animation-delay:${delay}s"/>`;
  }).join('');

  const body = `
    <g class="fade-in" style="animation-delay:0.05s">
      <rect x="30" y="34" width="13" height="13" rx="3" fill="${palette.accent}"/>
      <text x="52" y="47" font-size="18.5" font-weight="700" fill="${palette.text}">projects</text>
      <text x="160" y="47" font-size="15.5" fill="${palette.secondary}">ls ~/projects (${(config.projects ?? []).length})</text>
    </g>
    ${squares}
  `;
  return baseCardShell(W, H, palette, '', body);
}

// 7B. PROJECT CARD (630 x 244)
function renderProjectCard(project, index, palette) {
  const W = 630;
  const H = 244;
  const descLines = wrapText(project.description || '', 44).slice(0, 3);
  const accentRow = Array.from({ length: 5 }, (_, i) => {
    const delay = (0.1 + index * 0.1 + i * 0.06).toFixed(2);
    return `<rect class="sq-pop" x="${W - 28 - (5 - i) * 14}" y="29" width="10" height="10" rx="2.5" fill="${palette.squares[(i + index) % 4 + 1]}" style="animation-delay:${delay}s"/>`;
  }).join('');

  let tagX = 166;
  const tagsSvg = (project.tags ?? [])
    .slice(0, 3)
    .map((tag, tIdx) => {
      const tagW = tag.length * 9 + 20;
      const x = tagX;
      tagX += tagW + 8;
      const delay = (0.28 + tIdx * 0.08).toFixed(2);
      return `
        <g class="fade-in" style="animation-delay:${delay}s">
          <rect x="${x}" y="186" width="${tagW}" height="28" rx="6" fill="${palette.chipBg}" stroke="${palette.chipBorder}" stroke-width="1"/>
          <text x="${x + tagW / 2}" y="205" text-anchor="middle" font-size="14" font-weight="700" fill="${palette.secondary}">${escapeXml(tag)}</text>
        </g>
      `;
    })
    .join('');

  const body = `
    <g class="fade-in" style="animation-delay:${(0.08 + index * 0.1).toFixed(2)}s">
      <rect x="28" y="27" width="14" height="14" rx="3.5" fill="${palette.accent}"/>
      <text x="52" y="40" font-size="19.5" font-weight="700" fill="${palette.text}">${escapeXml(project.name)}</text>
      <line x1="28" y1="58" x2="${W - 28}" y2="58" stroke="${palette.border}" stroke-width="1"/>
      ${descLines
        .map(
          (line, idx) =>
            `<text x="28" y="${94 + idx * 27}" font-size="17.5" fill="${palette.secondary}">${escapeXml(line)}</text>`,
        )
        .join('\n      ')}
      <rect x="28" y="194" width="13" height="13" rx="3" fill="${palette.accentStrong}"/>
      <text x="49" y="206" font-size="16" font-weight="700" fill="${palette.text}">${escapeXml(project.language)}</text>
      <text x="${W - 28}" y="206" text-anchor="end" font-size="15.5" font-weight="700" fill="${palette.accent}">open -&gt;</text>
    </g>
    ${accentRow}
    ${tagsSvg}
  `;

  return baseCardShell(W, H, palette, '', body);
}

// 8. LINK CARD (302 x 96)
function renderLinkCard(link, index, palette) {
  const W = 302;
  const H = 96;
  const squares = Array.from({ length: 4 }, (_, i) => {
    const x = W - 22 - (4 - i) * 12;
    const delay = (0.1 + index * 0.08 + i * 0.06).toFixed(2);
    return `<rect class="sq-pop" x="${x}" y="26" width="9" height="9" rx="2" fill="${palette.squares[i + 1]}" style="animation-delay:${delay}s"/>`;
  }).join('');

  const sub = (
    link.url.startsWith('mailto:')
      ? link.url.slice(7)
      : link.url.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, '')
  ).slice(0, 21);

  const body = `
    <g class="fade-in" style="animation-delay:${(0.06 + index * 0.08).toFixed(2)}s">
      <rect x="16" y="24" width="48" height="48" rx="10" fill="${palette.chipBg}" stroke="${palette.chipBorder}" stroke-width="1"/>
      ${renderIconSvg(link.icon || link.label, 27, 35, 26, palette)}
      <text x="76" y="45" font-size="19" font-weight="700" fill="${palette.text}">${escapeXml(link.label)}</text>
      <text x="76" y="68" font-size="13.5" fill="${palette.secondary}">${escapeXml(sub)}</text>
    </g>
    ${squares}
  `;

  return baseCardShell(W, H, palette, '', body);
}

// 9. FOOTER CARD (1280 x 164)
function renderFooterCard(config, palette) {
  const W = 1280;
  const H = 164;
  const totalSquares = 44;
  const barX = 32;
  const barY = 70;
  const pitch = (W - 64) / totalSquares;
  const sq = Math.floor(pitch) - 4;

  const progressRects = Array.from({ length: totalSquares }, (_, i) => {
    const x = (barX + i * pitch).toFixed(1);
    const delay = (0.2 + i * 0.04).toFixed(2);
    const shade = i >= totalSquares - 4 ? palette.squares[4] : palette.squares[(i % 3) + 2];
    return `
      <rect x="${x}" y="${barY}" width="${sq}" height="18" rx="3.5" fill="${palette.empty}" opacity="0.45"/>
      <rect class="sq-pop" x="${x}" y="${barY}" width="${sq}" height="18" rx="3.5" fill="${shade}" style="animation-delay:${delay}s"/>
    `;
  }).join('\n');

  const body = `
    <g class="fade-in" style="animation-delay:0.06s">
      <rect x="32" y="28" width="13" height="13" rx="3" fill="${palette.accent}"/>
      <text x="55" y="41" font-size="19" font-weight="700" fill="${palette.text}">$ git push origin main</text>
      <text x="${W - 32}" y="41" text-anchor="end" font-size="15.5" fill="${palette.secondary}">@${escapeXml(config.username)} · auto-updated daily</text>
    </g>
    ${progressRects}
    <g class="fade-in" style="animation-delay:2.05s">
      <rect x="32" y="114" width="12" height="12" rx="3" fill="${palette.accentStrong}"/>
      <text x="52" y="125" font-size="17.5" font-weight="700" fill="${palette.accent}">Everything up-to-date</text>
      <text x="${W - 32}" y="125" text-anchor="end" font-size="15" fill="${palette.secondary}">[100%] 44/44 squares synced</text>
    </g>
  `;

  return baseCardShell(W, H, palette, '', body);
}

async function finalizeSvg(spec, fontRegularBuf, fontBoldBuf) {
  const fontCss = await embedFonts(fontRegularBuf, fontBoldBuf, spec.body);
  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${spec.width}" height="${spec.height}" viewBox="0 0 ${spec.width} ${spec.height}" role="img">
  <style>${fontCss}${spec.css}</style>
  ${spec.body}
</svg>
`;
}

function pictureTag(name, alt, width) {
  return `<picture>
    <source media="(prefers-color-scheme: dark)" srcset="profile/cards/${name}-dark.svg" />
    <source media="(prefers-color-scheme: light)" srcset="profile/cards/${name}-light.svg" />
    <img alt="${escapeXml(alt)}" src="profile/cards/${name}-dark.svg" width="${width}" />
  </picture>`;
}

function buildReadme(config) {
  const projects = config.projects ?? [];
  const links = config.links ?? [];

  const projectRows = [];
  for (let i = 0; i < projects.length; i += 2) {
    const pair = projects.slice(i, i + 2).map((p, offset) => {
      const idx = i + offset;
      return `<a href="${escapeXml(p.url)}">${pictureTag(`project-${idx}`, `${p.name} — ${p.description}`, '49%')}</a>`;
    });
    projectRows.push(`<p align="center">\n  ${pair.join('\n  ')}\n</p>`);
  }

  const linkItems = links.map(
    (link, idx) =>
      `<a href="${escapeXml(link.url)}">${pictureTag(`link-${idx}`, `${link.label} — ${config.username}`, '23%')}</a>`,
  );

  return `<!-- Auto-generated by profile/render.mjs — edit profile/config.json instead -->
<p align="center">
  ${pictureTag('header', `${config.shortName} — ${config.role}`, '100%')}
</p>

<p align="center">
  ${pictureTag('about', `About ${config.shortName}`, '100%')}
</p>

<p align="center">
  ${pictureTag('stack', `Tech stack of ${config.shortName}`, '100%')}
</p>

<p align="center">
  ${pictureTag('stats', `GitHub stats for @${config.username}`, '49%')}
  ${pictureTag('languages', `Top programming languages for @${config.username}`, '49%')}
</p>

<p align="center">
  ${pictureTag('streak', `Contribution calendar and streak for @${config.username}`, '100%')}
</p>

<p align="center">
  ${pictureTag('projects-heading', 'Featured Projects', '100%')}
</p>

${projectRows.join('\n\n')}

<p align="center">
  ${linkItems.join('\n  ')}
</p>

<p align="center">
  ${pictureTag('footer', `git push origin main — @${config.username}`, '100%')}
</p>
`;
}

async function main() {
  const config = JSON.parse(await fs.readFile(CONFIG_PATH, 'utf8'));
  let data;
  try {
    data = JSON.parse(await fs.readFile(DATA_PATH, 'utf8'));
    data.isSample = false;
  } catch {
    data = buildSampleData(config.username);
  }

  const [fontRegularBuf, fontBoldBuf, avatarPixels] = await Promise.all([
    fs.readFile(FONT_REGULAR_PATH),
    fs.readFile(FONT_BOLD_PATH),
    sampleAvatarGrid(config),
  ]);

  await fs.mkdir(CARDS_DIR, { recursive: true });

  const cardGenerators = [
    ['header', (p) => renderHeaderCard(config, p, avatarPixels)],
    ['about', (p) => renderAboutCard(config, p)],
    ['stack', (p) => renderStackCard(config, p)],
    ['stats', (p) => renderStatsCard(data, p)],
    ['languages', (p) => renderLanguagesCard(data, p)],
    ['streak', (p) => renderStreakCard(data, p)],
    ['projects-heading', (p) => renderProjectsHeadingCard(config, p)],
    ...(config.projects ?? []).map((proj, idx) => [
      `project-${idx}`,
      (p) => renderProjectCard(proj, idx, p),
    ]),
    ...(config.links ?? []).map((link, idx) => [
      `link-${idx}`,
      (p) => renderLinkCard(link, idx, p),
    ]),
    ['footer', (p) => renderFooterCard(config, p)],
  ];

  const writePromises = [];
  for (const theme of ['light', 'dark']) {
    const palette = getPalette(config, theme);
    for (const [name, fn] of cardGenerators) {
      const spec = fn(palette);
      writePromises.push(
        finalizeSvg(spec, fontRegularBuf, fontBoldBuf).then((svg) =>
          fs.writeFile(path.join(CARDS_DIR, `${name}-${theme}.svg`), svg, 'utf8'),
        ),
      );
    }
  }

  await Promise.all(writePromises);
  await fs.writeFile(README_PATH, buildReadme(config), 'utf8');

  console.log(
    `Rendered ${cardGenerators.length * 2} SVG cards (${data.isSample ? 'sample data' : 'live GitHub data'}) and updated README.md`,
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
