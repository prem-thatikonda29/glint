// Live previews. Static: the generated CSS, scoped to a preview element. Animated: a real cursor
// from the library, scoped to a preview element; only one runs at a time.
import { canUseCursor, loadCursor } from 'glint-cursors/animated';
import { generateFromFamily } from 'glint-cursors/static/browser';
import { createPreviewController } from './preview-controller.js';

/** Writes scoped Static CSS for `entry` into a <style> element. Throws on invalid options. */
export function staticPreviewCss(entry, { variant = 'light', accent, scopeSelector }) {
  return generateFromFamily(entry, { variant, accent, scope: scopeSelector, output: 'inline' }).css;
}

const controller = createPreviewController(loadCursor);
export const PREVIEW_FRAME_MONITOR = Object.freeze({ threshold: 100, windowMs: 2000 });

export const animatedPreviewSupported = () => canUseCursor();

/** Starts an Animated cursor scoped to `el`, stopping any other preview first. */
export async function startAnimated(el, options, initialEvent) {
  // Preview cards should tolerate low-refresh displays and brief page load jank.
  let point = initialEvent && { x: initialEvent.clientX, y: initialEvent.clientY, pointerType: initialEvent.pointerType };
  const track = (event) => { point = { x: event.clientX, y: event.clientY, pointerType: event.pointerType }; };
  if (initialEvent) el.addEventListener('pointermove', track);
  try {
    const cursor = await controller.start(el, { frameMonitor: PREVIEW_FRAME_MONITOR, ...options });
    if (cursor && point && el.matches(':hover')) {
      const target = document.elementFromPoint(point.x, point.y);
      if (target && el.contains(target)) {
        target.dispatchEvent(new PointerEvent('pointermove', { bubbles: true, pointerType: point.pointerType, clientX: point.x, clientY: point.y }));
      }
    }
    return cursor;
  } finally {
    if (initialEvent) el.removeEventListener('pointermove', track);
  }
}

export function stopAnimated(el) {
  controller.stop(el);
}
