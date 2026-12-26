// Shared audit of cube/cubecobra-import.csv against the setup/hard rules, per-size structure bounds, and station entries
// (documented in cube/primer.md, implemented in rules.mjs).
import { execFileSync } from 'node:child_process';
import {
  ROOT, loadConfig, loadOverrides, loadCache, readCsv, overridesFor,
  resolveFlags, mainboardRows, fixedStationRows, groupOfRow, groupOfCard,
  norm, structureCounts, eloSummary, BALANCE,
  classifyCard, cardSignals, cubeFilterNote, sliceBands, sliceTagOf, structureChecks,
} from './lib.mjs';
import { themeTags, THEMES, COLORS, PAIRS } from './rules.mjs';

const COLOR_NAMES = { W: 'White', U: 'Blue', B: 'Black', R: 'Red', G: 'Green' };

// Color guardrail thresholds (card counts in the full mainboard) when a color has no configured bound.
export const CHECKS = {
  colorMin: 12,
  colorMax: 40,
};

// Descriptive summary for any set of library cards (used for the full CSV and for gallery slice subsets).
export function summarizeCards(cards, cache, config, overrides) {
  const colorCounts = Object.fromEntries(COLORS.map((c) => [c, 0]));
  const guildCounts = Object.fromEntries(PAIRS.map((p) => [p, 0]));
  const tripleCounts = {};
  let multiCount = 0;
  let colorlessCount = 0;
  const classes = [];
  const themeCards = [];
  const waivedLog = [];
  for (const card of cards) {
    const g = groupOfCard(card);
    if (COLORS.includes(g)) colorCounts[g]++;
    else if (g === 'C') colorlessCount++;
    else {
      multiCount++;
      if (g.startsWith('M:')) guildCounts[g.slice(2)] = (guildCounts[g.slice(2)] || 0) + 1;
      else if (g.startsWith('X:')) tripleCounts[g.slice(2)] = (tripleCounts[g.slice(2)] || 0) + 1;
    }
    const cls = classifyCard(cache, card);
    classes.push(cls);
    themeCards.push({ name: card.n, tags: themeTags(card, cardSignals(cache, card)) });
    const cardOverrides = overridesFor(overrides, card.n);
    const includeReason = cardOverrides.find((o) => o.action === 'include')?.reason || '';
    for (const f of resolveFlags(cls, cardOverrides).waived) {
      waivedLog.push(`${card.n}: included ${f.id}${includeReason ? ` — ${includeReason}` : ''}`);
    }
  }

  const countRole = (r) => classes.filter((c) => c.roles.includes(r)).length;
  const curve = {};
  let mvSum = 0;
  for (const c of classes) {
    const k = Math.min(8, Math.floor(c.mv));
    curve[k] = (curve[k] || 0) + 1;
    mvSum += c.mv;
  }
  const curvePairs = Object.entries(curve).sort((a, b) => +a[0] - +b[0]);
  const elo = eloSummary(cards);

  const themeSummary = THEMES.map(({ key, label, generic }) => {
    const withTag = (kind) => themeCards.filter((e) => e.tags.has(`${key}-${kind}`));
    const enablers = withTag('enabler');
    const specific = withTag('specific');
    const genericCards = generic ? withTag('generic') : null;
    return {
      label,
      enablers: enablers.length,
      specific: specific.length,
      generic: genericCards ? genericCards.length : null,
      enablerNames: enablers.map((e) => e.name),
      specificNames: specific.map((e) => e.name),
      genericNames: genericCards ? genericCards.map((e) => e.name) : [],
    };
  }).filter((t) => t.enablers || t.specific || t.generic);

  return {
    mainCount: cards.length,
    target: Math.max(...config.sizes),
    sizes: config.sizes,
    breakdown: `${COLORS.map((c) => `${c} ${colorCounts[c]}`).join(' | ')} | multicolor ${multiCount} | colorless ${colorlessCount}`,
    avgMv: classes.length ? (mvSum / classes.length).toFixed(2) : '0.00',
    colors: colorCounts,
    guilds: guildCounts,
    triples: tripleCounts,
    multiCount,
    colorlessCount,
    staple: {
      activeCubes: cache.stats.activeCubes,
      landlessCubes: cache.stats.landlessCubes,
      stationCubes: cache.stats.stationCubes,
      candidateCubes: cache.stats.candidateCubes,
      baseMatchedCubes: cache.stats.baseMatchedCubes,
      landExcludedCubes: cache.stats.landExcludedCubes,
      excludedNoSignalCubes: cache.stats.excludedNoSignalCubes,
      excludedUnavailableCubes: cache.stats.excludedUnavailableCubes,
      candidateLimit: cache.stats.candidateLimit,
      filters: cache.stats.filters,
      filterNote: cubeFilterNote(cache.stats.filters),
      exportAt: cache.stats.exportAt || cache.stats.cubeDataLastModified || null,
      generatedAt: cache.generatedAt || null,
    },
    roles: {
      removal: countRole('removal'),
      sweepers: countRole('sweeper'),
      counterspells: countRole('counterspell'),
      modal: countRole('modal'),
      multirole: countRole('multirole'),
      flex: countRole('flex'),
      draw2: countRole('draw2'),
      engines: countRole('engine'),
      pips3: classes.filter((c) => c.pips === 3).length,
      pips4: classes.filter((c) => c.pips >= 4).length,
    },
    curve: curvePairs.map(([mv, count]) => ({ mv: Number(mv), count })),
    structure: structureCounts(cards),
    power: { median: elo.median, perColor: elo.perColor, spread: elo.spread, outliers: elo.outliers.map((c) => c.n) },
    themes: themeSummary,
    waivedLog,
  };
}

export function runAudit({ checkPlan = true } = {}) {
  const config = loadConfig();
  const overrides = loadOverrides();
  const cache = loadCache();
  const csv = readCsv();
  const main = mainboardRows(csv.rows);
  const fixed = fixedStationRows(csv.rows);
  const errors = [];
  const warnings = [];
  const warn = (text, group, action = null) => warnings.push({ text, group, action });
  if (!cache.tagsLoaded) warn('tag cache missing; run node tools/refresh.mjs so tag-based rules fire', 'Rules');

  const sizes = config.sizes;
  const maxSize = sizes[sizes.length - 1];
  const bands = sliceBands(sizes);

  // Station entries are fixed and outside the cubes.
  const expectedBasics = new Set(config.station.basics.map(norm));
  const expectedDuals = new Set(config.station.duals.map(norm));
  const basics = fixed.filter((r) => r.board === 'basics').map((r) => norm(r.name));
  const duals = fixed.filter((r) => r.board === 'station').map((r) => norm(r.name));
  for (const n of expectedBasics) if (!basics.includes(n)) errors.push(`station basics missing: ${n}`);
  for (const n of expectedDuals) if (!duals.includes(n)) errors.push(`station duals missing: ${n}`);
  for (const r of fixed) {
    if (!expectedBasics.has(norm(r.name)) && !expectedDuals.has(norm(r.name))) errors.push(`unexpected non-mainboard row: ${r.name}`);
  }
  if (fixed.length !== expectedBasics.size + expectedDuals.size) errors.push(`station rows: ${fixed.length} != ${expectedBasics.size + expectedDuals.size}`);

  // Slice membership from CSV tags.
  const bandIndexByTag = new Map(bands.map((b, i) => [b.tag, i]));
  const sliceCounts = bands.map(() => 0);
  const rowBand = new Map();
  for (const row of main) {
    const tag = sliceTagOf(row, bands);
    if (!tag) { errors.push(`${row.name}: missing slice tag (expected one of ${bands.map((b) => b.tag).join(', ')})`); continue; }
    const i = bandIndexByTag.get(tag);
    sliceCounts[i]++;
    rowBand.set(row, i);
  }
  bands.forEach((b, i) => {
    if (sliceCounts[i] !== b.count) errors.push(`slice ${b.tag}: ${sliceCounts[i]} cards != ${b.count}`);
  });

  // Duplicate names in the mainboard.
  const seenNames = new Set();
  for (const row of main) {
    const key = norm(row.name);
    if (seenNames.has(key)) errors.push(`duplicate card in mainboard: ${row.name}`);
    seenNames.add(key);
  }
  if (main.length !== maxSize) errors.push(`mainboard total ${main.length} != largest size ${maxSize}`);

  // Overrides referencing presence and hygiene.
  const overridesByCard = new Map();
  for (const o of overrides) {
    const key = norm(o.card);
    if (o.action === 'include' && !seenNames.has(key)) warn(`include override: ${o.card} is not in the mainboard (rules waived, outranked in the pool)`, 'Overrides');
    if (o.action === 'exclude' && seenNames.has(key)) errors.push(`exclude override: ${o.card} is still in the mainboard`);
    if (!overridesByCard.has(key)) overridesByCard.set(key, []);
    overridesByCard.get(key).push(o);
    if (!cache.byName.get(key)) warn(`override card not in cache: ${o.card}`, 'Overrides');
  }
  for (const list of overridesByCard.values()) {
    const actions = new Set(list.map((o) => o.action));
    const name = list[0].card;
    if (actions.has('include') && actions.has('exclude')) warn(`overrides conflict for ${name}: include + exclude`, 'Overrides');
  }

  // Per-card rules.
  for (const row of main) {
    const card = cache.byName.get(norm(row.name));
    if (!card) { errors.push(`${row.name}: missing from card cache (run refresh)`); continue; }
    const cls = classifyCard(cache, card);
    const { active } = resolveFlags(cls, overridesFor(overrides, card.n));
    const cardErrors = active.map((f) => `${f.id} (${f.label})`);
    if (cardErrors.length) errors.push(`${card.n} — ${cardErrors.join('; ')}`);
    for (const w of cls.warnings || []) warn(`${card.n}: ${w.label}`, 'Cards', { type: 'search', value: card.n, label: 'Find card' });
    if (!row.Set || !row['Collector Number']) warn(`CSV row missing Set/Collector Number: ${row.name}`, 'Rules');
    if (row.Color && !/^[WUBRG]{1,5}$/.test(row.Color)) warn(`CSV row invalid Color for ${row.name}: ${row.Color}`, 'Rules');
  }

  // Per-checkpoint structure bounds: each configured prefix must satisfy its own percentage bounds.
  const bandEntries = bands.map((b, i) => {
    const rows = main.filter((r) => rowBand.get(r) === i);
    return rows.map((row) => ({ row, card: cache.byName.get(norm(row.name)), group: groupOfRow(row, cache) })).filter((e) => e.card);
  });
  for (let k = 0; k < bands.length; k++) {
    const band = bands[k];
    const prefix = bandEntries.slice(0, k + 1).flat();
    if (prefix.length !== band.end) errors.push(`structure at size ${band.end}: prefix has ${prefix.length} cards`);
    for (const ch of structureChecks(config.structure, band.end)) {
      const n = prefix.filter((e) => ch.match(e.card, e.group)).length;
      if (n < ch.min || n > ch.max) errors.push(`structure at size ${band.end}: ${ch.label} has ${n} cards outside ${ch.min}-${ch.max}`);
    }
  }

  const mainCards = main.map((row) => cache.byName.get(norm(row.name))).filter(Boolean);
  const summary = summarizeCards(mainCards, cache, config, overrides);

  // Advisory color guardrails when a color has no configured bound.
  const colorLimits = config.structure.colors || {};
  for (const c of COLORS) {
    if (colorLimits[c]) continue;
    const n = summary.colors[c];
    if (n < CHECKS.colorMin) warn(`color guardrail: ${c} has ${n} cards (< ${CHECKS.colorMin})`, 'Color', { type: 'category', value: COLOR_NAMES[c], label: `Show ${COLOR_NAMES[c]}` });
    if (n > CHECKS.colorMax) warn(`color guardrail: ${c} has ${n} cards (> ${CHECKS.colorMax})`, 'Color', { type: 'category', value: COLOR_NAMES[c], label: `Show ${COLOR_NAMES[c]}` });
  }
  if (summary.power.spread > BALANCE.eloSpreadMax) {
    const byColor = Object.entries(summary.power.perColor).sort((a, b) => b[1] - a[1]);
    warn(`balance: per-color average Elo spread ${summary.power.spread} > ${BALANCE.eloSpreadMax} (${byColor.map(([c, v]) => `${c} ${v}`).join(', ')})`, 'Balance');
  }
  for (const name of summary.power.outliers) {
    const card = cache.byName.get(norm(name));
    warn(`balance: power outlier ${name} (Elo ${Math.round(card.elo)} > median ${Math.round(summary.power.median)} + ${BALANCE.eloOutlierDelta})`, 'Balance', { type: 'search', value: name, label: 'Find card' });
  }

  // The list should be a fixed point of the planning tool.
  const plan = { status: 'skipped', output: '' };
  if (checkPlan) {
    try {
      const planOut = execFileSync(process.execPath, [`${ROOT}tools/plan.mjs`, '--json'], { encoding: 'utf8' });
      const res = JSON.parse(planOut);
      plan.output = res.output;
      if (res.errors?.length) {
        plan.status = 'conflicts';
        warn('plan.mjs reported conflicts; run node tools/plan.mjs to review', 'Plan');
      } else if (res.cuts || res.adds) {
        plan.status = 'changes';
        warn('plan.mjs proposes changes; run node tools/plan.mjs to review', 'Plan');
      } else plan.status = 'clean';
    } catch (e) {
      plan.status = 'conflicts';
      plan.output = e.stdout || e.stderr || '';
      warn('plan.mjs reported conflicts; run node tools/plan.mjs to review', 'Plan');
    }
  }

  return {
    errors,
    warnings,
    waivedLog: summary.waivedLog,
    summary,
    plan,
  };
}
