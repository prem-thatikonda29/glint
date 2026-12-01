// Copies the library's build outputs into public/ so the site serves them as plain files:
//   public/catalog.json, public/llms.txt, public/llms-full.txt, public/agent/<pkg>-skill.zip
//   public/lib/animated/**        the compiled Animated set (what the Animated zip download contains)
//   public/lib/animated/manifest.json   per family: the files a script-tag site needs
// Run `npm run build` at the repository root first (the root site:build / site:dev scripts do).
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { join, posix } from 'node:path';
import { fileURLToPath } from 'node:url';

const site = fileURLToPath(new URL('..', import.meta.url));
const root = join(site, '..');
const dist = join(root, 'dist');
const pub = join(site, 'public');
const product = JSON.parse(readFileSync(join(root, 'product.json'), 'utf8'));

for (const f of ['catalog.json', 'agent/llms.txt', `agent/${product.package}-skill.zip`, 'animated/auto.js']) {
  if (!existsSync(join(dist, f))) {
    console.error(`site sync: dist/${f} is missing. Run \`npm run build\` in the repository root first.`);
    process.exit(1);
  }
}

cpSync(join(dist, 'catalog.json'), join(pub, 'catalog.json'));
cpSync(join(dist, 'agent/llms.txt'), join(pub, 'llms.txt'));
cpSync(join(dist, 'agent/llms-full.txt'), join(pub, 'llms-full.txt'));
mkdirSync(join(pub, 'agent'), { recursive: true });
cpSync(join(dist, `agent/${product.package}-skill.zip`), join(pub, `agent/${product.package}-skill.zip`));

const animatedOut = join(pub, 'lib/animated');
rmSync(animatedOut, { recursive: true, force: true });
cpSync(join(dist, 'animated'), animatedOut, { recursive: true });

// Static import closure of a file in dist/animated (relative imports only).
function closure(file, seen = new Set()) {
  if (seen.has(file)) return seen;
  seen.add(file);
  const src = readFileSync(join(animatedOut, file), 'utf8');
  for (const [, rel] of src.matchAll(/(?:from|import)\s*"(\.{1,2}\/[^"]+)"/g)) {
    if (/families\//.test(rel) && !file.startsWith('families/')) continue; // other families load on demand only
    closure(posix.normalize(posix.join(posix.dirname(file), rel)), seen);
  }
  return seen;
}
const families = readdirSync(join(animatedOut, 'families')).filter((f) => f.endsWith('.js')).map((f) => f.slice(0, -3));
const manifest = {};
for (const fam of families) {
  const files = new Set([...closure('auto.js'), ...closure('index.js'), ...closure('cursor.js'), ...closure(`families/${fam}.js`), 'preference.js']);
  manifest[fam] = [...files].sort();
}
writeFileSync(join(animatedOut, 'manifest.json'), `${JSON.stringify(manifest, null, 2)}\n`);

// Contributor docs images.
mkdirSync(join(pub, 'docs-img'), { recursive: true });
cpSync(join(root, 'docs/img'), join(pub, 'docs-img'), { recursive: true });

console.log(`site sync: catalog, agent files and dist/animated (${families.length} families) copied to public/`);
