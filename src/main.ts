import "./style.css";
import lyricsJson from "./data/subeana.json";
import lexiconJson from "./data/lexicon.json";
import { CONFIG } from "./config";
import { translate, type MessageKey } from "./i18n";
import { loadSettings, saveSettings, type Settings } from "./settings";
import { applyTheme } from "./themes";
import { buildTimeline, type Timeline, type TimelineWarning } from "./timeline";
import { Stage } from "./stage";
import { Morse } from "./morse";
import { Player, type AudioStatus } from "./player";
import { Ui } from "./ui";
import {
  cleanDict,
  clearStoredDict,
  loadStoredDict,
  readSaveDict,
  SaveError,
  storeDict,
  type SaveDict,
  type SaveErrorCode,
} from "./save";
import type { LexiconData, SubeanaData } from "./types";

const lyrics = lyricsJson as SubeanaData;
const lexicon = lexiconJson as LexiconData;

interface StatusWarning {
  key: MessageKey;
  params?: Record<string, string | number>;
}

function toStatusWarning(warning: TimelineWarning): StatusWarning {
  switch (warning.code) {
    case "lrcMissing":
      return { key: "warnLrcMissing" };
    case "lrcNoOpening":
      return { key: "warnLrcNoOpening" };
    case "lrcMismatch":
      return {
        key: "warnLrcMismatch",
        params: { entries: warning.entries, lyrics: warning.lyrics, opening: warning.opening },
      };
  }
}

function applyFontSettings(settings: Settings): void {
  const root = document.documentElement;
  root.style.setProperty("--font-scale", String(settings.fontScale));
  root.style.setProperty("--font-weight", String(settings.fontWeight));
  root.style.setProperty("--original-scale", String(settings.originalScale));
  root.style.setProperty("--human-scale", String(CONFIG.font.humanScale));
}

function applyOriginalVisibility(stage: HTMLElement, settings: Settings): void {
  if (settings.showOriginal) stage.dataset.showOriginal = "on";
  else delete stage.dataset.showOriginal;
}

function applyHumanVisibility(stage: HTMLElement, settings: Settings): void {
  if (settings.showHuman) stage.dataset.showHuman = "on";
  else delete stage.dataset.showHuman;
}

function applyPosColoring(stage: HTMLElement, settings: Settings): void {
  if (settings.posColoring) stage.dataset.posColoring = "on";
  else delete stage.dataset.posColoring;
}

function applyMorse(stage: HTMLElement, settings: Settings): void {
  if (settings.morse) stage.dataset.morse = "on";
  else delete stage.dataset.morse;
}

function saveErrorKey(code: SaveErrorCode): MessageKey {
  switch (code) {
    case "cryptoUnavailable":
      return "saveErrorCrypto";
    case "noDict":
      return "saveErrorNoDict";
    default:
      return "saveErrorDecrypt";
  }
}

interface FontFaceSpec {
  family: string;
  url: string;
  descriptors: FontFaceDescriptors;
  timeoutMs: number;
}

const FONT_FACES: FontFaceSpec[] = [
  {
    family: "Xingyu",
    url: CONFIG.fontUrl,
    descriptors: { weight: "100 900", display: "block" },
    timeoutMs: CONFIG.font.alienLoadTimeoutMs,
  },
  {
    family: "GenZenGothic",
    url: CONFIG.originalFontUrl,
    descriptors: { weight: "400", display: "swap" },
    timeoutMs: CONFIG.font.originalLoadTimeoutMs,
  },
];

function withTimeout<T>(promise: Promise<T>, timeoutMs: number): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = window.setTimeout(() => reject(new Error("timeout")), timeoutMs);
    promise.then(
      (value) => {
        window.clearTimeout(timer);
        resolve(value);
      },
      (error: unknown) => {
        window.clearTimeout(timer);
        reject(error);
      },
    );
  });
}

async function loadFontFace(spec: FontFaceSpec): Promise<void> {
  const face = new FontFace(spec.family, `url("${spec.url}")`, spec.descriptors);
  await withTimeout(face.load(), spec.timeoutMs);
  document.fonts.add(face);
}

async function fetchLrc(timeoutMs: number): Promise<string | null> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(CONFIG.lrcSrc, { signal: controller.signal });
    if (!response.ok) return null;
    return await response.text();
  } catch {
    return null;
  } finally {
    window.clearTimeout(timer);
  }
}

async function main(): Promise<void> {
  let settings = loadSettings();
  applyFontSettings(settings);
  applyTheme(settings.themePresetId, settings.customBackground, settings.customForeground);

  const stageEl = document.getElementById("stage");
  const toolbarEl = document.getElementById("toolbar");
  const settingsPageEl = document.getElementById("settings-page");
  if (!stageEl || !toolbarEl || !settingsPageEl) throw new Error("缺少页面结构元素");
  const stageRoot = stageEl;
  const toolbarRoot = toolbarEl;
  const settingsPageRoot = settingsPageEl;

  // LRC 与 Xingyu 字体是首屏必需资源：并行加载，全部结束（成功或超时）后再渲染首屏
  toolbarRoot.hidden = true;
  const loadingEl = document.getElementById("stage-loading");
  if (loadingEl) loadingEl.textContent = translate(settings.locale, "loading");
  const lrcPromise = fetchLrc(CONFIG.lrc.fetchTimeoutMs).then((source) => {
    console.info(
      source === null ? "[subeana] LRC 加载失败或超时，使用回退时间轴" : "[subeana] LRC 加载完成",
    );
    return source;
  });
  const xingyuPromise = loadFontFace(FONT_FACES[0]).then(
    () => {
      console.info("[subeana] Xingyu 字体加载完成");
      return true;
    },
    (error: unknown) => {
      console.warn("[subeana] Xingyu 字体加载失败或超时，回退到系统字体", error);
      return false;
    },
  );
  const [lrcSource, xingyuLoaded] = await Promise.all([lrcPromise, xingyuPromise]);

  let timeline = buildTimeline(lyrics, lrcSource);
  let timelineWarnings: StatusWarning[] = timeline.warnings.map(toStatusWarning);
  let audioWarning: StatusWarning | null = null;
  let fontWarning: StatusWarning | null = xingyuLoaded ? null : { key: "warnFontFailed" };

  const stage = new Stage(stageRoot, lexicon.words);
  stage.setCrossDuration(settings.crossDurationSec);
  applyOriginalVisibility(stageRoot, settings);
  applyHumanVisibility(stageRoot, settings);
  applyPosColoring(stageRoot, settings);
  applyMorse(stageRoot, settings);
  stage.setTimeline(timeline);
  const morse = new Morse(stageRoot);
  let saveDict: SaveDict | null = loadStoredDict();
  stage.setDictionary(saveDict);
  stage.renderAt(0);
  morse.renderAt(0);

  const player = new Player({ onStatusChange: handleAudioStatus });
  player.setVolume(settings.volume);
  player.setFallbackDuration(fallbackDurationOf(timeline));

  function fallbackDurationOf(current: Timeline): number {
    return Math.max(
      CONFIG.timeline.fallbackLineIntervalSec,
      ...current.lines.map((line) => line.startSec + CONFIG.scroll.maxCrossDurationSec + 1),
    );
  }

  function updateStatus(): void {
    const warnings = [
      ...timelineWarnings,
      ...(audioWarning ? [audioWarning] : []),
      ...(fontWarning ? [fontWarning] : []),
    ];
    ui.setStatus(warnings.map((warning) => translate(settings.locale, warning.key, warning.params)));
  }

  function handleAudioStatus(status: AudioStatus): void {
    if (status === "ready") {
      console.info("[subeana] 音频就绪");
      audioWarning = null;
      updateStatus();
      void loadOriginalFont();
    } else if (status === "timeout") {
      console.warn("[subeana] 音频加载超时，暂以无声预览，继续后台等待");
      audioWarning = { key: "warnAudioTimeout", params: { src: CONFIG.audioSrc } };
      updateStatus();
    } else if (status === "error") {
      console.warn("[subeana] 音频加载失败，使用无声预览", CONFIG.audioSrc);
      audioWarning = { key: "warnAudioMissing", params: { src: CONFIG.audioSrc } };
      updateStatus();
      void loadOriginalFont();
    }
  }

  const ui = new Ui(
    {
      onTogglePlay: () => {
        void player.toggle().catch(() => {
          // 忽略自动播放限制等播放失败
        });
      },
      onSeek: (timeSec) => {
        player.seek(timeSec);
        renderNow();
      },
      onSettingsChange: (next, changed) => {
        settings = next;
        saveSettings(settings);
        if (changed === "scroll" || changed === "reset") {
          stage.setCrossDuration(settings.crossDurationSec);
        }
        if (changed === "font" || changed === "reset") {
          applyFontSettings(settings);
          stage.refreshLayout();
        }
        if (changed === "original" || changed === "reset") {
          applyOriginalVisibility(stageRoot, settings);
        }
        if (changed === "human" || changed === "reset") {
          applyHumanVisibility(stageRoot, settings);
          stage.refreshLayout();
        }
        if (changed === "posColoring" || changed === "reset") {
          applyPosColoring(stageRoot, settings);
        }
        if (changed === "morse" || changed === "reset") {
          applyMorse(stageRoot, settings);
        }
        if (changed === "theme" || changed === "reset") {
          applyTheme(settings.themePresetId, settings.customBackground, settings.customForeground);
        }
        if (changed === "volume" || changed === "reset") {
          player.setVolume(settings.volume);
        }
        if (changed === "locale" || changed === "reset") {
          updateStatus();
        }
        renderNow();
      },
      onToggleFullscreen: () => {
        if (document.fullscreenElement) void document.exitFullscreen();
        else void document.documentElement.requestFullscreen().catch(() => {});
      },
      onImportSave: (file) => {
        void importSave(file);
      },
      onClearSave: () => {
        saveDict = null;
        clearStoredDict();
        stage.setDictionary(null);
        ui.setSaveCleared();
        renderNow();
      },
    },
    settings,
  );

  if (saveDict) ui.setSaveImported(Object.keys(saveDict).length);
  else ui.setSaveCleared();

  async function importSave(file: File): Promise<void> {
    try {
      const dict = cleanDict(await readSaveDict(file));
      const count = Object.keys(dict).length;
      if (!count) {
        ui.setSaveError("saveErrorEmpty");
        return;
      }
      saveDict = dict;
      storeDict(dict);
      stage.setDictionary(dict);
      ui.setSaveImported(count);
      renderNow();
    } catch (error) {
      const code = error instanceof SaveError ? error.code : "decrypt";
      ui.setSaveError(saveErrorKey(code));
    }
  }

  function renderNow(): void {
    const time = player.currentTime;
    stage.renderAt(time);
    morse.renderAt(time);
    ui.updateTime(time, player.duration);
    ui.updatePlayState(player.isPlaying, !player.isPlaying && time >= player.duration - 0.05);
  }

  const isSettingsRoute = (): boolean => location.hash === "#/settings";

  function applyRoute(): void {
    const onSettings = isSettingsRoute();
    toolbarRoot.hidden = onSettings;
    stageRoot.hidden = onSettings;
    settingsPageRoot.hidden = !onSettings;
    if (!onSettings) {
      ui.revealToolbar();
      stage.refreshLayout();
      renderNow();
    }
  }

  let originalFontStarted = false;
  async function loadOriginalFont(): Promise<void> {
    if (originalFontStarted) return;
    originalFontStarted = true;
    console.info("[subeana] 开始加载日语字体");
    await loadFontFaceSafe(FONT_FACES[1]);
  }

  async function loadFontFaceSafe(spec: FontFaceSpec): Promise<void> {
    try {
      await loadFontFace(spec);
      console.info(`[subeana] ${spec.family} 字体加载完成`);
      stage.refreshLayout();
      renderNow();
    } catch (error) {
      console.warn(`[subeana] ${spec.family} 字体加载失败或超时，回退到系统字体`, error);
      if (!fontWarning) {
        fontWarning = { key: "warnFontFailed" };
        updateStatus();
      }
    }
  }

  document.addEventListener("fullscreenchange", () => ui.setFullscreen(Boolean(document.fullscreenElement)));
  stageRoot.addEventListener("click", (event) => {
    if (ui.handleStageTap(event.clientY)) return;
    void player.toggle().catch(() => {});
  });
  window.addEventListener("keydown", (event) => {
    if (event.code === "Escape" && isSettingsRoute()) {
      location.hash = "#/";
      return;
    }
    if (event.code !== "Space" || isSettingsRoute()) return;
    const target = event.target as HTMLElement | null;
    if (target && ["INPUT", "SELECT", "TEXTAREA", "BUTTON"].includes(target.tagName)) return;
    event.preventDefault();
    void player.toggle().catch(() => {});
  });
  window.addEventListener("resize", () => {
    stage.refreshLayout();
    renderNow();
  });
  window.addEventListener("hashchange", applyRoute);

  // 开发/导出用：?t=38 定格预览某一时刻
  const timeParam = new URLSearchParams(location.search).get("t");
  if (timeParam !== null) {
    const time = Number(timeParam);
    if (Number.isFinite(time)) player.seek(time);
  }
  updateStatus();
  applyRoute();

  const loop = (): void => {
    player.tick();
    renderNow();
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);

  // 资源加载优先级：LRC 与 Xingyu 字体（首屏必需，已完成）→ 音频（涉及播放）→ 日语字体（最后）
  // 音频超时等待期间先不下载日语字体，避免抢占音频带宽；待音频就绪或确认失败后再加载
  void (async () => {
    console.info("[subeana] 开始加载音频");
    const audioStatus = await player.init(CONFIG.audioSrc, fallbackDurationOf(timeline));
    if (audioStatus !== "timeout") await loadOriginalFont();
  })();
}

void main();
