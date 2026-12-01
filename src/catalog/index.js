// Builds the catalog manifest (dist/catalog.json): one entry per cursor, Static and Animated,
// so the site, the agent prompt builder and the docs all read the same source of truth. Node only.

import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { listFamilies, loadFamily } from '../static/catalog.js';
import { DEFAULT_ACCENT, VARIANTS } from '../static/tokens.js';
import { PACKS } from './packs.js';

export { PACKS };

const ANIMATED_META = fileURLToPath(new URL('../animated/families/meta.json', import.meta.url));
const PRODUCT = fileURLToPath(new URL('../../product.json', import.meta.url));

export function readProduct() {
  return JSON.parse(readFileSync(PRODUCT, 'utf8'));
}

export function buildCatalog() {
  const product = readProduct();
  const packOrder = PACKS.map((p) => p.id);
  const staticEntries = listFamilies().map((id) => {
    const fam = loadFamily(id);
    return {
      id,
      slug: id,
      set: 'static',
      name: fam.name,
      pack: fam.meta.pack ?? 'other',
      archetype: fam.meta.archetype ?? null,
      notes: fam.meta.notes ?? '',
      size: 32,
      states: {
        normal: { svg: fam.states.normal.svg.trim(), hotspot: fam.states.normal.hotspot },
        hover: { svg: fam.states.hover.svg.trim(), hotspot: fam.states.hover.hotspot },
      },
    };
  });
  staticEntries.sort((a, b) => packOrder.indexOf(a.pack) - packOrder.indexOf(b.pack) || a.id.localeCompare(b.id));

  const meta = JSON.parse(readFileSync(ANIMATED_META, 'utf8'));
  const animatedEntries = Object.entries(meta).map(([id, m]) => ({
    id,
    // Animated pages get a prefix: some names (e.g. blob) exist in both sets.
    slug: `animated-${id}`,
    set: 'animated',
    name: m.title,
    pack: 'animated',
    summary: m.summary,
    notes: m.notes ?? '',
    options: m.options ?? [],
    recommendedScope: m.recommendedScope ?? null,
    modes: ['replace', 'enhance'],
  }));

  return {
    product: { name: product.name, package: product.package },
    variants: [...VARIANTS],
    defaultAccent: DEFAULT_ACCENT,
    packs: PACKS.map((p) => ({ ...p, count: [...staticEntries, ...animatedEntries].filter((e) => e.pack === p.id).length })),
    cursors: [...staticEntries, ...animatedEntries],
  };
}
