// Minified build of the Animated set, with a size budget (PRD 8.5: ~1–5 KB gzipped).
//   dist/animated/index.js      the loader (what a site imports)
//   dist/animated/cursor.js     the runtime, fetched only on mouse devices
//   dist/animated/auto.js       script-tag entry: reads data-* options and calls the loader
// Fails (exit 1) if a file or a family's total download is over budget.
import { build } from 'esbuild';
import { readFileSync, readdirSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';

// Gzipped bytes. PRD 8.5 targets "roughly 1 to 5 KB" for the runtime; 5.25 KB leaves room for the
// scope-wide native-cursor hiding that stops the system cursor flashing between elements.
const BUDGET = { loader: 1024, auto: 1024, runtime: 5376, family: 1024 };
const root = fileURLToPath(new URL('..', import.meta.url));
const outdir = join(root, 'dist/animated');
rmSync(outdir, { recursive: true, force: true });

await build({
  // cursor is also an entry so the runtime keeps a stable name (dist/animated/cursor.js);
  // the loader still reaches it through a dynamic import.
  entryPoints: {
    index: join(root, 'src/animated/index.js'),
    cursor: join(root, 'src/animated/cursor.js'),
    preference: join(root, 'src/animated/preference.js'),
    // Each family is its own small file (PRD 8.5) with a stable name.
    ...Object.fromEntries(
      readdirSync(join(root, 'src/animated/families'))
        .filter((f) => f.endsWith('.js'))
        .map((f) => [`families/${f.slice(0, -3)}`, join(root, 'src/animated/families', f)]),
    ),
  },
  outdir,
  bundle: true,
  splitting: true, // keeps import('./cursor.js') a separate, lazily loaded chunk
  format: 'esm',
  minify: true,
  target: ['chrome100', 'safari15', 'firefox100'],
  chunkNames: '[name]-[hash]',
  legalComments: 'none',
  logLevel: 'warning',
});

// auto.js is built on its own and imports the loader at runtime ("./index.js"), so the
// loader keeps its shape and a script-tag site shares the same cached files as an npm one.
await build({
  entryPoints: { auto: join(root, 'src/animated/auto.js') },
  outdir,
  bundle: true,
  format: 'esm',
  minify: true,
  target: ['chrome100', 'safari15', 'firefox100'],
  legalComments: 'none',
  logLevel: 'warning',
  plugins: [
    {
      name: 'loader-external',
      setup(b) {
        b.onResolve({ filter: /^\.\/index\.js$/ }, () => ({ path: './index.js', external: true }));
      },
    },
  ],
});

const files = readdirSync(outdir, { recursive: true }).filter((f) => f.endsWith('.js')).sort();
let failed = false;
console.log('file'.padEnd(30), 'raw'.padStart(7), 'gzip'.padStart(7), '  budget');
for (const f of files) {
  const buf = readFileSync(join(outdir, f));
  const gz = gzipSync(buf, { level: 9 }).length;
  const budget = f === 'index.js' ? BUDGET.loader : f === 'auto.js' ? BUDGET.auto : f === 'cursor.js' ? BUDGET.runtime : f.startsWith('families/') ? BUDGET.family : null;
  const over = budget && gz > budget;
  if (over) failed = true;
  console.log(f.padEnd(30), String(buf.length).padStart(7), String(gz).padStart(7), budget ? `  ${over ? 'OVER' : 'ok'} (${budget})` : '');
}
// What a mouse user actually downloads per family: loader + runtime + family, with every chunk they import.
const gz = (f) => gzipSync(readFileSync(join(outdir, f)), { level: 9 }).length;
function closure(file, seen = new Set()) {
  if (seen.has(file)) return seen;
  seen.add(file);
  const src = readFileSync(join(outdir, file), 'utf8');
  for (const [, rel] of src.matchAll(/from\s*"(\.{1,2}\/[^"]+)"/g)) {
    closure(join(file, '..', rel).replace(/\\/g, '/'), seen);
  }
  return seen;
}
// Regression guard, not a PRD figure: the PRD targets ~1–5 KB for the module (cursor.js above).
const BUDGET_TOTAL = 7 * 1024;
console.log('\nmouse user downloads (gzip, summed per file):');
for (const fam of files.filter((f) => f.startsWith('families/'))) {
  const all = new Set([...closure('index.js'), ...closure('cursor.js'), ...closure(fam)]);
  const total = [...all].reduce((sum, f) => sum + gz(f), 0);
  const over = total > BUDGET_TOTAL;
  if (over) failed = true;
  console.log(`  ${fam.slice(9, -3).padEnd(12)} ${String(total).padStart(5)} B  ${over ? 'OVER' : 'ok'} (${BUDGET_TOTAL})  ${all.size} files`);
}
console.log('touch devices download: index.js and its chunks only, ' + [...closure('index.js')].reduce((s, f) => s + gz(f), 0) + ' B');

const loader = readFileSync(join(outdir, 'index.js'), 'utf8');
if (!/import\(["']\.\/cursor\.js["']\)/.test(loader)) {
  console.error('The loader must reach the runtime through import("./cursor.js"), not bundle it.');
  failed = true;
}
if (failed) process.exit(1);
