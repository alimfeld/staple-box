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

const supportScore = (cls) => {
  if (!cls) return 0;
  const r = new Set(cls.roles);
  return (r.has('multirole') ? 2 : 0) + (r.has('modal') ? 1 : 0) + (r.has('flex') ? 1 : 0);
};
const cutCmp = (a, b) =>
  (a.si?.count ?? 0) - (b.si?.count ?? 0) ||
  supportScore(a.cls) - supportScore(b.cls) ||
  Math.abs((a.cls?.mv ?? 0) - 3) - Math.abs((b.cls?.mv ?? 0) - 3) ||
  a.card.n.localeCompare(b.card.n);
const addCmp = (a, b) =>
  (b.si?.count ?? 0) - (a.si?.count ?? 0) ||
  supportScore(b.cls) - supportScore(a.cls) ||
  Math.abs((a.cls?.mv ?? 0) - 3) - Math.abs((b.cls?.mv ?? 0) - 3) ||
  a.card.n.localeCompare(b.card.n);

const cuts = [];
const adds = [];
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
  adds.push({ row: null, card, cls: classifyCard(cache, card), si: stapleInfo(card, cache.stats), group: groupOfCard(card), forcedAdd: true, dupExempt: duplicateExempt(card.n), reason: 'include override' });
}

const selected = [...entries, ...adds];
const protectedNames = (e) => e.forcedAdd || isForcedInclude(e.row?.name || e.card?.n);
const cardName = (e) => e.card?.n || e.row?.name;

// Near-duplicate cap: at most one non-exempt card per functional cluster.
const dupMembers = new Map();
for (const e of selected) {
  if (e.dupExempt) continue;
  const cid = clusterOf(e.card);
  if (cid === undefined) continue;
  if (!dupMembers.has(cid)) dupMembers.set(cid, []);
  dupMembers.get(cid).push(e);
}
for (const members of dupMembers.values()) {
  if (members.length < 2) continue;
  const protectedMembers = members.filter(protectedNames);
  if (protectedMembers.length >= 2) {
    planErrors.push(`duplicate cluster: ${protectedMembers.map(cardName).join(' and ')} are near-duplicates (add an allow duplicate override to keep both)`);
    continue;
  }
  members.sort(cutCmp);
  const keep = protectedMembers[0] || members[members.length - 1];
  for (const e of members) {
    if (e === keep) continue;
    selected.splice(selected.indexOf(e), 1);
    cuts.push({ ...e, reason: `near-duplicate of ${cardName(keep)}` });
  }
}

const counts = {};
for (const e of selected) counts[e.group] = (counts[e.group] || 0) + 1;

const clusterTaken = (card) => {
  const cid = clusterOf(card);
  if (cid === undefined) return false;
  return selected.some((e) => !e.dupExempt && clusterOf(e.card) === cid);
};
const blockedByCluster = (c) => !c.dupExempt && clusterTaken(c.card);

// Cut over-quota groups, lowest staple / flexibility first.
for (const g of Object.keys(expected)) {
  const target = expected[g];
  while ((counts[g] || 0) > target) {
    const pool = selected.filter((e) => e.group === g && !protectedNames(e)).sort(cutCmp);
    if (!pool.length) {
      planErrors.push(`quota ${groupLabel(g)}: protected/included cards exceed target ${target} (${counts[g] || 0})`);
      break;
    }
    const victim = pool[0];
    selected.splice(selected.indexOf(victim), 1);
    counts[g] = (counts[g] || 0) - 1;
    cuts.push({ ...victim, reason: `over quota ${groupLabel(g)} (${counts[g] + 1} > ${target})` });
  }
}

// Build candidate pool once: legal, stapled, printable, not in baseline or excluded.
const candidates = [];
for (const card of cache.cards) {
  const key = norm(card.n);
  if (baselineNames.has(key) || isExcluded(card.n)) continue;
  if (!isLegal(card)) continue;
  const g = groupOfCard(card);
  if (!(g in expected)) continue;
  candidates.push({ row: null, card, cls: classifyCard(cache, card), si: stapleInfo(card, cache.stats), group: g, forcedAdd: false, dupExempt: duplicateExempt(card.n), reason: '' });
}
const candidateByGroup = {};
for (const c of candidates) (candidateByGroup[c.group] ||= []).push(c);
for (const g of Object.keys(candidateByGroup)) candidateByGroup[g].sort(addCmp);

// Add under-quota groups, best staple share and flexibility first.
for (const g of Object.keys(expected)) {
  const target = expected[g];
  while ((counts[g] || 0) < target) {
    const list = candidateByGroup[g] || [];
    const next = list.find((c) => !selected.some((e) => norm(e.card?.n || e.row?.name) === norm(c.card.n)) && !blockedByCluster(c));
    if (!next) {
      planErrors.push(`quota ${groupLabel(g)}: need ${target - (counts[g] || 0)} more legal staple candidate(s), none available`);
      break;
    }
    const reason = `under quota ${groupLabel(g)} (${counts[g] || 0} -> ${target})`;
    selected.push({ ...next, reason });
    counts[g] = (counts[g] || 0) + 1;
    adds.push({ ...next, reason });
  }
}

// Structure: global creature target and per-color creature range, via within-group swaps.
const structure = config.structure;
const creaturesIn = (g) => selected.filter((e) => e.group === g && isCreature(e.card)).length;
const totalCreatures = () => selected.filter((e) => isCreature(e.card)).length;
const cutVictim = (g, type) => selected
  .filter((e) => e.group === g && !protectedNames(e) && isCreature(e.card) === (type === 'creature'))
  .sort(cutCmp)[0];
const addCandidate = (g, type) => (candidateByGroup[g] || [])
  .find((c) => !selected.some((e) => norm(e.card?.n || e.row?.name) === norm(c.card.n)) && !blockedByCluster(c) && isCreature(c.card) === (type === 'creature'));
function swap(g, cutType, addType, reason) {
  const victim = cutVictim(g, cutType);
  if (!victim) return `no ${cutType} to cut`;
  const add = addCandidate(g, addType);
  if (!add) return `no legal ${addType} staple to add`;
  selected.splice(selected.indexOf(victim), 1);
  cuts.push({ ...victim, reason });
  selected.push({ ...add, reason });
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
