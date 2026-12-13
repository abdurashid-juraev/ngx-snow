import { afterEach, describe, expect, it, vi } from 'vitest';
import { SnowfallThemeObserver } from './snowfall-theme-observer';

describe('SnowfallThemeObserver', () => {
  afterEach(() => {
    document.documentElement.removeAttribute('data-bs-theme');
    document.documentElement.removeAttribute('data-theme-transitioning');
    document.body.removeAttribute('data-bs-theme');
  });

  it('should observe custom attribute selectors like [data-bs-theme="dark"] on html and body', async () => {
    const onDarkModeChange = vi.fn();
    const onTransitionChange = vi.fn();

    document.documentElement.setAttribute('data-bs-theme', 'light');
    const observer = new SnowfallThemeObserver(
      '[data-bs-theme="dark"]',
      'data-theme-transitioning',
      { onDarkModeChange, onTransitionChange }
    );
    expect(observer.dark).toBe(false);

    observer.start();

    document.documentElement.setAttribute('data-bs-theme', 'dark');
    await Promise.resolve();
    expect(observer.dark).toBe(true);
    expect(onDarkModeChange).toHaveBeenCalledWith(true);

    document.documentElement.setAttribute('data-bs-theme', 'light');
    document.body.setAttribute('data-bs-theme', 'dark');
    await Promise.resolve();
    expect(observer.dark).toBe(true);

    document.documentElement.setAttribute('data-theme-transitioning', '');
    await Promise.resolve();
    expect(observer.transitioning).toBe(true);
    expect(onTransitionChange).toHaveBeenCalledWith(true);

    observer.destroy();
  });
});
