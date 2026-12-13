export interface ThemeObserverCallbacks {
  onDarkModeChange: (isDark: boolean) => void;
  onTransitionChange: (isTransitioning: boolean) => void;
}

function extractSelectorAttributes(selector: string): string[] {
  const attrs = ['class', 'data-theme'];
  if (!selector) {
    return attrs;
  }
  const regex = /\[\s*([a-zA-Z_][\w-]*)/g;
  let match: RegExpExecArray | null;
  while ((match = regex.exec(selector)) !== null) {
    const attr = match[1];
    if (!attrs.includes(attr)) {
      attrs.push(attr);
    }
  }
  return attrs;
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
      const bodyAttrs = extractSelectorAttributes(this.darkModeSelector);
      const htmlAttrs = [...bodyAttrs];
      if (this.themeTransitionAttr && !htmlAttrs.includes(this.themeTransitionAttr)) {
        htmlAttrs.push(this.themeTransitionAttr);
      }

      if (document.documentElement) {
        this.observer.observe(document.documentElement, {
          attributes: true,
          attributeFilter: htmlAttrs,
        });
      }
      if (document.body) {
        this.observer.observe(document.body, {
          attributes: true,
          attributeFilter: bodyAttrs,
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
