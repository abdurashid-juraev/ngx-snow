export interface ThemeObserverCallbacks {
  onDarkModeChange: (isDark: boolean) => void;
  onTransitionChange: (isTransitioning: boolean) => void;
}

/**
 * Observes dark/light theme changes (DOM selectors + `prefers-color-scheme`)
 * and View Transition attribute pauses without polluting Angular change detection.
 */
export class SnowfallThemeObserver {
  private observer: MutationObserver | null = null;
  private mediaQuery: MediaQueryList | null = null;
  private mediaListener: (() => void) | null = null;

  private isDark: boolean;
  private isTransitioning: boolean;

  constructor(
    private readonly darkModeSelector: string,
    private readonly themeTransitionAttr: string,
    private readonly callbacks: ThemeObserverCallbacks
  ) {
    this.isDark = this.detectDarkMode();
    this.isTransitioning = this.detectThemeTransition();
  }

  get dark(): boolean {
    return this.isDark;
  }

  get transitioning(): boolean {
    return this.isTransitioning;
  }

  start(): void {
    if (this.observer || this.mediaQuery) {
      this.destroy();
    }

    const sync = (): void => {
      const nextDark = this.detectDarkMode();
      if (nextDark !== this.isDark) {
        this.isDark = nextDark;
        this.callbacks.onDarkModeChange(nextDark);
      }
      const nextTransitioning = this.detectThemeTransition();
      if (nextTransitioning !== this.isTransitioning) {
        this.isTransitioning = nextTransitioning;
        this.callbacks.onTransitionChange(nextTransitioning);
      }
    };

    if (typeof MutationObserver !== 'undefined') {
      this.observer = new MutationObserver(sync);
      const attrFilter = ['class', 'data-theme'];
      if (this.themeTransitionAttr && !attrFilter.includes(this.themeTransitionAttr)) {
        attrFilter.push(this.themeTransitionAttr);
      }

      if (document.documentElement) {
        this.observer.observe(document.documentElement, {
          attributes: true,
          attributeFilter: attrFilter,
        });
      }
      if (document.body) {
        this.observer.observe(document.body, {
          attributes: true,
          attributeFilter: ['class', 'data-theme'],
        });
      }
    }

    if (typeof window.matchMedia === 'function') {
      this.mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');
      this.mediaListener = () => sync();
      if (typeof this.mediaQuery.addEventListener === 'function') {
        this.mediaQuery.addEventListener('change', this.mediaListener);
      }
    }
  }

  destroy(): void {
    this.observer?.disconnect();
    this.observer = null;
    if (this.mediaQuery && this.mediaListener && typeof this.mediaQuery.removeEventListener === 'function') {
      this.mediaQuery.removeEventListener('change', this.mediaListener);
    }
    this.mediaQuery = null;
    this.mediaListener = null;
  }

  private detectDarkMode(): boolean {
    const html = document.documentElement;
    const body = document.body;

    if (this.darkModeSelector) {
      try {
        if (html?.matches(this.darkModeSelector) || body?.matches(this.darkModeSelector)) {
          return true;
        }
      } catch {
        // Ignore invalid custom selector
      }
    }

    const explicitTheme = html?.getAttribute('data-theme') || body?.getAttribute('data-theme');
    if (
      explicitTheme === 'light' ||
      html?.classList.contains('light') ||
      body?.classList.contains('light')
    ) {
      return false;
    }

    return (
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-color-scheme: dark)').matches
    );
  }

  private detectThemeTransition(): boolean {
    return Boolean(
      this.themeTransitionAttr && document.documentElement?.hasAttribute(this.themeTransitionAttr)
    );
  }
}
