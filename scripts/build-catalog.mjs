// Writes dist/catalog.json: every Static and Animated cursor with its art, hotspots and options.
import { mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { buildCatalog } from '../src/catalog/index.js';
import { FAMILY_NAMES } from '../src/animated/index.js';

const catalog = buildCatalog();
const animated = catalog.cursors.filter((c) => c.set === 'animated').map((c) => c.id);
const missing = FAMILY_NAMES.filter((n) => !animated.includes(n));
const extra = animated.filter((n) => !FAMILY_NAMES.includes(n));
if (missing.length || extra.length) {
  console.error(`src/animated/families/meta.json is out of step with the loader. Missing: ${missing.join(', ') || 'none'}. Extra: ${extra.join(', ') || 'none'}.`);
  process.exit(1);
}
const out = fileURLToPath(new URL('../dist/', import.meta.url));
mkdirSync(out, { recursive: true });
writeFileSync(`${out}catalog.json`, `${JSON.stringify(catalog, null, 2)}\n`);
console.log(`wrote dist/catalog.json (${catalog.cursors.length} cursors: ${catalog.cursors.length - animated.length} static, ${animated.length} animated)`);
