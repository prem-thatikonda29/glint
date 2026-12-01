// Pack labels and notes shared by the catalog, the site and the agent outputs.
// (Static packs mirror art/_tools/build_preview.py.)
export const PACKS = Object.freeze([
  { id: 'core', label: 'Core arrows', set: 'static', note: 'Everyday pointers.' },
  { id: 'marks', label: 'Marks', set: 'static', note: 'Centred marks; hotspot in the middle.' },
  { id: 'geometric', label: 'Geometric', set: 'static', note: 'Hover: outline around a light inside and an accent core.' },
  { id: 'pixel', label: 'Pixel', set: 'static', note: '2 px blocks and a stepped keyline. Hover grows by whole blocks.' },
  { id: 'sketch', label: 'Sketch', set: 'static', note: 'Hand-drawn wobble. Hover fills in.' },
  { id: 'playful', label: 'Playful', set: 'static', note: 'Shapes for playful sites. Hover grows or adds a mark.' },
  { id: 'duotone', label: 'Duotone', set: 'static', note: 'Accent core that grows on hover.' },
  { id: 'animated', label: 'Animated', set: 'animated', note: 'Morph, trail, label and arrow cursors. The runtime loads for a fine, hover-capable primary pointer when accessibility settings allow it.' },
]);
