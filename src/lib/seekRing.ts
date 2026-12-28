/**
 * Pure geometry helpers for the circular artwork seek ring.
 * Progress starts at 12 o'clock (top) and advances clockwise in [0, 1].
 */

export function clampProgress(progress: number): number {
  if (!Number.isFinite(progress)) return 0;
  return Math.min(1, Math.max(0, progress));
}

export function pointerToProgress(
  cx: number,
  cy: number,
  px: number,
  py: number,
): number {
  const dx = px - cx;
  const dy = py - cy;
  if (dx === 0 && dy === 0) return 0;
  // Angle clockwise from 12 o'clock (0 = top, PI/2 = right, PI = bottom, 3PI/2 = left)
  const angle = Math.atan2(dx, -dy);
  const normalized = angle < 0 ? angle + Math.PI * 2 : angle;
  return clampProgress(normalized / (Math.PI * 2));
}

export function progressToCoords(
  progress: number,
  cx: number,
  cy: number,
  radius: number,
): { x: number; y: number } {
  const p = clampProgress(progress);
  const angle = p * Math.PI * 2;
  return {
    x: cx + Math.sin(angle) * radius,
    y: cy - Math.cos(angle) * radius,
  };
}

export function progressToTime(progress: number, duration: number): number {
  if (!Number.isFinite(duration) || duration <= 0) return 0;
  return clampProgress(progress) * duration;
}

export function getStrokeDashOffset(
  progress: number,
  circumference: number,
): number {
  if (!Number.isFinite(circumference) || circumference <= 0) return 0;
  return circumference * (1 - clampProgress(progress));
}
