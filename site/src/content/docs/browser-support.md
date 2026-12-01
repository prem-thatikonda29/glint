---
title: Browser support
description: What has been verified, and what hasn't yet.
group: Reference
order: 2
---

Targets: the latest Chrome, Edge, Safari and Firefox, on macOS and Windows. Devices whose primary pointer is not fine and hover-capable get the native cursor by design. Targets are not the same as verified support.

## Verified

- **Chrome on macOS** (Chrome 156–157): the Static cascade test page passes all 33 checks with `html` as the root. SVG cursors at 32, 64 and 128 px, PNGs and `image-set` cursors scaled with the macOS pointer size (tested at 250%).
- Text inputs and textareas keep the I-beam under a root-level cursor; `select`, checkboxes, submit inputs and labels need explicit rules (the generator includes them); links keep the native hand unless targeted; a universal `!important` rule overrides every cursor (so the library never uses one); zero-specificity hover rules lose to site resets (so the library uses normal specificity).
- In that Chrome test, an SVG at 160 px, or one with no `width` and `height`, was ignored in favour of the fallback keyword. Built-in Static cursor SVGs are 32 × 32 with explicit dimensions.
- **Safari on macOS** passed the earlier 31-check version of the cascade test (with `body` as the root).

## Not yet verified

- Firefox cascade behaviour.
- Safari with the `html` root.
- Windows: whether SVG cursors scale with the Windows pointer size setting (an older report said Firefox didn't), and high-contrast behaviour in practice.
- Whether `contenteditable` and other built-in cursor defaults differ outside Chromium.

## Test it yourself

The repository has two self-scoring pages: `test/browser/cascade.html` (Static rules) and `test/browser/animated.html` (Animated runtime). Run `npm run serve`, then open `http://127.0.0.1:4173/test/browser/cascade.html` or `http://127.0.0.1:4173/test/browser/animated.html` in the browser you want to check.
