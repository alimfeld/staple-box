// Propose (and only with --write apply) cuts and additions to reach the global popularity fill and creature guardrail.
import {
  PATHS, loadConfig, loadOverrides, loadCache, readCsv, writeCsv, overridesFor,
  resolveFlags, stapleInfo, mainboardRows, groupOfRow, groupOfCard, groupLabel,
  norm, formatPct, newRowFromCard, isCreature, classifyCard, comparePopularity, normalizeGuildKey, normalizeTripleKey,
} from './lib.mjs';

const args = process.argv.slice(2);
const write = args.includes('--write') || args.includes('--apply');
const json = args.includes('--json');
const config = loadConfig();
const overrides = loadOverrides();
const cache = loadCache();
const csv = readCsv();
const isExcluded = (name) => overridesFor(overrides, name).some((o) => o.action === 'exclude');
const isForcedInclude = (name) => overridesFor(overrides, name).some((o) => o.action === 'include');

const baselineRows = mainboardRows(csv.rows);
const baselineNames = new Set(baselineRows.map((r) => norm(r.name)));
const fixedRows = csv.rows.filter((r) => r.board !== 'mainboard');

function entryForRow(row) {
  const card = cache.byName.get(norm(row.name));
  const cls = card ? classifyCard(cache, card) : null;
  const o = overridesFor(overrides, row.name);
  const active = card ? resolveFlags(cls, o).active : [];
  const si = card ? stapleInfo(card, cache.stats) : null;
  return { row, card, cls, active, si, group: groupOfRow(row, cache), forcedAdd: false, reason: '' };
}

function isLegal(card) {
  const cls = classifyCard(cache, card);
  const { active } = resolveFlags(cls, overridesFor(overrides, card.n));
  return active.length === 0 && card.pr?.s && card.pr?.c;
}

const ranked = (a, b) => {
  if (!a.card || !b.card) return String(a.card?.n || a.row?.name).localeCompare(String(b.card?.n || b.row?.name));
  return comparePopularity(a.card, b.card, cache.stats);
};
const cutCmp = (a, b) => ranked(b, a);

const forcedCuts = [];
const forcedAdds = [];
const cutReasons = new Map();
const planErrors = [];

// Forced cuts: excluded, rule violations, unknown.
const entries = [];
const seenRows = new Set();
for (const row of baselineRows) {
  const e = entryForRow(row);
  const key = norm(row.name);
  const reasons = [];
  if (seenRows.has(key)) reasons.push('duplicate in mainboard');
  seenRows.add(key);
  if (isExcluded(row.name)) reasons.push('excluded by override');
  if (!e.card) reasons.push('missing from card cache (run refresh)');
  else {
    if (e.active.length) reasons.push(`rule flags: ${e.active.map((f) => f.id).join(', ')}`);
  }
  if (reasons.length) {
    forcedCuts.push({ ...e, reason: reasons.join('; ') });
    if (isForcedInclude(row.name)) planErrors.push(`${e.card?.n || row.name}: include override conflicts with forced cut (${reasons.join('; ')})`);
  } else entries.push(e);
}

// Forced additions from include overrides that are not already kept.
for (const o of overrides.filter((x) => x.action === 'include')) {
  const key = norm(o.card);
  if (entries.some((e) => norm(e.row.name) === key)) continue;
  if (baselineNames.has(key)) continue; // already accounted for as a forced cut conflict above
  const card = cache.byName.get(key);
  if (!card) { planErrors.push(`include override: ${o.card} is not in the card cache (run refresh)`); continue; }
  if (isExcluded(card.n)) { planErrors.push(`include/exclude conflict for ${card.n}`); continue; }
  if (!isLegal(card)) { planErrors.push(`include override: ${card.n} has no paper printing`); continue; }
  forcedAdds.push({ row: null, card, cls: classifyCard(cache, card), si: stapleInfo(card, cache.stats), group: groupOfCard(card), forcedAdd: true, reason: 'include override' });
}

const cardName = (e) => e.card?.n || e.row?.name;
const protectedNames = (e) => e.forcedAdd || isForcedInclude(cardName(e));
const rowByName = new Map(baselineRows.map((r) => [norm(r.name), r]));
const entryForCard = (card) => {
  const row = rowByName.get(norm(card.n)) || null;
  return { row, card, cls: classifyCard(cache, card), si: stapleInfo(card, cache.stats), group: groupOfCard(card), forcedAdd: false, reason: '' };
};

// Legal pool, ranked globally by popularity (baseline cards included: each run re-ranks the full pool).
const pool = [];
for (const card of cache.byName.values()) {
  if (isExcluded(card.n) || !isLegal(card)) continue;
  pool.push(entryForCard(card));
}
pool.sort(ranked);

const selected = [];
const chosen = new Set();
const take = (e) => { selected.push(e); chosen.add(norm(cardName(e))); };

// Protected cards first: include overrides and their baseline copies.
for (const e of [...entries.filter((x) => isForcedInclude(cardName(x))), ...forcedAdds]) take(e);

if (selected.length > config.total) planErrors.push(`protected/included cards exceed total ${config.total} (${selected.length})`);
const slots = Math.max(0, config.total - selected.length);
let taken = 0;
for (const e of pool) {
  if (taken >= slots) break;
  if (chosen.has(norm(cardName(e)))) continue;
  take(e);
  taken++;
}
if (taken < slots) planErrors.push(`pool: need ${slots - taken} more legal staple candidate(s), none available`);

// Structure: creature range, per-color bounds, and per-guild bounds via lowest-cost swaps.
const structure = config.structure;
const constraints = [
  { label: 'creatures', match: (e) => isCreature(e.card), min: structure.creaturesMin, max: structure.creaturesMax },
];
for (const [c, lim] of Object.entries(structure.colors || {})) {
  constraints.push({ label: `color ${c}`, match: (e) => e.group === c, min: lim.min, max: lim.max });
}
if (structure.colorless) {
  constraints.push({ label: 'colorless', match: (e) => e.group === 'C', min: structure.colorless.min, max: structure.colorless.max });
}
if (structure.multicolor) {
  constraints.push({ label: 'multicolor', match: (e) => e.group.startsWith('M:') || e.group.startsWith('X:'), min: structure.multicolor.min, max: structure.multicolor.max });
}
for (const [key, lim] of Object.entries(structure.guilds || {})) {
  const pair = normalizeGuildKey(key) || key;
  constraints.push({ label: `guild ${pair}`, match: (e) => e.group === `M:${pair}`, min: lim.min, max: lim.max });
}
for (const [key, lim] of Object.entries(structure.triples || {})) {
  const triple = normalizeTripleKey(key) || key;
  constraints.push({ label: `triple ${triple}`, match: (e) => e.group === `X:${triple}`, min: lim.min, max: lim.max });
}
const countByConstraint = () => constraints.map((con) => selected.filter((e) => con.match(e)).length);
const violationTotal = (counts) => counts.reduce((sum, n, i) => {
  const { min, max } = constraints[i];
  return sum + (n < min ? min - n : n > max ? n - max : 0);
}, 0);
const swapCounts = (counts, victim, add) => counts.map((n, i) =>
  n - (constraints[i].match(victim) ? 1 : 0) + (constraints[i].match(add) ? 1 : 0));
let structCounts = countByConstraint();
for (let repairSteps = 0; ; repairSteps++) {
  const viols = [];
  structCounts.forEach((n, i) => {
    const { min, max, label } = constraints[i];
    if (n < min) viols.push({ i, dir: 'min', amount: min - n, label, min, max });
    else if (n > max) viols.push({ i, dir: 'max', amount: n - max, label, min, max });
  });
  if (!viols.length) break;
  if (repairSteps > 500) { planErrors.push('structure: too many swaps while satisfying constraints'); break; }
  const beforeScore = violationTotal(structCounts);
  let best = null;
  for (const v of viols) {
    const con = constraints[v.i];
    const addCandidates = pool
      .filter((e) => !chosen.has(norm(cardName(e))) && (v.dir === 'min' ? con.match(e) : true))
      .sort(ranked);
    const victimCandidates = selected
      .filter((e) => !protectedNames(e) && (v.dir === 'min' ? !con.match(e) : con.match(e)))
      .sort(cutCmp);
    for (const add of addCandidates) {
      for (const victim of victimCandidates) {
        if (norm(cardName(add)) === norm(cardName(victim))) continue;
        const next = swapCounts(structCounts, victim, add);
        const score = violationTotal(next);
        if (score >= beforeScore) continue;
        const loss = (victim.si?.count ?? 0) - (add.si?.count ?? 0);
        if (!best || score < best.score || (score === best.score && loss < best.loss)) {
          best = { score, loss, add, victim, label: v.label, count: structCounts[v.i], dir: v.dir, min: v.min, max: v.max };
        }
      }
    }
  }
  if (!best) {
    planErrors.push(`structure: unable to satisfy ${viols.map((v) => `${v.label} ${structCounts[v.i]} ${v.dir === 'min' ? '<' : '>'} ${v.dir === 'min' ? v.min : v.max}`).join('; ')}`);
    break;
  }
  const reason = `structure: ${best.label} ${best.count} ${best.dir === 'min' ? '<' : '>'} ${best.dir === 'min' ? best.min : best.max}`;
  selected.splice(selected.indexOf(best.victim), 1);
  chosen.delete(norm(cardName(best.victim)));
  cutReasons.set(norm(cardName(best.victim)), reason);
  const addEntry = { ...best.add, reason };
  selected.push(addEntry);
  chosen.add(norm(cardName(addEntry)));
  structCounts = swapCounts(structCounts, best.victim, addEntry);
}

// Report only final differences from the baseline.
const cuts = [];
for (const e of [...forcedCuts, ...entries]) {
  const name = cardName(e);
  if (chosen.has(norm(name))) continue;
  cuts.push({ ...e, reason: e.reason || cutReasons.get(norm(name)) || 'outranked' });
}
const adds = [];
for (const e of selected) {
  const name = cardName(e);
  if (baselineNames.has(norm(name))) continue;
  adds.push({ ...e, reason: e.reason || 'ranked into pool' });
}

// Report.
const out = [];
out.push(`=== Plan (${write ? 'apply' : 'proposal only; pass --write to update the CSV'}) ===`);
out.push(`baseline ${baselineRows.length} cards -> ${selected.length} cards | targets ${config.total} | cuts ${cuts.length} | adds ${adds.length}`);
if (!cuts.length && !adds.length && !planErrors.length) out.push('No changes proposed.');
if (cuts.length) {
  out.push('\nCUTS:');
  for (const e of cuts) {
    const name = e.card?.n || e.row?.name;
    out.push(`  - ${name} [${groupLabel(e.group)}] staple ${e.si ? formatPct(e.si.pct) : '?'}: ${e.reason}`);
  }
}
if (adds.length) {
  out.push('\nADDS:');
  for (const e of adds) {
    const pr = e.card.pr ? `${e.card.pr.s} ${e.card.pr.c}` : 'no printing';
    out.push(`  + ${e.card.n} [${groupLabel(e.group)}] staple ${formatPct(e.si.pct)} (${pr}): ${e.reason}`);
  }
}
if (planErrors.length) {
  out.push(`\nCONFLICTS (${planErrors.length}):`);
  for (const e of planErrors) out.push(`  ! ${e}`);
}
if (json) console.log(JSON.stringify({ cuts: cuts.length, adds: adds.length, errors: planErrors, output: out.join('\n') }));
else console.log(out.join('\n'));

if (write) {
  if (planErrors.length) {
    console.error('\nRefusing to write while conflicts remain. Resolve overrides or run check after refresh.');
    process.exit(1);
  }
  const syncPrinting = (row) => {
    const pr = cache.byName.get(norm(row.name))?.pr;
    if (!pr?.s || !pr?.c) return row;
    return { ...row, Set: pr.s, 'Collector Number': pr.c, Rarity: pr.r || row.Rarity, Artist: pr.a || row.Artist };
  };
  const cutNames = new Set(cuts.map((e) => norm(e.card?.n || e.row?.name)));
  const keptMain = baselineRows.filter((r) => !cutNames.has(norm(r.name))).map(syncPrinting);
  const selectedNames = new Set(selected.map((e) => norm(e.card?.n || e.row?.name)));
  const newRows = adds.filter((e) => selectedNames.has(norm(e.card.n))).map((e) => newRowFromCard(e.card, csv.header));
  // Preserve existing order; insert each new row after the last row of the same group.
  const result = [...keptMain];
  for (const r of newRows) {
    const card = cache.byName.get(norm(r.name));
    const g = card ? groupOfCard(card) : null;
    let idx = -1;
    for (let i = result.length - 1; i >= 0; i--) {
      const c = cache.byName.get(norm(result[i].name));
      if (c && groupOfCard(c) === g) { idx = i; break; }
    }
    if (idx === -1) idx = result.length - 1;
    result.splice(idx + 1, 0, r);
  }
  const fixedSynced = fixedRows.map(syncPrinting);
  writeCsv({ header: csv.header, rows: [...result, ...fixedSynced] }, PATHS.csv);
  console.log(`\nWrote ${PATHS.csv} (${result.length} mainboard + ${fixedSynced.length} station rows).`);
}
