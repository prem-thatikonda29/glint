// Like dot-ring, but the ring follows on a spring: a small overshoot, then it settles.
const K = 220; // stiffness (1/s²)
const C = 20; // damping (1/s); critical would be ~29.7, so this overshoots a little

export default {
  name: 'elastic',
  parts: ['ring'],
  css:
    '.cl-elastic .cl-main{width:10px;height:10px}' +
    '.cl-elastic.cl-hover .cl-ring{width:52px;height:52px}' +
    '.cl-enhance.cl-hover.cl-elastic .cl-main{opacity:0}',
  behaviour: () => ({
    // Semi-implicit Euler in ≤4 ms substeps, so the spring feels the same at any frame rate.
    trail(t, dt) {
      const h = Math.min(dt, 64) / 1000;
      const steps = Math.max(1, Math.ceil(h * 240));
      const s = h / steps;
      for (let i = 0; i < steps; i++) {
        t.vx += (K * (t.x - t.rx) - C * t.vx) * s;
        t.vy += (K * (t.y - t.ry) - C * t.vy) * s;
        t.rx += t.vx * s;
        t.ry += t.vy * s;
      }
    },
  }),
};
