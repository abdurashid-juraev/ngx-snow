import { RgbColor, parseCssColor, toRgbaString } from '../utils/snowfall-color.utils';

const DRIFT_BINS = 72;
const DRIFT_KERNEL = [0.25, 0.6, 1, 0.6, 0.25] as const;
const DRIFT_KERNEL_HALF = 2;

const DRIFT_PARAMS = {
  maxHeightFull: 28,
  maxHeightContained: 20,
  containedHeightRatio: 0.12,
  baseDeposit: 0.45,
  layerDepositStep: 0.25,
  meltRatePerSec: 0.06,
  smoothRatePerSec: 1.4,
  maxSmoothFactor: 0.25,
  minVisibleHeight: 0.1,
  gradientHeight: 32,
} as const;

/**
 * Lightweight heightmap-based bottom snowdrift renderer.
 * Uses double-buffered `Float32Array` bins (0 per-frame allocations) with symmetric relaxation,
 * theme-aware cached gradients, and midpoint quadratic Bézier smoothing.
 */
export class SnowdriftLayer {
  private readonly heights = new Float32Array(DRIFT_BINS);
  private readonly scratch = new Float32Array(DRIFT_BINS);
  private hasSnow = false;

  private gradient: CanvasGradient | null = null;
  private gradientWidth = 0;
  private gradientHeight = 0;
  private gradientDark: boolean | null = null;
  private gradientColorKey: string | null = null;

  get active(): boolean {
    return this.hasSnow;
  }

  invalidateGradient(): void {
    this.gradient = null;
  }

  reset(): void {
    this.heights.fill(0);
    this.scratch.fill(0);
    this.hasSnow = false;
  }

  deposit(x: number, layer: 0 | 1 | 2, width: number, height: number, contained: boolean): void {
    if (width <= 0 || height <= 0) {
      return;
    }

    const maxDrift = this.getMaxHeight(height, contained);
    const centerBin = Math.max(
      0,
      Math.min(DRIFT_BINS - 1, Math.floor((x / width) * (DRIFT_BINS - 1)))
    );
    const amount = DRIFT_PARAMS.baseDeposit + layer * DRIFT_PARAMS.layerDepositStep;

    for (let offset = -DRIFT_KERNEL_HALF; offset <= DRIFT_KERNEL_HALF; offset++) {
      const bin = centerBin + offset;
      if (bin >= 0 && bin < DRIFT_BINS) {
        const weight = DRIFT_KERNEL[offset + DRIFT_KERNEL_HALF];
        this.heights[bin] = Math.min(maxDrift, this.heights[bin] + amount * weight);
      }
    }
    this.hasSnow = true;
  }

  relax(dt: number, height: number, contained: boolean): void {
    if (!this.hasSnow) {
      return;
    }

    const melt = dt * DRIFT_PARAMS.meltRatePerSec;
    const smooth = Math.min(DRIFT_PARAMS.maxSmoothFactor, dt * DRIFT_PARAMS.smoothRatePerSec);
    const maxDrift = this.getMaxHeight(height, contained);
    const src = this.heights;
    const dst = this.scratch;
    let anySnow = false;

    for (let i = 0; i < DRIFT_BINS; i++) {
      let h = src[i] - melt;
      const left = i > 0 ? src[i - 1] : src[1];
      const right = i < DRIFT_BINS - 1 ? src[i + 1] : src[DRIFT_BINS - 2];
      h += ((left + right) * 0.5 - h) * smooth;

      if (h > DRIFT_PARAMS.minVisibleHeight) {
        dst[i] = Math.min(maxDrift, h);
        anySnow = true;
      } else {
        dst[i] = 0;
      }
    }

    src.set(dst);
    this.hasSnow = anySnow;
  }

  render(
    ctx: CanvasRenderingContext2D,
    width: number,
    height: number,
    dpr: number,
    isDark: boolean,
    driftColors: readonly string[] | null = null
  ): void {
    if (!this.hasSnow || width <= 0 || height <= 0) {
      return;
    }

    const grad = this.getGradient(ctx, width, height, isDark, driftColors);
    const step = width / (DRIFT_BINS - 1);

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(0, height);
    ctx.lineTo(0, height - this.heights[0]);
    ctx.lineTo(step * 0.5, height - (this.heights[0] + this.heights[1]) * 0.5);

    for (let i = 1; i < DRIFT_BINS - 1; i++) {
      const x1 = i * step;
      const y1 = height - this.heights[i];
      const x2 = (i + 1) * step;
      const y2 = height - this.heights[i + 1];
      ctx.quadraticCurveTo(x1, y1, (x1 + x2) * 0.5, (y1 + y2) * 0.5);
    }

    ctx.lineTo(width, height - this.heights[DRIFT_BINS - 1]);
    ctx.lineTo(width, height);
    ctx.closePath();
    ctx.fill();
  }

  private getMaxHeight(height: number, contained: boolean): number {
    return contained
      ? Math.min(DRIFT_PARAMS.maxHeightContained, height * DRIFT_PARAMS.containedHeightRatio)
      : DRIFT_PARAMS.maxHeightFull;
  }

  private getGradient(
    ctx: CanvasRenderingContext2D,
    width: number,
    height: number,
    isDark: boolean,
    driftColors: readonly string[] | null
  ): CanvasGradient {
    const colorKey = driftColors && driftColors.length > 0 ? driftColors.join('|') : '';
    const isMultiColor = (driftColors?.length ?? 0) > 1;
    const widthChanged = isMultiColor && this.gradientWidth !== width;

    if (
      !this.gradient ||
      widthChanged ||
      this.gradientHeight !== height ||
      this.gradientDark !== isDark ||
      this.gradientColorKey !== colorKey
    ) {
      const topY = Math.max(0, height - DRIFT_PARAMS.gradientHeight);
      const parsed: RgbColor[] = [];
      if (driftColors) {
        for (const color of driftColors) {
          const rgb = parseCssColor(color);
          if (rgb) {
            parsed.push(rgb);
          }
        }
      }

      let grad: CanvasGradient;
      if (parsed.length >= 2) {
        grad = ctx.createLinearGradient(0, topY, width, height);
        const alpha = isDark ? 0.78 : 0.56;
        const lastIdx = parsed.length - 1;
        for (let i = 0; i < parsed.length; i++) {
          grad.addColorStop(i / lastIdx, toRgbaString(parsed[i], alpha));
        }
      } else if (parsed.length === 1) {
        grad = ctx.createLinearGradient(0, topY, 0, height);
        grad.addColorStop(0, toRgbaString(parsed[0], isDark ? 0.82 : 0.62));
        grad.addColorStop(1, toRgbaString(parsed[0], isDark ? 0.56 : 0.34));
      } else {
        grad = ctx.createLinearGradient(0, topY, 0, height);
        if (isDark) {
          grad.addColorStop(0, 'rgba(240, 248, 255, 0.82)');
          grad.addColorStop(1, 'rgba(205, 228, 250, 0.58)');
        } else {
          grad.addColorStop(0, 'rgba(186, 218, 247, 0.62)');
          grad.addColorStop(1, 'rgba(147, 197, 253, 0.34)');
        }
      }

      this.gradient = grad;
      this.gradientWidth = width;
      this.gradientHeight = height;
      this.gradientDark = isDark;
      this.gradientColorKey = colorKey;
    }
    return this.gradient;
  }
}
