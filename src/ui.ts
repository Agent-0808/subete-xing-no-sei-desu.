import { CONFIG } from "./config";
import type { Settings } from "./settings";
import { CUSTOM_THEME_ID, resolveThemeColors, THEME_PRESETS } from "./themes";

export interface UiCallbacks {
  onTogglePlay: () => void;
  onSeek: (timeSec: number) => void;
  onSettingsChange: (settings: Settings, changed: "scroll" | "font" | "theme") => void;
  onToggleFullscreen: () => void;
}

function $<T extends HTMLElement>(id: string): T {
  const element = document.getElementById(id);
  if (!element) throw new Error(`缺少页面元素 #${id}`);
  return element as T;
}

export function formatTime(sec: number): string {
  const safe = Number.isFinite(sec) && sec > 0 ? sec : 0;
  const total = Math.floor(safe);
  const minutes = Math.floor(total / 60);
  const seconds = total % 60;
  return `${minutes}:${seconds.toString().padStart(2, "0")}`;
}

export class Ui {
  private readonly playBtn = $<HTMLButtonElement>("play-btn");
  private readonly timeLabel = $<HTMLSpanElement>("time-label");
  private readonly seek = $<HTMLInputElement>("seek");
  private readonly speed = $<HTMLInputElement>("speed");
  private readonly speedVal = $<HTMLOutputElement>("speed-val");
  private readonly fontScale = $<HTMLInputElement>("font-scale");
  private readonly fontScaleVal = $<HTMLOutputElement>("font-scale-val");
  private readonly weight = $<HTMLInputElement>("weight");
  private readonly weightVal = $<HTMLOutputElement>("weight-val");
  private readonly themeSelect = $<HTMLSelectElement>("theme-select");
  private readonly bgColor = $<HTMLInputElement>("bg-color");
  private readonly fgColor = $<HTMLInputElement>("fg-color");
  private readonly fullscreenBtn = $<HTMLButtonElement>("fullscreen-btn");
  private readonly status = $<HTMLDivElement>("status");
  private readonly callbacks: UiCallbacks;
  private settings: Settings;
  private seeking = false;

  constructor(callbacks: UiCallbacks, settings: Settings) {
    this.callbacks = callbacks;
    this.settings = settings;
    this.setupRanges();
    this.setupThemeSelect();
    this.bindEvents();
    this.syncControls();
  }

  private setupRanges(): void {
    this.speed.min = String(CONFIG.scroll.minCrossDurationSec);
    this.speed.max = String(CONFIG.scroll.maxCrossDurationSec);
    this.speed.step = String(CONFIG.scroll.stepSec);

    this.fontScale.min = String(CONFIG.font.minScale);
    this.fontScale.max = String(CONFIG.font.maxScale);
    this.fontScale.step = String(CONFIG.font.scaleStep);

    this.weight.min = String(CONFIG.font.minWeight);
    this.weight.max = String(CONFIG.font.maxWeight);
    this.weight.step = String(CONFIG.font.weightStep);
  }

  private setupThemeSelect(): void {
    this.themeSelect.replaceChildren();
    for (const preset of THEME_PRESETS) {
      const option = document.createElement("option");
      option.value = preset.id;
      option.textContent = preset.label;
      this.themeSelect.append(option);
    }
    const customOption = document.createElement("option");
    customOption.value = CUSTOM_THEME_ID;
    customOption.textContent = "自定义";
    this.themeSelect.append(customOption);
  }

  private bindEvents(): void {
    this.playBtn.addEventListener("click", () => this.callbacks.onTogglePlay());

    this.seek.addEventListener("input", () => this.callbacks.onSeek(Number(this.seek.value)));
    this.seek.addEventListener("pointerdown", () => {
      this.seeking = true;
    });
    const endSeeking = () => {
      this.seeking = false;
    };
    this.seek.addEventListener("pointerup", endSeeking);
    this.seek.addEventListener("pointercancel", endSeeking);
    this.seek.addEventListener("change", endSeeking);

    this.speed.addEventListener("input", () => {
      this.settings = { ...this.settings, crossDurationSec: Number(this.speed.value) };
      this.speedVal.textContent = `${this.settings.crossDurationSec.toFixed(1)}s`;
      this.callbacks.onSettingsChange(this.settings, "scroll");
    });

    this.fontScale.addEventListener("input", () => {
      this.settings = { ...this.settings, fontScale: Number(this.fontScale.value) };
      this.fontScaleVal.textContent = `${this.settings.fontScale.toFixed(2)}×`;
      this.callbacks.onSettingsChange(this.settings, "font");
    });

    this.weight.addEventListener("input", () => {
      this.settings = { ...this.settings, fontWeight: Number(this.weight.value) };
      this.weightVal.textContent = String(this.settings.fontWeight);
      this.callbacks.onSettingsChange(this.settings, "font");
    });

    this.themeSelect.addEventListener("change", () => {
      this.settings = { ...this.settings, themePresetId: this.themeSelect.value };
      this.syncColorInputs();
      this.callbacks.onSettingsChange(this.settings, "theme");
    });

    const onColorInput = () => {
      this.settings = {
        ...this.settings,
        themePresetId: CUSTOM_THEME_ID,
        customBackground: this.bgColor.value,
        customForeground: this.fgColor.value,
      };
      this.themeSelect.value = CUSTOM_THEME_ID;
      this.callbacks.onSettingsChange(this.settings, "theme");
    };
    this.bgColor.addEventListener("input", onColorInput);
    this.fgColor.addEventListener("input", onColorInput);

    this.fullscreenBtn.addEventListener("click", () => this.callbacks.onToggleFullscreen());
  }

  private syncColorInputs(): void {
    const colors = resolveThemeColors(
      this.settings.themePresetId,
      this.settings.customBackground,
      this.settings.customForeground,
    );
    this.bgColor.value = colors.background.toLowerCase();
    this.fgColor.value = colors.foreground.toLowerCase();
  }

  private syncControls(): void {
    this.speed.value = String(this.settings.crossDurationSec);
    this.speedVal.textContent = `${this.settings.crossDurationSec.toFixed(1)}s`;
    this.fontScale.value = String(this.settings.fontScale);
    this.fontScaleVal.textContent = `${this.settings.fontScale.toFixed(2)}×`;
    this.weight.value = String(this.settings.fontWeight);
    this.weightVal.textContent = String(this.settings.fontWeight);
    this.themeSelect.value = this.settings.themePresetId;
    this.syncColorInputs();
  }

  updatePlayState(playing: boolean, ended: boolean): void {
    const label = playing ? "暂停" : ended ? "重播" : "播放";
    if (this.playBtn.textContent !== label) this.playBtn.textContent = label;
  }

  updateTime(currentSec: number, durationSec: number): void {
    const safeDuration = Number.isFinite(durationSec) && durationSec > 0 ? durationSec : 0;
    if (this.seek.max !== String(safeDuration)) this.seek.max = String(safeDuration);
    if (!this.seeking) {
      const value = String(Math.min(Math.max(currentSec, 0), safeDuration));
      if (this.seek.value !== value) this.seek.value = value;
    }
    const label = `${formatTime(currentSec)} / ${formatTime(safeDuration)}`;
    if (this.timeLabel.textContent !== label) this.timeLabel.textContent = label;
  }

  setStatus(messages: string[]): void {
    this.status.textContent = messages.join("；");
  }

  setFullscreen(active: boolean): void {
    this.fullscreenBtn.textContent = active ? "退出全屏" : "全屏";
  }
}
