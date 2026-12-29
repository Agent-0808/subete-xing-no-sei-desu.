import { CONFIG } from "./config";
import { CUSTOM_THEME_ID, isValidHex, THEME_PRESETS } from "./themes";

export interface Settings {
  crossDurationSec: number;
  fontScale: number;
  fontWeight: number;
  themePresetId: string;
  customBackground: string;
  customForeground: string;
}

export function defaultSettings(): Settings {
  return {
    crossDurationSec: CONFIG.scroll.defaultCrossDurationSec,
    fontScale: CONFIG.font.defaultScale,
    fontWeight: CONFIG.font.defaultWeight,
    themePresetId: CONFIG.theme.defaultPresetId,
    customBackground: "#000000",
    customForeground: "#ffe6b3",
  };
}

const clamp = (value: number, min: number, max: number): number => Math.min(Math.max(value, min), max);

function sanitize(raw: Partial<Settings> | null): Settings {
  const defaults = defaultSettings();
  if (!raw || typeof raw !== "object") return defaults;
  const presetIds = new Set([...THEME_PRESETS.map((preset) => preset.id), CUSTOM_THEME_ID]);
  return {
    crossDurationSec:
      typeof raw.crossDurationSec === "number" && Number.isFinite(raw.crossDurationSec)
        ? clamp(raw.crossDurationSec, CONFIG.scroll.minCrossDurationSec, CONFIG.scroll.maxCrossDurationSec)
        : defaults.crossDurationSec,
    fontScale:
      typeof raw.fontScale === "number" && Number.isFinite(raw.fontScale)
        ? clamp(raw.fontScale, CONFIG.font.minScale, CONFIG.font.maxScale)
        : defaults.fontScale,
    fontWeight:
      typeof raw.fontWeight === "number" && Number.isFinite(raw.fontWeight)
        ? clamp(Math.round(raw.fontWeight), CONFIG.font.minWeight, CONFIG.font.maxWeight)
        : defaults.fontWeight,
    themePresetId:
      typeof raw.themePresetId === "string" && presetIds.has(raw.themePresetId)
        ? raw.themePresetId
        : defaults.themePresetId,
    customBackground:
      typeof raw.customBackground === "string" && isValidHex(raw.customBackground)
        ? raw.customBackground
        : defaults.customBackground,
    customForeground:
      typeof raw.customForeground === "string" && isValidHex(raw.customForeground)
        ? raw.customForeground
        : defaults.customForeground,
  };
}

export function loadSettings(): Settings {
  if (!CONFIG.ui.persistSettings) return defaultSettings();
  try {
    const stored = localStorage.getItem(CONFIG.ui.storageKey);
    return sanitize(stored ? (JSON.parse(stored) as Partial<Settings>) : null);
  } catch {
    return defaultSettings();
  }
}

export function saveSettings(settings: Settings): void {
  if (!CONFIG.ui.persistSettings) return;
  try {
    localStorage.setItem(CONFIG.ui.storageKey, JSON.stringify(settings));
  } catch {
    // 忽略隐私模式等存储失败
  }
}
