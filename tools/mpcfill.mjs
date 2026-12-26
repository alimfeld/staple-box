// Write cube/mpcfill.txt for mpcfill.com: mainboard once (slice by slice, gallery order), two station sets.
// With config.printProfile, mainboard is the coverage-filtered print subset with @imageID selections.
import { writeFileSync } from 'node:fs';
import {
  ROOT, CATEGORIES, readCsv, loadConfig, loadCache, mainboardRows, norm, sliceBands, sliceTagOf,
  cardCategory, cardSubgroup, subgroupRank,
} from './lib.mjs';
import { COLORS } from './rules.mjs';
import { queryNameForRow } from './mpc-lib.mjs';
import { resolvePrintProfile } from './mpc-profile.mjs';

const args = process.argv.slice(2);
const refresh = args.includes('--refresh');
let sizeArg = null;
for (let i = 0; i < args.length; i++) {
  if (args[i] === '--size') sizeArg = Number(args[++i]);
  else if (args[i].startsWith('--size=')) sizeArg = Number(args[i].slice('--size='.length));
}
if (sizeArg != null && !Number.isInteger(sizeArg)) throw new Error('--size requires an integer cube size');

const { rows } = readCsv();
const config = loadConfig();
const cache = loadCache();
if (sizeArg != null && !config.sizes.includes(sizeArg)) throw new Error(`--size must be one of configured sizes (${config.sizes.join(', ')})`);
if (sizeArg != null && !config.printProfile) throw new Error('--size requires config.printProfile');
const effectiveConfig = sizeArg != null ? { ...config, printProfile: { ...config.printProfile, size: sizeArg } } : config;

const bands = sliceBands(config.sizes);
const bandIndex = new Map(bands.map((b, i) => [b.tag, i]));
const cardFor = (r) => cache.byName.get(norm(r.name));

const keyOf = (r) => {
  const card = cardFor(r);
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

const resolved = effectiveConfig.printProfile
  ? await resolvePrintProfile({ config: effectiveConfig, cache, rows, refresh, refreshCoverage: refresh })
  : null;
const profile = resolved?.data || null;
if (profile?.errors?.length) {
  throw new Error(`print profile conflicts:\n${profile.errors.map((e) => `  ! ${e}`).join('\n')}`);
}

const selectedKeys = profile ? new Set(profile.selectedKeys) : null;
const selectedMain = mainboardRows(rows).filter((r) => !selectedKeys || selectedKeys.has(norm(r.name))).slice().sort(cmp);
const statusOf = (r) => profile?.cardProfiles.get(norm(r.name))?.status;
const main = profile
  ? [...selectedMain.filter((r) => statusOf(r) !== 'replacement'), ...selectedMain.filter((r) => statusOf(r) === 'replacement')]
  : selectedMain;
const station = rows.filter((r) => r.board !== 'mainboard');

function line(r, n) {
  const query = queryNameForRow(r, cardFor(r));
  const key = norm(r.name);
  const entry = profile
    ? (r.board === 'mainboard' ? profile.cardProfiles.get(key) : profile.stationProfiles.get(key))
    : null;
  const imageId = entry?.chosen?.id;
  return `${n}x ${query}${imageId ? `@${imageId}` : ''}`;
}

const out = [...main.map((r) => line(r, 1)), ...station.map((r) => line(r, 2))].join('\n');
writeFileSync(`${ROOT}cube/mpcfill.txt`, `${out}\n`);
const fallbackCount = profile ? [...profile.cardProfiles.values()].filter((e) => e.fallback && ['printed', 'replacement'].includes(e.status)).length : 0;
const profileNote = profile ? ` for ${profile.source} @ ${profile.size} (${profile.missed.length} uncovered/missed, ${profile.replacements.length} replacements${profile.fallbackSources?.length ? `, ${fallbackCount} fallbacks` : ''})` : '';
const refreshNote = refresh ? ', refreshed MPC caches' : '';
console.log(`wrote ${ROOT}cube/mpcfill.txt (${main.length} mainboard${profileNote} + ${station.length} station rows x2${refreshNote})`);
