# ngx-snow

[![npm version](https://img.shields.io/npm/v/ngx-snow.svg)](https://www.npmjs.com/package/ngx-snow)
[![Live Demo](https://img.shields.io/badge/Live%20Demo-GitHub%20Pages-2563eb.svg)](https://abdurashid-juraev.github.io/ngx-snow/)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](./LICENSE)
[![Angular](https://img.shields.io/badge/Angular-17%E2%80%9322-dd0031.svg)](https://angular.dev)

A lightweight, zero-dependency HTML5 Canvas 2D winter snowfall overlay and themeable settings panel for **Angular 17–22**.

👉 **[Live Interactive Demo](https://abdurashid-juraev.github.io/ngx-snow/)** · **[npm Package](https://www.npmjs.com/package/ngx-snow)** · **[GitHub Repository](https://github.com/abdurashid-juraev/ngx-snow)**

## Features

- **Zero external UI dependencies** — requires only `@angular/core` and `@angular/common` (`>=17.0.0`).
- **High-performance Canvas 2D engine** — 3-layer parallax, 64×64 offscreen sprite cache (6-pointed crystals & soft snow orbs), `setTransform` matrix rendering, `contain: strict` + `translateZ(0)`, and `NgZone.runOutsideAngular`.
- **Smart performance guards** — desktop 60fps / mobile 45fps cap, Adaptive FPS Guard, automatic pause on `document.hidden`, and View Transition auto-pause (`data-theme-transitioning`).
- **Auto Dark/Light adaptation** — `MutationObserver` + `prefers-color-scheme` updates snowflake contrast and settings panel colors automatically.
- **Accessible & SSR-safe** — `prefers-reduced-motion` support, safe `localStorage` persistence, and seasonal activation (`winterMonths` / `alwaysActive`).
- **Ready-to-use Settings Panel** — `<ngx-snowfall-settings />` with CSS custom properties and i18n `labels` input.

## Installation

```bash
npm install ngx-snow
```

## 3-Line Quick Start

```ts
// 1. app.config.ts (optional — works with sensible defaults out of the box)
providers: [provideSnowfall({ alwaysActive: true })]

// 2. app.ts
imports: [SnowfallComponent, SnowfallSettingsComponent]

// 3. app.html
<ngx-snowfall /> <ngx-snowfall-settings />
```

## API Reference

### `provideSnowfall(config?: SnowfallConfig)` & `SNOWFALL_CONFIG`

| Option | Type | Default | Description |
| --- | --- | --- | --- |
| `mode` | `'seasonal' \| 'manual' \| 'always'` | `'seasonal'` | `'seasonal'` auto-enables in winter and auto-disables on March 1; `'manual'` starts OFF; `'always'` is active year-round. |
| `winterMonths` | `number[]` | `[12, 1, 2]` | 1-indexed months (1 = Jan, 12 = Dec) when snowfall is enabled in `'seasonal'` mode. |
| `seasonRange` | `{ start: string; end: string }` | `undefined` | Optional exact `'MM-DD'` range (e.g. `{ start: '12-15', end: '01-15' }`) overriding `winterMonths`. |
| `hideSettingsOutOfSeason` | `boolean` | `true` | Hides `<ngx-snowfall-settings />` completely outside winter in `'seasonal'` mode. |
| `alwaysActive` | `boolean` | `false` | Shorthand for `mode: 'always'`. |
| `defaultShape` | `'crystal' \| 'mixed' \| 'soft'` | `'mixed'` | Default snowflake style when no saved preference exists. |
| `defaultColor` | `SnowfallColor` | `undefined` | Custom snowflake color, palette array, or `{ light, dark }` map (`undefined` uses theme-adaptive defaults). |
| `colorPresets` | `readonly SnowfallColorPreset[]` | `DEFAULT_SNOWFALL_COLOR_PRESETS` | Swatch presets shown in `<ngx-snowfall-settings />` (`Auto`, `Ice`, `Gold`, `Rose`, `Aurora`). |
| `defaultArea` | `'full' \| 'topbar'` | `'full'` | Default viewport area (`topbar` renders a `150px` gradient-masked strip). |
| `defaultIntensity` | `number` | `100` | Default density percentage (`25`–`200`). |
| `defaultSpeed` | `number` | `100` | Default fall speed percentage (`50`–`200`). |
| `storageKey` | `string` | `'ngx-snow'` | `localStorage` key used to persist user preferences. |
| `darkModeSelector` | `string` | `'.dark, [data-theme="dark"], .dark-theme'` | Selector checked on `<html>` and `<body>` for dark mode. |
| `themeTransitionAttr` | `string` | `'data-theme-transitioning'` | Attribute on `<html>` that pauses rendering during theme View Transitions. |
| `interactiveWind` | `boolean` | `false` | Enables subtle cursor-driven wind on fine-pointer devices. |
| `windGusts` | `boolean` | `false` | Enables periodic organic wind gusts sweeping across the snowfall. |
| `cursorRepel` | `boolean` | `false` | Enables cursor repulsion that softly scatters nearby snowflakes on fine-pointer devices. |
| `twinkle` | `boolean` | `false` | Enables gentle opacity twinkling on crystal snowflakes. |
| `accumulation` | `boolean` | `false` | Enables subtle bottom-edge snowdrift accumulation (skipped in `'topbar'` area). |
| `controls` | `Partial<SnowfallControls>` | `{ area: true, shape: true, color: true, intensity: true, speed: true }` | Controls which settings are visible in `<ngx-snowfall-settings />`; `false` locks the setting to its default. |
| `persist` | `boolean` | `true` | Enables/disables `localStorage` persistence. |

### `SnowfallService` (Signal-Based)

| Member | Type | Description |
| --- | --- | --- |
| `isEnabled` | `Signal<boolean>` | Current enabled state. |
| `intensity` | `Signal<number>` | Current density percentage (`25`–`200`). |
| `speed` | `Signal<number>` | Current fall speed percentage (`50`–`200`). |
| `shape` | `Signal<SnowfallShape>` | Current shape (`'crystal' \| 'mixed' \| 'soft'`). |
| `color` | `Signal<SnowfallColor \| undefined>` | Current custom color/palette, or `undefined` for Auto theme-adaptive snow. |
| `area` | `Signal<SnowfallArea>` | Current area (`'full' \| 'topbar'`). |
| `isWinterSeason` | `Signal<boolean>` | `true` if `alwaysActive` or current month is in `winterMonths`. |
| `prefersReducedMotion` | `Signal<boolean>` | Reflects `(prefers-reduced-motion: reduce)`. |
| `toggle()` | `() => void` | Toggles snowfall on/off. |
| `setEnabled(v)` | `(enabled: boolean) => void` | Sets enabled state. |
| `setIntensity(v)` | `(value: number) => void` | Clamps (`25`–`200`) and sets density. |
| `setSpeed(v)` | `(value: number) => void` | Clamps (`50`–`200`) and sets speed. |
| `setShape(v)` | `(shape: SnowfallShape) => void` | Sets snowflake shape. |
| `setColor(v)` | `(color: SnowfallColor \| undefined) => void` | Sets custom color/palette (or `undefined` for Auto). |
| `setArea(v)` | `(area: SnowfallArea) => void` | Sets rendering area. |
| `reset()` | `() => void` | Clears saved preferences and restores defaults. |

### Components

- **`<ngx-snowfall [contained]="..." [enabled]="..." [area]="..." [shape]="..." [color]="..." [intensity]="..." [speed]="..." [interactiveWind]="..." [windGusts]="..." [cursorRepel]="..." [twinkle]="..." [accumulation]="..." />`** — Renders the Canvas 2D overlay (`fixed` `z-index: 50` by default, or `absolute` inside a positioned parent when `[contained]="true"`). All inputs are optional overrides over `SnowfallService` / `SnowfallConfig`.
- **`<ngx-snowfall-settings [labels]="..." [showArea]="..." [showShape]="..." [showColor]="..." [colorPresets]="..." [showIntensity]="..." [showSpeed]="..." />`** — Renders the toggle switch and visible controls (`Area`, `Shape`, `Color`, `Density`, `Speed`). Hidden controls fall back to `SnowfallConfig.controls`. Pass `Partial<SnowfallLabels>` to customize any label.

### Seasonal Auto-Off vs. Manual Mode

- **Install once, auto-off on March 1 (default `'seasonal'` mode):** Snowfall enables automatically during Dec–Feb (`winterMonths: [12, 1, 2]`, or custom `seasonRange`) and automatically turns off on March 1 without leaking winter's `enabled: true` from `localStorage`. `<ngx-snowfall-settings />` also hides automatically outside winter (`hideSettingsOutOfSeason: true`).
- **Manual-only mode:** Starts OFF even in winter; users or your code toggle it explicitly:

```ts
provideSnowfall({ mode: 'manual' })
```

### Custom Colors & Palettes

Pass a single color, a multi-color palette array, or theme-specific `{ light, dark }` colors via `provideSnowfall()`, `SnowfallService.setColor()`, or `<ngx-snowfall [color]="..." />` (bottom `accumulation` snowdrifts automatically adapt to the active palette as well):

```ts
// app.config.ts
provideSnowfall({
  defaultColor: {
    dark: ['#38bdf8', '#a78bfa', '#34d399'],
    light: ['#0284c7', '#7c3aed', '#059669'],
  },
  colorPresets: [
    { id: 'auto', label: 'Auto', color: undefined },
    { id: 'brand', label: 'Brand', color: '#f59e0b' },
  ],
})
```

```html
<!-- Or override per component -->
<ngx-snowfall [contained]="true" [color]="['#fde68a', '#f59e0b']" />
```

### Container Mode (Hero / Card)

Scope snowfall strictly inside a card or hero banner (make sure the parent has `position: relative; overflow: hidden;`):

```html
<section style="position: relative; overflow: hidden;">
  <ngx-snowfall [contained]="true" [enabled]="true" shape="crystal" [intensity]="120" />
  <h1>Winter Sale</h1>
</section>
```

### Code-Only / Topbar-Only Setup

If you only want topbar snowfall without letting users switch `area` in the UI (or without any settings panel):

```ts
// app.config.ts
provideSnowfall({
  defaultArea: 'topbar',
  controls: { area: false }, // hides Area in <ngx-snowfall-settings /> and locks it to 'topbar'
  persist: false,            // optional: ignore localStorage completely
})
```

Or override directly on the component without `<ngx-snowfall-settings />`:

```html
<ngx-snowfall area="topbar" shape="crystal" [intensity]="80" [speed]="90" />
```

## CSS Custom Properties

Style `<ngx-snowfall-settings />` using CSS variables:

| Variable | Light Default | Dark Default | Description |
| --- | --- | --- | --- |
| `--snow-accent` | `#2563eb` | `#60a5fa` | Active toggle, buttons, sliders, and icon color. |
| `--snow-bg` | `#ffffff` | `#0f172a` | Panel background color. |
| `--snow-border` | `#e2e8f0` | `#1e293b` | Panel and control border color. |
| `--snow-text` | `#0f172a` | `#f1f5f9` | Primary text color. |

## Publishing to npm

```bash
# 1. Run unit tests
npx ng test ngx-snow --watch=false

# 2. Build the library package
npx ng build ngx-snow

# 3. Inspect the tarball locally
cd dist/ngx-snow
npm pack

# 4. Publish to public npm
npm publish --access public
```

## License

[MIT](./LICENSE)
