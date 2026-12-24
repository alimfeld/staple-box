// Shared audit of cube/cubecobra-import.csv against the setup/hard rules, creature guardrail, and station entries
// (documented in cube/primer.md, implemented in rules.mjs).
import { execFileSync } from 'node:child_process';
import {
  ROOT, loadConfig, loadOverrides, loadCache, readCsv, overridesFor,
  resolveFlags, mainboardRows, fixedStationRows, groupOfRow,
  norm, structureCounts, eloSummary, BALANCE, normalizeGuildKey, normalizeTripleKey,
  classifyCard, cardSignals, cubeFilterNote,
} from './lib.mjs';
import { themeTags, THEMES, COLORS, PAIRS } from './rules.mjs';

const COLOR_NAMES = { W: 'White', U: 'Blue', B: 'Black', R: 'Red', G: 'Green' };

// Color guardrail thresholds (card counts in the mainboard).
export const CHECKS = {
  colorMin: 12,
  colorMax: 40,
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
  if (!cache.tagsLoaded) warn('tag cache missing; run node tools/refresh.mjs so tag-based rules fire', 'Rules');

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
  const guildCounts = Object.fromEntries(PAIRS.map((p) => [p, 0]));
  const tripleCounts = {};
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
    else {
      multiCount++;
      if (g.startsWith('M:')) guildCounts[g.slice(2)] = (guildCounts[g.slice(2)] || 0) + 1;
      else if (g.startsWith('X:')) tripleCounts[g.slice(2)] = (tripleCounts[g.slice(2)] || 0) + 1;
    }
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
  const themeCards = [];
  for (const row of main) {
    const card = cache.byName.get(norm(row.name));
    if (!card) { errors.push(`${row.name}: missing from card cache (run refresh)`); continue; }
    const cls = classifyCard(cache, card);
    classes.push(cls);
    themeCards.push({ name: card.n, tags: themeTags(card, cardSignals(cache, card)) });
    const cardOverrides = overridesFor(overrides, card.n);
    const includeReason = cardOverrides.find((o) => o.action === 'include')?.reason || '';
    const { active, waived } = resolveFlags(cls, cardOverrides);
    const cardErrors = [];
    for (const f of active) cardErrors.push(`${f.id} (${f.label})`);
    for (const f of waived) waivedLog.push(`${card.n}: included ${f.id}${includeReason ? ` — ${includeReason}` : ''}`);
    if (cardErrors.length) errors.push(`${card.n} — ${cardErrors.join('; ')}`);
    if (!row.Set || !row['Collector Number']) warn(`CSV row missing Set/Collector Number: ${row.name}`, 'Rules');
    if (row.Color && !/^[WUBRG]{1,5}$/.test(row.Color)) warn(`CSV row invalid Color for ${row.name}: ${row.Color}`, 'Rules');
  }

  // Creature guardrail (enforced), color guardrails and power balance (advisory).
  const mainCards = main.map((row) => cache.byName.get(norm(row.name))).filter(Boolean);
  const sc = structureCounts(mainCards);
  if (sc.creatures < config.structure.creaturesMin || sc.creatures > config.structure.creaturesMax) errors.push(`structure: ${sc.creatures} creatures outside ${config.structure.creaturesMin}-${config.structure.creaturesMax}`);
  const colorLimits = config.structure.colors || {};
  const colorlessLim = config.structure.colorless;
  if (colorlessLim && (colorlessCount < colorlessLim.min || colorlessCount > colorlessLim.max)) {
    errors.push(`structure: colorless has ${colorlessCount} cards outside ${colorlessLim.min}-${colorlessLim.max}`);
  }
  for (const c of COLORS) {
    const n = colorCounts[c];
    const lim = colorLimits[c];
    if (lim) {
      if (n < lim.min || n > lim.max) errors.push(`structure: color ${c} has ${n} cards outside ${lim.min}-${lim.max}`);
    } else {
      if (n < CHECKS.colorMin) warn(`color guardrail: ${c} has ${n} cards (< ${CHECKS.colorMin})`, 'Color', { type: 'category', value: COLOR_NAMES[c], label: `Show ${COLOR_NAMES[c]}` });
      if (n > CHECKS.colorMax) warn(`color guardrail: ${c} has ${n} cards (> ${CHECKS.colorMax})`, 'Color', { type: 'category', value: COLOR_NAMES[c], label: `Show ${COLOR_NAMES[c]}` });
    }
  }
  const multiLim = config.structure.multicolor;
  if (multiLim && (multiCount < multiLim.min || multiCount > multiLim.max)) {
    errors.push(`structure: multicolor has ${multiCount} cards outside ${multiLim.min}-${multiLim.max}`);
  }
  for (const [key, lim] of Object.entries(config.structure.guilds || {})) {
    const pair = normalizeGuildKey(key) || key;
    const n = guildCounts[pair] ?? 0;
    if (n < lim.min || n > lim.max) errors.push(`structure: guild ${pair} has ${n} cards outside ${lim.min}-${lim.max}`);
  }
  for (const [key, lim] of Object.entries(config.structure.triples || {})) {
    const triple = normalizeTripleKey(key) || key;
    const n = tripleCounts[triple] ?? 0;
    if (n < lim.min || n > lim.max) errors.push(`structure: triple ${triple} has ${n} cards outside ${lim.min}-${lim.max}`);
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

  // Theme coverage: enablers vs specific/generic answers in the pool.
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
      guilds: guildCounts,
      triples: tripleCounts,
      multiCount,
      colorlessCount,
      staple: {
        activeCubes: cache.stats.activeCubes,
        candidateLimit: cache.stats.candidateLimit,
        filters: cache.stats.filters,
        filterNote: cubeFilterNote(cache.stats.filters),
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
