import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import {
  DEFAULT_SNOWFALL_LABELS,
  MAX_INTENSITY,
  MAX_SPEED,
  MIN_INTENSITY,
  MIN_SPEED,
  SnowfallArea,
  SnowfallLabels,
  SnowfallShape,
} from '../../models/snowfall.models';
import { SnowfallService } from '../../services/snowfall.service';
import { SNOWFALL_CONFIG } from '../../tokens/snowfall.token';

/**
 * Themeable, zero-dependency settings panel for `ngx-winter-snowfall`.
 * Supports CSS custom properties (`--snow-accent`, `--snow-bg`, `--snow-border`, `--snow-text`),
 * automatic light/dark adaptation, and customizable `labels` for i18n.
 */
@Component({
  selector: 'ngx-snowfall-settings',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (service.isSettingsVisible()) {
      @let l = resolvedLabels();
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
          <span class="ngx-snow-title">{{ l.title }}</span>
        </div>

        <button
          type="button"
          class="ngx-snow-switch"
          role="switch"
          [class.ngx-snow-switch-on]="service.isEnabled()"
          [attr.aria-checked]="service.isEnabled()"
          [attr.aria-label]="l.toggleAriaLabel"
          (click)="service.toggle()"
        >
          <span class="ngx-snow-switch-thumb"></span>
        </button>
      </div>

      @if (service.isEnabled() && hasVisibleControls()) {
        <div class="ngx-snow-body">
          @if (visibleArea()) {
            <div class="ngx-snow-field">
              <span class="ngx-snow-label">{{ l.areaLabel }}</span>
              <div class="ngx-snow-segmented" role="group" [attr.aria-label]="l.areaLabel">
                @for (opt of areaOptions; track opt.value) {
                  <button
                    type="button"
                    class="ngx-snow-seg-btn"
                    [class.ngx-snow-seg-active]="service.area() === opt.value"
                    (click)="service.setArea(opt.value)"
                  >
                    {{ opt.value === 'full' ? l.areaFull : l.areaTopbar }}
                  </button>
                }
              </div>
            </div>
          }

          @if (visibleShape()) {
            <div class="ngx-snow-field">
              <span class="ngx-snow-label">{{ l.shapeLabel }}</span>
              <div class="ngx-snow-segmented" role="group" [attr.aria-label]="l.shapeLabel">
                @for (opt of shapeOptions; track opt.value) {
                  <button
                    type="button"
                    class="ngx-snow-seg-btn"
                    [class.ngx-snow-seg-active]="service.shape() === opt.value"
                    (click)="service.setShape(opt.value)"
                  >
                    {{
                      opt.value === 'crystal'
                        ? l.shapeCrystal
                        : opt.value === 'mixed'
                          ? l.shapeMixed
                          : l.shapeSoft
                    }}
                  </button>
                }
              </div>
            </div>
          }

          @if (visibleIntensity()) {
            <label class="ngx-snow-slider-field">
              <div class="ngx-snow-slider-head">
                <span class="ngx-snow-label">{{ l.intensityLabel }}</span>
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
                <span class="ngx-snow-label">{{ l.speedLabel }}</span>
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
      }

      :host-context(.dark),
      :host-context([data-theme='dark']),
      :host-context(.dark-theme) {
        --snow-accent: #60a5fa;
        --snow-bg: #0f172a;
        --snow-border: #1e293b;
        --snow-text: #f1f5f9;
      }

      :host-context(.light),
      :host-context([data-theme='light']) {
        --snow-accent: #2563eb;
        --snow-bg: #ffffff;
        --snow-border: #e2e8f0;
        --snow-text: #0f172a;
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
        background: color-mix(in srgb, var(--snow-text) 8%, transparent);
      }

      .ngx-snow-seg-active {
        background: var(--snow-accent);
        color: #ffffff;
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

  /** Partial i18n labels override; unset keys fall back to English defaults. */
  readonly labels = input<Partial<SnowfallLabels>>({});
  /** Show/hide Area selector. Defaults to `SnowfallConfig.controls.area`. */
  readonly showArea = input<boolean | undefined>(undefined);
  /** Show/hide Shape selector. Defaults to `SnowfallConfig.controls.shape`. */
  readonly showShape = input<boolean | undefined>(undefined);
  /** Show/hide Density slider. Defaults to `SnowfallConfig.controls.intensity`. */
  readonly showIntensity = input<boolean | undefined>(undefined);
  /** Show/hide Speed slider. Defaults to `SnowfallConfig.controls.speed`. */
  readonly showSpeed = input<boolean | undefined>(undefined);

  protected readonly visibleArea = computed(() => this.showArea() ?? this.config.controls.area);
  protected readonly visibleShape = computed(() => this.showShape() ?? this.config.controls.shape);
  protected readonly visibleIntensity = computed(
    () => this.showIntensity() ?? this.config.controls.intensity
  );
  protected readonly visibleSpeed = computed(() => this.showSpeed() ?? this.config.controls.speed);
  protected readonly hasVisibleControls = computed(
    () =>
      this.visibleArea() ||
      this.visibleShape() ||
      this.visibleIntensity() ||
      this.visibleSpeed()
  );

  protected readonly resolvedLabels = computed<SnowfallLabels>(() => ({
    ...DEFAULT_SNOWFALL_LABELS,
    ...this.labels(),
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
