import { CONFIG } from "./config";
import { createTextMeasurer, layoutHuman, type HumanLayout } from "./human";
import { lookupTranslation, type SaveDict } from "./save";
import type { Timeline } from "./timeline";
import type { LineKind, Wordtype } from "./types";

interface StageLine {
  element: HTMLDivElement;
  kind: LineKind;
  startSec: number;
  height: number;
}

export class Stage {
  private readonly root: HTMLElement;
  private readonly lexicon: Record<string, Wordtype>;
  private lines: StageLine[] = [];
  private viewportHeight = window.innerHeight;
  private crossDurationSec = CONFIG.scroll.defaultCrossDurationSec;
  private measurer: ((text: string) => number) | null = null;

  constructor(root: HTMLElement, lexicon: Record<string, Wordtype>) {
    this.root = root;
    this.lexicon = lexicon;
  }

  setTimeline(timeline: Timeline): void {
    this.root.replaceChildren();
    this.lines = timeline.lines.map((line) => {
      const element = document.createElement("div");
      element.className = "line";
      element.dataset.kind = line.kind;
      for (const token of line.tokens) {
        const tokenEl = document.createElement("span");
        tokenEl.className = "token";
        tokenEl.dataset.token = token;
        tokenEl.dataset.pos = this.lexicon[token] ?? "unknown";

        const glyph = document.createElement("span");
        glyph.className = "glyph";
        glyph.textContent = token;

        // 预留给未来玩家存档译文，当前为空，不显示
        const human = document.createElement("span");
        human.className = "human";

        tokenEl.append(glyph, human);
        element.append(tokenEl);
      }
      // 预留给未来显示日文原文，位于外星字与人类译文下方，默认隐藏但已占位
      const original = document.createElement("div");
      original.className = "original";
      original.lang = "ja";
      original.textContent = line.original;
      element.append(original);
      this.root.append(element);
      return { element, kind: line.kind, startSec: line.startSec, height: 0 };
    });
    this.refreshLayout();
  }

  setCrossDuration(sec: number): void {
    this.crossDurationSec = sec;
  }

  private getMeasurer(): (text: string) => number {
    if (!this.measurer) {
      const sample = this.root.querySelector<HTMLElement>(".human");
      const family = sample ? getComputedStyle(sample).fontFamily : "sans-serif";
      this.measurer = createTextMeasurer(family);
    }
    return this.measurer;
  }

  private layoutTranslation(text: string): HumanLayout {
    return layoutHuman(text, {
      baseScale: CONFIG.font.humanScale,
      measure: this.getMeasurer(),
    });
  }

  /** 把导入存档中的玩家译文写入每个 token 下方的 .human；无译文显示半透明 ?；null 表示清除 */
  setDictionary(dict: SaveDict | null): void {
    const active = Boolean(dict && Object.keys(dict).length > 0);
    if (active) this.root.dataset.human = "on";
    else delete this.root.dataset.human;
    this.root.querySelectorAll<HTMLElement>(".token").forEach((tokenEl) => {
      const human = tokenEl.querySelector<HTMLElement>(".human");
      if (!human) return;
      if (!active || !dict) {
        human.textContent = "";
        human.classList.remove("missing");
        human.style.removeProperty("--human-font-scale");
        return;
      }
      const translation = lookupTranslation(dict, tokenEl.dataset.token ?? "");
      const missing = translation === undefined;
      const layout = this.layoutTranslation(missing ? "?" : translation);
      human.textContent = layout.lines.join("\n");
      human.classList.toggle("missing", missing);
      human.style.setProperty("--human-font-scale", String(layout.fontScaleEm));
    });
    this.refreshLayout();
  }

  refreshLayout(): void {
    this.viewportHeight = window.innerHeight;
    for (const line of this.lines) {
      line.height = line.element.getBoundingClientRect().height;
    }
  }

  /**
   * 逐句匀速上滚：第 i 行在 startSec 时刻从画面底部进入，
   * 位置 y = H - (t - start) * speed，中途不停留，完全离开顶部后隐藏。
   */
  renderAt(timeSec: number): void {
    const viewport = this.viewportHeight;
    for (const line of this.lines) {
      const elapsed = timeSec - line.startSec;
      if (elapsed < 0) {
        line.element.classList.remove("visible");
        continue;
      }
      const speed = (viewport + line.height) / this.crossDurationSec;
      const y = viewport - elapsed * speed;
      if (y >= viewport || y + line.height <= 0) {
        line.element.classList.remove("visible");
        continue;
      }
      line.element.style.transform = `translate3d(0, ${y.toFixed(2)}px, 0)`;
      line.element.classList.add("visible");
    }
  }
}
