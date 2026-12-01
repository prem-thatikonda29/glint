// Dot that swells into a wobbly ring on hover, with an elastic overshoot. CSS only.
const SPRINGY = 'cubic-bezier(.34,1.56,.64,1)';
export default {
  name: 'blob',
  css:
    `.cl-blob .cl-main{width:16px;height:16px;border-radius:50%;transition:width .38s ${SPRINGY},height .38s ${SPRINGY},border-radius .38s ease,background-color .2s,opacity .12s,transform .1s}` +
    '.cl-blob.cl-hover .cl-main{width:48px;height:44px;border-radius:42% 58% 55% 45%/50% 42% 58% 50%;background:transparent;border-color:var(--cl-fill);box-shadow:0 0 0 2px var(--cl-key),inset 0 0 0 2px var(--cl-key)}',
};
