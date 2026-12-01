---
title: Getting started
description: Pick a set, pick a cursor, and install it in a couple of minutes.
group: Start
order: 1
---

{{name}} provides custom **normal** and **hover** cursors. Text inputs and textareas keep their I-beam, and disabled controls are excluded from the standard hover rules. Existing CSS can affect the result; test custom cursor states on your site.

## 1. Choose a set

You choose by what you need, not by technology.

| | Static | Animated |
|---|---|---|
| What it does | Changes between normal and hover, with no animation | Grows, morphs, trails, shows labels like "View", or arrows for carousels |
| What it adds | One CSS file and two images (or one CSS file with images inlined) | A loader plus a runtime and selected family on supported pointers |
| When the page is busy | Keeps working; the browser draws it | Steps down by itself, and hands back to the native cursor if it must |
| Touch screens | Native cursor | The loader runs, but does not fetch the runtime or family when the primary pointer cannot hover |

**Start with Static** unless you want motion, labels or arrows.

## 2. Choose a cursor

Browse the [gallery](/cursors/), hover a card to try it, and open the one you like. On its page you can:

- pick a **variant**: *light* (dark fill, for light pages), *dark* (light fill, for dark pages) or *accent* (your brand colour, checked for contrast);
- set a **scope**, so the cursor stays in one section such as `#hero` (see [Scoping](/docs/scoping/));
- **download a zip** with everything you need, or copy an install command;
- **copy an agent prompt** for Claude Code, Cursor or another coding agent.

## 3. Install

The npm package is not published yet. Until it is, use a gallery download or install the package from a local copy.

- Static: [plain HTML](/docs/static-html/), [React](/docs/static-react/), [Next.js](/docs/static-nextjs/)
- Animated: [plain HTML](/docs/animated-html/), [React](/docs/animated-react/), [Next.js](/docs/animated-nextjs/)

## Before you ship

Read [Accessibility and where not to use](/docs/accessibility/). Keep custom cursors out of checkout, forms, dashboards and admin tools, and consider offering a ["Use default cursor" toggle](/docs/toggle/).
