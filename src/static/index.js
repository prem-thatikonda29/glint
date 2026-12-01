// Static generator: turns a cursor family into plain CSS (+ SVG files). No runtime JavaScript.
//
//   import { generateStatic } from 'cursor-library/static';
//   const { files } = generateStatic({ family: 'bold-arrow', variant: 'dark', scope: '#hero' });

import { DEFAULT_CATALOG, listFamilies, loadFamily } from './catalog.js';
import { HOVER_TARGETS, MEDIA, validateScope } from './css.js';
import { generateFromFamily, minifySvg, OUTPUTS, svgDataUri } from './generate.js';
import { DEFAULT_ACCENT, VARIANTS, contrastRatio, recolour, variantColors } from './tokens.js';

export { DEFAULT_ACCENT, DEFAULT_CATALOG, HOVER_TARGETS, MEDIA, VARIANTS };
export { contrastRatio, listFamilies, loadFamily, recolour, validateScope, variantColors };
export { generateFromFamily, minifySvg, OUTPUTS, svgDataUri };

/**
 * @param {object} options
 * @param {string} options.family      family id, e.g. "bold-arrow"
 * @param {'light'|'dark'|'accent'} [options.variant='light']
 * @param {string} [options.accent='#2F6BFF']
 * @param {string} [options.scope='html']  selector the cursor applies within (html = the whole window)
 * @param {'files'|'inline'} [options.output='files']  separate SVG files, or data URIs in the CSS
 * @param {string} [options.catalogDir]
 * @returns {{ css: string, cssName: string, files: {name: string, contents: string}[], colors: object }}
 */
export function generateStatic(options = {}) {
  const {
    family,
    variant = 'light',
    accent = DEFAULT_ACCENT,
    scope = 'html',
    output = 'files',
    catalogDir = DEFAULT_CATALOG,
  } = options;
  if (!family) throw new Error('Pass a family id, e.g. { family: "bold-arrow" }.');
  if (!VARIANTS.includes(variant)) throw new Error(`Unknown variant "${variant}". Use one of: ${VARIANTS.join(', ')}.`);
  if (!OUTPUTS.includes(output)) throw new Error(`Unknown output "${output}". Use "files" or "inline".`);

  return generateFromFamily(loadFamily(family, catalogDir), { variant, accent, scope, output });
}
