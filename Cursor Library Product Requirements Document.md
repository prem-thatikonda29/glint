# Cursor Library: Product Requirements Document

Status: Draft v0.1. Author: Prem Thatikonda. Date: November 15, 2026. Working title; the product still needs a name.

## 1. Summary

A small, open-source library of website cursors for developers, including developers who work with AI coding agents. It ships in two sets chosen at download: a **Static set** (CSS and SVG only, no JavaScript) and an **Animated set** (a small JavaScript module for cursors that morph, trail or carry labels). Every cursor is drawn once by the author and delivered in three color variants generated from that single drawing.

The library replaces only the normal and hover cursors. Every other state (text selection, zoom, not-allowed, progress, copy, drag and so on) stays native, so users keep the meanings and accessibility settings they already rely on.

The model for polish and delivery is UI SFX (uisfx.com): a tiny library, organized by meaning rather than by effect, installable in one line, with a live demo and a ready-made prompt for coding agents.

## 2. Problem and opportunity

Custom cursors are popular on portfolios, agency sites and marketing pages, but the available options are fragmented. The libraries and galleries found in research (react-animated-cursor, react-cursors, a GitHub custom-cursors gallery, and about 50 to 60 community components on 21st.dev) mostly offer one decorative follower effect, typically a dot with a trailing ring. None found offers a curated, consistently drawn set organized by interaction, a clean split between a zero-JavaScript option and a scripted option, or built-in accessibility and performance safeguards. None was found with agent-ready instructions.

The opportunity is a polished, safe-by-default cursor set that a developer or an AI agent can install in minutes.

## 3. Target users

- **Developers** building portfolios, marketing sites, creative tools and product pages in plain HTML, React or Next.js.
- **Developers using AI coding agents** (Claude Code, Cursor and similar), who want to hand an agent one instruction and have it install and apply the cursors correctly.

Not in scope as audiences: no-code builders such as Webflow and Framer.

## 4. Principles

1. **A custom cursor is a progressive enhancement.** If anything fails, the user falls back to the native cursor. The library should never leave someone without a visible cursor.
2. **Never worse than native.** Respect system accessibility settings and explicit user signals.
3. **Replace little, keep meaning.** Only normal and hover are skinned. Functional states stay with the OS.
4. **Meaning over effect.** Cursors are named by the interaction (hover, label, scroll hint), not by their visual trick.
5. **Small and honest.** Tiny footprint, documented tradeoffs, and a plain statement of where not to use it.
6. **Agent-ready.** Docs, an agent prompt and a skill are first-class deliverables.

## 5. Scope

### 5.1 In scope for phase 1

- About 60 cursor families (52 Static, 8 Animated), each with a normal and a hover version, grouped into packs.
- Three color variants per family (light, dark, accent), generated from the single drawing.
- Static set: generated CSS and SVG, no runtime JavaScript.
- Animated set: a JavaScript module with morphing, ring and dot cursors, directional arrows and labeled pill cursors.
- Delivery as an npm package and as copy-paste files.
- A demo and gallery page, an agent prompt, an `llms.txt` and an agent skill.
- Accessibility and performance safeguards described in sections 8.4 and 8.5.

### 5.2 Out of scope for phase 1

- Skinned versions of functional states (zoom, not-allowed, progress, copy, grab, resize, help, crosshair, text).
- Magnetic pull on buttons and other element behaviors. These belong to a separate component set.
- Trails, particle effects and reveal or spotlight effects beyond a single optional section-scoped spotlight.
- Multiplayer presence cursors (named, colored pointers for collaborators).
- Support for no-code tools.
- Mobile and touch behavior. Touch devices simply get no custom cursor.

## 6. Product structure

The user chooses a set at download by describing what they need, not by technology:

- **Static cursors.** Simple, fast, nothing to run. Cursor changes between normal and hover with no animation. Works everywhere cursor images are supported and keeps working when the page is busy.
- **Animated cursors.** Cursors that grow, morph, show labels or point in directions. Requires JavaScript, adds a small amount of code, switches off on touch devices, and can lag if the host page is slow (the library detects this and steps down).

The picker must state these tradeoffs in plain language. It does not need to use the terms CSS or JS.

## 7. Cursor catalog

Target: about 60 families in phase 1 (raised from 15–20 on November 23, 2026). Each family is drawn once as a normal and a hover version, and three color variants are generated from each drawing, so 52 Static families yield 156 variant sets from 104 drawings.

To keep a large catalog consistent and browsable, Static families are grouped into packs. Each pack shares a look and a hover rule:

| Pack | Families | Hover rule |
|---|---|---|
| Core arrows | 12 | per family (badge, tilt, fill, tail, ticks) |
| Marks | 9 | grows or gains a ring |
| Geometric | 6 | outline around a light inside and an accent core |
| Pixel | 6 | 2 px blocks; grows by whole blocks |
| Sketch | 6 | hand-drawn outline that fills in |
| Playful | 8 | grows or adds a mark |
| Duotone | 5 | accent core that grows |

Animated families (8), each a separate import: morph, dot-ring, elastic (spring ring), squish (stretches with motion), blob (elastic hover shape), spotlight (section-scoped glow), arrow-chip (arrow with a label chip beside it) and brand (the site's own image).

The current Static artwork is a generated draft (`art/_tools/draw_families.py`) for the author to review, redraw or replace.

The list below is a candidate catalog for the author to edit. All artwork is original; generic shapes (circles, arrows, stars) are fair game, but no site’s specific artwork or any trademarked cursor is to be copied.

### Static set candidates (drawn by the author)

- Bold arrow: heavy rounded geometry, strong keyline
- Line arrow: thin single-stroke outline
- Hollow arrow
- Soft arrow: rounded corners, friendly
- Pixel arrow
- Sketch arrow: hand-drawn feel
- Small dot that becomes a larger dot on hover
- Hollow circle that fills on hover
- Plus mark
- Star or asterisk
- Design-tool-style arrow (an original arrow in the general style of design-tool pointers)
- Paper-plane or triangle pointer
- Diamond

### Animated set candidates (mostly defined by code, less drawing)

- Dot-to-ring morph (idle to hover)
- Single trailing ring
- Dot plus ring as two parts
- Pill label cursor with text such as View, Drag, Play, Open, Close, Next, Back
- Directional arrows for scroll and carousel hints
- Arrow with a label chip
- Section-scoped spotlight (optional)
- Brand slot where a site supplies its own SVG

## 8. Requirements

### 8.1 Applying cursors

- **Default target is `html`**, so the cursor applies site-wide unless scoped. (`html` rather than `body`: `body` leaves its default margin, the space below short content and the overscroll area on the native cursor, so the pointer flips shape at meaningless edges. Accessibility exposure is the same either way.) Site-wide by default is a deliberate choice. It increases adoption, but it is the pattern most criticized for accessibility harm, so the safeguards in 8.4 are mandatory.
- **Scoping:** an option accepts an element id or selector to apply the cursor to one section only. The agent prompt and skill must surface this option.
- **Opt-outs:** `data-cursor="native"` on any element restores the native cursor there, and a global disable call turns the library off at runtime.
- **Opt-ins for custom clickable elements:** `data-cursor="hover"` marks an element (for example a div with a click handler) as a hover target.
- **Labels (animated set):** `data-cursor-label="Open"` shows a pill label on that element.

### 8.2 Static set: CSS rules

These rules come from tests in the Cursor Lab (see section 11).

- Apply the normal cursor on the root (`html` or the chosen scope). It is inherited by paragraphs, divs and `contenteditable` areas.
- **Never use a universal `*` selector or `!important`.** Tests showed this overrides the text cursor on inputs and every other state.
- Text inputs and textareas keep their native I-beam, because browsers set it explicitly.
- Over ordinary text and `contenteditable` areas the I-beam is replaced by the custom normal cursor. This is an accepted tradeoff and must be documented.
- Controls that browsers set to the default arrow (`select`, checkboxes, radios, submit and button inputs, `label`) do not inherit the custom cursor, so the stylesheet must name them explicitly and give them the hover cursor.
- Hover cursor targets: `a[href]`, `button:not(:disabled)`, `[role=button]:not([aria-disabled=true])`, `summary`, enabled form controls listed above, and `[data-cursor=hover]`.
- Use normal specificity, not zero-specificity `:where()` selectors. Tests showed that zero-specificity rules lose to common site resets such as `button { cursor: pointer }`.
- **Disabled elements are excluded** so a site’s `not-allowed` or default cursor on disabled controls survives.
- Every cursor declaration ends with a fallback keyword (`default` for normal, `pointer` for hover). Per MDN, a keyword fallback is mandatory after a url cursor.
- Wrap the rules in a media query: `(hover: hover) and (pointer: fine) and (forced-colors: none) and (prefers-contrast: no-preference)`.
- SVGs must carry explicit width and height. Tests showed an SVG with only a viewBox is ignored. Keep cursors at 32 by 32 pixels or smaller; browsers commonly ignore images above 128 by 128, and tests confirmed 160 pixels is ignored.
- Hotspot coordinates are set per cursor and tested.
- Because url cursors cannot read CSS variables, color variants and scoped selectors are produced at generation time by the CLI or download page, not by the browser.

### 8.3 Animated set: JavaScript behavior

- Illustrative API: `createCursor({ family, variant, scope, mode })`, with `.disable()`, `.enable()` and `.destroy()`.
- **Modes:** *replace* (hide the native cursor and draw the custom one) and *enhance* (keep the native cursor and add the custom element). The default mode is an open decision (section 13).
- **States:** idle, hover, label, and directional arrow.
- **Auto-yield:** on pointer movement, read the computed `cursor` of the element under the pointer. If it is anything other than `auto`, `default` or `pointer`, hide the custom cursor and show the native one. `pointer` is treated as hover. Known limit: over plain text the computed value is `auto`, so text cannot be detected; the custom cursor shows there in replace mode.
- **Safety nets in replace mode:** hide the native cursor only after the first real `pointermove`; restore it on pointer leave, on window leave, on any error, in iframes, and when the frame-time monitor steps down.
- **Frame-time monitor:** track rolling frame times. If frames stay slow (target threshold around 33 ms, to be tuned) for a short window, first drop smoothing and trails, then if still slow, hide the custom cursor and restore the native one.
- **Auto-disable** under `(hover: none)`, `(pointer: coarse)`, `forced-colors: active`, `prefers-contrast: more` and `prefers-reduced-motion: reduce` (the last may instead snap the cursor to the pointer with no easing).
- **Conditional loading:** the module is imported dynamically only after the media query for a fine hover-capable pointer passes, so touch users download nothing.
- Color variants are generated at runtime.

### 8.4 Accessibility requirements

- Respect the auto-disable conditions in 8.2 and 8.3.
- Every cursor has a visible keyline so it stays visible on light and dark backgrounds.
- The hotspot must match the visible tip exactly.
- The custom element is `aria-hidden`, `pointer-events: none` and never focusable.
- Never convey information only through the cursor. Anything it signals must also appear on the page.
- Never replace or hide keyboard focus indicators. Hide the custom cursor while the user is navigating by keyboard.
- Provide an off switch for sites to expose to users, and document a pattern for a “use default cursor” toggle that remembers the choice.
- The documentation includes a **where not to use** section: checkout, forms-heavy flows, dashboards, admin tools, health, government and education, and anywhere the cursor itself is part of a task.
- Document the known limit: in replace mode the web cannot read the user’s OS pointer size or color, so those settings may not carry over.

### 8.5 Performance requirements

- Static set: zero JavaScript bytes and no runtime cost.
- Animated set, own cost: one shared `requestAnimationFrame` loop that runs only while the pointer moves and pauses when the tab is hidden; position written with `transform` only; passive listeners; delegated hover detection via `closest('[data-cursor]')`; no layout reads inside the frame loop; no per-move state updates in React.
- Avoid `mix-blend-mode`, `backdrop-filter` and animated shadows on the cursor element.
- Frame-rate-independent easing.
- Clean teardown, safe under React StrictMode double mounting, a guard against duplicate instances, scoped class names, and no `stopPropagation`.
- Targets to validate by measurement, not assumed: roughly 1 to 5 KB gzipped for the Animated module, and under about 0.5 ms of scripting per frame.
- Each cursor is a separate import so a site takes only what it uses.

### 8.6 Delivery

- **npm package** with separate entry points for the Static generator and the Animated module. The Static generator outputs plain CSS and SVG files with no runtime dependency; the Animated module ships runtime code and belongs in regular dependencies.
- **Copy-paste files** as an alternative, including pre-generated CSS for common choices.
- **Download page** where a user picks a set, families, variant colors and optional scope, then receives generated files or an install command.
- SSR-safe code (no access to `window` at import time), working in plain HTML, React and Next.js. Other frameworks are post-phase-1.
- Licensing: code under MIT. The asset license is an open decision (section 13).

### 8.7 Agent support

- A copy-paste agent prompt, `llms.txt`, and an agent skill (SKILL.md).
- The skill asks for the site type in one line before installing. For checkout, form-heavy, dashboard or admin areas it scopes the cursor to a marketing section or skips it. It always includes the scope option, applies the safeguards, and never uses `*` or `!important`.

### 8.8 Documentation and demo

- Gallery page showing every family with live preview on light and dark sample pages, with accent color picker, a copy-snippet button and the plain-language choice between sets.
- Short guides for plain HTML, React and Next.js, scoping to a section, and the opt-out attributes.
- A visible “where not to use” and accessibility section.

### 8.9 Art production specification

- Author draws each family once as a normal and a hover SVG on a 32 by 32 viewBox with explicit width and height.
- Drawings use named color tokens (fill, keyline, accent) so variants can be generated by substitution: **light** (dark fill, light keyline), **dark** (light fill, dark keyline) and **accent** (accent fill with a contrasting keyline).
- Keyline of at least 2 px for visibility on any background; consistent stroke weights and corner treatment within a family.
- File naming: `family-state.svg`, for example `bold-arrow-normal.svg` and `bold-arrow-hover.svg`, with a metadata entry for each hotspot.
- A one-page style guide covering grid, stroke weights and hotspot placement, so the whole set feels consistent.

## 9. Non-functional requirements

- **Browsers:** latest Chrome, Edge, Safari and Firefox. Verification status is in section 11.
- **Privacy:** no tracking, no network requests, no cookies.
- **Reliability:** graceful degradation at every step; a failure must leave the native cursor visible.
- **Maintainability:** cursors defined as data (name, SVGs, hotspot, tokens) so adding a family does not require code changes.

## 10. Success criteria for phase 1

Quality criteria (firm):

- Passes the test matrix in section 12 on Chrome, Safari and Firefox, and on macOS and Windows.
- No known case where a user is left without a visible cursor.
- Static set adds no JavaScript. Animated module stays within the size and frame-cost targets once measured.
- About 60 families shipped (Static with three variants each).

Adoption criteria (to be set by the author): for example npm installs, demo-page visits and repository stars after a chosen period.

## 11. Research and test findings to date

**Verified in the Cursor Lab (macOS, Chrome 157, pointer size at 250 percent):**

- Native SVG cursors at 32, 64 and 128 px, a PNG, and an `image-set` cursor all scaled with the OS pointer size.
- An SVG at 160 px was ignored, and so was an SVG with no width and height; both fell back to the keyword cursor.
- A JavaScript follower stayed smooth at 0 to 8 ms of added work per frame and became scrubby at 35 to 40 ms (average frame about 39 ms, p95 about 50 ms), while the native cursor was unaffected.
- Cascade tests (real Chrome on macOS, plus headless Chromium on Linux): text inputs and textareas keep the I-beam under a body-level cursor; `contenteditable` and plain text lose it; `select`, checkboxes, submit inputs and labels stay on the default arrow; links keep the native hand; a universal `!important` rule overrides every cursor; zero-specificity hover rules lose to site resets; normal-specificity rules with `:not(:disabled)` work and keep disabled states.

**Verified with the Static generator's cascade test page (`test/browser/cascade.html`):** Chrome 156 on macOS passes all 33 checks with `html` as the root; Safari on macOS passed the earlier 31-check `body` version (author's run).

**Not yet verified:** Firefox cascade behavior, Safari with the `html` root, Windows behavior (an older Firefox report said custom cursors did not scale with the Windows pointer size setting), whether SVG cursors scale on Windows in current browsers, and whether `contenteditable` and other UA defaults differ outside Chromium.

**Background:** the case against custom cursors (Eric Bailey, 2021) centers on low vision and loss of the user’s OS cursor settings, digital literacy, and payload. This PRD answers those with scoped defaults, auto-disable, native fallbacks and functional states left to the OS, and it states plainly the one concern it cannot fully remove in replace mode.

## 12. Test plan

- Operating systems and settings: Windows pointer size at 3 to 4 times and macOS pointer size slider; high contrast mode; reduced motion.
- Input: keyboard-only navigation; a screen magnifier; a touch device; text inputs; iframes; window edges; multiple monitors; browser zoom at 200 percent.
- Load: 4 times CPU throttling and the Cursor Lab busy-work slider.
- Review: real-user checks with a screen magnifier, a large pointer and someone unfamiliar with the cursor metaphor, before release.

## 13. Open decisions

1. ~~**Default mode for the Animated set.**~~ Decided: replace (see decision log). Enhance stays available as an option.
2. **Asset license:** for example CC0 or MIT for the drawings.
3. **Product name.**
4. **Whether the download page is part of phase 1** or the first release ships npm and copy-paste files only.
5. **Scope of the React wrapper:** a thin provider or a full set of components.
6. **Whether to offer an opt-in to keep the I-beam** over ordinary text.
7. **Final catalog:** which of the candidate families in section 7 are drawn first.

## 14. Risks

- **Accessibility harm from a site-wide default.** Mitigation: mandatory safeguards, auto-disable, native fallbacks, documented where-not-to-use guidance, and an agent skill that asks about the site type.
- **Art is the bottleneck.** Mitigation: parametric colour tokens so one drawing yields three variants; start with a small number of families and expand.
- **Inconsistent behaviour across browsers.** Mitigation: finish Firefox, Safari and Windows testing before release and mark verified status in the docs.
- **Follower lag on slow pages.** Mitigation: Static set as the default recommendation, the frame-time monitor, and conditional loading.
- **Conflicts with a host site’s CSS.** Mitigation: normal-specificity selectors that exclude disabled elements, an opt-out attribute, and scoped usage.
- **Perception as decoration.** Mitigation: position the library around interaction meaning, show the guidance on where not to use it, and organise the large catalog into packs with a filterable gallery so it reads as a system, not a pile of effects.

## 15. Delivery order

1. Done: research, Cursor Lab tests, scope decisions.
2. Art style guide and the first six families drawn; Static generator producing CSS and SVG with colour variants.
3. Animated module (replace and enhance modes, auto-yield, monitor, conditional loading) and its first families, including the pill label cursor.
4. Gallery and demo page, docs, agent prompt, `llms.txt` and skill.
5. Remaining families to reach about 60; Firefox, Safari and Windows verification; real-user checks.
6. Release and a short write-up of what the library does and where not to use it.

## 16. Decision log

- Only normal and hover are skinned; all other states stay native.
- Magnetic pull is excluded and treated as a separate component set.
- Two sets, chosen at download by the user’s need.
- Default application on `html` (changed from `body`, November 23, 2026, so the whole window is covered), with a scope option documented in the agent prompt and skill.
- Animated set defaults to replace mode (November 23, 2026); enhance is an option. Replace mode ships with every safety net in 8.3.
- Loss of the I-beam over ordinary text is accepted.
- Labeled pill cursors are in the Animated set.
- Three colour variants are generated from one drawing.
- The author draws the cursors. (Draft art for all 52 Static families was generated to the style guide; the author reviews it.)
- Catalog target raised to about 60 families, organised into packs (November 23, 2026).
- Delivered as an `npm` package plus copy-paste files, for developers and agent-using developers.
