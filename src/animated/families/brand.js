// The site's own image as the pointer:
//   createCursor({ family: brand, brand: { src, hotspot: [x, y], size: 32, hoverSrc } })
// It's an <img>, so a supplied SVG can't run script. Labels and arrows still work.
export default {
  name: 'brand',
  css:
    '.cl-brand .cl-main{opacity:0}' +
    '.cl-brand.cl-label .cl-main,.cl-brand.cl-direction .cl-main{opacity:1}' +
    '.cl-brand.cl-label .cl-pointer,.cl-brand.cl-direction .cl-pointer{opacity:0}' +
    '.cl-brand.cl-hover .cl-pointer:not([data-has-hover]){scale:1.3;filter:drop-shadow(0 0 5px var(--cl-accent))}',
  behaviour: (options) => {
    const b = options.brand;
    if (!b || typeof b.src !== 'string' || !b.src) {
      throw new Error('[cursor-library] the brand family needs options.brand.src (an image URL).');
    }
    const size = b.size ?? 32;
    if (!Number.isInteger(size) || size < 8 || size > 64) throw new Error('[cursor-library] brand.size must be 8–64.');
    const hotspot = b.hotspot ?? [0, 0];
    if (!hotspot.every((v) => Number.isFinite(v) && v >= 0 && v <= size)) {
      throw new Error('[cursor-library] brand.hotspot must be [x, y] inside the image.');
    }
    const hoverSrc = typeof b.hoverSrc === 'string' ? b.hoverSrc : null;
    let img = null;
    return {
      pointer() {
        img = document.createElement('img');
        img.alt = '';
        img.draggable = false;
        img.width = img.height = size;
        img.setAttribute('src', b.src);
        if (hoverSrc) img.setAttribute('data-has-hover', '');
        return { el: img, hotspot };
      },
      state(next) {
        if (!img || !hoverSrc) return;
        const want = next === 'hover' ? hoverSrc : b.src;
        if (img.getAttribute('src') !== want) img.setAttribute('src', want);
      },
    };
  },
};
