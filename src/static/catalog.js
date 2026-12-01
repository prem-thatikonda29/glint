// Loads cursor families (art/families/<id>/) and checks them against the art style guide.

import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { SOURCE } from './tokens.js';

export const DEFAULT_CATALOG = fileURLToPath(new URL('../../art/families/', import.meta.url));
export const STATES = Object.freeze(['normal', 'hover']);

const ID = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const FORBIDDEN = /<(filter|mask|clipPath|linearGradient|radialGradient|pattern|style|text|image|use|script|foreignObject)\b/i;
const TOKEN_HEX = new Set(Object.values(SOURCE).map((h) => h.toUpperCase()));

export function listFamilies(dir = DEFAULT_CATALOG) {
  return readdirSync(dir, { withFileTypes: true })
    .filter((d) => d.isDirectory() && ID.test(d.name) && existsSync(join(dir, d.name, 'meta.json')))
    .map((d) => d.name)
    .sort();
}

export function validateSvg(svg, where = 'SVG') {
  const root = /<svg\b[^>]*>/i.exec(svg)?.[0];
  if (!root) throw new Error(`${where}: no <svg> element.`);
  if (!/\swidth="32"/.test(root) || !/\sheight="32"/.test(root)) {
    throw new Error(`${where}: root needs width="32" height="32" (browsers ignore SVG cursors without them).`);
  }
  if (!/\sviewBox="0 0 32 32"/.test(root)) throw new Error(`${where}: root needs viewBox="0 0 32 32".`);
  const bad = FORBIDDEN.exec(svg);
  if (bad) throw new Error(`${where}: <${bad[1]}> is not allowed in cursor art.`);
  if (/\b(opacity|fill-opacity|stroke-opacity)\s*=/.test(svg)) throw new Error(`${where}: opacity is not allowed.`);
  for (const [, attr, value] of svg.matchAll(/\b(fill|stroke)="([^"]*)"/g)) {
    if (value !== 'none' && !TOKEN_HEX.has(value.toUpperCase())) {
      throw new Error(`${where}: ${attr}="${value}" is not a token colour (${[...TOKEN_HEX].join(', ')}).`);
    }
  }
}

function validateHotspot(h, where) {
  const ok = Array.isArray(h) && h.length === 2 && h.every((v) => Number.isInteger(v) && v >= 0 && v <= 31);
  if (!ok) throw new Error(`${where}: hotspot must be [x, y] whole numbers from 0 to 31.`);
  return h;
}

export function loadFamily(id, dir = DEFAULT_CATALOG) {
  if (!ID.test(String(id))) throw new Error(`Invalid family id "${id}". Ids are kebab-case, e.g. bold-arrow.`);
  const base = join(dir, id);
  if (!existsSync(join(base, 'meta.json'))) {
    throw new Error(`Unknown family "${id}". Available: ${listFamilies(dir).join(', ')}.`);
  }
  const meta = JSON.parse(readFileSync(join(base, 'meta.json'), 'utf8'));
  const states = {};
  for (const state of STATES) {
    const file = join(base, `${id}-${state}.svg`);
    const svg = readFileSync(file, 'utf8');
    validateSvg(svg, `${id}-${state}.svg`);
    states[state] = { svg, hotspot: validateHotspot(meta.states?.[state]?.hotspot, `${id} ${state}`) };
  }
  return { id, name: meta.name ?? id, meta, states };
}
