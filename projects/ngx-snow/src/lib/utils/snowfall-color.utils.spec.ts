import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  areSnowfallColorsEqual,
  getColorSwatchBackground,
  isValidColorValue,
  isValidSnowfallColor,
  parseCssColor,
  resolvePaletteForTheme,
  toRgbaString,
} from './snowfall-color.utils';

describe('snowfall-color.utils', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('should parse #RGB, #RGBA, #RRGGBB, and #RRGGBBAA hex colors', () => {
    expect(parseCssColor('#fff')).toEqual({ r: 255, g: 255, b: 255, a: 1 });
    expect(parseCssColor('#0f08')).toEqual({ r: 0, g: 255, b: 0, a: 0x88 / 255 });
    expect(parseCssColor('#38bdf8')).toEqual({ r: 56, g: 189, b: 248, a: 1 });
    expect(parseCssColor('#11223380')).toEqual({ r: 17, g: 34, b: 51, a: 128 / 255 });
    expect(parseCssColor('#12')).toBeNull();
    expect(parseCssColor('#zzzzzz')).toBeNull();
  });

  it('should parse rgb()/rgba() in comma and CSS4 space/slash formats', () => {
    expect(parseCssColor('rgb(10, 20, 30)')).toEqual({ r: 10, g: 20, b: 30, a: 1 });
    expect(parseCssColor('rgba(10, 20, 30, 0.5)')).toEqual({ r: 10, g: 20, b: 30, a: 0.5 });
    expect(parseCssColor('rgb(100% 0% 50% / 50%)')).toEqual({ r: 255, g: 0, b: 128, a: 0.5 });
    expect(parseCssColor('rgb(10 20)')).toBeNull();
  });

  it('should use browser canvas fillStyle fallback for named/hsl colors and reject invalid colors', () => {
    let currentStyle = '#000000';
    const mockCtx = {
      get fillStyle(): string {
        return currentStyle;
      },
      set fillStyle(val: string) {
        if (val === '#010203' || val === '#040506') {
          currentStyle = val;
        } else if (val === 'gold') {
          currentStyle = '#ffd700';
        } else if (val === 'hsl(120, 100%, 50%)') {
          currentStyle = 'rgb(0, 255, 0)';
        }
        // Invalid colors leave currentStyle unchanged, matching real browsers
      },
    } as unknown as CanvasRenderingContext2D;

    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(mockCtx);

    expect(parseCssColor('gold')).toEqual({ r: 255, g: 215, b: 0, a: 1 });
    expect(parseCssColor('hsl(120, 100%, 50%)')).toEqual({ r: 0, g: 255, b: 0, a: 1 });
    expect(parseCssColor('not-a-color')).toBeNull();
  });

  it('should format rgba strings and validate color values', () => {
    expect(toRgbaString({ r: 56, g: 189, b: 248, a: 0.8 }, 0.5)).toBe('rgba(56, 189, 248, 0.4)');
    expect(isValidColorValue('#fff')).toBe(true);
    expect(isValidColorValue(['#fff', '#000'])).toBe(true);
    expect(isValidColorValue('')).toBe(false);
    expect(isValidColorValue([])).toBe(false);
    expect(isValidSnowfallColor({ dark: '#fff', light: ['#000', '#111'] })).toBe(true);
    expect(isValidSnowfallColor({})).toBe(false);
  });

  it('should resolve palettes for light/dark themes and compare equality structurally', () => {
    expect(resolvePaletteForTheme(undefined, true)).toBeNull();
    expect(resolvePaletteForTheme('#fde68a', false)).toEqual(['#fde68a']);
    expect(resolvePaletteForTheme({ dark: ['#111', '#222'] }, true)).toEqual(['#111', '#222']);
    expect(resolvePaletteForTheme({ dark: ['#111', '#222'] }, false)).toBeNull();

    expect(areSnowfallColorsEqual(undefined, undefined)).toBe(true);
    expect(areSnowfallColorsEqual(['#111', '#222'], ['#111', '#222'])).toBe(true);
    expect(areSnowfallColorsEqual(['#111', '#222'], ['#111', '#333'])).toBe(false);
    expect(
      areSnowfallColorsEqual(
        { dark: '#fff', light: ['#000', '#111'] },
        { dark: '#fff', light: ['#000', '#111'] }
      )
    ).toBe(true);
    expect(areSnowfallColorsEqual('#fff', { dark: '#fff' })).toBe(false);
  });

  it('should build swatch backgrounds for presets', () => {
    expect(
      getColorSwatchBackground({ id: 'custom', label: 'Custom', swatch: '#123456' })
    ).toBe('#123456');
    expect(
      getColorSwatchBackground({ id: 'gold', label: 'Gold', color: { dark: '#fde68a' } }, true)
    ).toBe('#fde68a');
    expect(
      getColorSwatchBackground({
        id: 'aurora',
        label: 'Aurora',
        color: ['#38bdf8', '#a78bfa'],
      })
    ).toBe('linear-gradient(135deg, #38bdf8, #a78bfa)');
  });
});
