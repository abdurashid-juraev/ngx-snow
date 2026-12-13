import { isPlatformBrowser } from '@angular/common';
import { DestroyRef, Injectable, PLATFORM_ID, computed, inject, signal } from '@angular/core';
import {
  MAX_INTENSITY,
  MAX_SPEED,
  MIN_INTENSITY,
  MIN_SPEED,
  SnowfallArea,
  SnowfallColor,
  SnowfallSettingsState,
  SnowfallShape,
} from '../models/snowfall.models';
import { SNOWFALL_CONFIG } from '../tokens/snowfall.token';
import { isValidSnowfallColor } from '../utils/snowfall-color.utils';
import { clamp, isValidArea, isValidShape, parseMonthDay } from '../utils/snowfall.utils';

/**
 * Signal-based state manager for winter snowfall preferences.
 * Handles SSR-safe `localStorage` persistence, seasonal defaults, and `prefers-reduced-motion`.
 */
@Injectable({ providedIn: 'root' })
export class SnowfallService {
  private readonly config = inject(SNOWFALL_CONFIG);
  private readonly platformId = inject(PLATFORM_ID);
  private readonly destroyRef = inject(DestroyRef);
  private readonly isBrowser = isPlatformBrowser(this.platformId);

  private readonly _isWinterSeason = signal<boolean>(this.computeIsWinterSeason());
  private readonly _prefersReducedMotion = signal<boolean>(this.detectReducedMotion());
  private readonly _isEnabled = signal<boolean>(false);
  private readonly _intensity = signal<number>(
    clamp(this.config.defaultIntensity, MIN_INTENSITY, MAX_INTENSITY)
  );
  private readonly _speed = signal<number>(clamp(this.config.defaultSpeed, MIN_SPEED, MAX_SPEED));
  private readonly _shape = signal<SnowfallShape>(this.config.defaultShape);
  private readonly _area = signal<SnowfallArea>(this.config.defaultArea);
  private readonly _color = signal<SnowfallColor | undefined>(this.config.defaultColor);

  /** Whether snowfall is currently enabled. */
  readonly isEnabled = this._isEnabled.asReadonly();
  /** Particle density percentage (25–200). */
  readonly intensity = this._intensity.asReadonly();
  /** Fall speed percentage (50–200). */
  readonly speed = this._speed.asReadonly();
  /** Active snowflake visual style. */
  readonly shape = this._shape.asReadonly();
  /** Active viewport rendering area. */
  readonly area = this._area.asReadonly();
  /** Active custom snowflake color/palette, or `undefined` for theme-adaptive defaults. */
  readonly color = this._color.asReadonly();
  /** Whether the current month is within `winterMonths` or `alwaysActive` is enabled. */
  readonly isWinterSeason = this._isWinterSeason.asReadonly();
  /** Whether the OS/browser requests reduced motion. */
  readonly prefersReducedMotion = this._prefersReducedMotion.asReadonly();
  /** Whether `<ngx-snowfall-settings />` should be visible in the current mode & season. */
  readonly isSettingsVisible = computed(() => {
    if (this.config.mode !== 'seasonal') {
      return true;
    }
    return this._isWinterSeason() || !this.config.hideSettingsOutOfSeason;
  });

  constructor() {
    this.hydrateState();
    this.watchReducedMotion();
  }

  /** Toggles snowfall on or off and persists the choice. */
  toggle(): void {
    this.setEnabled(!this._isEnabled());
  }

  /** Enables or disables snowfall and persists the choice. */
  setEnabled(enabled: boolean): void {
    this._isEnabled.set(enabled);
    this.persistState();
  }

  /** Sets particle density percentage (clamped to 25–200) and persists the choice. */
  setIntensity(value: number): void {
    if (!this.config.controls.intensity) {
      return;
    }
    this._intensity.set(clamp(value, MIN_INTENSITY, MAX_INTENSITY));
    this.persistState();
  }

  /** Sets fall speed percentage (clamped to 50–200) and persists the choice. */
  setSpeed(value: number): void {
    if (!this.config.controls.speed) {
      return;
    }
    this._speed.set(clamp(value, MIN_SPEED, MAX_SPEED));
    this.persistState();
  }

  /** Sets snowflake shape and persists the choice. */
  setShape(shape: SnowfallShape): void {
    if (!this.config.controls.shape) {
      return;
    }
    this._shape.set(shape);
    this.persistState();
  }

  /** Sets rendering area (`full` or `topbar`) and persists the choice. */
  setArea(area: SnowfallArea): void {
    if (!this.config.controls.area) {
      return;
    }
    this._area.set(area);
    this.persistState();
  }

  /** Sets custom snowflake color/palette (or `undefined` for Auto) and persists the choice. */
  setColor(color: SnowfallColor | undefined): void {
    if (!this.config.controls.color) {
      return;
    }
    if (color !== undefined && !isValidSnowfallColor(color)) {
      return;
    }
    this._color.set(color);
    this.persistState();
  }

  /** Clears saved preferences and restores configured defaults. */
  reset(): void {
    this.clearPersistedState();
    this._isEnabled.set(this.computeDefaultEnabled());
    this._intensity.set(clamp(this.config.defaultIntensity, MIN_INTENSITY, MAX_INTENSITY));
    this._speed.set(clamp(this.config.defaultSpeed, MIN_SPEED, MAX_SPEED));
    this._shape.set(this.config.defaultShape);
    this._area.set(this.config.defaultArea);
    this._color.set(this.config.defaultColor);
  }

  private computeDefaultEnabled(): boolean {
    if (this.config.mode === 'manual') {
      return false;
    }
    if (this._prefersReducedMotion()) {
      return false;
    }
    if (this.config.mode === 'always') {
      return true;
    }
    return this._isWinterSeason();
  }

  private computeIsWinterSeason(): boolean {
    if (this.config.mode === 'always' || this.config.alwaysActive) {
      return true;
    }
    const now = new Date();
    if (this.config.seasonRange) {
      const start = parseMonthDay(this.config.seasonRange.start);
      const end = parseMonthDay(this.config.seasonRange.end);
      if (start !== null && end !== null) {
        const current = (now.getMonth() + 1) * 100 + now.getDate();
        return start <= end
          ? current >= start && current <= end
          : current >= start || current <= end;
      }
    }
    const currentMonth = now.getMonth() + 1;
    return this.config.winterMonths.includes(currentMonth);
  }

  private detectReducedMotion(): boolean {
    if (!this.isBrowser || typeof window.matchMedia !== 'function') {
      return false;
    }
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  }

  private watchReducedMotion(): void {
    if (!this.isBrowser || typeof window.matchMedia !== 'function') {
      return;
    }

    const mediaQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onChange = (event: MediaQueryListEvent): void => {
      this._prefersReducedMotion.set(event.matches);
      if (event.matches && this._isEnabled()) {
        this._isEnabled.set(false);
      }
    };

    if (typeof mediaQuery.addEventListener === 'function') {
      mediaQuery.addEventListener('change', onChange);
      this.destroyRef.onDestroy(() => mediaQuery.removeEventListener('change', onChange));
    }
  }

  private hydrateState(): void {
    const saved = this.readPersistedState();
    const isSeasonalOutOfSeason = this.config.mode === 'seasonal' && !this._isWinterSeason();

    if (saved) {
      if (isSeasonalOutOfSeason) {
        this._isEnabled.set(false);
      } else if (typeof saved.enabled === 'boolean') {
        this._isEnabled.set(saved.enabled);
      } else {
        this._isEnabled.set(this.computeDefaultEnabled());
      }
      if (
        this.config.controls.intensity &&
        typeof saved.intensity === 'number' &&
        !Number.isNaN(saved.intensity)
      ) {
        this._intensity.set(clamp(saved.intensity, MIN_INTENSITY, MAX_INTENSITY));
      }
      if (
        this.config.controls.speed &&
        typeof saved.speed === 'number' &&
        !Number.isNaN(saved.speed)
      ) {
        this._speed.set(clamp(saved.speed, MIN_SPEED, MAX_SPEED));
      }
      if (this.config.controls.shape && isValidShape(saved.shape)) {
        this._shape.set(saved.shape);
      }
      if (this.config.controls.area && isValidArea(saved.area)) {
        this._area.set(saved.area);
      }
      if (this.config.controls.color) {
        if (saved.color === null) {
          this._color.set(undefined);
        } else if (isValidSnowfallColor(saved.color)) {
          this._color.set(saved.color);
        }
      }
      return;
    }

    this._isEnabled.set(this.computeDefaultEnabled());
  }

  private readPersistedState(): Partial<SnowfallSettingsState> | null {
    if (!this.isBrowser || !this.config.persist) {
      return null;
    }
    try {
      const raw = window.localStorage.getItem(this.config.storageKey);
      if (!raw) {
        return null;
      }
      const parsed: unknown = JSON.parse(raw);
      return typeof parsed === 'object' && parsed !== null
        ? (parsed as Partial<SnowfallSettingsState>)
        : null;
    } catch {
      return null;
    }
  }

  private persistState(): void {
    if (!this.isBrowser || !this.config.persist) {
      return;
    }
    try {
      const payload: SnowfallSettingsState = {
        enabled: this._isEnabled(),
        intensity: this._intensity(),
        speed: this._speed(),
        shape: this._shape(),
        area: this._area(),
        color: this._color() ?? null,
      };
      window.localStorage.setItem(this.config.storageKey, JSON.stringify(payload));
    } catch {
      // Ignore storage quota or privacy mode errors.
    }
  }

  private clearPersistedState(): void {
    if (!this.isBrowser || !this.config.persist) {
      return;
    }
    try {
      window.localStorage.removeItem(this.config.storageKey);
    } catch {
      // Ignore storage access errors.
    }
  }
}
