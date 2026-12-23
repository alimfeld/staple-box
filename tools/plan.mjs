// Propose (and only with --write apply) cuts and additions to reach config quotas and rules.
import {
  PATHS, loadConfig, loadOverrides, loadCache, readCsv, writeCsv, overridesFor,
  resolveFlags, stapleInfo, mainboardRows, groupOfRow, groupOfCard, groupLabel,
  expectedGroups, norm, formatPct, newRowFromCard, isCreature, classifyCard,
} from './lib.mjs';
import { COLORS, nearDuplicateClusters } from './rules.mjs';

const args = process.argv.slice(2);
const write = args.includes('--write') || args.includes('--apply');
const config = loadConfig();
const overrides = loadOverrides();
const cache = loadCache();
const csv = readCsv();
const expected = expectedGroups(config);
const stapleAllowedFor = (card) => overridesFor(overrides, card.n).some((o) => o.action === 'allow' && o.rule === 'staple');
const allowFor = (card) => overridesFor(overrides, card.n).filter((o) => o.action === 'allow');
const isExcluded = (name) => overridesFor(overrides, name).some((o) => o.action === 'exclude');
const isForcedInclude = (name) => overridesFor(overrides, name).some((o) => o.action === 'include');

const baselineRows = mainboardRows(csv.rows);
const baselineNames = new Set(baselineRows.map((r) => norm(r.name)));
const fixedRows = csv.rows.filter((r) => r.board !== 'mainboard');

const clusterMap = new Map();
nearDuplicateClusters(cache.cards, cache.functionalTags).forEach((members, i) => {
  for (const m of members) clusterMap.set(m.o, i);
});
const clusterOf = (card) => (card ? clusterMap.get(card.o) : undefined);
const duplicateExempt = (name) => overridesFor(overrides, name).some((o) => o.action === 'allow' && o.rule === 'duplicate');

function entryForRow(row) {
  const card = cache.byName.get(norm(row.name));
  const cls = card ? classifyCard(cache, card) : null;
  const o = overridesFor(overrides, row.name);
  const active = card ? resolveFlags(cls, o).active : [];
  const si = card ? stapleInfo(card, cache.stats) : null;
  return { row, card, cls, active, si, group: groupOfRow(row, cache), forcedAdd: false, dupExempt: duplicateExempt(row.name), reason: '' };
}

function isLegal(card) {
  const cls = classifyCard(cache, card);
  const { active } = resolveFlags(cls, overridesFor(overrides, card.n));
  return active.length === 0 && (stapleInfo(card, cache.stats).ok || stapleAllowedFor(card)) && card.pr?.s && card.pr?.c;
}

const BAND_PCT = 0.25;
const eloOf = (c) => (Number.isFinite(c?.elo) ? c.elo : 0);
const bandOf = (si) => Math.floor(((si?.pct ?? 0) + 1e-9) / BAND_PCT);
// Selection order: 0.25pp popularity band, then Options, Elo, MV near 3, name.
const ranked = (a, b) =>
  bandOf(b.si) - bandOf(a.si) ||
  (b.cls?.options ?? 0) - (a.cls?.options ?? 0) ||
  eloOf(b.card) - eloOf(a.card) ||
  Math.abs((a.cls?.mv ?? 0) - 3) - Math.abs((b.cls?.mv ?? 0) - 3) ||
  String(a.card?.n || a.row?.name).localeCompare(String(b.card?.n || b.row?.name));
const cutCmp = (a, b) => ranked(b, a);

const cuts = [];
const adds = [];
const forcedAdds = [];
const planErrors = [];

// Forced cuts: excluded, rule violations, below staple floor, unknown, multi-color mismatch, duplicates.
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
    if (e.group.startsWith('X:')) reasons.push('more than two colors');
    if (e.active.length) reasons.push(`rule flags: ${e.active.map((f) => f.id).join(', ')}`);
    if (!e.si.ok && !stapleAllowedFor(e.card)) reasons.push(`staple ${formatPct(e.si.pct)} < ${e.si.threshold}%`);
  }
  if (reasons.length) {
    cuts.push({ ...e, reason: reasons.join('; ') });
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
  if (!isLegal(card)) { planErrors.push(`include override: ${card.n} is not legal/stapled for the pool`); continue; }
  if (groupOfCard(card).startsWith('X:')) { planErrors.push(`include override: ${card.n} has more than two colors`); continue; }
  forcedAdds.push({ row: null, card, cls: classifyCard(cache, card), si: stapleInfo(card, cache.stats), group: groupOfCard(card), forcedAdd: true, dupExempt: duplicateExempt(card.n), reason: 'include override' });
}

const cardName = (e) => e.card?.n || e.row?.name;
const protectedNames = (e) => e.forcedAdd || isForcedInclude(cardName(e));
const rowByName = new Map(baselineRows.map((r) => [norm(r.name), r]));
const entryForCard = (card) => {
  const row = rowByName.get(norm(card.n)) || null;
  return { row, card, cls: classifyCard(cache, card), si: stapleInfo(card, cache.stats), group: groupOfCard(card), forcedAdd: false, dupExempt: duplicateExempt(card.n), reason: '' };
};

// Legal pool for every expected group (baseline cards included: each run re-ranks full groups).
const poolByGroup = {};
for (const card of cache.byName.values()) {
  if (isExcluded(card.n) || !isLegal(card)) continue;
  const g = groupOfCard(card);
  if (!(g in expected)) continue;
  (poolByGroup[g] ||= []).push(entryForCard(card));
}
for (const g of Object.keys(poolByGroup)) poolByGroup[g].sort(ranked);

const selected = [];
const chosen = new Set();
const clusterBlocked = (card, ignore = null) => {
  const cid = clusterOf(card);
  if (cid === undefined || duplicateExempt(card.n)) return false;
  return selected.some((e) => e !== ignore && !e.dupExempt && clusterOf(e.card) === cid);
};
const take = (e) => { selected.push(e); chosen.add(norm(cardName(e))); };

// Protected cards first: include overrides and their baseline copies.
for (const e of [...entries.filter((x) => isForcedInclude(cardName(x))), ...forcedAdds]) {
  if (clusterBlocked(e.card)) {
    planErrors.push(`duplicate cluster: ${cardName(e)} is a near-duplicate of another protected card (add an allow duplicate override to keep both)`);
    continue;
  }
  take(e);
  if (e.forcedAdd) adds.push(e);
}

// Full re-rank per group, preserving the group's creature/spell split from the baseline.
for (const g of Object.keys(expected)) {
  const target = expected[g];
  const kept = selected.filter((e) => e.group === g);
  if (kept.length > target) {
    planErrors.push(`quota ${groupLabel(g)}: protected/included cards exceed target ${target} (${kept.length})`);
    continue;
  }
  const slots = target - kept.length;
  const baseCreatures = entries.filter((e) => e.group === g && isCreature(e.card)).length + forcedAdds.filter((e) => e.group === g && isCreature(e.card)).length;
  const wantCreatures = Math.min(slots, Math.max(0, baseCreatures - kept.filter((e) => isCreature(e.card)).length));
  const avail = (poolByGroup[g] || []).filter((e) => !chosen.has(norm(cardName(e))) && !clusterBlocked(e.card));
  const next = [];
  const pick = (e) => { take(e); next.push(e); };
  for (const e of avail.filter((x) => isCreature(x.card))) { if (next.length >= wantCreatures) break; if (!clusterBlocked(e.card)) pick(e); }
  for (const e of avail.filter((x) => !isCreature(x.card))) { if (next.length >= slots) break; if (!clusterBlocked(e.card)) pick(e); }
  for (const e of avail) { if (next.length >= slots) break; if (chosen.has(norm(cardName(e))) || clusterBlocked(e.card)) continue; pick(e); }
  if (next.length < slots) planErrors.push(`quota ${groupLabel(g)}: need ${slots - next.length} more legal staple candidate(s), none available`);
}

// Structure: global creature target and per-color creature range, via within-group swaps.
const structure = config.structure;
const creaturesIn = (g) => selected.filter((e) => e.group === g && isCreature(e.card)).length;
const totalCreatures = () => selected.filter((e) => isCreature(e.card)).length;
const cutVictim = (g, type) => selected
  .filter((e) => e.group === g && !protectedNames(e) && isCreature(e.card) === (type === 'creature'))
  .sort(cutCmp)[0];
const addCandidate = (g, type) => (poolByGroup[g] || [])
  .find((c) => !chosen.has(norm(cardName(c))) && !clusterBlocked(c.card) && isCreature(c.card) === (type === 'creature'));
function swap(g, cutType, addType, reason) {
  const victim = cutVictim(g, cutType);
  if (!victim) return `no ${cutType} to cut`;
  const add = addCandidate(g, addType);
  if (!add) return `no legal ${addType} staple to add`;
  selected.splice(selected.indexOf(victim), 1);
  chosen.delete(norm(cardName(victim)));
  cuts.push({ ...victim, reason });
  selected.push({ ...add, reason });
  chosen.add(norm(cardName(add)));
  adds.push({ ...add, reason });
  return null;
}
for (const g of COLORS) {
  while (creaturesIn(g) > structure.perColorCreatureMax) {
    const err = swap(g, 'creature', 'spell', `structure: ${g} creatures ${creaturesIn(g)} > ${structure.perColorCreatureMax}`);
    if (err) { planErrors.push(`structure ${groupLabel(g)}: ${err}`); break; }
  }
  while (creaturesIn(g) < structure.perColorCreatureMin) {
    const err = swap(g, 'spell', 'creature', `structure: ${g} creatures ${creaturesIn(g)} < ${structure.perColorCreatureMin}`);
    if (err) { planErrors.push(`structure ${groupLabel(g)}: ${err}`); break; }
  }
}
const swapGroups = Object.keys(expected);
const cutGroups = (type, keep) => swapGroups
  .filter((g) => keep(g) && cutVictim(g, type) && addCandidate(g, type === 'creature' ? 'spell' : 'creature'))
  .sort((a, b) => cutCmp(cutVictim(a, type), cutVictim(b, type)));
while (totalCreatures() > structure.creaturesMax) {
  const g = cutGroups('creature', (g) => !COLORS.includes(g) || creaturesIn(g) > structure.perColorCreatureMin)[0];
  const err = g ? swap(g, 'creature', 'spell', `structure: creatures ${totalCreatures()} > ${structure.creaturesMax}`) : 'no swap available';
  if (err) { planErrors.push(`structure: ${err}`); break; }
}
while (totalCreatures() < structure.creaturesMin) {
  const g = cutGroups('spell', (g) => !COLORS.includes(g) || creaturesIn(g) < structure.perColorCreatureMax)[0];
  const err = g ? swap(g, 'spell', 'creature', `structure: creatures ${totalCreatures()} < ${structure.creaturesMin}`) : 'no swap available';
  if (err) { planErrors.push(`structure: ${err}`); break; }
}

// Report cuts/adds from the re-rank (forced cuts already recorded).
for (const e of entries) {
  const name = cardName(e);
  if (chosen.has(norm(name))) continue;
  if (cuts.some((c) => norm(cardName(c)) === norm(name))) continue;
  cuts.push({ ...e, reason: `outranked in ${groupLabel(e.group)}` });
}
for (const e of selected) {
  const name = cardName(e);
  if (baselineNames.has(norm(name)) || adds.some((a) => norm(a.card.n) === norm(name))) continue;
  adds.push({ ...e, reason: `ranked into ${groupLabel(e.group)}` });
}

// Report.
console.log(`=== Plan (${write ? 'apply' : 'proposal only; pass --write to update the CSV'}) ===`);
console.log(`baseline ${baselineRows.length} cards -> ${selected.length} cards | targets ${config.total} | cuts ${cuts.length} | adds ${adds.length}`);
if (!cuts.length && !adds.length && !planErrors.length) console.log('No changes proposed.');
if (cuts.length) {
  console.log('\nCUTS:');
  for (const e of cuts) {
    const name = e.card?.n || e.row?.name;
    console.log(`  - ${name} [${groupLabel(e.group)}] staple ${e.si ? formatPct(e.si.pct) : '?'}: ${e.reason}`);
  }
}
if (adds.length) {
  console.log('\nADDS:');
  for (const e of adds) {
    const pr = e.card.pr ? `${e.card.pr.s} ${e.card.pr.c}` : 'no printing';
    console.log(`  + ${e.card.n} [${groupLabel(e.group)}] staple ${formatPct(e.si.pct)} (${pr}): ${e.reason}`);
  }
}
if (planErrors.length) {
  console.log(`\nCONFLICTS (${planErrors.length}):`);
  for (const e of planErrors) console.log(`  ! ${e}`);
}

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
