/**
 * Frame-rate capper (60fps desktop / 45fps mobile) and adaptive particle scaler.
 * Automatically lowers rendered flake count if sustained FPS drops, and recovers when smooth.
 */
export class AdaptiveFpsGuard {
  private _scale = 1;
  private readonly samples: number[] = [];

  /** Current active particle scale factor in `[0.35, 1]`. */
  get scale(): number {
    return this._scale;
  }

  /** Returns `true` when enough time has elapsed for the next capped frame. */
  shouldRender(elapsedMs: number, isMobile: boolean): boolean {
    const targetFps = isMobile ? 45 : 60;
    const minFrameMs = 1000 / targetFps;
    return elapsedMs >= minFrameMs * 0.92;
  }

  /** Records a rendered frame delta and adjusts `scale` every 24 frames. */
  recordFrame(elapsedMs: number, isMobile: boolean): void {
    if (elapsedMs <= 0) {
      return;
    }

    this.samples.push(1000 / elapsedMs);
    if (this.samples.length < 24) {
      return;
    }

    let sum = 0;
    for (let i = 0; i < this.samples.length; i++) {
      sum += this.samples[i];
    }
    const avgFps = sum / this.samples.length;
    this.samples.length = 0;

    const lowThreshold = isMobile ? 24 : 32;
    const recoverThreshold = isMobile ? 38 : 50;

    if (avgFps < lowThreshold && this._scale > 0.35) {
      this._scale = Math.max(0.35, Math.round((this._scale - 0.15) * 100) / 100);
    } else if (avgFps > recoverThreshold && this._scale < 1) {
      this._scale = Math.min(1, Math.round((this._scale + 0.1) * 100) / 100);
    }
  }

  reset(): void {
    this._scale = 1;
    this.samples.length = 0;
  }
}
