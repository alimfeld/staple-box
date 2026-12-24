// Propose (and only with --write apply) the prefix-cumulative list: one popularity fill per slice,
// satisfying the percentage structure bounds at every configured cube size.
import {
  PATHS, loadConfig, loadOverrides, loadCache, readCsv, writeCsv, overridesFor,
  resolveFlags, stapleInfo, mainboardRows, groupOfCard, groupLabel,
  norm, formatPct, newRowFromCard, classifyCard, comparePopularity,
  sliceBands, structureChecks,
} from './lib.mjs';

const args = process.argv.slice(2);
const write = args.includes('--write') || args.includes('--apply');
const json = args.includes('--json');
const config = loadConfig();
const overrides = loadOverrides();
const cache = loadCache();
const csv = readCsv();
const isExcluded = (name) => overridesFor(overrides, name).some((o) => o.action === 'exclude');

const baselineRows = mainboardRows(csv.rows);
const fixedRows = csv.rows.filter((r) => r.board !== 'mainboard');
const baselineNames = new Set(baselineRows.map((r) => norm(r.name)));

function entryForCard(card) {
  return { row: null, card, cls: classifyCard(cache, card), si: stapleInfo(card, cache.stats), group: groupOfCard(card), reason: '' };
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
const cardName = (e) => e.card?.n || e.row?.name;

// Reasons baseline rows are not eligible at all (they can never be selected).
const baselineReasonByRow = new Map();
const seenRows = new Set();
for (const row of baselineRows) {
  const key = norm(row.name);
  const card = cache.byName.get(key);
  const reasons = [];
  if (seenRows.has(key)) reasons.push('duplicate in mainboard');
  seenRows.add(key);
  if (isExcluded(row.name)) reasons.push('excluded by override');
  if (!card) reasons.push('missing from card cache (run refresh)');
  else {
    const cls = classifyCard(cache, card);
    const { active } = resolveFlags(cls, overridesFor(overrides, card.n));
    if (active.length) reasons.push(`rule flags: ${active.map((f) => f.id).join(', ')}`);
  }
  if (reasons.length) baselineReasonByRow.set(row, reasons.join('; '));
}

// Legal pool, ranked globally by popularity.
const pool = [];
for (const card of cache.byName.values()) {
  if (isExcluded(card.n) || !isLegal(card)) continue;
  pool.push(entryForCard(card));
}
pool.sort(ranked);

const bands = sliceBands(config.sizes);
const structure = config.structure;
const planErrors = [];
const cutReasons = new Map();
const selected = [];
const chosen = new Set();
const keyOf = (e) => norm(cardName(e));
const take = (e) => { selected.push(e); chosen.add(keyOf(e)); };

// Prefix-cumulative fill: each band fills up to its checkpoint size, then only band cards are swapped
// to satisfy the percentage structure bounds at that size. Earlier bands stay frozen.
for (const band of bands) {
  const bandStart = selected.length;
  const target = band.end;
  for (const e of pool) {
    if (selected.length >= target) break;
    if (chosen.has(keyOf(e))) continue;
    take(e);
  }
  if (selected.length < target) {
    planErrors.push(`pool: need ${target - selected.length} more legal staple candidate(s) for size ${target}`);
    break;
  }

  const checks = structureChecks(structure, target);
  const countAll = () => checks.map((ch) => selected.filter((e) => ch.match(e.card, e.group)).length);
  const violations = (counts) => {
    const out = [];
    counts.forEach((n, i) => {
      const { min, max, label } = checks[i];
      if (n < min) out.push({ i, dir: 'min', amount: min - n, label, min, max });
      else if (n > max) out.push({ i, dir: 'max', amount: n - max, label, min, max });
    });
    return out;
  };
  const violationTotal = (counts) => violations(counts).reduce((sum, v) => sum + v.amount, 0);

  let counts = countAll();
  for (let repairSteps = 0; ; repairSteps++) {
    const viols = violations(counts);
    if (!viols.length) break;
    if (repairSteps > 500) { planErrors.push(`structure: too many swaps at size ${target}`); break; }
    const beforeScore = violationTotal(counts);
    let best = null;
    for (const v of viols) {
      const ch = checks[v.i];
      const addCandidates = pool.filter((e) => !chosen.has(keyOf(e)) && (v.dir === 'min' ? ch.match(e.card, e.group) : true));
      const victimCandidates = selected
        .slice(bandStart)
        .filter((e) => (v.dir === 'min' ? !ch.match(e.card, e.group) : ch.match(e.card, e.group)))
        .sort(cutCmp);
      for (const add of addCandidates) {
        for (const victim of victimCandidates) {
          if (keyOf(add) === keyOf(victim)) continue;
          const next = counts.map((n, i) =>
            n - (checks[i].match(victim.card, victim.group) ? 1 : 0) + (checks[i].match(add.card, add.group) ? 1 : 0));
          const score = violationTotal(next);
          if (score >= beforeScore) continue;
          const loss = (victim.si?.count ?? 0) - (add.si?.count ?? 0);
          if (!best || score < best.score || (score === best.score && loss < best.loss)) {
            best = { score, loss, add, victim, index: v.i, dir: v.dir, next };
          }
        }
      }
    }
    if (!best) {
      planErrors.push(`structure at size ${target}: unable to satisfy ${viols.map((v) => `${v.label} ${counts[v.i]} ${v.dir === 'min' ? '<' : '>'} ${v.dir === 'min' ? v.min : v.max}`).join('; ')}`);
      break;
    }
    const ch = checks[best.index];
    const reason = `structure at ${target}: ${ch.label} ${best.dir === 'min' ? '<' : '>'} ${best.dir === 'min' ? ch.min : ch.max}`;
    selected.splice(selected.indexOf(best.victim), 1);
    chosen.delete(keyOf(best.victim));
    cutReasons.set(keyOf(best.victim), reason);
    take(best.add);
    counts = best.next;
  }
}

// Slice tag by final position: selected is grouped band by band.
const selectedIndex = new Map(selected.map((e, i) => [keyOf(e), i]));
const tagAt = (i) => bands.find((b) => i < b.end)?.tag || '';
const tagOfEntry = (e) => tagAt(selectedIndex.get(keyOf(e)));

// Report only final differences from the baseline.
const cuts = [];
const cutRows = new Set();
for (const row of baselineRows) {
  const key = norm(row.name);
  const card = cache.byName.get(key);
  const forced = baselineReasonByRow.get(row);
  if (chosen.has(key) && !forced) continue;
  const e = { row, card, si: card ? stapleInfo(card, cache.stats) : null, group: card ? groupOfCard(card) : null };
  cuts.push({ ...e, reason: forced || cutReasons.get(key) || 'outranked' });
  cutRows.add(row);
}
const adds = [];
for (const e of selected) {
  if (baselineNames.has(keyOf(e))) continue;
  adds.push({ ...e, reason: e.reason || 'ranked into pool' });
}

// Report.
const out = [];
out.push(`=== Plan (${write ? 'apply' : 'proposal only; pass --write to update the CSV'}) ===`);
out.push(`baseline ${baselineRows.length} cards -> ${selected.length} cards | sizes ${config.sizes.join('/')} | slices ${bands.map((b) => b.tag).join(', ')} | cuts ${cuts.length} | adds ${adds.length}`);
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
    out.push(`  + ${tagOfEntry(e)} ${e.card.n} [${groupLabel(e.group)}] staple ${formatPct(e.si.pct)} (${pr}): ${e.reason}`);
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
  const keptMain = baselineRows.filter((r) => !cutRows.has(r)).map((r) => {
    const idx = selectedIndex.get(norm(r.name));
    return { ...syncPrinting(r), tags: idx === undefined ? '' : tagAt(idx) };
  });
  const newRows = adds.map((e) => {
    const r = newRowFromCard(e.card, csv.header);
    return { ...r, tags: tagOfEntry(e) };
  });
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
