import { SnowfallArea, SnowfallLabels, SnowfallShape } from 'ngx-snow';

export type IntegrationMode = 'dropin' | 'dashboard' | 'code' | 'container';
export type ActivationMode = 'seasonal' | 'range' | 'manual' | 'always';
export type EffectKey =
  | 'interactiveWind'
  | 'windGusts'
  | 'cursorRepel'
  | 'twinkle'
  | 'accumulation';
export type EffectsState = Record<EffectKey, boolean>;
export type ContainerColorMode = 'auto' | 'gold' | 'aurora';

export type IconName =
  | 'snowflake'
  | 'layout'
  | 'sliders'
  | 'code'
  | 'box'
  | 'wind'
  | 'waves'
  | 'pointer'
  | 'sparkles'
  | 'mountain'
  | 'globe'
  | 'copy'
  | 'check'
  | 'sun'
  | 'moon'
  | 'reset'
  | 'play'
  | 'pause'
  | 'calendar'
  | 'infinity'
  | 'palette'
  | 'cloud'
  | 'eye';

export const DEMO_VERSION = '1.1.0';
export const DEMO_INSTALL_CMD = 'npm install ngx-snow';
export const DEMO_TOPBAR_HEIGHT = 220;
export const DEMO_TAGS = ['Angular 17–22', 'Zero Deps', 'Signals', 'SSR'] as const;

export const COPY_FEEDBACK_MS = 1800;
export const THEME_TRANSITION_MS = 260;
export const THEME_STORAGE_KEY = 'ngx-snow-demo-theme';

export const CONTAINED_DEFAULTS = { intensity: 140, speed: 90 } as const;
export const SEASON_RANGE_EXAMPLE = { start: '12-15', end: '01-15' } as const;
export const WINTER_MONTHS_EXAMPLE = [12, 1, 2] as const;

export const DEFAULT_SWATCH_COLOR = '#60a5fa';
export const AUTO_SWATCH_GRADIENT = 'linear-gradient(135deg, #ffffff 50%, #60a5fa 50%)';

export const DEFAULT_EFFECTS: EffectsState = {
  interactiveWind: false,
  windGusts: false,
  cursorRepel: false,
  twinkle: false,
  accumulation: false,
};

export const UZ_LABELS: Partial<SnowfallLabels> = {
  title: 'Qishki qor yog‘ishi',
  toggleAriaLabel: 'Qor effektini yoqish yoki o‘chirish',
  areaLabel: 'Hudud',
  areaFull: 'Butun ekran',
  areaTopbar: 'Yuqori qism',
  shapeLabel: 'Shakl',
  shapeCrystal: 'Kristall',
  shapeMixed: 'Aralash',
  shapeSoft: 'Yumshoq',
  colorLabel: 'Rang',
  colorAutoLabel: 'Avto',
  intensityLabel: 'Zichlik',
  speedLabel: 'Tezlik',
};

export interface IntegrationModeMeta {
  readonly id: IntegrationMode;
  readonly label: string;
  readonly icon: IconName;
  readonly codeTitle: string;
  readonly codeBadge: string;
}

export const INTEGRATION_MODES: readonly IntegrationModeMeta[] = [
  {
    id: 'dropin',
    label: 'Drop-in UI',
    icon: 'layout',
    codeTitle: 'Drop-in UI Setup',
    codeBadge: 'app.config.ts + app.html',
  },
  {
    id: 'dashboard',
    label: 'Dashboard UI',
    icon: 'sliders',
    codeTitle: 'Custom Dashboard UI',
    codeBadge: 'settings.component.ts',
  },
  {
    id: 'code',
    label: 'Code Only',
    icon: 'code',
    codeTitle: 'Config-Only Setup',
    codeBadge: 'No Settings UI',
  },
  {
    id: 'container',
    label: 'Scoped Card',
    icon: 'box',
    codeTitle: 'Scoped Container Card',
    codeBadge: 'hero-card.html',
  },
];

export interface LiveEffectMeta {
  readonly key: EffectKey;
  readonly label: string;
  readonly icon: IconName;
  readonly tooltip: string;
}

export const LIVE_EFFECTS: readonly LiveEffectMeta[] = [
  {
    key: 'interactiveWind',
    label: 'Wind',
    icon: 'wind',
    tooltip: "Wind — qor kursor harakatiga ergashib og'adi",
  },
  {
    key: 'windGusts',
    label: 'Gusts',
    icon: 'waves',
    tooltip: 'Gusts — vaqti-vaqti bilan shamol esadi',
  },
  {
    key: 'cursorRepel',
    label: 'Repel',
    icon: 'pointer',
    tooltip: 'Repel — kursor qor zarralarini itaradi',
  },
  {
    key: 'twinkle',
    label: 'Twinkle',
    icon: 'sparkles',
    tooltip: 'Twinkle — qor zarralari yaltirab turadi',
  },
  {
    key: 'accumulation',
    label: 'Drift',
    icon: 'mountain',
    tooltip: "Drift — qor sahifa pastida to'planadi (Full Screen)",
  },
];

export interface ActivationModeMeta {
  readonly id: ActivationMode;
  readonly label: string;
  readonly icon: IconName;
  readonly description: string;
}

export const ACTIVATION_MODES: readonly ActivationModeMeta[] = [
  {
    id: 'seasonal',
    label: 'Seasonal',
    icon: 'snowflake',
    description: 'Auto-enables in Dec–Feb (winterMonths: [12, 1, 2]) and turns OFF on March 1.',
  },
  {
    id: 'range',
    label: 'Date Range',
    icon: 'calendar',
    description: 'Active only between exact MM-DD dates (e.g. Dec 15 – Jan 15) and auto-disables afterward.',
  },
  {
    id: 'manual',
    label: 'Manual',
    icon: 'sliders',
    description: 'Starts OFF year-round (even in winter). Only turns ON when user or code enables it.',
  },
  {
    id: 'always',
    label: 'Always',
    icon: 'infinity',
    description: 'Active year-round by default regardless of the current month.',
  },
];

export const AREA_OPTIONS: readonly { value: SnowfallArea; label: string; tooltip: string }[] = [
  { value: 'full', label: 'Full Screen', tooltip: "Qor butun ekran bo'ylab yog'adi" },
  { value: 'topbar', label: 'Top Bar', tooltip: "Qor faqat tepada (topbar) yog'adi" },
];

export const SHAPE_OPTIONS: readonly SnowfallShape[] = ['crystal', 'mixed', 'soft'];

export interface ServicePreset {
  readonly id: 'gentle' | 'blizzard';
  readonly label: string;
  readonly icon: IconName;
  readonly intensity: number;
  readonly speed: number;
}

export const SERVICE_PRESETS: readonly ServicePreset[] = [
  { id: 'gentle', label: 'Gentle (60%)', icon: 'cloud', intensity: 60, speed: 80 },
  { id: 'blizzard', label: 'Blizzard (180%)', icon: 'snowflake', intensity: 180, speed: 150 },
];
