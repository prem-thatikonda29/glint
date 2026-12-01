// Pure logic for the Animated set: no DOM, no window. Unit-tested in Node.

import { HOVER_TARGETS } from '../static/css.js';

/** Same hover targets as the Static set, as one selector for closest(). */
export { HOVER_TARGETS };
export const HOVER_SELECTOR = HOVER_TARGETS.join(', ');

/** Computed cursor values the custom cursor may draw over (PRD 8.3 auto-yield). */
export const DRAWABLE = new Set(['auto', 'default', 'pointer']);

export const DIRECTIONS = Object.freeze(['left', 'right', 'up', 'down']);
export const MAX_LABEL = 24;

/**
 * Decide what the cursor should show for the element under the pointer.
 * @returns {'yield'|'idle'|'hover'|'label'|'direction'}
 *   yield = hide the custom cursor and let the native one show.
 */
export function classify({ cursor, inNative = false, isHoverTarget = false, label = null, direction = null }) {
  if (inNative) return 'yield';
  if (!DRAWABLE.has(cursor)) return 'yield'; // text, zoom-in, not-allowed, wait, a site's own none…
  if (direction) return 'direction';
  if (label) return 'label';
  if (isHoverTarget || cursor === 'pointer') return 'hover';
  return 'idle';
}

export function sanitizeLabel(text) {
  const clean = String(text ?? '').replace(/\s+/g, ' ').trim();
  if (!clean) return null;
  return clean.length > MAX_LABEL ? `${clean.slice(0, MAX_LABEL - 1)}…` : clean;
}

export function parseDirection(value) {
  const v = String(value ?? '').trim().toLowerCase();
  return DIRECTIONS.includes(v) ? v : null;
}

/**
 * Frame-rate-independent easing factor: the share of the remaining distance
 * to cover this frame. tau is the time constant in ms (0 = snap).
 */
export function smoothing(dt, tau) {
  if (!(tau > 0)) return 1;
  return 1 - Math.exp(-Math.max(0, dt) / tau);
}

/**
 * Tracks rolling frame times and steps down when the page stays slow (PRD 8.3).
 * level 0: normal. 1: smoothing and trails dropped. 2: custom cursor off, native restored.
 * Monotonic: once stepped down it stays down for the life of the instance.
 */
export function createFrameMonitor({ threshold = 33, windowMs = 500, gapMs = 250 } = {}) {
  let level = 0;
  let total = 0;
  let count = 0;
  return {
    get level() {
      return level;
    },
    reset() {
      total = 0;
      count = 0;
    },
    /** Feed one frame delta (ms). Returns the level after this frame. */
    push(dt) {
      if (level >= 2) return level;
      if (!(dt > 0) || dt > gapMs) {
        // Not a frame time: the loop was idle, the tab was hidden, or the clock jumped.
        total = 0;
        count = 0;
        return level;
      }
      total += dt;
      count++;
      if (total >= windowMs) {
        if (total / count > threshold) level++;
        total = 0;
        count = 0;
      }
      return level;
    },
  };
}
