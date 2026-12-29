export interface AppConfig {
  audioSrc: string;
  lrcSrc: string;
  /** 外星字字体 Xingyu */
  fontUrl: string;
  /** 日文原词字体 GenZenGothic（源全ゴシック改） */
  originalFontUrl: string;
  /** 原曲 BPM，供后续节拍相关效果或时间校验使用 */
  bpm: number;
  scroll: {
    defaultCrossDurationSec: number;
    minCrossDurationSec: number;
    maxCrossDurationSec: number;
    stepSec: number;
  };
  font: {
    defaultWeight: number;
    minWeight: number;
    maxWeight: number;
    weightStep: number;
    defaultScale: number;
    minScale: number;
    maxScale: number;
    scaleStep: number;
    /** 日文原词字号相对于外星字的倍率 */
    defaultOriginalScale: number;
    minOriginalScale: number;
    maxOriginalScale: number;
    originalScaleStep: number;
  };
  timeline: {
    /** 额外施加到所有时间点上的偏移（秒） */
    lrcOffsetSec: number;
    /** 片尾提示进入画面的时间（秒），用户指定为 03:32；LRC 未包含片尾行时使用 */
    endingNoticeStartSec: number;
    /** 缺少或无法匹配 LRC 时，均匀回退时间轴的每句间隔（秒） */
    fallbackLineIntervalSec: number;
  };
  theme: {
    defaultPresetId: string;
  };
  ui: {
    persistSettings: boolean;
    storageKey: string;
    defaultShowOriginal: boolean;
    /** 鼠标靠近画面顶部该像素范围内时重新显示顶部控制条 */
    toolbarRevealEdgePx: number;
    /** 鼠标离开顶部控制条后延迟收起的毫秒数 */
    toolbarHideDelayMs: number;
    /** 触屏设备点击顶部该像素范围内可唤起控制条 */
    touchRevealEdgePx: number;
    /** 触屏播放中控制条无操作自动收起的毫秒数 */
    touchAutoHideDelayMs: number;
  };
}

export const CONFIG: AppConfig = {
  audioSrc: "./audio/subeana.mp3",
  lrcSrc: "./audio/subeana.lrc",
  fontUrl: "./fonts/Xingyu-VF.woff2",
  originalFontUrl: "./fonts/GenZenGothic.ttf",
  bpm: 132,
  scroll: {
    defaultCrossDurationSec: 6.3,
    minCrossDurationSec: 2,
    maxCrossDurationSec: 15,
    stepSec: 0.1,
  },
  font: {
    defaultWeight: 700,
    minWeight: 100,
    maxWeight: 900,
    weightStep: 10,
    defaultScale: 1.15,
    minScale: 0.5,
    maxScale: 1.8,
    scaleStep: 0.05,
    defaultOriginalScale: 0.66,
    minOriginalScale: 0.1,
    maxOriginalScale: 1,
    originalScaleStep: 0.01,
  },
  timeline: {
    lrcOffsetSec: 0,
    endingNoticeStartSec: 212,
    fallbackLineIntervalSec: 4,
  },
  theme: {
    defaultPresetId: "white",
  },
  ui: {
    persistSettings: true,
    storageKey: "subeana.settings.v4",
    defaultShowOriginal: true,
    toolbarRevealEdgePx: 64,
    toolbarHideDelayMs: 300,
    touchRevealEdgePx: 72,
    touchAutoHideDelayMs: 3000,
  },
};
