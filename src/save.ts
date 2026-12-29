import { CONFIG } from "./config";

/** 游戏存档 dict：英文 token 名 -> 玩家填写的人类译文 */
export type SaveDict = Record<string, string>;

export type SaveErrorCode = "cryptoUnavailable" | "decrypt" | "parse" | "noDict";

export class SaveError extends Error {
  constructor(readonly code: SaveErrorCode) {
    super(code);
    this.name = "SaveError";
  }
}

const encode = (text: string): Uint8Array<ArrayBuffer> =>
  new Uint8Array(new TextEncoder().encode(text));

/** 游戏存档是 Base64(AES-128-CBC(JSON))，key 与 IV 都是 UTF-8 字符串 */
async function decryptSave(text: string): Promise<string> {
  if (!globalThis.crypto?.subtle) throw new SaveError("cryptoUnavailable");
  try {
    const key = await crypto.subtle.importKey(
      "raw",
      encode(CONFIG.save.key),
      "AES-CBC",
      false,
      ["decrypt"],
    );
    const bytes = Uint8Array.from(atob(text), (ch) => ch.charCodeAt(0));
    const plain = await crypto.subtle.decrypt(
      { name: "AES-CBC", iv: encode(CONFIG.save.iv) },
      key,
      bytes,
    );
    return new TextDecoder().decode(plain);
  } catch {
    throw new SaveError("decrypt");
  }
}

/** 读取 .sav（或明文 JSON）并返回其中的 dict 原始内容 */
export async function readSaveDict(source: Blob | string): Promise<SaveDict> {
  let text = (typeof source === "string" ? source : await source.text()).trim();
  if (!text.startsWith("{")) text = await decryptSave(text);
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    throw new SaveError("parse");
  }
  const dict = (data as { dict?: unknown } | null)?.dict;
  if (
    !dict ||
    typeof dict !== "object" ||
    Array.isArray(dict) ||
    !Object.values(dict).every((value) => typeof value === "string")
  ) {
    throw new SaveError("noDict");
  }
  return dict as SaveDict;
}

/** 去掉首尾空白，丢弃空串与代表未解锁的 "?" */
export function cleanDict(dict: SaveDict): SaveDict {
  const cleaned: SaveDict = {};
  for (const [word, raw] of Object.entries(dict)) {
    const note = raw.trim();
    if (note && note !== "?") cleaned[word] = note;
  }
  return cleaned;
}

/** 按 token 查译文；兼容部分存档里的 ":word" 键 */
export function lookupTranslation(dict: SaveDict | null, token: string): string | undefined {
  if (!dict) return undefined;
  return dict[token] ?? dict[`:${token}`];
}

export function loadStoredDict(): SaveDict | null {
  try {
    const raw = localStorage.getItem(CONFIG.save.storageKey);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return null;
    const entries = Object.entries(parsed).filter(([, value]) => typeof value === "string");
    return entries.length ? (Object.fromEntries(entries) as SaveDict) : null;
  } catch {
    return null;
  }
}

export function storeDict(dict: SaveDict): void {
  try {
    localStorage.setItem(CONFIG.save.storageKey, JSON.stringify(dict));
  } catch {
    // 忽略隐私模式或超出配额导致的存储失败
  }
}

export function clearStoredDict(): void {
  try {
    localStorage.removeItem(CONFIG.save.storageKey);
  } catch {
    // 忽略存储失败
  }
}
