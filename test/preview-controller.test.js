import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createPreviewController } from '../site/src/lib/preview-controller.js';
import { PREVIEW_FRAME_MONITOR } from '../site/src/lib/preview.js';
import { createFrameMonitor } from '../src/animated/core.js';

test('preview frame monitoring does not switch off at a low refresh rate', () => {
  const monitor = createFrameMonitor(PREVIEW_FRAME_MONITOR);
  for (let i = 0; i < 100; i++) monitor.push(50);
  assert.equal(monitor.level, 0);
});

test('leaving a preview while its cursor loads cancels and destroys it', async () => {
  let resolve;
  let destroyed = 0;
  const controller = createPreviewController(() => new Promise(r => { resolve = r; }));
  const element = {};
  const start = controller.start(element, {});
  await Promise.resolve();
  controller.stop(element);
  resolve({ destroy() { destroyed++; } });
  assert.equal(await start, null);
  assert.equal(destroyed, 1);
});

test('switching previews waits for the previous load and preserves the new cursor', async () => {
  let resolve;
  let oldDestroyed = 0;
  let newDestroyed = 0;
  const next = { destroy() { newDestroyed++; } };
  let calls = 0;
  const controller = createPreviewController(() => ++calls === 1 ? new Promise(r => { resolve = r; }) : Promise.resolve(next));
  const a = {}, b = {};
  const first = controller.start(a, {});
  await Promise.resolve();
  const second = controller.start(b, {});
  assert.equal(calls, 1);
  resolve({ destroy() { oldDestroyed++; } });
  assert.equal(await first, null);
  assert.equal(await second, next);
  assert.equal(oldDestroyed, 1);
  assert.equal(newDestroyed, 0);
  controller.stop(b);
  assert.equal(newDestroyed, 1);
});
