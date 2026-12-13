import { Component, InjectionToken, inject } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { SnowfallConfig } from '../models/snowfall.models';
import { SnowfallService } from '../services/snowfall.service';
import { provideScopedSnowfall } from './snowfall-scoped.provider';
import { mergeSnowfallConfig, provideSnowfall } from './snowfall.token';

const APP_ENV = new InjectionToken<{ appName: string; isAdmin: boolean }>('APP_ENV');

@Component({
  selector: 'ngx-test-scoped-host',
  standalone: true,
  providers: [
    provideScopedSnowfall({
      storageKey: 'ngx-snow-scoped-admin',
      defaultArea: 'topbar',
      controls: { area: false },
      labels: { title: 'Admin Snow' },
    }),
  ],
  template: '',
})
class ScopedHostComponent {
  readonly service = inject(SnowfallService);
}

describe('Snowfall providers & config helpers', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  afterEach(() => {
    localStorage.clear();
  });

  it('mergeSnowfallConfig should deep-merge controls, labels, arrays, and mode/alwaysActive', () => {
    const base: SnowfallConfig = {
      mode: 'seasonal',
      winterMonths: [12, 1],
      controls: { area: true, shape: true, color: true },
      labels: { title: 'Base Title', areaLabel: 'Base Area' },
      interactiveWind: true,
    };
    const override: SnowfallConfig = {
      alwaysActive: true,
      winterMonths: [11, 12, 1, 2],
      controls: { area: false },
      labels: { title: 'Admin Title' },
      zIndex: 999,
    };

    const merged = mergeSnowfallConfig(base, undefined, override);
    expect(merged.mode).toBe('always');
    expect(merged.alwaysActive).toBe(true);
    expect(merged.interactiveWind).toBe(true);
    expect(merged.zIndex).toBe(999);
    expect(merged.winterMonths).toEqual([11, 12, 1, 2]);
    expect(merged.controls).toEqual({ area: false, shape: true, color: true });
    expect(merged.labels).toEqual({ title: 'Admin Title', areaLabel: 'Base Area' });

    // Ensure arrays are cloned, not shared by reference
    merged.winterMonths?.push(3);
    expect(override.winterMonths).toEqual([11, 12, 1, 2]);
  });

  it('provideSnowfall should accept a factory function using inject()', () => {
    TestBed.configureTestingModule({
      providers: [
        { provide: APP_ENV, useValue: { appName: 'landing', isAdmin: false } },
        provideSnowfall(() => {
          const env = inject(APP_ENV);
          return {
            alwaysActive: !env.isAdmin,
            storageKey: `ngx-snow-${env.appName}`,
            defaultIntensity: env.isAdmin ? 50 : 120,
          };
        }),
      ],
    });

    const service = TestBed.inject(SnowfallService);
    expect(service.isEnabled()).toBe(true);
    expect(service.intensity()).toBe(120);
    expect(service.config().storageKey).toBe('ngx-snow-landing');
  });

  it('provideScopedSnowfall should inherit parent config and isolate service state', () => {
    TestBed.configureTestingModule({
      imports: [ScopedHostComponent],
      providers: [
        provideSnowfall({
          alwaysActive: true,
          storageKey: 'ngx-snow-root',
          interactiveWind: true,
          defaultIntensity: 140,
          controls: { shape: false },
        }),
      ],
    });

    const rootService = TestBed.inject(SnowfallService);
    const fixture = TestBed.createComponent(ScopedHostComponent);
    const scopedService = fixture.componentInstance.service;

    expect(scopedService).not.toBe(rootService);

    // Inherited from root
    expect(scopedService.config().alwaysActive).toBe(true);
    expect(scopedService.config().interactiveWind).toBe(true);
    expect(scopedService.config().controls.shape).toBe(false);
    expect(scopedService.intensity()).toBe(140);

    // Overridden by scoped provider
    expect(scopedService.config().storageKey).toBe('ngx-snow-scoped-admin');
    expect(scopedService.config().controls.area).toBe(false);
    expect(scopedService.config().labels.title).toBe('Admin Snow');
    expect(scopedService.area()).toBe('topbar');

    // Mutating scoped service does not affect root service
    scopedService.setIntensity(80);
    expect(scopedService.intensity()).toBe(80);
    expect(rootService.intensity()).toBe(140);
    expect(localStorage.getItem('ngx-snow-scoped-admin')).toContain('"intensity":80');
    expect(localStorage.getItem('ngx-snow-root')).toBeNull();

    fixture.destroy();
  });
});
