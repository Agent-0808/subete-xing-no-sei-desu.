import "./style.css";
import lyricsJson from "./data/subeana.json";
import lexiconJson from "./data/lexicon.json";
import { CONFIG } from "./config";
import { loadSettings, saveSettings, type Settings } from "./settings";
import { applyTheme } from "./themes";
import { buildTimeline } from "./timeline";
import { Stage } from "./stage";
import { Player } from "./player";
import { Ui } from "./ui";
import type { LexiconData, SubeanaData } from "./types";

const lyrics = lyricsJson as SubeanaData;
const lexicon = lexiconJson as LexiconData;

function applyFontSettings(settings: Settings): void {
  const root = document.documentElement;
  root.style.setProperty("--font-scale", String(settings.fontScale));
  root.style.setProperty("--font-weight", String(settings.fontWeight));
}

async function loadFont(): Promise<void> {
  const face = new FontFace("Xingyu", `url("${CONFIG.fontUrl}")`, {
    weight: "100 900",
    display: "block",
  });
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
  const warnings: string[] = [];
  let settings = loadSettings();
  applyFontSettings(settings);
  applyTheme(settings.themePresetId, settings.customBackground, settings.customForeground);

  try {
    await loadFont();
  } catch {
    warnings.push("字体加载失败，已回退到系统字体");
  }

  const timeline = buildTimeline(lyrics, await fetchLrc());
  warnings.push(...timeline.warnings);

  const stageEl = document.getElementById("stage");
  if (!stageEl) throw new Error("缺少页面元素 #stage");
  const stage = new Stage(stageEl, lexicon.words);
  stage.setCrossDuration(settings.crossDurationSec);
  stage.setTimeline(timeline);
  stage.renderAt(0);

  const player = new Player(CONFIG.audioSrc);
  const fallbackDuration = Math.max(
    CONFIG.timeline.fallbackLineIntervalSec,
    ...timeline.lines.map((line) => line.startSec + CONFIG.scroll.maxCrossDurationSec + 1),
  );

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
        if (changed === "scroll") stage.setCrossDuration(settings.crossDurationSec);
        if (changed === "font") {
          applyFontSettings(settings);
          stage.refreshLayout();
        }
        if (changed === "theme") {
          applyTheme(settings.themePresetId, settings.customBackground, settings.customForeground);
        }
        renderNow();
      },
      onToggleFullscreen: () => {
        if (document.fullscreenElement) void document.exitFullscreen();
        else void document.documentElement.requestFullscreen().catch(() => {});
      },
    },
    settings,
  );

  function renderNow(): void {
    const time = player.currentTime;
    stage.renderAt(time);
    ui.updateTime(time, player.duration);
    ui.updatePlayState(player.isPlaying, !player.isPlaying && time >= player.duration - 0.05);
  }

  const audioReady = await player.init(fallbackDuration);
  if (!audioReady) warnings.push(`未找到音频文件 ${CONFIG.audioSrc}，当前为无声预览`);
  ui.setStatus(warnings);

  document.addEventListener("fullscreenchange", () => ui.setFullscreen(Boolean(document.fullscreenElement)));
  stageEl.addEventListener("click", () => {
    void player.toggle().catch(() => {});
  });
  window.addEventListener("keydown", (event) => {
    if (event.code !== "Space") return;
    const target = event.target as HTMLElement | null;
    if (target && ["INPUT", "SELECT", "TEXTAREA", "BUTTON"].includes(target.tagName)) return;
    event.preventDefault();
    void player.toggle().catch(() => {});
  });
  window.addEventListener("resize", () => {
    stage.refreshLayout();
    renderNow();
  });

  // 开发/导出用：?t=38 定格预览某一时刻
  const timeParam = new URLSearchParams(location.search).get("t");
  if (timeParam !== null) {
    const time = Number(timeParam);
    if (Number.isFinite(time)) player.seek(time);
  }
  renderNow();

  const loop = (): void => {
    player.tick();
    renderNow();
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
}

void main();
