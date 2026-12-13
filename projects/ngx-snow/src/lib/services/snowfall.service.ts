import { isPlatformBrowser } from '@angular/common';
import { DestroyRef, Injectable, PLATFORM_ID, computed, inject, signal } from '@angular/core';
import {
  MAX_INTENSITY,
  MAX_SPEED,
  MIN_INTENSITY,
  MIN_SPEED,
  ResolvedSnowfallConfig,
  SnowfallArea,
  SnowfallColor,
  SnowfallConfig,
  SnowfallConfigUpdateOptions,
  SnowfallSettingsState,
  SnowfallShape,
} from '../models/snowfall.models';
import { SNOWFALL_CONFIG, resolveSnowfallConfig } from '../tokens/snowfall.token';
import { isValidSnowfallColor } from '../utils/snowfall-color.utils';
import { clamp, isValidArea, isValidShape, parseMonthDay } from '../utils/snowfall.utils';

/**
 * Signal-based state manager for winter snowfall preferences.
 * Handles SSR-safe `localStorage` persistence, seasonal defaults, and `prefers-reduced-motion`.
 */
@Injectable({ providedIn: 'root' })
export class SnowfallService {
  private readonly _config = signal<ResolvedSnowfallConfig>(inject(SNOWFALL_CONFIG));
  private readonly platformId = inject(PLATFORM_ID);
  private readonly destroyRef = inject(DestroyRef);
  private readonly isBrowser = isPlatformBrowser(this.platformId);
  private readonly userModified = new Set<keyof SnowfallSettingsState>();

  /** Reactive resolved snowfall configuration for this injector scope. */
  readonly config = this._config.asReadonly();

  private readonly _isWinterSeason = signal<boolean>(this.computeIsWinterSeason());
  private readonly _prefersReducedMotion = signal<boolean>(this.detectReducedMotion());
  private readonly _isEnabled = signal<boolean>(false);
  private readonly _intensity = signal<number>(
    clamp(this._config().defaultIntensity, MIN_INTENSITY, MAX_INTENSITY)
  );
  private readonly _speed = signal<number>(
    clamp(this._config().defaultSpeed, MIN_SPEED, MAX_SPEED)
  );
  private readonly _shape = signal<SnowfallShape>(this._config().defaultShape);
  private readonly _area = signal<SnowfallArea>(this._config().defaultArea);
  private readonly _color = signal<SnowfallColor | undefined>(this._config().defaultColor);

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
    const cfg = this._config();
    if (cfg.mode !== 'seasonal') {
      return true;
    }
    return this._isWinterSeason() || !cfg.hideSettingsOutOfSeason;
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
    this.userModified.add('enabled');
    this._isEnabled.set(enabled);
    this.persistState();
  }

  /** Sets particle density percentage (clamped to 25–200) and persists the choice. */
  setIntensity(value: number): void {
    if (!this._config().controls.intensity) {
      return;
    }
    this.userModified.add('intensity');
    this._intensity.set(clamp(value, MIN_INTENSITY, MAX_INTENSITY));
    this.persistState();
  }

  /** Sets fall speed percentage (clamped to 50–200) and persists the choice. */
  setSpeed(value: number): void {
    if (!this._config().controls.speed) {
      return;
    }
    this.userModified.add('speed');
    this._speed.set(clamp(value, MIN_SPEED, MAX_SPEED));
    this.persistState();
  }

  /** Sets snowflake shape and persists the choice. */
  setShape(shape: SnowfallShape): void {
    if (!this._config().controls.shape) {
      return;
    }
    this.userModified.add('shape');
    this._shape.set(shape);
    this.persistState();
  }

  /** Sets rendering area (`full` or `topbar`) and persists the choice. */
  setArea(area: SnowfallArea): void {
    if (!this._config().controls.area) {
      return;
    }
    this.userModified.add('area');
    this._area.set(area);
    this.persistState();
  }

  /** Sets custom snowflake color/palette (or `undefined` for Auto) and persists the choice. */
  setColor(color: SnowfallColor | undefined): void {
    if (!this._config().controls.color) {
      return;
    }
    if (color !== undefined && !isValidSnowfallColor(color)) {
      return;
    }
    this.userModified.add('color');
    this._color.set(color);
    this.persistState();
  }

  /**
   * Updates configuration at runtime (e.g. after loading tenant/API settings or switching language).
   * Preserves user-modified and persisted preferences unless `resetUserState` is `true`,
   * a control is locked (`false`), or `storageKey` / `persist` changes.
   */
  updateConfig(patch: SnowfallConfig, options?: SnowfallConfigUpdateOptions): void {
    const prev = this._config();
    const next = resolveSnowfallConfig(patch, prev);
    this._config.set(next);
    this._isWinterSeason.set(this.computeIsWinterSeason());

    if (options?.resetUserState) {
      this.userModified.clear();
      this._isEnabled.set(this.computeDefaultEnabled());
      this._intensity.set(clamp(next.defaultIntensity, MIN_INTENSITY, MAX_INTENSITY));
      this._speed.set(clamp(next.defaultSpeed, MIN_SPEED, MAX_SPEED));
      this._shape.set(next.defaultShape);
      this._area.set(next.defaultArea);
      this._color.set(next.defaultColor);
      return;
    }

    if (prev.storageKey !== next.storageKey || (!prev.persist && next.persist)) {
      this.userModified.clear();
      this._intensity.set(clamp(next.defaultIntensity, MIN_INTENSITY, MAX_INTENSITY));
      this._speed.set(clamp(next.defaultSpeed, MIN_SPEED, MAX_SPEED));
      this._shape.set(next.defaultShape);
      this._area.set(next.defaultArea);
      this._color.set(next.defaultColor);
      this.hydrateState();
      return;
    }

    if (!next.controls.intensity || !this.userModified.has('intensity')) {
      this._intensity.set(clamp(next.defaultIntensity, MIN_INTENSITY, MAX_INTENSITY));
    }
    if (!next.controls.speed || !this.userModified.has('speed')) {
      this._speed.set(clamp(next.defaultSpeed, MIN_SPEED, MAX_SPEED));
    }
    if (!next.controls.shape || !this.userModified.has('shape')) {
      this._shape.set(next.defaultShape);
    }
    if (!next.controls.area || !this.userModified.has('area')) {
      this._area.set(next.defaultArea);
    }
    if (!next.controls.color || !this.userModified.has('color')) {
      this._color.set(next.defaultColor);
    }

    if (next.mode === 'seasonal' && !this._isWinterSeason()) {
      this._isEnabled.set(false);
    } else if (!this.userModified.has('enabled')) {
      this._isEnabled.set(this.computeDefaultEnabled());
    }
  }

  /** Clears saved preferences and restores configured defaults. */
  reset(): void {
    const cfg = this._config();
    this.userModified.clear();
    this.clearPersistedState();
    this._isEnabled.set(this.computeDefaultEnabled());
    this._intensity.set(clamp(cfg.defaultIntensity, MIN_INTENSITY, MAX_INTENSITY));
    this._speed.set(clamp(cfg.defaultSpeed, MIN_SPEED, MAX_SPEED));
    this._shape.set(cfg.defaultShape);
    this._area.set(cfg.defaultArea);
    this._color.set(cfg.defaultColor);
  }

  private computeDefaultEnabled(): boolean {
    const cfg = this._config();
    if (cfg.mode === 'manual') {
      return false;
    }
    if (this._prefersReducedMotion()) {
      return false;
    }
    if (cfg.mode === 'always') {
      return true;
    }
    return this._isWinterSeason();
  }

  private computeIsWinterSeason(): boolean {
    const cfg = this._config();
    if (cfg.mode === 'always' || cfg.alwaysActive) {
      return true;
    }
    const now = new Date();
    if (cfg.seasonRange) {
      const start = parseMonthDay(cfg.seasonRange.start);
      const end = parseMonthDay(cfg.seasonRange.end);
      if (start !== null && end !== null) {
        const current = (now.getMonth() + 1) * 100 + now.getDate();
        return start <= end
          ? current >= start && current <= end
          : current >= start || current <= end;
      }
    }
    const currentMonth = now.getMonth() + 1;
    return cfg.winterMonths.includes(currentMonth);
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
    const cfg = this._config();
    const saved = this.readPersistedState();
    const isSeasonalOutOfSeason = cfg.mode === 'seasonal' && !this._isWinterSeason();

    if (saved) {
      if (isSeasonalOutOfSeason) {
        this._isEnabled.set(false);
      } else if (typeof saved.enabled === 'boolean') {
        this._isEnabled.set(saved.enabled);
        this.userModified.add('enabled');
      } else {
        this._isEnabled.set(this.computeDefaultEnabled());
      }
      if (
        cfg.controls.intensity &&
        typeof saved.intensity === 'number' &&
        !Number.isNaN(saved.intensity)
      ) {
        this._intensity.set(clamp(saved.intensity, MIN_INTENSITY, MAX_INTENSITY));
        this.userModified.add('intensity');
      }
      if (
        cfg.controls.speed &&
        typeof saved.speed === 'number' &&
        !Number.isNaN(saved.speed)
      ) {
        this._speed.set(clamp(saved.speed, MIN_SPEED, MAX_SPEED));
        this.userModified.add('speed');
      }
      if (cfg.controls.shape && isValidShape(saved.shape)) {
        this._shape.set(saved.shape);
        this.userModified.add('shape');
      }
      if (cfg.controls.area && isValidArea(saved.area)) {
        this._area.set(saved.area);
        this.userModified.add('area');
      }
      if (cfg.controls.color) {
        if (saved.color === null) {
          this._color.set(undefined);
          this.userModified.add('color');
        } else if (isValidSnowfallColor(saved.color)) {
          this._color.set(saved.color);
          this.userModified.add('color');
        }
      }
      return;
    }

    this._isEnabled.set(this.computeDefaultEnabled());
  }

  private readPersistedState(): Partial<SnowfallSettingsState> | null {
    const cfg = this._config();
    if (!this.isBrowser || !cfg.persist) {
      return null;
    }
    try {
      const raw = window.localStorage.getItem(cfg.storageKey);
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
    const cfg = this._config();
    if (!this.isBrowser || !cfg.persist) {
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
      window.localStorage.setItem(cfg.storageKey, JSON.stringify(payload));
    } catch {
      // Ignore storage quota or privacy mode errors.
    }
  }

  private clearPersistedState(): void {
    const cfg = this._config();
    if (!this.isBrowser || !cfg.persist) {
      return;
    }
    try {
      window.localStorage.removeItem(cfg.storageKey);
    } catch {
      // Ignore storage access errors.
    }
  }
}
