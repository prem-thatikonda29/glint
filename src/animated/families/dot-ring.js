// Exact dot plus a ring that trails behind. In enhance mode it is just the trailing ring.
export default {
  name: 'dot-ring',
  parts: ['ring'],
  css:
    '.cl-dot-ring .cl-main{width:10px;height:10px}' +
    '.cl-dot-ring.cl-hover .cl-ring{width:52px;height:52px}' +
    '.cl-enhance.cl-hover.cl-dot-ring .cl-main{opacity:0}',
};
