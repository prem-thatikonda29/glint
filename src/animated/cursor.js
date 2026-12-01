// Animated set runtime (PRD 8.3–8.5). Load it through ./index.js so touch devices never download it.
//
//   import dotRing from './families/dot-ring.js';
//   const cursor = createCursor({ family: dotRing, variant: 'dark', scope: '#hero' });
//   cursor.disable(); cursor.enable(); cursor.destroy();
//
// Markup hooks: data-cursor="hover" | "native", data-cursor-label="Open",
// data-cursor-direction="left|right|up|down".

import { DEFAULT_ACCENT, variantColors } from '../static/tokens.js';
import { HOVER_SELECTOR, classify, createFrameMonitor, parseDirection, sanitizeLabel, smoothing } from './core.js';
import morph from './families/morph.js';

export const MODES = Object.freeze(['replace', 'enhance']);

const REGISTRY = Symbol.for('cursor-library.active');
const TAG = '[cursor-library] ';
const HIDE_ATTR = 'data-cl-hide';
const HIDE_CLASS = 'cl-hide-native';
const NATIVE_ZONE = ':where([data-cursor="native"],[data-cursor="native"] *)';
const TEXT_ENTRY =
  'input:not([type=checkbox],[type=radio],[type=submit],[type=button],[type=reset],[type=image],[type=range],[type=color],[type=file]),textarea';

// Replace mode hides the native cursor across the whole scope in advance, so it never flashes
// when the pointer crosses onto a new element (the browser updates the system cursor on every
// raw mouse move, but pointermove reaches JS only once per frame).
// - Base rule has zero specificity: any site rule that sets a cursor (zoom-in, wait, not-allowed,
//   grab…) still wins, and auto-yield then sees it and hands over to the native cursor.
// - Hover targets get normal specificity so common resets like button{cursor:pointer} don't
//   leave a native hand showing; disabled controls are excluded, as in the Static set.
// - data-cursor="native" regions get the browser default (auto); controls with their own
//   browser cursor (links, buttons, fields) and text fields everywhere revert to it.
//   (Not revert for everything: cursor is inherited, so revert on a plain element would
//   inherit the hidden value from its parent.)
const IN_SCOPE = `:where(.${HIDE_CLASS},.${HIDE_CLASS} *)`;
const HIDE_CSS =
  `${IN_SCOPE}{cursor:none}` +
  `.${HIDE_CLASS} :is(${HOVER_SELECTOR}):not(${NATIVE_ZONE}){cursor:none}` +
  `${IN_SCOPE}${NATIVE_ZONE}{cursor:auto}` +
  `${IN_SCOPE}:where(${TEXT_ENTRY}),${IN_SCOPE}${NATIVE_ZONE}:where(a[href],area[href],input,textarea,select,button,summary){cursor:revert}`;
const STYLE_ATTR = 'data-cursor-library-style';
const NAME = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const BLOCKING_MEDIA = ['(hover: none)', '(pointer: coarse)', '(forced-colors: active)', '(prefers-contrast: more)'];
const REDUCED_MEDIA = '(prefers-reduced-motion: reduce)';
const MODIFIER_KEYS = new Set(['Shift', 'Control', 'Alt', 'Meta', 'CapsLock', 'Fn']);
const RING_TAU = 70; // ms
const MOVE_TAIL = 150; // ms the frame loop keeps running after the last pointer move

const ARROW_SVG =
  '<svg class="cl-arrow" viewBox="0 0 20 20" aria-hidden="true"><path d="M4 10h11M10 5l5 5-5 5" fill="none" ' +
  'stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>';

// Notes on CSS (kept out of the string so they don't ship):
// - .cl-root.cl-label / .cl-root.cl-direction outrank each family's idle size, so the pill and
//   arrow always fit.
// - Text and arrow stay in the box (clipped by overflow:hidden, invisible by opacity) instead of
//   display:none, which can't transition. They fade in once the box has nearly grown and vanish
//   instantly on the way out, so text never spills from a half-grown pill.
const CSS = `
.cl-root{position:fixed;left:0;top:0;width:0;height:0;pointer-events:none;z-index:2147483647;visibility:hidden;contain:layout style;font:600 12px/1 system-ui,-apple-system,"Segoe UI",sans-serif;letter-spacing:.01em}
.cl-root.cl-on{visibility:visible}
.cl-root *{box-sizing:border-box}
.cl-main,.cl-ring{position:absolute;left:0;top:0;border-radius:999px;transform:translate(-50%,-50%)}
.cl-main{display:flex;align-items:center;justify-content:center;overflow:hidden;width:12px;height:12px;background:var(--cl-fill);border:2px solid var(--cl-key);color:var(--cl-key);white-space:nowrap;transition:width .18s,height .18s,background-color .18s,opacity .12s,transform .1s}
.cl-ring{width:36px;height:36px;border:2px solid var(--cl-fill);box-shadow:0 0 0 2px var(--cl-key),inset 0 0 0 2px var(--cl-key);transition:width .18s,height .18s,opacity .12s}
.cl-text,.cl-arrow{opacity:0;transition:opacity .05s}
.cl-root.cl-label .cl-text,.cl-root.cl-direction .cl-arrow{opacity:1;transition:opacity .1s .12s}
.cl-arrow{position:absolute;inset:0;margin:auto;width:20px;height:20px}
.cl-root.cl-label .cl-main{width:auto;height:30px;padding:0 13px;border-radius:999px}
.cl-root.cl-direction .cl-main{width:44px;height:44px;border-radius:999px}
.cl-label .cl-ring,.cl-direction .cl-ring{opacity:0}
.cl-dir-left .cl-arrow{transform:rotate(180deg)}
.cl-dir-up .cl-arrow{transform:rotate(-90deg)}
.cl-dir-down .cl-arrow{transform:rotate(90deg)}
.cl-press .cl-main{transform:translate(-50%,-50%) scale(.86)}
.cl-pointer{position:absolute;left:0;top:0;transition:scale .15s,opacity .12s}
.cl-pointer svg{max-width:none}
.cl-enhance.cl-idle .cl-main,.cl-enhance .cl-pointer{opacity:0}
.cl-calm,.cl-calm *{transition:none!important}
[${HIDE_ATTR}]{cursor:none!important}
${HIDE_CSS}
`;

function inertHandle() {
  const noop = () => {};
  return { enable: noop, disable: noop, destroy: noop, setColors: noop, state: 'off', level: 0, mode: 'off' };
}

function resolveFamily(f) {
  if (f == null || f === 'morph') return morph;
  if (typeof f === 'string') {
    throw new Error(TAG + `family "${f}" isn't loaded: use loadCursor(), or pass the default export of families/${f}.js`);
  }
  if (typeof f !== 'object' || !NAME.test(f.name ?? '') || typeof f.css !== 'string') {
    throw new Error(TAG + 'a family needs a kebab-case name and css.');
  }
  return f;
}

function addStyle(key, css) {
  if (document.querySelector(`style[${STYLE_ATTR}="${key}"]`)) return;
  const style = document.createElement('style');
  style.setAttribute(STYLE_ATTR, key);
  style.textContent = css;
  document.head.appendChild(style);
}

function resolveScope(scope) {
  if (!scope) return document.documentElement;
  if (typeof scope === 'string') {
    const el = document.querySelector(scope);
    if (!el) throw new Error(TAG + `scope "${scope}" matched no element.`);
    return el;
  }
  if (scope.nodeType === 1) return scope;
  throw new Error(TAG + 'scope must be a selector or an element.');
}

function isEmbedded() {
  try {
    return window.self !== window.top;
  } catch {
    return true; // cross-origin parent
  }
}

/**
 * @param {object} [options]
 * @param {object|'morph'} [options.family=morph] a family definition from ./families/ (morph is built in).
 *   Families may add hooks via behaviour(options) → { pointer(), trail(t, dt), frame(f), state(next, main) }.
 *   Extra options (e.g. options.brand) are passed to the family.
 * @param {'light'|'dark'|'accent'} [options.variant='light']
 * @param {string} [options.accent]
 * @param {string|Element} [options.scope] defaults to the whole page
 * @param {'replace'|'enhance'} [options.mode='replace']
 * @param {{threshold?: number, windowMs?: number, gapMs?: number}} [options.frameMonitor]
 *   slow-page step-down tuning; defaults 33 ms average over 500 ms, gaps over 250 ms ignored
 */
export function createCursor(options = {}) {
  if (typeof window === 'undefined' || typeof document === 'undefined') return inertHandle();

  const existing = globalThis[REGISTRY];
  if (existing) {
    console.warn(TAG + 'already active; returning it. destroy() it first to replace it.');
    return existing;
  }

  const def = resolveFamily(options.family);
  const hooks = def.behaviour ? def.behaviour(options) : {}; // validates family options before anything mounts
  const requestedMode = options.mode ?? 'replace';
  if (!MODES.includes(requestedMode)) throw new Error(TAG + `unknown mode "${requestedMode}". Use: replace, enhance.`);
  // Inside an iframe the parent can't see our pointer state, so never hide the native cursor there.
  const mode = requestedMode === 'replace' && isEmbedded() ? 'enhance' : requestedMode;
  let colors = variantColors(options.variant ?? 'light', options.accent ?? DEFAULT_ACCENT);
  const scopeOption = options.scope;

  // ---- state ----
  let scopeEl = null;
  let root = null;
  let main = null;
  let text = null;
  let trail = null; // ring or glow that follows the pointer
  let pointerEl = null; // a family's own pointer (arrow, brand image)
  let enabled = false;
  let failed = false;
  let allowed = true;
  let reduced = false;
  let started = false; // true after the first real pointermove
  let state = 'off';
  let x = 0;
  let y = 0;
  const T = { x: 0, y: 0, rx: 0, ry: 0, vx: 0, vy: 0 }; // trail state shared with a family's trail hook
  const F = { main: null, x: 0, y: 0, dt: 0, calm: false, idle: false }; // reused per frame for the frame hook
  let raf = 0;
  let lastFrame = 0;
  let lastMove = 0;
  let target = null; // element under the pointer
  let marked = null; // element whose native cursor we hid
  let lastScrollCheck = 0;
  // Tunable (PRD 8.3: threshold "around 33 ms, to be tuned"): { threshold, windowMs, gapMs }.
  const monitor = createFrameMonitor(options.frameMonitor);
  const mediaLists = [];
  const listeners = [];
  let observer = null;

  // ---- helpers ----
  function unmark() {
    if (marked) {
      marked.removeAttribute(HIDE_ATTR);
      marked = null;
    }
  }

  function mark(el) {
    if (marked === el) return;
    unmark();
    el.setAttribute(HIDE_ATTR, '');
    marked = el;
  }

  function setState(next, extra = {}) {
    state = next;
    if (!root) return;
    const visible = next === 'idle' || next === 'hover' || next === 'label' || next === 'direction';
    root.className = [
      'cl-root',
      `cl-${def.name}`,
      `cl-${mode}`,
      visible ? 'cl-on' : '',
      visible ? `cl-${next}` : '',
      extra.direction ? `cl-dir-${extra.direction}` : '',
      reduced || monitor.level >= 1 ? 'cl-calm' : '',
    ]
      .filter(Boolean)
      .join(' ');
    if (next === 'label') text.textContent = extra.label;
    hooks.state?.(next, main);
    // Keep the native cursor hidden across the scope while we're in charge of the pointer;
    // give it back whenever we step aside (window left, keyboard, touch, blocked, slow page, off).
    const own = mode === 'replace' && (visible || next === 'yield' || next === 'outside');
    if (scopeEl && scopeEl.classList.contains(HIDE_CLASS) !== own) scopeEl.classList.toggle(HIDE_CLASS, own);
  }

  /** Hide the custom cursor and give the native one back. */
  function rest(next) {
    unmark();
    target = null;
    setState(next);
  }

  function evaluate(el) {
    unmark(); // read the element's real cursor, not our hidden one
    target = el;
    if (!allowed || monitor.level >= 2) return rest(monitor.level >= 2 ? 'stepped-down' : 'blocked');
    if (!el || el.nodeType !== 1 || !scopeEl.contains(el)) return setState('outside');
    if (el.tagName === 'IFRAME') return setState('yield');
    const labelEl = el.closest('[data-cursor-label]');
    const dirEl = el.closest('[data-cursor-direction]');
    const label = labelEl ? sanitizeLabel(labelEl.getAttribute('data-cursor-label')) : null;
    const direction = dirEl ? parseDirection(dirEl.getAttribute('data-cursor-direction')) : null;
    const cursor = getComputedStyle(el).cursor;
    const next = classify({
      // 'none' here is our own scope-wide hide, so treat it as drawable. (A site's own
      // cursor:none is indistinguishable and gets the custom cursor; documented limit.)
      cursor: cursor === 'none' ? 'auto' : cursor,
      inNative: !!el.closest('[data-cursor="native"]'),
      isHoverTarget: !!el.closest(HOVER_SELECTOR),
      label,
      direction,
    });
    if (next === 'yield') return setState('yield');
    // Only a site rule that explicitly sets auto/default/pointer can still show the native cursor
    // here (e.g. .card{cursor:pointer}); hide it on that one element.
    if (mode === 'replace' && cursor !== 'none') mark(el);
    setState(next, { label, direction });
  }

  function frame(now) {
    raf = 0;
    const measured = lastFrame > 0; // the first frame after idle has no real delta
    const dt = measured ? now - lastFrame : 16;
    lastFrame = now;
    const before = monitor.level;
    const level = measured ? monitor.push(dt) : before;
    if (level !== before) {
      document.dispatchEvent(new CustomEvent('cursorlibrary:stepdown', { detail: { level } }));
      if (level >= 2) return rest('stepped-down');
      evaluate(target); // refresh classes (cl-calm)
    }
    const calm = reduced || level >= 1; // reduced motion or a slow page: no smoothing, trails or stretch
    let moving = false;
    if (trail) {
      T.x = x;
      T.y = y;
      if (calm) {
        T.rx = x;
        T.ry = y;
      } else if (hooks.trail) {
        hooks.trail(T, dt);
      } else {
        const k = smoothing(dt, RING_TAU);
        T.rx += (x - T.rx) * k;
        T.ry += (y - T.ry) * k;
      }
      if (Math.abs(x - T.rx) < 0.1 && Math.abs(y - T.ry) < 0.1 && Math.hypot(T.vx, T.vy) < 10) {
        T.rx = x;
        T.ry = y;
        T.vx = T.vy = 0;
      } else {
        moving = true;
      }
    }
    root.style.transform = `translate3d(${x}px,${y}px,0)`;
    if (trail) {
      trail.style.transform = `translate3d(${(T.rx - x).toFixed(2)}px,${(T.ry - y).toFixed(2)}px,0) translate(-50%,-50%)`;
    }
    if (hooks.frame) {
      F.main = main;
      F.x = x;
      F.y = y;
      F.dt = dt;
      F.calm = calm;
      F.idle = state === 'idle';
      if (hooks.frame(F)) moving = true;
    }
    // Keep running briefly after the last move so frame times are real intervals, not restarts.
    if (moving || now - lastMove < MOVE_TAIL) {
      raf = requestAnimationFrame(safe(frame));
    } else {
      lastFrame = 0; // loop goes idle until the pointer moves again
    }
  }

  function schedule() {
    if (!raf) raf = requestAnimationFrame(safe(frame));
  }

  // ---- event handlers ----
  function onMove(e) {
    if (e.pointerType && e.pointerType !== 'mouse' && e.pointerType !== 'pen') return rest('touch');
    x = e.clientX;
    y = e.clientY;
    lastMove = performance.now();
    if (!started) {
      started = true;
      T.rx = x;
      T.ry = y;
    }
    if (e.target !== target || state === 'keyboard' || state === 'away') evaluate(e.target);
    schedule();
  }

  function onOver(e) {
    // Catches targets a move can skip, e.g. crossing straight into an iframe.
    if (started && e.target !== target && (!e.pointerType || e.pointerType === 'mouse' || e.pointerType === 'pen')) {
      evaluate(e.target);
    }
  }

  function onOut(e) {
    if (!e.relatedTarget) rest('away'); // left the window
  }

  function onKey(e) {
    if (MODIFIER_KEYS.has(e.key)) return;
    if (state !== 'keyboard') rest('keyboard'); // back on the next pointer move
  }

  function onPress(e) {
    if (root && e.button === 0) root.classList.toggle('cl-press', e.type === 'pointerdown');
  }

  function onScroll() {
    // The element under a still pointer changes while scrolling. Throttled; never in the frame loop.
    if (!started || state === 'away' || state === 'keyboard') return;
    const now = performance.now();
    if (now - lastScrollCheck < 100) return;
    lastScrollCheck = now;
    evaluate(document.elementFromPoint(x, y));
  }

  function onVisibility() {
    if (document.hidden) {
      monitor.reset();
      lastFrame = 0;
      rest('away');
    }
  }

  function onMedia() {
    allowed = !mediaLists.slice(0, BLOCKING_MEDIA.length).some((m) => m.matches);
    reduced = mediaLists[BLOCKING_MEDIA.length].matches;
    if (!allowed) rest('blocked');
    else if (started) evaluate(target);
  }

  function failSafe(err) {
    if (failed) return;
    failed = true;
    try {
      teardown();
      root?.remove();
      if (globalThis[REGISTRY] === handle) delete globalThis[REGISTRY];
    } finally {
      console.warn(TAG + 'error; native cursor restored.', err);
    }
  }

  function safe(fn) {
    return (...args) => {
      if (failed) return;
      try {
        fn(...args);
      } catch (err) {
        failSafe(err);
      }
    };
  }

  function listen(target, type, fn, opts = { passive: true, capture: true }) {
    const wrapped = safe(fn);
    target.addEventListener(type, wrapped, opts);
    listeners.push(() => target.removeEventListener(type, wrapped, opts));
  }

  // ---- lifecycle ----
  function mount() {
    addStyle('core', CSS);
    addStyle(def.name, def.css);
    scopeEl = resolveScope(scopeOption);
    root = document.createElement('div');
    root.setAttribute('aria-hidden', 'true');
    root.setAttribute('data-cursor-library', '');
    main = document.createElement('div');
    main.className = 'cl-main';
    text = document.createElement('span');
    text.className = 'cl-text';
    main.appendChild(text);
    main.insertAdjacentHTML('beforeend', ARROW_SVG);
    const parts = def.parts ?? [];
    if (parts.includes('glow')) {
      trail = document.createElement('div');
      trail.className = 'cl-glow';
      root.appendChild(trail); // behind everything else
    }
    const own = hooks.pointer?.();
    if (own) {
      pointerEl = own.el;
      pointerEl.className = 'cl-pointer';
      pointerEl.style.transform = `translate(${-own.hotspot[0]}px,${-own.hotspot[1]}px)`;
      pointerEl.style.transformOrigin = `${own.hotspot[0]}px ${own.hotspot[1]}px`;
      root.appendChild(pointerEl);
    }
    root.appendChild(main);
    if (parts.includes('ring')) {
      trail = document.createElement('div');
      trail.className = 'cl-ring';
      root.appendChild(trail);
    }
    applyColors();
    setState('off');
    document.body.appendChild(root);
  }

  function applyColors() {
    if (!root) return;
    root.style.setProperty('--cl-fill', colors.fill);
    root.style.setProperty('--cl-key', colors.keyline);
    root.style.setProperty('--cl-accent', colors.accent);
  }

  function setup() {
    if (enabled || failed) return;
    enabled = true;
    if (!root) mount();
    for (const q of [...BLOCKING_MEDIA, REDUCED_MEDIA]) {
      const m = window.matchMedia(q);
      const fn = safe(onMedia);
      m.addEventListener('change', fn);
      mediaLists.push(m);
      listeners.push(() => m.removeEventListener('change', fn));
    }
    onMedia();
    listen(window, 'pointermove', onMove);
    listen(document, 'pointerover', onOver);
    listen(document, 'pointerout', onOut);
    listen(window, 'blur', () => rest('away'));
    listen(window, 'keydown', onKey);
    listen(window, 'pointerdown', onPress);
    listen(window, 'pointerup', onPress);
    listen(window, 'scroll', onScroll);
    listen(document, 'visibilitychange', onVisibility);
    // A "use default cursor" switch (data-cursor="native" on <html>) takes effect immediately.
    observer = new MutationObserver(safe(() => started && evaluate(target)));
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ['data-cursor'] });
  }

  function teardown() {
    enabled = false;
    for (const off of listeners.splice(0)) off();
    mediaLists.length = 0;
    observer?.disconnect();
    observer = null;
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
    lastFrame = 0;
    started = false;
    unmark();
    target = null;
    setState('off');
  }

  const handle = {
    enable() {
      if (failed) return;
      if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', () => handle.enable(), { once: true });
        return;
      }
      try {
        setup();
      } catch (err) {
        failSafe(err);
      }
    },
    disable() {
      teardown();
    },
    destroy() {
      teardown();
      root?.remove();
      root = main = text = trail = pointerEl = null;
      if (globalThis[REGISTRY] === handle) delete globalThis[REGISTRY];
      if (!globalThis[REGISTRY]) document.querySelectorAll(`style[${STYLE_ATTR}]`).forEach((s) => s.remove());
    },
    /** Change colours at runtime (e.g. when the site switches theme). */
    setColors(variant, accent = DEFAULT_ACCENT) {
      colors = variantColors(variant, accent);
      applyColors();
    },
    get state() {
      return state;
    },
    get level() {
      return monitor.level;
    },
    get mode() {
      return mode;
    },
  };

  globalThis[REGISTRY] = handle;
  handle.enable();
  return handle;
}
