import { CONFIG } from "./config";
import { applyTranslations, translate, type Locale, type MessageKey } from "./i18n";
import { defaultSettings, type Settings } from "./settings";
import {
  ALIEN_THEME_LABELS,
  CUSTOM_THEME_ID,
  resolveThemeColors,
  THEME_PRESETS,
} from "./themes";

export type SettingsChangeKind =
  | "scroll"
  | "font"
  | "original"
  | "human"
  | "posColoring"
  | "morse"
  | "theme"
  | "volume"
  | "locale"
  | "reset";

export interface UiCallbacks {
  onTogglePlay: () => void;
  onSeek: (timeSec: number) => void;
  onSettingsChange: (settings: Settings, changed: SettingsChangeKind) => void;
  onToggleFullscreen: () => void;
  onImportSave: (file: File) => void;
  onClearSave: () => void;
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
  private readonly toolbar = $<HTMLElement>("toolbar");
  private readonly settingsPage = $<HTMLElement>("settings-page");
  private readonly settingsFooter = $<HTMLElement>("settings-footer");
  private readonly controls = $<HTMLDivElement>("settings-controls");
  private readonly playBtn = $<HTMLButtonElement>("play-btn");
  private readonly timeLabel = $<HTMLSpanElement>("time-label");
  private readonly seek = $<HTMLInputElement>("seek");
  private readonly volume = $<HTMLInputElement>("volume");
  private readonly volumeVal = $<HTMLOutputElement>("volume-val");
  private readonly muteBtn = $<HTMLButtonElement>("mute-btn");
  private readonly settingsBtn = $<HTMLButtonElement>("settings-btn");
  private readonly backBtn = $<HTMLButtonElement>("back-btn");
  private readonly fullscreenBtn = $<HTMLButtonElement>("fullscreen-btn");
  private readonly status = $<HTMLDivElement>("status");

  private readonly settingsVolume = $<HTMLInputElement>("settings-volume");
  private readonly settingsVolumeVal = $<HTMLOutputElement>("settings-volume-val");
  private readonly settingsSpeed = $<HTMLInputElement>("settings-speed");
  private readonly settingsSpeedVal = $<HTMLOutputElement>("settings-speed-val");
  private readonly fontScale = $<HTMLInputElement>("font-scale");
  private readonly fontScaleVal = $<HTMLOutputElement>("font-scale-val");
  private readonly originalScale = $<HTMLInputElement>("original-scale");
  private readonly originalScaleVal = $<HTMLOutputElement>("original-scale-val");
  private readonly showOriginal = $<HTMLInputElement>("show-original");
  private readonly showHuman = $<HTMLInputElement>("show-human");
  private readonly posColoring = $<HTMLInputElement>("pos-coloring");
  private readonly morse = $<HTMLInputElement>("show-morse");
  private readonly saveGroup = $<HTMLElement>("save-group");
  private readonly saveImportBtn = $<HTMLButtonElement>("save-import-btn");
  private readonly saveFile = $<HTMLInputElement>("save-file");
  private readonly saveClearBtn = $<HTMLButtonElement>("save-clear-btn");
  private readonly saveStatus = $<HTMLSpanElement>("save-status");
  private readonly weight = $<HTMLInputElement>("weight");
  private readonly weightVal = $<HTMLOutputElement>("weight-val");
  private readonly themeChips = $<HTMLDivElement>("theme-chips");
  private readonly bgColor = $<HTMLInputElement>("bg-color");
  private readonly fgColor = $<HTMLInputElement>("fg-color");
  private readonly localeSelect = $<HTMLSelectElement>("locale-select");
  private readonly resetBtn = $<HTMLButtonElement>("reset-btn");
  private readonly settingsDescTitle = $<HTMLHeadingElement>("settings-desc-title");
  private readonly settingsDescText = $<HTMLParagraphElement>("settings-desc-text");

  private readonly callbacks: UiCallbacks;
  private settings: Settings;
  private seeking = false;
  private lastVolume = 1;
  private playingState = false;
  private endedState = false;
  private fullscreenActive = false;
  private activeDescTitle: MessageKey = "descTitleIntro";
  private activeDesc: MessageKey = "descIntro";
  private saveStatusKey: MessageKey = "saveNone";
  private saveStatusParams: Record<string, string | number> | undefined;
  private saveStatusError = false;
  private toolbarHideTimer: number | undefined;
  private touchMode = false;
  private touchShow?: () => void;
  private touchAutoHide?: () => void;

  constructor(callbacks: UiCallbacks, settings: Settings) {
    this.callbacks = callbacks;
    this.settings = settings;
    this.lastVolume = settings.volume > 0 ? settings.volume : 1;
    this.setupRanges();
    this.bindEvents();
    this.setupToolbarAutoHide();
    this.applyLocale();
    this.syncControls();
  }

  private t(key: MessageKey): string {
    return translate(this.settings.locale, key);
  }

  private ts(key: MessageKey): string {
    return translate(this.settings.locale, key);
  }

  private setupRanges(): void {
    this.settingsSpeed.min = String(CONFIG.scroll.minCrossDurationSec);
    this.settingsSpeed.max = String(CONFIG.scroll.maxCrossDurationSec);
    this.settingsSpeed.step = String(CONFIG.scroll.stepSec);

    this.fontScale.min = String(CONFIG.font.minScale);
    this.fontScale.max = String(CONFIG.font.maxScale);
    this.fontScale.step = String(CONFIG.font.scaleStep);

    this.originalScale.min = String(CONFIG.font.minOriginalScale);
    this.originalScale.max = String(CONFIG.font.maxOriginalScale);
    this.originalScale.step = String(CONFIG.font.originalScaleStep);

    this.weight.min = String(CONFIG.font.minWeight);
    this.weight.max = String(CONFIG.font.maxWeight);
    this.weight.step = String(CONFIG.font.weightStep);

    this.saveFile.accept = CONFIG.save.accept;
  }

  private rebuildThemeOptions(): void {
    this.themeChips.replaceChildren();
    // 颜色名始终用外兴语文字显示；悬停提示按当前界面语言显示
    const addChip = (themeId: string, key: MessageKey) => {
      const chip = document.createElement("button");
      chip.type = "button";
      chip.className = "theme-chip";
      chip.dataset.themeId = themeId;
      chip.setAttribute("role", "radio");
      chip.textContent = ALIEN_THEME_LABELS[themeId] ?? themeId;
      chip.title = this.t(key);
      this.themeChips.append(chip);
    };
    for (const preset of THEME_PRESETS) {
      addChip(preset.id, `theme.${preset.id}` as MessageKey);
    }
    addChip(CUSTOM_THEME_ID, "theme.custom");
    this.syncThemeChips();
  }

  private syncThemeChips(): void {
    this.themeChips.querySelectorAll<HTMLButtonElement>("[data-theme-id]").forEach((chip) => {
      const selected = chip.dataset.themeId === this.settings.themePresetId;
      chip.classList.toggle("selected", selected);
      chip.setAttribute("aria-checked", String(selected));
    });
  }

  private selectTheme(themeId: string): void {
    this.settings = { ...this.settings, themePresetId: themeId };
    this.syncColorInputs();
    this.syncThemeChips();
    this.callbacks.onSettingsChange(this.settings, "theme");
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

    const onVolumeInput = (event: Event) => {
      this.updateVolume(Number((event.target as HTMLInputElement).value));
    };
    this.volume.addEventListener("input", onVolumeInput);
    this.settingsVolume.addEventListener("input", onVolumeInput);
    this.muteBtn.addEventListener("click", () => this.toggleMute());

    this.settingsSpeed.addEventListener("input", () => {
      this.settings = { ...this.settings, crossDurationSec: Number(this.settingsSpeed.value) };
      this.settingsSpeedVal.textContent = `${this.settings.crossDurationSec.toFixed(1)}s`;
      this.callbacks.onSettingsChange(this.settings, "scroll");
    });

    this.fontScale.addEventListener("input", () => {
      this.settings = { ...this.settings, fontScale: Number(this.fontScale.value) };
      this.fontScaleVal.textContent = `${this.settings.fontScale.toFixed(2)}×`;
      this.callbacks.onSettingsChange(this.settings, "font");
    });

    this.originalScale.addEventListener("input", () => {
      this.settings = { ...this.settings, originalScale: Number(this.originalScale.value) };
      this.originalScaleVal.textContent = `${this.settings.originalScale.toFixed(2)}×`;
      this.callbacks.onSettingsChange(this.settings, "font");
    });

    this.showOriginal.addEventListener("change", () => {
      this.settings = { ...this.settings, showOriginal: this.showOriginal.checked };
      this.callbacks.onSettingsChange(this.settings, "original");
    });

    this.showHuman.addEventListener("change", () => {
      this.settings = { ...this.settings, showHuman: this.showHuman.checked };
      this.callbacks.onSettingsChange(this.settings, "human");
    });

    this.posColoring.addEventListener("change", () => {
      this.settings = { ...this.settings, posColoring: this.posColoring.checked };
      this.callbacks.onSettingsChange(this.settings, "posColoring");
    });

    this.morse.addEventListener("change", () => {
      this.settings = { ...this.settings, morse: this.morse.checked };
      this.callbacks.onSettingsChange(this.settings, "morse");
    });

    this.saveImportBtn.addEventListener("click", () => this.saveFile.click());
    this.saveFile.addEventListener("change", () => {
      const file = this.saveFile.files?.[0];
      this.saveFile.value = "";
      if (file) this.callbacks.onImportSave(file);
    });
    this.saveClearBtn.addEventListener("click", () => this.callbacks.onClearSave());

    // 存档区域支持拖入文件导入；页面其他位置只阻止浏览器直接打开拖入的文件
    this.saveGroup.addEventListener("dragover", (event) => {
      if (!event.dataTransfer?.types.includes("Files")) return;
      event.preventDefault();
      event.dataTransfer.dropEffect = "copy";
      this.saveGroup.classList.add("drag-over");
    });
    this.saveGroup.addEventListener("dragleave", (event) => {
      const next = event.relatedTarget as Node | null;
      if (!next || !this.saveGroup.contains(next)) this.saveGroup.classList.remove("drag-over");
    });
    this.saveGroup.addEventListener("drop", (event) => {
      if (!event.dataTransfer?.types.includes("Files")) return;
      event.preventDefault();
      this.saveGroup.classList.remove("drag-over");
      const file = event.dataTransfer.files?.[0];
      if (file) this.callbacks.onImportSave(file);
    });
    window.addEventListener("dragover", (event) => {
      if (event.dataTransfer?.types.includes("Files")) event.preventDefault();
    });
    window.addEventListener("drop", (event) => {
      if (event.dataTransfer?.types.includes("Files")) event.preventDefault();
    });

    this.weight.addEventListener("input", () => {
      this.settings = { ...this.settings, fontWeight: Number(this.weight.value) };
      this.weightVal.textContent = String(this.settings.fontWeight);
      this.callbacks.onSettingsChange(this.settings, "font");
    });

    this.themeChips.addEventListener("click", (event) => {
      const target = (event.target as HTMLElement).closest<HTMLButtonElement>("[data-theme-id]");
      if (!target || !this.themeChips.contains(target)) return;
      this.selectTheme(target.dataset.themeId ?? CUSTOM_THEME_ID);
    });

    const onColorInput = () => {
      this.settings = {
        ...this.settings,
        themePresetId: CUSTOM_THEME_ID,
        customBackground: this.bgColor.value,
        customForeground: this.fgColor.value,
      };
      this.syncThemeChips();
      this.callbacks.onSettingsChange(this.settings, "theme");
    };
    this.bgColor.addEventListener("input", onColorInput);
    this.fgColor.addEventListener("input", onColorInput);

    this.localeSelect.addEventListener("change", () => {
      this.settings = { ...this.settings, locale: this.localeSelect.value as Locale };
      this.applyLocale();
      this.callbacks.onSettingsChange(this.settings, "locale");
    });

    this.resetBtn.addEventListener("click", () => {
      this.settings = defaultSettings();
      this.lastVolume = this.settings.volume > 0 ? this.settings.volume : 1;
      this.syncControls();
      this.applyLocale();
      this.callbacks.onSettingsChange(this.settings, "reset");
    });

    this.settingsBtn.addEventListener("click", () => {
      location.hash = "#/settings";
    });
    this.backBtn.addEventListener("click", () => {
      location.hash = "#/";
    });
    this.fullscreenBtn.addEventListener("click", () => this.callbacks.onToggleFullscreen());

    // 左侧说明随右侧设置项悬停/聚焦切换
    const rows = this.controls.querySelectorAll<HTMLElement>("[data-desc]");
    rows.forEach((row) => {
      const show = () => {
        const desc = row.dataset.desc as MessageKey | undefined;
        if (!desc) return;
        this.activeDesc = desc;
        this.activeDescTitle = (row.dataset.descTitle as MessageKey | undefined) ?? "descTitleIntro";
        this.renderDesc();
      };
      row.addEventListener("mouseenter", show);
      row.addEventListener("focusin", show);
      row.addEventListener("mouseleave", () => this.resetDesc());
      row.addEventListener("focusout", (event) => {
        const next = event.relatedTarget as Node | null;
        if (!next || !row.contains(next)) this.resetDesc();
      });
    });

    this.settingsPage.addEventListener("scroll", () => this.updateSettingsScroll(), {
      passive: true,
    });
    window.addEventListener("resize", () => this.updateSettingsScroll());
  }

  /** 计算越过原底部后的额外滚动距离，供左侧说明同步上移 */
  private updateSettingsScroll(): void {
    const page = this.settingsPage;
    const footerTop =
      this.settingsFooter.getBoundingClientRect().top -
      page.getBoundingClientRect().top +
      page.scrollTop;
    const base = Math.max(0, footerTop - page.clientHeight);
    const extra = Math.max(0, page.scrollTop - base);
    page.style.setProperty("--settings-extra-scroll", `${extra}px`);
  }

  private resetDesc(): void {
    this.activeDescTitle = "descTitleIntro";
    this.activeDesc = "descIntro";
    this.renderDesc();
  }

  private clearToolbarHideTimer(): void {
    if (this.toolbarHideTimer === undefined) return;
    window.clearTimeout(this.toolbarHideTimer);
    this.toolbarHideTimer = undefined;
  }

  /** 鼠标离开顶部控制条时收起隐藏，靠近画面顶部或重新移入时显示；触屏点击顶部热区唤起，播放中无操作自动收起 */
  private setupToolbarAutoHide(): void {
    const toolbar = this.toolbar;
    let interacting = false;
    let lastPointerY = Number.POSITIVE_INFINITY;

    const show = (): void => {
      this.clearToolbarHideTimer();
      toolbar.classList.remove("auto-hidden");
    };
    const scheduleHide = (delayMs: number, canHide: () => boolean): void => {
      if (this.toolbarHideTimer !== undefined) return;
      this.toolbarHideTimer = window.setTimeout(() => {
        this.toolbarHideTimer = undefined;
        if (canHide()) toolbar.classList.add("auto-hidden");
      }, delayMs);
    };
    const revealEdge = (): number =>
      Math.max(
        this.touchMode ? CONFIG.ui.touchRevealEdgePx : CONFIG.ui.toolbarRevealEdgePx,
        toolbar.offsetHeight,
      );
    const scheduleTouchHide = (): void => {
      if (!this.touchMode || interacting || !this.playingState) return;
      scheduleHide(
        CONFIG.ui.touchAutoHideDelayMs,
        () => this.touchMode && this.playingState && !interacting,
      );
    };
    const updateVisibility = (): void => {
      if (toolbar.hidden) return;
      if (this.touchMode) {
        if (interacting) show();
        else scheduleTouchHide();
        return;
      }
      if (interacting || lastPointerY <= revealEdge() || toolbar.matches(":hover")) {
        show();
        return;
      }
      scheduleHide(CONFIG.ui.toolbarHideDelayMs, () => {
        if (this.touchMode || interacting || toolbar.matches(":hover")) return false;
        return lastPointerY > revealEdge();
      });
    };

    this.touchShow = (): void => {
      show();
      scheduleTouchHide();
    };
    this.touchAutoHide = scheduleTouchHide;

    window.addEventListener("pointermove", (event) => {
      if (event.pointerType === "touch") {
        this.touchMode = true;
        return;
      }
      this.touchMode = false;
      lastPointerY = event.clientY;
      updateVisibility();
    });
    window.addEventListener("pointerdown", (event) => {
      if (event.pointerType === "touch") this.touchMode = true;
    });
    toolbar.addEventListener("pointerleave", (event) => {
      if (event.pointerType === "touch" || interacting) return;
      lastPointerY = event.clientY;
      updateVisibility();
    });
    toolbar.addEventListener("pointerdown", () => {
      interacting = true;
      show();
    });
    const endInteraction = (): void => {
      interacting = false;
      updateVisibility();
    };
    window.addEventListener("pointerup", endInteraction);
    window.addEventListener("pointercancel", endInteraction);
    toolbar.addEventListener("focusin", show);
    toolbar.addEventListener("focusout", (event) => {
      const next = event.relatedTarget as Node | null;
      if (!next || !toolbar.contains(next)) updateVisibility();
    });
  }

  /** 触屏点击顶部热区且控制条隐藏时，只唤起控制条；返回 true 表示已消费该次点击 */
  handleStageTap(clientY: number): boolean {
    if (!this.touchMode || !this.toolbar.classList.contains("auto-hidden")) return false;
    const edge = Math.max(CONFIG.ui.touchRevealEdgePx, this.toolbar.offsetHeight);
    if (clientY > edge) return false;
    this.touchShow?.();
    return true;
  }

  revealToolbar(): void {
    this.clearToolbarHideTimer();
    this.toolbar.classList.remove("auto-hidden");
    this.touchAutoHide?.();
  }

  private renderDesc(): void {
    this.settingsDescTitle.textContent = this.ts(this.activeDescTitle);
    this.settingsDescText.textContent = translate(this.settings.locale, this.activeDesc, {
      path: CONFIG.save.directory,
    });
  }

  private updateVolume(value: number): void {
    const clamped = Math.min(Math.max(value, 0), 1);
    if (clamped > 0) this.lastVolume = clamped;
    this.settings = { ...this.settings, volume: clamped };
    this.syncVolumeControls();
    this.syncMuteButton();
    this.callbacks.onSettingsChange(this.settings, "volume");
  }

  private toggleMute(): void {
    if (this.settings.volume > 0) {
      this.lastVolume = this.settings.volume;
      this.updateVolume(0);
    } else {
      this.updateVolume(this.lastVolume > 0 ? this.lastVolume : 1);
    }
  }

  private syncVolumeControls(): void {
    const value = String(this.settings.volume);
    this.volume.value = value;
    this.settingsVolume.value = value;
    const label = `${Math.round(this.settings.volume * 100)}%`;
    this.volumeVal.textContent = label;
    this.settingsVolumeVal.textContent = label;
  }

  private syncMuteButton(): void {
    const muted = this.settings.volume <= 0;
    this.muteBtn.classList.toggle("muted", muted);
    this.muteBtn.setAttribute("aria-pressed", String(muted));
    const label = this.t(muted ? "unmute" : "mute");
    this.muteBtn.title = label;
    this.muteBtn.setAttribute("aria-label", label);
  }

  private refreshPlayButton(): void {
    const key: MessageKey = this.playingState ? "pause" : this.endedState ? "replay" : "play";
    const label = this.t(key);
    if (this.playBtn.textContent !== label) this.playBtn.textContent = label;
  }

  private refreshFullscreenButton(): void {
    this.fullscreenBtn.textContent = this.t(
      this.fullscreenActive ? "exitFullscreen" : "fullscreen",
    );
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

  private applyLocale(): void {
    const humanLocale = this.settings.locale;
    document.documentElement.lang = humanLocale === "zh" ? "zh-CN" : humanLocale;
    applyTranslations(this.toolbar, humanLocale);
    applyTranslations(this.settingsPage, humanLocale);
    this.localeSelect.value = humanLocale;
    this.rebuildThemeOptions();
    this.syncMuteButton();
    this.refreshPlayButton();
    this.refreshFullscreenButton();
    this.renderDesc();
    this.renderSaveStatus();
  }

  private syncControls(): void {
    this.settingsSpeed.value = String(this.settings.crossDurationSec);
    this.settingsSpeedVal.textContent = `${this.settings.crossDurationSec.toFixed(1)}s`;
    this.fontScale.value = String(this.settings.fontScale);
    this.fontScaleVal.textContent = `${this.settings.fontScale.toFixed(2)}×`;
    this.originalScale.value = String(this.settings.originalScale);
    this.originalScaleVal.textContent = `${this.settings.originalScale.toFixed(2)}×`;
    this.showOriginal.checked = this.settings.showOriginal;
    this.showHuman.checked = this.settings.showHuman;
    this.posColoring.checked = this.settings.posColoring;
    this.morse.checked = this.settings.morse;
    this.weight.value = String(this.settings.fontWeight);
    this.weightVal.textContent = String(this.settings.fontWeight);
    this.localeSelect.value = this.settings.locale;
    this.syncVolumeControls();
    this.syncColorInputs();
    this.syncThemeChips();
    this.syncMuteButton();
  }

  updatePlayState(playing: boolean, ended: boolean): void {
    const wasPlaying = this.playingState;
    this.playingState = playing;
    this.endedState = ended;
    this.refreshPlayButton();
    if (this.touchMode && playing !== wasPlaying) {
      if (playing) this.touchAutoHide?.();
      else this.touchShow?.();
    }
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

  setSaveImported(count: number): void {
    this.saveStatusKey = "saveImported";
    this.saveStatusParams = { count };
    this.saveStatusError = false;
    this.saveClearBtn.disabled = false;
    this.renderSaveStatus();
  }

  setSaveCleared(): void {
    this.saveStatusKey = "saveNone";
    this.saveStatusParams = undefined;
    this.saveStatusError = false;
    this.saveClearBtn.disabled = true;
    this.renderSaveStatus();
  }

  setSaveError(key: MessageKey): void {
    this.saveStatusKey = key;
    this.saveStatusParams = undefined;
    this.saveStatusError = true;
    this.renderSaveStatus();
  }

  private renderSaveStatus(): void {
    this.saveStatus.textContent = translate(
      this.settings.locale,
      this.saveStatusKey,
      this.saveStatusParams,
    );
    this.saveStatus.classList.toggle("error", this.saveStatusError);
  }

  setFullscreen(active: boolean): void {
    this.fullscreenActive = active;
    this.refreshFullscreenButton();
  }
}
