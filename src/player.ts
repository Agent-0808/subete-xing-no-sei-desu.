import { CONFIG } from "./config";

/** 音频加载状态：loading 加载中，ready 可播放，timeout 超时后仍在后台等待，error 确认失败 */
export type AudioStatus = "loading" | "ready" | "timeout" | "error";

export interface PlayerCallbacks {
  onEnded?: () => void;
  /** 音频状态变化；超时后迟到就绪也会从 timeout 切换到 ready */
  onStatusChange?: (status: AudioStatus) => void;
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
  private status: AudioStatus = "loading";
  private retryCount = 0;
  private retryTimer: number | null = null;
  private initSettled: ((status: AudioStatus) => void) | null = null;
  private fallbackDurationSec = 0;
  private internalTimeSec = 0;
  private internalStartedMs = 0;
  private internalPlaying = false;

  constructor(callbacks: PlayerCallbacks = {}) {
    this.callbacks = callbacks;
    this.audio = new Audio();
    this.audio.preload = "auto";
    this.audio.volume = this.volumeLevel;
    this.audio.addEventListener("ended", () => this.callbacks.onEnded?.());
    // 常驻监听：首次就绪与超时后的迟到就绪都走这里
    this.audio.addEventListener("loadedmetadata", () => this.handleMetadata());
    this.audio.addEventListener("error", () => this.handleError());
  }

  get volume(): number {
    return this.volumeLevel;
  }

  setVolume(value: number): void {
    this.volumeLevel = Math.min(Math.max(value, 0), 1);
    this.audio.volume = this.volumeLevel;
  }

  /**
   * 开始加载音频并等待首次结果（ready / timeout / error）。
   * 超时只表示暂时没就绪，不判失败：保留监听，迟到就绪时通过 onStatusChange 通知。
   */
  async init(audioSrc: string, fallbackDurationSec: number): Promise<AudioStatus> {
    this.fallbackDurationSec = Math.max(0, fallbackDurationSec);
    if (this.audioReady) return "ready";
    if (this.status === "error") return "error";
    if (!this.audio.src) this.audio.src = audioSrc;
    return new Promise<AudioStatus>((resolve) => {
      let settled = false;
      const finish = (status: AudioStatus) => {
        if (settled) return;
        settled = true;
        window.clearTimeout(timer);
        this.initSettled = null;
        resolve(status);
      };
      this.initSettled = finish;
      const timer = window.setTimeout(() => {
        this.setStatus("timeout");
        finish("timeout");
      }, CONFIG.audio.loadTimeoutMs);
    });
  }

  private handleMetadata(): void {
    const audio = this.audio;
    if (!(Number.isFinite(audio.duration) && audio.duration > 0)) return;
    this.clearRetryTimer();
    if (this.audioReady) return;
    // 切回音频时钟前先取内部时钟进度并对齐，避免时间跳变
    const internalTime = this.currentTime;
    this.audioReady = true;
    if (internalTime > 0) audio.currentTime = Math.min(internalTime, audio.duration);
    if (this.internalPlaying) {
      this.internalPlaying = false;
      void audio.play().catch(() => {});
    }
    this.setStatus("ready");
  }

  private handleError(): void {
    if (this.audioReady) return;
    const code = this.audio.error?.code;
    // 网络类错误多为瞬时问题，重试若干次；文件不存在、格式不支持、解码失败直接判失败
    const retryable = code === MediaError.MEDIA_ERR_NETWORK || code === MediaError.MEDIA_ERR_ABORTED;
    if (retryable && this.retryCount < CONFIG.audio.retryCount) {
      this.retryCount += 1;
      this.clearRetryTimer();
      this.retryTimer = window.setTimeout(() => {
        this.retryTimer = null;
        this.audio.load();
      }, CONFIG.audio.retryDelayMs * this.retryCount);
      return;
    }
    this.clearRetryTimer();
    this.setStatus("error");
  }

  private setStatus(status: AudioStatus): void {
    if (this.status === status) return;
    this.status = status;
    this.callbacks.onStatusChange?.(status);
    this.initSettled?.(status);
  }

  private clearRetryTimer(): void {
    if (this.retryTimer === null) return;
    window.clearTimeout(this.retryTimer);
    this.retryTimer = null;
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
