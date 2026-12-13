import { SnowfallArea, SnowfallColor, SnowfallShape } from '../models/snowfall.models';
import { areSnowfallColorsEqual, resolvePaletteForTheme } from '../utils/snowfall-color.utils';
import { SnowfallSpriteCache, getSnowfallSpritePalette } from '../utils/snowfall-sprites';
import { isLowEndDevice, isMobileViewport } from '../utils/snowfall.utils';
import { AdaptiveFpsGuard } from './adaptive-fps-guard';
import { SnowfallThemeObserver } from './snowfall-theme-observer';
import { SnowdriftLayer } from './snowdrift-layer';

export interface SnowfallEngineOptions {
  area: SnowfallArea;
  shape: SnowfallShape;
  color?: SnowfallColor;
  intensity: number;
  speed: number;
  contained: boolean;
  interactiveWind: boolean;
  windGusts: boolean;
  cursorRepel: boolean;
  twinkle: boolean;
  accumulation: boolean;
  darkModeSelector: string;
  themeTransitionAttr: string;
  topbarHeight?: number | string;
}

interface Snowflake {
  x: number;
  y: number;
  vx: number;
  vy: number;
  layer: 0 | 1 | 2;
  size: number;
  fallSpeed: number;
  swayAmp: number;
  swayFreq: number;
  swayPhase: number;
  rotation: number;
  rotSpeed: number;
  opacity: number;
  twinklePhase: number;
  twinkleSpeed: number;
  kind: 'crystal' | 'soft';
  colorIndex: number;
}

const SPRITE_DRAW_SIZE = 64;
const SPRITE_HALF = 32;
const TOPBAR_HEIGHT = 150;
const RESIZE_DEBOUNCE_MS = 150;
const MOBILE_HEIGHT_JITTER_THRESHOLD = 90;
const FPS_DEGRADE_SCALE = 0.65;

const FLAKE_SIZE_RANGES: readonly [number, number][] = [
  [6, 10],
  [11, 17],
  [18, 26],
];
const FLAKE_SPEED_RANGES: readonly [number, number][] = [
  [18, 30],
  [34, 52],
  [56, 82],
];
const FLAKE_OPACITY_RANGES: readonly [number, number][] = [
  [0.35, 0.55],
  [0.55, 0.78],
  [0.75, 0.95],
];

const FLAKE_COUNT_PARAMS = {
  topbarAreaFactor: 0.35,
  pixelsPerFlake: 18000,
  minBaseContained: 10,
  minBaseFull: 24,
  maxBaseLowEnd: 65,
  maxBaseMobile: 75,
  maxBaseDesktop: 140,
  minTarget: 8,
} as const;

const WIND_PARAMS = {
  interactiveStrength: 2.2,
  responseExponent: 0.75,
  lerpRate: 4.5,
  baseSpeed: 24,
  layerSpeedStep: 20,
} as const;

const GUST_PARAMS = {
  timeWrap: Math.PI * 2000,
  primaryFreq: 0.55,
  primaryWeight: 0.6,
  secondaryFreq: 1.15,
  secondaryPhase: 0.9,
  secondaryWeight: 0.4,
  envelopeFreq: 0.38,
  envelopePhase: 0.45,
  amplitude: 3.4,
  lerpRate: 2.8,
  decayRate: 2.5,
  rotationBoost: 0.55,
  minActive: 0.01,
} as const;

const REPEL_PARAMS = {
  radius: 105,
  radiusSq: 105 * 105,
  maxSpeed: 260,
  baseForce: 135,
  layerForceStep: 45,
  swirlFactor: 0.22,
  impulseScale: 5.5,
  rotationScale: 0.05,
  dampRate: 3.8,
  stopEpsilon: 0.05,
  topMarginFactor: 1.5,
} as const;

const TWINKLE_PARAMS = {
  crystalBase: 0.52,
  crystalAmp: 0.48,
  softBase: 0.8,
  softAmp: 0.2,
  minAlpha: 0.12,
  minSpeed: 1.8,
  speedRange: 2.4,
} as const;

/**
 * Framework-agnostic HTML5 Canvas 2D snowfall rendering engine.
 * Handles 3-layer parallax physics, offscreen sprite blitting via `setTransform`,
 * mobile URL-bar resize jitter protection, off-screen `IntersectionObserver` pausing,
 * tab visibility pausing, View Transition pausing, and adaptive FPS scaling.
 */
export class SnowfallEngine {
  private ctx: CanvasRenderingContext2D | null = null;
  private spritePalette: readonly SnowfallSpriteCache[] = [];
  private resolvedColors: readonly string[] | null = null;
  private flakes: Snowflake[] = [];
  private options: SnowfallEngineOptions;

  private readonly fpsGuard = new AdaptiveFpsGuard();
  private readonly driftLayer = new SnowdriftLayer();
  private themeObserver: SnowfallThemeObserver | null = null;

  private rafId: number | null = null;
  private resizeTimerId: ReturnType<typeof setTimeout> | null = null;
  private resizeCleanup: (() => void) | null = null;
  private intersectionCleanup: (() => void) | null = null;
  private visibilityCleanup: (() => void) | null = null;
  private pointerCleanup: (() => void) | null = null;

  private width = 0;
  private height = 0;
  private dpr = 1;
  private lastFrameTime = 0;
  private isThemeTransitioning = false;
  private isInViewport = true;
  private isDark = true;
  private isMobile = false;
  private readonly isLowEnd = isLowEndDevice();

  private targetWind = 0;
  private currentWind = 0;
  private gustTime = 0;
  private currentGust = 0;

  private pointerClientX = -9999;
  private pointerClientY = -9999;
  private pointerLocalX = -9999;
  private pointerLocalY = -9999;
  private pointerActive = false;

  private readonly onFrame = (now: number): void => this.tick(now);

  constructor(
    private readonly canvas: HTMLCanvasElement,
    initialOptions: SnowfallEngineOptions
  ) {
    this.options = { ...initialOptions };
  }

  start(): void {
    if (this.ctx) {
      return;
    }

    const context = this.canvas.getContext('2d', { alpha: true });
    if (!context) {
      return;
    }
    this.ctx = context;

    this.themeObserver = new SnowfallThemeObserver(
      this.options.darkModeSelector,
      this.options.themeTransitionAttr,
      {
        onDarkModeChange: (isDark) => {
          this.isDark = isDark;
          this.refreshSprites();
        },
        onTransitionChange: (isTransitioning) => {
          this.isThemeTransitioning = isTransitioning;
          this.syncLoopState();
        },
      }
    );
    this.isDark = this.themeObserver.dark;
    this.isThemeTransitioning = this.themeObserver.transitioning;
    this.refreshSprites();
    this.themeObserver.start();

    this.updateCanvasDimensions(false);
    this.syncFlakes();

    this.setupResizeObserver();
    this.setupIntersectionObserver();
    this.setupVisibilityListener();
    if (this.needsPointerListener()) {
      this.setupPointerListener();
    }

    this.fpsGuard.reset();
    this.syncLoopState();
  }

  update(patch: Partial<SnowfallEngineOptions>): void {
    const prevContained = this.options.contained;
    const prevArea = this.options.area;
    const prevColor = this.options.color;
    const prevNeedsPointer = this.needsPointerListener();
    const prevAccumulation = this.isAccumulationActive();
    const prevWindGusts = this.options.windGusts;
    const prevDarkModeSelector = this.options.darkModeSelector;
    const prevThemeTransitionAttr = this.options.themeTransitionAttr;
    this.options = { ...this.options, ...patch };

    if (!this.ctx) {
      return;
    }

    if (
      prevDarkModeSelector !== this.options.darkModeSelector ||
      prevThemeTransitionAttr !== this.options.themeTransitionAttr
    ) {
      this.themeObserver?.destroy();
      this.themeObserver = new SnowfallThemeObserver(
        this.options.darkModeSelector,
        this.options.themeTransitionAttr,
        {
          onDarkModeChange: (isDark) => {
            this.isDark = isDark;
            this.refreshSprites();
          },
          onTransitionChange: (isTransitioning) => {
            this.isThemeTransitioning = isTransitioning;
            this.syncLoopState();
          },
        }
      );
      const nextDark = this.themeObserver.dark;
      this.isThemeTransitioning = this.themeObserver.transitioning;
      this.themeObserver.start();
      if (nextDark !== this.isDark) {
        this.isDark = nextDark;
        this.refreshSprites();
      }
      this.syncLoopState();
    } else if (!areSnowfallColorsEqual(prevColor, this.options.color)) {
      this.refreshSprites();
    }

    if (prevContained !== this.options.contained) {
      this.teardownResizeObserver();
      this.teardownIntersectionObserver();
      this.setupResizeObserver();
      this.setupIntersectionObserver();
      this.syncLoopState();
    } else if (prevArea !== this.options.area) {
      // Area switch changes the canvas CSS height only after the host re-renders,
      // so (re)attach the canvas ResizeObserver to re-measure once layout settles.
      this.teardownResizeObserver();
      this.setupResizeObserver();
    }

    const nextNeedsPointer = this.needsPointerListener();
    if (prevNeedsPointer !== nextNeedsPointer) {
      this.teardownPointerListener();
      if (nextNeedsPointer) {
        this.setupPointerListener();
      }
    }

    if (!this.options.interactiveWind) {
      this.targetWind = 0;
      this.currentWind = 0;
    }
    if (!prevWindGusts && this.options.windGusts) {
      this.gustTime = 0;
    }
    if (!this.options.cursorRepel) {
      this.pointerActive = false;
    }
    if (prevAccumulation && !this.isAccumulationActive()) {
      this.driftLayer.reset();
    }

    this.updateCanvasDimensions(false);
    this.syncFlakes();
  }

  destroy(): void {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    if (this.resizeTimerId !== null) {
      clearTimeout(this.resizeTimerId);
      this.resizeTimerId = null;
    }
    this.teardownResizeObserver();
    this.teardownIntersectionObserver();
    this.themeObserver?.destroy();
    this.themeObserver = null;
    this.visibilityCleanup?.();
    this.visibilityCleanup = null;
    this.teardownPointerListener();

    this.canvas.width = 0;
    this.canvas.height = 0;

    this.ctx = null;
    this.spritePalette = [];
    this.resolvedColors = null;
    this.flakes = [];
    this.width = 0;
    this.height = 0;
    this.dpr = 1;
    this.isInViewport = true;
    this.targetWind = 0;
    this.currentWind = 0;
    this.gustTime = 0;
    this.currentGust = 0;
    this.pointerActive = false;
    this.driftLayer.reset();
    this.driftLayer.invalidateGradient();
    this.fpsGuard.reset();
  }

  private updateCanvasDimensions(ignoreMobileHeightJitter: boolean): void {
    const canvas = this.ctx?.canvas;
    if (!canvas) {
      return;
    }

    const nextDpr = Math.min(window.devicePixelRatio || 1, 2);
    this.isMobile = isMobileViewport();
    let nextWidth: number;
    let nextHeight: number;

    if (this.options.contained) {
      const target = canvas.parentElement ?? canvas;
      const rect =
        typeof target.getBoundingClientRect === 'function' ? target.getBoundingClientRect() : null;
      nextWidth = Math.round(rect?.width || target.clientWidth || 320);
      nextHeight = Math.round(rect?.height || target.clientHeight || 200);
    } else {
      nextWidth = window.innerWidth || 1024;
      if (this.options.area === 'topbar') {
        if (typeof this.options.topbarHeight === 'number' && this.options.topbarHeight > 0) {
          nextHeight = Math.round(this.options.topbarHeight);
        } else {
          const measured = Math.round(
            (typeof canvas.getBoundingClientRect === 'function'
              ? canvas.getBoundingClientRect().height
              : 0) ||
              canvas.clientHeight ||
              0
          );
          nextHeight = measured > 0 ? measured : TOPBAR_HEIGHT;
        }
      } else {
        nextHeight = window.innerHeight || 768;
      }

      // Ignore minor vertical-only resizes caused by mobile browser URL bar show/hide
      if (
        ignoreMobileHeightJitter &&
        this.isMobile &&
        this.width === nextWidth &&
        this.height > 0 &&
        Math.abs(this.height - nextHeight) < MOBILE_HEIGHT_JITTER_THRESHOLD
      ) {
        return;
      }
    }

    const targetCanvasWidth = Math.round(nextWidth * nextDpr);
    const targetCanvasHeight = Math.round(nextHeight * nextDpr);

    if (
      this.width === nextWidth &&
      this.height === nextHeight &&
      this.dpr === nextDpr &&
      canvas.width === targetCanvasWidth &&
      canvas.height === targetCanvasHeight
    ) {
      return;
    }

    const prevWidth = this.width;
    const prevHeight = this.height;

    this.dpr = nextDpr;
    this.width = nextWidth;
    this.height = nextHeight;

    canvas.width = targetCanvasWidth;
    canvas.height = targetCanvasHeight;

    // Proportionally remap existing flakes so shrinking/rotating never clumps particles on an edge
    if (prevWidth > 0 && prevHeight > 0 && this.flakes.length > 0) {
      const scaleX = nextWidth / prevWidth;
      const scaleY = nextHeight / prevHeight;
      for (let i = 0; i < this.flakes.length; i++) {
        this.flakes[i].x *= scaleX;
        this.flakes[i].y *= scaleY;
      }
    }
  }

  private syncFlakes(): void {
    const isMobile = this.isMobile;
    const lowEnd = this.isLowEnd;
    const isContained = this.options.contained;
    const areaFactor = !isContained && this.options.area === 'topbar' ? FLAKE_COUNT_PARAMS.topbarAreaFactor : 1;

    const baseCount = Math.round(
      ((this.width * (this.height / areaFactor)) / FLAKE_COUNT_PARAMS.pixelsPerFlake) * areaFactor
    );
    const minBase = isContained ? FLAKE_COUNT_PARAMS.minBaseContained : FLAKE_COUNT_PARAMS.minBaseFull;
    const maxBase = lowEnd
      ? FLAKE_COUNT_PARAMS.maxBaseLowEnd
      : isMobile
        ? FLAKE_COUNT_PARAMS.maxBaseMobile
        : FLAKE_COUNT_PARAMS.maxBaseDesktop;
    const clampedBase = Math.max(minBase, Math.min(maxBase, baseCount));
    const targetCount = Math.max(
      FLAKE_COUNT_PARAMS.minTarget,
      Math.round((clampedBase * this.options.intensity) / 100)
    );

    if (this.flakes.length < targetCount) {
      const needed = targetCount - this.flakes.length;
      for (let i = 0; i < needed; i++) {
        this.flakes.push(this.createFlake(true));
      }
    } else if (this.flakes.length > targetCount) {
      this.flakes.length = targetCount;
    }

    for (let i = 0; i < this.flakes.length; i++) {
      this.flakes[i].kind = this.resolveFlakeKind(this.options.shape, i);
      this.flakes[i].colorIndex = i;
    }
  }

  private createFlake(randomY: boolean): Snowflake {
    const roll = Math.random();
    const layer: 0 | 1 | 2 = roll < 0.45 ? 0 : roll < 0.8 ? 1 : 2;

    const [minSize, maxSize] = FLAKE_SIZE_RANGES[layer];
    const [minSpeed, maxSpeed] = FLAKE_SPEED_RANGES[layer];
    const [minOp, maxOp] = FLAKE_OPACITY_RANGES[layer];

    return {
      x: Math.random() * (this.width || 1024),
      y: randomY ? Math.random() * (this.height || 768) : -32,
      vx: 0,
      vy: 0,
      layer,
      size: minSize + Math.random() * (maxSize - minSize),
      fallSpeed: minSpeed + Math.random() * (maxSpeed - minSpeed),
      swayAmp: 12 + layer * 10 + Math.random() * 14,
      swayFreq: 0.45 + Math.random() * 0.65,
      swayPhase: Math.random() * Math.PI * 2,
      rotation: Math.random() * Math.PI * 2,
      rotSpeed: (Math.random() - 0.5) * (0.4 + layer * 0.25),
      opacity: minOp + Math.random() * (maxOp - minOp),
      twinklePhase: Math.random() * Math.PI * 2,
      twinkleSpeed: TWINKLE_PARAMS.minSpeed + Math.random() * TWINKLE_PARAMS.speedRange,
      kind: this.resolveFlakeKind(this.options.shape, Math.floor(Math.random() * 10)),
      colorIndex: Math.floor(Math.random() * 16),
    };
  }

  private refreshSprites(): void {
    this.resolvedColors = resolvePaletteForTheme(this.options.color, this.isDark);
    this.spritePalette = getSnowfallSpritePalette(this.isDark, this.resolvedColors);
    this.driftLayer.invalidateGradient();
  }

  private resolveFlakeKind(shape: SnowfallShape, index: number): 'crystal' | 'soft' {
    if (shape === 'crystal') {
      return 'crystal';
    }
    if (shape === 'soft') {
      return 'soft';
    }
    return index % 3 === 0 ? 'crystal' : 'soft';
  }

  private isPaused(): boolean {
    return (
      document.hidden ||
      this.isThemeTransitioning ||
      !this.isInViewport ||
      !this.ctx ||
      this.spritePalette.length === 0
    );
  }

  private syncLoopState(): void {
    if (this.isPaused()) {
      if (this.rafId !== null) {
        cancelAnimationFrame(this.rafId);
        this.rafId = null;
      }
      return;
    }

    if (this.rafId === null) {
      this.lastFrameTime = performance.now();
      this.rafId = requestAnimationFrame(this.onFrame);
    }
  }

  private tick(now: number): void {
    if (this.isPaused()) {
      this.rafId = null;
      return;
    }

    this.rafId = requestAnimationFrame(this.onFrame);

    const isMobile = this.isMobile;
    const elapsedMs = now - this.lastFrameTime;

    if (!this.fpsGuard.shouldRender(elapsedMs, isMobile)) {
      return;
    }

    this.lastFrameTime = now;
    const dt = Math.min(elapsedMs / 1000, 0.1);

    this.fpsGuard.recordFrame(elapsedMs, isMobile);
    this.renderFrame(dt);
  }

  private renderFrame(dt: number): void {
    const ctx = this.ctx;
    const palette = this.spritePalette;
    const paletteLen = palette.length;
    if (!ctx || paletteLen === 0) {
      return;
    }

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);

    const speedFactor = this.options.speed / 100;
    const totalWind = this.updateWind(dt);
    const lowFpsDegraded = this.fpsGuard.scale < FPS_DEGRADE_SCALE;
    const twinkleEnabled = this.options.twinkle && !lowFpsDegraded;
    const accumActive = this.isAccumulationActive() && !lowFpsDegraded;
    const repelActive = this.updateLocalPointer();
    const damp = Math.max(0, 1 - dt * REPEL_PARAMS.dampRate);

    const activeCount = Math.max(1, Math.round(this.flakes.length * this.fpsGuard.scale));
    const dpr = this.dpr;

    for (let i = 0; i < activeCount; i++) {
      const flake = this.flakes[i];
      this.stepFlake(flake, dt, speedFactor, totalWind, repelActive, damp, accumActive);
      const alpha = twinkleEnabled ? this.computeTwinkleAlpha(flake, dt) : flake.opacity;

      const scale = (flake.size / SPRITE_DRAW_SIZE) * dpr;
      const cos = Math.cos(flake.rotation) * scale;
      const sin = Math.sin(flake.rotation) * scale;

      ctx.globalAlpha = alpha;
      ctx.setTransform(cos, sin, -sin, cos, flake.x * dpr, flake.y * dpr);
      const spriteSet = paletteLen === 1 ? palette[0] : palette[flake.colorIndex % paletteLen];
      const sprite = flake.kind === 'crystal' ? spriteSet.crystal : spriteSet.soft;
      ctx.drawImage(sprite, -SPRITE_HALF, -SPRITE_HALF);
    }

    ctx.globalAlpha = 1;

    if (accumActive && this.driftLayer.active) {
      this.driftLayer.relax(dt, this.height, this.options.contained);
      this.driftLayer.render(ctx, this.width, this.height, dpr, this.isDark, this.resolvedColors);
    }
  }

  private updateWind(dt: number): number {
    if (this.options.interactiveWind) {
      this.currentWind += (this.targetWind - this.currentWind) * Math.min(1, dt * WIND_PARAMS.lerpRate);
    } else {
      this.currentWind = 0;
    }

    if (this.options.windGusts) {
      this.gustTime += dt;
      if (this.gustTime > GUST_PARAMS.timeWrap) {
        this.gustTime -= GUST_PARAMS.timeWrap;
      }
      const wave =
        Math.sin(this.gustTime * GUST_PARAMS.primaryFreq) * GUST_PARAMS.primaryWeight +
        Math.sin(this.gustTime * GUST_PARAMS.secondaryFreq + GUST_PARAMS.secondaryPhase) *
          GUST_PARAMS.secondaryWeight;
      const envelope = Math.max(
        0,
        Math.sin(this.gustTime * GUST_PARAMS.envelopeFreq + GUST_PARAMS.envelopePhase)
      );
      const targetGust = wave * envelope * GUST_PARAMS.amplitude;
      this.currentGust += (targetGust - this.currentGust) * Math.min(1, dt * GUST_PARAMS.lerpRate);
    } else if (this.currentGust !== 0) {
      this.currentGust *= Math.max(0, 1 - dt * GUST_PARAMS.decayRate);
      if (Math.abs(this.currentGust) < GUST_PARAMS.minActive) {
        this.currentGust = 0;
      }
    }

    return this.currentWind + this.currentGust;
  }

  private updateLocalPointer(): boolean {
    if (!this.options.cursorRepel || !this.pointerActive) {
      return false;
    }

    if (this.options.contained) {
      const rect = this.canvas.getBoundingClientRect();
      this.pointerLocalX = this.pointerClientX - rect.left;
      this.pointerLocalY = this.pointerClientY - rect.top;
    } else {
      this.pointerLocalX = this.pointerClientX;
      this.pointerLocalY = this.pointerClientY;
    }

    return (
      this.pointerLocalX >= -REPEL_PARAMS.radius &&
      this.pointerLocalX <= this.width + REPEL_PARAMS.radius &&
      this.pointerLocalY >= -REPEL_PARAMS.radius &&
      this.pointerLocalY <= this.height + REPEL_PARAMS.radius
    );
  }

  private stepFlake(
    flake: Snowflake,
    dt: number,
    speedFactor: number,
    totalWind: number,
    repelActive: boolean,
    damp: number,
    accumActive: boolean
  ): void {
    flake.y += flake.fallSpeed * speedFactor * dt;
    flake.swayPhase += flake.swayFreq * dt;
    flake.rotation += (flake.rotSpeed + this.currentGust * GUST_PARAMS.rotationBoost) * speedFactor * dt;

    const windOffset = totalWind * (WIND_PARAMS.baseSpeed + flake.layer * WIND_PARAMS.layerSpeedStep) * dt;
    const swayOffset = Math.cos(flake.swayPhase) * flake.swayAmp * dt;
    flake.x += swayOffset + windOffset;

    if (repelActive) {
      const dx = flake.x - this.pointerLocalX;
      const dy = flake.y - this.pointerLocalY;
      const distSq = dx * dx + dy * dy;
      if (distSq > 0.01 && distSq < REPEL_PARAMS.radiusSq) {
        const dist = Math.sqrt(distSq);
        const strength =
          (1 - dist / REPEL_PARAMS.radius) *
          (REPEL_PARAMS.baseForce + flake.layer * REPEL_PARAMS.layerForceStep) *
          dt;
        const nx = dx / dist;
        const ny = dy / dist;
        const maxSpeed = REPEL_PARAMS.maxSpeed;
        flake.vx = Math.max(
          -maxSpeed,
          Math.min(maxSpeed, flake.vx + (nx - ny * REPEL_PARAMS.swirlFactor) * strength * REPEL_PARAMS.impulseScale)
        );
        flake.vy = Math.max(
          -maxSpeed,
          Math.min(maxSpeed, flake.vy + (ny + nx * REPEL_PARAMS.swirlFactor) * strength * REPEL_PARAMS.impulseScale)
        );
        flake.rotation += (nx >= 0 ? 1 : -1) * strength * REPEL_PARAMS.rotationScale;
      }
    }

    if (flake.vx !== 0 || flake.vy !== 0) {
      flake.x += flake.vx * dt;
      flake.y += flake.vy * dt;
      flake.vx *= damp;
      flake.vy *= damp;
      if (Math.abs(flake.vx) < REPEL_PARAMS.stopEpsilon) {
        flake.vx = 0;
      }
      if (Math.abs(flake.vy) < REPEL_PARAMS.stopEpsilon) {
        flake.vy = 0;
      }
      const minTopY = -flake.size * REPEL_PARAMS.topMarginFactor;
      if (flake.y < minTopY) {
        flake.y = minTopY;
        if (flake.vy < 0) {
          flake.vy = 0;
        }
      }
    }

    if (flake.y - flake.size > this.height) {
      if (accumActive) {
        this.driftLayer.deposit(flake.x, flake.layer, this.width, this.height, this.options.contained);
      }
      flake.y = -flake.size;
      flake.x = Math.random() * this.width;
      flake.vx = 0;
      flake.vy = 0;
    }
    if (flake.x < -flake.size) {
      flake.x = this.width + flake.size;
    } else if (flake.x > this.width + flake.size) {
      flake.x = -flake.size;
    }
  }

  private computeTwinkleAlpha(flake: Snowflake, dt: number): number {
    flake.twinklePhase += flake.twinkleSpeed * dt;
    const wave = 0.5 + 0.5 * Math.sin(flake.twinklePhase);
    const factor =
      flake.kind === 'crystal'
        ? TWINKLE_PARAMS.crystalBase + TWINKLE_PARAMS.crystalAmp * wave
        : TWINKLE_PARAMS.softBase + TWINKLE_PARAMS.softAmp * wave;
    return Math.min(1, Math.max(TWINKLE_PARAMS.minAlpha, flake.opacity * factor));
  }

  private needsPointerListener(): boolean {
    return this.options.interactiveWind || this.options.cursorRepel;
  }

  private isAccumulationActive(): boolean {
    return this.options.accumulation && (this.options.contained || this.options.area !== 'topbar');
  }

  private setupResizeObserver(): void {
    const scheduleResize = (ignoreMobileJitter: boolean): void => {
      if (this.resizeTimerId !== null) {
        clearTimeout(this.resizeTimerId);
      }
      this.resizeTimerId = setTimeout(() => {
        this.resizeTimerId = null;
        this.updateCanvasDimensions(ignoreMobileJitter);
        this.syncFlakes();
      }, RESIZE_DEBOUNCE_MS);
    };

    if (this.options.contained && typeof ResizeObserver !== 'undefined' && this.ctx?.canvas) {
      const target = this.ctx.canvas.parentElement ?? this.ctx.canvas;
      if (target instanceof Element) {
        const ro = new ResizeObserver(() => scheduleResize(false));
        ro.observe(target);
        this.resizeCleanup = () => ro.disconnect();
        return;
      }
    }

    const onWindowResize = (): void => scheduleResize(true);
    window.addEventListener('resize', onWindowResize, { passive: true });
    const removeWindowListener = (): void =>
      window.removeEventListener('resize', onWindowResize);

    // Topbar height comes from CSS (`--snow-topbar-height`, area class, media queries).
    // Observe the canvas itself so the backing store always matches its CSS box;
    // otherwise a stale (e.g. full-viewport) height squashes flakes vertically.
    const canvas = this.ctx?.canvas;
    if (
      this.options.area === 'topbar' &&
      typeof ResizeObserver !== 'undefined' &&
      canvas instanceof Element
    ) {
      const ro = new ResizeObserver(() => {
        this.updateCanvasDimensions(false);
        this.syncFlakes();
      });
      ro.observe(canvas);
      this.resizeCleanup = () => {
        ro.disconnect();
        removeWindowListener();
      };
      return;
    }

    this.resizeCleanup = removeWindowListener;
  }

  private teardownResizeObserver(): void {
    this.resizeCleanup?.();
    this.resizeCleanup = null;
  }

  private setupIntersectionObserver(): void {
    this.isInViewport = true;
    if (
      !this.options.contained ||
      typeof IntersectionObserver === 'undefined' ||
      !this.ctx?.canvas
    ) {
      return;
    }

    const target = this.ctx.canvas.parentElement ?? this.ctx.canvas;
    if (!(target instanceof Element)) {
      return;
    }

    const io = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (entry) {
          this.isInViewport = entry.isIntersecting;
          this.syncLoopState();
        }
      },
      { threshold: 0.01 }
    );
    io.observe(target);
    this.intersectionCleanup = () => io.disconnect();
  }

  private teardownIntersectionObserver(): void {
    this.intersectionCleanup?.();
    this.intersectionCleanup = null;
    this.isInViewport = true;
  }

  private setupVisibilityListener(): void {
    const onVisibilityChange = (): void => {
      this.syncLoopState();
    };
    document.addEventListener('visibilitychange', onVisibilityChange);
    this.visibilityCleanup = () =>
      document.removeEventListener('visibilitychange', onVisibilityChange);
  }

  private setupPointerListener(): void {
    const isFinePointer =
      typeof window.matchMedia !== 'function' || window.matchMedia('(pointer: fine)').matches;
    if (!isFinePointer) {
      return;
    }

    const onMouseMove = (event: MouseEvent): void => {
      if (this.options.interactiveWind) {
        const w = window.innerWidth || 1;
        const nx = Math.max(-1, Math.min(1, (event.clientX / w - 0.5) * 2));
        this.targetWind =
          Math.sign(nx) *
          Math.pow(Math.abs(nx), WIND_PARAMS.responseExponent) *
          WIND_PARAMS.interactiveStrength;
      }
      if (this.options.cursorRepel) {
        this.pointerClientX = event.clientX;
        this.pointerClientY = event.clientY;
        this.pointerActive = true;
      }
    };
    const onMouseLeave = (): void => {
      this.targetWind = 0;
      this.pointerActive = false;
    };

    window.addEventListener('mousemove', onMouseMove, { passive: true });
    document.documentElement?.addEventListener('mouseleave', onMouseLeave, { passive: true });
    this.pointerCleanup = () => {
      window.removeEventListener('mousemove', onMouseMove);
      document.documentElement?.removeEventListener('mouseleave', onMouseLeave);
    };
  }

  private teardownPointerListener(): void {
    this.pointerCleanup?.();
    this.pointerCleanup = null;
    this.pointerActive = false;
  }
}
