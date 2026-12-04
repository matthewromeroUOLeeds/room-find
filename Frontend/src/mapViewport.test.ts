import { describe, expect, it } from 'vitest';
import { clampZoom, panView, zoomAtPoint } from './viewTransform';

describe('map viewport transforms', () => {
  it('keeps zoom within the supported range', () => {
    expect(clampZoom(0.2)).toBe(1);
    expect(clampZoom(9)).toBe(4);
  });

  it('keeps the pointer location stable while zooming', () => {
    expect(zoomAtPoint({ scale: 1, x: 0, y: 0 }, 2, { x: 40, y: 20 })).toEqual({ scale: 2, x: -40, y: -20 });
  });

  it('pans without changing zoom', () => {
    expect(panView({ scale: 2, x: 10, y: -5 }, { x: 4, y: 7 })).toEqual({ scale: 2, x: 14, y: 2 });
  });
});
