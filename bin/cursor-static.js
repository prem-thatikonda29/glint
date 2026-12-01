#!/usr/bin/env node
import { mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { DEFAULT_ACCENT, VARIANTS, generateStatic, listFamilies, loadFamily } from '../src/static/index.js';

const HELP = `cursor-static: generate Static set cursors (CSS + SVG, no JavaScript)

Usage
  cursor-static <family> --out <dir> [options]   write CSS and SVG files
  cursor-static <family> --inline [options]      print one CSS file with the SVGs inlined
  cursor-static --list                           list families

Options
  --variant <name>   ${VARIANTS.join(' | ')} (default: light)
  --accent <hex>     accent colour for the accent variant and details (default: ${DEFAULT_ACCENT})
  --scope <selector> where the cursor applies, e.g. "#hero" or ".marketing" (default: html, the whole window)
  --inline           inline the SVGs as data URIs in one CSS file
  --out <dir>        directory to write into
  -h, --help         show this help

Examples
  cursor-static bold-arrow --out public/cursors
  cursor-static dot --variant dark --scope "#hero" --inline > hero-cursor.css
`;

function fail(message) {
  process.stderr.write(`cursor-static: ${message}\n`);
  process.exit(1);
}

let args;
try {
  args = parseArgs({
    allowPositionals: true,
    options: {
      variant: { type: 'string', default: 'light' },
      accent: { type: 'string', default: DEFAULT_ACCENT },
      scope: { type: 'string', default: 'html' },
      inline: { type: 'boolean', default: false },
      out: { type: 'string' },
      list: { type: 'boolean', default: false },
      help: { type: 'boolean', short: 'h', default: false },
    },
  });
} catch (err) {
  fail(`${err.message}\n\n${HELP}`);
}

const { values: opt, positionals } = args;

if (opt.help) {
  process.stdout.write(HELP);
  process.exit(0);
}

if (opt.list) {
  for (const id of listFamilies()) {
    process.stdout.write(`${id.padEnd(16)}${loadFamily(id).name}\n`);
  }
  process.exit(0);
}

const [family] = positionals;
if (!family) fail(`missing family.\n\n${HELP}`);
if (!opt.inline && !opt.out) fail('pass --out <dir> to write files, or --inline to print a single CSS file.');

let result;
try {
  result = generateStatic({
    family,
    variant: opt.variant,
    accent: opt.accent,
    scope: opt.scope,
    output: opt.inline ? 'inline' : 'files',
  });
} catch (err) {
  fail(err.message);
}

if (!opt.out) {
  process.stdout.write(result.css);
  process.exit(0);
}

const dir = resolve(opt.out);
mkdirSync(dir, { recursive: true });
for (const file of result.files) {
  const path = join(dir, file.name);
  writeFileSync(path, file.contents);
  process.stderr.write(`wrote ${path}\n`);
}
