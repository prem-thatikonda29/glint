// Live previews. Static: the generated CSS, scoped to a preview element. Animated: a real cursor
// from the library, scoped to a preview element; only one runs at a time.
import { canUseCursor, loadCursor } from 'cursor-library/animated';
import { generateFromFamily } from 'cursor-library/static/browser';

/** Writes scoped Static CSS for `entry` into a <style> element. Throws on invalid options. */
export function staticPreviewCss(entry, { variant = 'light', accent, scopeSelector }) {
  return generateFromFamily(entry, { variant, accent, scope: scopeSelector, output: 'inline' }).css;
}

let active = null; // { el, cursor }
let token = 0;

export const animatedPreviewSupported = () => canUseCursor();

/** Starts an Animated cursor scoped to `el`, stopping any other preview first. */
export async function startAnimated(el, options) {
  stopAnimated();
  const mine = ++token;
  let cursor = null;
  try {
    cursor = await loadCursor({ ...options, scope: el });
  } catch (err) {
    console.warn(err);
    return null;
  }
  if (mine !== token) {
    cursor?.destroy();
    return null;
  }
  active = { el, cursor };
  return cursor;
}

export function stopAnimated(el) {
  if (el && active?.el !== el) return;
  token++;
  active?.cursor?.destroy();
  active = null;
}
