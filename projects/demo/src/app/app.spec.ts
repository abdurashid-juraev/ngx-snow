import { TestBed } from '@angular/core/testing';
import { SnowfallService } from 'ngx-snow';
import { App, tokenizeCode } from './app';

describe('App', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [App],
    }).compileComponents();
  });

  it('should create the app', () => {
    const fixture = TestBed.createComponent(App);
    const app = fixture.componentInstance;
    expect(app).toBeTruthy();
  });

  it('should render title', async () => {
    const fixture = TestBed.createComponent(App);
    await fixture.whenStable();
    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.querySelector('h1')?.textContent).toContain('ngx-snow');
  });

  it('should update generatedCode when switching integration modes', () => {
    const fixture = TestBed.createComponent(App);
    const app = fixture.componentInstance;

    expect(app.activeMode()).toBe('dropin');
    expect(app.generatedCode()).toContain('<ngx-snowfall-settings');

    app.setMode('dashboard');
    expect(app.generatedCode()).toContain('SnowfallService');

    app.setMode('code');
    expect(app.generatedCode()).toContain('provideSnowfall(');
    expect(app.generatedCode()).not.toContain('<ngx-snowfall-settings />');

    app.setMode('container');
    expect(app.generatedCode()).toContain('[contained]="true"');
  });

  it('should preserve all characters when tokenizing generatedCode', () => {
    const fixture = TestBed.createComponent(App);
    const app = fixture.componentInstance;

    for (const mode of ['dropin', 'dashboard', 'code', 'container'] as const) {
      app.setMode(mode);
      const code = app.generatedCode();
      const reconstructed = tokenizeCode(code)
        .map((t) => t.text)
        .join('');
      expect(reconstructed).toBe(code);
      expect(app.highlightedTokens().map((t) => t.text).join('')).toBe(code);
    }
  });

  it('should emit [showArea]="false" without duplicating controls.area in dropin mode', () => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();

    const showAreaBtn = Array.from(
      fixture.nativeElement.querySelectorAll('button') as NodeListOf<HTMLButtonElement>
    ).find((btn) => btn.textContent?.includes('Show area in widget'));
    expect(showAreaBtn).toBeTruthy();

    showAreaBtn!.click();
    fixture.detectChanges();

    const code = fixture.componentInstance.generatedCode();
    expect(code).toContain('[showArea]="false"');
    expect(code).not.toContain('controls: { area: false }');
  });

  it('should switch area from topbar to full when toggling accumulation ON', () => {
    const fixture = TestBed.createComponent(App);
    const snowfall = TestBed.inject(SnowfallService);
    snowfall.setArea('topbar');
    fixture.detectChanges();
    expect(snowfall.area()).toBe('topbar');

    const driftBtn = Array.from(
      fixture.nativeElement.querySelectorAll('button') as NodeListOf<HTMLButtonElement>
    ).find((btn) => btn.textContent?.includes('Drift'));
    expect(driftBtn).toBeTruthy();

    driftBtn!.click();
    fixture.detectChanges();

    expect(snowfall.area()).toBe('full');
  });

  it('should include [interactiveWind]="true" in container mode generatedCode when wind is ON', () => {
    const fixture = TestBed.createComponent(App);
    const app = fixture.componentInstance;
    app.setMode('container');
    fixture.detectChanges();

    const windBtn = Array.from(
      fixture.nativeElement.querySelectorAll('button') as NodeListOf<HTMLButtonElement>
    ).find((btn) => btn.textContent?.includes('Wind'));
    expect(windBtn).toBeTruthy();

    windBtn!.click();
    fixture.detectChanges();

    expect(app.generatedCode()).toContain('[interactiveWind]="true"');
  });
});
