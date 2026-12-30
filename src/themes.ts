export interface PosPalette {
  noun: string;
  verb: string;
  adj: string;
  linkword: string;
  num: string;
  changeword: string;
}

export interface ThemePreset {
  id: string;
  background: string;
  foreground: string;
  source: "game" | "custom";
}

export const CUSTOM_THEME_ID = "custom";

// 颜色设置专用的外兴语渲染文本（配合 Xingyu 字体 ss01/ss02 显示为外星字）
export const ALIEN_THEME_LABELS: Record<string, string> = {
  white: "white",
  black: "black",
  red2: "red2",
  red: "red",
  orange: "orange",
  yellow: "yellow",
  yellowgreen: "yellowgreen",
  green: "green",
  infrablue: "infrablue",
  bw: "real white",
  x: "x",
  y: "y",
  z: "z",
  w: "w",
  x5: "x5",
  x6: "x6",
  x7: "x7",
  custom: "modify color",
};

// 词性配色参考 SyntaxTint：暗底/亮底两套，供后续按词性着色使用
export const POS_PALETTES: { dark: PosPalette; light: PosPalette } = {
  dark: {
    noun: "#60A5FA",
    verb: "#FB7185",
    adj: "#4ADE80",
    linkword: "#C084FC",
    num: "#22D3EE",
    changeword: "#FBBF24",
  },
  light: {
    noun: "#1D4ED8",
    verb: "#BE123C",
    adj: "#166534",
    linkword: "#7E22CE",
    num: "#155E75",
    changeword: "#92400E",
  },
};

// 游戏内置主题（按游戏内顺序，red2 在 red 左侧）+ 纯黑白 + CustomColor 模组自定义颜色
export const THEME_PRESETS: ThemePreset[] = [
  { id: "white", background: "#000000", foreground: "#FFE6B3", source: "game" },
  { id: "black", background: "#FFE6B3", foreground: "#000000", source: "game" },
  { id: "red2", background: "#FFE6B3", foreground: "#000000", source: "game" },
  { id: "red", background: "#FFE6B3", foreground: "#D90000", source: "game" },
  { id: "orange", background: "#4D3300", foreground: "#FFB366", source: "game" },
  { id: "yellow", background: "#262600", foreground: "#FFD900", source: "game" },
  { id: "yellowgreen", background: "#1A3300", foreground: "#66CC00", source: "game" },
  { id: "green", background: "#0D260D", foreground: "#33B333", source: "game" },
  { id: "infrablue", background: "#1A1A33", foreground: "#4D4D99", source: "game" },
  { id: "bw", background: "#000000", foreground: "#ffffff", source: "custom" },
  { id: "x", background: "#202020", foreground: "#BED2E8", source: "custom" },
  { id: "y", background: "#DDDDDD", foreground: "#000000", source: "custom" },
  { id: "z", background: "#080080", foreground: "#FFFFFF", source: "custom" },
  { id: "w", background: "#171717", foreground: "#FFC912", source: "custom" },
  { id: "x5", background: "#005858", foreground: "#FFFFFF", source: "custom" },
  { id: "x6", background: "#000000", foreground: "#00FF00", source: "custom" },
  { id: "x7", background: "#000000", foreground: "#FF0000", source: "custom" },
];

export function isValidHex(value: string): boolean {
  return /^#[0-9a-f]{6}$/i.test(value.trim());
}

function hexLuminance(hex: string): number {
  const match = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
  if (!match) return 0;
  const value = parseInt(match[1], 16);
  const channels = [(value >> 16) & 255, (value >> 8) & 255, value & 255].map((channel) => {
    const s = channel / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2];
}

// 摩斯电码右侧脉冲的强调色，默认沿用参考视频的红色
const ACCENT_RED = "#ff0002";

function hexToHsl(hex: string): { h: number; s: number; l: number } | null {
  const match = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
  if (!match) return null;
  const value = parseInt(match[1], 16);
  const r = ((value >> 16) & 255) / 255;
  const g = ((value >> 8) & 255) / 255;
  const b = (value & 255) / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  const delta = max - min;
  if (delta === 0) return { h: 0, s: 0, l };
  const s = delta / (1 - Math.abs(2 * l - 1));
  let h: number;
  if (max === r) h = ((g - b) / delta) % 6;
  else if (max === g) h = (b - r) / delta + 2;
  else h = (r - g) / delta + 4;
  h *= 60;
  if (h < 0) h += 360;
  return { h, s, l };
}

/** 文字色本身偏红时（如 red、x7 主题），强调色需换成蓝色，避免与左侧文字色脉冲难以区分 */
function isRedLike(hex: string): boolean {
  const hsl = hexToHsl(hex);
  if (!hsl || hsl.s < 0.5) return false;
  return hsl.h <= 15 || hsl.h >= 345;
}

export function resolveThemeColors(
  presetId: string,
  customBackground: string,
  customForeground: string,
): { background: string; foreground: string } {
  if (presetId === CUSTOM_THEME_ID) {
    return { background: customBackground, foreground: customForeground };
  }
  const preset = THEME_PRESETS.find((item) => item.id === presetId) ?? THEME_PRESETS[0];
  return { background: preset.background, foreground: preset.foreground };
}

export function applyTheme(presetId: string, customBackground: string, customForeground: string): void {
  const { background, foreground } = resolveThemeColors(presetId, customBackground, customForeground);
  const root = document.documentElement;
  root.style.setProperty("--bg", background);
  root.style.setProperty("--fg", foreground);
  const palette = hexLuminance(background) > 0.5 ? POS_PALETTES.light : POS_PALETTES.dark;
  for (const [wordtype, color] of Object.entries(palette)) {
    root.style.setProperty(`--pos-${wordtype}`, color);
  }
  // 强调色：默认红色，红色系文字主题下改用蓝色（与词性调色板的 noun 同值）
  root.style.setProperty("--accent", isRedLike(foreground) ? palette.noun : ACCENT_RED);
}
