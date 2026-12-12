import { SnowfallArea, SnowfallShape } from '../models/snowfall.models';

/** Clamps and rounds a numeric value into `[min, max]`. */
export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, Math.round(value)));
}

/** Parses an `'MM-DD'` string into a comparable `month * 100 + day` integer. */
export function parseMonthDay(mmdd: string): number | null {
  const match = /^(\d{1,2})-(\d{1,2})$/.exec(mmdd.trim());
  if (!match) {
    return null;
  }
  const month = Number(match[1]);
  const day = Number(match[2]);
  if (month < 1 || month > 12 || day < 1 || day > 31) {
    return null;
  }
  return month * 100 + day;
}

export function isValidShape(value: unknown): value is SnowfallShape {
  return value === 'crystal' || value === 'mixed' || value === 'soft';
}

export function isValidArea(value: unknown): value is SnowfallArea {
  return value === 'full' || value === 'topbar';
}

export function isMobileViewport(): boolean {
  if (typeof window === 'undefined') {
    return false;
  }
  if (window.innerWidth < 768) {
    return true;
  }
  return (
    typeof window.matchMedia === 'function' && window.matchMedia('(pointer: coarse)').matches
  );
}

/** Heuristic check for budget / low-core devices to cap max particle count smoothly. */
export function isLowEndDevice(): boolean {
  if (typeof navigator === 'undefined') {
    return false;
  }
  const cores = navigator.hardwareConcurrency;
  if (typeof cores === 'number' && cores > 0 && cores <= 4) {
    return true;
  }
  const mem = (navigator as Navigator & { deviceMemory?: number }).deviceMemory;
  return typeof mem === 'number' && mem > 0 && mem <= 4;
}
