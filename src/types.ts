export type Wordtype = string;

export interface LineData {
  tokens: string[];
}

export interface StanzaData {
  lines: LineData[];
}

export interface NoticesData {
  opening: LineData[];
  ending: LineData[];
}

export interface SubeanaData {
  title: string;
  stanzas: StanzaData[];
  notices: NoticesData;
}

export interface LexiconData {
  words: Record<string, Wordtype>;
}

export type LineKind = "opening-notice" | "lyric" | "ending-notice";

export interface TimedLine {
  kind: LineKind;
  tokens: string[];
  startSec: number;
  /** LRC 中对应的日文原文，供未来在外星字下方显示原文 */
  original: string;
}
