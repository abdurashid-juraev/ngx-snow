import { isPlatformBrowser } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  NgZone,
  PLATFORM_ID,
  computed,
  effect,
  inject,
  input,
  untracked,
  viewChild,
} from '@angular/core';
import { SnowfallEngine, SnowfallEngineOptions } from '../../engine/snowfall-engine';
import {
  MAX_INTENSITY,
  MAX_SPEED,
  MIN_INTENSITY,
  MIN_SPEED,
  SnowfallArea,
  SnowfallShape,
} from '../../models/snowfall.models';
import { SnowfallService } from '../../services/snowfall.service';
import { SNOWFALL_CONFIG } from '../../tokens/snowfall.token';
import { clamp } from '../../utils/snowfall.utils';

/**
 * Full-viewport, top-bar, or container-scoped HTML5 Canvas 2D winter snowfall overlay.
 * Features 3-layer parallax, shared 64x64 sprite caching, automatic dark/light theme detection,
 * View Transition, off-screen & tab visibility auto-pause, adaptive FPS guard, and optional interactive wind.
 */
@Component({
  selector: 'ngx-snowfall',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    '[class.ngx-snowfall-host-contained]': 'contained()',
  },
  template: `
    @if (effectiveEnabled()) {
      <canvas
        #snowCanvas
        class="ngx-snowfall-canvas"
        [class.ngx-snowfall-contained]="contained()"
        [class.ngx-snowfall-topbar]="!contained() && effectiveArea() === 'topbar'"
        aria-hidden="true"
      ></canvas>
    }
  `,
  styles: [
    `
      :host {
        display: block;
        pointer-events: none;
        user-select: none;
        -webkit-user-select: none;
      }

      :host(.ngx-snowfall-host-contained) {
        position: absolute;
        inset: 0;
        width: 100%;
        height: 100%;
        z-index: 1;
        pointer-events: none;
      }

      .ngx-snowfall-canvas {
        position: fixed;
        inset: 0;
        width: 100%;
        height: 100%;
        pointer-events: none;
        touch-action: none;
        user-select: none;
        -webkit-user-select: none;
        isolation: isolate;
        z-index: 50;
        contain: strict;
        transform: translateZ(0);
      }

      .ngx-snowfall-contained {
        position: absolute;
        inset: 0;
        width: 100%;
        height: 100%;
        z-index: 1;
      }

      .ngx-snowfall-topbar {
        height: 150px;
        mask-image: linear-gradient(to bottom, #000 0%, rgba(0, 0, 0, 0.85) 55%, transparent 100%);
        -webkit-mask-image: linear-gradient(
          to bottom,
          #000 0%,
          rgba(0, 0, 0, 0.85) 55%,
          transparent 100%
        );
      }
    `,
  ],
})
export class SnowfallComponent {
  protected readonly service = inject(SnowfallService);
  private readonly config = inject(SNOWFALL_CONFIG);
  private readonly platformId = inject(PLATFORM_ID);
  private readonly ngZone = inject(NgZone);
  private readonly destroyRef = inject(DestroyRef);
  private readonly isBrowser = isPlatformBrowser(this.platformId);

  /** Renders inside the nearest positioned parent (`position: relative; overflow: hidden`) instead of fixed viewport. */
  readonly contained = input<boolean>(false);
  /** Optional override for enabled state. Falls back to `SnowfallService.isEnabled()`. */
  readonly enabled = input<boolean | undefined>(undefined);
  /** Optional override for rendering area (`'full'` or `'topbar'`). Falls back to `SnowfallService.area()`. */
  readonly area = input<SnowfallArea | undefined>(undefined);
  /** Optional override for snowflake shape (`'crystal'` | `'mixed'` | `'soft'`). Falls back to `SnowfallService.shape()`. */
  readonly shape = input<SnowfallShape | undefined>(undefined);
  /** Optional override for density percentage (25–200). Falls back to `SnowfallService.intensity()`. */
  readonly intensity = input<number | undefined>(undefined);
  /** Optional override for fall speed percentage (50–200). Falls back to `SnowfallService.speed()`. */
  readonly speed = input<number | undefined>(undefined);
  /** Optional override for cursor-driven horizontal wind. Falls back to `SnowfallConfig.interactiveWind`. */
  readonly interactiveWind = input<boolean | undefined>(undefined);
  /** Optional override for periodic organic wind gusts. Falls back to `SnowfallConfig.windGusts`. */
  readonly windGusts = input<boolean | undefined>(undefined);
  /** Optional override for cursor repulsion around nearby snowflakes. Falls back to `SnowfallConfig.cursorRepel`. */
  readonly cursorRepel = input<boolean | undefined>(undefined);
  /** Optional override for gentle crystal twinkling. Falls back to `SnowfallConfig.twinkle`. */
  readonly twinkle = input<boolean | undefined>(undefined);
  /** Optional override for subtle bottom snowdrift accumulation. Falls back to `SnowfallConfig.accumulation`. */
  readonly accumulation = input<boolean | undefined>(undefined);

  private readonly canvasRef = viewChild<ElementRef<HTMLCanvasElement>>('snowCanvas');
  protected readonly effectiveEnabled = computed(() => this.enabled() ?? this.service.isEnabled());
  protected readonly effectiveArea = computed(() => this.area() ?? this.service.area());
  private readonly effectiveShape = computed(() => this.shape() ?? this.service.shape());
  private readonly effectiveIntensity = computed(() => {
    const v = this.intensity();
    return v !== undefined ? clamp(v, MIN_INTENSITY, MAX_INTENSITY) : this.service.intensity();
  });
  private readonly effectiveSpeed = computed(() => {
    const v = this.speed();
    return v !== undefined ? clamp(v, MIN_SPEED, MAX_SPEED) : this.service.speed();
  });
  private readonly effectiveWind = computed(() =>
    this.service.prefersReducedMotion() ? false : (this.interactiveWind() ?? this.config.interactiveWind)
  );
  private readonly effectiveWindGusts = computed(() =>
    this.service.prefersReducedMotion() ? false : (this.windGusts() ?? this.config.windGusts)
  );
  private readonly effectiveCursorRepel = computed(() =>
    this.service.prefersReducedMotion() ? false : (this.cursorRepel() ?? this.config.cursorRepel)
  );
  private readonly effectiveTwinkle = computed(() => this.twinkle() ?? this.config.twinkle);
  private readonly effectiveAccumulation = computed(
    () => this.accumulation() ?? this.config.accumulation
  );

  private readonly engineOptions = computed<SnowfallEngineOptions>(() => ({
    area: this.effectiveArea(),
    shape: this.effectiveShape(),
    intensity: this.effectiveIntensity(),
    speed: this.effectiveSpeed(),
    contained: this.contained(),
    interactiveWind: this.effectiveWind(),
    windGusts: this.effectiveWindGusts(),
    cursorRepel: this.effectiveCursorRepel(),
    twinkle: this.effectiveTwinkle(),
    accumulation: this.effectiveAccumulation(),
    darkModeSelector: this.config.darkModeSelector,
    themeTransitionAttr: this.config.themeTransitionAttr,
  }));

  private engine: SnowfallEngine | null = null;
  private activeCanvas: HTMLCanvasElement | null = null;

  constructor() {
    effect(() => {
      const enabled = this.effectiveEnabled();
      const canvasEl = this.canvasRef()?.nativeElement ?? null;

      if (!this.isBrowser) {
        return;
      }

      if (enabled && canvasEl) {
        if (this.engine && this.activeCanvas === canvasEl) {
          return;
        }
        this.destroyEngine();
        this.activeCanvas = canvasEl;
        this.ngZone.runOutsideAngular(() => {
          this.engine = new SnowfallEngine(canvasEl, untracked(() => this.engineOptions()));
          this.engine.start();
        });
      } else {
        this.destroyEngine();
      }
    });

    effect(() => {
      const options = this.engineOptions();

      if (!this.isBrowser || !this.engine) {
        return;
      }

      this.ngZone.runOutsideAngular(() => {
        this.engine?.update(options);
      });
    });

    this.destroyRef.onDestroy(() => {
      this.destroyEngine();
    });
  }

  private destroyEngine(): void {
    this.engine?.destroy();
    this.engine = null;
    this.activeCanvas = null;
  }
}
