// Entry point for the Animated set. Tiny on purpose: the cursor runtime and the chosen
// family are only downloaded after a fine, hover-capable pointer is confirmed (PRD 8.3),
// so touch devices fetch nothing, and each family is its own small file (PRD 8.5).
// Safe to import during SSR.
//
//   import { loadCursor } from 'cursor-library/animated';
//   const cursor = await loadCursor({ family: 'dot-ring', variant: 'dark' });   // null on touch
//   cursor?.destroy();

export { applyNativePreference, getNativePreference, setNativePreference } from './preference.js';

const FINE = '(hover: hover) and (pointer: fine)';
const BLOCKED = '(forced-colors: active), (prefers-contrast: more)';

// Literal import paths so bundlers split each family into its own chunk.
const FAMILY_LOADERS = {
  morph: () => import('./families/morph.js'),
  'dot-ring': () => import('./families/dot-ring.js'),
  elastic: () => import('./families/elastic.js'),
  squish: () => import('./families/squish.js'),
  blob: () => import('./families/blob.js'),
  spotlight: () => import('./families/spotlight.js'),
  'arrow-chip': () => import('./families/arrow-chip.js'),
  brand: () => import('./families/brand.js'),
};

export const FAMILY_NAMES = Object.freeze(Object.keys(FAMILY_LOADERS));

export function canUseCursor() {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false;
  return window.matchMedia(FINE).matches && !window.matchMedia(BLOCKED).matches;
}

/**
 * Resolves to a cursor handle, or null when the device or settings rule it out.
 * `family` may be a name from FAMILY_NAMES or a family definition object.
 */
export async function loadCursor(options = {}) {
  const family = options.family ?? 'morph';
  if (typeof family === 'string' && !FAMILY_LOADERS[family]) {
    throw new Error(`[cursor-library] unknown family "${family}". Use one of: ${FAMILY_NAMES.join(', ')}.`);
  }
  if (!canUseCursor()) return null;
  const [{ createCursor }, def] = await Promise.all([
    import('./cursor.js'),
    typeof family === 'string' ? FAMILY_LOADERS[family]().then((m) => m.default) : family,
  ]);
  return createCursor({ ...options, family: def });
}
