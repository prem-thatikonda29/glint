import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const read = (path) => readFile(new URL(`../${path}`, import.meta.url), 'utf8');

test('package metadata and release documentation are ready for packing', async () => {
  const pkg = JSON.parse(await read('package.json'));
  assert.notEqual(pkg.private, true);
  assert.equal(pkg.version, '0.1.0');
  assert.equal(pkg.scripts.prepack, 'npm run build');
  assert.match(await read('README.md'), /npm install cursor-library/);
  assert.match(await read('LICENSE'), /Permission is hereby granted, free of charge/);
});
