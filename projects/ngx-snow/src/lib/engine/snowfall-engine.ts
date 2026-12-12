import { SnowfallArea, SnowfallShape } from '../models/snowfall.models';
import { SnowfallSpriteCache, getSnowfallSprites } from '../utils/snowfall-sprites';
import { isLowEndDevice, isMobileViewport } from '../utils/snowfall.utils';
import { AdaptiveFpsGuard } from './adaptive-fps-guard';
import { SnowfallThemeObserver } from './snowfall-theme-observer';

export interface SnowfallEngineOptions {
  area: SnowfallArea;
  shape: SnowfallShape;
  intensity: number;
  speed: number;
  contained: boolean;
  interactiveWind: boolean;
  darkModeSelector: string;
  themeTransitionAttr: string;
}

interface Snowflake {
  x: number;
  y: number;
  layer: 0 | 1 | 2;
  size: number;
  fallSpeed: number;
  swayAmp: number;
  swayFreq: number;
  swayPhase: number;
  rotation: number;
  rotSpeed: number;
  opacity: number;
  kind: 'crystal' | 'soft';
}

const SPRITE_DRAW_SIZE = 64;
const SPRITE_HALF = 32;
const TOPBAR_HEIGHT = 150;
const RESIZE_DEBOUNCE_MS = 150;
const MOBILE_HEIGHT_JITTER_THRESHOLD = 90;

/**
 * Framework-agnostic HTML5 Canvas 2D snowfall rendering engine.
 * Handles 3-layer parallax physics, offscreen sprite blitting via `setTransform`,
 * mobile URL-bar resize jitter protection, off-screen `IntersectionObserver` pausing,
 * tab visibility pausing, View Transition pausing, and adaptive FPS scaling.
 */
export class SnowfallEngine {
  private ctx: CanvasRenderingContext2D | null = null;
  private sprites: SnowfallSpriteCache | null = null;
  private flakes: Snowflake[] = [];
  private options: SnowfallEngineOptions;

  private readonly fpsGuard = new AdaptiveFpsGuard();
  private themeObserver: SnowfallThemeObserver | null = null;

  private rafId: number | null = null;
  private resizeTimerId: ReturnType<typeof setTimeout> | null = null;
  private resizeCleanup: (() => void) | null = null;
  private intersectionCleanup: (() => void) | null = null;
  private visibilityCleanup: (() => void) | null = null;
  private windCleanup: (() => void) | null = null;

  private width = 0;
  private height = 0;
  private dpr = 1;
  private lastFrameTime = 0;
  private isThemeTransitioning = false;
  private isInViewport = true;

  private targetWind = 0;
  private currentWind = 0;

  constructor(
    private readonly canvas: HTMLCanvasElement,
    initialOptions: SnowfallEngineOptions
  ) {
    this.options = { ...initialOptions };
  }

  start(): void {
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
          this.sprites = getSnowfallSprites(isDark);
        },
        onTransitionChange: (isTransitioning) => {
          this.isThemeTransitioning = isTransitioning;
          this.syncLoopState();
        },
      }
    );
    this.isThemeTransitioning = this.themeObserver.transitioning;
    this.sprites = getSnowfallSprites(this.themeObserver.dark);
    this.themeObserver.start();

    this.updateCanvasDimensions(false);
    this.syncFlakes();

    this.setupResizeObserver();
    this.setupIntersectionObserver();
    this.setupVisibilityListener();
    if (this.options.interactiveWind) {
      this.setupWindListener();
    }

    this.fpsGuard.reset();
    this.syncLoopState();
  }

  update(patch: Partial<SnowfallEngineOptions>): void {
    const prevContained = this.options.contained;
    const prevWind = this.options.interactiveWind;
    this.options = { ...this.options, ...patch };

    if (!this.ctx) {
      return;
    }

    if (prevContained !== this.options.contained) {
      this.teardownResizeObserver();
      this.teardownIntersectionObserver();
      this.setupResizeObserver();
      this.setupIntersectionObserver();
    }

    if (prevWind !== this.options.interactiveWind) {
      this.teardownWindListener();
      if (this.options.interactiveWind) {
        this.setupWindListener();
      } else {
        this.targetWind = 0;
        this.currentWind = 0;
      }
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
    this.teardownWindListener();

    this.ctx = null;
    this.sprites = null;
    this.flakes = [];
    this.width = 0;
    this.height = 0;
    this.dpr = 1;
    this.isInViewport = true;
    this.fpsGuard.reset();
  }

  private updateCanvasDimensions(ignoreMobileHeightJitter: boolean): void {
    const canvas = this.ctx?.canvas;
    if (!canvas) {
      return;
    }

    const nextDpr = Math.min(window.devicePixelRatio || 1, 2);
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
      nextHeight = this.options.area === 'topbar' ? TOPBAR_HEIGHT : window.innerHeight || 768;

      // Ignore minor vertical-only resizes caused by mobile browser URL bar show/hide
      if (
        ignoreMobileHeightJitter &&
        isMobileViewport() &&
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
    const isMobile = isMobileViewport();
    const lowEnd = isLowEndDevice();
    const isContained = this.options.contained;
    const areaFactor = !isContained && this.options.area === 'topbar' ? 0.35 : 1;

    const baseCount = Math.round(((this.width * (this.height / areaFactor)) / 18000) * areaFactor);
    const minBase = isContained ? 10 : 24;
    const maxBase = lowEnd ? 65 : isMobile ? 75 : 140;
    const clampedBase = Math.max(minBase, Math.min(maxBase, baseCount));
    const targetCount = Math.max(8, Math.round((clampedBase * this.options.intensity) / 100));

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
    }
  }

  private createFlake(randomY: boolean): Snowflake {
    const roll = Math.random();
    const layer: 0 | 1 | 2 = roll < 0.45 ? 0 : roll < 0.8 ? 1 : 2;

    const sizeRanges: readonly [number, number][] = [
      [6, 10],
      [11, 17],
      [18, 26],
    ];
    const speedRanges: readonly [number, number][] = [
      [18, 30],
      [34, 52],
      [56, 82],
    ];
    const opacityRanges: readonly [number, number][] = [
      [0.35, 0.55],
      [0.55, 0.78],
      [0.75, 0.95],
    ];

    const [minSize, maxSize] = sizeRanges[layer];
    const [minSpeed, maxSpeed] = speedRanges[layer];
    const [minOp, maxOp] = opacityRanges[layer];

    return {
      x: Math.random() * (this.width || 1024),
      y: randomY ? Math.random() * (this.height || 768) : -32,
      layer,
      size: minSize + Math.random() * (maxSize - minSize),
      fallSpeed: minSpeed + Math.random() * (maxSpeed - minSpeed),
      swayAmp: 12 + layer * 10 + Math.random() * 14,
      swayFreq: 0.45 + Math.random() * 0.65,
      swayPhase: Math.random() * Math.PI * 2,
      rotation: Math.random() * Math.PI * 2,
      rotSpeed: (Math.random() - 0.5) * (0.4 + layer * 0.25),
      opacity: minOp + Math.random() * (maxOp - minOp),
      kind: this.resolveFlakeKind(this.options.shape, Math.floor(Math.random() * 10)),
    };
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
    return document.hidden || this.isThemeTransitioning || !this.isInViewport || !this.ctx || !this.sprites;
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
      this.rafId = requestAnimationFrame((now) => this.tick(now));
    }
  }

  private tick(now: number): void {
    if (this.isPaused()) {
      this.rafId = null;
      return;
    }

    this.rafId = requestAnimationFrame((nextNow) => this.tick(nextNow));

    const isMobile = isMobileViewport();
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
    const sprites = this.sprites;
    if (!ctx || !sprites) {
      return;
    }

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);

    const speedFactor = this.options.speed / 100;
    if (this.options.interactiveWind) {
      this.currentWind += (this.targetWind - this.currentWind) * Math.min(1, dt * 3.5);
    } else {
      this.currentWind = 0;
    }

    const activeCount = Math.max(1, Math.round(this.flakes.length * this.fpsGuard.scale));
    const dpr = this.dpr;

    for (let i = 0; i < activeCount; i++) {
      const flake = this.flakes[i];
      flake.y += flake.fallSpeed * speedFactor * dt;
      flake.swayPhase += flake.swayFreq * dt;
      flake.rotation += flake.rotSpeed * speedFactor * dt;

      const windOffset = this.currentWind * (18 + flake.layer * 16) * dt;
      const swayOffset = Math.cos(flake.swayPhase) * flake.swayAmp * dt;
      flake.x += swayOffset + windOffset;

      if (flake.y - flake.size > this.height) {
        flake.y = -flake.size;
        flake.x = Math.random() * this.width;
      }
      if (flake.x < -flake.size) {
        flake.x = this.width + flake.size;
      } else if (flake.x > this.width + flake.size) {
        flake.x = -flake.size;
      }

      const scale = (flake.size / SPRITE_DRAW_SIZE) * dpr;
      const cos = Math.cos(flake.rotation) * scale;
      const sin = Math.sin(flake.rotation) * scale;

      ctx.globalAlpha = flake.opacity;
      ctx.setTransform(cos, sin, -sin, cos, flake.x * dpr, flake.y * dpr);
      const sprite = flake.kind === 'crystal' ? sprites.crystal : sprites.soft;
      ctx.drawImage(sprite, -SPRITE_HALF, -SPRITE_HALF);
    }

    ctx.globalAlpha = 1;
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
    this.resizeCleanup = () => window.removeEventListener('resize', onWindowResize);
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

  private setupWindListener(): void {
    const isFinePointer =
      typeof window.matchMedia !== 'function' || window.matchMedia('(pointer: fine)').matches;
    if (!isFinePointer) {
      return;
    }

    const onMouseMove = (event: MouseEvent): void => {
      const w = window.innerWidth || 1;
      this.targetWind = (event.clientX / w - 0.5) * 2;
    };
    const onMouseLeave = (): void => {
      this.targetWind = 0;
    };

    window.addEventListener('mousemove', onMouseMove, { passive: true });
    document.documentElement?.addEventListener('mouseleave', onMouseLeave, { passive: true });
    this.windCleanup = () => {
      window.removeEventListener('mousemove', onMouseMove);
      document.documentElement?.removeEventListener('mouseleave', onMouseLeave);
    };
  }

  private teardownWindListener(): void {
    this.windCleanup?.();
    this.windCleanup = null;
  }
}
