import { Component, computed, inject, signal } from '@angular/core';
import {
  DEFAULT_SNOWFALL_COLOR_PRESETS,
  SnowfallColor,
  SnowfallComponent,
  SnowfallLabels,
  SnowfallService,
  SnowfallSettingsComponent,
} from 'ngx-snow';

const UZ_LABELS: Partial<SnowfallLabels> = {
  title: 'Qishki qor yog‘ishi',
  toggleAriaLabel: 'Qor effektini yoqish yoki o‘chirish',
  areaLabel: 'Hudud',
  areaFull: 'Butun ekran',
  areaTopbar: 'Yuqori qism',
  shapeLabel: 'Shakl',
  shapeCrystal: 'Kristall',
  shapeMixed: 'Aralash',
  shapeSoft: 'Yumshoq',
  colorLabel: 'Rang',
  colorAutoLabel: 'Avto',
  intensityLabel: 'Zichlik',
  speedLabel: 'Tezlik',
};

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [SnowfallComponent, SnowfallSettingsComponent],
  templateUrl: './app.html',
  styleUrl: './app.css',
})
export class App {
  protected readonly snowfall = inject(SnowfallService);

  protected readonly isDark = signal(true);
  protected readonly lang = signal<'en' | 'uz'>('en');
  protected readonly interactiveWind = signal(false);
  protected readonly windGusts = signal(false);
  protected readonly cursorRepel = signal(false);
  protected readonly twinkle = signal(false);
  protected readonly accumulation = signal(false);
  protected readonly topbarOnly = signal(false);
  protected readonly containerSnow = signal(true);
  protected readonly containerShape = signal<'crystal' | 'soft'>('crystal');
  protected readonly containerColorMode = signal<'auto' | 'gold' | 'aurora'>('auto');
  protected readonly containerColor = computed<SnowfallColor | undefined>(() => {
    const mode = this.containerColorMode();
    if (mode === 'auto') {
      return undefined;
    }
    return DEFAULT_SNOWFALL_COLOR_PRESETS.find((preset) => preset.id === mode)?.color;
  });
  protected readonly copied = signal(false);
  protected readonly copiedInstall = signal(false);
  protected readonly activationMode = signal<'seasonal' | 'range' | 'manual' | 'always'>('seasonal');
  protected readonly hideOutOfSeason = signal(true);

  protected readonly modeDescription = computed(() => {
    switch (this.activationMode()) {
      case 'seasonal':
        return 'Auto-enables in Dec–Feb (winterMonths: [12, 1, 2]) and automatically turns OFF on March 1 without leaking winter state.';
      case 'range':
        return 'Active only between exact MM-DD dates (e.g. Dec 15 – Jan 15) and auto-disables afterward.';
      case 'manual':
        return 'Starts OFF year-round (even in winter). Only turns ON when the user or your code enables it.';
      case 'always':
        return 'Active year-round by default regardless of the current month.';
    }
  });

  protected readonly activeLabels = computed<Partial<SnowfallLabels>>(() =>
    this.lang() === 'uz' ? UZ_LABELS : {}
  );
  protected readonly effectiveArea = computed(() =>
    this.topbarOnly() ? 'topbar' : this.snowfall.area()
  );
  protected readonly activeColorSummary = computed(() => {
    const color = this.snowfall.color();
    if (color === undefined) {
      return 'auto';
    }
    const serialized = JSON.stringify(color);
    const matchedPreset = DEFAULT_SNOWFALL_COLOR_PRESETS.find(
      (preset) => preset.color !== undefined && JSON.stringify(preset.color) === serialized
    );
    if (matchedPreset) {
      return matchedPreset.label;
    }
    if (typeof color === 'string') {
      return color;
    }
    if (Array.isArray(color)) {
      return `palette (${color.length})`;
    }
    return 'theme-aware';
  });

  protected readonly generatedCode = computed(() => {
    const area = this.topbarOnly() ? 'topbar' : this.snowfall.area();
    const shape = this.snowfall.shape();
    const color = this.snowfall.color();
    const intensity = this.snowfall.intensity();
    const speed = this.snowfall.speed();
    const wind = this.interactiveWind();
    const gusts = this.windGusts();
    const repel = this.cursorRepel();
    const twinkle = this.twinkle();
    const accumulation = this.accumulation();
    const hideArea = this.topbarOnly();
    const actMode = this.activationMode();
    const hideOut = this.hideOutOfSeason();

    const modeLines: string[] = [];
    if (actMode === 'seasonal') {
      modeLines.push(`  mode: 'seasonal',`, `  winterMonths: [12, 1, 2],`);
      if (!hideOut) {
        modeLines.push(`  hideSettingsOutOfSeason: false,`);
      }
    } else if (actMode === 'range') {
      modeLines.push(`  mode: 'seasonal',`, `  seasonRange: { start: '12-15', end: '01-15' },`);
      if (!hideOut) {
        modeLines.push(`  hideSettingsOutOfSeason: false,`);
      }
    } else if (actMode === 'manual') {
      modeLines.push(`  mode: 'manual',`);
    } else {
      modeLines.push(`  mode: 'always',`);
    }

    const configLines = [
      `provideSnowfall({`,
      ...modeLines,
      `  defaultArea: '${area}',`,
      `  defaultShape: '${shape}',`,
      ...(color !== undefined ? [`  defaultColor: ${JSON.stringify(color)},`] : []),
      `  defaultIntensity: ${intensity},`,
      `  defaultSpeed: ${speed},`,
      ...(wind ? [`  interactiveWind: true,`] : []),
      ...(gusts ? [`  windGusts: true,`] : []),
      ...(repel ? [`  cursorRepel: true,`] : []),
      ...(twinkle ? [`  twinkle: true,`] : []),
      ...(accumulation ? [`  accumulation: true,`] : []),
      ...(hideArea ? [`  controls: { area: false },`] : []),
      `})`,
    ];

    const snowfallAttrs = [
      ...(wind ? [`[interactiveWind]="true"`] : []),
      ...(gusts ? [`[windGusts]="true"`] : []),
      ...(repel ? [`[cursorRepel]="true"`] : []),
      ...(twinkle ? [`[twinkle]="true"`] : []),
      ...(accumulation ? [`[accumulation]="true"`] : []),
    ];
    const snowfallTag = snowfallAttrs.length
      ? `<ngx-snowfall ${snowfallAttrs.join(' ')} />`
      : `<ngx-snowfall />`;
    const settingsTag = hideArea
      ? `<ngx-snowfall-settings [showArea]="false" />`
      : `<ngx-snowfall-settings />`;

    return `// app.config.ts\n${configLines.join('\n')}\n\n<!-- app.html -->\n${snowfallTag}\n${settingsTag}`;
  });

  constructor() {
    this.applyThemeClass(this.isDark());
  }

  protected toggleTheme(): void {
    const nextDark = !this.isDark();
    const html = document.documentElement;
    html.setAttribute('data-theme-transitioning', '');
    this.isDark.set(nextDark);
    this.applyThemeClass(nextDark);
    setTimeout(() => html.removeAttribute('data-theme-transitioning'), 260);
  }

  protected toggleLang(): void {
    this.lang.update((current) => (current === 'en' ? 'uz' : 'en'));
  }

  protected toggleWind(): void {
    this.interactiveWind.update((current) => !current);
  }

  protected toggleWindGusts(): void {
    this.windGusts.update((current) => !current);
  }

  protected toggleCursorRepel(): void {
    this.cursorRepel.update((current) => !current);
  }

  protected toggleTwinkle(): void {
    this.twinkle.update((current) => !current);
  }

  protected toggleAccumulation(): void {
    this.accumulation.update((current) => !current);
  }

  protected toggleTopbarOnly(): void {
    this.topbarOnly.update((current) => !current);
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

  protected setActivationMode(mode: 'seasonal' | 'range' | 'manual' | 'always'): void {
    this.activationMode.set(mode);
  }

  protected toggleHideOutOfSeason(): void {
    this.hideOutOfSeason.update((current) => !current);
  }

  protected copyCode(): void {
    navigator.clipboard?.writeText(this.generatedCode());
    this.copied.set(true);
    setTimeout(() => this.copied.set(false), 1800);
  }

  protected copyInstall(): void {
    navigator.clipboard?.writeText('npm install ngx-snow');
    this.copiedInstall.set(true);
    setTimeout(() => this.copiedInstall.set(false), 1800);
  }

  private applyThemeClass(dark: boolean): void {
    document.documentElement.classList.toggle('dark', dark);
    document.documentElement.setAttribute('data-theme', dark ? 'dark' : 'light');
  }
}
