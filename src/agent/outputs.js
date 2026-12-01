// Text outputs for agents: llms.txt, llms-full.txt and the agent skill (SKILL.md + reference).
// Pure: takes the catalog and product config, returns strings. Written by scripts/build-agent.mjs.

import { AVOID, agentPrompt, attributes, genericPrompt, installSteps, safeguards, toggleSnippet } from './prompt.js';

const DOC_PAGES = [
  ['getting-started', 'Getting started', 'Choosing between the Static and Animated sets.'],
  ['static-html', 'Static: plain HTML', 'Link one generated CSS file.'],
  ['static-react', 'Static: React', 'Import the generated CSS from the root component.'],
  ['static-nextjs', 'Static: Next.js', 'Add the CSS in the root layout.'],
  ['animated-html', 'Animated: plain HTML', 'One script tag with data attributes.'],
  ['animated-react', 'Animated: React', 'The effect-hook pattern with clean teardown.'],
  ['animated-nextjs', 'Animated: Next.js', 'A client component in the root layout.'],
  ['scoping', 'Scoping', 'Limit a cursor to one section with a selector.'],
  ['attributes', 'Attributes', 'data-cursor="native|hover", labels and directions.'],
  ['colours', 'Colours and variants', 'Light, dark, accent and the contrast check.'],
  ['toggle', '"Use default cursor" toggle', 'Let visitors turn the custom cursor off.'],
  ['accessibility', 'Accessibility and where not to use', 'Safeguards and the places to keep it out of.'],
  ['performance', 'Performance and sizes', 'What each set costs.'],
  ['browser-support', 'Browser support', 'What has been verified so far.'],
  ['agents', 'Agents', 'Prompts, llms.txt and the agent skill.'],
  ['api', 'API reference', 'generateStatic, the CLI, loadCursor, createCursor.'],
  ['art-style-guide', 'Art style guide', 'How the cursors are drawn (for contributors).'],
];

export function docPages() {
  return DOC_PAGES.map(([slug, title, summary]) => ({ slug, title, summary }));
}

export function llmsTxt(catalog, product) {
  const s = catalog.cursors.filter((c) => c.set === 'static');
  const a = catalog.cursors.filter((c) => c.set === 'animated');
  return `# ${product.name}

> ${s.length} static cursors (generated CSS and SVG, no JavaScript) and ${a.length} animated cursors. The animated runtime loads when the primary pointer is fine, hover-capable and allowed by accessibility settings. Test native cursor states with your site's CSS.

The npm package is not published yet. Until it is, use a gallery download or install from a local copy.

Rules for agents: ask what kind of site it is before installing; keep the cursor out of ${AVOID.slice(0, 3).join(', ')}; always offer a scope; never use \`*\` or \`!important\` for cursors.

## Docs

${DOC_PAGES.map(([slug, title, summary]) => `- [${title}](/docs/${slug}/): ${summary}`).join('\n')}

## Agents

- [Agent prompts](/agents/): a generic prompt and a per-cursor prompt on every cursor page.
- [Agent skill](/agent/${product.package}-skill.zip): SKILL.md plus a catalog reference with install steps for every cursor.
- [Full text for LLMs](/llms-full.txt): this index, a general prompt and per-cursor install steps.
- [Catalog JSON](/catalog.json): every cursor with its id, set, pack, hotspots and options.

## Cursors

${catalog.cursors.map((c) => `- [${c.name}](/cursors/${c.slug}/) (\`${c.id}\`, ${c.set}${c.set === 'static' ? `, ${c.pack}` : ''}): ${c.set === 'static' ? c.notes : c.summary}`).join('\n')}
`;
}

export function catalogReference(catalog, product) {
  const out = [`# ${product.name} catalog`, '', 'Every cursor with its default install steps (npm route, light variant, whole-window scope). Change `--variant`, `--accent` and `--scope` (Static) or the `loadCursor` options (Animated) as the user needs.', ''];
  for (const pack of catalog.packs) {
    const items = catalog.cursors.filter((c) => c.pack === pack.id);
    if (!items.length) continue;
    out.push(`## ${pack.label}`, '', pack.note, '');
    for (const c of items) {
      out.push(`### ${c.name} (\`${c.id}\`)`, '');
      out.push(c.set === 'static' ? `${c.notes} Hotspots: normal ${c.states.normal.hotspot.join(', ')}; hover ${c.states.hover.hotspot.join(', ')}.` : `${c.summary} ${c.notes}`);
      if (c.options?.length) out.push('', 'Options:', ...c.options.map((o) => `- \`${o.name}\` (${o.type}${o.required ? ', required' : ''}): ${o.description}`));
      out.push('', installSteps(c, {}, product), '');
    }
  }
  return out.join('\n');
}

export function skillMarkdown(catalog, product) {
  const s = catalog.cursors.filter((c) => c.set === 'static').map((c) => `\`${c.id}\``);
  const a = catalog.cursors.filter((c) => c.set === 'animated').map((c) => `\`${c.id}\``);
  return `---
name: ${product.package}
description: Add a custom website cursor from ${product.name} safely. Use when the user asks for a custom cursor, a cursor effect, a hover cursor, a label or arrow cursor, or mentions ${product.package}. Asks the site type first, scopes away from checkout, forms, dashboards and admin areas, and never uses * or !important.
---

# ${product.name}

${product.name} ships ${s.length + a.length} website cursors in two sets. Test native cursor states with the site's CSS.

- **Static** (recommend by default): generated CSS and SVG, no JavaScript. Changes between normal and hover with no animation. Ids: ${s.join(', ')}.
- **Animated**: grows, morphs, trails, shows labels or arrows. The runtime loads for a fine, hover-capable primary pointer when accessibility settings allow it and steps down on slow pages. Ids: ${a.join(', ')}.

Variants for both: \`light\` (dark fill, for light pages), \`dark\` (light fill, for dark pages), \`accent\` (fill in the brand colour, with a contrasting keyline; the colour must reach 3:1 against the keyline).

## Workflow

1. **Ask in one line** before installing: "What kind of site is this, and which sections should get the custom cursor?"
2. **Decide the scope.** Keep the cursor out of: ${AVOID.join('; ')}. If the site has those areas, scope to the marketing sections (a selector such as \`#hero\` or \`.marketing\`); if the whole site is one of them, recommend not adding a cursor. Always tell the user which scope you chose.
3. **Pick a set and cursor.** Static unless the user wants motion, labels or arrows. See \`reference/catalog.md\` for every cursor's notes and install steps.
4. **Install** exactly as in the catalog reference, substituting the variant, accent and scope.
5. **Apply the safeguards** below and add the markup hooks where useful.
6. **Offer the toggle** so visitors can turn the custom cursor off.
7. **Verify** with the checklist.

## Safeguards

${safeguards({ set: 'animated' })}

## Markup hooks

${attributes({ set: 'animated' })}

## Toggle

${toggleSnippet(product)}

## Verify

- Mouse: cursor shows inside the scope only; hover cursor on links, buttons, labels, selects, checkboxes and \`[data-cursor="hover"]\`.
- Text inputs and textareas keep the I-beam; disabled controls keep their cursor; \`data-cursor="native"\` areas are native.
- Keyboard focus outlines unchanged.
- No \`*\` selector and no \`!important\` in anything you added.
- Animated: touch devices load nothing extra; \`destroy()\` runs on unmount; only one instance.

Known tradeoff to tell the user: over plain paragraph text the custom cursor shows instead of the text I-beam.

## Example

Static, dark variant, hero only:

${installSteps(catalog.cursors.find((c) => c.set === 'static'), { variant: 'dark', scope: '#hero' }, product)}
`;
}

export function llmsFull(catalog, product) {
  const parts = [llmsTxt(catalog, product), '---', '', genericPrompt(catalog, product), '---', '', catalogReference(catalog, product)];
  return parts.join('\n');
}

/** Per-cursor prompt with default options, for static lists (e.g. the catalog reference). */
export function defaultPrompt(entry, product) {
  return agentPrompt(entry, {}, product);
}
