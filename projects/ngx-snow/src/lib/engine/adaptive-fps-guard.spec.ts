import { describe, expect, it } from 'vitest';
import { AdaptiveFpsGuard } from './adaptive-fps-guard';

describe('AdaptiveFpsGuard', () => {
  it('should enforce 60fps cap on desktop and 45fps cap on mobile', () => {
    const guard = new AdaptiveFpsGuard();
    expect(guard.shouldRender(8, false)).toBe(false);
    expect(guard.shouldRender(16, false)).toBe(true);

    expect(guard.shouldRender(16, true)).toBe(false);
    expect(guard.shouldRender(22, true)).toBe(true);
  });

  it('should scale down on sustained low FPS and recover on smooth FPS', () => {
    const guard = new AdaptiveFpsGuard();
    expect(guard.scale).toBe(1);

    // 24 frames at 50ms (~20fps) -> below desktop 32fps threshold
    for (let i = 0; i < 24; i++) {
      guard.recordFrame(50, false);
    }
    expect(guard.scale).toBe(0.85);

    // 24 frames at 16ms (~62fps) -> above desktop 50fps recover threshold
    for (let i = 0; i < 24; i++) {
      guard.recordFrame(16, false);
    }
    expect(guard.scale).toBe(0.95);

    guard.reset();
    expect(guard.scale).toBe(1);
  });
});
