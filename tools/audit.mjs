// Shared audit of cube/cubecobra-import.csv against the setup/hard rules, creature guardrail, and station entries
// (documented in cube/primer.md, implemented in rules.mjs).
import { execFileSync } from 'node:child_process';
import {
  ROOT, loadConfig, loadOverrides, loadCache, readCsv, overridesFor,
  resolveFlags, mainboardRows, fixedStationRows, groupOfRow,
  groupLabel, groupOfCard, norm, structureCounts, eloSummary, BALANCE, isCreature,
  classifyCard, cardSignals,
} from './lib.mjs';
import { themeTags, ORACLE_TAG_CHECKS, FUNCTIONAL_TAG_FAMILIES, COLORS } from './rules.mjs';

const COLOR_NAMES = { W: 'White', U: 'Blue', B: 'Black', R: 'Red', G: 'Green' };

// Soft sanity thresholds (percentages of the mainboard unless noted).
export const CHECKS = {
  creatures: [45, 65],
  colorMin: 12,
  colorMax: 40,
  removal: [15, 30],
  sweepersMax: 8,
  counterspellsMax: 10,
  multiroleMin: 15,
  curveBucketMax: 35,
  avgMv: [2.3, 3.2],
  expensiveMax: 20,
  functionalFamilyMax: 2,
};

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
  const waivedLog = [];
  if (!cache.tagsLoaded) warn('oracle tag cache missing; run node tools/refresh.mjs to enable tag warnings', 'Oracle tags');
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

  // Mainboard composition (color distribution is advisory; creature range is enforced below).
  const colorCounts = Object.fromEntries(COLORS.map((c) => [c, 0]));
  let multiCount = 0;
  let colorlessCount = 0;
  const seenNames = new Set();
  for (const row of main) {
    const key = norm(row.name);
    if (seenNames.has(key)) errors.push(`duplicate card in mainboard: ${row.name}`);
    seenNames.add(key);
    const g = groupOfRow(row, cache);
    if (COLORS.includes(g)) colorCounts[g]++;
    else if (g === 'C') colorlessCount++;
    else multiCount++;
  }
  if (main.length !== config.total) errors.push(`mainboard total ${main.length} != target ${config.total}`);

  // Overrides referencing presence and hygiene.
  const overridesByCard = new Map();
  for (const o of overrides) {
    if (o.action === 'include' && !seenNames.has(norm(o.card))) errors.push(`include override: ${o.card} is not in the mainboard`);
    if (o.action === 'exclude' && seenNames.has(norm(o.card))) errors.push(`exclude override: ${o.card} is still in the mainboard`);
    const key = norm(o.card);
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
  const classes = [];
  const cardTags = [];
  let creatureCount = 0;
  for (const row of main) {
    const card = cache.byName.get(norm(row.name));
    if (!card) { errors.push(`${row.name}: missing from card cache (run refresh)`); continue; }
    const cls = classifyCard(cache, card);
    classes.push(cls);
    cardTags.push(themeTags(card, cardSignals(cache, card)));
    if (isCreature(card)) creatureCount++;
    const cardOverrides = overridesFor(overrides, card.n);
    const includeReason = cardOverrides.find((o) => o.action === 'include')?.reason || '';
    const { active, waived } = resolveFlags(cls, cardOverrides);
    const cardErrors = [];
    for (const f of active) cardErrors.push(`${f.id} (${f.label})`);
    for (const f of waived) waivedLog.push(`${card.n}: included ${f.id}${includeReason ? ` — ${includeReason}` : ''}`);
    if (cardErrors.length) errors.push(`${card.n} — ${cardErrors.join('; ')}`);
    for (const slug of cache.tags[card.o] || []) {
      const t = tagCheckBySlug.get(slug);
      if (!t) continue;
      const hint = /^§/.test(t.rule) ? 'review (use an include override if intended)' : 'advisory (guiding principle, not enforced)';
      warn(`${card.n}: oracle tag ${t.slug} (${t.rule}: ${t.label}) — ${hint}`, 'Oracle tags', { type: 'search', value: card.n, label: 'Find card' });
    }
    if (!row.Set || !row['Collector Number']) warn(`CSV row missing Set/Collector Number: ${row.name}`, 'Rules');
    if (row.Color && !/^[WUBRG]{1,5}$/.test(row.Color)) warn(`CSV row invalid Color for ${row.name}: ${row.Color}`, 'Rules');
  }

  // Creature guardrail (enforced), color guardrails and power balance (advisory).
  const mainCards = main.map((row) => cache.byName.get(norm(row.name))).filter(Boolean);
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
      warn(`functional family ${tag}: ${n} cards in ${groupLabel(g)} (> ${CHECKS.functionalFamilyMax})`, 'Functional families');
    }
  }
  const sc = structureCounts(mainCards);
  if (sc.creatures < config.structure.creaturesMin || sc.creatures > config.structure.creaturesMax) errors.push(`structure: ${sc.creatures} creatures outside ${config.structure.creaturesMin}-${config.structure.creaturesMax}`);
  for (const c of COLORS) {
    const n = colorCounts[c];
    if (n < CHECKS.colorMin) warn(`color guardrail: ${c} has ${n} cards (< ${CHECKS.colorMin})`, 'Color', { type: 'category', value: COLOR_NAMES[c], label: `Show ${COLOR_NAMES[c]}` });
    if (n > CHECKS.colorMax) warn(`color guardrail: ${c} has ${n} cards (> ${CHECKS.colorMax})`, 'Color', { type: 'category', value: COLOR_NAMES[c], label: `Show ${COLOR_NAMES[c]}` });
  }
  const elo = eloSummary(mainCards);
  if (elo.spread > BALANCE.eloSpreadMax) {
    const byColor = Object.entries(elo.perColor).sort((a, b) => b[1] - a[1]);
    warn(`balance: per-color average Elo spread ${elo.spread} > ${BALANCE.eloSpreadMax} (${byColor.map(([c, v]) => `${c} ${v}`).join(', ')})`, 'Balance');
  }
  for (const card of elo.outliers) {
    warn(`balance: power outlier ${card.n} (Elo ${Math.round(card.elo)} > median ${Math.round(elo.median)} + ${BALANCE.eloOutlierDelta})`, 'Balance', { type: 'search', value: card.n, label: 'Find card' });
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
  const breakdown = `${COLORS.map((c) => `${c} ${colorCounts[c]}`).join(' | ')} | multicolor ${multiCount} | colorless ${colorlessCount}`;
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
    themeSummary.push({ label, targets, dedicated, flex });
    if (targets === 0 && answers > 0) warn(`theme ${label}: ${answers} answer(s) but 0 targets`, 'Themes');
    else if (targets > 0 && answers === 0) warn(`theme ${label}: ${targets} target(s) but 0 answers`, 'Themes');
    else if (dedicated > targets) warn(`theme ${label}: ${dedicated} dedicated answers for ${targets} target(s)`, 'Themes');
  }

  // Composition guardrails.
  const shareCheck = (label, count, [lo, hi]) => {
    if (pct(count) < lo || pct(count) > hi) warn(`${label} share ${pctStr(count)} outside ${lo}-${hi}%`, 'Composition');
  };
  shareCheck('creature', creatureCount, CHECKS.creatures);
  shareCheck('removal', countRole('removal'), CHECKS.removal);
  if (pct(countRole('sweeper')) > CHECKS.sweepersMax) warn(`sweeper share ${pctStr(countRole('sweeper'))} > ${CHECKS.sweepersMax}%`, 'Composition');
  if (pct(countRole('counterspell')) > CHECKS.counterspellsMax) warn(`counterspell share ${pctStr(countRole('counterspell'))} > ${CHECKS.counterspellsMax}%`, 'Composition');
  if (pct(countRole('multirole')) < CHECKS.multiroleMin) warn(`multirole share ${pctStr(countRole('multirole'))} < ${CHECKS.multiroleMin}%`, 'Composition');
  for (const [role, label] of [['removal', 'removal'], ['selection', 'card selection'], ['evasion', 'evasion'], ['counterspell', 'counterspells']]) {
    if (countRole(role) === 0) warn(`core role missing: ${label}`, 'Composition');
  }

  // Curve sanity.
  if (!curve[1]) warn('curve has no 1-mana cards', 'Curve');
  if (!curve[2]) warn('curve has no 2-mana cards', 'Curve');
  for (const [mv, n] of Object.entries(curve)) {
    if (pct(n) > CHECKS.curveBucketMax) warn(`curve bucket MV ${mv} is ${pctStr(n)} (> ${CHECKS.curveBucketMax}%)`, 'Curve');
  }
  const avg = classes.length ? mvSum / classes.length : 0;
  if (avg < CHECKS.avgMv[0] || avg > CHECKS.avgMv[1]) warn(`average MV ${avgMv} outside ${CHECKS.avgMv[0]}-${CHECKS.avgMv[1]}`, 'Curve');
  const expensive = classes.filter((c) => c.mv >= 5).length;
  if (pct(expensive) > CHECKS.expensiveMax) warn(`MV 5+ share ${pctStr(expensive)} > ${CHECKS.expensiveMax}%`, 'Curve');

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

  const curvePairs = Object.entries(curve).sort((a, b) => +a[0] - +b[0]);
  const roles = {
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
  };
  return {
    errors,
    warnings,
    waivedLog,
    summary: {
      mainCount: main.length,
      target: config.total,
      breakdown,
      avgMv,
      colors: colorCounts,
      multiCount,
      colorlessCount,
      staple: {
        activeCubes: cache.stats.activeCubes,
        candidateLimit: cache.stats.candidateLimit,
        filters: cache.stats.filters,
        exportAt: cache.stats.exportAt || cache.stats.cubeDataLastModified || null,
        generatedAt: cache.generatedAt || null,
      },
      roles,
      curve: curvePairs.map(([mv, count]) => ({ mv: Number(mv), count })),
      structure: sc,
      power: { median: elo.median, perColor: elo.perColor, spread: elo.spread },
      themes: themeSummary,
      waivedLog,
    },
    plan,
  };
}
