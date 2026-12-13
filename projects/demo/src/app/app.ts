import { isPlatformBrowser } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  inject,
  PLATFORM_ID,
  signal,
} from '@angular/core';
import {
  DEFAULT_SNOWFALL_COLOR_PRESETS,
  SnowfallColor,
  SnowfallColorPreset,
  SnowfallComponent,
  SnowfallLabels,
  SnowfallService,
  SnowfallSettingsComponent,
} from 'ngx-snow';
import { generateCodeSnippet } from './code-snippets';
import { CodeToken, CodeTokenType, tokenizeCode } from './code-tokenizer';
import { DemoIconComponent, DemoIconSpriteComponent } from './demo-icon.component';
import {
  ACTIVATION_MODES,
  ActivationMode,
  AREA_OPTIONS,
  AUTO_SWATCH_GRADIENT,
  CONTAINED_DEFAULTS,
  ContainerColorMode,
  COPY_FEEDBACK_MS,
  DEFAULT_EFFECTS,
  DEFAULT_SWATCH_COLOR,
  DEMO_INSTALL_CMD,
  DEMO_TAGS,
  DEMO_TOPBAR_HEIGHT,
  DEMO_VERSION,
  EffectKey,
  EffectsState,
  INTEGRATION_MODES,
  IntegrationMode,
  LIVE_EFFECTS,
  SERVICE_PRESETS,
  ServicePreset,
  SHAPE_OPTIONS,
  THEME_STORAGE_KEY,
  THEME_TRANSITION_MS,
  UZ_LABELS,
} from './demo.constants';

export { tokenizeCode };
export type { CodeToken, CodeTokenType, IntegrationMode };

export interface ColorPresetItem {
  readonly id: string;
  readonly label: string;
  readonly color: SnowfallColor | undefined;
  readonly swatch: string;
  readonly active: boolean;
}

export interface LiveStateItem {
  readonly label: string;
  readonly value: string;
  readonly boolValue?: boolean;
}

function resolveSwatch(preset: SnowfallColorPreset): string {
  if (preset.swatch) {
    return preset.swatch;
  }
  const c = preset.color;
  if (!c) {
    return AUTO_SWATCH_GRADIENT;
  }
  if (typeof c === 'string') {
    return c;
  }
  if (Array.isArray(c)) {
    return `linear-gradient(135deg, ${c.slice(0, 3).join(', ')})`;
  }
  const themeVal = ('dark' in c ? c.dark : undefined) ?? ('light' in c ? c.light : undefined);
  if (Array.isArray(themeVal)) {
    return `linear-gradient(135deg, ${themeVal.slice(0, 3).join(', ')})`;
  }
  return typeof themeVal === 'string' ? themeVal : DEFAULT_SWATCH_COLOR;
}

@Component({
  selector: 'app-root',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    SnowfallComponent,
    SnowfallSettingsComponent,
    DemoIconComponent,
    DemoIconSpriteComponent,
  ],
  templateUrl: './app.html',
  styleUrl: './app.css',
})
export class App {
  protected readonly snowfall = inject(SnowfallService);
  private readonly isBrowser = isPlatformBrowser(inject(PLATFORM_ID));
  private readonly destroyRef = inject(DestroyRef);

  protected readonly version = DEMO_VERSION;
  protected readonly installCmd = DEMO_INSTALL_CMD;
  protected readonly topbarHeight = DEMO_TOPBAR_HEIGHT;
  protected readonly demoTags = DEMO_TAGS;
  protected readonly integrationModes = INTEGRATION_MODES;
  protected readonly liveEffects = LIVE_EFFECTS;
  protected readonly activationModes = ACTIVATION_MODES;
  protected readonly areaOptions = AREA_OPTIONS;
  protected readonly shapeOptions = SHAPE_OPTIONS;
  protected readonly servicePresets = SERVICE_PRESETS;
  protected readonly containedDefaults = CONTAINED_DEFAULTS;

  readonly activeMode = signal<IntegrationMode>('dropin');
  protected readonly isDark = signal(this.resolveInitialTheme());
  protected readonly lang = signal<'en' | 'uz'>('en');
  protected readonly effects = signal<EffectsState>({ ...DEFAULT_EFFECTS });
  protected readonly showWidgetArea = signal(true);
  protected readonly containerSnow = signal(true);
  protected readonly containerShape = signal<'crystal' | 'soft'>('crystal');
  protected readonly containerColorMode = signal<ContainerColorMode>('auto');
  protected readonly copied = signal(false);
  protected readonly copiedInstall = signal(false);
  protected readonly activationMode = signal<ActivationMode>('seasonal');
  protected readonly hideOutOfSeason = signal(true);

  private copyTimerId: ReturnType<typeof setTimeout> | null = null;
  private copyInstallTimerId: ReturnType<typeof setTimeout> | null = null;
  private themeTimerId: ReturnType<typeof setTimeout> | null = null;

  protected readonly containerColor = computed<SnowfallColor | undefined>(() => {
    const mode = this.containerColorMode();
    if (mode === 'auto') {
      return undefined;
    }
    return DEFAULT_SNOWFALL_COLOR_PRESETS.find((preset) => preset.id === mode)?.color;
  });

  protected readonly activeModeMeta = computed(
    () => INTEGRATION_MODES.find((m) => m.id === this.activeMode()) ?? INTEGRATION_MODES[0]
  );

  protected readonly activeActivationMeta = computed(
    () => ACTIVATION_MODES.find((m) => m.id === this.activationMode()) ?? ACTIVATION_MODES[0]
  );

  protected readonly activeLabels = computed<Partial<SnowfallLabels>>(() =>
    this.lang() === 'uz' ? UZ_LABELS : {}
  );

  protected readonly colorPresetItems = computed<readonly ColorPresetItem[]>(() => {
    const currentSerialized = JSON.stringify(this.snowfall.color());
    return DEFAULT_SNOWFALL_COLOR_PRESETS.map((preset) => ({
      id: preset.id,
      label: preset.label,
      color: preset.color,
      swatch: resolveSwatch(preset),
      active: JSON.stringify(preset.color) === currentSerialized,
    }));
  });

  protected readonly activeColorSummary = computed(() => {
    const color = this.snowfall.color();
    if (color === undefined) {
      return 'auto';
    }
    const matched = this.colorPresetItems().find((item) => item.active);
    if (matched) {
      return matched.label;
    }
    if (typeof color === 'string') {
      return color;
    }
    if (Array.isArray(color)) {
      return `palette (${color.length})`;
    }
    return 'theme-aware';
  });

  protected readonly liveStateItems = computed<readonly LiveStateItem[]>(() => {
    const enabled = this.snowfall.isEnabled();
    const winter = this.snowfall.isWinterSeason();
    const reducedMotion = this.snowfall.prefersReducedMotion();

    return [
      { label: 'enabled', value: String(enabled), boolValue: enabled },
      { label: 'area', value: this.snowfall.area() },
      { label: 'shape', value: this.snowfall.shape() },
      { label: 'color', value: this.activeColorSummary() },
      { label: 'density', value: `${this.snowfall.intensity()}%` },
      { label: 'speed', value: `${this.snowfall.speed()}%` },
      { label: 'winter', value: String(winter), boolValue: winter },
      { label: 'reducedMotion', value: String(reducedMotion), boolValue: reducedMotion },
    ];
  });

  readonly generatedCode = computed(() =>
    generateCodeSnippet({
      mode: this.activeMode(),
      isEnabled: this.snowfall.isEnabled(),
      area: this.snowfall.area(),
      shape: this.snowfall.shape(),
      color: this.snowfall.color(),
      intensity: this.snowfall.intensity(),
      speed: this.snowfall.speed(),
      effects: this.effects(),
      lang: this.lang(),
      showWidgetArea: this.showWidgetArea(),
      activationMode: this.activationMode(),
      hideOutOfSeason: this.hideOutOfSeason(),
      containerSnow: this.containerSnow(),
      containerShape: this.containerShape(),
      containerColor: this.containerColor(),
    })
  );

  readonly highlightedTokens = computed(() => tokenizeCode(this.generatedCode()));

  constructor() {
    if (this.isBrowser) {
      this.applyThemeClass(this.isDark());
    }
    this.destroyRef.onDestroy(() => {
      if (this.copyTimerId !== null) clearTimeout(this.copyTimerId);
      if (this.copyInstallTimerId !== null) clearTimeout(this.copyInstallTimerId);
      if (this.themeTimerId !== null) clearTimeout(this.themeTimerId);
    });
  }

  setMode(mode: IntegrationMode): void {
    this.activeMode.set(mode);
  }

  protected toggleTheme(): void {
    const nextDark = !this.isDark();
    this.isDark.set(nextDark);
    if (!this.isBrowser) {
      return;
    }

    try {
      localStorage.setItem(THEME_STORAGE_KEY, nextDark ? 'dark' : 'light');
    } catch {
      // Ignore storage errors in restricted contexts
    }

    const html = document.documentElement;
    html.setAttribute('data-theme-transitioning', '');
    this.applyThemeClass(nextDark);

    if (this.themeTimerId !== null) {
      clearTimeout(this.themeTimerId);
    }
    this.themeTimerId = setTimeout(() => {
      html.removeAttribute('data-theme-transitioning');
      this.themeTimerId = null;
    }, THEME_TRANSITION_MS);
  }

  protected toggleLang(): void {
    this.lang.update((current) => (current === 'en' ? 'uz' : 'en'));
  }

  protected toggleEffect(key: EffectKey): void {
    const nextValue = !this.effects()[key];
    this.effects.update((current) => ({ ...current, [key]: nextValue }));
    if (key === 'accumulation' && nextValue && this.snowfall.area() === 'topbar') {
      this.snowfall.setArea('full');
    }
  }

  protected toggleShowWidgetArea(): void {
    this.showWidgetArea.update((current) => !current);
  }

  protected toggleContainerSnow(): void {
    this.containerSnow.update((current) => !current);
  }

  protected toggleContainerShape(): void {
    this.containerShape.update((current) => (current === 'crystal' ? 'soft' : 'crystal'));
  }

  protected cycleContainerColor(): void {
    this.containerColorMode.update((current) =>
      current === 'auto' ? 'gold' : current === 'gold' ? 'aurora' : 'auto'
    );
  }

  protected setActivationMode(mode: ActivationMode): void {
    this.activationMode.set(mode);
  }

  protected toggleHideOutOfSeason(): void {
    this.hideOutOfSeason.update((current) => !current);
  }

  protected onIntensityInput(event: Event): void {
    const value = Number((event.target as HTMLInputElement).value);
    this.snowfall.setIntensity(value);
  }

  protected onSpeedInput(event: Event): void {
    const value = Number((event.target as HTMLInputElement).value);
    this.snowfall.setSpeed(value);
  }

  protected applyServicePreset(preset: ServicePreset): void {
    this.snowfall.setEnabled(true);
    this.snowfall.setIntensity(preset.intensity);
    this.snowfall.setSpeed(preset.speed);
  }

  protected async copyCode(): Promise<void> {
    if (!this.isBrowser || !navigator.clipboard) {
      return;
    }
    try {
      await navigator.clipboard.writeText(this.generatedCode());
      this.copied.set(true);
      if (this.copyTimerId !== null) clearTimeout(this.copyTimerId);
      this.copyTimerId = setTimeout(() => {
        this.copied.set(false);
        this.copyTimerId = null;
      }, COPY_FEEDBACK_MS);
    } catch {
      // Ignore clipboard permission errors
    }
  }

  protected async copyInstall(): Promise<void> {
    if (!this.isBrowser || !navigator.clipboard) {
      return;
    }
    try {
      await navigator.clipboard.writeText(this.installCmd);
      this.copiedInstall.set(true);
      if (this.copyInstallTimerId !== null) clearTimeout(this.copyInstallTimerId);
      this.copyInstallTimerId = setTimeout(() => {
        this.copiedInstall.set(false);
        this.copyInstallTimerId = null;
      }, COPY_FEEDBACK_MS);
    } catch {
      // Ignore clipboard permission errors
    }
  }

  private resolveInitialTheme(): boolean {
    if (!this.isBrowser) {
      return true;
    }
    try {
      const saved = localStorage.getItem(THEME_STORAGE_KEY);
      if (saved === 'dark' || saved === 'light') {
        return saved === 'dark';
      }
    } catch {
      // Ignore storage access errors
    }
    return window.matchMedia?.('(prefers-color-scheme: dark)').matches ?? true;
  }

  private applyThemeClass(dark: boolean): void {
    document.documentElement.classList.toggle('dark', dark);
    document.documentElement.setAttribute('data-theme', dark ? 'dark' : 'light');
  }
}
