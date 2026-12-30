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
    /** 玩家译文相对外星字的基准字号倍率（游戏中的 fontSizeMax） */
    humanScale: number;
    /** 外星字字体（Xingyu）加载超时（毫秒），超时后继续加载后续资源 */
    alienLoadTimeoutMs: number;
    /** 日语原词字体加载超时（毫秒） */
    originalLoadTimeoutMs: number;
  };
  audio: {
    /** 等待音频元数据就绪的超时时间（毫秒）；超时不判失败，转为后台等待 */
    loadTimeoutMs: number;
    /** 网络类错误的自动重试次数 */
    retryCount: number;
    /** 重试间隔基数（毫秒），按重试次数线性递增 */
    retryDelayMs: number;
  };
  lrc: {
    /** 拉取 LRC 的超时时间（毫秒） */
    fetchTimeoutMs: number;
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
  morse: {
    /** 是否默认开启左右边缘的摩斯电码脉冲效果 */
    defaultEnabled: boolean;
    width: {
      /** 竖条宽度相对视口高度的比例（1.45vh 与参考视频一致） */
      vh: number;
      /** 竖条最小宽度（像素），避免横屏手机等矮视口下过细 */
      minPx: number;
      /** 竖条最大宽度相对视口宽度的比例，避免竖屏窄屏下过粗 */
      maxVw: number;
    };
    /** 竖条圆角半径相对宽度的比例 */
    radiusRatio: number;
    /** 脉冲关键帧切换相位，单位为 16 分音符格（A→B→C→D，end 后熄灭） */
    phases: {
      aToB: number;
      bToC: number;
      cToD: number;
      end: number;
    };
  };
  ui: {
    persistSettings: boolean;
    storageKey: string;
    defaultShowOriginal: boolean;
    defaultShowHuman: boolean;
    /** 按词性给外星字着色，默认关闭 */
    defaultPosColoring: boolean;
    /** 鼠标靠近画面顶部该像素范围内时重新显示顶部控制条 */
    toolbarRevealEdgePx: number;
    /** 鼠标离开顶部控制条后延迟收起的毫秒数 */
    toolbarHideDelayMs: number;
    /** 触屏设备点击顶部该像素范围内可唤起控制条 */
    touchRevealEdgePx: number;
    /** 触屏播放中控制条无操作自动收起的毫秒数 */
    touchAutoHideDelayMs: number;
  };
  save: {
    /** 游戏存档 .sav 的解密参数（AES-128-CBC + Base64，与写字板笔记共用） */
    key: string;
    iv: string;
    /** 存档文件选择框的 accept 属性 */
    accept: string;
    /** 导入后的玩家词典在 localStorage 中的键 */
    storageKey: string;
    /** 存档所在目录（仅用于设置页提示，网页无法直接打开本地路径） */
    directory: string;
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
    defaultOriginalScale: 0.55,
    minOriginalScale: 0.1,
    maxOriginalScale: 1,
    originalScaleStep: 0.01,
    humanScale: 0.3,
    alienLoadTimeoutMs: 5000,
    originalLoadTimeoutMs: 15000,
  },
  audio: {
    loadTimeoutMs: 4000,
    retryCount: 2,
    retryDelayMs: 1500,
  },
  lrc: {
    fetchTimeoutMs: 5000,
  },
  timeline: {
    lrcOffsetSec: 0,
    endingNoticeStartSec: 212,
    fallbackLineIntervalSec: 4,
  },
  theme: {
    defaultPresetId: "white",
  },
  morse: {
    defaultEnabled: true,
    width: {
      vh: 1.45,
      minPx: 5,
      maxVw: 3.2,
    },
    radiusRatio: 0.45,
    phases: {
      aToB: 0.4,
      bToC: 0.65,
      cToD: 0.9,
      end: 1.2,
    },
  },
  ui: {
    persistSettings: true,
    storageKey: "subeana.settings.v4",
    defaultShowOriginal: true,
    defaultShowHuman: true,
    defaultPosColoring: false,
    toolbarRevealEdgePx: 64,
    toolbarHideDelayMs: 300,
    touchRevealEdgePx: 72,
    touchAutoHideDelayMs: 3000,
  },
  save: {
    key: "terrible_artwork",
    iv: "wedidn'tplaytest",
    accept: ".sav,.json,.backup",
    storageKey: "subeana.save.v1",
    directory: "%USERPROFILE%\\AppData\\LocalLow\\Artless Games\\MessageFromAliens",
  },
};
