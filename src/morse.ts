import { CONFIG } from "./config";
import morseJson from "./data/morse.json";
import { encodeWabun } from "./wabun";

type Side = "left" | "right";
type Shape = "A" | "B" | "C" | "D";

interface PulseMessage {
  side: Side;
  startSec: number;
  text: string;
}

interface MorseData {
  stanza1: PulseMessage[];
  stanza2: {
    startSec: number;
    loops: number;
    loopCells: number;
    left: string;
    right: string;
  };
}

interface EdgeState {
  shape: Shape | null;
  color: string;
}

/**
 * 参考视频（1920×1080）逐帧实测的 4 个脉冲关键帧形状，亮段按视口高度百分比（vh）表示，
 * 坐标 = 1080p 像素 ÷ 10.8，上下对称。
 */
const SHAPES: Record<Shape, readonly (readonly [number, number])[]> = {
  A: [[33.7, 32.59]],
  B: [
    [9.63, 24.35],
    [66.3, 24.07],
  ],
  C: [
    [0, 17.31],
    [21.85, 8.43],
    [70.09, 8.33],
    [82.96, 16.94],
  ],
  D: [
    [0, 8.06],
    [14.44, 4.72],
    [25.56, 1.85],
    [72.96, 1.76],
    [81.11, 4.72],
    [92.22, 7.69],
  ],
};

const SHAPE_ORDER: readonly Shape[] = ["A", "B", "C", "D"];
const SIDES: readonly Side[] = ["left", "right"];

const data = morseJson as MorseData;

/** 16 分音符格长度（秒） */
const CELL_SEC = 60 / CONFIG.bpm / 4;

/** 脉冲颜色引用主题变量：白色跟随文字色，红色跟随主题强调色（由 themes.ts 按主题计算） */
const COLOR_TEXT = "var(--fg)";
const COLOR_ACCENT = "var(--accent)";

/** 由日文明文按和文モールス记谱规则生成的节奏串 */
const STANZA1 = data.stanza1.map((msg) => ({
  side: msg.side,
  startSec: msg.startSec,
  pattern: encodeWabun(msg.text),
}));

const STANZA2 = {
  startSec: data.stanza2.startSec,
  loops: data.stanza2.loops,
  loopSec: data.stanza2.loopCells * CELL_SEC,
  left: encodeWabun(data.stanza2.left),
  right: encodeWabun(data.stanza2.right),
};

function shapeForPhase(phase: number): Shape {
  const { phases } = CONFIG.morse;
  if (phase < phases.aToB) return "A";
  if (phase < phases.bToC) return "B";
  if (phase < phases.cToD) return "C";
  return "D";
}

/**
 * 求 pattern 在 timeSec 时刻的脉冲形状。
 * 每个 "x" 格在格起点触发一次 A→B→C→D 脉冲；脉冲尾部的 D 可溢出到下一格，
 * 若下一格也为 "x"，新脉冲在格起点覆盖旧脉冲尾部。
 */
function pulseShape(pattern: string, startSec: number, timeSec: number): Shape | null {
  const pos = (timeSec - startSec) / CELL_SEC;
  if (pos < 0) return null;
  const idx = Math.floor(pos);
  for (let k = idx; k >= idx - 1 && k >= 0; k--) {
    if (pattern[k] !== "x") continue;
    const phase = pos - k;
    if (phase >= CONFIG.morse.phases.end) continue;
    return shapeForPhase(phase);
  }
  return null;
}

export class Morse {
  private readonly edges: Record<Side, HTMLElement>;
  private readonly lastKey: Record<Side, string> = { left: "", right: "" };

  constructor(root: HTMLElement) {
    const container = document.createElement("div");
    container.className = "morse";
    container.setAttribute("aria-hidden", "true");

    // 宽度以视口高度为基准（与形状同一比例），再用像素下限与视口宽度上限约束横竖屏
    const { width, radiusRatio } = CONFIG.morse;
    const widthCss = `clamp(${width.minPx}px, ${width.vh}vh, ${width.maxVw}vw)`;
    container.style.setProperty("--morse-width", widthCss);
    container.style.setProperty("--morse-radius", `calc(${widthCss} * ${radiusRatio})`);

    const edges = {} as Record<Side, HTMLElement>;
    for (const side of SIDES) {
      const edge = document.createElement("div");
      edge.className = "morse-edge";
      edge.dataset.side = side;
      for (const shape of SHAPE_ORDER) {
        const group = document.createElement("div");
        group.className = "morse-shape";
        group.dataset.shape = shape;
        for (const [top, height] of SHAPES[shape]) {
          const bar = document.createElement("span");
          bar.className = "morse-bar";
          bar.style.top = `${top}vh`;
          bar.style.height = `${height}vh`;
          group.append(bar);
        }
        edge.append(group);
      }
      container.append(edge);
      edges[side] = edge;
    }
    root.append(container);
    this.edges = edges;
  }

  private stateAt(timeSec: number): Record<Side, EdgeState> {
    const result: Record<Side, EdgeState> = {
      left: { shape: null, color: COLOR_TEXT },
      right: { shape: null, color: COLOR_ACCENT },
    };

    // 第一段：左右交替，白色。两侧独立计算、不 break，相邻句在时间上重叠时各自照常显示
    for (const msg of STANZA1) {
      const shape = pulseShape(msg.pattern, msg.startSec, timeSec);
      if (shape) result[msg.side] = { shape, color: COLOR_TEXT };
    }

    // 第二段：左右同时出现，左白右红，按固定格数循环
    const { startSec, loops, loopSec, left, right } = STANZA2;
    const elapsed = timeSec - startSec;
    if (elapsed >= 0) {
      const loop = Math.floor(elapsed / loopSec);
      if (loop < loops) {
        const local = elapsed - loop * loopSec;
        const leftShape = pulseShape(left, 0, local);
        const rightShape = pulseShape(right, 0, local);
        if (leftShape) result.left = { shape: leftShape, color: COLOR_TEXT };
        if (rightShape) result.right = { shape: rightShape, color: COLOR_ACCENT };
      }
    }

    return result;
  }

  private apply(side: Side, state: EdgeState): void {
    const key = `${state.shape ?? ""}|${state.color}`;
    if (this.lastKey[side] === key) return;
    this.lastKey[side] = key;
    const edge = this.edges[side];
    edge.style.setProperty("--morse-color", state.color);
    if (state.shape) edge.dataset.shape = state.shape;
    else delete edge.dataset.shape;
  }

  renderAt(timeSec: number): void {
    const state = this.stateAt(timeSec);
    this.apply("left", state.left);
    this.apply("right", state.right);
  }
}
