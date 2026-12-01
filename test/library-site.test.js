// Tests for what the website and agents share: the browser-safe generator, the catalog and the prompts.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { agentPrompt, autoScriptTag, genericPrompt, installSteps, resolveOptions } from '../src/agent/prompt.js';
import { catalogReference, llmsFull, llmsTxt, skillMarkdown } from '../src/agent/outputs.js';
import { FAMILY_NAMES } from '../src/animated/index.js';
import { buildCatalog, readProduct } from '../src/catalog/index.js';
import { validateSvg } from '../src/static/catalog.js';
import { generateFromFamily } from '../src/static/generate.js';
import { VARIANTS, generateStatic, listFamilies, loadFamily } from '../src/static/index.js';

const catalog = buildCatalog();
const product = readProduct();
const statics = catalog.cursors.filter((c) => c.set === 'static');
const animated = catalog.cursors.filter((c) => c.set === 'animated');

test('product.json holds the project name in one place', () => {
  assert.equal(product.name, 'Glint');
  assert.equal(product.package, 'cursor-library');
  assert.deepEqual(catalog.product, { name: product.name, package: product.package });
});

test('generate.js has no Node imports (browser-safe)', () => {
  const src = readFileSync(new URL('../src/static/generate.js', import.meta.url), 'utf8');
  for (const file of ['generate.js', 'css.js', 'tokens.js']) {
    const s = readFileSync(new URL(`../src/static/${file}`, import.meta.url), 'utf8');
    assert.doesNotMatch(s, /from ['"]node:|require\(/, `${file} imports a Node module`);
  }
  assert.match(src, /export function generateFromFamily/);
  for (const file of ['../src/agent/prompt.js', '../src/agent/outputs.js']) {
    assert.doesNotMatch(readFileSync(new URL(file, import.meta.url), 'utf8'), /from ['"]node:/, `${file} imports a Node module`);
  }
});

test('browser generator matches the Node generator for every family and variant', () => {
  let n = 0;
  for (const id of listFamilies()) {
    const entry = statics.find((c) => c.id === id);
    assert.ok(entry, `${id} missing from catalog`);
    for (const variant of VARIANTS) {
      for (const output of ['files', 'inline']) {
        const node = generateStatic({ family: id, variant, output, scope: '#hero, .promo' });
        const browser = generateFromFamily(entry, { variant, output, scope: '#hero, .promo' });
        assert.deepEqual(browser, node, `${id} ${variant} ${output}`);
        n++;
      }
    }
  }
  assert.equal(n, 52 * 3 * 2);
});

test('browser generator rejects bad input like the Node one', () => {
  const entry = statics[0];
  assert.throws(() => generateFromFamily(entry, { variant: 'neon' }), /Unknown variant/);
  assert.throws(() => generateFromFamily(entry, { scope: '* a' }), /universal/);
  assert.throws(() => generateFromFamily(entry, { scope: 'a { color: red }' }), /characters/);
  assert.throws(() => generateFromFamily(entry, { accent: 'blue' }), /Invalid colour/);
  assert.throws(() => generateFromFamily({}, {}), /family object/);
});

test('catalog has 60 cursors with unique slugs, valid SVGs and hotspots', () => {
  assert.equal(catalog.cursors.length, 60);
  assert.equal(statics.length, 52);
  assert.equal(animated.length, 8);
  const slugs = new Set(catalog.cursors.map((c) => c.slug));
  assert.equal(slugs.size, 60, 'slugs must be unique (pages are /cursors/<slug>/)');
  for (const c of catalog.cursors) assert.match(c.slug, /^[a-z0-9]+(?:-[a-z0-9]+)*$/);
  for (const c of statics) {
    assert.ok(catalog.packs.some((p) => p.id === c.pack), `${c.id}: unknown pack ${c.pack}`);
    for (const state of ['normal', 'hover']) {
      validateSvg(c.states[state].svg, `${c.id} ${state}`);
      const [x, y] = c.states[state].hotspot;
      assert.ok(Number.isInteger(x) && Number.isInteger(y) && x >= 0 && x <= 31 && y >= 0 && y <= 31);
      assert.deepEqual(c.states[state].hotspot, loadFamily(c.id).states[state].hotspot);
    }
  }
  assert.deepEqual(animated.map((c) => c.id).sort(), [...FAMILY_NAMES].sort());
  for (const c of animated) {
    assert.ok(c.name && c.summary, `${c.id} needs a title and summary`);
    assert.equal(c.pack, 'animated');
  }
  const brand = animated.find((c) => c.id === 'brand');
  assert.ok(brand.options.some((o) => o.name === 'brand.src' && o.required));
  assert.equal(catalog.packs.reduce((s, p) => s + p.count, 0), 60);
});

test('dist/catalog.json is current', () => {
  const onDisk = JSON.parse(readFileSync(new URL('../dist/catalog.json', import.meta.url), 'utf8'));
  assert.deepEqual(onDisk, JSON.parse(JSON.stringify(catalog)), 'run npm run build:catalog');
});

// Every line that mentions * or !important must be a prohibition.
function assertNoUnsafeAdvice(text, where) {
  for (const line of text.split('\n')) {
    if (/!important|`\*`|\*\s*\{/.test(line)) {
      assert.match(line, /\b(never|no|not|except|without)\b/i, `${where}: line reads like advice to use * or !important:\n${line}`);
    }
  }
  assert.match(text, /Never use the universal selector `\*` or `!important`/, `${where}: missing the safeguard`);
}

const OPTION_SETS = [
  {},
  { variant: 'dark', scope: '#hero' },
  { variant: 'accent', accent: '#E0115F', scope: '.marketing, #pricing', via: 'files' },
  { variant: 'light', scope: 'main > section.intro', via: 'files', output: 'inline', mode: 'enhance' },
];

test('every agent prompt asks the site type, carries its scope and install steps, and stays safe', () => {
  for (const c of catalog.cursors) {
    for (const opts of OPTION_SETS) {
      const p = agentPrompt(c, opts, product);
      const o = resolveOptions(c, opts);
      const where = `${c.slug} ${JSON.stringify(opts)}`;
      assert.match(p, /What kind of site is this/, where);
      assert.match(p, /checkout/, where);
      assert.match(p, /dashboards and admin/, where);
      assert.ok(p.includes(`Configured scope: \`${o.scope}\``), `${where}: scope`);
      assert.ok(p.includes(product.name), where);
      assertNoUnsafeAdvice(p, where);
      if (c.set === 'static') {
        const css = `${c.id}-${o.variant}.css`;
        assert.ok(p.includes(`/cursors/${css}`), `${where}: link tag`);
        if (o.via === 'npm') {
          assert.ok(p.includes(`npx cursor-static ${c.id}`), `${where}: CLI`);
          if (o.scope !== 'html') assert.ok(p.includes('--scope'), `${where}: --scope flag`);
          if (o.variant !== 'light') assert.ok(p.includes(`--variant ${o.variant}`), `${where}: --variant flag`);
        } else {
          assert.ok(p.includes(css), where);
        }
      } else {
        assert.match(p, /data-cursor-label/, where);
        if (o.via === 'npm') {
          assert.ok(p.includes(`npm install ${product.package}`), where);
          assert.ok(p.includes(`family: "${c.id}"`), where);
          assert.match(p, /destroy\(\)/, where);
        } else {
          assert.ok(p.includes(autoScriptTag(c, o)), `${where}: script tag`);
          assert.ok(p.includes(`families/${c.id}.js`), where);
        }
        if (o.scope !== 'html') assert.ok(p.includes(o.scope), `${where}: scope in install step`);
        if (o.mode === 'enhance') assert.ok(p.includes('enhance'), where);
      }
    }
  }
});

test('prompt options are validated and escaped', () => {
  const c = statics[0];
  assert.throws(() => agentPrompt(c, { scope: '*' }, product), /universal/);
  assert.throws(() => agentPrompt(c, { variant: 'neon' }, product), /Unknown variant/);
  assert.throws(() => agentPrompt(c, { via: 'cdn' }, product), /install route/);
  assert.throws(() => agentPrompt(c, {}, null), /product config/);
  const a = animated.find((x) => x.id === 'dot-ring');
  const tag = autoScriptTag(a, resolveOptions(a, { scope: '[data-x="1"]' }));
  assert.ok(tag.includes('data-scope="[data-x=&quot;1&quot;]"'));
  const cmd = agentPrompt(c, { variant: 'accent', accent: '#E0115F', scope: '#hero' }, product);
  assert.ok(cmd.includes("--accent '#E0115F'") && cmd.includes("--scope '#hero'"), 'shell args with # must be quoted');
  assert.ok(agentPrompt(c, { scope: "a[title='x']" }, product).includes(`--scope 'a[title='\\''x'\\'']'`), 'single quotes escaped');
  const spot = animated.find((x) => x.id === 'spotlight');
  assert.equal(resolveOptions(spot, {}).scope, '#hero', 'spotlight defaults to a section scope');
  assert.match(installSteps(animated.find((x) => x.id === 'brand'), {}, product), /brand: \{ src:/);
});

test('llms.txt, llms-full.txt and the skill cover every cursor and stay safe', () => {
  const llms = llmsTxt(catalog, product);
  const full = llmsFull(catalog, product);
  const skill = skillMarkdown(catalog, product);
  const ref = catalogReference(catalog, product);
  for (const c of catalog.cursors) {
    assert.ok(llms.includes(`/cursors/${c.slug}/`), `llms.txt misses ${c.slug}`);
    assert.ok(ref.includes(`(\`${c.id}\`)`), `catalog reference misses ${c.id}`);
  }
  assert.match(skill, /^---\nname: cursor-library\ndescription: .+\n---\n/);
  assert.match(skill, /What kind of site is this/);
  for (const [t, w] of [[skill, 'SKILL.md'], [full, 'llms-full.txt'], [genericPrompt(catalog, product), 'generic prompt']]) {
    assertNoUnsafeAdvice(t, w);
  }
});

test('generated LLM guidance reflects loading, installation and lifecycle limitations', () => {
  const short = llmsTxt(catalog, product);
  const full = llmsFull(catalog, product);
  for (const text of [short, full]) {
    assert.doesNotMatch(text, /loads only on mouse devices|every other cursor stays native|every page's essentials/i);
    assert.match(text, /fine, hover-capable/);
    assert.match(text, /not published yet/);
  }
  assert.doesNotMatch(full, /Never import it at module top level|let cancelled = false/);
  assert.match(full, /safe to import during SSR/);
  assert.match(full, /\/docs\/animated-react\//);
  assert.match(full, /CSS inheritance/);
});

test('all prompts and the skill include the accessibility guidance', () => {
  const outputs = [genericPrompt(catalog, product), skillMarkdown(catalog, product), ...catalog.cursors.map((c) => agentPrompt(c, {}, product))];
  for (const text of outputs) {
    for (const rule of [/health, government and education/, /screen magnifier/, /200% zoom/, /large OS pointer/, /reduced motion/i, /forced colours/i, /contenteditable/, /3:1/, /iframe/, /Use default cursor/]) {
      assert.match(text, rule);
    }
    assert.match(text, /if (?:you )?cannot (?:run|perform)/i);
  }
});
