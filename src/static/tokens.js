// Colour tokens and variants (docs/art-style-guide.md section 7).
// Drawings use three exact hex values; each variant swaps them for real colours.

export const SOURCE = Object.freeze({ fill: '#111111', keyline: '#FFFFFF', accent: '#2F6BFF' });
export const DEFAULT_ACCENT = '#2F6BFF';
export const VARIANTS = Object.freeze(['light', 'dark', 'accent']);
export const MIN_CONTRAST = 3; // WCAG 1.4.11 non-text contrast

const DARK = '#111111';
const LIGHT = '#FFFFFF';

export function normalizeHex(input) {
  const raw = String(input ?? '').trim();
  const short = /^#?([0-9a-f])([0-9a-f])([0-9a-f])$/i.exec(raw);
  if (short) return `#${short[1]}${short[1]}${short[2]}${short[2]}${short[3]}${short[3]}`.toUpperCase();
  const long = /^#?([0-9a-f]{6})$/i.exec(raw);
  if (long) return `#${long[1]}`.toUpperCase();
  throw new Error(`Invalid colour "${input}". Use a hex value such as #2F6BFF.`);
}

function channel(hex2) {
  const c = parseInt(hex2, 16) / 255;
  return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
}

export function luminance(hex) {
  const h = normalizeHex(hex).slice(1);
  return 0.2126 * channel(h.slice(0, 2)) + 0.7152 * channel(h.slice(2, 4)) + 0.0722 * channel(h.slice(4, 6));
}

export function contrastRatio(a, b) {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

/** Real colours for each token in a variant. */
export function variantColors(variant, accent = DEFAULT_ACCENT) {
  const acc = normalizeHex(accent);
  let colors;
  switch (variant) {
    case 'light':
      colors = { fill: DARK, keyline: LIGHT, accent: acc };
      break;
    case 'dark':
      colors = { fill: LIGHT, keyline: DARK, accent: acc };
      break;
    case 'accent': {
      const keyline = contrastRatio(acc, LIGHT) >= contrastRatio(acc, DARK) ? LIGHT : DARK;
      // Accent details take the keyline colour so they don't vanish into an accent body.
      colors = { fill: acc, keyline, accent: keyline };
      break;
    }
    default:
      throw new Error(`Unknown variant "${variant}". Use one of: ${VARIANTS.join(', ')}.`);
  }
  const ratio = contrastRatio(colors.fill, colors.keyline);
  if (ratio < MIN_CONTRAST) {
    throw new Error(`Fill ${colors.fill} and keyline ${colors.keyline} contrast ${ratio.toFixed(2)}:1, below ${MIN_CONTRAST}:1.`);
  }
  return colors;
}

/** Swap the source token colours in an SVG for a variant's colours. */
export function recolour(svg, colors) {
  let out = svg;
  // Go through placeholders so a mapping (e.g. dark fill = #FFFFFF) can't be re-swapped.
  for (const [token, hex] of Object.entries(SOURCE)) {
    out = out.replace(new RegExp(hex, 'gi'), `@@${token}@@`);
  }
  return out.replace(/@@(fill|keyline|accent)@@/g, (_, token) => colors[token]);
}
