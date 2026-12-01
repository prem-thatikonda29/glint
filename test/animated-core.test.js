import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  HOVER_SELECTOR,
  classify,
  createFrameMonitor,
  parseDirection,
  sanitizeLabel,
  smoothing,
} from '../src/animated/core.js';

test('auto-yield: anything but auto, default or pointer shows the native cursor', () => {
  for (const cursor of ['text', 'zoom-in', 'not-allowed', 'wait', 'progress', 'grab', 'none', 'help', 'url("x.svg"), auto']) {
    assert.equal(classify({ cursor }), 'yield', cursor);
  }
  assert.equal(classify({ cursor: 'auto' }), 'idle');
  assert.equal(classify({ cursor: 'default' }), 'idle');
  assert.equal(classify({ cursor: 'pointer' }), 'hover', 'pointer is treated as hover');
});

test('state priority: native region > yield > direction > label > hover > idle', () => {
  assert.equal(classify({ cursor: 'pointer', inNative: true }), 'yield');
  assert.equal(classify({ cursor: 'text', label: 'Open' }), 'yield');
  assert.equal(classify({ cursor: 'pointer', label: 'Open', direction: 'left' }), 'direction');
  assert.equal(classify({ cursor: 'default', label: 'Open', isHoverTarget: true }), 'label');
  assert.equal(classify({ cursor: 'default', isHoverTarget: true }), 'hover');
});

test('labels are cleaned and capped; directions are validated', () => {
  assert.equal(sanitizeLabel('  View   project '), 'View project');
  assert.equal(sanitizeLabel(''), null);
  assert.equal(sanitizeLabel(null), null);
  assert.equal(sanitizeLabel('x'.repeat(40)).length, 24);
  assert.equal(parseDirection(' Left '), 'left');
  assert.equal(parseDirection('sideways'), null);
});

test('smoothing is frame-rate independent', () => {
  // Two 8 ms frames must cover the same distance as one 16 ms frame.
  const tau = 80;
  const one = smoothing(16, tau);
  const a = smoothing(8, tau);
  const two = a + (1 - a) * a;
  assert.ok(Math.abs(one - two) < 1e-12);
  assert.equal(smoothing(16, 0), 1, 'tau 0 snaps');
  assert.equal(smoothing(-5, 80), 0);
});

test('frame monitor: stays at level 0 on a healthy page', () => {
  const m = createFrameMonitor();
  for (let i = 0; i < 600; i++) m.push(16.7);
  assert.equal(m.level, 0);
});

test('frame monitor: steps down once per slow window, then stops at 2', () => {
  const m = createFrameMonitor({ threshold: 33, windowMs: 500 });
  for (let i = 0; i < 12; i++) m.push(40); // 480 ms
  assert.equal(m.level, 0);
  m.push(40); // 520 ms window, avg 40 > 33
  assert.equal(m.level, 1, 'first: drop smoothing');
  for (let i = 0; i < 13; i++) m.push(40);
  assert.equal(m.level, 2, 'second: restore native');
  for (let i = 0; i < 100; i++) m.push(16);
  assert.equal(m.level, 2, 'never climbs back');
});

test('frame monitor: idle gaps and hidden tabs are not counted as slow frames', () => {
  const m = createFrameMonitor();
  for (let i = 0; i < 50; i++) {
    m.push(16);
    m.push(2000); // pointer stopped / tab hidden
  }
  assert.equal(m.level, 0);
  for (let i = 0; i < 10; i++) m.push(40);
  m.push(300); // a gap resets the window
  for (let i = 0; i < 5; i++) m.push(40);
  assert.equal(m.level, 0);
});

test('hover selector matches the Static set and skips disabled controls', () => {
  assert.match(HOVER_SELECTOR, /button:not\(:disabled\)/);
  assert.match(HOVER_SELECTOR, /\[data-cursor="hover"\]/);
});

test('importing the module in Node (SSR) never touches window', async () => {
  assert.equal(typeof globalThis.window, 'undefined');
  const loader = await import('../src/animated/index.js');
  assert.equal(loader.canUseCursor(), false);
  assert.equal(await loader.loadCursor({}), null, 'touch / server: nothing loads');
  assert.deepEqual([...loader.FAMILY_NAMES].sort(), ['arrow-chip', 'blob', 'brand', 'dot-ring', 'elastic', 'morph', 'spotlight', 'squish']);
  await assert.rejects(loader.loadCursor({ family: 'nope' }), /unknown family "nope"/);
  for (const name of loader.FAMILY_NAMES) {
    const def = (await import(`../src/animated/families/${name}.js`)).default;
    assert.equal(def.name, name, `${name}: name matches file`);
    assert.equal(typeof def.css, 'string');
    assert.ok(def.css.includes(`.cl-${name}`) || name === 'spotlight', `${name}: CSS is scoped to its own class`);
    assert.doesNotMatch(def.css, /mix-blend-mode|backdrop-filter/, `${name}: no costly effects (PRD 8.5)`);
  }
  const { createCursor } = await import('../src/animated/cursor.js');
  const inert = createCursor();
  assert.equal(inert.state, 'off');
  inert.enable();
  inert.disable();
  inert.destroy();
});
