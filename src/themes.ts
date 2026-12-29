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
  label: string;
  background: string;
  foreground: string;
}

export const CUSTOM_THEME_ID = "custom";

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

// 游戏内置主题
export const THEME_PRESETS: ThemePreset[] = [
  { id: "white", label: "游戏 · white（默认）", background: "#000000", foreground: "#FFE6B3" },
  { id: "bw", label: "纯黑白", background: "#000000", foreground: "#ffffff" },
  { id: "black", label: "游戏 · black", background: "#FFE6B3", foreground: "#000000" },
  { id: "red", label: "游戏 · red", background: "#FFE6B3", foreground: "#D90000" },
  { id: "red2", label: "游戏 · red2", background: "#FFE6B3", foreground: "#000000" },
  { id: "orange", label: "游戏 · orange", background: "#4D3300", foreground: "#FFB366" },
  { id: "yellow", label: "游戏 · yellow", background: "#262600", foreground: "#FFD900" },
  { id: "yellowgreen", label: "游戏 · yellowgreen", background: "#1A3300", foreground: "#66CC00" },
  { id: "green", label: "游戏 · green", background: "#0D260D", foreground: "#33B333" },
  { id: "infrablue", label: "游戏 · infrablue", background: "#1A1A33", foreground: "#4D4D99" },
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
}
