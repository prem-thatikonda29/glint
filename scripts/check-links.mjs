// Checks every internal link in a built site: href/src in HTML files, and markdown links in
// .txt files (llms.txt). Fragment links (#id) are checked against ids on the target page.
//   node scripts/check-links.mjs site/dist
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';

const root = resolve(process.argv[2] ?? 'site/dist');
if (!existsSync(root)) {
  console.error(`check-links: ${root} does not exist. Build the site first.`);
  process.exit(1);
}
const files = readdirSync(root, { recursive: true }).map(String).filter((f) => statSync(join(root, f)).isFile());
const idCache = new Map();

function targetFile(urlPath) {
  const p = decodeURIComponent(urlPath);
  const candidates = p.endsWith('/') ? [join(root, p, 'index.html')] : [join(root, p), join(root, p, 'index.html'), join(root, `${p}.html`)];
  return candidates.find((c) => existsSync(c) && statSync(c).isFile()) ?? null;
}
function ids(file) {
  if (!idCache.has(file)) {
    const html = readFileSync(file, 'utf8');
    idCache.set(file, new Set([...html.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1])));
  }
  return idCache.get(file);
}

const broken = [];
let checked = 0;
for (const f of files) {
  const isHtml = f.endsWith('.html');
  const isTxt = f.endsWith('.txt');
  if (!isHtml && !isTxt) continue;
  const text = readFileSync(join(root, f), 'utf8');
  const pagePath = `/${f.replace(/index\.html$/, '').replace(/\\/g, '/')}`;
  const links = isHtml
    ? [...text.matchAll(/\s(?:href|src)="([^"]*)"/g)].map((m) => m[1])
    : [...text.matchAll(/\]\(([^)\s]+)\)/g)].map((m) => m[1]);
  for (const raw of links) {
    const link = raw.replace(/&amp;/g, '&');
    if (!link || /^(https?:|mailto:|data:|blob:|javascript:|tel:)/i.test(link) || link.startsWith('//')) continue;
    const url = new URL(link, `http://site${pagePath}`);
    checked++;
    if (url.pathname === pagePath && link.startsWith('#')) {
      if (url.hash && !ids(join(root, f)).has(decodeURIComponent(url.hash.slice(1)))) broken.push(`${f}: ${raw} (no such id)`);
      continue;
    }
    const target = targetFile(url.pathname);
    if (!target) {
      broken.push(`${f}: ${raw}`);
      continue;
    }
    if (url.hash && target.endsWith('.html') && !ids(target).has(decodeURIComponent(url.hash.slice(1)))) {
      broken.push(`${f}: ${raw} (no such id on ${relative(root, target)})`);
    }
  }
}
if (broken.length) {
  console.error(`check-links: ${broken.length} broken of ${checked} internal links:\n  ${broken.join('\n  ')}`);
  process.exit(1);
}
console.log(`check-links: ${checked} internal links OK across ${files.filter((f) => /\.(html|txt)$/.test(f)).length} pages`);
