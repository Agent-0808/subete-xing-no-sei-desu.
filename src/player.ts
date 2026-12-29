export interface PlayerCallbacks {
  onEnded?: () => void;
}

/**
 * 播放时钟：音频可用时以 audio.currentTime 为准；
 * 音频缺失时退回到内部时钟，仍可播放/暂停/拖动做无声预览。
 */
export class Player {
  private readonly audio: HTMLAudioElement;
  private readonly callbacks: PlayerCallbacks;
  private volumeLevel = 1;
  private audioReady = false;
  private fallbackDurationSec = 0;
  private internalTimeSec = 0;
  private internalStartedMs = 0;
  private internalPlaying = false;

  constructor(audioSrc: string, callbacks: PlayerCallbacks = {}) {
    this.callbacks = callbacks;
    this.audio = new Audio();
    this.audio.preload = "auto";
    this.audio.src = audioSrc;
    this.audio.volume = this.volumeLevel;
    this.audio.addEventListener("ended", () => this.callbacks.onEnded?.());
  }

  get volume(): number {
    return this.volumeLevel;
  }

  setVolume(value: number): void {
    this.volumeLevel = Math.min(Math.max(value, 0), 1);
    this.audio.volume = this.volumeLevel;
  }

  async init(fallbackDurationSec: number): Promise<boolean> {
    this.fallbackDurationSec = Math.max(0, fallbackDurationSec);
    const audio = this.audio;
    const ready = await new Promise<boolean>((resolve) => {
      let settled = false;
      const finish = (ok: boolean) => {
        if (settled) return;
        settled = true;
        window.clearTimeout(timer);
        audio.removeEventListener("loadedmetadata", onMeta);
        audio.removeEventListener("error", onError);
        resolve(ok);
      };
      const onMeta = () => finish(Number.isFinite(audio.duration) && audio.duration > 0);
      const onError = () => finish(false);
      const timer = window.setTimeout(() => finish(false), 4000);
      audio.addEventListener("loadedmetadata", onMeta);
      audio.addEventListener("error", onError);
      audio.load();
    });
    this.audioReady = ready;
    return ready;
  }

  setFallbackDuration(sec: number): void {
    this.fallbackDurationSec = Math.max(0, sec);
  }

  get usingAudio(): boolean {
    return this.audioReady;
  }

  get isPlaying(): boolean {
    return this.audioReady ? !this.audio.paused && !this.audio.ended : this.internalPlaying;
  }

  get duration(): number {
    return this.audioReady && Number.isFinite(this.audio.duration)
      ? this.audio.duration
      : this.fallbackDurationSec;
  }

  get currentTime(): number {
    if (this.audioReady) return this.audio.currentTime;
    if (!this.internalPlaying) return this.internalTimeSec;
    const elapsed = (performance.now() - this.internalStartedMs) / 1000;
    return Math.min(this.internalTimeSec + elapsed, this.fallbackDurationSec);
  }

  async play(): Promise<void> {
    if (this.isPlaying) return;
    if (this.audioReady) {
      await this.audio.play();
      return;
    }
    if (this.internalTimeSec >= this.fallbackDurationSec - 0.01) this.internalTimeSec = 0;
    this.internalStartedMs = performance.now();
    this.internalPlaying = true;
  }

  pause(): void {
    if (this.audioReady) {
      this.audio.pause();
      return;
    }
    if (!this.internalPlaying) return;
    this.internalTimeSec = this.currentTime;
    this.internalPlaying = false;
  }

  async toggle(): Promise<void> {
    if (this.isPlaying) this.pause();
    else await this.play();
  }

  seek(sec: number): void {
    const clamped = Math.min(Math.max(sec, 0), this.duration);
    if (this.audioReady) {
      this.audio.currentTime = clamped;
      return;
    }
    this.internalTimeSec = clamped;
    if (this.internalPlaying) this.internalStartedMs = performance.now();
  }

  /** 每帧调用，处理内部时钟走到结尾的情况 */
  tick(): void {
    if (this.audioReady || !this.internalPlaying) return;
    if (this.currentTime >= this.fallbackDurationSec) {
      this.internalTimeSec = this.fallbackDurationSec;
      this.internalPlaying = false;
      this.callbacks.onEnded?.();
    }
  }
}
