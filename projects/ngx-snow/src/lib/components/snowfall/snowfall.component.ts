import { isPlatformBrowser } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  Input,
  NgZone,
  PLATFORM_ID,
  ViewChild,
  computed,
  effect,
  inject,
  signal,
  untracked,
} from '@angular/core';
import { SnowfallEngine, SnowfallEngineOptions } from '../../engine/snowfall-engine';
import {
  MAX_INTENSITY,
  MAX_SPEED,
  MIN_INTENSITY,
  MIN_SPEED,
  SnowfallArea,
  SnowfallColor,
  SnowfallShape,
} from '../../models/snowfall.models';
import { SnowfallService } from '../../services/snowfall.service';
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
    ngSkipHydration: 'true',
    '[class.ngx-snowfall-host-contained]': 'containedSignal()',
  },
  template: `
    @if (isBrowser && effectiveEnabled()) {
      <canvas
        #snowCanvas
        class="ngx-snowfall-canvas"
        [class.ngx-snowfall-contained]="containedSignal()"
        [class.ngx-snowfall-topbar]="!containedSignal() && effectiveArea() === 'topbar'"
        [style.--snow-z-index]="effectiveZIndex() ?? null"
        [style.--snow-topbar-height]="effectiveTopbarHeightCss()"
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
        z-index: var(--snow-z-index, 50);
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
        height: var(--snow-topbar-height, 150px);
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
  private readonly platformId = inject(PLATFORM_ID);
  private readonly ngZone = inject(NgZone);
  private readonly destroyRef = inject(DestroyRef);
  protected readonly isBrowser = isPlatformBrowser(this.platformId);

  protected readonly containedSignal = signal<boolean>(false);
  private readonly enabledInput = signal<boolean | undefined>(undefined);
  private readonly areaInput = signal<SnowfallArea | undefined>(undefined);
  private readonly shapeInput = signal<SnowfallShape | undefined>(undefined);
  private readonly colorInput = signal<SnowfallColor | undefined>(undefined);
  private readonly intensityInput = signal<number | undefined>(undefined);
  private readonly speedInput = signal<number | undefined>(undefined);
  private readonly interactiveWindInput = signal<boolean | undefined>(undefined);
  private readonly windGustsInput = signal<boolean | undefined>(undefined);
  private readonly cursorRepelInput = signal<boolean | undefined>(undefined);
  private readonly twinkleInput = signal<boolean | undefined>(undefined);
  private readonly accumulationInput = signal<boolean | undefined>(undefined);
  private readonly zIndexInput = signal<number | undefined>(undefined);
  private readonly topbarHeightInput = signal<number | string | undefined>(undefined);
  private readonly canvasSignal = signal<ElementRef<HTMLCanvasElement> | undefined>(undefined);

  /** Renders inside the nearest positioned parent (`position: relative; overflow: hidden`) instead of fixed viewport. */
  @Input()
  set contained(value: boolean) {
    this.containedSignal.set(value);
  }
  get contained(): boolean {
    return this.containedSignal();
  }

  /** Optional override for enabled state. Falls back to `SnowfallService.isEnabled()`. */
  @Input()
  set enabled(value: boolean | undefined) {
    this.enabledInput.set(value);
  }
  get enabled(): boolean | undefined {
    return this.enabledInput();
  }

  /** Optional override for rendering area (`'full'` or `'topbar'`). Falls back to `SnowfallService.area()`. */
  @Input()
  set area(value: SnowfallArea | undefined) {
    this.areaInput.set(value);
  }
  get area(): SnowfallArea | undefined {
    return this.areaInput();
  }

  /** Optional override for snowflake shape (`'crystal'` | `'mixed'` | `'soft'`). Falls back to `SnowfallService.shape()`. */
  @Input()
  set shape(value: SnowfallShape | undefined) {
    this.shapeInput.set(value);
  }
  get shape(): SnowfallShape | undefined {
    return this.shapeInput();
  }

  /** Optional override for snowflake color or palette. Falls back to `SnowfallService.color()`. */
  @Input()
  set color(value: SnowfallColor | undefined) {
    this.colorInput.set(value);
  }
  get color(): SnowfallColor | undefined {
    return this.colorInput();
  }

  /** Optional override for density percentage (25–200). Falls back to `SnowfallService.intensity()`. */
  @Input()
  set intensity(value: number | undefined) {
    this.intensityInput.set(value);
  }
  get intensity(): number | undefined {
    return this.intensityInput();
  }

  /** Optional override for fall speed percentage (50–200). Falls back to `SnowfallService.speed()`. */
  @Input()
  set speed(value: number | undefined) {
    this.speedInput.set(value);
  }
  get speed(): number | undefined {
    return this.speedInput();
  }

  /** Optional override for cursor-driven horizontal wind. Falls back to `SnowfallConfig.interactiveWind`. */
  @Input()
  set interactiveWind(value: boolean | undefined) {
    this.interactiveWindInput.set(value);
  }
  get interactiveWind(): boolean | undefined {
    return this.interactiveWindInput();
  }

  /** Optional override for periodic organic wind gusts. Falls back to `SnowfallConfig.windGusts`. */
  @Input()
  set windGusts(value: boolean | undefined) {
    this.windGustsInput.set(value);
  }
  get windGusts(): boolean | undefined {
    return this.windGustsInput();
  }

  /** Optional override for cursor repulsion around nearby snowflakes. Falls back to `SnowfallConfig.cursorRepel`. */
  @Input()
  set cursorRepel(value: boolean | undefined) {
    this.cursorRepelInput.set(value);
  }
  get cursorRepel(): boolean | undefined {
    return this.cursorRepelInput();
  }

  /** Optional override for gentle crystal twinkling. Falls back to `SnowfallConfig.twinkle`. */
  @Input()
  set twinkle(value: boolean | undefined) {
    this.twinkleInput.set(value);
  }
  get twinkle(): boolean | undefined {
    return this.twinkleInput();
  }

  /** Optional override for subtle bottom snowdrift accumulation. Falls back to `SnowfallConfig.accumulation`. */
  @Input()
  set accumulation(value: boolean | undefined) {
    this.accumulationInput.set(value);
  }
  get accumulation(): boolean | undefined {
    return this.accumulationInput();
  }

  /** Optional override for fixed canvas `z-index`. Falls back to `SnowfallConfig.zIndex` (default `50`). */
  @Input()
  set zIndex(value: number | undefined) {
    this.zIndexInput.set(value);
  }
  get zIndex(): number | undefined {
    return this.zIndexInput();
  }

  /** Optional override for `'topbar'` area height (number in px or CSS length). Falls back to `SnowfallConfig.topbarHeight` (default `150px`). */
  @Input()
  set topbarHeight(value: number | string | undefined) {
    this.topbarHeightInput.set(value);
  }
  get topbarHeight(): number | string | undefined {
    return this.topbarHeightInput();
  }

  @ViewChild('snowCanvas')
  protected set snowCanvasRef(ref: ElementRef<HTMLCanvasElement> | undefined) {
    this.canvasSignal.set(ref);
  }

  protected readonly effectiveEnabled = computed(
    () => this.enabledInput() ?? this.service.isEnabled()
  );
  protected readonly effectiveArea = computed(() => this.areaInput() ?? this.service.area());
  private readonly effectiveShape = computed(() => this.shapeInput() ?? this.service.shape());
  private readonly effectiveColor = computed(() => this.colorInput() ?? this.service.color());
  private readonly effectiveIntensity = computed(() => {
    const v = this.intensityInput();
    return v !== undefined ? clamp(v, MIN_INTENSITY, MAX_INTENSITY) : this.service.intensity();
  });
  private readonly effectiveSpeed = computed(() => {
    const v = this.speedInput();
    return v !== undefined ? clamp(v, MIN_SPEED, MAX_SPEED) : this.service.speed();
  });
  private readonly effectiveWind = computed(() =>
    this.service.prefersReducedMotion()
      ? false
      : (this.interactiveWindInput() ?? this.service.config().interactiveWind)
  );
  private readonly effectiveWindGusts = computed(() =>
    this.service.prefersReducedMotion()
      ? false
      : (this.windGustsInput() ?? this.service.config().windGusts)
  );
  private readonly effectiveCursorRepel = computed(() =>
    this.service.prefersReducedMotion()
      ? false
      : (this.cursorRepelInput() ?? this.service.config().cursorRepel)
  );
  private readonly effectiveTwinkle = computed(
    () => this.twinkleInput() ?? this.service.config().twinkle
  );
  private readonly effectiveAccumulation = computed(
    () => this.accumulationInput() ?? this.service.config().accumulation
  );
  protected readonly effectiveZIndex = computed(
    () => this.zIndexInput() ?? this.service.config().zIndex
  );
  private readonly effectiveTopbarHeight = computed(
    () => this.topbarHeightInput() ?? this.service.config().topbarHeight
  );
  protected readonly effectiveTopbarHeightCss = computed(() => {
    const v = this.effectiveTopbarHeight();
    return typeof v === 'number' ? `${v}px` : (v ?? null);
  });

  private readonly engineOptions = computed<SnowfallEngineOptions>(() => {
    const cfg = this.service.config();
    return {
      area: this.effectiveArea(),
      shape: this.effectiveShape(),
      color: this.effectiveColor(),
      intensity: this.effectiveIntensity(),
      speed: this.effectiveSpeed(),
      contained: this.containedSignal(),
      interactiveWind: this.effectiveWind(),
      windGusts: this.effectiveWindGusts(),
      cursorRepel: this.effectiveCursorRepel(),
      twinkle: this.effectiveTwinkle(),
      accumulation: this.effectiveAccumulation(),
      darkModeSelector: cfg.darkModeSelector,
      themeTransitionAttr: cfg.themeTransitionAttr,
      topbarHeight: this.effectiveTopbarHeight(),
    };
  });

  private engine: SnowfallEngine | null = null;
  private activeCanvas: HTMLCanvasElement | null = null;

  constructor() {
    effect(() => {
      const enabled = this.effectiveEnabled();
      const canvasEl = this.canvasSignal()?.nativeElement ?? null;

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
