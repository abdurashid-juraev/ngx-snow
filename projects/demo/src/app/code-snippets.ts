import { SnowfallArea, SnowfallColor, SnowfallShape } from 'ngx-snow';
import {
  ActivationMode,
  CONTAINED_DEFAULTS,
  EffectsState,
  IntegrationMode,
  LIVE_EFFECTS,
  SEASON_RANGE_EXAMPLE,
  WINTER_MONTHS_EXAMPLE,
} from './demo.constants';

export interface CodeSnippetState {
  readonly mode: IntegrationMode;
  readonly isEnabled: boolean;
  readonly area: SnowfallArea;
  readonly shape: SnowfallShape;
  readonly color: SnowfallColor | undefined;
  readonly intensity: number;
  readonly speed: number;
  readonly effects: EffectsState;
  readonly lang: 'en' | 'uz';
  readonly showWidgetArea: boolean;
  readonly activationMode: ActivationMode;
  readonly hideOutOfSeason: boolean;
  readonly containerSnow: boolean;
  readonly containerShape: 'crystal' | 'soft';
  readonly containerColor: SnowfallColor | undefined;
}

export function buildEffectConfigLines(effects: EffectsState): string[] {
  return LIVE_EFFECTS.filter((fx) => effects[fx.key]).map((fx) => `  ${fx.key}: true,`);
}

export function buildEffectAttrs(effects: EffectsState): string[] {
  return LIVE_EFFECTS.filter((fx) => effects[fx.key]).map((fx) => `[${fx.key}]="true"`);
}

function buildSnowfallTag(effects: EffectsState): string {
  const attrs = buildEffectAttrs(effects);
  return attrs.length ? `<ngx-snowfall ${attrs.join(' ')} />` : `<ngx-snowfall />`;
}

export function buildDropinCode(state: CodeSnippetState): string {
  const settingsAttrs = [
    ...(state.lang === 'uz' ? [`[labels]="uzLabels"`] : []),
    ...(!state.showWidgetArea ? [`[showArea]="false"`] : []),
  ];
  const settingsTag = settingsAttrs.length
    ? `<ngx-snowfall-settings ${settingsAttrs.join(' ')} />`
    : `<ngx-snowfall-settings />`;

  return [
    `// app.config.ts`,
    `provideSnowfall({`,
    `  mode: 'seasonal',`,
    `  defaultArea: '${state.area}',`,
    `  defaultShape: '${state.shape}',`,
    ...(state.color !== undefined ? [`  defaultColor: ${JSON.stringify(state.color)},`] : []),
    `  defaultIntensity: ${state.intensity},`,
    `  defaultSpeed: ${state.speed},`,
    ...buildEffectConfigLines(state.effects),
    `})`,
    ``,
    `<!-- app.html -->`,
    buildSnowfallTag(state.effects),
    settingsTag,
  ].join('\n');
}

export function buildDashboardCode(state: CodeSnippetState): string {
  return [
    `// settings.component.ts`,
    `import { Component, inject } from '@angular/core';`,
    `import { SnowfallService } from 'ngx-snow';`,
    ``,
    `export class SettingsComponent {`,
    `  readonly snowfall = inject(SnowfallService);`,
    ``,
    `  // Live signals: isEnabled() -> ${state.isEnabled}, area() -> '${state.area}'`,
    `  toggleSnow() { this.snowfall.toggle(); }`,
    `  setArea() { this.snowfall.setArea('${state.area}'); }`,
    `  setShape() { this.snowfall.setShape('${state.shape}'); }`,
    `  setColor() { this.snowfall.setColor(${state.color === undefined ? 'undefined' : JSON.stringify(state.color)}); }`,
    `  setDensity() { this.snowfall.setIntensity(${state.intensity}); }`,
    `  setSpeed() { this.snowfall.setSpeed(${state.speed}); }`,
    `  resetAll() { this.snowfall.reset(); }`,
    `}`,
    ``,
    `<!-- app.html -->`,
    buildSnowfallTag(state.effects),
    `<button (click)="snowfall.toggle()">`,
    `  Snow: {{ snowfall.isEnabled() ? 'ON' : 'OFF' }}`,
    `</button>`,
  ].join('\n');
}

export function buildCodeOnlyCode(state: CodeSnippetState): string {
  const modeLines: string[] = [];
  if (state.activationMode === 'seasonal') {
    modeLines.push(`  mode: 'seasonal',`, `  winterMonths: [${WINTER_MONTHS_EXAMPLE.join(', ')}],`);
    if (!state.hideOutOfSeason) {
      modeLines.push(`  hideSettingsOutOfSeason: false,`);
    }
  } else if (state.activationMode === 'range') {
    modeLines.push(
      `  mode: 'seasonal',`,
      `  seasonRange: { start: '${SEASON_RANGE_EXAMPLE.start}', end: '${SEASON_RANGE_EXAMPLE.end}' },`
    );
    if (!state.hideOutOfSeason) {
      modeLines.push(`  hideSettingsOutOfSeason: false,`);
    }
  } else if (state.activationMode === 'manual') {
    modeLines.push(`  mode: 'manual',`);
  } else {
    modeLines.push(`  mode: 'always',`);
  }

  return [
    `// app.config.ts`,
    `provideSnowfall({`,
    ...modeLines,
    `  defaultArea: '${state.area}',`,
    `  defaultShape: '${state.shape}',`,
    ...(state.color !== undefined ? [`  defaultColor: ${JSON.stringify(state.color)},`] : []),
    `  defaultIntensity: ${state.intensity},`,
    `  defaultSpeed: ${state.speed},`,
    ...buildEffectConfigLines(state.effects),
    `})`,
    ``,
    `<!-- app.html (no settings component needed) -->`,
    buildSnowfallTag(state.effects),
  ].join('\n');
}

export function buildContainerCode(state: CodeSnippetState): string {
  const containerAttrs = [
    `[contained]="true"`,
    `[enabled]="${state.containerSnow}"`,
    `shape="${state.containerShape}"`,
    ...(state.containerColor !== undefined
      ? [`[color]="${JSON.stringify(state.containerColor).replace(/"/g, "'")}"`]
      : []),
    `[intensity]="${CONTAINED_DEFAULTS.intensity}"`,
    `[speed]="${CONTAINED_DEFAULTS.speed}"`,
    ...buildEffectAttrs(state.effects),
  ];

  return [
    `<!-- hero-card.html -->`,
    `<!-- Parent card requires: position: relative; overflow: hidden; -->`,
    `<div class="hero-card">`,
    `  <ngx-snowfall`,
    ...containerAttrs.map((attr) => `    ${attr}`),
    `  />`,
    `  <div class="hero-content">...</div>`,
    `</div>`,
  ].join('\n');
}

export function generateCodeSnippet(state: CodeSnippetState): string {
  switch (state.mode) {
    case 'dashboard':
      return buildDashboardCode(state);
    case 'container':
      return buildContainerCode(state);
    case 'code':
      return buildCodeOnlyCode(state);
    case 'dropin':
      return buildDropinCode(state);
  }
}
