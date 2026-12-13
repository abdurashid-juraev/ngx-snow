/** Visual style of rendered snowflakes. */
export type SnowfallShape = 'crystal' | 'mixed' | 'soft';

/** Viewport region where snowfall is rendered. */
export type SnowfallArea = 'full' | 'topbar';

/** Activation mode for winter snowfall. */
export type SnowfallMode = 'seasonal' | 'manual' | 'always';

/** A single CSS color or an array palette of CSS colors. */
export type SnowfallColorValue = string | readonly string[];

/** Theme-specific colors for light and dark modes. */
export interface SnowfallThemeColor {
  light?: SnowfallColorValue;
  dark?: SnowfallColorValue;
}

/** Custom color or palette configuration (single color, palette, or theme-aware map). */
export type SnowfallColor = SnowfallColorValue | SnowfallThemeColor;

/** Preset entry displayed in `<ngx-snowfall-settings />` color swatch picker. */
export interface SnowfallColorPreset {
  id: string;
  label: string;
  color?: SnowfallColor;
  swatch?: string;
}

/** Exact calendar date range (`'MM-DD'`) for seasonal activation. */
export interface SnowfallSeasonRange {
  start: string;
  end: string;
}

/** Controls which settings are visible in `<ngx-snowfall-settings />` and editable via `SnowfallService`. */
export interface SnowfallControls {
  area: boolean;
  shape: boolean;
  color: boolean;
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
  /** Default custom snowflake color or palette. `undefined` uses theme-adaptive defaults. */
  defaultColor?: SnowfallColor;
  /** Swatch presets displayed in `<ngx-snowfall-settings />`. */
  colorPresets?: readonly SnowfallColorPreset[];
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
  /** Global i18n labels for `<ngx-snowfall-settings />`; component `[labels]` input overrides individual keys. */
  labels?: Partial<SnowfallLabels>;
  /** Optional CSS `z-index` for the fixed snowfall canvas overlay (default `50`, also overridable via `--snow-z-index`). */
  zIndex?: number;
  /** Optional height for `'topbar'` area (number in px or CSS length string, default `150px`, also overridable via `--snow-topbar-height`). */
  topbarHeight?: number | string;
}

/** Static config object or factory function (supporting `inject()`) passed to `provideSnowfall()` / `provideScopedSnowfall()`. */
export type SnowfallConfigInput = SnowfallConfig | (() => SnowfallConfig);

/** Options for `SnowfallService.updateConfig()`. */
export interface SnowfallConfigUpdateOptions {
  /** When `true`, resets active user preferences to the newly resolved config defaults. */
  resetUserState?: boolean;
}

/** Fully resolved snowfall configuration with all defaults applied. */
export type ResolvedSnowfallConfig = Required<
  Omit<
    SnowfallConfig,
    'controls' | 'seasonRange' | 'defaultColor' | 'labels' | 'zIndex' | 'topbarHeight'
  >
> & {
  controls: SnowfallControls;
  seasonRange: SnowfallSeasonRange | undefined;
  defaultColor: SnowfallColor | undefined;
  labels: SnowfallLabels;
  zIndex: number | undefined;
  topbarHeight: number | string | undefined;
};

/** Persisted user preference state for snowfall. */
export interface SnowfallSettingsState {
  enabled: boolean;
  intensity: number;
  speed: number;
  shape: SnowfallShape;
  area: SnowfallArea;
  color?: SnowfallColor | null;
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
  colorLabel: string;
  colorAutoLabel: string;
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
  color: true,
  intensity: true,
  speed: true,
};

export const DEFAULT_SNOWFALL_COLOR_PRESETS: readonly SnowfallColorPreset[] = [
  {
    id: 'auto',
    label: 'Auto',
    color: undefined,
    swatch: 'linear-gradient(135deg, #ffffff 50%, #60a5fa 50%)',
  },
  {
    id: 'ice',
    label: 'Ice',
    color: { dark: '#bae6fd', light: '#0284c7' },
  },
  {
    id: 'gold',
    label: 'Gold',
    color: { dark: '#fde68a', light: '#d97706' },
  },
  {
    id: 'rose',
    label: 'Rose',
    color: { dark: '#fbcfe8', light: '#db2777' },
  },
  {
    id: 'aurora',
    label: 'Aurora',
    color: {
      dark: ['#38bdf8', '#a78bfa', '#34d399'],
      light: ['#0284c7', '#7c3aed', '#059669'],
    },
  },
];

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
  colorLabel: 'Color',
  colorAutoLabel: 'Auto',
  intensityLabel: 'Density',
  speedLabel: 'Speed',
};

export const DEFAULT_SNOWFALL_CONFIG: ResolvedSnowfallConfig = {
  mode: 'seasonal',
  winterMonths: [12, 1, 2],
  seasonRange: undefined,
  hideSettingsOutOfSeason: true,
  alwaysActive: false,
  defaultShape: 'mixed',
  defaultColor: undefined,
  colorPresets: DEFAULT_SNOWFALL_COLOR_PRESETS,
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
  labels: DEFAULT_SNOWFALL_LABELS,
  zIndex: undefined,
  topbarHeight: undefined,
};
