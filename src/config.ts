export interface AppConfig {
  audioSrc: string;
  lrcSrc: string;
  fontUrl: string;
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
  };
}

export const CONFIG: AppConfig = {
  audioSrc: "./audio/subeana.mp3",
  lrcSrc: "./audio/subeana.lrc",
  fontUrl: "./fonts/Xingyu-VF.woff2",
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
  },
};
