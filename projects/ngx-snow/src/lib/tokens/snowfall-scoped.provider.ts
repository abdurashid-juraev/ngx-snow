import { Provider, inject } from '@angular/core';
import { DEFAULT_SNOWFALL_CONFIG, SnowfallConfigInput } from '../models/snowfall.models';
import { SnowfallService } from '../services/snowfall.service';
import { SNOWFALL_CONFIG, resolveSnowfallConfig } from './snowfall.token';

/**
 * Registers a route- or component-scoped `SnowfallService` and `SNOWFALL_CONFIG`.
 * Automatically inherits from the nearest parent `SNOWFALL_CONFIG` (or `DEFAULT_SNOWFALL_CONFIG`)
 * and isolates state and `localStorage` persistence for that injector subtree.
 */
export function provideScopedSnowfall(config?: SnowfallConfigInput): Provider[] {
  return [
    {
      provide: SNOWFALL_CONFIG,
      useFactory: () => {
        const parent =
          inject(SNOWFALL_CONFIG, { optional: true, skipSelf: true }) ?? DEFAULT_SNOWFALL_CONFIG;
        const next = typeof config === 'function' ? config() : config;
        return resolveSnowfallConfig(next, parent);
      },
    },
    SnowfallService,
  ];
}
