import { ChangeDetectionStrategy, Component, Input, computed, inject, signal } from '@angular/core';
import {
  DEFAULT_SNOWFALL_LABELS,
  MAX_INTENSITY,
  MAX_SPEED,
  MIN_INTENSITY,
  MIN_SPEED,
  SnowfallArea,
  SnowfallColorPreset,
  SnowfallLabels,
  SnowfallShape,
} from '../../models/snowfall.models';
import { SnowfallService } from '../../services/snowfall.service';
import { SNOWFALL_CONFIG } from '../../tokens/snowfall.token';
import { areSnowfallColorsEqual, getColorSwatchBackground } from '../../utils/snowfall-color.utils';

/**
 * Themeable, zero-dependency settings panel for `ngx-winter-snowfall`.
 * Supports CSS custom properties (`--snow-accent`, `--snow-bg`, `--snow-border`, `--snow-text`),
 * automatic light/dark adaptation, and customizable `labels` for i18n.
 */
@Component({
  selector: 'ngx-snowfall-settings',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    ngSkipHydration: 'true',
  },
  template: `
    @if (service.isSettingsVisible()) {
      <div class="ngx-snow-panel">
      <div class="ngx-snow-header">
        <div class="ngx-snow-title-group">
          <svg
            class="ngx-snow-icon"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="1.8"
            stroke-linecap="round"
            stroke-linejoin="round"
            aria-hidden="true"
          >
            <path d="M12 2v20M2 12h20M4.93 4.93l14.14 14.14M19.07 4.93 4.93 19.07" />
          </svg>
          <span class="ngx-snow-title">{{ resolvedLabels().title }}</span>
        </div>

        <button
          type="button"
          class="ngx-snow-switch"
          role="switch"
          [class.ngx-snow-switch-on]="service.isEnabled()"
          [attr.aria-checked]="service.isEnabled()"
          [attr.aria-label]="resolvedLabels().toggleAriaLabel"
          (click)="service.toggle()"
        >
          <span class="ngx-snow-switch-thumb"></span>
        </button>
      </div>

      @if (service.isEnabled() && hasVisibleControls()) {
        <div class="ngx-snow-body">
          @if (visibleArea()) {
            <div class="ngx-snow-field">
              <span class="ngx-snow-label">{{ resolvedLabels().areaLabel }}</span>
              <div class="ngx-snow-segmented" role="group" [attr.aria-label]="resolvedLabels().areaLabel">
                @for (opt of areaOptions; track opt.value) {
                  <button
                    type="button"
                    class="ngx-snow-seg-btn"
                    [class.ngx-snow-seg-active]="service.area() === opt.value"
                    (click)="service.setArea(opt.value)"
                  >
                    {{ opt.value === 'full' ? resolvedLabels().areaFull : resolvedLabels().areaTopbar }}
                  </button>
                }
              </div>
            </div>
          }

          @if (visibleShape()) {
            <div class="ngx-snow-field">
              <span class="ngx-snow-label">{{ resolvedLabels().shapeLabel }}</span>
              <div class="ngx-snow-segmented" role="group" [attr.aria-label]="resolvedLabels().shapeLabel">
                @for (opt of shapeOptions; track opt.value) {
                  <button
                    type="button"
                    class="ngx-snow-seg-btn"
                    [class.ngx-snow-seg-active]="service.shape() === opt.value"
                    (click)="service.setShape(opt.value)"
                  >
                    {{
                      opt.value === 'crystal'
                        ? resolvedLabels().shapeCrystal
                        : opt.value === 'mixed'
                          ? resolvedLabels().shapeMixed
                          : resolvedLabels().shapeSoft
                    }}
                  </button>
                }
              </div>
            </div>
          }

          @if (visibleColor()) {
            <div class="ngx-snow-field">
              <span class="ngx-snow-label">{{ resolvedLabels().colorLabel }}</span>
              <div class="ngx-snow-swatches" role="group" [attr.aria-label]="resolvedLabels().colorLabel">
                @for (preset of resolvedColorPresets(); track preset.id) {
                  <button
                    type="button"
                    class="ngx-snow-swatch-btn"
                    [class.ngx-snow-swatch-active]="isPresetActive(preset)"
                    [attr.aria-pressed]="isPresetActive(preset)"
                    [attr.aria-label]="getPresetLabel(preset)"
                    [attr.title]="getPresetLabel(preset)"
                    (click)="service.setColor(preset.color)"
                  >
                    <span
                      class="ngx-snow-swatch-dot"
                      [style.--ngx-swatch-light]="getSwatchBackground(preset, false)"
                      [style.--ngx-swatch-dark]="getSwatchBackground(preset, true)"
                    ></span>
                  </button>
                }
              </div>
            </div>
          }

          @if (visibleIntensity()) {
            <label class="ngx-snow-slider-field">
              <div class="ngx-snow-slider-head">
                <span class="ngx-snow-label">{{ resolvedLabels().intensityLabel }}</span>
                <span class="ngx-snow-value">{{ service.intensity() }}%</span>
              </div>
              <input
                type="range"
                class="ngx-snow-range"
                [min]="minIntensity"
                [max]="maxIntensity"
                step="5"
                [value]="service.intensity()"
                (input)="onIntensityInput($event)"
              />
            </label>
          }

          @if (visibleSpeed()) {
            <label class="ngx-snow-slider-field">
              <div class="ngx-snow-slider-head">
                <span class="ngx-snow-label">{{ resolvedLabels().speedLabel }}</span>
                <span class="ngx-snow-value">{{ service.speed() }}%</span>
              </div>
              <input
                type="range"
                class="ngx-snow-range"
                [min]="minSpeed"
                [max]="maxSpeed"
                step="5"
                [value]="service.speed()"
                (input)="onSpeedInput($event)"
              />
            </label>
          }
        </div>
      }
      </div>
    }
  `,
  styles: [
    `
      :host {
        --snow-accent: #2563eb;
        --snow-bg: #ffffff;
        --snow-border: #e2e8f0;
        --snow-text: #0f172a;

        display: block;
        font-family: inherit;
        color: var(--snow-text);
      }

      @media (prefers-color-scheme: dark) {
        :host {
          --snow-accent: #60a5fa;
          --snow-bg: #0f172a;
          --snow-border: #1e293b;
          --snow-text: #f1f5f9;
        }

        .ngx-snow-swatch-dot {
          background: var(--ngx-swatch-dark);
        }
      }

      :host-context(.dark),
      :host-context([data-theme='dark']),
      :host-context(.dark-theme) {
        --snow-accent: #60a5fa;
        --snow-bg: #0f172a;
        --snow-border: #1e293b;
        --snow-text: #f1f5f9;
      }

      :host-context(.dark) .ngx-snow-swatch-dot,
      :host-context([data-theme='dark']) .ngx-snow-swatch-dot,
      :host-context(.dark-theme) .ngx-snow-swatch-dot {
        background: var(--ngx-swatch-dark);
      }

      :host-context(.light),
      :host-context([data-theme='light']) {
        --snow-accent: #2563eb;
        --snow-bg: #ffffff;
        --snow-border: #e2e8f0;
        --snow-text: #0f172a;
      }

      :host-context(.light) .ngx-snow-swatch-dot,
      :host-context([data-theme='light']) .ngx-snow-swatch-dot {
        background: var(--ngx-swatch-light);
      }

      .ngx-snow-panel {
        background: var(--snow-bg);
        border: 1px solid var(--snow-border);
        border-radius: 14px;
        padding: 14px 16px;
        color: var(--snow-text);
        box-sizing: border-box;
        line-height: 1.4;
        text-align: left;
        isolation: isolate;
      }

      .ngx-snow-panel *,
      .ngx-snow-panel *::before,
      .ngx-snow-panel *::after {
        box-sizing: border-box;
      }

      .ngx-snow-header {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 12px;
      }

      .ngx-snow-title-group {
        display: flex;
        align-items: center;
        gap: 8px;
        min-width: 0;
      }

      .ngx-snow-icon {
        width: 18px;
        height: 18px;
        color: var(--snow-accent);
        flex-shrink: 0;
      }

      .ngx-snow-title {
        font-size: 14px;
        font-weight: 600;
        line-height: 1.3;
      }

      .ngx-snow-switch {
        position: relative;
        appearance: none;
        -webkit-appearance: none;
        margin: 0;
        line-height: normal;
        width: 42px;
        height: 24px;
        padding: 0;
        border: 1px solid var(--snow-border);
        border-radius: 999px;
        background: rgba(148, 163, 184, 0.25);
        background: color-mix(in srgb, var(--snow-text) 14%, transparent);
        cursor: pointer;
        transition:
          background-color 0.2s ease,
          border-color 0.2s ease;
        flex-shrink: 0;
      }

      .ngx-snow-switch-on {
        background: var(--snow-accent);
        border-color: var(--snow-accent);
      }

      .ngx-snow-switch-thumb {
        position: absolute;
        top: 2px;
        left: 2px;
        width: 18px;
        height: 18px;
        border-radius: 50%;
        background: #ffffff;
        box-shadow: 0 1px 3px rgba(0, 0, 0, 0.22);
        transition: transform 0.2s ease;
      }

      .ngx-snow-switch-on .ngx-snow-switch-thumb {
        transform: translateX(18px);
      }

      .ngx-snow-body {
        display: flex;
        flex-direction: column;
        gap: 12px;
        margin-top: 14px;
        padding-top: 14px;
        border-top: 1px solid var(--snow-border);
      }

      .ngx-snow-field,
      .ngx-snow-slider-field {
        display: flex;
        flex-direction: column;
        gap: 6px;
      }

      .ngx-snow-slider-head {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
      }

      .ngx-snow-label {
        font-size: 12px;
        font-weight: 500;
        opacity: 0.8;
      }

      .ngx-snow-value {
        font-size: 12px;
        font-weight: 600;
        font-variant-numeric: tabular-nums;
        color: var(--snow-accent);
      }

      .ngx-snow-segmented {
        display: grid;
        grid-auto-flow: column;
        grid-auto-columns: 1fr;
        gap: 4px;
        padding: 3px;
        border-radius: 10px;
        background: rgba(148, 163, 184, 0.12);
        background: color-mix(in srgb, var(--snow-text) 6%, transparent);
        border: 1px solid var(--snow-border);
      }

      .ngx-snow-seg-btn {
        appearance: none;
        -webkit-appearance: none;
        margin: 0;
        line-height: normal;
        border: 0;
        border-radius: 7px;
        padding: 6px 8px;
        font-size: 12px;
        font-weight: 500;
        font-family: inherit;
        background: transparent;
        color: var(--snow-text);
        cursor: pointer;
        transition:
          background-color 0.15s ease,
          color 0.15s ease;
      }

      .ngx-snow-seg-btn:hover:not(.ngx-snow-seg-active) {
        background: rgba(148, 163, 184, 0.16);
        background: color-mix(in srgb, var(--snow-text) 8%, transparent);
      }

      .ngx-snow-seg-active {
        background: var(--snow-accent);
        color: #ffffff;
      }

      .ngx-snow-swatches {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 8px;
      }

      .ngx-snow-swatch-btn {
        appearance: none;
        -webkit-appearance: none;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        width: 26px;
        height: 26px;
        min-width: 0;
        min-height: 0;
        line-height: 0;
        margin: 0;
        padding: 2px;
        border-radius: 999px;
        border: 1px solid var(--snow-border);
        background: transparent;
        cursor: pointer;
        transition:
          transform 0.15s ease,
          border-color 0.15s ease,
          box-shadow 0.15s ease;
      }

      .ngx-snow-swatch-btn:hover:not(.ngx-snow-swatch-active) {
        transform: scale(1.08);
      }

      .ngx-snow-swatch-btn:focus-visible {
        outline: 2px solid var(--snow-accent);
        outline-offset: 2px;
      }

      .ngx-snow-swatch-active {
        border-color: var(--snow-accent);
        box-shadow: 0 0 0 2px var(--snow-bg), 0 0 0 4px var(--snow-accent);
      }

      .ngx-snow-swatch-dot {
        display: block;
        width: 100%;
        height: 100%;
        border-radius: 999px;
        background: var(--ngx-swatch-light);
        box-shadow: inset 0 0 0 1px rgba(15, 23, 42, 0.16);
      }

      .ngx-snow-range {
        width: 100%;
        accent-color: var(--snow-accent);
        cursor: pointer;
        margin: 0;
      }
    `,
  ],
})
export class SnowfallSettingsComponent {
  protected readonly service = inject(SnowfallService);
  private readonly config = inject(SNOWFALL_CONFIG);

  private readonly labelsInput = signal<Partial<SnowfallLabels>>({});
  private readonly showAreaInput = signal<boolean | undefined>(undefined);
  private readonly showShapeInput = signal<boolean | undefined>(undefined);
  private readonly showColorInput = signal<boolean | undefined>(undefined);
  private readonly colorPresetsInput = signal<readonly SnowfallColorPreset[] | undefined>(undefined);
  private readonly showIntensityInput = signal<boolean | undefined>(undefined);
  private readonly showSpeedInput = signal<boolean | undefined>(undefined);

  /** Partial i18n labels override; unset keys fall back to English defaults. */
  @Input()
  set labels(value: Partial<SnowfallLabels>) {
    this.labelsInput.set(value ?? {});
  }
  get labels(): Partial<SnowfallLabels> {
    return this.labelsInput();
  }

  /** Show/hide Area selector. Defaults to `SnowfallConfig.controls.area`. */
  @Input()
  set showArea(value: boolean | undefined) {
    this.showAreaInput.set(value);
  }
  get showArea(): boolean | undefined {
    return this.showAreaInput();
  }

  /** Show/hide Shape selector. Defaults to `SnowfallConfig.controls.shape`. */
  @Input()
  set showShape(value: boolean | undefined) {
    this.showShapeInput.set(value);
  }
  get showShape(): boolean | undefined {
    return this.showShapeInput();
  }

  /** Show/hide Color swatch selector. Defaults to `SnowfallConfig.controls.color`. */
  @Input()
  set showColor(value: boolean | undefined) {
    this.showColorInput.set(value);
  }
  get showColor(): boolean | undefined {
    return this.showColorInput();
  }

  /** Optional custom swatch presets override. Defaults to `SnowfallConfig.colorPresets`. */
  @Input()
  set colorPresets(value: readonly SnowfallColorPreset[] | undefined) {
    this.colorPresetsInput.set(value);
  }
  get colorPresets(): readonly SnowfallColorPreset[] | undefined {
    return this.colorPresetsInput();
  }

  /** Show/hide Density slider. Defaults to `SnowfallConfig.controls.intensity`. */
  @Input()
  set showIntensity(value: boolean | undefined) {
    this.showIntensityInput.set(value);
  }
  get showIntensity(): boolean | undefined {
    return this.showIntensityInput();
  }

  /** Show/hide Speed slider. Defaults to `SnowfallConfig.controls.speed`. */
  @Input()
  set showSpeed(value: boolean | undefined) {
    this.showSpeedInput.set(value);
  }
  get showSpeed(): boolean | undefined {
    return this.showSpeedInput();
  }

  protected readonly resolvedColorPresets = computed(
    () => this.colorPresetsInput() ?? this.config.colorPresets
  );
  protected readonly visibleArea = computed(() => this.showAreaInput() ?? this.config.controls.area);
  protected readonly visibleShape = computed(
    () => this.showShapeInput() ?? this.config.controls.shape
  );
  protected readonly visibleColor = computed(
    () =>
      (this.showColorInput() ?? this.config.controls.color) && this.resolvedColorPresets().length > 0
  );
  protected readonly visibleIntensity = computed(
    () => this.showIntensityInput() ?? this.config.controls.intensity
  );
  protected readonly visibleSpeed = computed(
    () => this.showSpeedInput() ?? this.config.controls.speed
  );
  protected readonly hasVisibleControls = computed(
    () =>
      this.visibleArea() ||
      this.visibleShape() ||
      this.visibleColor() ||
      this.visibleIntensity() ||
      this.visibleSpeed()
  );

  protected readonly resolvedLabels = computed<SnowfallLabels>(() => ({
    ...DEFAULT_SNOWFALL_LABELS,
    ...this.labelsInput(),
  }));

  protected readonly minIntensity = MIN_INTENSITY;
  protected readonly maxIntensity = MAX_INTENSITY;
  protected readonly minSpeed = MIN_SPEED;
  protected readonly maxSpeed = MAX_SPEED;

  protected readonly areaOptions: readonly { value: SnowfallArea }[] = [
    { value: 'full' },
    { value: 'topbar' },
  ];

  protected readonly shapeOptions: readonly { value: SnowfallShape }[] = [
    { value: 'crystal' },
    { value: 'mixed' },
    { value: 'soft' },
  ];

  protected isPresetActive(preset: SnowfallColorPreset): boolean {
    return areSnowfallColorsEqual(this.service.color(), preset.color);
  }

  protected getPresetLabel(preset: SnowfallColorPreset): string {
    if (preset.id === 'auto' && preset.label === 'Auto') {
      return this.resolvedLabels().colorAutoLabel;
    }
    return preset.label;
  }

  protected getSwatchBackground(preset: SnowfallColorPreset, isDark: boolean): string {
    return getColorSwatchBackground(preset, isDark);
  }

  protected onIntensityInput(event: Event): void {
    const value = Number((event.target as HTMLInputElement).value);
    if (!Number.isNaN(value)) {
      this.service.setIntensity(value);
    }
  }

  protected onSpeedInput(event: Event): void {
    const value = Number((event.target as HTMLInputElement).value);
    if (!Number.isNaN(value)) {
      this.service.setSpeed(value);
    }
  }
}
