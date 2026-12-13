import { describe, expect, it, vi } from 'vitest';
import { SnowdriftLayer } from './snowdrift-layer';

function createMockCtx(): CanvasRenderingContext2D {
  const grad = { addColorStop: vi.fn() };
  return {
    setTransform: vi.fn(),
    beginPath: vi.fn(),
    moveTo: vi.fn(),
    lineTo: vi.fn(),
    quadraticCurveTo: vi.fn(),
    closePath: vi.fn(),
    fill: vi.fn(),
    createLinearGradient: vi.fn(() => grad),
    fillStyle: '',
  } as unknown as CanvasRenderingContext2D;
}

describe('SnowdriftLayer', () => {
  it('should accumulate snow on deposit, relax symmetrically, and clear on reset', () => {
    const layer = new SnowdriftLayer();
    expect(layer.active).toBe(false);

    layer.deposit(500, 2, 1000, 600, false);
    expect(layer.active).toBe(true);

    layer.relax(0.016, 600, false);
    expect(layer.active).toBe(true);

    layer.reset();
    expect(layer.active).toBe(false);
  });

  it('should cache gradient across renders and recreate only when height or theme changes', () => {
    const layer = new SnowdriftLayer();
    const ctx = createMockCtx();

    layer.deposit(300, 1, 800, 600, false);
    layer.render(ctx, 800, 600, 1, true);
    layer.render(ctx, 800, 600, 1, true);
    expect(ctx.createLinearGradient).toHaveBeenCalledTimes(1);

    layer.render(ctx, 800, 600, 1, false);
    expect(ctx.createLinearGradient).toHaveBeenCalledTimes(2);

    layer.render(ctx, 800, 400, 1, false);
    expect(ctx.createLinearGradient).toHaveBeenCalledTimes(3);
  });

  it('should render custom single-color and multi-color palette gradients and invalidate cache on color change', () => {
    const layer = new SnowdriftLayer();
    const grad = { addColorStop: vi.fn() };
    const ctx = {
      setTransform: vi.fn(),
      beginPath: vi.fn(),
      moveTo: vi.fn(),
      lineTo: vi.fn(),
      quadraticCurveTo: vi.fn(),
      closePath: vi.fn(),
      fill: vi.fn(),
      createLinearGradient: vi.fn(() => grad),
      fillStyle: '',
    } as unknown as CanvasRenderingContext2D;

    layer.deposit(300, 1, 800, 600, false);

    layer.render(ctx, 800, 600, 1, true, ['#fde68a']);
    expect(ctx.createLinearGradient).toHaveBeenCalledTimes(1);
    expect(ctx.createLinearGradient).toHaveBeenLastCalledWith(0, 600 - 32, 0, 600);
    expect(grad.addColorStop).toHaveBeenCalledWith(0, 'rgba(253, 230, 138, 0.82)');

    // Same color should reuse cached gradient
    layer.render(ctx, 800, 600, 1, true, ['#fde68a']);
    expect(ctx.createLinearGradient).toHaveBeenCalledTimes(1);

    // Multi-color palette creates a horizontal/diagonal gradient across width
    layer.render(ctx, 800, 600, 1, true, ['#38bdf8', '#a78bfa', '#34d399']);
    expect(ctx.createLinearGradient).toHaveBeenCalledTimes(2);
    expect(ctx.createLinearGradient).toHaveBeenLastCalledWith(0, 600 - 32, 800, 600);
  });
});
