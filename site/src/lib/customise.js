// Browser-side: turns a catalog entry plus the customiser's options into files and a zip.
// Uses the library's own generator and prompt builder, so downloads match `cursor-static` output.
import { strToU8, zipSync } from 'fflate';
import { agentPrompt, autoScriptTag, loadOptionsSource, resolveOptions } from 'cursor-library/agent';
import { generateFromFamily } from 'cursor-library/static/browser';

const MTIME = new Date('2026-01-01T00:00:00Z');

export function zipName(entry, o) {
  return entry.set === 'static' ? `${entry.id}-${o.variant}.zip` : `${entry.id}-animated-${o.variant}.zip`;
}

function staticReadme(entry, o, gen, product) {
  const css = gen.cssName;
  const svgs = gen.files.filter((f) => f.name.endsWith('.svg')).map((f) => f.name);
  return `# ${entry.name} cursor (${o.variant})

From ${product.name}, Static set: CSS and SVG only, no JavaScript.

## Files

- \`${css}\`: the cursor rules${o.output === 'inline' ? ' (SVGs inlined, so this is the only file you need)' : ''}.
${svgs.map((s) => `- \`${s}\``).join('\n')}

## Install

1. Copy ${o.output === 'inline' ? `\`${css}\`` : 'all the files, together,'} into your site's public folder, for example \`public/cursors/\`.${o.output === 'inline' ? '' : ' The CSS points at the SVGs by relative path.'}
2. Add one line to the \`<head>\` of every page (or your root layout):

   \`\`\`html
   <link rel="stylesheet" href="/cursors/${css}">
   \`\`\`

## What it does

- Normal cursor inside \`${o.scope}\`${o.scope === 'html' ? ' (the whole window)' : ''}; hover cursor on links, buttons, labels, selects, checkboxes and \`[data-cursor="hover"]\`.
- Every other cursor (text fields, not-allowed, zoom, wait, resize…) stays native. Disabled controls keep theirs.
- Off on touch screens, in forced-colours / high-contrast mode and with "increase contrast".
- \`data-cursor="native"\` on any element restores the native cursor there; on \`<html>\` it turns the custom cursor off everywhere (use it for a "Use default cursor" toggle).
- Known tradeoff: over plain paragraph text this cursor shows instead of the I-beam.

Don't edit the CSS by hand; regenerate it to change the variant, colour or scope. Never add \`*\` or \`!important\` cursor rules.

Coding agent? Give it \`AGENT_PROMPT.md\`.
`;
}

/** Files for a Static download: generated CSS (+ SVGs), README and agent prompt. */
export function staticFiles(entry, options, product) {
  const o = resolveOptions(entry, options);
  const gen = generateFromFamily(entry, { variant: o.variant, accent: o.accent, scope: o.scope, output: o.output });
  const files = {};
  for (const f of gen.files) files[f.name] = f.contents;
  files['README.md'] = staticReadme(entry, o, gen, product);
  files['AGENT_PROMPT.md'] = agentPrompt(entry, { ...o, via: 'files' }, product);
  return { files, gen, o };
}

export const BRAND_PLACEHOLDER =
  '<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 32 32"><path d="M16 3l3.6 8.4L28 13l-6.5 5.6L23.4 28 16 23.4 8.6 28l1.9-9.4L4 13l8.4-1.6Z" fill="#2F6BFF" stroke="#fff" stroke-width="2" stroke-linejoin="round"/></svg>\n';

function exampleHtml(entry, o, product) {
  const brandIsDefault = o.brand && o.brand.src === '/brand-cursor.svg';
  const tagOptions = brandIsDefault ? { ...o, brand: { ...o.brand, src: 'brand-cursor.svg' } } : o;
  const scopeAttr = o.scope === 'html' ? '' : o.scope;
  const idMatch = /^#([\w-]+)$/.exec(scopeAttr);
  const classMatch = /^\.([\w-]+)$/.exec(scopeAttr);
  const sectionAttrs = idMatch ? ` id="${idMatch[1]}"` : classMatch ? ` class="${classMatch[1]}"` : '';
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${entry.name} cursor example</title>
<style>
  body { font: 16px/1.6 system-ui, sans-serif; margin: 0; padding: 40px; background: ${o.variant === 'dark' ? '#16161a; color: #eee' : '#fafaf8; color: #16161a'}; }
  a { color: ${o.variant === 'dark' ? '#8fb0ff' : '#1f56e0'}; }
  section { padding: 32px; border: 1px dashed #8886; border-radius: 12px; margin-bottom: 24px; }
  .tile { display: inline-block; padding: 40px 56px; background: #8882; border-radius: 10px; margin: 8px 8px 0 0; }
</style>
</head>
<body>
<h1>${entry.name}</h1>
<p>Serve this folder over http (for example <code>python3 -m http.server</code>) and open it with a mouse. Browsers don't run module scripts from <code>file://</code>.</p>
<section${sectionAttrs}>
  <p>Plain text. <a href="#">A link</a> and <button type="button">a button</button>. <button type="button" disabled>Disabled</button></p>
  <p><input type="text" placeholder="Text fields keep the I-beam"> <label><input type="checkbox"> A checkbox</label></p>
  <div class="tile" data-cursor-label="View">Label: View</div>
  <div class="tile" data-cursor-direction="left">Arrow left</div>
  <div class="tile" data-cursor-direction="right">Arrow right</div>
  <div class="tile" data-cursor="native">data-cursor="native"</div>
</section>
${scopeAttr && !sectionAttrs ? `<!-- Your scope is "${o.scope}": add a matching element around the section that should get the cursor. -->\n` : ''}<label><input type="checkbox" id="use-default-cursor"> Use default cursor</label>
<script>
  // "Use default cursor" toggle without a bundler (same storage key the library uses).
  const KEY = 'cursor-library:native';
  const box = document.getElementById('use-default-cursor');
  try { box.checked = localStorage.getItem(KEY) === '1'; } catch {}
  box.addEventListener('change', () => {
    try { box.checked ? localStorage.setItem(KEY, '1') : localStorage.removeItem(KEY); } catch {}
    if (box.checked) document.documentElement.dataset.cursor = 'native';
    else delete document.documentElement.dataset.cursor;
  });
</script>
${autoScriptTag(entry, tagOptions, 'cursor/auto.js')}
</body>
</html>
`;
}

function animatedReadme(entry, o, fileList, product) {
  return `# ${entry.name} cursor (Animated, ${o.variant})

From ${product.name}, Animated set: a small JavaScript module that loads only on mouse devices.

## Files

- \`cursor/\`: the compiled module. Keep the folder as it is; the files import each other by relative path.
${fileList.map((f) => `  - \`${f}\``).join('\n')}
- \`example.html\`: a test page. Serve this folder over http (\`python3 -m http.server\`) and open it.

## Install (no bundler)

1. Copy the \`cursor/\` folder into your site's public folder so it's served at \`/cursor/\`.
2. Add one tag to every page (it's a module, so it never blocks rendering):

   \`\`\`html
   ${autoScriptTag(entry, o)}
   \`\`\`
${o.brand ? `\n   Replace \`${o.brand.src}\` with your own image (8–64 px).\n` : ''}
## Install with npm instead

\`\`\`js
import { loadCursor } from '${product.package}/animated';
const cursor = await loadCursor(${loadOptionsSource(entry, o)}); // null on touch devices
// later: cursor?.destroy();
\`\`\`

## What it does

- ${o.mode === 'replace' ? 'Replaces the native pointer' : 'Adds to the native pointer (enhance mode)'} inside \`${o.scope}\`${o.scope === 'html' ? ' (the whole page)' : ''}; text fields, not-allowed, zoom and every other cursor stay native.
- Loads nothing beyond \`auto.js\` and \`index.js\` on touch devices, in forced-colours / high-contrast mode and with "increase contrast". Follows without easing under "reduce motion"; steps down if the page gets slow.
- Markup hooks: \`data-cursor="native"\`, \`data-cursor="hover"\`, \`data-cursor-label="View"\`, \`data-cursor-direction="left|right|up|down"\`.
- \`data-cursor="native"\` on \`<html>\` turns it off (see the toggle in \`example.html\`).

Coding agent? Give it \`AGENT_PROMPT.md\`.
`;
}

/**
 * Files for an Animated download. `fetchText(path)` reads a file from the site's /lib/animated/.
 * @returns {Promise<{files: Record<string, string>, o: object}>}
 */
export async function animatedFiles(entry, options, product, manifest, fetchText) {
  const o = resolveOptions(entry, options);
  const list = manifest[entry.id];
  if (!list) throw new Error(`No compiled files for ${entry.id}.`);
  const files = {};
  await Promise.all(list.map(async (f) => { files[`cursor/${f}`] = await fetchText(f); }));
  files['example.html'] = exampleHtml(entry, o, product);
  if (o.brand && o.brand.src === '/brand-cursor.svg') files['brand-cursor.svg'] = BRAND_PLACEHOLDER;
  files['README.md'] = animatedReadme(entry, o, list, product);
  files['AGENT_PROMPT.md'] = agentPrompt(entry, { ...o, via: 'files' }, product);
  return { files, o };
}

export function zip(files) {
  const data = {};
  for (const [name, text] of Object.entries(files)) data[name] = [strToU8(text), { mtime: MTIME }];
  return zipSync(data, { level: 6 });
}

export function saveBytes(bytes, name, type = 'application/zip') {
  const url = URL.createObjectURL(new Blob([bytes], { type }));
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export async function copyText(text, button) {
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    // Fallback for browsers that block the async clipboard.
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.append(ta);
    ta.select();
    document.execCommand('copy');
    ta.remove();
  }
  if (button) {
    const label = button.dataset.label ?? button.textContent;
    button.dataset.label = label;
    button.textContent = 'Copied';
    setTimeout(() => { button.textContent = label; }, 1400);
  }
}
