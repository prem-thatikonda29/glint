import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

test('the homepage puts cursor previews before set explanations', async () => {
  const page = await readFile(new URL('../site/src/pages/index.astro', import.meta.url), 'utf8');
  assert.ok(page.indexOf('aria-labelledby="featured"') < page.indexOf('aria-labelledby="choose"'));
});

test('the site uses a dark base regardless of system theme', async () => {
  const css = await readFile(new URL('../site/src/styles/global.css', import.meta.url), 'utf8');
  assert.match(css, /color-scheme:\s*dark/);
  assert.doesNotMatch(css, /color-scheme:\s*light/);
});

test('the homepage demo gives its disabled button a native not-allowed cursor', async () => {
  const page = await readFile(new URL('../site/src/pages/index.astro', import.meta.url), 'utf8');
  assert.match(page, /\.hero-demo\s+button:disabled\s*\{[^}]*cursor:\s*not-allowed\s*;/);
});

test('accessibility guidance is linked from the homepage hero and docs Start section', async () => {
  const page = await readFile(new URL('../site/src/pages/index.astro', import.meta.url), 'utf8');
  const doc = await readFile(new URL('../site/src/content/docs/accessibility.md', import.meta.url), 'utf8');
  assert.match(page.split('</section>')[0], /href="\/docs\/accessibility\/"[^>]*>Accessibility and where not to use/);
  assert.match(doc, /^group: Start$/m);
  assert.match(doc, /^order: 2$/m);
});
