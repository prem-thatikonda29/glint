import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, cpSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { splitSelectorList } from '../src/static/css.js';
import {
  DEFAULT_CATALOG,
  HOVER_TARGETS,
  MEDIA,
  VARIANTS,
  contrastRatio,
  generateStatic,
  listFamilies,
  loadFamily,
  recolour,
  svgDataUri,
  validateScope,
  variantColors,
} from '../src/static/index.js';

const families = listFamilies();

// Strip :where(...) groups (balanced) so we can inspect what actually applies a cursor.
function withoutWhere(sel) {
  let out = '';
  for (let i = 0; i < sel.length; i++) {
    if (sel.startsWith(':where(', i)) {
      let depth = 0;
      for (let j = i + 6; j < sel.length; j++) {
        if (sel[j] === '(') depth++;
        else if (sel[j] === ')' && --depth === 0) { i = j; break; }
      }
      continue;
    }
    out += sel[i];
  }
  return out;
}

function rules(css) {
  // Returns [{selectors: [...], body}] for rules inside the media block.
  const inner = css.slice(css.indexOf('{') + 1, css.lastIndexOf('}'));
  return [...inner.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map(([, sel, body]) => ({
    selectors: splitSelectorList(sel.trim()),
    body: body.trim(),
  }));
}

test('the catalog has all 52 static families and every one loads', () => {
  assert.equal(families.length, 52);
  for (const id of families) {
    const fam = loadFamily(id);
    assert.ok(fam.states.normal.svg.includes('<svg'));
    assert.equal(fam.states.normal.hotspot.length, 2);
  }
});

for (const family of families) {
  for (const variant of VARIANTS) {
    test(`${family} / ${variant}: CSS follows the Cursor Lab rules`, () => {
      const { css, files } = generateStatic({ family, variant });
      const body = css.replace(/\/\*[\s\S]*?\*\//g, '').trim();
      assert.ok(body.startsWith(`@media ${MEDIA} {`), 'wrapped in the safety media query');
      assert.doesNotMatch(body, /!important/);

      for (const rule of rules(body)) {
        for (const sel of rule.selectors) {
          assert.doesNotMatch(withoutWhere(sel), /\*/, `no universal selector applies a cursor: ${sel}`);
        }
      }

      const decls = [...body.matchAll(/cursor:\s*([^;]+);/g)].map((m) => m[1]);
      const urlDecls = decls.filter((d) => d.startsWith('url('));
      assert.equal(urlDecls.length, 2);
      assert.match(urlDecls[0], /\) \d+ \d+, default$/, 'normal falls back to default');
      assert.match(urlDecls[1], /\) \d+ \d+, pointer$/, 'hover falls back to pointer');

      const meta = loadFamily(family).states;
      assert.ok(urlDecls[0].endsWith(`${meta.normal.hotspot.join(' ')}, default`));
      assert.ok(urlDecls[1].endsWith(`${meta.hover.hotspot.join(' ')}, pointer`));

      assert.equal(files.length, 3);
      for (const f of files.filter((x) => x.name.endsWith('.svg'))) {
        assert.match(f.contents, /width="32" height="32"/);
      }
    });
  }
}

test('hover targets keep normal specificity and skip disabled controls', () => {
  const { css } = generateStatic({ family: 'dot' });
  const hoverRule = rules(css.replace(/\/\*[\s\S]*?\*\//g, '')).find((r) => r.body.includes('pointer'));
  assert.equal(hoverRule.selectors.length, HOVER_TARGETS.length);
  for (const sel of hoverRule.selectors) {
    const applied = withoutWhere(sel).trim();
    assert.ok(applied.length > 0, `target outside :where(): ${sel}`);
  }
  for (const control of ['button', 'select', 'input[type="checkbox"]', 'input[type="submit"]']) {
    const target = HOVER_TARGETS.find((t) => t.startsWith(control));
    assert.ok(target.includes(':not(:disabled)'), `${control} excludes :disabled`);
  }
  assert.ok(HOVER_TARGETS.includes('[data-cursor="hover"]'));
  assert.ok(HOVER_TARGETS.includes('label'));
});

test('default scope is html, so margins and space below short content are covered', () => {
  const { css } = generateStatic({ family: 'dot' });
  assert.match(css, /\n  html:not\(:where\(\[data-cursor="native"\]/);
  assert.match(css, /:where\(html\) a\[href\]/);
  assert.match(css, /Normal within html;/);
});

test('scope: a selector list is applied to each part', () => {
  const { css } = generateStatic({ family: 'dot', scope: '#hero, .promo[data-x="a,b"]' });
  assert.match(css, /#hero:not\(:where/);
  assert.match(css, /\.promo\[data-x="a,b"\]:not\(:where/);
  assert.match(css, /:where\(#hero, \.promo\[data-x="a,b"\]\) a\[href\]/);
  assert.doesNotMatch(css, /\n\s*body:not/);
});

test('scope: rejects anything that could break out of a selector', () => {
  for (const bad of ['', '  ', 'body{}', 'a; b', '*', 'body *', '#x !important', 'a /* c */', '@media']) {
    assert.throws(() => validateScope(bad), undefined, bad);
  }
  assert.deepEqual(validateScope('[class*="hero"]'), ['[class*="hero"]']);
  assert.deepEqual(validateScope('main > .hero'), ['main > .hero']);
});

test('variants map the three tokens', () => {
  const svg = '<path fill="#111111" stroke="#ffffff"/><circle fill="#2F6BFF"/>';
  assert.equal(recolour(svg, variantColors('light')), '<path fill="#111111" stroke="#FFFFFF"/><circle fill="#2F6BFF"/>');
  assert.equal(recolour(svg, variantColors('dark')), '<path fill="#FFFFFF" stroke="#111111"/><circle fill="#2F6BFF"/>');
  const acc = variantColors('accent', '#ffcc00');
  assert.deepEqual(acc, { fill: '#FFCC00', keyline: '#111111', accent: '#111111' });
  assert.equal(variantColors('accent', '#2f6bff').keyline, '#FFFFFF');
});

test('accent: keyline always meets 3:1, across the colour range', () => {
  for (let r = 0; r < 256; r += 51) for (let g = 0; g < 256; g += 51) for (let b = 0; b < 256; b += 51) {
    const hex = `#${[r, g, b].map((v) => v.toString(16).padStart(2, '0')).join('')}`;
    const c = variantColors('accent', hex);
    assert.ok(contrastRatio(c.fill, c.keyline) >= 3, hex);
  }
});

test('bad input gives a clear error', () => {
  assert.throws(() => generateStatic({}), /family/);
  assert.throws(() => generateStatic({ family: 'nope' }), /Unknown family "nope". Available:/);
  assert.throws(() => generateStatic({ family: '../etc' }), /Invalid family id/);
  assert.throws(() => generateStatic({ family: 'dot', variant: 'blue' }), /Unknown variant/);
  assert.throws(() => generateStatic({ family: 'dot', accent: 'red' }), /Invalid colour/);
  assert.throws(() => generateStatic({ family: 'dot', output: 'zip' }), /Unknown output/);
  assert.equal(generateStatic({ family: 'dot', variant: 'accent', accent: '#f50' }).colors.fill, '#FF5500');
});

test('art that breaks the style guide is refused', () => {
  const dir = mkdtempSync(join(tmpdir(), 'cursor-cat-'));
  const make = (id, svg, meta = { states: { normal: { hotspot: [16, 16] }, hover: { hotspot: [16, 16] } } }) => {
    mkdirSync(join(dir, id));
    writeFileSync(join(dir, id, 'meta.json'), JSON.stringify(meta));
    writeFileSync(join(dir, id, `${id}-normal.svg`), svg);
    writeFileSync(join(dir, id, `${id}-hover.svg`), svg);
  };
  const ok = '<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 32 32"><circle r="4" fill="#111111"/></svg>';
  make('good', ok);
  make('no-size', ok.replace(' width="32" height="32"', ''));
  make('off-token', ok.replace('#111111', '#123456'));
  make('filtered', ok.replace('<circle', '<filter id="f"/><circle'));
  make('faded', ok.replace('<circle', '<circle opacity="0.5"'));
  make('bad-hotspot', ok, { states: { normal: { hotspot: [40, 2] }, hover: { hotspot: [1, 1] } } });

  assert.ok(generateStatic({ family: 'good', catalogDir: dir }).css);
  assert.throws(() => loadFamily('no-size', dir), /width="32" height="32"/);
  assert.throws(() => loadFamily('off-token', dir), /not a token colour/);
  assert.throws(() => loadFamily('filtered', dir), /<filter> is not allowed/);
  assert.throws(() => loadFamily('faded', dir), /opacity/);
  assert.throws(() => loadFamily('bad-hotspot', dir), /hotspot/);
});

test('inline output is one CSS file with escaped data URIs', () => {
  const { css, files } = generateStatic({ family: 'paper-plane', output: 'inline' });
  assert.equal(files.length, 1);
  assert.match(css, /url\("data:image\/svg\+xml,%3Csvg /);
  const uris = [...css.matchAll(/url\("([^"]+)"\)/g)].map((m) => m[1]);
  for (const uri of uris) assert.doesNotMatch(uri, /[#<>"]/);
  assert.equal(svgDataUri('<svg a="1">#</svg>'), "data:image/svg+xml,%3Csvg a='1'%3E%23%3C/svg%3E");
});

test('the module never touches window (safe to import during SSR)', async () => {
  assert.equal(typeof globalThis.window, 'undefined');
  await import('../src/static/index.js');
  assert.ok(DEFAULT_CATALOG.endsWith('families/'));
});
