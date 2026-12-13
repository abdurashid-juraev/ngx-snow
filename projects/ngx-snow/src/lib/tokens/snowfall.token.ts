import { EnvironmentProviders, InjectionToken, makeEnvironmentProviders } from '@angular/core';
import {
  DEFAULT_SNOWFALL_CONFIG,
  DEFAULT_SNOWFALL_CONTROLS,
  ResolvedSnowfallConfig,
  SnowfallConfig,
} from '../models/snowfall.models';

/** Injection token holding the resolved snowfall configuration. */
export const SNOWFALL_CONFIG = new InjectionToken<ResolvedSnowfallConfig>('SNOWFALL_CONFIG', {
  providedIn: 'root',
  factory: () => DEFAULT_SNOWFALL_CONFIG,
});

/**
 * Registers global configuration for `ngx-winter-snowfall` in application providers.
 *
 * ```ts
 * export const appConfig: ApplicationConfig = {
 *   providers: [provideSnowfall({ alwaysActive: true })],
 * };
 * ```
 */
export function provideSnowfall(config?: SnowfallConfig): EnvironmentProviders {
  const mode =
    config?.mode ?? (config?.alwaysActive ? 'always' : DEFAULT_SNOWFALL_CONFIG.mode);
  const merged: ResolvedSnowfallConfig = {
    ...DEFAULT_SNOWFALL_CONFIG,
    ...config,
    mode,
    alwaysActive: mode === 'always',
    defaultColor: config?.defaultColor,
    colorPresets: config?.colorPresets
      ? [...config.colorPresets]
      : [...DEFAULT_SNOWFALL_CONFIG.colorPresets],
    winterMonths: config?.winterMonths
      ? [...config.winterMonths]
      : [...DEFAULT_SNOWFALL_CONFIG.winterMonths],
    controls: {
      ...DEFAULT_SNOWFALL_CONTROLS,
      ...config?.controls,
    },
  };

  return makeEnvironmentProviders([{ provide: SNOWFALL_CONFIG, useValue: merged }]);
}
