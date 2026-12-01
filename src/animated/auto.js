// Script-tag entry for the Animated set, for sites without a bundler:
//
//   <script type="module" src="/cursor/auto.js" data-cursor-library
//           data-family="dot-ring" data-variant="dark" data-accent="#2F6BFF"
//           data-scope="#hero" data-mode="replace"></script>
//
// It honours a remembered "use default cursor" choice, then calls loadCursor, so touch devices
// and blocked settings download nothing beyond this file and the loader. Brand family:
// data-brand-src, data-brand-hotspot="x,y", data-brand-size, data-brand-hover-src.
// The handle (or null) is available as the `cursor-library:ready` event's detail.

import { applyNativePreference, loadCursor } from './index.js';

function ownScript() {
  const all = document.querySelectorAll('script[data-cursor-library]');
  for (const s of all) if (s.src === import.meta.url) return s;
  return all[0] ?? null;
}

function options(d) {
  const o = {};
  for (const k of ['family', 'variant', 'accent', 'scope', 'mode']) if (d[k]) o[k] = d[k];
  if (d.brandSrc) {
    o.brand = { src: d.brandSrc };
    if (d.brandHoverSrc) o.brand.hoverSrc = d.brandHoverSrc;
    if (d.brandSize) o.brand.size = Number(d.brandSize);
    if (d.brandHotspot) o.brand.hotspot = d.brandHotspot.split(',').map(Number);
  }
  return o;
}

async function start() {
  applyNativePreference();
  const el = ownScript();
  let cursor = null;
  try {
    cursor = await loadCursor(el ? options(el.dataset) : {});
  } catch (err) {
    console.error(err); // a bad option leaves the native cursor in place
  }
  document.dispatchEvent(new CustomEvent('cursor-library:ready', { detail: cursor }));
}

if (typeof document !== 'undefined') {
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start, { once: true });
  else start();
}
