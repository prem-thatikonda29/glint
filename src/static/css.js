// CSS rules for the Static set (PRD 8.2). Findings from the Cursor Lab are baked in:
// - no universal selector applying the cursor, no !important (they override every native state)
// - normal specificity on targets, not zero-specificity :where() (site resets like
//   `button { cursor: pointer }` would win)
// - disabled controls excluded so a site's not-allowed survives
// - controls the UA sets to the default arrow are named explicitly
// - every url cursor ends with a keyword fallback

export const MEDIA =
  '(hover: hover) and (pointer: fine) and (forced-colors: none) and (prefers-contrast: no-preference)';

/** Elements that get the hover cursor. */
export const HOVER_TARGETS = Object.freeze([
  'a[href]:not([aria-disabled="true"])',
  'area[href]',
  'button:not(:disabled)',
  '[role="button"]:not([aria-disabled="true"])',
  'summary',
  'label',
  'select:not(:disabled)',
  'input[type="checkbox"]:not(:disabled)',
  'input[type="radio"]:not(:disabled)',
  'input[type="submit"]:not(:disabled)',
  'input[type="button"]:not(:disabled)',
  'input[type="reset"]:not(:disabled)',
  'input[type="image"]:not(:disabled)',
  '[data-cursor="hover"]',
]);

// Opt-out region. Wrapped in :where() so excluding it adds no specificity;
// the targets themselves keep normal specificity. The `*` only narrows the
// exclusion to descendants; it never applies a cursor.
export const NATIVE_REGION = ':where([data-cursor="native"], [data-cursor="native"] *)';

/** Split a selector list on top-level commas (ignores commas inside (), [] and quotes). */
export function splitSelectorList(list) {
  const parts = [];
  let depth = 0;
  let quote = null;
  let current = '';
  for (const ch of list) {
    if (quote) {
      if (ch === quote) quote = null;
    } else if (ch === '"' || ch === "'") {
      quote = ch;
    } else if (ch === '(' || ch === '[') {
      depth++;
    } else if (ch === ')' || ch === ']') {
      depth--;
    } else if (ch === ',' && depth === 0) {
      parts.push(current.trim());
      current = '';
      continue;
    }
    current += ch;
  }
  parts.push(current.trim());
  return parts.filter(Boolean);
}

export function validateScope(scope) {
  const s = String(scope ?? '').trim();
  if (!s) throw new Error('Scope must be a CSS selector, e.g. "html" or "#hero".');
  if (/[{};<@\\]|\/\*|!important/i.test(s)) throw new Error(`Scope "${scope}" contains characters a selector can't have.`);
  if (/(^|[\s,>+~(])\*(?![=\]])/.test(s)) throw new Error('Scope may not use the universal selector *.');
  const parts = splitSelectorList(s);
  if (!parts.length) throw new Error(`Scope "${scope}" is empty.`);
  return parts;
}

function cursorValue(url, [x, y], fallback) {
  return `url("${url}") ${x} ${y}, ${fallback}`;
}

/**
 * @param {object} o
 * @param {string} o.normalUrl
 * @param {string} o.hoverUrl
 * @param {[number, number]} o.normalHotspot
 * @param {[number, number]} o.hoverHotspot
 * @param {string} [o.scope]
 * @param {string} [o.header] comment text
 */
export function buildCss({ normalUrl, hoverUrl, normalHotspot, hoverHotspot, scope = 'html', header = '' }) {
  const roots = validateScope(scope);
  const rootSel = roots.map((r) => `${r}:not(${NATIVE_REGION})`).join(',\n  ');
  const within = `:where(${roots.join(', ')})`;
  const hoverSel = HOVER_TARGETS.map((t) => `${within} ${t}:not(${NATIVE_REGION})`).join(',\n  ');
  const comment = header ? `/* ${header.replace(/\*\//g, '* /')} */\n` : '';
  return `${comment}@media ${MEDIA} {
  ${rootSel} {
    cursor: ${cursorValue(normalUrl, normalHotspot, 'default')};
  }

  ${hoverSel} {
    cursor: ${cursorValue(hoverUrl, hoverHotspot, 'pointer')};
  }

  [data-cursor="native"] {
    cursor: auto;
  }
}
`;
}
