// Pre-generates copy-paste CSS for every family and variant (PRD 8.6):
//   dist/static/<family>/<family>-<variant>.css   (SVGs inlined, scope: html, default accent)
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { VARIANTS, generateStatic, listFamilies } from '../src/static/index.js';

const out = fileURLToPath(new URL('../dist/static/', import.meta.url));
rmSync(out, { recursive: true, force: true });

let count = 0;
for (const family of listFamilies()) {
  const dir = join(out, family);
  mkdirSync(dir, { recursive: true });
  for (const variant of VARIANTS) {
    const { css, cssName } = generateStatic({ family, variant, output: 'inline' });
    writeFileSync(join(dir, cssName), css);
    count++;
  }
}
console.log(`wrote ${count} CSS files to ${out}`);
