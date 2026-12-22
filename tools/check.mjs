// Audit cube/cubecobra-import.csv against cube/primer.md's rules, quotas, and staple floor.
import {
  PATHS, loadConfig, loadOverrides, loadCache, readCsv, overridesFor,
  resolveFlags, stapleInfo, mainboardRows, fixedStationRows, groupOfRow,
  expectedGroups, groupLabel, norm, formatPct,
} from './lib.mjs';
import { classify } from './rules.mjs';

const config = loadConfig();
const overrides = loadOverrides();
const cache = loadCache();
const csv = readCsv();
const main = mainboardRows(csv.rows);
const fixed = fixedStationRows(csv.rows);
const errors = [];
const waivedLog = [];

// Station entries are fixed and outside the 180.
const expectedBasics = new Set(config.station.basics.map(norm));
const expectedDuals = new Set(config.station.duals.map(norm));
const basics = fixed.filter((r) => r.board === 'basics').map((r) => norm(r.name));
const duals = fixed.filter((r) => r.board === 'maybeboard').map((r) => norm(r.name));
for (const n of expectedBasics) if (!basics.includes(n)) errors.push(`station basics missing: ${n}`);
for (const n of expectedDuals) if (!duals.includes(n)) errors.push(`station duals missing: ${n}`);
for (const r of fixed) {
  if (!expectedBasics.has(norm(r.name)) && !expectedDuals.has(norm(r.name))) errors.push(`unexpected non-mainboard row: ${r.name}`);
}
if (fixed.length !== expectedBasics.size + expectedDuals.size) errors.push(`station rows: ${fixed.length} != ${expectedBasics.size + expectedDuals.size}`);

// Quotas.
const expected = expectedGroups(config);
const actual = Object.fromEntries(Object.keys(expected).map((g) => [g, 0]));
const seenNames = new Set();
for (const row of main) {
  const key = norm(row.name);
  if (seenNames.has(key)) errors.push(`duplicate card in mainboard: ${row.name}`);
  seenNames.add(key);
  const card = cache.byName.get(key);
  const g = groupOfRow(row, cache);
  if (g.startsWith('M:')) errors.push(`${row.name}: more than two colors does not fit a quota group`);
  actual[g] = (actual[g] || 0) + 1;
}
if (main.length !== config.total) errors.push(`mainboard total ${main.length} != target ${config.total}`);
for (const [g, want] of Object.entries(expected)) {
  const got = actual[g] || 0;
  if (got !== want) errors.push(`quota ${groupLabel(g)}: ${got} != target ${want}`);
}
for (const g of Object.keys(actual)) {
  if (!(g in expected)) errors.push(`quota unexpected group ${groupLabel(g)}: ${actual[g]}`);
}

// Overrides referencing presence.
for (const o of overrides) {
  if (o.action === 'include' && !seenNames.has(norm(o.card))) errors.push(`include override: ${o.card} is not in the mainboard`);
  if (o.action === 'exclude' && seenNames.has(norm(o.card))) errors.push(`exclude override: ${o.card} is still in the mainboard`);
}

// Per-card rules and staple floor.
const classes = [];
for (const row of main) {
  const card = cache.byName.get(norm(row.name));
  if (!card) { errors.push(`${row.name}: missing from card cache (run refresh)`); continue; }
  const cls = classify(card);
  classes.push(cls);
  const cardOverrides = overridesFor(overrides, card.n);
  const { active, waived } = resolveFlags(cls, cardOverrides);
  const cardErrors = [];
  for (const f of active) cardErrors.push(`${f.id} (${f.label})`);
  for (const f of waived) waivedLog.push(`${card.n}: allowed ${f.id}${cardOverrides.find((o) => o.action === 'allow' && (o.rule === f.id || o.rule === f.rule))?.reason ? ` — ${cardOverrides.find((o) => o.action === 'allow' && (o.rule === f.id || o.rule === f.rule)).reason}` : ''}`);
  const si = stapleInfo(card, cache.stats);
  const stapleAllowed = cardOverrides.some((o) => o.action === 'allow' && o.rule === 'staple');
  if (!si.ok) {
    if (stapleAllowed) waivedLog.push(`${card.n}: allowed staple — ${cardOverrides.find((o) => o.action === 'allow' && o.rule === 'staple').reason}`);
    else cardErrors.push(`staple ${formatPct(si.pct)} < ${si.threshold}% (${si.count}/${si.total})`);
  }
  if (cardErrors.length) errors.push(`${card.n} — ${cardErrors.join('; ')}`);
}

// Descriptive stats for the qualitative principles.
const countRole = (r) => classes.filter((c) => c.roles.includes(r)).length;
const curve = {};
let mvSum = 0;
for (const c of classes) {
  const k = Math.min(8, Math.floor(c.mv));
  curve[k] = (curve[k] || 0) + 1;
  mvSum += c.mv;
}
const avgMv = classes.length ? (mvSum / classes.length).toFixed(2) : '0.00';
const breakdown = Object.entries(expected).map(([g]) => `${groupLabel(g)} ${actual[g] || 0}`).join(' | ');

console.log('=== Staple Box audit ===');
console.log(`mainboard: ${main.length} / ${config.total} | ${breakdown} | avg MV ${avgMv}`);
console.log(`staple snapshot: ${cache.stats.activeCubes} active cubes, ${cache.stats.thresholdPct}% floor (${cache.stats.minCubeCount} cubes), export ${cache.stats.exportAt || cache.stats.cubeDataLastModified || '?'}`);
console.log(`stats: removal ${countRole('removal')} | sweepers ${countRole('sweeper')} | counterspells ${countRole('counterspell')} | modal ${countRole('modal')} | multirole ${countRole('multirole')} | flex ${countRole('flex')} | draw2+ ${countRole('draw2')} | engines ${countRole('engine')} | 3-pip ${classes.filter((c) => c.pips === 3).length} | 4+ pips ${classes.filter((c) => c.pips >= 4).length}`);
console.log(`curve: ${Object.entries(curve).sort((a, b) => +a[0] - +b[0]).map(([k, v]) => `${k}:${v}`).join(' ')}`);
console.log(`overrides waived: ${waivedLog.length}`);
for (const line of waivedLog) console.log(`  allowed: ${line}`);
if (errors.length) {
  console.log(`\nERRORS (${errors.length}):`);
  for (const e of errors) console.log(`  ${e}`);
  process.exitCode = 1;
} else {
  console.log('\nOK: no rule, staple-floor, quota, or station errors.');
}
