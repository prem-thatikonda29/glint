// A real arrow (the Static set's bold arrow) with a label chip that sits beside it,
// so the label never covers what's under the pointer.
const D =
  'M4 4L4 19.23Q4 22 6.1 20.2L7.2 19.26Q8.2 18.4 8.75 19.6L9.97 22.24Q10.6 23.6 11.96 22.98L14.03 22.03' +
  'Q15.4 21.4 14.77 20.03L13.65 17.62Q13 16.2 14.56 16.2L15.8 16.2Q18.6 16.2 16.45 14.4Z';
export default {
  name: 'arrow-chip',
  behaviour: () => ({
    pointer() {
      const el = document.createElement('div');
      // Fixed markup from this module; nothing from the page goes in here.
      el.innerHTML =
        `<svg width="32" height="32" viewBox="0 0 32 32" aria-hidden="true"><path d="${D}" style="fill:var(--cl-key);stroke:var(--cl-key)" ` +
        `stroke-width="4" stroke-linejoin="round"/><path d="${D}" style="fill:var(--cl-fill)"/></svg>`;
      return { el, hotspot: [4, 4] };
    },
  }),
  css:
    '.cl-arrow-chip .cl-main{opacity:0;transform:translate(16px,20px)}' +
    '.cl-arrow-chip.cl-label .cl-main,.cl-arrow-chip.cl-direction .cl-main{opacity:1}' +
    '.cl-arrow-chip.cl-label .cl-main{height:26px;padding:0 10px}' +
    '.cl-arrow-chip.cl-direction .cl-main{width:30px;height:30px}' +
    '.cl-arrow-chip .cl-arrow{width:16px;height:16px}' +
    '.cl-arrow-chip.cl-hover .cl-pointer{scale:1.12}' +
    '.cl-arrow-chip.cl-press .cl-main{transform:translate(16px,20px)}',
};
