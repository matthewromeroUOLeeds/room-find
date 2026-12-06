import type { Point } from '../../Data/src/types';

export function serializeOutline(outline: Point[] | undefined): string | null {
    if (!outline || outline.length < 3 || outline.some(({ x, y }) => !Number.isFinite(x) || !Number.isFinite(y))) {
        return null
    }
    return outline.map(({ x, y }) => `${x},${y}`).join(' ')
}
