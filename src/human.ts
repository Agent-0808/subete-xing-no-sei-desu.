/** 玩家译文的排版：模拟游戏的 TextMeshPro 自动字号（固定 1em × 0.5em 文本框） */

export interface HumanLayoutOptions {
  /** 译文相对外星字的基准字号倍率（游戏中的 fontSizeMax） */
  baseScale: number;
  /** 测量文本宽度，返回值为相对自身字号的 em 数 */
  measure: (text: string) => number;
}

export interface HumanLayout {
  /** 折行后的各行文本 */
  lines: string[];
  /** 实际使用的字号（相对外星字字号的 em） */
  fontScaleEm: number;
}

/** 与 CSS 中 .human 的 line-height 保持一致 */
const HUMAN_LINE_HEIGHT = 1.2;
/** 游戏 Draw.ResetTextPosition 分配的译文框高度（外星字字号 em） */
const HUMAN_BOX_HEIGHT = 0.5;

const BREAK_AFTER = new Set([
  "/",
  "／",
  ",",
  "，",
  "、",
  ";",
  "；",
  ":",
  "：",
  "|",
  "｜",
  "&",
  "-",
  "—",
  "·",
  ".",
  "。",
  "!",
  "！",
  "?",
  "？",
  ")",
  "）",
  "]",
  "】",
]);

const isCjk = (ch: string): boolean =>
  /[\u2e80-\u9fff\uf900-\ufaff\u3040-\u30ff\uac00-\ud7af]/.test(ch);

/** 切成不可再分的排版单元：汉字单字可断行，英文单词/数字不在内部断行 */
function toUnits(text: string): string[] {
  const units: string[] = [];
  let latin = "";
  const flushLatin = (): void => {
    if (!latin) return;
    units.push(latin);
    latin = "";
  };
  for (const ch of text) {
    if (/\s/.test(ch)) {
      flushLatin();
      if (units.length) units[units.length - 1] += ch;
      else units.push(ch);
    } else if (isCjk(ch)) {
      flushLatin();
      units.push(ch);
    } else if (BREAK_AFTER.has(ch)) {
      if (latin) {
        latin += ch;
        flushLatin();
      } else if (units.length) {
        units[units.length - 1] += ch;
      } else {
        units.push(ch);
      }
    } else {
      latin += ch;
    }
  }
  flushLatin();
  return units;
}

/** 按分隔符（/、空格、标点）切成更大的段，优先在段边界折行 */
function toSegments(units: string[]): string[] {
  const segments: string[] = [];
  let current = "";
  for (const unit of units) {
    current += unit;
    const last = unit[unit.length - 1] ?? "";
    if (/\s/.test(last) || BREAK_AFTER.has(last)) {
      segments.push(current);
      current = "";
    }
  }
  if (current) segments.push(current);
  return segments;
}

interface SplitResult {
  lineCount: number;
  maxWidth: number;
  lines: string[];
}

/** 把单元切成 lineCount 行，使最宽行尽量窄（均分） */
function splitLines(units: string[], widths: number[], lineCount: number): SplitResult {
  const n = units.length;
  const prefix = [0];
  for (const width of widths) prefix.push(prefix[prefix.length - 1] + width);
  const inf = Number.POSITIVE_INFINITY;
  const dp: number[][] = Array.from({ length: lineCount + 1 }, () => new Array(n + 1).fill(inf));
  const prev: number[][] = Array.from({ length: lineCount + 1 }, () => new Array(n + 1).fill(-1));
  dp[0][0] = 0;
  for (let l = 1; l <= lineCount; l++) {
    for (let i = l; i <= n; i++) {
      for (let j = l - 1; j < i; j++) {
        if (dp[l - 1][j] === inf) continue;
        const candidate = Math.max(dp[l - 1][j], prefix[i] - prefix[j]);
        if (candidate < dp[l][i]) {
          dp[l][i] = candidate;
          prev[l][i] = j;
        }
      }
    }
  }
  const bounds: number[] = [];
  let index = n;
  for (let l = lineCount; l >= 1; l--) {
    bounds.unshift(index);
    index = prev[l][index];
  }
  bounds.unshift(0);
  const lines: string[] = [];
  for (let k = 0; k < lineCount; k++) {
    lines.push(units.slice(bounds[k], bounds[k + 1]).join("").trimEnd());
  }
  return { lineCount, maxWidth: dp[lineCount][n], lines };
}

/**
 * 对一组不可再分的单元，枚举折行数，选出能在 1em × 0.5em 框内放下的最大字号。
 * 宽度限制：f ≤ 1em / 最宽行宽度；高度限制：f ≤ 0.5em / (行数 × 行高)。
 */
function fitUnits(units: string[], options: HumanLayoutOptions): HumanLayout {
  const { baseScale, measure } = options;
  const widths = units.map(measure);
  let bestLines = [units.join("")];
  let bestLineCount = 1;
  let bestScale = -1;
  for (let lineCount = 1; lineCount <= units.length; lineCount++) {
    const heightLimit = HUMAN_BOX_HEIGHT / (lineCount * HUMAN_LINE_HEIGHT);
    if (heightLimit < bestScale - 1e-9) break;
    const split = splitLines(units, widths, lineCount);
    const scale = Math.min(baseScale, 1 / Math.max(split.maxWidth, 1e-6), heightLimit);
    if (scale > bestScale + 1e-9) {
      bestScale = scale;
      bestLines = split.lines;
      bestLineCount = lineCount;
    }
  }
  const actualMaxWidth = Math.max(...bestLines.map(measure), 1e-6);
  const heightLimit = HUMAN_BOX_HEIGHT / (bestLineCount * HUMAN_LINE_HEIGHT);
  return {
    lines: bestLines,
    fontScaleEm: Math.min(baseScale, 1 / actualMaxWidth, heightLimit),
  };
}

export function layoutHuman(text: string, options: HumanLayoutOptions): HumanLayout {
  const units = toUnits(text);
  if (!units.length) {
    return { lines: [text], fontScaleEm: options.baseScale };
  }
  const segments = toSegments(units);
  if (segments.length <= 1) return fitUnits(units, options);

  // 优先在分隔符处折行；若允许在汉字间断行能得到更大的字号，则采用后者
  const segmented = fitUnits(segments, options);
  const byChar = fitUnits(units, options);
  return byChar.fontScaleEm > segmented.fontScaleEm + 1e-6 ? byChar : segmented;
}

/** 创建基于 Canvas 的文本宽度测量器，缓存重复词条的测量结果 */
export function createTextMeasurer(fontFamily: string): (text: string) => number {
  const ctx = document.createElement("canvas").getContext("2d");
  if (!ctx) return (text) => text.length;
  ctx.font = `400 100px ${fontFamily}`;
  const cache = new Map<string, number>();
  return (text) => {
    let width = cache.get(text);
    if (width === undefined) {
      width = ctx.measureText(text).width / 100;
      cache.set(text, width);
    }
    return width;
  };
}
