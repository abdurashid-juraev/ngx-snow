import { RgbColor, parseCssColor, toRgbaString } from './snowfall-color.utils';

export interface SnowfallSpriteCache {
  crystal: HTMLCanvasElement;
  soft: HTMLCanvasElement;
}

const SPRITE_SIZE = 64;
const HALF_SIZE = SPRITE_SIZE / 2;
const MAX_CUSTOM_SPRITE_CACHE = 48;

function createOffscreenCanvas(): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = SPRITE_SIZE;
  canvas.height = SPRITE_SIZE;
  return canvas;
}

function drawCrystalSprite(isDark: boolean, customRgb?: RgbColor): HTMLCanvasElement {
  const canvas = createOffscreenCanvas();
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    return canvas;
  }

  const primaryColor = customRgb
    ? toRgbaString(customRgb, isDark ? 0.96 : 0.9)
    : isDark
      ? 'rgba(255, 255, 255, 0.96)'
      : 'rgba(71, 136, 204, 0.88)';
  const glowColor = customRgb
    ? toRgbaString(customRgb, isDark ? 0.36 : 0.26)
    : isDark
      ? 'rgba(205, 232, 255, 0.35)'
      : 'rgba(96, 165, 250, 0.25)';
  const haloEdgeColor = customRgb ? toRgbaString(customRgb, 0) : 'rgba(0, 0, 0, 0)';

  ctx.translate(HALF_SIZE, HALF_SIZE);

  // Subtle ambient halo
  const halo = ctx.createRadialGradient(0, 0, 2, 0, 0, 28);
  halo.addColorStop(0, glowColor);
  halo.addColorStop(1, haloEdgeColor);
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(0, 0, 28, 0, Math.PI * 2);
  ctx.fill();

  // Crisp 6-pointed symmetrical crystal arms
  ctx.strokeStyle = primaryColor;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  const armLength = 23;
  for (let i = 0; i < 6; i++) {
    ctx.save();
    ctx.rotate((i * Math.PI) / 3);

    // Main spoke
    ctx.lineWidth = 2.1;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, -armLength);
    ctx.stroke();

    // Inner chevron branches
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(0, -9);
    ctx.lineTo(-4.8, -13.5);
    ctx.moveTo(0, -9);
    ctx.lineTo(4.8, -13.5);
    ctx.stroke();

    // Outer chevron branches
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(0, -16);
    ctx.lineTo(-3.8, -19.8);
    ctx.moveTo(0, -16);
    ctx.lineTo(3.8, -19.8);
    ctx.stroke();

    ctx.restore();
  }

  // Center core dot
  ctx.fillStyle = primaryColor;
  ctx.beginPath();
  ctx.arc(0, 0, 2.4, 0, Math.PI * 2);
  ctx.fill();

  return canvas;
}

function drawSoftSprite(isDark: boolean, customRgb?: RgbColor): HTMLCanvasElement {
  const canvas = createOffscreenCanvas();
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    return canvas;
  }

  const grad = ctx.createRadialGradient(HALF_SIZE, HALF_SIZE, 1, HALF_SIZE, HALF_SIZE, 28);
  if (customRgb) {
    grad.addColorStop(0, toRgbaString(customRgb, isDark ? 0.96 : 0.88));
    grad.addColorStop(0.42, toRgbaString(customRgb, isDark ? 0.68 : 0.52));
    grad.addColorStop(0.78, toRgbaString(customRgb, isDark ? 0.22 : 0.16));
    grad.addColorStop(1, toRgbaString(customRgb, 0));
  } else if (isDark) {
    grad.addColorStop(0, 'rgba(255, 255, 255, 0.98)');
    grad.addColorStop(0.42, 'rgba(235, 246, 255, 0.72)');
    grad.addColorStop(0.78, 'rgba(210, 232, 255, 0.22)');
    grad.addColorStop(1, 'rgba(255, 255, 255, 0)');
  } else {
    grad.addColorStop(0, 'rgba(91, 155, 213, 0.85)');
    grad.addColorStop(0.45, 'rgba(120, 178, 230, 0.52)');
    grad.addColorStop(0.8, 'rgba(147, 197, 253, 0.16)');
    grad.addColorStop(1, 'rgba(147, 197, 253, 0)');
  }

  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(HALF_SIZE, HALF_SIZE, 28, 0, Math.PI * 2);
  ctx.fill();

  return canvas;
}

const sharedSpriteCache = new Map<'dark' | 'light', SnowfallSpriteCache>();
const customSpriteCache = new Map<string, SnowfallSpriteCache>();

/**
 * Returns a shared 64x64 offscreen sprite cache for crystal and soft snowflakes
 * tailored to dark or light backgrounds. Reused across multiple `<ngx-snowfall />` instances.
 */
export function getSnowfallSprites(isDark: boolean): SnowfallSpriteCache {
  const key = isDark ? 'dark' : 'light';
  const cached = sharedSpriteCache.get(key);
  if (cached) {
    return cached;
  }

  const sprites: SnowfallSpriteCache = {
    crystal: drawCrystalSprite(isDark),
    soft: drawSoftSprite(isDark),
  };
  sharedSpriteCache.set(key, sprites);
  return sprites;
}

function getOrCreateCustomSprite(isDark: boolean, rgb: RgbColor): SnowfallSpriteCache {
  const key = `${isDark ? 'dark' : 'light'}:${rgb.r},${rgb.g},${rgb.b},${rgb.a}`;
  const cached = customSpriteCache.get(key);
  if (cached) {
    customSpriteCache.delete(key);
    customSpriteCache.set(key, cached);
    return cached;
  }

  if (customSpriteCache.size >= MAX_CUSTOM_SPRITE_CACHE) {
    const oldestKey = customSpriteCache.keys().next().value;
    if (oldestKey !== undefined) {
      customSpriteCache.delete(oldestKey);
    }
  }

  const sprites: SnowfallSpriteCache = {
    crystal: drawCrystalSprite(isDark, rgb),
    soft: drawSoftSprite(isDark, rgb),
  };
  customSpriteCache.set(key, sprites);
  return sprites;
}

/**
 * Resolves an array of cached 64x64 sprite pairs for the provided color palette.
 * Falls back to default theme-adaptive sprites when `colors` is `null` or empty.
 */
export function getSnowfallSpritePalette(
  isDark: boolean,
  colors: readonly string[] | null
): readonly SnowfallSpriteCache[] {
  if (!colors || colors.length === 0) {
    return [getSnowfallSprites(isDark)];
  }

  const defaultSprites = getSnowfallSprites(isDark);
  return colors.map((color) => {
    const rgb = parseCssColor(color);
    return rgb ? getOrCreateCustomSprite(isDark, rgb) : defaultSprites;
  });
}
