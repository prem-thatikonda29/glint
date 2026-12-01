// Agent prompts (PRD 8.7). Pure and browser-safe: the site builds the same prompt live from the
// customiser's options that scripts/build-agent.mjs writes into llms.txt and the agent skill.
//
//   import { agentPrompt } from 'cursor-library/agent';
//   const text = agentPrompt(entry, { variant: 'dark', scope: '#hero', via: 'npm' }, product);
//   // entry = one cursor from dist/catalog.json; product = { name, package } from product.json

import { validateScope } from '../static/css.js';
import { DEFAULT_ACCENT, VARIANTS, normalizeHex } from '../static/tokens.js';

export const VIAS = Object.freeze(['npm', 'files']);
export const MODES = Object.freeze(['replace', 'enhance']);

/** Areas the cursor should stay out of (PRD 8.4). */
export const AVOID = Object.freeze([
  'checkout, cart and payment',
  'sign-in, sign-up and other form-heavy flows',
  'dashboards and admin tools',
  'health, government and education services',
  'anywhere the cursor itself is part of a task (drawing, maps, editors, games)',
]);

function checkProduct(product) {
  if (!product || !product.name || !product.package) {
    throw new Error('Pass the product config ({ name, package } from product.json).');
  }
  return product;
}

/** Normalised, validated options with defaults. Throws on anything a prompt can't safely carry. */
export function resolveOptions(entry, options = {}) {
  const variant = options.variant ?? 'light';
  if (!VARIANTS.includes(variant)) throw new Error(`Unknown variant "${variant}". Use one of: ${VARIANTS.join(', ')}.`);
  const accent = normalizeHex(options.accent ?? DEFAULT_ACCENT);
  const scope = String(options.scope ?? entry.recommendedScope ?? 'html').trim();
  validateScope(scope);
  const via = options.via ?? 'npm';
  if (!VIAS.includes(via)) throw new Error(`Unknown install route "${via}". Use npm or files.`);
  const mode = options.mode ?? 'replace';
  if (!MODES.includes(mode)) throw new Error(`Unknown mode "${mode}". Use replace or enhance.`);
  const output = options.output === 'inline' ? 'inline' : 'files';
  const brand = entry.id === 'brand' ? { src: '/brand-cursor.svg', hotspot: [0, 0], size: 32, ...(options.brand ?? {}) } : null;
  return { variant, accent, scope, via, mode, output, brand };
}

const q = (s) => JSON.stringify(s);
const attr = (s) => String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;');
// Single-quote anything beyond plain word characters; `#` would start a shell comment.
const shellArg = (s) => (/^[\w.-]+$/.test(s) ? s : `'${String(s).replace(/'/g, `'\\''`)}'`);

/** File names a download for this cursor and these options contains. */
export function downloadFiles(entry, o) {
  if (entry.set === 'static') {
    const css = `${entry.id}-${o.variant}.css`;
    return o.output === 'inline'
      ? [css]
      : [css, `${entry.id}-${o.variant}-normal.svg`, `${entry.id}-${o.variant}-hover.svg`];
  }
  return ['cursor/auto.js', 'cursor/index.js', 'cursor/cursor.js', `cursor/families/${entry.id}.js`, 'cursor/chunk-*.js'];
}

/** The `<script>` tag for the Animated set's script-tag entry. */
export function autoScriptTag(entry, o, src = '/cursor/auto.js') {
  const parts = [`<script type="module" src="${attr(src)}" data-cursor-library`, `data-family="${attr(entry.id)}"`];
  if (o.variant !== 'light') parts.push(`data-variant="${attr(o.variant)}"`);
  if (o.accent !== DEFAULT_ACCENT) parts.push(`data-accent="${attr(o.accent)}"`);
  if (o.scope !== 'html') parts.push(`data-scope="${attr(o.scope)}"`);
  if (o.mode !== 'replace') parts.push(`data-mode="${attr(o.mode)}"`);
  if (o.brand) {
    parts.push(`data-brand-src="${attr(o.brand.src)}"`);
    if (o.brand.hotspot) parts.push(`data-brand-hotspot="${o.brand.hotspot.join(',')}"`);
    if (o.brand.size && o.brand.size !== 32) parts.push(`data-brand-size="${o.brand.size}"`);
    if (o.brand.hoverSrc) parts.push(`data-brand-hover-src="${attr(o.brand.hoverSrc)}"`);
  }
  return `${parts.join(' ')}></script>`;
}

/** The loadCursor options object for the Animated set, as source text. */
export function loadOptionsSource(entry, o) {
  const fields = [`family: ${q(entry.id)}`];
  if (o.variant !== 'light') fields.push(`variant: ${q(o.variant)}`);
  if (o.accent !== DEFAULT_ACCENT) fields.push(`accent: ${q(o.accent)}`);
  if (o.scope !== 'html') fields.push(`scope: ${q(o.scope)}`);
  if (o.mode !== 'replace') fields.push(`mode: ${q(o.mode)}`);
  if (o.brand) {
    const b = [`src: ${q(o.brand.src)}`, `hotspot: [${o.brand.hotspot.join(', ')}]`];
    if (o.brand.size && o.brand.size !== 32) b.push(`size: ${o.brand.size}`);
    if (o.brand.hoverSrc) b.push(`hoverSrc: ${q(o.brand.hoverSrc)}`);
    fields.push(`brand: { ${b.join(', ')} }`);
  }
  return `{ ${fields.join(', ')} }`;
}

/** The CLI command that generates the Static files. */
export function staticCommand(entry, o, product, outDir = 'public/cursors') {
  const args = [`npx cursor-static ${entry.id}`];
  if (o.variant !== 'light') args.push(`--variant ${o.variant}`);
  if (o.accent !== DEFAULT_ACCENT) args.push(`--accent ${shellArg(o.accent)}`);
  if (o.scope !== 'html') args.push(`--scope ${shellArg(o.scope)}`);
  args.push(o.output === 'inline' ? `--inline > ${outDir}/${entry.id}-${o.variant}.css` : `--out ${outDir}`);
  return args.join(' ');
}

/** Install steps for one cursor, as markdown. Shared by the prompt, the skill reference and the site. */
export function installSteps(entry, options = {}, product) {
  checkProduct(product);
  const o = resolveOptions(entry, options);
  const pkg = product.package;
  const lines = [];
  if (entry.set === 'static') {
    const css = `${entry.id}-${o.variant}.css`;
    if (o.via === 'npm') {
      lines.push(
        `1. Install the generator as a dev dependency: \`npm install --save-dev ${pkg}\`.`,
        `2. Generate the files (pick the site's public/static folder; \`public/cursors\` is an example):`,
        '',
        '   ```sh',
        `   mkdir -p public/cursors && ${staticCommand(entry, o, product)}`,
        '   ```',
        '',
      );
    } else {
      const files = downloadFiles(entry, o).map((f) => `\`${f}\``).join(', ');
      lines.push(
        `1. The user downloaded these files from the ${product.name} site: ${files}.`,
        o.output === 'inline'
          ? `2. Put \`${css}\` in the site's public/static folder (for example \`public/cursors/\`). The SVGs are inlined, so it is the only file.`
          : `2. Put all of them in the same public/static folder (for example \`public/cursors/\`). The CSS points at the SVGs by relative path, so keep them together.`,
      );
    }
    lines.push(
      `3. Load the CSS once, site-wide, in the document \`<head>\` (or import it from the root layout):`,
      '',
      '   ```html',
      `   <link rel="stylesheet" href="/cursors/${css}">`,
      '   ```',
      '',
      '   In React or Next.js, add that `<link>` to the root layout (`app/layout.tsx` or `index.html`), or `import` the CSS file from the root component. No JavaScript is involved.',
      `4. Do not edit the generated CSS by hand. To change variant, accent or scope, regenerate it${o.via === 'files' ? ' on the site' : ''}.`,
    );
  } else {
    if (o.via === 'npm') {
      lines.push(
        `1. Install the package as a regular dependency (it ships runtime code): \`npm install ${pkg}\`.`,
        '2. Start the cursor once, on the client, after the page has mounted:',
        '',
        '   ```js',
        `   import { loadCursor } from '${pkg}/animated';`,
        `   const cursor = await loadCursor(${loadOptionsSource(entry, o)}); // null when pointer or accessibility settings block it`,
        '   ```',
        '',
        '   React or Next.js: use a client component and coordinate overlapping loads and cleanup. See the React guide at /docs/animated-react/ and the Next.js guide at /docs/animated-nextjs/.',
        '',
        '3. `loadCursor` is safe to import during SSR; call it in the browser and call `cursor?.destroy()` on unmount.',
      );
    } else {
      lines.push(
        `1. The user downloaded a \`cursor/\` folder from the ${product.name} site (\`auto.js\`, \`index.js\`, \`cursor.js\`, a \`chunk-*.js\` file or two and \`families/${entry.id}.js\`). Copy the whole folder, unchanged, into the site's public/static folder so it is served at \`/cursor/\`. The files import each other by relative path.`,
        '2. Add one tag before `</body>` (or in `<head>`; it is a module, so it never blocks rendering):',
        '',
        '   ```html',
        `   ${autoScriptTag(entry, o)}`,
        '   ```',
        '',
        '3. When the primary pointer is not fine and hover-capable, or forced colours or increased contrast are active, the runtime and family do not load and the native cursor remains.',
      );
    }
    if (o.brand) {
      lines.push(`4. Brand image: replace \`${o.brand.src}\` with the site's own image (8–64 px; set the hotspot to its click point). It renders as an \`<img>\`, so it can't run script.`);
    }
  }
  return lines.join('\n');
}

function describe(entry, o) {
  if (entry.set === 'static') {
    return `the **${entry.name}** cursor from the Static set (CSS and SVG only, no JavaScript), ${o.variant} variant${o.variant === 'accent' || o.accent !== DEFAULT_ACCENT ? `, accent ${o.accent}` : ''}`;
  }
  return `the **${entry.name}** cursor from the Animated set (the runtime loads for a fine, hover-capable primary pointer when accessibility settings allow it), ${o.variant} variant, ${o.mode} mode${o.accent !== DEFAULT_ACCENT ? `, accent ${o.accent}` : ''}`;
}

/** The shared safeguards block (PRD 8.2, 8.4, 8.7). */
export function safeguards(entry) {
  const lines = [
    '- Never use the universal selector `*` or `!important` for cursors. They override text, not-allowed, zoom and every other native state.',
    '- Preserve text, not-allowed, wait, grab, zoom and resize cursors. CSS inheritance and existing site rules can affect the result, so test these states and use a native region where needed.',
    '- Do not add broad `cursor:` rules to links or buttons to "help". Generated hover rules exclude disabled controls; verify their cursor explicitly, since it may inherit a custom cursor.',
    '- Do not hide or restyle focus outlines. Keyboard users must see focus exactly as before.',
    '- Never convey information only through the cursor; anything it signals must also be on the page.',
    '- Treat custom cursors as progressive enhancement. Test fallbacks with the site CSS and browser; scope away from sensitive areas or use `data-cursor="native"` for regions that need the native cursor.',
    '- Check a fine, hover-capable primary pointer, forced colours, increased contrast and reduced motion. Confirm the native fallback where appropriate; Static CSS requires `prefers-contrast: no-preference`.',
    '- Built-in variants validate 3:1 contrast between fill and keyline, not against every background or custom brand image. Check visibility against the actual page.',
    '- Plain text and contenteditable regions may lose the text I-beam. Animated replace mode does not preserve the OS pointer size or colour; Windows scaling for Static is not verified.',
    '- Animated cursors hide during keyboard navigation, yield to many native cursor states and over iframe elements, and use enhance mode inside an iframe. Test error and pointer-exit fallbacks; they are not guaranteed.',
    '- Test with keyboard only, a screen magnifier, 200% zoom and a large OS pointer. If you cannot perform a check, report it as unverified and give the user the manual check.',
  ];
  if (entry.set === 'animated') {
    lines.push('- Start the cursor once per page, in the browser only. Call `destroy()` on unmount; never create a second instance.');
  }
  return lines.join('\n');
}

/** Markup hooks for the cursor's set. */
export function attributes(entry) {
  const lines = [
    '- `data-cursor="native"` on any element gives that element and its children the native cursor (use it on embedded editors, maps, canvases and any form you couldn\'t scope away from).',
    '- `data-cursor="hover"` marks a custom clickable element (for example a `div` with a click handler) as a hover target.',
  ];
  if (entry.set === 'animated') {
    lines.push(
      '- `data-cursor-label="View"` shows a short pill label (for example View, Drag, Play, Open, Next). Keep labels to one or two words, and make sure the same meaning is visible on the page.',
      '- `data-cursor-direction="left|right|up|down"` shows an arrow, for carousels and scroll hints.',
    );
  }
  return lines.join('\n');
}

export function toggleSnippet(product) {
  checkProduct(product);
  return [
    'Offer visitors a "Use default cursor" switch that remembers their choice:',
    '',
    '```js',
    `import { applyNativePreference, setNativePreference, getNativePreference } from '${product.package}/preference';`,
    'applyNativePreference(); // as early as possible on load',
    "const toggle = document.querySelector('#use-default-cursor'); // <input type=\"checkbox\">",
    'toggle.checked = getNativePreference();',
    'toggle.addEventListener(\'change\', () => setNativePreference(toggle.checked));',
    '```',
    '',
    'Without a bundler, the same switch is just `document.documentElement.dataset.cursor = \'native\'` (and removing it to turn the cursor back on), stored in `localStorage` under `cursor-library:native` = `1`. The Animated script-tag entry reads that key on load.',
  ].join('\n');
}

/**
 * One copy-paste prompt for a coding agent, for one cursor and one set of options.
 * @param {object} entry   a cursor from dist/catalog.json
 * @param {object} [options] { variant, accent, scope, mode, via: 'npm'|'files', output, brand }
 * @param {{name: string, package: string}} product
 */
export function agentPrompt(entry, options = {}, product) {
  checkProduct(product);
  const o = resolveOptions(entry, options);
  const scoped = o.scope !== 'html';
  return `# Add a custom cursor with ${product.name}

You are adding ${describe(entry, o)} to this website. Follow every step; don't improvise extra CSS.

## 1. Ask first (one line)

Before changing anything, ask the user: "What kind of site is this, and which pages or sections should get the custom cursor?" Then decide:

- Portfolio, agency, marketing, landing or product pages: fine to apply${scoped ? '' : ' site-wide'}.
- If the site has any of these, keep the cursor out of them: ${AVOID.join('; ')}. Scope the cursor to the marketing sections instead (a selector such as \`#hero\` or \`.marketing\`), or skip it entirely if the whole site is one of these.
- If you are unsure, scope it to one section and say so.

## 2. Scope

Configured scope: \`${o.scope}\`${scoped ? ` (the cursor applies only inside elements matching \`${o.scope}\`).` : ' (the whole window).'} If step 1 means a narrower scope, ${entry.set === 'static' ? 'regenerate with `--scope "<selector>"`' : 'change the `scope` option'} to a selector for the allowed sections. A scope is any CSS selector list except one that uses \`*\`.

## 3. Install

${installSteps(entry, o, product)}

## 4. Safeguards

${safeguards(entry)}

## 5. Markup hooks

${attributes(entry)}

## 6. "Use default cursor" toggle

${toggleSnippet(product)}

## 7. Verify

- With a mouse: the cursor shows ${scoped ? `inside \`${o.scope}\` only` : 'across the page'}, and switches to the hover cursor on links, buttons, labels, selects, checkboxes and \`[data-cursor="hover"]\`.
- Text inputs and textareas still show the I-beam; disabled buttons keep their native cursor; any \`data-cursor="native"\` area shows the native cursor.
- Keyboard: Tab through the page; focus outlines look exactly as before.
- Turning on the toggle (or \`data-cursor="native"\` on \`<html>\`) restores the native cursor everywhere.
- Search the CSS you added: there is no \`*\` selector and no \`!important\` for cursors.${entry.set === 'animated' ? '\n- On a touch device (or with device emulation), nothing extra loads and the native cursor is untouched. With "reduce motion" on, the cursor follows without easing.' : '\n- In Windows high contrast or forced-colours mode, the native cursor returns automatically (the CSS is inside a media query).'}

Known tradeoff to mention to the user: over plain paragraph text the custom cursor shows instead of the text I-beam.
`;
}

/** A prompt that lets the agent pick a cursor itself (used on the /agents page and in llms.txt). */
export function genericPrompt(catalog, product, siteUrl = '') {
  checkProduct(product);
  const base = siteUrl.replace(/\/$/, '');
  const s = catalog.cursors.filter((c) => c.set === 'static').map((c) => c.id);
  const a = catalog.cursors.filter((c) => c.set === 'animated').map((c) => c.id);
  return `# Add a custom cursor with ${product.name}

You are adding a website cursor from ${product.name} (npm: \`${product.package}\`). Follow these steps; don't improvise extra CSS.

1. Ask the user in one line: "What kind of site is this, which sections should get the custom cursor, and do you want a simple static cursor or an animated one?" Keep the cursor out of: ${AVOID.join('; ')}. If the site has those areas, scope the cursor to its marketing sections (for example \`#hero\`) or skip it.
2. Choose a set. **Static** (default recommendation): CSS and SVG, no JavaScript, changes between normal and hover with no animation. **Animated**: grows, morphs, shows labels or arrows; its runtime loads for a fine, hover-capable primary pointer when accessibility settings allow it.
3. Choose a cursor. Static ids: ${s.join(', ')}. Animated ids: ${a.join(', ')}. Variants: light (dark fill, for light pages), dark (light fill, for dark pages), accent (brand colour).
4. Install.
   - Static: \`npm install --save-dev ${product.package}\`, then \`npx cursor-static <id> --variant <light|dark|accent> [--accent "#hex"] [--scope "<selector>"] --out public/cursors\`, then link \`/cursors/<id>-<variant>.css\` once in the document head.
   - Animated: \`npm install ${product.package}\`, then in the browser only: \`const cursor = await loadCursor({ family: '<id>', variant, scope, mode: 'replace' })\` from \`${product.package}/animated\`; call \`cursor?.destroy()\` on unmount.
${safeguards({ set: 'animated' })}
5. Hooks: \`data-cursor="native"\` (opt out an element), \`data-cursor="hover"\` (opt in a custom clickable element); Animated only: \`data-cursor-label="View"\`, \`data-cursor-direction="left|right|up|down"\`.
6. Offer a "Use default cursor" toggle: \`setNativePreference(true|false)\` from \`${product.package}/preference\`, or set \`data-cursor="native"\` on \`<html>\`.
7. Verify: hover cursor on links and buttons; I-beam kept in text fields; disabled controls keep their cursor; focus outlines unchanged; no \`*\` or \`!important\` added.
${base ? `\nPer-cursor prompts with exact install steps: ${base}/cursors/ (one page per cursor). Full reference: ${base}/llms-full.txt.\n` : ''}`;
}
