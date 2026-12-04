export type ViewTransform = { scale: number; x: number; y: number };

export const MIN_ZOOM = 1;
export const MAX_ZOOM = 4;

export function clampZoom(scale: number) {
  return Math.min(Math.max(scale, MIN_ZOOM), MAX_ZOOM);
}

export function zoomAtPoint(view: ViewTransform, nextScale: number, point: { x: number; y: number }): ViewTransform {
  const scale = clampZoom(nextScale);
  const worldX = (point.x - view.x) / view.scale;
  const worldY = (point.y - view.y) / view.scale;
  return { scale, x: point.x - worldX * scale, y: point.y - worldY * scale };
}

export function panView(view: ViewTransform, delta: { x: number; y: number }): ViewTransform {
  return { ...view, x: view.x + delta.x, y: view.y + delta.y };
}
