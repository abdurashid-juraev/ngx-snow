import { ComponentFixture, TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { SnowfallService } from '../../services/snowfall.service';
import { provideSnowfall } from '../../tokens/snowfall.token';
import { SnowfallSettingsComponent } from './snowfall-settings.component';

describe('SnowfallSettingsComponent', () => {
  let fixture: ComponentFixture<SnowfallSettingsComponent>;
  let service: SnowfallService;

  beforeEach(async () => {
    localStorage.clear();

    await TestBed.configureTestingModule({
      imports: [SnowfallSettingsComponent],
      providers: [provideSnowfall({ mode: 'manual' })],
    }).compileComponents();

    fixture = TestBed.createComponent(SnowfallSettingsComponent);
    service = TestBed.inject(SnowfallService);
    fixture.detectChanges();
  });

  afterEach(() => {
    fixture.destroy();
    localStorage.clear();
  });

  it('should hide settings body when snowfall is disabled', () => {
    expect(fixture.nativeElement.getAttribute('ngskiphydration')).toBe('true');
    expect(service.isEnabled()).toBe(false);
    expect(fixture.nativeElement.querySelector('.ngx-snow-body')).toBeNull();
  });

  it('should toggle snowfall and reveal settings controls when switch is clicked', () => {
    const toggleBtn = fixture.nativeElement.querySelector('.ngx-snow-switch') as HTMLButtonElement;
    toggleBtn.click();
    fixture.detectChanges();

    expect(service.isEnabled()).toBe(true);
    expect(toggleBtn.getAttribute('aria-checked')).toBe('true');
    expect(fixture.nativeElement.querySelector('.ngx-snow-body')).toBeTruthy();
  });

  it('should support custom i18n labels input', () => {
    fixture.componentRef.setInput('labels', {
      title: 'Qishki qor',
      areaFull: "To'liq ekran",
    });
    service.setEnabled(true);
    fixture.detectChanges();

    const title = fixture.nativeElement.querySelector('.ngx-snow-title') as HTMLElement;
    expect(title.textContent?.trim()).toBe('Qishki qor');
    expect(fixture.nativeElement.textContent).toContain("To'liq ekran");
  });

  it('should update service state when area, shape, or sliders change', () => {
    service.setEnabled(true);
    fixture.detectChanges();

    const buttons = Array.from(
      fixture.nativeElement.querySelectorAll('.ngx-snow-seg-btn')
    ) as HTMLButtonElement[];
    // Area buttons: [Full Screen, Top Bar], Shape buttons: [Crystal, Mixed, Soft]
    buttons[1].click(); // Top Bar
    buttons[2].click(); // Crystal
    fixture.detectChanges();

    expect(service.area()).toBe('topbar');
    expect(service.shape()).toBe('crystal');

    const sliders = Array.from(
      fixture.nativeElement.querySelectorAll('input.ngx-snow-range')
    ) as HTMLInputElement[];
    sliders[0].value = '160';
    sliders[0].dispatchEvent(new Event('input'));
    sliders[1].value = '80';
    sliders[1].dispatchEvent(new Event('input'));
    fixture.detectChanges();

    expect(service.intensity()).toBe(160);
    expect(service.speed()).toBe(80);
  });

  it('should hide individual controls via [showArea] and hide body when all controls are hidden', () => {
    service.setEnabled(true);
    fixture.componentRef.setInput('showArea', false);
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).not.toContain('Full Screen');
    expect(fixture.nativeElement.textContent).toContain('Crystal');

    fixture.componentRef.setInput('showShape', false);
    fixture.componentRef.setInput('showColor', false);
    fixture.componentRef.setInput('showIntensity', false);
    fixture.componentRef.setInput('showSpeed', false);
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('.ngx-snow-body')).toBeNull();
  });

  it('should render color swatches, update service color on click, and support custom [colorPresets]', () => {
    service.setEnabled(true);
    fixture.detectChanges();

    const swatches = Array.from(
      fixture.nativeElement.querySelectorAll('.ngx-snow-swatch-btn')
    ) as HTMLButtonElement[];
    expect(swatches.length).toBe(5);
    expect(swatches[0].getAttribute('aria-pressed')).toBe('true');

    const goldDot = swatches[2].querySelector('.ngx-snow-swatch-dot') as HTMLElement;
    expect(goldDot.style.getPropertyValue('--ngx-swatch-light')).toBe('#d97706');
    expect(goldDot.style.getPropertyValue('--ngx-swatch-dark')).toBe('#fde68a');

    swatches[2].click(); // Gold
    fixture.detectChanges();
    expect(service.color()).toEqual({ dark: '#fde68a', light: '#d97706' });
    expect(swatches[2].getAttribute('aria-pressed')).toBe('true');

    fixture.componentRef.setInput('colorPresets', [
      { id: 'brand', label: 'Brand', color: '#10b981' },
      { id: 'warm', label: 'Warm', color: ['#f59e0b', '#ef4444'] },
    ]);
    fixture.detectChanges();

    const customSwatches = Array.from(
      fixture.nativeElement.querySelectorAll('.ngx-snow-swatch-btn')
    ) as HTMLButtonElement[];
    expect(customSwatches.length).toBe(2);
    customSwatches[0].click();
    fixture.detectChanges();
    expect(service.color()).toBe('#10b981');

    fixture.componentRef.setInput('showColor', false);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelectorAll('.ngx-snow-swatch-btn').length).toBe(0);
  });

  it('should hide entire settings panel when seasonal mode is out of season', async () => {
    TestBed.resetTestingModule();
    const nonCurrentMonth = ((new Date().getMonth() + 1) % 12) + 1;

    await TestBed.configureTestingModule({
      imports: [SnowfallSettingsComponent],
      providers: [
        provideSnowfall({
          mode: 'seasonal',
          winterMonths: [nonCurrentMonth],
          hideSettingsOutOfSeason: true,
        }),
      ],
    }).compileComponents();

    const outOfSeasonFixture = TestBed.createComponent(SnowfallSettingsComponent);
    outOfSeasonFixture.detectChanges();
    expect(outOfSeasonFixture.nativeElement.querySelector('.ngx-snow-panel')).toBeNull();
    outOfSeasonFixture.destroy();
  });

  it('should use global config labels, allow [labels] input override, and react to updateConfig', async () => {
    TestBed.resetTestingModule();

    await TestBed.configureTestingModule({
      imports: [SnowfallSettingsComponent],
      providers: [
        provideSnowfall({
          alwaysActive: true,
          labels: { title: 'Global Winter', areaLabel: 'Zone' },
        }),
      ],
    }).compileComponents();

    const customFixture = TestBed.createComponent(SnowfallSettingsComponent);
    const customService = TestBed.inject(SnowfallService);
    customFixture.detectChanges();

    expect(
      (customFixture.nativeElement.querySelector('.ngx-snow-title') as HTMLElement).textContent?.trim()
    ).toBe('Global Winter');
    expect(customFixture.nativeElement.textContent).toContain('Zone');

    // Runtime updateConfig updates global labels & controls reactively
    customService.updateConfig({
      labels: { title: 'Updated Winter' },
      controls: { speed: false },
    });
    customFixture.detectChanges();
    expect(
      (customFixture.nativeElement.querySelector('.ngx-snow-title') as HTMLElement).textContent?.trim()
    ).toBe('Updated Winter');
    expect(customFixture.nativeElement.textContent).not.toContain('Speed');

    // Component [labels] input overrides global config labels
    customFixture.componentRef.setInput('labels', { title: 'Local Override' });
    customFixture.detectChanges();
    expect(
      (customFixture.nativeElement.querySelector('.ngx-snow-title') as HTMLElement).textContent?.trim()
    ).toBe('Local Override');

    customFixture.destroy();
  });
});
