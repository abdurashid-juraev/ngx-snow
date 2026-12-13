import { PLATFORM_ID } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SnowfallService } from '../../services/snowfall.service';
import { provideSnowfall } from '../../tokens/snowfall.token';
import { SnowfallComponent } from './snowfall.component';

function createMockCanvasContext(canvas?: HTMLCanvasElement): CanvasRenderingContext2D {
  const gradientStub = { addColorStop: vi.fn() };
  return {
    canvas: canvas ?? ({ width: 1024, height: 768 } as unknown as HTMLCanvasElement),
    save: vi.fn(),
    restore: vi.fn(),
    translate: vi.fn(),
    rotate: vi.fn(),
    beginPath: vi.fn(),
    moveTo: vi.fn(),
    lineTo: vi.fn(),
    quadraticCurveTo: vi.fn(),
    closePath: vi.fn(),
    arc: vi.fn(),
    fill: vi.fn(),
    stroke: vi.fn(),
    clearRect: vi.fn(),
    setTransform: vi.fn(),
    drawImage: vi.fn(),
    createRadialGradient: vi.fn(() => gradientStub),
    createLinearGradient: vi.fn(() => gradientStub),
    fillStyle: '',
    strokeStyle: '',
    lineWidth: 1,
    lineCap: 'butt',
    lineJoin: 'miter',
    globalAlpha: 1,
  } as unknown as CanvasRenderingContext2D;
}

describe('SnowfallComponent', () => {
  let fixture: ComponentFixture<SnowfallComponent>;
  let service: SnowfallService;

  beforeEach(async () => {
    localStorage.clear();
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(function (
      this: HTMLCanvasElement
    ) {
      return createMockCanvasContext(this);
    });

    await TestBed.configureTestingModule({
      imports: [SnowfallComponent],
      providers: [provideSnowfall({ alwaysActive: true })],
    }).compileComponents();

    fixture = TestBed.createComponent(SnowfallComponent);
    service = TestBed.inject(SnowfallService);
    fixture.detectChanges();
  });

  afterEach(() => {
    fixture.destroy();
    localStorage.clear();
    vi.restoreAllMocks();
  });

  it('should render canvas when snowfall is enabled and hide when disabled', () => {
    expect(fixture.nativeElement.querySelector('canvas.ngx-snowfall-canvas')).toBeTruthy();

    service.setEnabled(false);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('canvas.ngx-snowfall-canvas')).toBeNull();
  });

  it('should apply topbar class when area is set to topbar', () => {
    service.setArea('topbar');
    fixture.detectChanges();

    const canvas = fixture.nativeElement.querySelector('canvas.ngx-snowfall-canvas') as HTMLCanvasElement;
    expect(canvas).toBeTruthy();
    expect(canvas.classList.contains('ngx-snowfall-topbar')).toBe(true);
  });

  it('should re-measure canvas via ResizeObserver after switching to topbar (no squashed flakes)', () => {
    const roCallbacks: Array<() => void> = [];
    const observed: Element[] = [];
    const disconnect = vi.fn();
    vi.stubGlobal(
      'ResizeObserver',
      class {
        constructor(cb: () => void) {
          roCallbacks.push(cb);
        }
        observe(el: Element): void {
          observed.push(el);
        }
        unobserve(): void {}
        disconnect = disconnect;
      }
    );

    const canvas = fixture.nativeElement.querySelector('canvas.ngx-snowfall-canvas') as HTMLCanvasElement;
    // Simulate stale full-viewport layout at the moment the engine receives the area change.
    let cssHeight = 768;
    vi.spyOn(canvas, 'getBoundingClientRect').mockImplementation(
      () => ({ width: 1024, height: cssHeight }) as DOMRect
    );

    service.setArea('topbar');
    fixture.detectChanges();
    expect(observed).toContain(canvas);

    // Layout settles: topbar class applied, CSS height is now 150px.
    cssHeight = 150;
    roCallbacks.at(-1)?.();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    expect(canvas.height).toBe(Math.round(150 * dpr));

    service.setArea('full');
    fixture.detectChanges();
    expect(disconnect).toHaveBeenCalled();
    vi.unstubAllGlobals();
  });

  it('should allow direct [area] input to override service area', () => {
    expect(service.area()).toBe('full');
    fixture.componentRef.setInput('area', 'topbar');
    fixture.detectChanges();

    const canvas = fixture.nativeElement.querySelector('canvas.ngx-snowfall-canvas') as HTMLCanvasElement;
    expect(canvas).toBeTruthy();
    expect(canvas.classList.contains('ngx-snowfall-topbar')).toBe(true);
  });

  it('should apply contained class when [contained] is true', () => {
    fixture.componentRef.setInput('contained', true);
    fixture.detectChanges();

    const canvas = fixture.nativeElement.querySelector('canvas.ngx-snowfall-canvas') as HTMLCanvasElement;
    expect(canvas).toBeTruthy();
    expect(canvas.classList.contains('ngx-snowfall-contained')).toBe(true);
    expect(canvas.classList.contains('ngx-snowfall-topbar')).toBe(false);
  });

  it('should allow direct [enabled] input to override service.isEnabled()', () => {
    service.setEnabled(false);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('canvas.ngx-snowfall-canvas')).toBeNull();

    fixture.componentRef.setInput('enabled', true);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('canvas.ngx-snowfall-canvas')).toBeTruthy();
  });

  it('should properly resize recreated canvas after toggling OFF and back ON', () => {
    service.setEnabled(false);
    fixture.detectChanges();

    service.setEnabled(true);
    fixture.detectChanges();

    const canvas = fixture.nativeElement.querySelector('canvas.ngx-snowfall-canvas') as HTMLCanvasElement;
    expect(canvas).toBeTruthy();
    const expectedDpr = Math.min(window.devicePixelRatio || 1, 2);
    expect(canvas.width).toBe(Math.round((window.innerWidth || 1024) * expectedDpr));
    expect(canvas.height).toBe(Math.round((window.innerHeight || 768) * expectedDpr));
  });

  it('should release canvas dimensions (GPU buffer) when disabled or destroyed', () => {
    const canvas = fixture.nativeElement.querySelector('canvas.ngx-snowfall-canvas') as HTMLCanvasElement;
    expect(canvas.width).toBeGreaterThan(0);
    expect(canvas.height).toBeGreaterThan(0);

    service.setEnabled(false);
    fixture.detectChanges();

    expect(canvas.width).toBe(0);
    expect(canvas.height).toBe(0);
  });

  it('should accept and dynamically update windGusts, cursorRepel, twinkle, and accumulation inputs', () => {
    const addSpy = vi.spyOn(window, 'addEventListener');
    const removeSpy = vi.spyOn(window, 'removeEventListener');

    fixture.componentRef.setInput('windGusts', true);
    fixture.componentRef.setInput('cursorRepel', true);
    fixture.componentRef.setInput('twinkle', true);
    fixture.componentRef.setInput('accumulation', true);
    fixture.detectChanges();

    expect(addSpy).toHaveBeenCalledWith('mousemove', expect.any(Function), { passive: true });

    fixture.componentRef.setInput('cursorRepel', false);
    fixture.detectChanges();

    expect(removeSpy).toHaveBeenCalledWith('mousemove', expect.any(Function));
  });

  it('should not call getBoundingClientRect synchronously on mousemove in contained cursorRepel mode', () => {
    fixture.componentRef.setInput('contained', true);
    fixture.componentRef.setInput('cursorRepel', true);
    fixture.detectChanges();

    const canvas = fixture.nativeElement.querySelector('canvas.ngx-snowfall-canvas') as HTMLCanvasElement;
    const rectSpy = vi.spyOn(canvas, 'getBoundingClientRect');

    window.dispatchEvent(new MouseEvent('mousemove', { clientX: 120, clientY: 80 }));
    window.dispatchEvent(new MouseEvent('mousemove', { clientX: 140, clientY: 95 }));

    expect(rectSpy).not.toHaveBeenCalled();
  });

  it('should suppress interactiveWind and cursorRepel when prefers-reduced-motion is active even if [enabled]="true"', async () => {
    fixture.destroy();
    TestBed.resetTestingModule();

    vi.spyOn(window, 'matchMedia').mockImplementation(
      (query: string) =>
        ({
          matches: query.includes('prefers-reduced-motion') || query.includes('pointer: fine'),
          media: query,
          onchange: null,
          addEventListener: vi.fn(),
          removeEventListener: vi.fn(),
          addListener: vi.fn(),
          removeListener: vi.fn(),
          dispatchEvent: vi.fn(),
        }) as unknown as MediaQueryList
    );

    const addSpy = vi.spyOn(window, 'addEventListener');

    await TestBed.configureTestingModule({
      imports: [SnowfallComponent],
      providers: [provideSnowfall({ alwaysActive: true })],
    }).compileComponents();

    fixture = TestBed.createComponent(SnowfallComponent);
    fixture.componentRef.setInput('enabled', true);
    fixture.componentRef.setInput('interactiveWind', true);
    fixture.componentRef.setInput('cursorRepel', true);
    fixture.componentRef.setInput('windGusts', true);
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('canvas.ngx-snowfall-canvas')).toBeTruthy();
    expect(addSpy).not.toHaveBeenCalledWith('mousemove', expect.any(Function), expect.anything());
  });

  it('should accept and dynamically update [color] input without throwing', () => {
    fixture.componentRef.setInput('color', '#fde68a');
    fixture.detectChanges();

    fixture.componentRef.setInput('color', {
      dark: ['#38bdf8', '#a78bfa'],
      light: ['#0284c7', '#7c3aed'],
    });
    fixture.detectChanges();

    fixture.componentRef.setInput('color', undefined);
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('canvas.ngx-snowfall-canvas')).toBeTruthy();
  });

  it('should add ngSkipHydration on host and skip rendering canvas on SSR server', async () => {
    expect(fixture.nativeElement.getAttribute('ngskiphydration')).toBe('true');

    fixture.destroy();
    TestBed.resetTestingModule();

    await TestBed.configureTestingModule({
      imports: [SnowfallComponent],
      providers: [
        provideSnowfall({ alwaysActive: true }),
        { provide: PLATFORM_ID, useValue: 'server' },
      ],
    }).compileComponents();

    const ssrFixture = TestBed.createComponent(SnowfallComponent);
    ssrFixture.detectChanges();
    expect(ssrFixture.nativeElement.getAttribute('ngskiphydration')).toBe('true');
    expect(ssrFixture.nativeElement.querySelector('canvas')).toBeNull();
    ssrFixture.destroy();
  });

  it('should apply --snow-z-index and --snow-topbar-height from config, inputs, and runtime updateConfig', () => {
    const canvas = fixture.nativeElement.querySelector('canvas.ngx-snowfall-canvas') as HTMLCanvasElement;
    expect(canvas.style.getPropertyValue('--snow-z-index')).toBe('');
    expect(canvas.style.getPropertyValue('--snow-topbar-height')).toBe('');

    service.updateConfig({ zIndex: 1200, topbarHeight: 200 });
    fixture.detectChanges();
    expect(canvas.style.getPropertyValue('--snow-z-index')).toBe('1200');
    expect(canvas.style.getPropertyValue('--snow-topbar-height')).toBe('200px');

    fixture.componentRef.setInput('zIndex', 42);
    fixture.componentRef.setInput('topbarHeight', '10rem');
    fixture.detectChanges();
    expect(canvas.style.getPropertyValue('--snow-z-index')).toBe('42');
    expect(canvas.style.getPropertyValue('--snow-topbar-height')).toBe('10rem');
  });
});
