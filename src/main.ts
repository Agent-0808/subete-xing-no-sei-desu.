import "./style.css";
import lyricsJson from "./data/subeana.json";
import lexiconJson from "./data/lexicon.json";
import { CONFIG } from "./config";
import { translate, type MessageKey } from "./i18n";
import { loadSettings, saveSettings, type Settings } from "./settings";
import { applyTheme } from "./themes";
import { buildTimeline, type TimelineWarning } from "./timeline";
import { Stage } from "./stage";
import { Player } from "./player";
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
}

const FONT_FACES: FontFaceSpec[] = [
  {
    family: "Xingyu",
    url: CONFIG.fontUrl,
    descriptors: { weight: "100 900", display: "block" },
  },
  {
    family: "GenZenGothic",
    url: CONFIG.originalFontUrl,
    descriptors: { weight: "400", display: "swap" },
  },
];

async function loadFontFace(spec: FontFaceSpec): Promise<void> {
  const face = new FontFace(spec.family, `url("${spec.url}")`, spec.descriptors);
  await face.load();
  document.fonts.add(face);
}

async function fetchLrc(): Promise<string | null> {
  try {
    const response = await fetch(CONFIG.lrcSrc);
    if (!response.ok) return null;
    return await response.text();
  } catch {
    return null;
  }
}

async function main(): Promise<void> {
  const statusWarnings: StatusWarning[] = [];
  let settings = loadSettings();
  applyFontSettings(settings);
  applyTheme(settings.themePresetId, settings.customBackground, settings.customForeground);

  // 音频最优先：先同步发起加载，再处理歌词与字体
  const player = new Player(CONFIG.audioSrc);
  player.setVolume(settings.volume);
  const audioReadyPromise = player.init(0);

  const timeline = buildTimeline(lyrics, await fetchLrc());
  statusWarnings.push(...timeline.warnings.map(toStatusWarning));

  const stageEl = document.getElementById("stage");
  const toolbarEl = document.getElementById("toolbar");
  const settingsPageEl = document.getElementById("settings-page");
  if (!stageEl || !toolbarEl || !settingsPageEl) throw new Error("缺少页面结构元素");
  const stageRoot = stageEl;
  const toolbarRoot = toolbarEl;
  const settingsPageRoot = settingsPageEl;

  const stage = new Stage(stageRoot, lexicon.words);
  stage.setCrossDuration(settings.crossDurationSec);
  applyOriginalVisibility(stageRoot, settings);
  applyHumanVisibility(stageRoot, settings);
  applyPosColoring(stageRoot, settings);
  stage.setTimeline(timeline);
  let saveDict: SaveDict | null = loadStoredDict();
  stage.setDictionary(saveDict);
  stage.renderAt(0);

  const fallbackDuration = Math.max(
    CONFIG.timeline.fallbackLineIntervalSec,
    ...timeline.lines.map((line) => line.startSec + CONFIG.scroll.maxCrossDurationSec + 1),
  );
  player.setFallbackDuration(fallbackDuration);

  function updateStatus(): void {
    ui.setStatus(
      statusWarnings.map((warning) => translate(settings.locale, warning.key, warning.params)),
    );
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

  const audioReady = await audioReadyPromise;
  if (!audioReady) {
    statusWarnings.push({ key: "warnAudioMissing", params: { src: CONFIG.audioSrc } });
  }
  updateStatus();

  // 字体不是必需资源：等音频就绪后按 Xingyu → 日文字体顺序异步加载，不阻塞首屏
  void (async () => {
    for (const spec of FONT_FACES) {
      try {
        await loadFontFace(spec);
        stage.refreshLayout();
        renderNow();
      } catch {
        if (!statusWarnings.some((warning) => warning.key === "warnFontFailed")) {
          statusWarnings.push({ key: "warnFontFailed" });
          updateStatus();
        }
      }
    }
  })();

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
  applyRoute();

  const loop = (): void => {
    player.tick();
    renderNow();
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
}

void main();
