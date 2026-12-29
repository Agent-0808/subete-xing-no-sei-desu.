import { CONFIG } from "./config";
import { parseLrc } from "./lrc";
import type { LineData, SubeanaData, TimedLine } from "./types";

export type TimelineWarning =
  | { code: "lrcMissing" }
  | { code: "lrcNoOpening" }
  | { code: "lrcMismatch"; entries: number; lyrics: number; opening: number };

export interface Timeline {
  lines: TimedLine[];
  lyricLines: TimedLine[];
  openingNoticeLines: TimedLine[];
  endingNoticeLines: TimedLine[];
  warnings: TimelineWarning[];
  usingFallback: boolean;
}

function toTimed(
  kind: TimedLine["kind"],
  line: LineData,
  startSec: number,
  original = "",
): TimedLine {
  return { kind, tokens: [...line.tokens], startSec, original };
}

function buildUniformTimeline(data: SubeanaData): TimedLine[] {
  const ordered: Array<{ kind: TimedLine["kind"]; line: LineData }> = [
    ...data.notices.opening.map((line) => ({ kind: "opening-notice" as const, line })),
    ...data.stanzas.flatMap((stanza) => stanza.lines).map((line) => ({ kind: "lyric" as const, line })),
    ...data.notices.ending.map((line) => ({ kind: "ending-notice" as const, line })),
  ];
  return ordered.map((item, index) =>
    toTimed(item.kind, item.line, index * CONFIG.timeline.fallbackLineIntervalSec),
  );
}

export function buildTimeline(data: SubeanaData, lrcSource: string | null): Timeline {
  const warnings: TimelineWarning[] = [];
  const lyricData = data.stanzas.flatMap((stanza) => stanza.lines);
  const openingData = data.notices.opening;
  const endingData = data.notices.ending;
  let lines: TimedLine[];
  let usingFallback = false;

  if (lrcSource === null) {
    warnings.push({ code: "lrcMissing" });
    lines = buildUniformTimeline(data);
    usingFallback = true;
  } else {
    const parsed = parseLrc(lrcSource);
    const shift = parsed.offsetSec + CONFIG.timeline.lrcOffsetSec;
    const entries = parsed.entries.map((entry) => ({ ...entry, timeSec: entry.timeSec + shift }));
    const endingStart = CONFIG.timeline.endingNoticeStartSec + CONFIG.timeline.lrcOffsetSec;

    if (entries.length === lyricData.length + openingData.length + endingData.length) {
      const endingIndex = openingData.length + lyricData.length;
      lines = [
        ...openingData.map((line, index) =>
          toTimed("opening-notice", line, entries[index].timeSec, entries[index].text),
        ),
        ...lyricData.map((line, index) => {
          const entry = entries[openingData.length + index];
          return toTimed("lyric", line, entry.timeSec, entry.text);
        }),
        ...endingData.map((line, index) => {
          const entry = entries[endingIndex + index];
          return toTimed("ending-notice", line, entry.timeSec, entry.text);
        }),
      ];
    } else if (entries.length === lyricData.length + openingData.length) {
      lines = [
        ...openingData.map((line, index) =>
          toTimed("opening-notice", line, entries[index].timeSec, entries[index].text),
        ),
        ...lyricData.map((line, index) => {
          const entry = entries[openingData.length + index];
          return toTimed("lyric", line, entry.timeSec, entry.text);
        }),
        ...endingData.map((line) => toTimed("ending-notice", line, endingStart)),
      ];
    } else if (entries.length === lyricData.length) {
      warnings.push({ code: "lrcNoOpening" });
      lines = [
        ...lyricData.map((line, index) => {
          const entry = entries[index];
          return toTimed("lyric", line, entry.timeSec, entry.text);
        }),
        ...endingData.map((line) => toTimed("ending-notice", line, endingStart)),
      ];
    } else {
      warnings.push({
        code: "lrcMismatch",
        entries: entries.length,
        lyrics: lyricData.length,
        opening: openingData.length,
      });
      lines = buildUniformTimeline(data);
      usingFallback = true;
    }
  }

  lines.sort((a, b) => a.startSec - b.startSec);
  return {
    lines,
    lyricLines: lines.filter((line) => line.kind === "lyric"),
    openingNoticeLines: lines.filter((line) => line.kind === "opening-notice"),
    endingNoticeLines: lines.filter((line) => line.kind === "ending-notice"),
    warnings,
    usingFallback,
  };
}
