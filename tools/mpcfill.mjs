// Write cube/mpcfill.txt for mpcfill.com: mainboard once (slice by slice, gallery order), two station sets.
import { writeFileSync } from 'node:fs';
import {
  ROOT, CATEGORIES, readCsv, loadConfig, loadCache, mainboardRows, norm, sliceBands, sliceTagOf,
  cardCategory, cardSubgroup, subgroupRank,
} from './lib.mjs';
import { COLORS } from './rules.mjs';

const { rows } = readCsv();
const config = loadConfig();
const cache = loadCache();
const bands = sliceBands(config.sizes);
const bandIndex = new Map(bands.map((b, i) => [b.tag, i]));

const keyOf = (r) => {
  const card = cache.byName.get(norm(r.name));
  const source = card?.i?.length ? card.i.join('') : (r.Color || '').toUpperCase();
  const colors = COLORS.filter((c) => source.includes(c));
  const type = r.Type || '';
  const category = cardCategory(type, colors);
  const subgroup = cardSubgroup(type, colors);
  return [bandIndex.get(sliceTagOf(r, bands)) ?? bands.length, CATEGORIES.indexOf(category), subgroupRank(category, subgroup), subgroup, Number(r.CMC) || 0, r.name];
};
const cmp = (a, b) => {
  const ka = keyOf(a), kb = keyOf(b);
  for (let i = 0; i < ka.length; i++) {
    if (ka[i] === kb[i]) continue;
    return typeof ka[i] === 'string' ? ka[i].localeCompare(kb[i]) : ka[i] - kb[i];
  }
  return 0;
};
const line = (r, n) => `${n}x ${r.name}`;
const main = mainboardRows(rows).slice().sort(cmp);
const station = rows.filter((r) => r.board !== 'mainboard');
const out = [...main.map((r) => line(r, 1)), ...station.map((r) => line(r, 2))].join('\n');
writeFileSync(`${ROOT}cube/mpcfill.txt`, `${out}\n`);
console.log(`wrote ${ROOT}cube/mpcfill.txt (${main.length} mainboard + ${station.length} station rows x2)`);
