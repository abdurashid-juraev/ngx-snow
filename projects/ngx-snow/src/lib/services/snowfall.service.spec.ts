import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { provideSnowfall } from '../tokens/snowfall.token';
import { SnowfallService } from './snowfall.service';

describe('SnowfallService', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.restoreAllMocks();
  });

  afterEach(() => {
    localStorage.clear();
    vi.restoreAllMocks();
  });

  it('should initialize with default config when alwaysActive is true', () => {
    TestBed.configureTestingModule({
      providers: [provideSnowfall({ alwaysActive: true })],
    });

    const service = TestBed.inject(SnowfallService);
    expect(service.isWinterSeason()).toBe(true);
    expect(service.isEnabled()).toBe(true);
    expect(service.intensity()).toBe(100);
    expect(service.speed()).toBe(100);
    expect(service.shape()).toBe('mixed');
    expect(service.area()).toBe('full');
  });

  it('should be disabled by default outside winterMonths unless saved', () => {
    const nonCurrentMonth = ((new Date().getMonth() + 1) % 12) + 1;
    TestBed.configureTestingModule({
      providers: [provideSnowfall({ winterMonths: [nonCurrentMonth], alwaysActive: false })],
    });

    const service = TestBed.inject(SnowfallService);
    expect(service.isWinterSeason()).toBe(false);
    expect(service.isEnabled()).toBe(false);

    service.setEnabled(true);
    expect(service.isEnabled()).toBe(true);
  });

  it('should respect prefers-reduced-motion when no saved preference exists', () => {
    vi.spyOn(window, 'matchMedia').mockImplementation(
      (query: string) =>
        ({
          matches: query.includes('prefers-reduced-motion'),
          media: query,
          onchange: null,
          addEventListener: vi.fn(),
          removeEventListener: vi.fn(),
          addListener: vi.fn(),
          removeListener: vi.fn(),
          dispatchEvent: vi.fn(),
        }) as unknown as MediaQueryList
    );

    TestBed.configureTestingModule({
      providers: [provideSnowfall({ alwaysActive: true })],
    });

    const service = TestBed.inject(SnowfallService);
    expect(service.prefersReducedMotion()).toBe(true);
    expect(service.isEnabled()).toBe(false);
  });

  it('should clamp intensity (25-200) and speed (50-200) and persist to localStorage', () => {
    TestBed.configureTestingModule({
      providers: [provideSnowfall({ alwaysActive: true, storageKey: 'test-snow-key' })],
    });

    const service = TestBed.inject(SnowfallService);
    service.setIntensity(10);
    expect(service.intensity()).toBe(25);
    service.setIntensity(999);
    expect(service.intensity()).toBe(200);

    service.setSpeed(10);
    expect(service.speed()).toBe(50);
    service.setSpeed(500);
    expect(service.speed()).toBe(200);

    service.setShape('crystal');
    service.setArea('topbar');

    const stored = JSON.parse(localStorage.getItem('test-snow-key') ?? '{}');
    expect(stored).toEqual({
      enabled: true,
      intensity: 200,
      speed: 200,
      shape: 'crystal',
      area: 'topbar',
      color: null,
    });
  });

  it('should hydrate saved preferences and reset cleanly', () => {
    localStorage.setItem(
      'test-hydrate-key',
      JSON.stringify({
        enabled: false,
        intensity: 150,
        speed: 75,
        shape: 'soft',
        area: 'topbar',
      })
    );

    TestBed.configureTestingModule({
      providers: [provideSnowfall({ alwaysActive: true, storageKey: 'test-hydrate-key' })],
    });

    const service = TestBed.inject(SnowfallService);
    expect(service.isEnabled()).toBe(false);
    expect(service.intensity()).toBe(150);
    expect(service.speed()).toBe(75);
    expect(service.shape()).toBe('soft');
    expect(service.area()).toBe('topbar');

    service.reset();
    expect(localStorage.getItem('test-hydrate-key')).toBeNull();
    expect(service.isEnabled()).toBe(true);
    expect(service.intensity()).toBe(100);
    expect(service.speed()).toBe(100);
    expect(service.shape()).toBe('mixed');
    expect(service.area()).toBe('full');
  });

  it('should lock hidden controls to config defaults and ignore saved values', () => {
    localStorage.setItem(
      'test-locked-key',
      JSON.stringify({
        enabled: true,
        area: 'full',
        shape: 'soft',
      })
    );

    TestBed.configureTestingModule({
      providers: [
        provideSnowfall({
          alwaysActive: true,
          storageKey: 'test-locked-key',
          defaultArea: 'topbar',
          controls: { area: false },
        }),
      ],
    });

    const service = TestBed.inject(SnowfallService);
    expect(service.area()).toBe('topbar');
    expect(service.shape()).toBe('soft');

    service.setArea('full');
    expect(service.area()).toBe('topbar');
  });

  it('should not read or write localStorage when persist is false', () => {
    localStorage.setItem(
      'test-nopersist-key',
      JSON.stringify({ enabled: false, intensity: 180 })
    );

    TestBed.configureTestingModule({
      providers: [
        provideSnowfall({
          alwaysActive: true,
          storageKey: 'test-nopersist-key',
          persist: false,
        }),
      ],
    });

    const service = TestBed.inject(SnowfallService);
    expect(service.isEnabled()).toBe(true);
    expect(service.intensity()).toBe(100);

    service.setIntensity(150);
    const stored = JSON.parse(localStorage.getItem('test-nopersist-key') ?? '{}');
    expect(stored.intensity).toBe(180);
  });

  it('should auto-disable and hide settings out of season in seasonal mode even if localStorage had enabled: true', () => {
    const nonCurrentMonth = ((new Date().getMonth() + 1) % 12) + 1;
    localStorage.setItem('test-seasonal-leak', JSON.stringify({ enabled: true }));

    TestBed.configureTestingModule({
      providers: [
        provideSnowfall({
          mode: 'seasonal',
          winterMonths: [nonCurrentMonth],
          storageKey: 'test-seasonal-leak',
        }),
      ],
    });

    const service = TestBed.inject(SnowfallService);
    expect(service.isWinterSeason()).toBe(false);
    expect(service.isEnabled()).toBe(false);
    expect(service.isSettingsVisible()).toBe(false);
  });

  it('should keep settings visible out of season when hideSettingsOutOfSeason is false', () => {
    const nonCurrentMonth = ((new Date().getMonth() + 1) % 12) + 1;
    TestBed.configureTestingModule({
      providers: [
        provideSnowfall({
          mode: 'seasonal',
          winterMonths: [nonCurrentMonth],
          hideSettingsOutOfSeason: false,
        }),
      ],
    });

    const service = TestBed.inject(SnowfallService);
    expect(service.isWinterSeason()).toBe(false);
    expect(service.isEnabled()).toBe(false);
    expect(service.isSettingsVisible()).toBe(true);
  });

  it('should default to disabled in manual mode even during winter and persist manual toggle', () => {
    const currentMonth = new Date().getMonth() + 1;
    TestBed.configureTestingModule({
      providers: [
        provideSnowfall({
          mode: 'manual',
          winterMonths: [currentMonth],
          storageKey: 'test-manual-key',
        }),
      ],
    });

    const service = TestBed.inject(SnowfallService);
    expect(service.isEnabled()).toBe(false);
    expect(service.isSettingsVisible()).toBe(true);

    service.setEnabled(true);
    expect(service.isEnabled()).toBe(true);
    const stored = JSON.parse(localStorage.getItem('test-manual-key') ?? '{}');
    expect(stored.enabled).toBe(true);
  });

  it('should evaluate cross-year seasonRange accurately', () => {
    const now = new Date();
    const mm = String(now.getMonth() + 1).padStart(2, '0');
    const dd = String(now.getDate()).padStart(2, '0');

    TestBed.configureTestingModule({
      providers: [
        provideSnowfall({
          mode: 'seasonal',
          seasonRange: { start: `${mm}-${dd}`, end: `${mm}-${dd}` },
        }),
      ],
    });

    const service = TestBed.inject(SnowfallService);
    expect(service.isWinterSeason()).toBe(true);
    expect(service.isEnabled()).toBe(true);
  });

  it('should support defaultColor, setColor(), localStorage hydration (including null), controls.color lock, and reset()', () => {
    const defaultPalette = { dark: ['#38bdf8', '#a78bfa'], light: ['#0284c7', '#7c3aed'] };
    TestBed.configureTestingModule({
      providers: [
        provideSnowfall({
          alwaysActive: true,
          storageKey: 'test-color-key',
          defaultColor: defaultPalette,
        }),
      ],
    });

    const service = TestBed.inject(SnowfallService);
    expect(service.color()).toEqual(defaultPalette);

    service.setColor('#fde68a');
    expect(service.color()).toBe('#fde68a');
    expect(JSON.parse(localStorage.getItem('test-color-key') ?? '{}').color).toBe('#fde68a');

    // Explicit Auto selection (undefined) persists as null
    service.setColor(undefined);
    expect(service.color()).toBeUndefined();
    expect(JSON.parse(localStorage.getItem('test-color-key') ?? '{}').color).toBeNull();

    // Re-hydrating explicit null overrides defaultColor with Auto (undefined)
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [
        provideSnowfall({
          alwaysActive: true,
          storageKey: 'test-color-key',
          defaultColor: defaultPalette,
        }),
      ],
    });
    const rehydrated = TestBed.inject(SnowfallService);
    expect(rehydrated.color()).toBeUndefined();

    rehydrated.reset();
    expect(rehydrated.color()).toEqual(defaultPalette);

    // Locked controls.color: false ignores setColor and saved color
    localStorage.setItem('test-color-locked', JSON.stringify({ color: '#ff0000' }));
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [
        provideSnowfall({
          alwaysActive: true,
          storageKey: 'test-color-locked',
          defaultColor: '#bae6fd',
          controls: { color: false },
        }),
      ],
    });
    const locked = TestBed.inject(SnowfallService);
    expect(locked.color()).toBe('#bae6fd');
    locked.setColor('#000000');
    expect(locked.color()).toBe('#bae6fd');
  });

  it('should update config at runtime while preserving user modifications and locking disabled controls', () => {
    TestBed.configureTestingModule({
      providers: [
        provideSnowfall({
          mode: 'manual',
          storageKey: 'test-runtime-key',
          defaultIntensity: 100,
          defaultSpeed: 100,
        }),
      ],
    });

    const service = TestBed.inject(SnowfallService);
    expect(service.isEnabled()).toBe(false);
    expect(service.intensity()).toBe(100);

    // User modifies intensity, leaves speed untouched
    service.setIntensity(175);

    // Runtime API config arrives: changes defaultIntensity, defaultSpeed, mode, and locks shape
    service.updateConfig({
      mode: 'always',
      defaultIntensity: 60,
      defaultSpeed: 75,
      defaultShape: 'crystal',
      controls: { shape: false },
      labels: { title: 'Tenant Snow' },
    });

    // User-modified intensity is preserved; untouched speed & locked shape take new defaults
    expect(service.intensity()).toBe(175);
    expect(service.speed()).toBe(75);
    expect(service.shape()).toBe('crystal');
    expect(service.isEnabled()).toBe(true);
    expect(service.config().labels.title).toBe('Tenant Snow');

    // Explicit resetUserState overrides user modifications too
    service.updateConfig({ defaultIntensity: 90 }, { resetUserState: true });
    expect(service.intensity()).toBe(90);
  });

  it('should re-hydrate from new storageKey when updateConfig changes storageKey', () => {
    localStorage.setItem(
      'tenant-b-key',
      JSON.stringify({ enabled: true, intensity: 145, speed: 90, shape: 'soft', area: 'topbar' })
    );

    TestBed.configureTestingModule({
      providers: [
        provideSnowfall({
          mode: 'manual',
          storageKey: 'tenant-a-key',
        }),
      ],
    });

    const service = TestBed.inject(SnowfallService);
    expect(service.intensity()).toBe(100);

    service.updateConfig({ storageKey: 'tenant-b-key' });
    expect(service.isEnabled()).toBe(true);
    expect(service.intensity()).toBe(145);
    expect(service.shape()).toBe('soft');
    expect(service.area()).toBe('topbar');
  });
});
