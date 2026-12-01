// Builds test/browser/cascade.html: a self-scoring page that loads generated Static CSS
// next to a typical site stylesheet and checks the computed cursor of each element.
// Open it in Chrome, Safari and Firefox (PRD section 11 lists Safari/Firefox as unverified).
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { generateStatic } from '../src/static/index.js';

const dir = fileURLToPath(new URL('../test/browser/', import.meta.url));
rmSync(join(dir, 'cursors'), { recursive: true, force: true });
mkdirSync(join(dir, 'cursors'), { recursive: true });
const { files, cssName } = generateStatic({ family: 'bold-arrow', variant: 'light' });
for (const f of files) writeFileSync(join(dir, 'cursors', f.name), f.contents);

// [expected, label, html]. expected: "normal" | "hover" | "native" | "native:<keyword>"
const CASES = [
  ['normal', 'Paragraph text (I-beam lost: accepted tradeoff)', '<p>Plain paragraph text</p>'],
  ['normal', 'Plain div', '<div>Plain div</div>'],
  ['normal', 'contenteditable (I-beam lost: accepted tradeoff)', '<div contenteditable="true">Editable</div>'],
  ['normal', 'Link without href', '<a>anchor, no href</a>'],
  ['native', 'Text input keeps I-beam', '<input type="text" value="text input">'],
  ['native', 'Textarea keeps I-beam', '<textarea>textarea</textarea>'],
  ['hover', 'Link', '<a href="#x">link</a>'],
  ['hover', 'Button (beats site reset button{cursor:pointer})', '<button>button</button>'],
  ['native:not-allowed', 'Disabled button keeps site not-allowed', '<button disabled>disabled</button>'],
  ['hover', 'role=button', '<div role="button" tabindex="0">role=button</div>'],
  ['native:not-allowed', 'role=button aria-disabled keeps not-allowed', '<div role="button" aria-disabled="true">aria-disabled</div>'],
  ['native:not-allowed', 'Link aria-disabled keeps not-allowed', '<a href="#x" aria-disabled="true">disabled link</a>'],
  ['hover', 'summary', '<details><summary>summary</summary>body</details>'],
  ['hover', 'label', '<label>label</label>'],
  ['hover', 'select', '<select><option>select</option></select>'],
  ['hover', 'checkbox', '<input type="checkbox">'],
  ['native', 'Disabled checkbox', '<input type="checkbox" disabled>'],
  ['hover', 'radio', '<input type="radio">'],
  ['hover', 'submit input', '<input type="submit" value="submit">'],
  ['hover', 'button input', '<input type="button" value="input button">'],
  ['hover', 'data-cursor="hover" opt-in', '<div data-cursor="hover">custom clickable</div>'],
  ['native:zoom-in', 'Site zoom-in cursor survives', '<div class="zoom">zoomable image</div>'],
  ['native:wait', 'Site wait cursor survives', '<div class="busy">loading…</div>'],
  ['hover', 'Link with site class cursor:help (documented tradeoff: hover wins)', '<a href="#x" class="help-link">help link</a>'],
  ['native:auto', 'data-cursor="native" element', '<div data-cursor="native" id="nat">native region</div>'],
  ['native:auto', 'Text inside native region', '<div data-cursor="native"><p>text in native region</p></div>'],
  ['native', 'Link inside native region', '<div data-cursor="native"><a href="#x">link in native region</a></div>'],
  ['native', 'Button inside native region', '<div data-cursor="native"><button>button in native region</button></div>'],
];

const rows = CASES.map(([expect, label, html], i) =>
  `<tr data-expect="${expect}"><td>${i + 1}</td><td>${label}</td><td class="sample">${html}</td><td class="exp">${expect}</td><td class="got"></td><td class="res"></td></tr>`
).join('\n');

const page = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Cascade Test</title>
<link rel="stylesheet" href="cursors/${cssName}">
<style>
/* A typical site stylesheet, loaded AFTER the cursor CSS (worst case). */
button { cursor: pointer; }
button:disabled { cursor: not-allowed; }
[aria-disabled="true"] { cursor: not-allowed; }
.zoom { cursor: zoom-in; }
.busy { cursor: wait; }
.help-link { cursor: help; }

/* Page chrome */
body { font: 14px/1.45 system-ui, -apple-system, "Segoe UI", sans-serif; margin: 0; background: #fafaf9; color: #18181b; }
main { max-width: 1100px; margin: 0 auto; padding: 24px 16px 60px; }
h1 { font-size: 22px; margin: 0 0 4px; }
#summary { font-weight: 600; margin: 8px 0 16px; }
.warn { background: #fef3c7; padding: 8px 12px; border-radius: 8px; }
table { border-collapse: collapse; width: 100%; background: #fff; }
td, th { border-bottom: 1px solid #e4e4e7; padding: 6px 8px; text-align: left; vertical-align: middle; }
td.got { font-family: ui-monospace, monospace; font-size: 12px; color: #52525b; }
.pass { color: #15803d; font-weight: 600; }
.fail { color: #b91c1c; font-weight: 600; }
.sample p, .sample div, .sample details { margin: 0; }
</style>
</head>
<body>
<main>
  <h1>Static cursor cascade test</h1>
  <p>Generated CSS for <code>bold-arrow</code> (light) plus a typical site stylesheet loaded after it. Each row checks the computed cursor. Hover the samples to feel it.</p>
  <p id="env"></p>
  <p id="summary">Running…</p>
  <table>
    <thead><tr><th>#</th><th>Case</th><th>Sample</th><th>Expected</th><th>Computed</th><th></th></tr></thead>
    <tbody>
${rows}
    </tbody>
  </table>
</main>
<script>
(function () {
  var mq = matchMedia('${'(hover: hover) and (pointer: fine) and (forced-colors: none) and (prefers-contrast: no-preference)'}').matches;
  document.getElementById('env').textContent = navigator.userAgent + ' | safety media query matches: ' + mq;
  if (!mq) document.getElementById('env').className = 'warn';

  function kind(value) {
    if (value.indexOf('-normal.svg') !== -1) return 'normal';
    if (value.indexOf('-hover.svg') !== -1) return 'hover';
    return 'native';
  }
  function check(expect, value) {
    var k = kind(value);
    if (expect.indexOf('native') === 0) {
      if (k !== 'native') return false;
      var kw = expect.split(':')[1];
      return !kw || value === kw;
    }
    return k === expect;
  }
  var pass = 0, total = 0;
  function record(row, value) {
    var ok = check(row.dataset.expect, value);
    total++; if (ok) pass++;
    row.querySelector('.got').textContent = value.length > 70 ? value.replace(/url\\("[^"]*\\/([^"\\/]+)"\\)/, 'url($1)') : value;
    var res = row.querySelector('.res');
    res.textContent = ok ? 'PASS' : 'FAIL';
    res.className = 'res ' + (ok ? 'pass' : 'fail');
  }
  document.querySelectorAll('tbody tr').forEach(function (row) {
    var sample = row.querySelector('.sample');
    var el = sample.querySelector('summary') || sample.querySelector('[data-cursor="native"] > *') || sample.firstElementChild;
    record(row, getComputedStyle(el).cursor);
  });

  // Off switch: data-cursor="native" on <html> turns the cursor off everywhere.
  var tb = document.querySelector('tbody');
  function extra(label, expect, fn) {
    var tr = document.createElement('tr');
    tr.dataset.expect = expect;
    tr.innerHTML = '<td>' + (total + 1) + '</td><td>' + label + '</td><td class="sample">(computed)</td><td class="exp">' + expect + '</td><td class="got"></td><td class="res"></td>';
    tb.appendChild(tr);
    record(tr, fn());
  }
  extra('&lt;html&gt; itself (body margin and space below short content)', 'normal', function () { return getComputedStyle(document.documentElement).cursor; });
  document.documentElement.setAttribute('data-cursor', 'native');
  var htmlOff = getComputedStyle(document.documentElement).cursor;
  var bodyOff = getComputedStyle(document.body).cursor;
  var linkOff = getComputedStyle(document.querySelector('a[href="#x"]')).cursor;
  document.documentElement.removeAttribute('data-cursor');
  extra('Off switch: &lt;html data-cursor="native"&gt; itself', 'native:auto', function () { return htmlOff; });
  extra('Off switch: body with &lt;html data-cursor="native"&gt;', 'native:auto', function () { return bodyOff; });
  extra('Off switch: link with &lt;html data-cursor="native"&gt;', 'native', function () { return linkOff; });
  extra('Off switch removed: body is custom again', 'normal', function () { return getComputedStyle(document.body).cursor; });

  var s = document.getElementById('summary');
  s.textContent = (pass === total ? 'PASS ' : 'FAIL ') + pass + '/' + total;
  s.className = pass === total ? 'pass' : 'fail';
  document.title = 'Cascade Test: ' + pass + '/' + total;
})();
</script>
</body>
</html>
`;
writeFileSync(join(dir, 'cascade.html'), page);
console.log(`wrote ${join(dir, 'cascade.html')} (${CASES.length + 5} checks)`);
