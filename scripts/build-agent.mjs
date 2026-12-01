// Agent outputs (PRD 8.7):
//   dist/agent/llms.txt, dist/agent/llms-full.txt
//   dist/agent/skill/<package>/SKILL.md and reference/catalog.md
//   dist/agent/<package>-skill.zip (the skill folder, ready to drop into an agent's skills directory)
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { strToU8, zipSync } from 'fflate';
import { buildCatalog } from '../src/catalog/index.js';
import { catalogReference, llmsFull, llmsTxt, skillMarkdown } from '../src/agent/outputs.js';

const catalog = buildCatalog();
const product = catalog.product;
const out = fileURLToPath(new URL('../dist/agent/', import.meta.url));
rmSync(out, { recursive: true, force: true });
const skillDir = join(out, 'skill', product.package);
mkdirSync(join(skillDir, 'reference'), { recursive: true });

const files = {
  'SKILL.md': skillMarkdown(catalog, product),
  'reference/catalog.md': catalogReference(catalog, product),
};
for (const [name, text] of Object.entries(files)) writeFileSync(join(skillDir, name), text);
writeFileSync(join(out, 'llms.txt'), llmsTxt(catalog, product));
writeFileSync(join(out, 'llms-full.txt'), llmsFull(catalog, product));

const zip = zipSync(
  Object.fromEntries(Object.entries(files).map(([n, t]) => [`${product.package}/${n}`, strToU8(t)])),
  { level: 9, mtime: new Date('2026-01-01T00:00:00Z') },
);
writeFileSync(join(out, `${product.package}-skill.zip`), zip);
console.log(`wrote dist/agent: llms.txt, llms-full.txt, skill/${product.package}/ and ${product.package}-skill.zip (${zip.length} B)`);
