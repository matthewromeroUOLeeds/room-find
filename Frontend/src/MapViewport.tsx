import type { PointerEvent, ReactNode, WheelEvent } from 'react';
import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react';
import type { Point } from '../../Data/src/types';
import { panView, type ViewTransform, MAX_ZOOM, MIN_ZOOM, zoomAtPoint } from './viewTransform';

export type MapViewportHandle = {
  resetView: () => void;
  focusPoint: (point: Point) => void;
  zoomIn: () => void;
  zoomOut: () => void;
  focus: () => void;
};

type PointerPosition = { x: number; y: number };

function distance(a: PointerPosition, b: PointerPosition) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

function midpoint(a: PointerPosition, b: PointerPosition) {
  return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
}

export default forwardRef<MapViewportHandle, {
  children: ReactNode;
  buildingId: string;
  dimensionsKey: string;
}>(({ children, buildingId, dimensionsKey }, ref) => {
  const viewportRef = useRef<HTMLDivElement>(null);
  const [view, setView] = useState<ViewTransform>({ scale: 1, x: 0, y: 0 });
  const viewRef = useRef(view);
  const pointers = useRef(new Map<number, PointerPosition>());
  const dragStart = useRef<PointerPosition | null>(null);
  const lastPinch = useRef<{ midpoint: PointerPosition; distance: number } | null>(null);

  const updateView = (next: ViewTransform) => {
    viewRef.current = next;
    setView(next);
  };

  const resetView = () => updateView({ scale: 1, x: 0, y: 0 });
  const zoomAtCentre = (factor: number) => {
    const viewport = viewportRef.current;
    if (!viewport) return;
    updateView(zoomAtPoint(viewRef.current, viewRef.current.scale * factor, {
      x: viewport.clientWidth / 2,
      y: viewport.clientHeight / 2,
    }));
  };

  useImperativeHandle(ref, () => ({
    resetView,
    zoomIn: () => zoomAtCentre(1.2),
    zoomOut: () => zoomAtCentre(1 / 1.2),
    focus: () => viewportRef.current?.focus(),
    focusPoint: (point) => {
      const viewport = viewportRef.current;
      if (!viewport) return;
      const bounds = viewport.getBoundingClientRect();
      const svg = viewport.querySelector('svg');
      if (!svg) return;
      const screenMatrix = svg.getScreenCTM();
      if (!screenMatrix) return;
      const pointOnScreen = {
        x: point.x * screenMatrix.a + point.y * screenMatrix.c + screenMatrix.e - bounds.left,
        y: point.x * screenMatrix.b + point.y * screenMatrix.d + screenMatrix.f - bounds.top,
      };
      const current = viewRef.current;
      updateView({
        ...current,
        x: current.x + bounds.width / 2 - pointOnScreen.x,
        y: current.y + bounds.height / 2 - pointOnScreen.y,
      });
    },
  }), []);

  useEffect(() => {
    resetView();
  }, [buildingId]);

  const previousDimensions = useRef<string | null>(null);
  useEffect(() => {
    if (previousDimensions.current !== null && previousDimensions.current !== dimensionsKey) {
      resetView();
    }
    previousDimensions.current = dimensionsKey;
  }, [dimensionsKey]);

  const localPoint = (event: { clientX: number; clientY: number }) => {
    const bounds = viewportRef.current?.getBoundingClientRect();
    return bounds ? { x: event.clientX - bounds.left, y: event.clientY - bounds.top } : { x: 0, y: 0 };
  };

  const onPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    event.currentTarget.focus();
    event.currentTarget.setPointerCapture(event.pointerId);
    pointers.current.set(event.pointerId, localPoint(event));
    if (pointers.current.size === 1) {
      dragStart.current = localPoint(event);
    } else if (pointers.current.size === 2) {
      const [first, second] = [...pointers.current.values()];
      lastPinch.current = { midpoint: midpoint(first, second), distance: distance(first, second) };
      dragStart.current = null;
    }
  };

  const onPointerMove = (event: PointerEvent<HTMLDivElement>) => {
    if (!pointers.current.has(event.pointerId)) return;
    pointers.current.set(event.pointerId, localPoint(event));
    if (pointers.current.size >= 2) {
      const [first, second] = [...pointers.current.values()];
      const nextMidpoint = midpoint(first, second);
      const nextDistance = distance(first, second);
      const previous = lastPinch.current;
      if (previous && previous.distance > 0) {
        const zoomed = zoomAtPoint(viewRef.current, viewRef.current.scale * (nextDistance / previous.distance), previous.midpoint);
        updateView(panView(zoomed, { x: nextMidpoint.x - previous.midpoint.x, y: nextMidpoint.y - previous.midpoint.y }));
      }
      lastPinch.current = { midpoint: nextMidpoint, distance: nextDistance };
      return;
    }
    if (dragStart.current) {
      const current = localPoint(event);
      updateView(panView(viewRef.current, { x: current.x - dragStart.current.x, y: current.y - dragStart.current.y }));
      dragStart.current = current;
    }
  };

  const onPointerUp = (event: PointerEvent<HTMLDivElement>) => {
    pointers.current.delete(event.pointerId);
    if (pointers.current.size < 2) lastPinch.current = null;
    if (pointers.current.size === 1) dragStart.current = [...pointers.current.values()][0];
    else dragStart.current = null;
  };

  const onWheel = (event: WheelEvent<HTMLDivElement>) => {
    if (!event.ctrlKey && !event.metaKey) return;
    event.preventDefault();
    const factor = Math.exp(-event.deltaY * 0.002);
    updateView(zoomAtPoint(viewRef.current, viewRef.current.scale * factor, localPoint(event)));
  };

  const onKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    const target = event.target as HTMLElement;
    if (target.closest('button, select, input, textarea, a')) return;
    if (event.key === '+' || event.key === '=') {
      event.preventDefault();
      const viewport = viewportRef.current;
      if (viewport) updateView(zoomAtPoint(viewRef.current, viewRef.current.scale * 1.2, { x: viewport.clientWidth / 2, y: viewport.clientHeight / 2 }));
    } else if (event.key === '-' || event.key === '_') {
      event.preventDefault();
      const viewport = viewportRef.current;
      if (viewport) updateView(zoomAtPoint(viewRef.current, viewRef.current.scale / 1.2, { x: viewport.clientWidth / 2, y: viewport.clientHeight / 2 }));
    } else if (event.key === '0' || event.key === 'Home') {
      event.preventDefault();
      resetView();
    } else if (event.key === 'ArrowLeft' || event.key === 'ArrowRight' || event.key === 'ArrowUp' || event.key === 'ArrowDown') {
      event.preventDefault();
      const amount = event.shiftKey ? 80 : 30;
      updateView(panView(viewRef.current, {
        x: event.key === 'ArrowLeft' ? amount : event.key === 'ArrowRight' ? -amount : 0,
        y: event.key === 'ArrowUp' ? amount : event.key === 'ArrowDown' ? -amount : 0,
      }));
    }
  };

  return (
    <div
      ref={viewportRef}
      className="map-viewport"
      tabIndex={0}
      role="application"
      aria-label="Interactive floor plan. Drag to pan. Use Control or Command plus mouse wheel to zoom."
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerUp}
      onWheel={onWheel}
      onKeyDown={onKeyDown}
    >
      <div className="map-content" style={{ transform: `translate(${view.x}px, ${view.y}px) scale(${view.scale})` }}>
        {children}
      </div>
      <div className="map-zoom-readout" aria-hidden="true">{Math.round(view.scale * 100)}%</div>
    </div>
  );
});

export { MAX_ZOOM, MIN_ZOOM };
