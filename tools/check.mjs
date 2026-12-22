// Audit cube/cubecobra-import.csv against cube/primer.md's rules, quotas, and staple floor.
import { execFileSync } from 'node:child_process';
import {
  PATHS, ROOT, loadConfig, loadOverrides, loadCache, readCsv, overridesFor,
  resolveFlags, stapleInfo, mainboardRows, fixedStationRows, groupOfRow,
  expectedGroups, groupLabel, groupOfCard, norm, formatPct, structureCounts, eloSummary, BALANCE,
  classifyCard, cardSignals,
} from './lib.mjs';
import { cardType, themeTags, ORACLE_TAG_CHECKS, FUNCTIONAL_TAG_FAMILIES, COLORS, nearDuplicateClusters } from './rules.mjs';

// Soft sanity thresholds (percentages of the mainboard unless noted).
const CHECKS = {
  creatures: [45, 65],
  removal: [15, 30],
  sweepersMax: 8,
  counterspellsMax: 10,
  multiroleMin: 15,
  curveBucketMax: 35,
  avgMv: [2.3, 3.2],
  expensiveMax: 20,
  functionalFamilyMax: 2,
};
const strict = process.argv.includes('--strict');

const config = loadConfig();
const overrides = loadOverrides();
const cache = loadCache();
const csv = readCsv();
const main = mainboardRows(csv.rows);
const fixed = fixedStationRows(csv.rows);
const errors = [];
const warnings = [];
const waivedLog = [];
if (!cache.tagsLoaded) warnings.push('oracle tag cache missing; run node tools/refresh.mjs to enable tag warnings');
const tagCheckBySlug = new Map(ORACLE_TAG_CHECKS.map((t) => [t.slug, t]));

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
  if (g.startsWith('X:')) errors.push(`${row.name}: more than two colors does not fit a quota group`);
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

// Overrides referencing presence and hygiene.
const overridesByCard = new Map();
for (const o of overrides) {
  if (o.action === 'include' && !seenNames.has(norm(o.card))) errors.push(`include override: ${o.card} is not in the mainboard`);
  if (o.action === 'exclude' && seenNames.has(norm(o.card))) errors.push(`exclude override: ${o.card} is still in the mainboard`);
  const key = norm(o.card);
  if (!overridesByCard.has(key)) overridesByCard.set(key, []);
  overridesByCard.get(key).push(o);
  const card = cache.byName.get(key);
  if (!card) warnings.push(`override card not in cache: ${o.card}`);
  else if (o.action === 'allow' && o.rule !== 'staple' && o.rule !== 'duplicate' && !classifyCard(cache, card).flags.some((f) => f.id === o.rule || f.rule === o.rule)) {
    warnings.push(`stale allow override: ${card.n} no longer has rule ${o.rule}`);
  }
}
for (const list of overridesByCard.values()) {
  const actions = new Set(list.map((o) => o.action));
  const name = list[0].card;
  if (actions.has('include') && actions.has('exclude')) warnings.push(`overrides conflict for ${name}: include + exclude`);
  if (actions.has('allow') && actions.has('exclude')) warnings.push(`overrides conflict for ${name}: allow + exclude`);
}

// Per-card rules and staple floor.
const classes = [];
const cardTags = [];
let creatureCount = 0;
for (const row of main) {
  const card = cache.byName.get(norm(row.name));
  if (!card) { errors.push(`${row.name}: missing from card cache (run refresh)`); continue; }
  const cls = classifyCard(cache, card);
  classes.push(cls);
  cardTags.push(themeTags(card, cardSignals(cache, card)));
  if (/\bcreature\b/i.test(cardType(card))) creatureCount++;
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
  for (const slug of cache.tags[card.o] || []) {
    const t = tagCheckBySlug.get(slug);
    if (t) warnings.push(`${card.n}: oracle tag ${t.slug} (${t.rule}: ${t.label}) — review (may be allowed; confirms the open-ended categories)`);
  }
  if (!row.Set || !row['Collector Number']) warnings.push(`CSV row missing Set/Collector Number: ${row.name}`);
  if (row.Color && !/^[WUBRG]{1,2}$/.test(row.Color)) warnings.push(`CSV row invalid Color for ${row.name}: ${row.Color}`);
}

// Pool structure (enforced) and power balance (advisory).
const mainCards = main.map((row) => cache.byName.get(norm(row.name))).filter(Boolean);
const duplicateExempt = (card) => overridesFor(overrides, card.n).some((o) => o.action === 'allow' && o.rule === 'duplicate');
for (const members of nearDuplicateClusters(mainCards, cache.functionalTags)) {
  const active = members.filter((c) => !duplicateExempt(c));
  if (active.length > 1) warnings.push(`near-duplicates: ${active.map((c) => c.n).join(', ')}`);
}
const familyCounts = {};
for (const card of mainCards) {
  for (const tag of cache.functionalTags[card.o] || []) {
    if (!FUNCTIONAL_TAG_FAMILIES.some((t) => t.slug === tag)) continue;
    const key = `${tag}|${groupOfCard(card)}`;
    familyCounts[key] = (familyCounts[key] || 0) + 1;
  }
}
for (const [key, n] of Object.entries(familyCounts)) {
  if (n > CHECKS.functionalFamilyMax) {
    const [tag, g] = key.split('|');
    warnings.push(`functional family ${tag}: ${n} cards in ${groupLabel(g)} (> ${CHECKS.functionalFamilyMax})`);
  }
}
const sc = structureCounts(mainCards);
if (sc.creatures < config.structure.creaturesMin || sc.creatures > config.structure.creaturesMax) errors.push(`structure: ${sc.creatures} creatures outside ${config.structure.creaturesMin}-${config.structure.creaturesMax}`);
for (const c of COLORS) {
  const n = sc.perColor[c];
  if (n < config.structure.perColorCreatureMin || n > config.structure.perColorCreatureMax) {
    errors.push(`structure: ${c} has ${n} creatures, outside ${config.structure.perColorCreatureMin}-${config.structure.perColorCreatureMax}`);
  }
}
const elo = eloSummary(mainCards);
if (elo.spread > BALANCE.eloSpreadMax) {
  const byColor = Object.entries(elo.perColor).sort((a, b) => b[1] - a[1]);
  warnings.push(`balance: per-color average Elo spread ${elo.spread} > ${BALANCE.eloSpreadMax} (${byColor.map(([c, v]) => `${c} ${v}`).join(', ')})`);
}
for (const card of elo.outliers) {
  warnings.push(`balance: power outlier ${card.n} (Elo ${Math.round(card.elo)} > median ${Math.round(elo.median)} + ${BALANCE.eloOutlierDelta})`);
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
const pct = (n) => (classes.length ? (n / classes.length) * 100 : 0);
const pctStr = (n) => `${pct(n).toFixed(1)}%`;
const tagCount = (pred) => cardTags.filter(pred).length;

// Theme coverage: answers vs targets in the pool.
const themes = [
  ['artifact', tagCount((t) => t.has('artifact-target')), tagCount((t) => t.has('artifact-dedicated')), tagCount((t) => t.has('artifact-answer') && !t.has('artifact-dedicated'))],
  ['enchantment', tagCount((t) => t.has('enchantment-target')), tagCount((t) => t.has('enchantment-dedicated')), tagCount((t) => t.has('enchantment-answer') && !t.has('enchantment-dedicated'))],
  ['graveyard', tagCount((t) => t.has('graveyard-target') && !t.has('graveyard-hate')), tagCount((t) => t.has('graveyard-hate')), 0],
  ['lifegain', tagCount((t) => t.has('lifegain-target') && !t.has('lifegain-hate')), tagCount((t) => t.has('lifegain-hate')), 0],
  ['flying', tagCount((t) => t.has('flying-target')), tagCount((t) => t.has('flying-reach')), tagCount((t) => t.has('flying-target') && !t.has('flying-reach'))],
];
const themeSummary = [];
for (const [label, targets, dedicated, flex] of themes) {
  const answers = dedicated + flex;
  themeSummary.push(`${label} ${targets} targets / ${dedicated} dedicated + ${flex} flex`);
  if (targets === 0 && answers > 0) warnings.push(`theme ${label}: ${answers} answer(s) but 0 targets`);
  else if (targets > 0 && answers === 0) warnings.push(`theme ${label}: ${targets} target(s) but 0 answers`);
  else if (dedicated > targets) warnings.push(`theme ${label}: ${dedicated} dedicated answers for ${targets} target(s)`);
}

// Composition guardrails.
const shareCheck = (label, count, [lo, hi]) => {
  if (pct(count) < lo || pct(count) > hi) warnings.push(`${label} share ${pctStr(count)} outside ${lo}-${hi}%`);
};
shareCheck('creature', creatureCount, CHECKS.creatures);
shareCheck('removal', countRole('removal'), CHECKS.removal);
if (pct(countRole('sweeper')) > CHECKS.sweepersMax) warnings.push(`sweeper share ${pctStr(countRole('sweeper'))} > ${CHECKS.sweepersMax}%`);
if (pct(countRole('counterspell')) > CHECKS.counterspellsMax) warnings.push(`counterspell share ${pctStr(countRole('counterspell'))} > ${CHECKS.counterspellsMax}%`);
if (pct(countRole('multirole')) < CHECKS.multiroleMin) warnings.push(`multirole share ${pctStr(countRole('multirole'))} < ${CHECKS.multiroleMin}%`);
for (const [role, label] of [['removal', 'removal'], ['selection', 'card selection'], ['evasion', 'evasion'], ['counterspell', 'counterspells']]) {
  if (countRole(role) === 0) warnings.push(`core role missing: ${label}`);
}

// Curve sanity.
if (!curve[1]) warnings.push('curve has no 1-mana cards');
if (!curve[2]) warnings.push('curve has no 2-mana cards');
for (const [mv, n] of Object.entries(curve)) {
  if (pct(n) > CHECKS.curveBucketMax) warnings.push(`curve bucket MV ${mv} is ${pctStr(n)} (> ${CHECKS.curveBucketMax}%)`);
}
const avg = classes.length ? mvSum / classes.length : 0;
if (avg < CHECKS.avgMv[0] || avg > CHECKS.avgMv[1]) warnings.push(`average MV ${avgMv} outside ${CHECKS.avgMv[0]}-${CHECKS.avgMv[1]}`);
const expensive = classes.filter((c) => c.mv >= 5).length;
if (pct(expensive) > CHECKS.expensiveMax) warnings.push(`MV 5+ share ${pctStr(expensive)} > ${CHECKS.expensiveMax}%`);

// The list should be a fixed point of the planning tool.
try {
  const planOut = execFileSync(process.execPath, [`${ROOT}tools/plan.mjs`], { encoding: 'utf8' });
  if (!/No changes proposed\./.test(planOut)) warnings.push('plan.mjs proposes changes; run node tools/plan.mjs to review');
} catch {
  warnings.push('plan.mjs reported conflicts; run node tools/plan.mjs to review');
}

console.log('=== Staple Box audit ===');
console.log(`mainboard: ${main.length} / ${config.total} | ${breakdown} | avg MV ${avgMv}`);
console.log(`staple snapshot: ${cache.stats.activeCubes} active cubes, ${cache.stats.thresholdPct}% floor (${cache.stats.minCubeCount} cubes), export ${cache.stats.exportAt || cache.stats.cubeDataLastModified || '?'}`);
console.log(`stats: removal ${countRole('removal')} | sweepers ${countRole('sweeper')} | counterspells ${countRole('counterspell')} | modal ${countRole('modal')} | multirole ${countRole('multirole')} | flex ${countRole('flex')} | draw2+ ${countRole('draw2')} | engines ${countRole('engine')} | 3-pip ${classes.filter((c) => c.pips === 3).length} | 4+ pips ${classes.filter((c) => c.pips >= 4).length}`);
console.log(`curve: ${Object.entries(curve).sort((a, b) => +a[0] - +b[0]).map(([k, v]) => `${k}:${v}`).join(' ')}`);
console.log(`structure: ${sc.creatures} creatures / ${sc.spells} spells | per-color creatures ${COLORS.map((c) => `${c} ${sc.perColor[c]}`).join(' ')}`);
console.log(`power: median Elo ${Math.round(elo.median)} | per-color avg ${Object.entries(elo.perColor).map(([c, v]) => `${c} ${v}`).join(' ')} | spread ${elo.spread}`);
console.log(`themes: ${themeSummary.join(' | ')}`);
console.log(`overrides waived: ${waivedLog.length}`);
for (const line of waivedLog) console.log(`  allowed: ${line}`);
if (warnings.length) {
  console.log(`\nWARNINGS (${warnings.length}):`);
  for (const w of warnings) console.log(`  WARN: ${w}`);
  if (strict) process.exitCode = 1;
}
if (errors.length) {
  console.log(`\nERRORS (${errors.length}):`);
  for (const e of errors) console.log(`  ${e}`);
  process.exitCode = 1;
} else {
  console.log('\nOK: no rule, staple-floor, quota, or station errors.');
}
