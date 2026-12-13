import {
  SnowfallColor,
  SnowfallColorPreset,
  SnowfallColorValue,
  SnowfallThemeColor,
} from '../models/snowfall.models';

/** Parsed RGBA color components (`r`, `g`, `b` in `0–255`, `a` in `0–1`). */
export interface RgbColor {
  r: number;
  g: number;
  b: number;
  a: number;
}

let colorProbeCtx: CanvasRenderingContext2D | null = null;

function clamp01(value: number): number {
  return Math.min(1, Math.max(0, value));
}

function clampByte(value: number): number {
  return Math.min(255, Math.max(0, Math.round(value)));
}

function parseAlpha(raw: string): number | null {
  const trimmed = raw.trim();
  if (!trimmed) {
    return null;
  }
  if (trimmed.endsWith('%')) {
    const num = Number(trimmed.slice(0, -1));
    return Number.isFinite(num) ? clamp01(num / 100) : null;
  }
  const num = Number(trimmed);
  return Number.isFinite(num) ? clamp01(num) : null;
}

function parseRgbChannel(raw: string): number | null {
  const trimmed = raw.trim();
  if (!trimmed) {
    return null;
  }
  if (trimmed.endsWith('%')) {
    const num = Number(trimmed.slice(0, -1));
    return Number.isFinite(num) ? clampByte((num / 100) * 255) : null;
  }
  const num = Number(trimmed);
  return Number.isFinite(num) ? clampByte(num) : null;
}

function parseHexColor(hex: string): RgbColor | null {
  if (!hex.startsWith('#')) {
    return null;
  }
  const body = hex.slice(1);
  if (!/^[0-9a-fA-F]+$/.test(body)) {
    return null;
  }

  if (body.length === 3 || body.length === 4) {
    const r = parseInt(body[0] + body[0], 16);
    const g = parseInt(body[1] + body[1], 16);
    const b = parseInt(body[2] + body[2], 16);
    const a = body.length === 4 ? parseInt(body[3] + body[3], 16) / 255 : 1;
    return { r, g, b, a };
  }

  if (body.length === 6 || body.length === 8) {
    const r = parseInt(body.slice(0, 2), 16);
    const g = parseInt(body.slice(2, 4), 16);
    const b = parseInt(body.slice(4, 6), 16);
    const a = body.length === 8 ? parseInt(body.slice(6, 8), 16) / 255 : 1;
    return { r, g, b, a };
  }

  return null;
}

function splitCssArgs(inner: string): { parts: string[]; alpha: string | null } | null {
  const trimmed = inner.trim();
  if (!trimmed) {
    return null;
  }

  if (trimmed.includes(',')) {
    const rawParts = trimmed.split(',').map((part) => part.trim());
    if (rawParts.length === 3) {
      return { parts: rawParts, alpha: null };
    }
    if (rawParts.length === 4) {
      return { parts: rawParts.slice(0, 3), alpha: rawParts[3] };
    }
    return null;
  }

  const slashIdx = trimmed.indexOf('/');
  const left = slashIdx >= 0 ? trimmed.slice(0, slashIdx).trim() : trimmed;
  const alpha = slashIdx >= 0 ? trimmed.slice(slashIdx + 1).trim() : null;
  if (slashIdx >= 0 && (!alpha || trimmed.indexOf('/', slashIdx + 1) >= 0)) {
    return null;
  }

  const parts = left.split(/\s+/).filter(Boolean);
  if (parts.length !== 3) {
    return null;
  }
  return { parts, alpha };
}

function parseRgbFunction(input: string): RgbColor | null {
  const match = /^rgba?\((.+)\)$/i.exec(input);
  if (!match) {
    return null;
  }
  const args = splitCssArgs(match[1]);
  if (!args) {
    return null;
  }

  const r = parseRgbChannel(args.parts[0]);
  const g = parseRgbChannel(args.parts[1]);
  const b = parseRgbChannel(args.parts[2]);
  if (r === null || g === null || b === null) {
    return null;
  }

  const a = args.alpha !== null ? parseAlpha(args.alpha) : 1;
  if (a === null) {
    return null;
  }

  return { r, g, b, a };
}

function parseHexOrRgb(input: string): RgbColor | null {
  return parseHexColor(input) ?? parseRgbFunction(input);
}

function getColorProbeContext(): CanvasRenderingContext2D | null {
  if (colorProbeCtx) {
    return colorProbeCtx;
  }
  if (typeof document === 'undefined') {
    return null;
  }
  try {
    const canvas = document.createElement('canvas');
    canvas.width = 1;
    canvas.height = 1;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      colorProbeCtx = ctx;
    }
    return ctx;
  } catch {
    return null;
  }
}

/**
 * Parses a CSS color string (`#hex`, `rgb()`, `rgba()`, or browser-supported CSS colors like `hsl()` / named colors)
 * into normalized RGBA components. Returns `null` when invalid.
 */
export function parseCssColor(input: string): RgbColor | null {
  const trimmed = input.trim();
  if (!trimmed) {
    return null;
  }

  const direct = parseHexOrRgb(trimmed);
  if (direct) {
    return direct;
  }

  // SSR-safe browser fallback for named/hsl/oklch CSS colors
  const ctx = getColorProbeContext();
  if (!ctx) {
    return null;
  }

  ctx.fillStyle = '#010203';
  ctx.fillStyle = trimmed;
  const first = ctx.fillStyle;

  ctx.fillStyle = '#040506';
  ctx.fillStyle = trimmed;
  const second = ctx.fillStyle;

  if (
    typeof first === 'string' &&
    first === second &&
    (first.startsWith('#') || first.startsWith('rgb'))
  ) {
    return parseHexOrRgb(first);
  }

  return null;
}

/** Formats an `RgbColor` as a CSS `rgba(...)` string with an optional alpha multiplier. */
export function toRgbaString(rgb: RgbColor, alphaMultiplier = 1): string {
  const alpha = clamp01(rgb.a * alphaMultiplier);
  return `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, ${Number(alpha.toFixed(3))})`;
}

/** Type guard for `SnowfallColorValue` (`string` or non-empty `string[]`). */
export function isValidColorValue(value: unknown): value is SnowfallColorValue {
  if (typeof value === 'string') {
    return value.trim().length > 0;
  }
  if (Array.isArray(value)) {
    return value.length > 0 && value.every((item) => typeof item === 'string' && item.trim().length > 0);
  }
  return false;
}

/** Type guard for `SnowfallColor`. */
export function isValidSnowfallColor(value: unknown): value is SnowfallColor {
  if (isValidColorValue(value)) {
    return true;
  }
  if (typeof value === 'object' && value !== null && !Array.isArray(value)) {
    const record = value as Record<string, unknown>;
    const hasLight = record['light'] !== undefined;
    const hasDark = record['dark'] !== undefined;
    if (!hasLight && !hasDark) {
      return false;
    }
    if (hasLight && !isValidColorValue(record['light'])) {
      return false;
    }
    if (hasDark && !isValidColorValue(record['dark'])) {
      return false;
    }
    return true;
  }
  return false;
}

function normalizeColorValue(value: SnowfallColorValue | undefined): readonly string[] | null {
  if (typeof value === 'string') {
    const trimmed = value.trim();
    return trimmed ? [trimmed] : null;
  }
  if (Array.isArray(value)) {
    const cleaned = value.map((item) => item.trim()).filter(Boolean);
    return cleaned.length > 0 ? cleaned : null;
  }
  return null;
}

function isThemeColor(color: SnowfallColor): color is SnowfallThemeColor {
  return typeof color === 'object' && color !== null && !Array.isArray(color);
}

/**
 * Resolves a `SnowfallColor` configuration into a normalized array of CSS color strings
 * for the active light/dark theme, or `null` when default theme-adaptive colors should be used.
 */
export function resolvePaletteForTheme(
  color: SnowfallColor | undefined,
  isDark: boolean
): readonly string[] | null {
  if (color === undefined) {
    return null;
  }
  if (!isThemeColor(color)) {
    return normalizeColorValue(color);
  }
  const themed = isDark ? color.dark : color.light;
  return normalizeColorValue(themed);
}

function areColorValuesEqual(
  a: SnowfallColorValue | undefined,
  b: SnowfallColorValue | undefined
): boolean {
  if (a === b) {
    return true;
  }
  if (a === undefined || b === undefined) {
    return false;
  }
  if (typeof a === 'string' || typeof b === 'string') {
    return typeof a === 'string' && typeof b === 'string' && a.trim() === b.trim();
  }
  if (a.length !== b.length) {
    return false;
  }
  for (let i = 0; i < a.length; i++) {
    if (a[i].trim() !== b[i].trim()) {
      return false;
    }
  }
  return true;
}

/** Structural equality check for two `SnowfallColor` values. */
export function areSnowfallColorsEqual(
  a: SnowfallColor | undefined,
  b: SnowfallColor | undefined
): boolean {
  if (a === b) {
    return true;
  }
  if (a === undefined || b === undefined) {
    return false;
  }
  if (!isThemeColor(a) && !isThemeColor(b)) {
    return areColorValuesEqual(a, b);
  }
  if (isThemeColor(a) && isThemeColor(b)) {
    return (
      areColorValuesEqual(a.light, b.light) &&
      areColorValuesEqual(a.dark, b.dark)
    );
  }
  return false;
}

/** Builds a CSS `background` value for a color preset swatch dot. */
export function getColorSwatchBackground(preset: SnowfallColorPreset, isDark = true): string {
  if (preset.swatch) {
    return preset.swatch;
  }
  const palette =
    resolvePaletteForTheme(preset.color, isDark) ??
    resolvePaletteForTheme(preset.color, !isDark);

  if (!palette || palette.length === 0) {
    return 'linear-gradient(135deg, #ffffff 50%, #60a5fa 50%)';
  }
  if (palette.length === 1) {
    return palette[0];
  }
  return `linear-gradient(135deg, ${palette.join(', ')})`;
}
