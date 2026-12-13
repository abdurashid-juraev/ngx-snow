import { EnvironmentProviders, InjectionToken, makeEnvironmentProviders } from '@angular/core';
import {
  DEFAULT_SNOWFALL_CONFIG,
  ResolvedSnowfallConfig,
  SnowfallConfig,
  SnowfallConfigInput,
  SnowfallMode,
} from '../models/snowfall.models';

/** Injection token holding the resolved snowfall configuration. */
export const SNOWFALL_CONFIG = new InjectionToken<ResolvedSnowfallConfig>('SNOWFALL_CONFIG', {
  providedIn: 'root',
  factory: () => DEFAULT_SNOWFALL_CONFIG,
});

function resolveModePair(
  next: SnowfallConfig | undefined,
  baseMode: SnowfallMode
): { mode: SnowfallMode; alwaysActive: boolean } {
  if (next?.mode !== undefined) {
    return { mode: next.mode, alwaysActive: next.mode === 'always' };
  }
  if (next?.alwaysActive === true) {
    return { mode: 'always', alwaysActive: true };
  }
  if (next?.alwaysActive === false) {
    const mode = baseMode === 'always' ? 'seasonal' : baseMode;
    return { mode, alwaysActive: false };
  }
  return { mode: baseMode, alwaysActive: baseMode === 'always' };
}

/**
 * Deep-merges multiple partial `SnowfallConfig` objects left-to-right.
 * Useful in monorepos to combine a shared base config with app-specific overrides.
 */
export function mergeSnowfallConfig(
  ...configs: readonly (SnowfallConfig | undefined)[]
): SnowfallConfig {
  const acc: SnowfallConfig = {};

  for (const next of configs) {
    if (!next) {
      continue;
    }

    const prevControls = acc.controls;
    const prevLabels = acc.labels;
    const prevMode = acc.mode ?? (acc.alwaysActive ? 'always' : undefined);

    Object.assign(acc, next);

    if (prevControls || next.controls) {
      acc.controls = { ...prevControls, ...next.controls };
    }
    if (prevLabels || next.labels) {
      acc.labels = { ...prevLabels, ...next.labels };
    }
    if (next.winterMonths !== undefined) {
      acc.winterMonths = [...next.winterMonths];
    }
    if (next.colorPresets !== undefined) {
      acc.colorPresets = [...next.colorPresets];
    }

    if (next.mode !== undefined || next.alwaysActive !== undefined) {
      const resolved = resolveModePair(next, prevMode ?? DEFAULT_SNOWFALL_CONFIG.mode);
      acc.mode = resolved.mode;
      acc.alwaysActive = resolved.alwaysActive;
    }
  }

  return acc;
}

/**
 * Resolves a partial `SnowfallConfig` on top of `base` (defaults to `DEFAULT_SNOWFALL_CONFIG`).
 */
export function resolveSnowfallConfig(
  config?: SnowfallConfig,
  base: ResolvedSnowfallConfig = DEFAULT_SNOWFALL_CONFIG
): ResolvedSnowfallConfig {
  const { mode, alwaysActive } = resolveModePair(config, base.mode);

  return {
    ...base,
    ...config,
    mode,
    alwaysActive,
    defaultColor:
      config && 'defaultColor' in config ? config.defaultColor : base.defaultColor,
    seasonRange:
      config && 'seasonRange' in config ? config.seasonRange : base.seasonRange,
    zIndex: config && 'zIndex' in config ? config.zIndex : base.zIndex,
    topbarHeight:
      config && 'topbarHeight' in config ? config.topbarHeight : base.topbarHeight,
    colorPresets: config?.colorPresets
      ? [...config.colorPresets]
      : [...base.colorPresets],
    winterMonths: config?.winterMonths
      ? [...config.winterMonths]
      : [...base.winterMonths],
    controls: {
      ...base.controls,
      ...config?.controls,
    },
    labels: {
      ...base.labels,
      ...config?.labels,
    },
  };
}

/**
 * Registers global configuration for `ngx-snow` in application providers.
 * Accepts either a static `SnowfallConfig` object or a factory function that can call `inject()`.
 *
 * ```ts
 * export const appConfig: ApplicationConfig = {
 *   providers: [provideSnowfall({ alwaysActive: true })],
 * };
 * ```
 */
export function provideSnowfall(config?: SnowfallConfigInput): EnvironmentProviders {
  if (typeof config === 'function') {
    return makeEnvironmentProviders([
      { provide: SNOWFALL_CONFIG, useFactory: () => resolveSnowfallConfig(config()) },
    ]);
  }

  return makeEnvironmentProviders([
    { provide: SNOWFALL_CONFIG, useValue: resolveSnowfallConfig(config) },
  ]);
}
