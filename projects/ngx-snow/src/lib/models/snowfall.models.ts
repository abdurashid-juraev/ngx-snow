/** Visual style of rendered snowflakes. */
export type SnowfallShape = 'crystal' | 'mixed' | 'soft';

/** Viewport region where snowfall is rendered. */
export type SnowfallArea = 'full' | 'topbar';

/** Activation mode for winter snowfall. */
export type SnowfallMode = 'seasonal' | 'manual' | 'always';

/** Exact calendar date range (`'MM-DD'`) for seasonal activation. */
export interface SnowfallSeasonRange {
  start: string;
  end: string;
}

/** Controls which settings are visible in `<ngx-snowfall-settings />` and editable via `SnowfallService`. */
export interface SnowfallControls {
  area: boolean;
  shape: boolean;
  intensity: boolean;
  speed: boolean;
}

/** Global configuration options for `provideSnowfall()`. */
export interface SnowfallConfig {
  /** Activation mode: `'seasonal'` (auto-on in winter, auto-off out of season), `'manual'` (user/code only), or `'always'`. Default: `'seasonal'`. */
  mode?: SnowfallMode;
  /** 1-indexed calendar months (1 = Jan, 12 = Dec) when snowfall is active by default. Default: `[12, 1, 2]`. */
  winterMonths?: number[];
  /** Optional exact `'MM-DD'` date range (takes precedence over `winterMonths` when set). */
  seasonRange?: SnowfallSeasonRange;
  /** When `true` in `'seasonal'` mode, `<ngx-snowfall-settings />` is hidden outside the winter season. Default: `true`. */
  hideSettingsOutOfSeason?: boolean;
  /** Shorthand for `mode: 'always'`. Kept for convenience. Default: `false`. */
  alwaysActive?: boolean;
  /** Default snowflake shape when no saved preference exists. Default: `'mixed'`. */
  defaultShape?: SnowfallShape;
  /** Default rendering area when no saved preference exists. Default: `'full'`. */
  defaultArea?: SnowfallArea;
  /** Default intensity percentage (25–200). Default: `100`. */
  defaultIntensity?: number;
  /** Default fall speed percentage (50–200). Default: `100`. */
  defaultSpeed?: number;
  /** Key used to persist user preferences in `localStorage`. Default: `'ngx-snow'`. */
  storageKey?: string;
  /** CSS selector checked on `document.documentElement` and `document.body` to detect dark mode. */
  darkModeSelector?: string;
  /** HTML attribute on `document.documentElement` during View Transitions that pauses rendering. */
  themeTransitionAttr?: string;
  /** Enables subtle cursor-driven horizontal wind on fine-pointer devices. Default: `false`. */
  interactiveWind?: boolean;
  /** Enables periodic organic wind gusts that gently sweep across the snowfall. Default: `false`. */
  windGusts?: boolean;
  /** Enables cursor repulsion that softly scatters nearby snowflakes on fine-pointer devices. Default: `false`. */
  cursorRepel?: boolean;
  /** Enables gentle opacity twinkling on crystal snowflakes. Default: `false`. */
  twinkle?: boolean;
  /** Enables subtle bottom-edge snowdrift accumulation (skipped in `'topbar'` area). Default: `false`. */
  accumulation?: boolean;
  /** Controls which settings are shown in `<ngx-snowfall-settings />`; `false` locks the setting to its default. */
  controls?: Partial<SnowfallControls>;
  /** When `false`, disables reading from and writing to `localStorage`. Default: `true`. */
  persist?: boolean;
}

/** Fully resolved snowfall configuration with all defaults applied. */
export type ResolvedSnowfallConfig = Required<Omit<SnowfallConfig, 'controls' | 'seasonRange'>> & {
  controls: SnowfallControls;
  seasonRange: SnowfallSeasonRange | undefined;
};

/** Persisted user preference state for snowfall. */
export interface SnowfallSettingsState {
  enabled: boolean;
  intensity: number;
  speed: number;
  shape: SnowfallShape;
  area: SnowfallArea;
}

/** Customizable i18n labels for `<ngx-snowfall-settings />`. */
export interface SnowfallLabels {
  title: string;
  toggleAriaLabel: string;
  areaLabel: string;
  areaFull: string;
  areaTopbar: string;
  shapeLabel: string;
  shapeCrystal: string;
  shapeMixed: string;
  shapeSoft: string;
  intensityLabel: string;
  speedLabel: string;
}

export const MIN_INTENSITY = 25;
export const MAX_INTENSITY = 200;
export const MIN_SPEED = 50;
export const MAX_SPEED = 200;

export const DEFAULT_SNOWFALL_CONTROLS: SnowfallControls = {
  area: true,
  shape: true,
  intensity: true,
  speed: true,
};

export const DEFAULT_SNOWFALL_CONFIG: ResolvedSnowfallConfig = {
  mode: 'seasonal',
  winterMonths: [12, 1, 2],
  seasonRange: undefined,
  hideSettingsOutOfSeason: true,
  alwaysActive: false,
  defaultShape: 'mixed',
  defaultArea: 'full',
  defaultIntensity: 100,
  defaultSpeed: 100,
  storageKey: 'ngx-snow',
  darkModeSelector: '.dark, [data-theme="dark"], .dark-theme',
  themeTransitionAttr: 'data-theme-transitioning',
  interactiveWind: false,
  windGusts: false,
  cursorRepel: false,
  twinkle: false,
  accumulation: false,
  controls: DEFAULT_SNOWFALL_CONTROLS,
  persist: true,
};

export const DEFAULT_SNOWFALL_LABELS: SnowfallLabels = {
  title: 'Winter Snowfall',
  toggleAriaLabel: 'Toggle snowfall effect',
  areaLabel: 'Area',
  areaFull: 'Full Screen',
  areaTopbar: 'Top Bar',
  shapeLabel: 'Shape',
  shapeCrystal: 'Crystal',
  shapeMixed: 'Mixed',
  shapeSoft: 'Soft',
  intensityLabel: 'Density',
  speedLabel: 'Speed',
};
