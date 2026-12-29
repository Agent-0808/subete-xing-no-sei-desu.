export interface LrcEntry {
  timeSec: number;
  text: string;
}

export interface LrcParseResult {
  entries: LrcEntry[];
  offsetSec: number;
}

const LEADING_TIME_TAG = /^\[(\d{1,3}):(\d{1,2})(?:[.:](\d{1,3}))?\]/;

export function parseLrc(source: string): LrcParseResult {
  const entries: LrcEntry[] = [];
  let offsetSec = 0;

  for (const rawLine of source.replace(/^\uFEFF/, "").split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line) continue;

    const offsetMatch = line.match(/^\[offset:\s*([+-]?\d+)\s*\]$/i);
    if (offsetMatch) {
      offsetSec = Number(offsetMatch[1]) / 1000;
      continue;
    }

    const times: number[] = [];
    let rest = line;
    for (;;) {
      const match = rest.match(LEADING_TIME_TAG);
      if (!match) break;
      const minutes = Number(match[1]);
      const seconds = Number(match[2]);
      const frac = match[3] ? Number(match[3]) / 10 ** match[3].length : 0;
      times.push(minutes * 60 + seconds + frac);
      rest = rest.slice(match[0].length);
    }
    if (!times.length) continue;

    const text = rest.trim();
    for (const timeSec of times) entries.push({ timeSec, text });
  }

  entries.sort((a, b) => a.timeSec - b.timeSec);
  return { entries, offsetSec };
}
