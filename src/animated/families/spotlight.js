// Dot with a soft accent glow that trails it. Meant for one section (pass a scope):
// the PRD allows a single section-scoped spotlight. Decorative only; no blend modes.
export default {
  name: 'spotlight',
  parts: ['glow'],
  css:
    '.cl-spotlight .cl-main{width:10px;height:10px}' +
    '.cl-glow{position:absolute;left:0;top:0;width:260px;height:260px;border-radius:50%;' +
    'background:radial-gradient(circle,var(--cl-accent) 0,transparent 65%);opacity:.2;transform:translate(-50%,-50%);transition:opacity .2s}' +
    '.cl-spotlight.cl-hover .cl-glow{opacity:.32}' +
    '.cl-spotlight.cl-hover .cl-main{width:22px;height:22px;box-shadow:0 0 0 3px var(--cl-accent)}' +
    '.cl-enhance.cl-spotlight .cl-main{opacity:0}',
};
