// Dot that stretches along the direction of movement and rounds out when it stops.
// Inlined (not imported from ../core.js) so the shared logic stays inside the runtime file.
const smoothing = (dt, tau) => 1 - Math.exp(-Math.max(0, dt) / tau);

export default {
  name: 'squish',
  css:
    // No transform transition: the stretch is written every frame.
    '.cl-squish .cl-main{width:16px;height:16px;transition:width .18s,height .18s,background-color .18s,opacity .12s}' +
    '.cl-squish.cl-hover .cl-main{width:44px;height:44px;background:transparent;border-color:var(--cl-fill);box-shadow:0 0 0 2px var(--cl-key),inset 0 0 0 2px var(--cl-key)}',
  behaviour: () => {
    let px = null;
    let py = 0;
    let vx = 0; // smoothed pointer velocity, px/s
    let vy = 0;
    return {
      /** Returns true while the dot is still stretched (keeps the frame loop running). */
      frame(f) {
        if (px === null) {
          px = f.x;
          py = f.y;
        }
        const k = smoothing(f.dt, 60);
        vx += (((f.x - px) / f.dt) * 1000 - vx) * k;
        vy += (((f.y - py) / f.dt) * 1000 - vy) * k;
        px = f.x;
        py = f.y;
        const stretch = 1 + Math.min(Math.hypot(vx, vy) / 2400, 0.6);
        if (f.calm || !f.idle || stretch < 1.004) {
          f.main.style.transform = '';
          return !f.calm && f.idle && stretch >= 1.004;
        }
        f.main.style.transform =
          `translate(-50%,-50%) rotate(${Math.atan2(vy, vx).toFixed(3)}rad) ` +
          `scale(${stretch.toFixed(3)},${(1 / stretch).toFixed(3)})`;
        return true;
      },
      state(next, main) {
        if (next !== 'idle') main.style.transform = '';
      },
    };
  },
};
