import { describe, expect, it } from 'vitest';
import { serializeOutline } from './outline';

describe('floor plan perimeter rendering', () => {
  it('retains every vertex in an irregular outline', () => {
    const outline = [
      { x: 0, y: 0 },
      { x: 8, y: 0 },
      { x: 12, y: 4 },
      { x: 9, y: 10 },
      { x: 2, y: 8 },
    ];

    expect(serializeOutline(outline)).toBe('0,0 8,0 12,4 9,10 2,8');
  });

  it('does not invent a boundary for malformed outlines', () => {
    expect(serializeOutline(undefined)).toBeNull();
    expect(serializeOutline([{ x: 0, y: 0 }, { x: Number.NaN, y: 2 }, { x: 2, y: 0 }])).toBeNull();
  });
});
