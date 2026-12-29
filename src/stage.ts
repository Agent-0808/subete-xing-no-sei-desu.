import { CONFIG } from "./config";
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
