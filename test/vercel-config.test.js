import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

test('Vercel builds the library before the site from the repository root', async () => {
  const config = JSON.parse(await readFile(new URL('../vercel.json', import.meta.url), 'utf8'));
  assert.equal(config.installCommand, 'npm ci && npm --prefix site ci');
  assert.equal(config.buildCommand, 'npm run site:build');
  assert.equal(config.outputDirectory, 'site/dist');
});
