// Build a self-contained static gallery page from the Cube Cobra CSV.
import { writeFileSync } from 'node:fs';
import {
  ROOT, readCsv, loadConfig, loadCache, loadOverrides, overridesFor, resolveFlags,
  stapleInfo, mainboardRows, fixedStationRows, norm, BALANCE,
  isCreature, classifyCard, comparePopularity, sliceBands, sliceTagOf,
  CATEGORIES, COLOR_NAMES, GUILD_MAP, SHARD_MAP, CARD_TYPES, cardCategory, cardSubgroup, subgroupRank,
} from './lib.mjs';
import { cardType, S1_REASONS, WARNING_DEFS } from './rules.mjs';
import { runAudit, summarizeCards } from './audit.mjs';
import { resolvePrintProfile, profileCardView, stationCardView } from './mpc-profile.mjs';
import { readCoverage } from './mpc-data.mjs';

const out = process.argv[2] || `${ROOT}cube/gallery.html`;
const { rows } = readCsv();
const cache = loadCache();
const overrides = loadOverrides();
const config = loadConfig();
const profileConfigured = !!config.printProfile;

let resolvedPrint = null;
let printProfileError = null;
if (profileConfigured) {
  try {
    resolvedPrint = await resolvePrintProfile({ config, cache, rows });
  } catch (e) {
    printProfileError = e.message;
  }
}
const printData = resolvedPrint?.data || null;
let printCoverage = null;
let coverageNote = null;
if (printData) {
  const p = config.printProfile;
  const minDPI = p.minDPI ?? 800;
  const language = String(p.language ?? 'EN').toUpperCase();
  const cacheCov = readCoverage({ context: resolvedPrint.context, sizes: config.sizes, minDPI, language });
  if (cacheCov) printCoverage = cacheCov;
  else coverageNote = 'No contributor coverage cache for this profile/cube — run make mpc-refresh.';
}

const WUBRG = ['W', 'U', 'B', 'R', 'G'];
const MANA_COLORS = { W: '#d8c56e', U: '#4a90e2', B: '#6e6e8a', R: '#e05a4a', G: '#4a9e5c', M: '#b08bd0', C: '#9aa0a6' };
const CARD_CATEGORIES = CATEGORIES;
const TABS = profileConfigured ? ['Mainboard', 'Missed', 'Overrides', 'Lands', 'Print profile'] : ['Mainboard', 'Missed', 'Overrides', 'Lands'];
const STATS_SUB = 'Stats';
const COVERAGE_SUB = 'Coverage';
const STATIONS_SUB = 'Stations';
const bands = sliceBands(config.sizes);
const bandByTag = new Map(bands.map((b, i) => [b.tag, { ...b, index: i, label: `${b.start}–${b.end}` }]));
const slices = bands.map((b) => ({ tag: b.tag, label: `${b.start}–${b.end}`, count: b.count }));
const maxSize = config.sizes[config.sizes.length - 1];

function scryfallImage(set, num) {
  return set && num ? `https://api.scryfall.com/cards/${encodeURIComponent(set)}/${encodeURIComponent(num)}?format=image&version=normal` : '';
}

function cardInfo(card) {
  const cls = classifyCard(cache, card);
  const cardOverrides = overridesFor(overrides, card.n);
  const { active, waived } = resolveFlags(cls, cardOverrides);
  const includeOverride = cardOverrides.find((o) => o.action === 'include');
  const flags = [];
  for (const f of active) flags.push({ kind: 'active', text: `${f.rule}: ${f.label}`, title: f.id });
  for (const f of waived) flags.push({ kind: 'waived', text: `${f.rule} waived: ${f.label}`, title: includeOverride?.reason || '' });
  const si = stapleInfo(card, cache.stats);
  return {
    cls,
    activeCount: active.length,
    active: active.map((f) => ({ rule: f.rule, label: f.label, id: f.id, reason: f.reason || '' })),
    flags,
    warnings: cls.warnings || [],
    staple: { count: si.count, total: si.total },
    ratings: {
      staple: Number(si.pct.toFixed(2)),
      elo: Number.isFinite(card.elo) ? Math.round(card.elo) : null,
      sets: Number.isFinite(card.sets) ? card.sets : null,
    },
    overrides: cardOverrides.map((o) => ({ action: o.action, rule: o.rule || '', reason: o.reason })),
  };
}

const mainRows = mainboardRows(rows);
const stationRows = fixedStationRows(rows);
const mainNames = new Set(mainRows.map((r) => norm(r.name)));
const stationNames = new Set(stationRows.map((r) => norm(r.name)));
const selectedCards = mainRows.map((r) => cache.byName.get(norm(r.name))).filter(Boolean);
const weakestSelected = selectedCards.reduce((w, c) => (!w || comparePopularity(c, w, cache.stats) > 0 ? c : w), null);

function detailsOf(card) {
  if (!card) return null;
  const hasPt = (card.p != null && card.p !== '') || (card.u != null && card.u !== '');
  return {
    mana: card.m || '',
    oracle: card.x || '',
    faces: card.faces || null,
    pt: hasPt ? `${card.p ?? ''}/${card.u ?? ''}` : '',
    keywords: card.k || [],
    artist: card.pr?.a || '',
    tags: cache.tags?.[card.o] || [],
  };
}

function rowDisplay(r, info) {
  const cached = cache.byName.get(norm(r.name));
  const colorSource = cached?.i?.length ? cached.i.join('') : (r.Color || '').toUpperCase();
  const colors = WUBRG.filter((c) => colorSource.includes(c));
  const type = r.Type || '';
  const category = cardCategory(type, colors);
  const set = (r.Set || '').trim();
  const num = (r['Collector Number'] || '').trim();
  const tag = sliceTagOf(r, bands);
  const band = tag ? bandByTag.get(tag) : null;
  const sfImage = scryfallImage(set, num);
  return {
    name: r.name,
    slice: tag,
    sliceLabel: band ? band.label : '',
    category,
    subgroup: cardSubgroup(type, colors),
    color: colors.join('') || (category === 'Lands' ? 'L' : 'C'),
    cmc: Number(r.CMC) || 0,
    type,
    rarity: r.Rarity || '',
    print: set && num ? `${set} ${num}` : '',
    image: sfImage,
    scryfallImage: sfImage,
    details: detailsOf(cached),
    ratings: info?.ratings || null,
    flags: info?.flags || [],
    warnings: info?.warnings || [],
    staple: info?.staple || null,
    overrides: info?.overrides || [],
  };
}

function cacheDisplay(card) {
  const info = cardInfo(card);
  const pr = card.pr || {};
  const colors = card.i?.length ? card.i : (card.c || []);
  const type = card.t || '';
  const category = cardCategory(type, colors);
  return {
    name: card.n,
    category,
    subgroup: cardSubgroup(type, colors),
    color: colors.join('') || (category === 'Lands' ? 'L' : 'C'),
    cmc: info.cls.mv,
    type,
    rarity: pr.r || '',
    print: `${pr.s || '?'} ${pr.c || '?'}`,
    image: scryfallImage(pr.s, pr.c),
    details: detailsOf(card),
    ratings: info.ratings,
    flags: info.flags,
    warnings: info.warnings,
    active: info.active,
    staple: info.staple,
    overrides: info.overrides,
  };
}

const cards = mainRows.map((r) => {
  const cached = cache.byName.get(norm(r.name));
  return rowDisplay(r, cached ? cardInfo(cached) : null);
});
const stationCards = stationRows.map((r) => rowDisplay(r, null));

if (printData) {
  for (const c of cards) {
    const prof = printData.cardProfiles.get(norm(c.name));
    if (!prof) continue;
    c.profile = profileCardView(prof);
  }
  for (const c of stationCards) {
    const prof = printData.stationProfiles.get(norm(c.name));
    if (!prof) continue;
    c.profile = stationCardView(prof);
  }
}

// Candidate pool: paper-printed cached cards, excluding fixed station entries.
// Mainboard cards stay in the ranking lists so excluded-card placement is measured against the full pool.
const candidatePool = [];
for (const card of cache.cards) {
  if (stationNames.has(norm(card.n))) continue;
  if (!card.pr?.s || !card.pr?.c) continue;
  const si = stapleInfo(card, cache.stats);
  const ov = overridesFor(overrides, card.n);
  const included = ov.some((o) => o.action === 'include');
  const cls = classifyCard(cache, card);
  const { active } = resolveFlags(cls, ov);
  candidatePool.push({
    card,
    si,
    cls,
    activeCount: active.length,
    excluded: ov.some((o) => o.action === 'exclude'),
    included,
    land: /\bLand\b/i.test(cardType(card)),
    creature: isCreature(card),
  });
}
const popularity = (a, b) => comparePopularity(a.card, b.card, cache.stats);
const legalAll = candidatePool.filter((r) => !r.land && r.activeCount === 0).sort(popularity);
const blockedAll = candidatePool.filter((r) => !r.land && r.activeCount > 0).sort(popularity);
// Excluded cards keep their ranked slot and are marked, so their would-be placement is visible.
// Missed: every hard-rule-blocked nonland staple that outranks the weakest selected card in the largest cube.
const missedCards = (weakestSelected ? blockedAll.filter((r) => !mainNames.has(norm(r.card.n)) && comparePopularity(r.card, weakestSelected, cache.stats) < 0) : []).map((r) => {
  const d = cacheDisplay(r.card);
  d.flags = [];
  d.ruleRow = true;
  d.rules = [...new Set(d.active.map((f) => f.rule))];
  return d;
});

// Overrides tab: every overridden card once, with the natural placement it would have without the override.
const recByName = new Map(candidatePool.map((r) => [norm(r.card.n), r]));
function overrideStatus(o) {
  const key = norm(o.card);
  const card = cache.byName.get(key);
  if (!card) return 'not in card cache (run refresh)';
  const acts = new Set(overridesFor(overrides, o.card).map((x) => x.action));
  if (o.action === 'include') {
    if (acts.has('exclude')) return 'conflict: include + exclude';
    return mainNames.has(key) ? 'in Mainboard (rules waived by include override)' : 'not in Mainboard — rules waived, outranked in the pool';
  }
  if (mainNames.has(key)) return 'conflict: excluded card is still in Mainboard';
  const rec = recByName.get(key);
  if (!rec) return 'excluded — not an eligible staple candidate';
  if (rec.land) return 'excluded — lands are never in the Battle Box';
  if (rec.activeCount > 0) {
    const outranks = weakestSelected && comparePopularity(card, weakestSelected, cache.stats) < 0;
    return outranks ? 'excluded — would be Missed' : 'excluded — rule-blocked (does not outrank the largest cube)';
  }
  const i = legalAll.findIndex((x) => norm(x.card.n) === key);
  if (i >= 0 && i < maxSize) return `excluded — would rank in the ${maxSize}-card pool`;
  return `excluded — outside the top ${maxSize} by staple share`;
}
const overrideCards = [];
const seenOverrides = new Set();
for (const o of overrides) {
  const key = norm(o.card);
  if (seenOverrides.has(key)) continue;
  seenOverrides.add(key);
  const entries = overridesFor(overrides, o.card).map((x) => ({ action: x.action, rule: x.rule || '', reason: x.reason, status: overrideStatus(x) }));
  const card = cache.byName.get(key);
  const display = card
    ? cacheDisplay(card)
    : { name: o.card, category: 'Colorless', subgroup: 'Unknown', color: 'C', cmc: 0, type: '', rarity: '', print: '', image: '', details: null, ratings: null, flags: [], warnings: [], staple: null, overrides: [] };
  display.overrideRows = entries;
  overrideCards.push(display);
}

// Stats: same audit as check.mjs + plan status from plan.mjs.
const audit = runAudit();
const WARNING_GROUPS = ['Plan', 'Overrides', 'Rules', 'Cards', 'Color', 'Balance'];
const WARNING_FILTERS = [...WARNING_DEFS, { id: 'power-outlier', label: 'Power outlier' }];
// Power outlier: fixed full-mainboard definition (Elo > median + delta), same as audit warnings.
const outlierNames = new Set(audit.summary.power.outliers.map(norm));
for (const c of [...cards, ...missedCards, ...overrideCards]) {
  const cached = cache.byName.get(norm(c.name));
  if (!cached || !outlierNames.has(norm(c.name))) continue;
  c.outlier = true;
  c.flags = [...(c.flags || []), {
    kind: 'outlier', text: 'Power outlier',
    title: `Elo ${Math.round(cached.elo)} > median ${Math.round(audit.summary.power.median)} + ${BALANCE.eloOutlierDelta}`,
  }];
}
const warningItems = audit.warnings;
// Stats for every non-empty slice subset, so the Stats sub-tab follows the slice checkboxes.
const sliceSummaries = {};
for (let mask = 1; mask < (1 << bands.length); mask++) {
  const tags = bands.filter((_, i) => (mask >> i) & 1).map((b) => b.tag);
  const subsetCards = mainRows
    .filter((r) => tags.includes(sliceTagOf(r, bands)))
    .map((r) => cache.byName.get(norm(r.name)))
    .filter(Boolean);
  sliceSummaries[tags.join('|')] = summarizeCards(subsetCards, cache, config, overrides);
}
const stats = { summaries: sliceSummaries, errors: audit.errors, warnings: warningItems, plan: audit.plan };

const json = (v) => JSON.stringify(v).replace(/</g, '\\u003c');
const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>The Staple Box — Card Gallery</title>
<style>
  :root { color-scheme: light dark; --bg: #121212; --fg: #eee; --muted: #9aa0a6; --panel: #1e1e1e; --line: #333; --accent: #4a90e2; --warn: #d4a017; --err: #e74c3c; }
  @media (prefers-color-scheme: light) { :root { --bg: #f6f6f4; --fg: #1b1b1b; --muted: #5f6368; --panel: #fff; --line: #ddd; } }
  * { box-sizing: border-box; }
  body { margin: 0; font: 14px/1.4 system-ui, sans-serif; background: var(--bg); color: var(--fg); }
  header { position: sticky; top: 0; z-index: 2; padding: 8px 16px; background: var(--panel); border-bottom: 1px solid var(--line); display: flex; flex-wrap: wrap; gap: 8px; align-items: center; }
  h1 { margin: 0; font-size: 16px; margin-right: auto; }
  input[type=search] { padding: 6px 10px; border: 1px solid var(--line); border-radius: 6px; background: var(--bg); color: var(--fg); min-width: 200px; }
  .tabs { display: flex; flex-wrap: wrap; gap: 6px; padding: 0; }
  .subfilters { position: sticky; top: var(--header-h, 0px); z-index: 1; background: var(--bg); padding: 8px 0; margin-bottom: 8px; border-bottom: 1px solid var(--line); }
  .subtabs { display: flex; flex-wrap: wrap; gap: 6px; }
  .checks { display: flex; flex-wrap: wrap; gap: 12px; margin-top: 10px; align-items: center; }
  .checks label { display: flex; align-items: center; gap: 4px; cursor: pointer; }
  .checks-title { color: var(--muted); font-size: 13px; }
  .tab { border: 1px solid var(--line); background: var(--panel); color: var(--fg); padding: 4px 10px; border-radius: 999px; cursor: pointer; }
  .tab.active { border-color: currentColor; font-weight: 600; }
  main { padding: 0 16px 40px; }
  section h2 { font-size: 16px; margin: 24px 0 4px; }
  section h3 { font-size: 13px; margin: 16px 0 6px; color: var(--muted); font-weight: 600; }
  .grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(300px, 1fr)); gap: 16px; }
  .card { background: var(--panel); border: 1px solid var(--line); border-radius: 8px; overflow: hidden; display: flex; flex-direction: column; }
  .card.excluded { border-color: #d35400; }
  .card.excluded img { opacity: 0.75; }
  .card img { width: 100%; aspect-ratio: 488 / 680; object-fit: cover; background: var(--line); display: block; }
  .meta { padding: 8px 10px 10px; }
  .name { font-weight: 600; }
  .sub { color: var(--muted); font-size: 13px; margin-top: 2px; }
  .bars { display: grid; gap: 4px; margin-top: 6px; }
  .bar-head { display: flex; justify-content: space-between; font-size: 12px; }
  .bar-val { color: var(--muted); }
  .bar-track { height: 5px; background: var(--line); border-radius: 3px; overflow: hidden; margin-top: 2px; }
  .bar-fill { height: 100%; border-radius: 3px; }
  .rule-row { display: grid; grid-auto-flow: column; grid-auto-columns: 1fr; border-bottom: 1px solid var(--line); }
  .rule-cell { display: flex; align-items: center; justify-content: center; padding: 6px 0; color: var(--muted); opacity: 0.4; }
  .rule-cell.on { color: var(--err); opacity: 1; }
  .rule-cell svg { width: 18px; height: 18px; fill: none; stroke: currentColor; stroke-width: 1.8; stroke-linecap: round; stroke-linejoin: round; }
  .rule-cell svg .fill { fill: currentColor; stroke: none; }
  .flags { display: flex; flex-wrap: wrap; gap: 4px; margin-top: 6px; }
  .flag { font-size: 12px; border: 1px solid var(--line); border-radius: 4px; padding: 1px 6px; }
  .flag.active { border-color: #c0392b; color: #e74c3c; }
  .flag.waived { border-color: #27ae60; color: #2ecc71; }
  .flag.override { border-color: #d35400; color: #e67e22; }
  .flag.profile { border-color: var(--accent); color: var(--accent); }
  .variant-list { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 6px; }
  .variant { display: flex; flex-direction: column; gap: 3px; width: 92px; text-decoration: none; color: inherit; border: 1px solid var(--line); border-radius: 6px; padding: 4px; font-size: 11px; }
  .variant.chosen { border-color: var(--accent); box-shadow: 0 0 0 1px var(--accent); }
  .variant img { width: 100%; aspect-ratio: 488 / 680; object-fit: cover; border-radius: 3px; background: var(--line); }
  .variant-label { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .flag.warning { border-color: var(--warn); color: var(--warn); }
  .flag.outlier { border-color: #c0392b; color: #e74c3c; }
  .miss { padding: 12px; color: var(--muted); }
  .empty { padding: 20px 0; color: var(--muted); }
  .stats { max-width: 1100px; }
  .stats p { margin: 6px 0; }
  .stats ul { margin: 4px 0 12px; padding-left: 20px; }
  .stats pre { white-space: pre-wrap; background: var(--panel); border: 1px solid var(--line); padding: 8px; }
  .stats .error-text { color: var(--err); }
  .stats .warn { color: var(--warn); }
  .kpi-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); gap: 10px; margin: 12px 0 4px; }
  .kpi { background: var(--panel); border: 1px solid var(--line); border-radius: 8px; padding: 10px 12px; text-align: left; font: inherit; color: inherit; }
  button.kpi { cursor: pointer; }
  .kpi-val { font-size: 22px; font-weight: 600; }
  .kpi-label { color: var(--muted); font-size: 12px; }
  .kpi.warn .kpi-val { color: var(--warn); }
  .kpi.err .kpi-val { color: var(--err); }
  .hist { display: flex; align-items: flex-end; gap: 6px; height: 150px; padding-top: 18px; }
  .hist-col { flex: 1; display: flex; flex-direction: column; align-items: center; justify-content: flex-end; height: 100%; min-width: 24px; }
  .hist-val { font-size: 11px; color: var(--muted); }
  .hist-bar-wrap { width: 100%; flex: 1; display: flex; align-items: flex-end; }
  .hist-bar { width: 100%; background: var(--accent); border-radius: 3px 3px 0 0; min-height: 2px; }
  .hist-label { font-size: 12px; color: var(--muted); margin-top: 3px; }
  .hbars { display: grid; gap: 6px; }
  .hbar-row { display: grid; grid-template-columns: 110px 1fr 180px; gap: 8px; align-items: center; font-size: 12px; }
  .hbar-track { position: relative; height: 12px; background: var(--line); border-radius: 3px; overflow: hidden; }
  .hbar-fill { height: 100%; border-radius: 3px; }
  .hbar-val { color: var(--muted); text-align: right; }
  .median-tick { position: absolute; top: 0; bottom: 0; border-left: 1px dashed var(--fg); pointer-events: none; }
  .stack { display: flex; height: 12px; }
  .stack-seg { height: 100%; }
  .caption { color: var(--muted); font-size: 12px; margin: 2px 0 6px; }
  .themes-table { border-collapse: collapse; font-size: 13px; }
  .themes-table th, .themes-table td { text-align: right; padding: 4px 10px; border-bottom: 1px solid var(--line); }
  .themes-table th:first-child, .themes-table td:first-child { text-align: left; }
  .warn-group { margin: 6px 0; }
  .warn-group summary { cursor: pointer; font-weight: 600; color: var(--muted); }
  .stats details { margin-top: 16px; }
  .stats details > summary { cursor: pointer; color: var(--muted); }
  .link-btn { background: none; border: none; color: #4a90e2; cursor: pointer; padding: 0 0 0 6px; text-decoration: underline; font: inherit; }
  .override-details { margin-top: 8px; font-size: 12px; }
  .override-row { border-top: 1px dashed var(--line); padding-top: 6px; margin-top: 6px; }
  .override-status { color: var(--muted); margin-top: 2px; }
  .card[role=button] { cursor: pointer; }
  .card[role=button]:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }
  dialog.card-dialog { border: 1px solid var(--line); border-radius: 10px; background: var(--bg); color: var(--fg); padding: 0; width: min(1000px, 94vw); max-width: 94vw; max-height: 92vh; overflow: hidden; }
  dialog.card-dialog::backdrop { background: rgba(0, 0, 0, 0.65); }
  .dialog-inner { display: flex; flex-direction: column; max-height: 92vh; }
  .dialog-bar { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; padding: 8px 12px; background: var(--panel); border-bottom: 1px solid var(--line); }
  .dialog-bar .spacer { margin-left: auto; }
  .dialog-bar .tab:disabled { opacity: 0.4; cursor: default; }
  .dialog-body { display: grid; grid-template-columns: minmax(0, 420px) minmax(0, 1fr); gap: 16px; padding: 16px; overflow: auto; }
  @media (max-width: 760px) { .dialog-body { grid-template-columns: 1fr; } }
  .dialog-image img { width: 100%; height: auto; display: block; border-radius: 10px; background: var(--line); }
  .dialog-info h2 { margin: 0; font-size: 18px; }
  .dialog-info .oracle { white-space: pre-wrap; background: var(--panel); border: 1px solid var(--line); border-radius: 6px; padding: 10px; margin: 8px 0; }
  .dialog-info .face { margin: 10px 0; }
  .dialog-info .face-title { font-weight: 600; }
  .dialog-kv { display: grid; grid-template-columns: max-content 1fr; gap: 2px 10px; margin: 10px 0 0; font-size: 13px; }
  .dialog-kv dt { color: var(--muted); }
  .dialog-kv dd { margin: 0; }
</style>
</head>
<body>
<header>
  <h1>The Staple Box — Card Gallery</h1>
  <input id="q" type="search" placeholder="Search name, type, set…" aria-label="Search cards">
  <nav class="tabs" id="tabs" aria-label="Card lists"></nav>
</header>
<main id="root"></main>
<dialog id="card-dialog" class="card-dialog" aria-label="Card details">
  <div class="dialog-inner">
    <div class="dialog-bar">
      <button type="button" id="dialog-prev" class="tab" title="Previous card (←)">← Prev</button>
      <span id="dialog-count" class="sub"></span>
      <button type="button" id="dialog-next" class="tab" title="Next card (→)">Next →</button>
      <span class="spacer"></span>
      <button type="button" id="dialog-close" class="tab">Close</button>
    </div>
    <div class="dialog-body" id="dialog-body"></div>
  </div>
</dialog>
<script>
const CARDS = ${json(cards)};
const STATION = ${json(stationCards)};
const MISSED = ${json(missedCards)};
const OVERRIDE_CARDS = ${json(overrideCards)};
const STATS = ${json(stats)};
const PRINT_PROFILE = ${json(printData ? {
  source: printData.source,
  fallbackSources: printData.fallbackSources,
  size: printData.size,
  minDPI: printData.minDPI,
  language: printData.language,
  variantPreference: printData.variantPreference,
  stationOverrides: printData.stationOverrides,
  errors: printData.errors,
  selectedCount: printData.selectedKeys.length,
  missed: printData.missed,
  replacements: printData.replacements,
} : null)};
const PRINT_COVERAGE = ${json(printCoverage ? {
  generatedAt: printCoverage.generatedAt,
  minDPI: printCoverage.minDPI,
  language: printCoverage.language,
  sizes: printCoverage.sizes,
  rows: printCoverage.rows,
} : null)};
const PRINT_PROFILE_ERROR = ${json(printProfileError)};
const PRINT_COVERAGE_NOTE = ${json(coverageNote)};
const PRINT_PROFILE_CONFIGURED = ${json(profileConfigured)};
const CATEGORIES = ${json(CATEGORIES)};
const CARD_CATEGORIES = ${json(CARD_CATEGORIES)};
const CARD_TYPES = ${json(CARD_TYPES)};
const GUILDS = ${json(Object.values(GUILD_MAP))};
const SHARDS = ${json(Object.values(SHARD_MAP))};
const WUBRG = ${json(WUBRG)};
const COLOR_NAMES = ${json(COLOR_NAMES)};
const MANA_COLORS = ${json(MANA_COLORS)};
const TABS = ${json(TABS)};
const SLICES = ${json(slices)};
const MISSED_RULES = ${json([...new Set(missedCards.flatMap((c) => c.rules))].sort((a, b) => ['Setup', '§1', '§2', '§3'].indexOf(a) - ['Setup', '§1', '§2', '§3'].indexOf(b)))};
const S1_SUB = ${json(S1_REASONS)};
const STATS_SUB = ${json(STATS_SUB)};
const COVERAGE_SUB = ${json(COVERAGE_SUB)};
const STATIONS_SUB = ${json(STATIONS_SUB)};
const WARNING_GROUPS = ${json(WARNING_GROUPS)};
const WARNING_FILTERS = ${json(WARNING_FILTERS)};
function subgroupRank(category, subgroup) {
  if (category === 'Multicolored') {
    const i = GUILDS.indexOf(subgroup);
    if (i >= 0) return i;
    const s = SHARDS.indexOf(subgroup);
    if (s >= 0) return GUILDS.length + s;
    return 100;
  }
  const i = CARD_TYPES.indexOf(subgroup);
  return i >= 0 ? i : 50;
}
function compareMainboard(a, b) {
  return CATEGORIES.indexOf(a.category) - CATEGORIES.indexOf(b.category) ||
    subgroupRank(a.category, a.subgroup) - subgroupRank(b.category, b.subgroup) ||
    a.subgroup.localeCompare(b.subgroup) ||
    a.cmc - b.cmc || a.name.localeCompare(b.name);
}
const BAR_METRICS = [
  { key: 'staple', label: 'Staple', fmt: (v) => v.toFixed(2) + '%' },
  { key: 'elo', label: 'Power', fmt: (v) => String(v) },
  { key: 'sets', label: 'Sets', fmt: (v) => String(v) },
];
const BAR_RANGE = {};
for (const m of BAR_METRICS) {
  const vals = CARDS.map((c) => c.ratings && c.ratings[m.key]).filter((v) => typeof v === 'number');
  BAR_RANGE[m.key] = [Math.min(...vals), Math.max(...vals)];
}
const PROFILE_SUB = ['All', 'Included', ...(PRINT_PROFILE?.fallbackSources?.length ? ['Fallback'] : []), 'Replacements', 'Excluded / missed', STATIONS_SUB, COVERAGE_SUB];
const state = {
  tab: 'Mainboard',
  mainSub: 'All',
  missedSub: 'All',
  profileSub: 'All',
  slices: new Set(SLICES.map((s) => s.tag)),
  warnFilters: new Set(),
  missedRules: new Set(MISSED_RULES),
  missedS1: new Set(S1_SUB.map((s) => s.id)),
  q: '',
};
{
  const p = new URLSearchParams(location.hash.slice(1));
  const subs = ['All', ...CARD_CATEGORIES];
  const list = (key) => p.has(key) ? p.get(key).split(',') : null;
  const tab = p.get('tab');
  if (TABS.includes(tab)) state.tab = tab;
  if (subs.includes(p.get('mainSub'))) state.mainSub = p.get('mainSub');
  if (subs.includes(p.get('missedSub'))) state.missedSub = p.get('missedSub');
  if (PROFILE_SUB.includes(p.get('profileSub'))) state.profileSub = p.get('profileSub');
  const slices = list('slices');
  if (slices) state.slices = new Set(SLICES.map((x) => x.tag).filter((t) => slices.includes(t)));
  const rules = list('missedRules');
  if (rules) state.missedRules = new Set(MISSED_RULES.filter((r) => rules.includes(r)));
  const s1 = list('missedS1');
  if (s1) state.missedS1 = new Set(S1_SUB.map((x) => x.id).filter((r) => s1.includes(r)));
  const warn = list('warn');
  if (warn) state.warnFilters = new Set(WARNING_FILTERS.map((w) => w.id).filter((id) => warn.includes(id)));
  if (p.has('q')) state.q = p.get('q');
}
const root = document.getElementById('root');
const tabsEl = document.getElementById('tabs');
const qInput = document.getElementById('q');

function el(tag, cls, text) {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text != null) n.textContent = text;
  return n;
}

function barRow(label, value, max, text, color, title) {
  const row = el('div', 'hbar-row');
  row.appendChild(el('span', null, label));
  const track = el('div', 'hbar-track');
  const fill = el('div', 'hbar-fill');
  fill.style.width = (max ? Math.min(1, Math.max(0, value / max)) * 100 : 0).toFixed(1) + '%';
  fill.style.background = color;
  track.appendChild(fill);
  row.appendChild(track);
  row.appendChild(el('span', 'hbar-val', text));
  if (title) row.title = title;
  return row;
}

function textMatch(c) {
  if (!state.q) return true;
  const q = state.q.toLowerCase();
  const extra = c.overrideRows ? c.overrideRows.flatMap((r) => [r.action, r.reason, r.status]) : [];
  return [c.name, c.type, c.subgroup, c.print, c.rarity, ...extra].join(' ').toLowerCase().includes(q);
}

function s1Reasons(c) {
  const ids = (c.active || []).filter((f) => f.rule === '§1').map((f) => S1_SUB.some((s) => s.id === f.reason) ? f.reason : 'other');
  return [...new Set(ids)];
}

function missedMatch(c) {
  const matched = (c.rules || []).filter((r) => state.missedRules.has(r));
  return matched.some((r) => r !== '§1' || s1Reasons(c).some((id) => state.missedS1.has(id)));
}

function warnIds(c) {
  const ids = (c.warnings || []).map((w) => w.id);
  if (c.outlier) ids.push('power-outlier');
  return ids;
}

function warnMatch(c) {
  return !state.warnFilters.size || warnIds(c).some((id) => state.warnFilters.has(id));
}

function tabCount(id) {
  if (id === 'Mainboard') return CARDS.filter((c) => state.slices.has(c.slice) && textMatch(c) && warnMatch(c)).length;
  if (id === 'Missed') return MISSED.filter((c) => missedMatch(c) && textMatch(c)).length;
  if (id === 'Lands') return STATION.filter(textMatch).length;
  if (id === 'Print profile') return PRINT_PROFILE ? PRINT_PROFILE.selectedCount : 0;
  return OVERRIDE_CARDS.filter(textMatch).length;
}

function profileBadgeLabel(p) {
  if (!p || !p.status) return null;
  if (p.status === 'printed') return 'print: included';
  if (p.status === 'replacement') return 'print: replacement';
  if (p.status === 'missed') return 'print: missed';
  return null;
}

function renderTabs() {
  tabsEl.textContent = '';
  for (const id of TABS) {
    const b = el('button', 'tab' + (state.tab === id ? ' active' : ''), id + ' (' + tabCount(id) + ')');
    b.type = 'button';
    b.onclick = () => { state.tab = id; render(); };
    tabsEl.appendChild(b);
  }
}

function makeSubnav(parent, items, current, counts, onPick) {
  const nav = el('nav', 'subtabs');
  for (const item of items) {
    const label = item === STATS_SUB || item === COVERAGE_SUB || item === STATIONS_SUB ? item : item + ' (' + counts(item) + ')';
    const b = el('button', 'tab' + (current === item ? ' active' : ''), label);
    b.type = 'button';
    b.onclick = () => onPick(item);
    nav.appendChild(b);
  }
  parent.appendChild(nav);
}

function renderChecks(list, opts = {}) {
  const wrap = el('div', 'checks');
  if (!list.length) return wrap;
  if (opts.title) wrap.appendChild(el('span', 'checks-title', opts.title));
  for (const item of list) {
    const label = el('label');
    const cb = el('input');
    cb.type = 'checkbox';
    cb.checked = item.checked;
    cb.onchange = () => { item.onToggle(cb.checked); render(); };
    label.appendChild(cb);
    label.appendChild(el('span', null, item.label));
    if (item.title) label.title = item.title;
    wrap.appendChild(label);
  }
  if (opts.onAll) {
    const all = list.every((item) => item.checked);
    const b = el('button', 'tab', all ? 'None' : 'All');
    b.type = 'button';
    b.title = all ? 'Uncheck all' : 'Check all';
    b.onclick = () => { opts.onAll(!all); render(); };
    wrap.appendChild(b);
  }
  return wrap;
}

function renderSliceChecks() {
  return renderChecks(SLICES.map((s) => ({
    label: s.label + ' (' + (s.count || 0) + ')',
    checked: state.slices.has(s.tag),
    title: s.tag,
    onToggle: (on) => { if (on) state.slices.add(s.tag); else state.slices.delete(s.tag); },
  })), { onAll: (on) => SLICES.forEach((s) => (on ? state.slices.add(s.tag) : state.slices.delete(s.tag))) });
}

function renderMissed() {
  const sub = state.missedSub;
  const bar = el('div', 'subfilters');
  makeSubnav(bar, ['All', ...CARD_CATEGORIES], sub, (item) => MISSED.filter((c) => (item === 'All' || c.category === item) &&
    missedMatch(c) && textMatch(c)).length, (item) => { state.missedSub = item; render(); });
  const ruleTitle = Object.fromEntries(RULE_COLUMNS.map((c) => [c.rule, c.title]));
  bar.appendChild(renderChecks(MISSED_RULES.map((r) => ({
    label: (ruleTitle[r] || r) + ' (' + MISSED.filter((c) => (c.rules || []).includes(r)).length + ')',
    checked: state.missedRules.has(r),
    onToggle: (on) => { if (on) state.missedRules.add(r); else state.missedRules.delete(r); },
  })), { onAll: (on) => MISSED_RULES.forEach((r) => (on ? state.missedRules.add(r) : state.missedRules.delete(r))) }));
  const s1Items = S1_SUB.map((s) => ({
    s, count: MISSED.filter((c) => s1Reasons(c).includes(s.id)).length,
  })).filter(({ count }) => count > 0);
  if (s1Items.length) {
    bar.appendChild(renderChecks(s1Items.map(({ s, count }) => ({
      label: s.label + ' (' + count + ')',
      checked: state.missedS1.has(s.id),
      onToggle: (on) => { if (on) state.missedS1.add(s.id); else state.missedS1.delete(s.id); },
    })), { title: '§1 reasons:', onAll: (on) => s1Items.forEach(({ s }) => (on ? state.missedS1.add(s.id) : state.missedS1.delete(s.id))) }));
  }
  root.appendChild(bar);
  const filtered = MISSED.filter((c) => (sub === 'All' || c.category === sub) &&
    missedMatch(c) && textMatch(c));
  if (!filtered.length) { root.appendChild(el('div', 'empty', 'No cards match.')); return; }
  const sec = el('section');
  sec.appendChild(el('h2', null, 'Missed — ' + filtered.length));
  sec.appendChild(el('h3', null, 'All hard-rule-blocked staples above the weakest selected card' + (sub === 'All' ? '' : ' · ' + sub)));
  const grid = el('div', 'grid');
  for (const c of filtered) renderCard(c, grid, filtered, filtered.indexOf(c));
  sec.appendChild(grid);
  root.appendChild(sec);
}

function renderLands() {
  const list = STATION.filter(textMatch);
  if (!list.length) { root.appendChild(el('div', 'empty', 'No cards match.')); return; }
  const sec = el('section');
  sec.appendChild(el('h2', null, 'Lands (station, fixed) — ' + list.length));
  sec.appendChild(el('h3', null, '${stationCards.length} fixed station entries, outside the configured sizes (${config.sizes.join(', ')})'));
  const grid = el('div', 'grid');
  for (const c of list) renderCard(c, grid, list, list.indexOf(c));
  sec.appendChild(grid);
  root.appendChild(sec);
}

function renderMainboard() {
  const sub = state.mainSub;
  const bar = el('div', 'subfilters');
  makeSubnav(bar, ['All', ...CATEGORIES, STATS_SUB], sub, (item) => {
    if (item === STATS_SUB) return 0;
    return CARDS.filter((c) => state.slices.has(c.slice) && (item === 'All' || c.category === item) && textMatch(c) && warnMatch(c)).length;
  }, (item) => { state.mainSub = item; render(); });
  bar.appendChild(renderSliceChecks());
  const warnItems = WARNING_FILTERS.map((w) => ({
    w, count: CARDS.filter((c) => state.slices.has(c.slice) && warnIds(c).includes(w.id)).length,
  })).filter(({ w, count }) => count > 0 || state.warnFilters.has(w.id));
  if (warnItems.length) {
    bar.appendChild(renderChecks(warnItems.map(({ w, count }) => ({
      label: w.label + ' (' + count + ')',
      checked: state.warnFilters.has(w.id),
      onToggle: (on) => { if (on) state.warnFilters.add(w.id); else state.warnFilters.delete(w.id); },
    })), { title: 'Warnings:', onAll: (on) => warnItems.forEach(({ w }) => (on ? state.warnFilters.add(w.id) : state.warnFilters.delete(w.id))) }));
  }
  root.appendChild(bar);
  if (sub === STATS_SUB) { renderStats(); return; }
  const list = CARDS.filter((c) => state.slices.has(c.slice) && (sub === 'All' || c.category === sub) && textMatch(c) && warnMatch(c)).slice().sort(compareMainboard);
  if (!list.length) { root.appendChild(el('div', 'empty', 'No cards match.')); return; }
  for (const cat of CATEGORIES) {
    const group = list.filter((c) => c.category === cat);
    if (!group.length) continue;
    const sec = el('section');
    sec.appendChild(el('h2', null, cat + ' — ' + group.length));
    const subnames = [...new Set(group.map((c) => c.subgroup))].sort((a, b) =>
      subgroupRank(group[0].category, a) - subgroupRank(group[0].category, b) ||
      a.localeCompare(b));
    for (const name of subnames) {
      const subcards = group.filter((c) => c.subgroup === name);
      sec.appendChild(el('h3', null, name + ' — ' + subcards.length));
      const grid = el('div', 'grid');
      for (const c of subcards) renderCard(c, grid, list, list.indexOf(c));
      sec.appendChild(grid);
    }
    root.appendChild(sec);
  }
}

function applyWarningAction(action) {
  if (!action) return;
  if (action.type === 'category') { state.tab = 'Mainboard'; state.mainSub = action.value; state.q = ''; qInput.value = ''; }
  if (action.type === 'search') { state.tab = 'Mainboard'; state.mainSub = 'All'; state.q = action.value; qInput.value = action.value; }
  render();
}

function renderStats() {
  const selected = SLICES.filter((s) => state.slices.has(s.tag));
  const key = selected.map((s) => s.tag).join('|');
  const sec = el('section', 'stats');
  sec.appendChild(el('h2', null, 'Mainboard stats' + (selected.length ? ' — slices ' + selected.map((s) => s.label).join(', ') : '')));
  if (!key) {
    sec.appendChild(el('div', 'empty', 'Select at least one slice.'));
    root.appendChild(sec);
    return;
  }
  const s = STATS.summaries[key];
  const selectedTotal = CARDS.filter((c) => state.slices.has(c.slice)).length;
  const total = s.mainCount || 1;
  const share = (n) => (n / total) * 100;

  const kpis = el('div', 'kpi-grid');
  const kpi = (label, value, cls, onClick) => {
    const n = el(onClick ? 'button' : 'div', 'kpi' + (cls ? ' ' + cls : ''));
    if (onClick) { n.type = 'button'; n.onclick = onClick; }
    n.appendChild(el('div', 'kpi-val', value));
    n.appendChild(el('div', 'kpi-label', label));
    kpis.appendChild(n);
  };
  kpi('Cards', s.mainCount + ' / ' + selectedTotal);
  kpi('Avg MV', s.avgMv);
  kpi('Creatures / Spells', s.structure.creatures + ' / ' + s.structure.spells);
  kpi('Median Elo', String(Math.round(s.power.median)));
  kpi('Errors', String(STATS.errors.length), STATS.errors.length ? 'err' : '');
  kpi('Warnings', String(STATS.warnings.length), STATS.warnings.length ? 'warn' : '', STATS.warnings.length ? () => {
    const w = document.getElementById('warnings');
    if (w) w.scrollIntoView({ behavior: 'smooth' });
  } : null);
  sec.appendChild(kpis);

  if (STATS.errors.length) {
    sec.appendChild(el('h3', 'error-text', 'Errors (' + STATS.errors.length + ')'));
    const ul = el('ul');
    for (const e of STATS.errors) ul.appendChild(el('li', 'error-text', e));
    sec.appendChild(ul);
  }
  sec.appendChild(el('h3', null, 'Plan status'));
  if (STATS.plan.status === 'clean') sec.appendChild(el('p', null, 'plan.mjs: no changes proposed.'));
  else if (STATS.plan.output) sec.appendChild(el('pre', null, STATS.plan.output));
  else sec.appendChild(el('p', null, 'plan.mjs: status ' + STATS.plan.status));

  sec.appendChild(el('h3', null, 'Mana curve'));
  const curveMax = Math.max(1, ...s.curve.map((x) => x.count));
  const hist = el('div', 'hist');
  for (const x of s.curve) {
    const col = el('div', 'hist-col');
    col.appendChild(el('div', 'hist-val', String(x.count)));
    const wrap = el('div', 'hist-bar-wrap');
    const bar = el('div', 'hist-bar');
    bar.style.height = (x.count / curveMax * 100).toFixed(1) + '%';
    bar.style.background = 'var(--accent)';
    wrap.appendChild(bar);
    col.appendChild(wrap);
    col.appendChild(el('div', 'hist-label', 'MV ' + x.mv));
    col.title = x.count + ' cards · ' + share(x.count).toFixed(1) + '%';
    hist.appendChild(col);
  }
  sec.appendChild(hist);

  sec.appendChild(el('h3', null, 'Color distribution'));
  const colorsWrap = el('div', 'hbars');
  const colorMax = Math.max(1, ...WUBRG.map((c) => s.colors[c]), s.multiCount, s.colorlessCount);
  const colorData = [...WUBRG.map((c) => [COLOR_NAMES[c], s.colors[c], MANA_COLORS[c]]), ['Multicolor', s.multiCount, MANA_COLORS.M], ['Colorless', s.colorlessCount, MANA_COLORS.C]];
  for (const [label, n, color] of colorData) {
    colorsWrap.appendChild(barRow(label, n, colorMax, n + ' · ' + share(n).toFixed(1) + '%', color));
  }
  sec.appendChild(colorsWrap);

  sec.appendChild(el('h3', null, 'Structure per color'));
  sec.appendChild(el('div', 'caption', 'Creatures (accent) / Spells (muted) · overall ' + s.structure.creatures + ' creatures / ' + s.structure.spells + ' spells'));
  const structWrap = el('div', 'hbars');
  const structMax = Math.max(1, ...WUBRG.map((c) => s.colors[c]));
  for (const c of WUBRG) {
    const cardTotal = s.colors[c] || 0;
    const creatures = s.structure.perColor[c] || 0;
    const spells = cardTotal - creatures;
    const row = el('div', 'hbar-row');
    row.appendChild(el('span', null, COLOR_NAMES[c]));
    const track = el('div', 'hbar-track');
    const stack = el('div', 'stack');
    stack.style.width = (cardTotal / structMax * 100).toFixed(1) + '%';
    const segC = el('div', 'stack-seg');
    segC.style.width = (cardTotal ? creatures / cardTotal * 100 : 0) + '%';
    segC.style.background = 'var(--accent)';
    const segS = el('div', 'stack-seg');
    segS.style.width = (cardTotal ? spells / cardTotal * 100 : 0) + '%';
    segS.style.background = 'var(--muted)';
    stack.appendChild(segC);
    stack.appendChild(segS);
    track.appendChild(stack);
    row.appendChild(track);
    row.appendChild(el('span', 'hbar-val', creatures + ' / ' + spells));
    row.title = c + ': ' + creatures + ' creatures, ' + spells + ' spells';
    structWrap.appendChild(row);
  }
  sec.appendChild(structWrap);

  sec.appendChild(el('h3', null, 'Average Elo per color'));
  const median = s.power.median;
  const eloVals = WUBRG.map((c) => s.power.perColor[c]);
  const eMin = Math.min(median, ...eloVals) - 25;
  const eMax = Math.max(median, ...eloVals) + 25;
  sec.appendChild(el('div', 'caption', 'Dashed line = median ' + Math.round(median) + ' · spread ' + s.power.spread + ' (warning above ${BALANCE.eloSpreadMax}) · scale ' + Math.round(eMin) + '–' + Math.round(eMax)));
  const eloWrap = el('div', 'hbars');
  const medianPos = ((median - eMin) / (eMax - eMin) * 100).toFixed(1) + '%';
  for (const c of WUBRG) {
    const v = s.power.perColor[c];
    const row = el('div', 'hbar-row');
    row.appendChild(el('span', null, COLOR_NAMES[c]));
    const track = el('div', 'hbar-track');
    const fill = el('div', 'hbar-fill');
    fill.style.width = ((v - eMin) / (eMax - eMin) * 100).toFixed(1) + '%';
    fill.style.background = MANA_COLORS[c];
    track.appendChild(fill);
    const tick = el('div', 'median-tick');
    tick.style.left = medianPos;
    track.appendChild(tick);
    row.appendChild(track);
    row.appendChild(el('span', 'hbar-val', String(v)));
    eloWrap.appendChild(row);
  }
  sec.appendChild(eloWrap);

  sec.appendChild(el('h3', null, 'Roles'));
  const roleWrap = el('div', 'hbars');
  const roleRows = [
    ['Removal', s.roles.removal],
    ['Sweepers', s.roles.sweepers],
    ['Counterspells', s.roles.counterspells],
    ['Modal', s.roles.modal],
    ['Multirole', s.roles.multirole],
    ['Flex', s.roles.flex],
    ['Draw 2+', s.roles.draw2],
    ['Engines', s.roles.engines],
    ['3 pips', s.roles.pips3],
    ['4+ pips', s.roles.pips4],
  ];
  const roleMax = Math.max(1, ...roleRows.map((r) => r[1]));
  for (const [label, n] of roleRows) {
    roleWrap.appendChild(barRow(label, n, roleMax, n + ' · ' + share(n).toFixed(1) + '%', 'var(--accent)'));
  }
  sec.appendChild(roleWrap);

  sec.appendChild(el('h3', null, 'Themes'));
  sec.appendChild(el('div', 'caption', 'Enablers = cards that are or reward the theme · Specific answers = hate or removal aimed at it · Generic answers = flexible removal that also hits it · hover a count for the cards'));
  const table = el('table', 'themes-table');
  const thead = el('thead');
  const hr = el('tr');
  for (const h of ['Theme', 'Enablers', 'Answers (specific)', 'Answers (generic)']) hr.appendChild(el('th', null, h));
  thead.appendChild(hr);
  table.appendChild(thead);
  const tbody = el('tbody');
  const themeCell = (text, names) => {
    const td = el('td', null, text == null ? '—' : String(text));
    if (names && names.length) td.title = names.join(', ');
    return td;
  };
  for (const t of s.themes) {
    const tr = el('tr');
    tr.appendChild(el('td', null, t.label));
    tr.appendChild(themeCell(t.enablers, t.enablerNames));
    tr.appendChild(themeCell(t.specific, t.specificNames));
    tr.appendChild(themeCell(t.generic, t.genericNames));
    tbody.appendChild(tr);
  }
  table.appendChild(tbody);
  sec.appendChild(table);

  sec.appendChild(el('div', 'caption', 'Errors, warnings and plan status cover the full exported CSV.'));
  const warnTitle = el('h3', null, 'Warnings (' + STATS.warnings.length + ')');
  warnTitle.id = 'warnings';
  sec.appendChild(warnTitle);
  if (!STATS.warnings.length) sec.appendChild(el('p', null, 'No warnings.'));
  for (const group of WARNING_GROUPS) {
    const items = STATS.warnings.filter((w) => w.group === group);
    if (!items.length) continue;
    const det = el('details', 'warn-group');
    if (group === 'Plan' || group === 'Overrides') det.open = true;
    det.appendChild(el('summary', null, group + ' (' + items.length + ')'));
    const ul = el('ul');
    for (const w of items) {
      const li = el('li');
      li.appendChild(el('span', null, w.text));
      if (w.action) {
        const b = el('button', 'link-btn', w.action.label);
        b.type = 'button';
        b.onclick = () => applyWarningAction(w.action);
        li.appendChild(b);
      }
      ul.appendChild(li);
    }
    det.appendChild(ul);
    sec.appendChild(det);
  }

  const about = el('details');
  about.appendChild(el('summary', null, 'About this page'));
  const aboutList = el('ul');
  for (const line of [
    'Staple = share of active cubes · Power = Cube Cobra Elo (advisory) · Sets = distinct paper English sets.',
    'Bars on cards: position within current Mainboard min–max, blue = low → red = high.',
    'Roles and theme tags are heuristic summaries.',
    'Card warnings are advisory: they flag inert mentions of excluded mechanisms and land cards outside the battlefield; they never block a card.',
    'Balance warnings: per-color Elo spread > ${BALANCE.eloSpreadMax}, power outlier > median + ${BALANCE.eloOutlierDelta}.',
    '${cards.length} library cards across slices (${slices.map((s) => s.label).join(', ')}) · ${stationCards.length} fixed station entries · Missed = all hard-rule-blocked staples above the weakest selected card (excluded cards keep their slot and are marked).',
    'Staple snapshot: ' + s.staple.activeCubes + ' active public cubes (' + s.staple.filterNote + 'updated within ' + s.staple.filters.maxAgeYears + 'y) · export ' + (s.staple.exportAt || '?') + (s.staple.generatedAt ? ' · snapshot ' + s.staple.generatedAt : ''),
  ]) aboutList.appendChild(el('li', null, line));
  about.appendChild(aboutList);
  if (s.waivedLog.length) {
    about.appendChild(el('p', null, 'Include overrides waived (' + s.waivedLog.length + ')'));
    const ul = el('ul');
    for (const line of s.waivedLog) ul.appendChild(el('li', null, line));
    about.appendChild(ul);
  }
  sec.appendChild(about);
  root.appendChild(sec);
}

const RULE_DEFS = [
  { rule: 'Setup', title: 'Setup', icon: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="3" width="14" height="18" rx="2"/><path d="M9 8h6M9 12h6M9 16h4"/></svg>' },
  { rule: '§1', title: '§1 No accessories', icon: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="4" width="16" height="16" rx="3"/><circle class="fill" cx="9" cy="9" r="1.4"/><circle class="fill" cx="15" cy="9" r="1.4"/><circle class="fill" cx="15" cy="15" r="1.4"/></svg>' },
  { rule: '§2', title: '§2 No shuffling or searching', icon: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="4" width="5" height="16" rx="1"/><rect x="10" y="6" width="5" height="14" rx="1"/><rect x="16" y="4" width="4" height="16" rx="1"/></svg>' },
  { rule: '§3', title: '§3 No direct land destruction', icon: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2l8 5v10l-8 5-8-5V7z"/><path d="M12 8v8"/></svg>' },
];
// Setup only appears when a missed card is actually flagged by it (format construction rules rarely block staples).
const RULE_COLUMNS = RULE_DEFS.filter((c) => MISSED_RULES.includes(c.rule));

function renderRuleRow(active) {
  const row = el('div', 'rule-row');
  for (const col of RULE_COLUMNS) {
    const labels = active.filter((f) => f.rule === col.rule).map((f) => f.label);
    const cell = el('div', 'rule-cell' + (labels.length ? ' on' : ''));
    cell.innerHTML = col.icon;
    cell.title = labels.length ? col.title + ': ' + labels.join('; ') : col.title + ' — not violated';
    cell.setAttribute('aria-label', cell.title);
    row.appendChild(cell);
  }
  return row;
}

function renderRatings(c) {
  if (!c.ratings) return null;
  const bars = el('div', 'bars');
  for (const m of BAR_METRICS) {
    const v = c.ratings[m.key];
    const row = el('div', 'bar-row');
    const head = el('div', 'bar-head');
    head.appendChild(el('span', null, m.label));
    head.appendChild(el('span', 'bar-val', v == null ? '—' : m.fmt(v)));
    row.appendChild(head);
    const track = el('div', 'bar-track');
    const fill = el('div', 'bar-fill');
    if (v != null && Number.isFinite(v)) {
      const range = BAR_RANGE[m.key];
      const t = range[1] > range[0] ? Math.min(1, Math.max(0, (v - range[0]) / (range[1] - range[0]))) : 0;
      fill.style.width = (t * 100).toFixed(1) + '%';
      fill.style.background = 'hsl(' + Math.round(210 * (1 - t)) + ' 75% 50%)';
    }
    track.appendChild(fill);
    row.appendChild(track);
    if (m.key === 'staple' && c.staple) row.title = c.staple.count + ' / ' + c.staple.total + ' active cubes';
    bars.appendChild(row);
  }
  return bars;
}

function renderCard(c, grid, list, index, useProxy = false) {
  const excluded = (c.overrides || []).some((o) => o.action === 'exclude') || (c.overrideRows || []).some((o) => o.action === 'exclude');
  const card = el('article', 'card' + (excluded ? ' excluded' : ''));
  card.tabIndex = 0;
  card.setAttribute('role', 'button');
  card.setAttribute('aria-label', 'Open details for ' + c.name);
  card.onclick = () => openCard(list, index, useProxy);
  card.onkeydown = (e) => {
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openCard(list, index, useProxy); }
  };
  if (c.ruleRow) card.appendChild(renderRuleRow(c.active || []));
  const src = useProxy && c.profile?.image ? c.profile.image : c.image;
  const canFallback = !!(useProxy && c.profile?.image && c.scryfallImage);
  if (src) {
    const img = el('img');
    img.loading = 'lazy';
    img.alt = c.name;
    img.src = src;
    img.onerror = () => {
      if (canFallback && !img.dataset.fallback) { img.dataset.fallback = '1'; img.src = c.scryfallImage; }
      else img.replaceWith(el('div', 'miss', 'No image'));
    };
    card.appendChild(img);
  } else {
    card.appendChild(el('div', 'miss', 'No image'));
  }
  const meta = el('div', 'meta');
  meta.appendChild(el('div', 'name', c.name));
  meta.appendChild(el('div', 'sub', 'MV ' + c.cmc + ' · ' + (c.color || '—') + (c.print ? ' · ' + c.print : '') + (c.rarity ? ' · ' + c.rarity : '') + (c.sliceLabel ? ' · slice ' + c.sliceLabel : '')));
  meta.appendChild(el('div', 'sub', c.type));
  if (c.profile) {
    if (c.profile.status === 'missed' && c.profile.replacedBy) meta.appendChild(el('div', 'sub', 'Replaced by ' + c.profile.replacedBy));
    if (c.profile.status === 'replacement' && c.profile.replaces) meta.appendChild(el('div', 'sub', 'Replaces ' + c.profile.replaces));
  }
  const bars = renderRatings(c);
  if (bars) meta.appendChild(bars);
  if (c.flags && c.flags.length) {
    const flags = el('div', 'flags');
    for (const f of c.flags) {
      const badge = el('span', 'flag ' + f.kind, f.text);
      if (f.title) badge.title = f.title;
      flags.appendChild(badge);
    }
    meta.appendChild(flags);
  }
  if (c.warnings && c.warnings.length) {
    const flags = el('div', 'flags');
    for (const w of c.warnings) {
      const badge = el('span', 'flag warning', 'Warning: ' + w.label);
      badge.title = 'Advisory only — review manually';
      flags.appendChild(badge);
    }
    meta.appendChild(flags);
  }
  if (c.overrides && c.overrides.length) {
    const flags = el('div', 'flags');
    for (const o of c.overrides) {
      const badge = el('span', 'flag override', (o.action === 'exclude' ? 'excluded' : o.action + ' override') + (o.rule ? ' ' + o.rule : ''));
      badge.title = o.reason;
      flags.appendChild(badge);
    }
    meta.appendChild(flags);
  }
  if (c.overrideRows && c.overrideRows.length) {
    const details = el('div', 'override-details');
    for (const o of c.overrideRows) {
      const row = el('div', 'override-row');
      row.appendChild(el('strong', null, o.action + (o.rule ? ' ' + o.rule : '') + ': '));
      row.appendChild(document.createTextNode(o.reason));
      row.appendChild(el('div', 'override-status', o.status));
      details.appendChild(row);
    }
    meta.appendChild(details);
  }
  if (c.profile) {
    const label = profileBadgeLabel(c.profile);
    if (label || c.profile.fallback || c.profile.override) {
      const flags = el('div', 'flags');
      if (label) {
        const badge = el('span', 'flag profile', label);
        badge.title = c.profile.reason || (c.profile.status === 'replacement' && c.profile.replaces ? 'Replaces ' + c.profile.replaces : c.profile.status === 'printed' ? 'Included in the print list' : '');
        flags.appendChild(badge);
      }
      if (c.profile.fallback) {
        const fb = el('span', 'flag profile', 'fallback: ' + (c.profile.source || 'fallback'));
        fb.title = c.profile.reason || 'Uses a fallback contributor';
        flags.appendChild(fb);
      }
      if (c.profile.override) {
        const ob = el('span', 'flag override', 'variant override: ' + c.profile.override);
        flags.appendChild(ob);
      }
      meta.appendChild(flags);
    }
  }
  card.appendChild(meta);
  grid.appendChild(card);
}

function renderOverrides() {
  const list = OVERRIDE_CARDS.filter(textMatch);
  if (!list.length) { root.appendChild(el('div', 'empty', 'No cards match.')); return; }
  const sec = el('section');
  sec.appendChild(el('h2', null, 'Overrides — ' + list.length));
  sec.appendChild(el('h3', null, 'Entries from config/overrides.json'));
  const grid = el('div', 'grid');
  for (const c of list) renderCard(c, grid, list, list.indexOf(c));
  sec.appendChild(grid);
  root.appendChild(sec);
}

function renderPrintProfile() {
  const sec = el('section');
  if (PRINT_PROFILE_ERROR) {
    sec.appendChild(el('h2', null, 'Print profile'));
    sec.appendChild(el('div', 'error-text', 'Print profile error: ' + PRINT_PROFILE_ERROR));
    root.appendChild(sec);
    return;
  }
  if (!PRINT_PROFILE) {
    sec.appendChild(el('h2', null, 'Print profile'));
    sec.appendChild(el('div', 'empty', 'No print profile configured.'));
    root.appendChild(sec);
    return;
  }
  const statusMatch = (c, item) => {
    const st = c.profile?.status;
    if (item === 'All') return ['printed', 'replacement'].includes(st);
    if (item === 'Included') return st === 'printed';
    if (item === 'Fallback') return !!c.profile?.fallback && ['printed', 'replacement'].includes(st);
    if (item === 'Replacements') return st === 'replacement';
    if (item === 'Excluded / missed') return st === 'missed';
    return false;
  };
  const bar = el('div', 'subfilters');
  makeSubnav(bar, PROFILE_SUB, state.profileSub, (item) =>
    item === COVERAGE_SUB || item === STATIONS_SUB ? 0
      : CARDS.filter((c) => statusMatch(c, item) && textMatch(c)).length,
    (item) => { state.profileSub = item; render(); });
  root.appendChild(bar);
  if (state.profileSub === COVERAGE_SUB) { renderCoverage(); return; }
  if (state.profileSub === STATIONS_SUB) { renderStations(); return; }
  sec.appendChild(el('h2', null, 'Print profile — ' + PRINT_PROFILE.source + ' @ ' + PRINT_PROFILE.size));
  const stationNote = ['basics', 'duals']
    .map((g) => g + ': ' + (PRINT_PROFILE.stationOverrides?.[g] || 'plain name'))
    .join(' · ');
  const fallbackNote = PRINT_PROFILE.fallbackSources?.length ? ' · fallback: ' + PRINT_PROFILE.fallbackSources.join(', ') : '';
  sec.appendChild(el('div', 'caption',
    'DPI ≥ ' + PRINT_PROFILE.minDPI + ' · language ' + PRINT_PROFILE.language +
    ' · variants: ' + (PRINT_PROFILE.variantPreference?.length ? PRINT_PROFILE.variantPreference.join(', ') : 'heuristic (unsuffixed → a..z → image ID)') + fallbackNote +
    ' · stations: ' + stationNote));
  if (PRINT_PROFILE.errors?.length) {
    const ul = el('ul');
    for (const e of PRINT_PROFILE.errors) ul.appendChild(el('li', 'error-text', e));
    sec.appendChild(ul);
  }
  const kpis = el('div', 'kpi-grid');
  const kpi = (label, value, cls) => {
    const n = el('div', 'kpi' + (cls ? ' ' + cls : ''));
    n.appendChild(el('div', 'kpi-val', String(value)));
    n.appendChild(el('div', 'kpi-label', label));
    kpis.appendChild(n);
  };
  kpi('Printed mainboard', PRINT_PROFILE.selectedCount);
  if (PRINT_PROFILE.fallbackSources?.length) {
    kpi('Fallback cards', CARDS.filter((c) => c.profile?.fallback && ['printed', 'replacement'].includes(c.profile?.status)).length);
  }
  kpi('Missed / uncovered', PRINT_PROFILE.missed.length, PRINT_PROFILE.missed.length ? 'warn' : '');
  kpi('Replacements', PRINT_PROFILE.replacements.length);
  kpi('Stations', STATION.length);
  sec.appendChild(kpis);

  const sub = state.profileSub;
  const printed = CARDS.filter((c) => ['printed', 'replacement'].includes(c.profile?.status) && statusMatch(c, sub) && textMatch(c));
  const sortedPrinted = printed.slice().sort(compareMainboard);
  const orderedPrinted = [
    ...sortedPrinted.filter((c) => c.profile?.status !== 'replacement'),
    ...sortedPrinted.filter((c) => c.profile?.status === 'replacement'),
  ];
  const missed = CARDS.filter((c) => c.profile?.status === 'missed' && statusMatch(c, sub) && textMatch(c));
  if (sub !== 'Excluded / missed') {
    const heading = sub === 'All' ? 'Print list' : sub === 'Included' ? 'Included cards' : sub === 'Fallback' ? 'Fallback cards' : 'Replacement cards';
    sec.appendChild(el('h3', null, heading + ' — ' + orderedPrinted.length));
    if (!orderedPrinted.length) sec.appendChild(el('div', 'empty', 'No cards match.'));
    else {
      const grid = el('div', 'grid');
      for (const c of orderedPrinted) renderCard(c, grid, orderedPrinted, orderedPrinted.indexOf(c), true);
      sec.appendChild(grid);
    }
  }
  if (sub === 'Excluded / missed') {
    sec.appendChild(el('h3', null, 'Missed / excluded cards — ' + missed.length));
    if (!missed.length) sec.appendChild(el('div', 'empty', 'No missed cards.'));
    else {
      const grid = el('div', 'grid');
      for (const c of missed) renderCard(c, grid, missed, missed.indexOf(c), true);
      sec.appendChild(grid);
    }
  }

  root.appendChild(sec);
}

function renderStations() {
  const sec = el('section');
  const stations = STATION.filter((c) => c.profile && textMatch(c));
  sec.appendChild(el('h2', null, 'Stations — ' + stations.length));
  const stationNote = ['basics', 'duals']
    .map((g) => g + ': ' + (PRINT_PROFILE.stationOverrides?.[g] || 'plain name'))
    .join(' · ');
  sec.appendChild(el('div', 'caption', stationNote));
  if (!stations.length) sec.appendChild(el('div', 'empty', 'No stations match.'));
  else {
    const grid = el('div', 'grid');
    for (const c of stations) renderCard(c, grid, stations, stations.indexOf(c), true);
    sec.appendChild(grid);
  }
  root.appendChild(sec);
}

function renderCoverage() {
  const sec = el('section');
  sec.appendChild(el('h2', null, 'Contributor coverage ranking — ' + PRINT_PROFILE.source + ' @ ' + PRINT_PROFILE.size));
  if (PRINT_COVERAGE) {
    sec.appendChild(el('div', 'caption',
      'Covered mainboard cards per cube size · stations out of ' + STATION.length + ' · ' + PRINT_COVERAGE.language + ' · ≥' +
      PRINT_COVERAGE.minDPI + ' DPI · computed ' + PRINT_COVERAGE.generatedAt));
    const rows = [...PRINT_COVERAGE.rows].sort((a, b) =>
      (b.covs?.[b.covs.length - 1] ?? 0) - (a.covs?.[a.covs.length - 1] ?? 0) ||
      (b.covs?.[b.covs.length - 2] ?? 0) - (a.covs?.[a.covs.length - 2] ?? 0) ||
      a.name.localeCompare(b.name));
    const table = el('table', 'themes-table');
    const thead = el('thead');
    const hr = el('tr');
    for (const h of ['Source', ...PRINT_COVERAGE.sizes.map((sz) => String(sz)), 'Stations']) hr.appendChild(el('th', null, h));
    thead.appendChild(hr);
    table.appendChild(thead);
    const tbody = el('tbody');
    for (const r of rows) {
      const tr = el('tr');
      if (r.name === PRINT_PROFILE.source) tr.style.fontWeight = '600';
      tr.appendChild(el('td', null, r.name));
      for (const n of r.covs || []) tr.appendChild(el('td', null, String(n)));
      tr.appendChild(el('td', null, String(r.stations ?? 0)));
      tbody.appendChild(tr);
    }
    table.appendChild(tbody);
    sec.appendChild(table);
  } else {
    sec.appendChild(el('div', 'empty', PRINT_COVERAGE_NOTE || 'Coverage cache missing — run make mpc-refresh.'));
  }
  root.appendChild(sec);
}

function saveState() {
  const p = new URLSearchParams({
    tab: state.tab, mainSub: state.mainSub, missedSub: state.missedSub, profileSub: state.profileSub,
    slices: [...state.slices].join(','), warn: [...state.warnFilters].join(','),
    missedRules: [...state.missedRules].join(','),
    missedS1: [...state.missedS1].join(','), q: state.q,
  });
  const url = location.pathname + location.search + '#' + p;
  try { history.replaceState(null, '', url); } catch { location.replace(url); }
}

const dialog = document.getElementById('card-dialog');
const dialogBody = document.getElementById('dialog-body');
const dialogCount = document.getElementById('dialog-count');
const dialogPrev = document.getElementById('dialog-prev');
const dialogNext = document.getElementById('dialog-next');
let dialogList = [];
let dialogIndex = 0;
let dialogUseProxy = false;

function renderDialog() {
  const c = dialogList[dialogIndex];
  const d = c.details;
  dialogCount.textContent = (dialogIndex + 1) + ' / ' + dialogList.length + (dialogList.length > 1 ? ' · ←/→ or j/k to browse' : '');
  dialogPrev.disabled = dialogList.length < 2 || dialogIndex === 0;
  dialogNext.disabled = dialogList.length < 2 || dialogIndex === dialogList.length - 1;
  dialogBody.textContent = '';
  const imgWrap = el('div', 'dialog-image');
  const imageSrc = dialogUseProxy && c.profile?.image ? c.profile.image : c.image;
  if (imageSrc) {
    const img = el('img');
    img.alt = c.name;
    img.src = imageSrc.replace(/version=normal\b/, 'version=large');
    const largeFallback = dialogUseProxy && c.profile?.image && c.scryfallImage ? c.scryfallImage.replace(/version=normal\b/, 'version=large') : '';
    img.onerror = () => {
      if (largeFallback && !img.dataset.fallback) { img.dataset.fallback = '1'; img.src = largeFallback; }
      else img.replaceWith(el('div', 'miss', 'No image'));
    };
    imgWrap.appendChild(img);
  } else {
    imgWrap.appendChild(el('div', 'miss', 'No image'));
  }
  dialogBody.appendChild(imgWrap);

  const info = el('div', 'dialog-info');
  info.appendChild(el('h2', null, c.name));
  const subline = [
    d?.mana || '',
    'MV ' + c.cmc,
    c.color || '—',
    c.type || '',
    d?.pt ? d.pt : '',
  ].filter(Boolean).join(' · ');
  info.appendChild(el('div', 'sub', subline));

  if (d?.faces && d.faces.length > 1) {
    for (const f of d.faces) {
      const block = el('div', 'face');
      block.appendChild(el('div', 'face-title', f.t || ''));
      if (f.m) block.appendChild(el('div', 'sub', f.m));
      block.appendChild(el('div', 'oracle', f.x || '—'));
      info.appendChild(block);
    }
  } else {
    info.appendChild(el('div', 'oracle', d?.oracle || '—'));
  }

  const kv = el('dl', 'dialog-kv');
  const addKv = (k, v) => {
    if (v == null || v === '') return;
    kv.appendChild(el('dt', null, k));
    kv.appendChild(el('dd', null, String(v)));
  };
  const bars = renderRatings(c);
  if (bars) info.appendChild(bars);
  addKv('Keywords', d?.keywords?.length ? d.keywords.join(', ') : '');
  addKv('Rarity', c.rarity);
  addKv('Print', c.print);
  addKv('Artist', d?.artist);
  if (c.sliceLabel) addKv('Slice', c.sliceLabel);
  if (c.profile) {
    if (c.profile.source) addKv('MPC source', c.profile.source);
    if (c.profile.variant != null && c.profile.variant !== undefined) addKv('MPC variant', c.profile.variant || '(unsuffixed)');
    if (c.profile.imageId) addKv('MPC image ID', c.profile.imageId);
    if (c.profile.dpi) addKv('MPC DPI', c.profile.dpi);
    if (c.profile.reason) addKv('Print status', (c.profile.status || '') + ': ' + c.profile.reason);
    if (c.profile.replaces) addKv('Replaces', c.profile.replaces);
    if (c.profile.replacedBy) addKv('Replaced by', c.profile.replacedBy);
    if (c.profile.override) addKv('Print override', c.profile.override);
  }
  info.appendChild(kv);

  if (dialogUseProxy && c.profile && c.profile.variants && c.profile.variants.length) {
    info.appendChild(el('div', 'sub', 'MPC variants — ' + (c.profile.source || 'selected source')));
    const wrap = el('div', 'variant-list');
    for (const v of c.profile.variants) {
      const a = el('a', 'variant' + (v.chosen ? ' chosen' : ''));
      a.href = v.image;
      a.target = '_blank';
      a.rel = 'noopener';
      const img = el('img');
      img.loading = 'lazy';
      img.alt = (c.profile.source || '') + ' ' + (v.suffix || '(unsuffixed)');
      img.src = v.image;
      a.appendChild(img);
      a.appendChild(el('span', 'variant-label', (v.suffix || '(unsuffixed)') + (v.chosen ? ' ✓' : '')));
      a.title = (v.suffix || '(unsuffixed)') + (v.chosen ? ' (selected)' : '') + ' · ' + v.dpi + ' DPI' + (v.tags?.length ? ' · ' + v.tags.join(', ') : '');
      wrap.appendChild(a);
    }
    info.appendChild(wrap);
  }

  if (d?.tags?.length) {
    info.appendChild(el('div', 'sub', 'Scryfall tags (' + d.tags.length + ')'));
    const tagWrap = el('div', 'flags');
    for (const t of d.tags) tagWrap.appendChild(el('span', 'flag', t));
    info.appendChild(tagWrap);
  }

  if (c.flags && c.flags.length) {
    const flags = el('div', 'flags');
    for (const f of c.flags) {
      const badge = el('span', 'flag ' + f.kind, f.text);
      if (f.title) badge.title = f.title;
      flags.appendChild(badge);
    }
    info.appendChild(flags);
  }
  if (c.warnings && c.warnings.length) {
    const flags = el('div', 'flags');
    for (const w of c.warnings) {
      const badge = el('span', 'flag warning', 'Warning: ' + w.label);
      badge.title = 'Advisory only — review manually';
      flags.appendChild(badge);
    }
    info.appendChild(flags);
  }
  if (c.overrides && c.overrides.length) {
    const flags = el('div', 'flags');
    for (const o of c.overrides) {
      const badge = el('span', 'flag override', (o.action === 'exclude' ? 'excluded' : o.action + ' override') + (o.rule ? ' ' + o.rule : ''));
      badge.title = o.reason;
      flags.appendChild(badge);
    }
    info.appendChild(flags);
  }
  if (c.overrideRows && c.overrideRows.length) {
    const details = el('div', 'override-details');
    for (const o of c.overrideRows) {
      const row = el('div', 'override-row');
      row.appendChild(el('strong', null, o.action + (o.rule ? ' ' + o.rule : '') + ': '));
      row.appendChild(document.createTextNode(o.reason));
      row.appendChild(el('div', 'override-status', o.status));
      details.appendChild(row);
    }
    info.appendChild(details);
  }
  dialogBody.appendChild(info);
}

function openCard(list, index, useProxy = false) {
  if (!list || !list.length) return;
  dialogList = list;
  dialogIndex = ((index % list.length) + list.length) % list.length;
  dialogUseProxy = useProxy;
  renderDialog();
  if (!dialog.open) dialog.showModal();
}

function stepDialog(delta) {
  const next = dialogIndex + delta;
  if (next < 0 || next >= dialogList.length) return;
  dialogIndex = next;
  renderDialog();
}

dialogPrev.onclick = () => stepDialog(-1);
dialogNext.onclick = () => stepDialog(1);
document.getElementById('dialog-close').onclick = () => dialog.close();
dialog.addEventListener('click', (e) => { if (e.target === dialog) dialog.close(); });
dialog.addEventListener('keydown', (e) => {
  if (e.key === 'ArrowLeft' || e.key === 'k') { e.preventDefault(); stepDialog(-1); }
  else if (e.key === 'ArrowRight' || e.key === 'j') { e.preventDefault(); stepDialog(1); }
});

function render() {
  saveState();
  window.scrollTo(0, 0);
  renderTabs();
  root.textContent = '';
  if (state.tab === 'Mainboard') { renderMainboard(); return; }
  if (state.tab === 'Missed') { renderMissed(); return; }
  if (state.tab === 'Lands') { renderLands(); return; }
  if (state.tab === 'Print profile') { renderPrintProfile(); return; }
  renderOverrides();
}

qInput.value = state.q;
qInput.addEventListener('input', (e) => { state.q = e.target.value.trim(); render(); });
const headerEl = document.querySelector('header');
const syncHeaderH = () => document.documentElement.style.setProperty('--header-h', headerEl.offsetHeight + 'px');
new ResizeObserver(syncHeaderH).observe(headerEl);
syncHeaderH();
render();
</script>
</body>
</html>
`;

writeFileSync(out, html);
console.log(`wrote ${out} (${cards.length} mainboard in ${slices.length} slices, ${missedCards.length} missed, ${overrideCards.length} overrides, ${audit.warnings.length} warnings)`);
