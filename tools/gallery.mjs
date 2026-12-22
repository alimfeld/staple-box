// Build a self-contained static gallery page from the Cube Cobra CSV,
// grouped like Cube Cobra's default sorts: Color Category > Types-Multicolor > Mana Value > Alphabetical.
import { writeFileSync } from 'node:fs';
import {
  ROOT, readCsv, loadCache, loadOverrides, overridesFor, resolveFlags,
  stapleInfo, mainboardRows, groupOfCard, norm, structureCounts, eloSummary, BALANCE,
  loadConfig, expectedGroups, isCreature, classifyCard, cardSignals,
} from './lib.mjs';
import { ORACLE_TAG_CHECKS, themeTags, nearDuplicateClusters } from './rules.mjs';

const out = process.argv[2] || `${ROOT}cube/gallery.html`;
const { rows } = readCsv();
const cache = loadCache();
const overrides = loadOverrides();
const config = loadConfig();
const expected = expectedGroups(config);

const WUBRG = ['W', 'U', 'B', 'R', 'G'];
const COLOR_NAMES = { W: 'White', U: 'Blue', B: 'Black', R: 'Red', G: 'Green' };
const SUPERTYPES = ['Snow', 'Legendary', 'Tribal', 'Basic', 'Elite', 'Host', 'Ongoing', 'World'];
const CARD_TYPES = ['Creature', 'Planeswalker', 'Instant', 'Sorcery', 'Artifact', 'Enchantment', 'Conspiracy', 'Contraption', 'Phenomenon', 'Plane', 'Scheme', 'Vanguard', 'Land', 'Battle'];
const GUILD_MAP = { WU: 'Azorius', UB: 'Dimir', BR: 'Rakdos', RG: 'Gruul', WG: 'Selesnya', WB: 'Orzhov', UR: 'Izzet', BG: 'Golgari', WR: 'Boros', UG: 'Simic' };
const SHARD_MAP = { WUG: 'Bant', WUB: 'Esper', UBR: 'Grixis', BRG: 'Jund', WRG: 'Naya', WBG: 'Abzan', WUR: 'Jeskai', UBG: 'Sultai', WBR: 'Mardu', URG: 'Temur' };
const CATEGORIES = ['White', 'Blue', 'Black', 'Red', 'Green', 'Multicolored', 'Colorless', 'Lands'];
const BLOCKED_TAB = 'Rule-Blocked Gems';
const MISSED_TAB = 'Missed 180';
const GEM_BARS = { stapleMin: 10, versMin: 3, eloMin: 1275, eloMax: 1533 };
const GEMS_CATEGORIES = ['All', ...CATEGORIES.filter((c) => c !== 'Lands')];
const CATEGORY_QUOTA = {
  White: config.colors.W, Blue: config.colors.U, Black: config.colors.B,
  Red: config.colors.R, Green: config.colors.G,
  Multicolored: config.multicolor, Colorless: config.colorless,
};
const tagCheckBySlug = new Map(ORACLE_TAG_CHECKS.map((t) => [t.slug, t]));

function subtypeOf(type, colors) {
  if (colors.length > 1) {
    const ordered = WUBRG.filter((c) => colors.includes(c)).join('');
    if (colors.length === 2) return GUILD_MAP[ordered] || 'Unknown';
    if (colors.length === 3) return SHARD_MAP[ordered] || 'Unknown';
    if (colors.length === 4) return WUBRG.filter((c) => !colors.includes(c)).map((c) => `Non-${COLOR_NAMES[c]}`).join('/');
    return 'Five Color';
  }
  const left = String(type).split(/[-–—]/)[0] || '';
  const types = left.trim().split(/\s+/).map((t) => t.trim()).filter((t) => t && !SUPERTYPES.includes(t));
  return types[types.length - 1] || 'Unknown';
}

function cardInfo(card, outlier) {
  const cls = classifyCard(cache, card);
  const cardOverrides = overridesFor(overrides, card.n);
  const { active, waived } = resolveFlags(cls, cardOverrides);
  const flags = [];
  for (const f of active) flags.push({ kind: 'active', text: `${f.rule}: ${f.label}`, title: f.id });
  for (const f of waived) {
    const reason = cardOverrides.find((o) => o.action === 'allow' && (o.rule === f.id || o.rule === f.rule))?.reason || '';
    flags.push({ kind: 'waived', text: `${f.rule} waived: ${f.label}`, title: reason });
  }
  for (const slug of cache.tags[card.o] || []) {
    const t = tagCheckBySlug.get(slug);
    if (t) flags.push({ kind: 'oracle', text: `Oracle: ${t.label}`, title: `${t.rule} ${t.slug}` });
  }
  if (outlier) flags.push({ kind: 'balance', text: `Power outlier (Elo ${Math.round(card.elo)})`, title: `Above pool median + ${BALANCE.eloOutlierDelta}` });
  const si = stapleInfo(card, cache.stats);
  return {
    cls,
    activeCount: active.length,
    flags,
    roles: cls.roles,
    pips: cls.pips,
    lockedChoice: cls.lockedChoice,
    tags: [...themeTags(card, cardSignals(cache, card))],
    staple: { count: si.count, total: si.total },
    ratings: {
      staple: Number(si.pct.toFixed(2)),
      vers: cls.versatility,
      elo: Number.isFinite(card.elo) ? Math.round(card.elo) : null,
      sets: Number.isFinite(card.sets) ? card.sets : null,
    },
  };
}

const mainCards = mainboardRows(rows).map((r) => cache.byName.get(norm(r.name))).filter(Boolean);
const outlierIds = new Set(eloSummary(mainCards).outliers.map((c) => c.o));
const summary = { ...structureCounts(mainCards), elo: eloSummary(mainCards) };

const cards = rows.map((r) => {
  const cached = cache.byName.get(norm(r.name));
  const colorSource = cached?.i?.length ? cached.i.join('') : (r.Color || '').toUpperCase();
  const colors = WUBRG.filter((c) => colorSource.includes(c));
  const type = r.Type || '';
  const category = /\bLand\b/i.test(type) ? 'Lands'
    : !colors.length ? 'Colorless'
    : colors.length === 1 ? COLOR_NAMES[colors[0]]
    : 'Multicolored';
  const subgroup = subtypeOf(type, colors);
  const set = (r.Set || '').trim();
  const num = (r['Collector Number'] || '').trim();
  const info = cached && r.board === 'mainboard' ? cardInfo(cached, outlierIds.has(cached.o)) : null;
  return {
    name: r.name,
    category,
    subgroup,
    color: colors.join('') || (category === 'Lands' ? 'L' : 'C'),
    cmc: Number(r.CMC) || 0,
    type,
    rarity: r.Rarity || '',
    set,
    num,
    print: set && num ? `${set} ${num}` : '',
    image: set && num ? `https://api.scryfall.com/cards/${encodeURIComponent(set)}/${encodeURIComponent(num)}?format=image&version=normal` : '',
    ratings: info?.ratings || null,
    flags: info?.flags || [],
    roles: info?.roles || [],
    pips: info?.pips ?? null,
    lockedChoice: info?.lockedChoice || false,
    tags: info?.tags || [],
    staple: info?.staple || null,
  };
});

// Rule-blocked cards: otherwise-eligible staples carrying active rule or guideline flags.
const mainNames = new Set(mainboardRows(rows).map((r) => norm(r.name)));
const stationNames = new Set(rows.filter((r) => r.board !== 'mainboard').map((r) => norm(r.name)));
const blockedPool = [];
for (const card of cache.cards) {
  const key = norm(card.n);
  if (mainNames.has(key) || stationNames.has(key)) continue;
  if (overridesFor(overrides, card.n).some((o) => o.action === 'exclude')) continue;
  if (!card.pr?.s || !card.pr?.c) continue;
  if (groupOfCard(card).startsWith('X:')) continue;
  const info = cardInfo(card, false);
  if (!info.activeCount) continue;
  const colors = WUBRG.filter((c) => (card.i?.length ? card.i : card.c || []).includes(c));
  const type = card.t || '';
  const category = /\bLand\b/i.test(type) ? 'Lands'
    : !colors.length ? 'Colorless'
    : colors.length === 1 ? COLOR_NAMES[colors[0]]
    : 'Multicolored';
  blockedPool.push({
    card, info, category,
    subgroup: subtypeOf(type, colors),
    group: groupOfCard(card),
    creature: isCreature(card),
    land: /\bLand\b/i.test(type),
  });
}
const minmax = (values) => {
  const lo = Math.min(...values);
  const hi = Math.max(...values);
  return (v) => (hi === lo ? 0 : (v - lo) / (hi - lo));
};
const normStaple = minmax(blockedPool.map((x) => x.info.ratings.staple));
const normVers = minmax(blockedPool.map((x) => x.info.ratings.vers));
const normElo = minmax(blockedPool.map((x) => x.info.ratings.elo));
for (const x of blockedPool) {
  x.score = (normStaple(x.info.ratings.staple) + normVers(x.info.ratings.vers) + normElo(x.info.ratings.elo)) / 3;
}
blockedPool.sort((a, b) => b.score - a.score || b.info.ratings.staple - a.info.ratings.staple || a.card.n.localeCompare(b.card.n));
const isGem = (ratings) =>
  ratings.staple >= GEM_BARS.stapleMin && ratings.vers >= GEM_BARS.versMin &&
  ratings.elo != null && ratings.elo >= GEM_BARS.eloMin && ratings.elo <= GEM_BARS.eloMax;

function blockedDisplay(x) {
  const pr = x.card.pr || {};
  const colors = x.card.i?.length ? x.card.i : (x.card.c || []);
  return {
    name: x.card.n,
    type: x.card.t || '',
    category: x.category,
    subgroup: x.subgroup,
    color: colors.join('') || 'C',
    cmc: x.info.cls.mv,
    rarity: pr.r || '',
    print: `${pr.s} ${pr.c}`,
    image: `https://api.scryfall.com/cards/${encodeURIComponent(pr.s)}/${encodeURIComponent(pr.c)}?format=image&version=normal`,
    ratings: x.info.ratings,
    flags: x.info.flags,
    roles: x.info.roles,
    pips: x.info.pips,
    lockedChoice: x.info.lockedChoice,
    tags: x.info.tags,
    staple: x.info.staple,
    score: Number(x.score.toFixed(2)),
  };
}

// Near-duplicate cap: keep only the best-ranked non-exempt card per functional cluster.
const clusterMap = new Map();
nearDuplicateClusters(cache.cards, cache.functionalTags).forEach((members, i) => {
  for (const m of members) clusterMap.set(m.o, i);
});
const duplicateExempt = (card) => overridesFor(overrides, card.n).some((o) => o.action === 'allow' && o.rule === 'duplicate');
function uniqueByCluster(items) {
  const seen = new Set();
  return items.filter((x) => {
    const cid = clusterMap.get(x.card.o);
    if (cid === undefined || duplicateExempt(x.card)) return true;
    if (seen.has(cid)) return false;
    seen.add(cid);
    return true;
  });
}

// All qualifying gems (unchanged bars, no cap); per color: qualifiers plus top blocked up to the mainboard quota.
const gemsAll = uniqueByCluster(blockedPool).filter((x) => isGem(x.info.ratings)).map(blockedDisplay);
const gemsByCategory = {};
for (const cat of GEMS_CATEGORIES.slice(1)) {
  const inCat = uniqueByCluster(blockedPool.filter((x) => !x.land && x.category === cat));
  const qualifiers = inCat.filter((x) => isGem(x.info.ratings));
  const next = inCat.filter((x) => !isGem(x.info.ratings)).slice(0, Math.max(0, (CATEGORY_QUOTA[cat] || 0) - qualifiers.length));
  gemsByCategory[cat] = { gems: qualifiers.map(blockedDisplay), next: next.map(blockedDisplay) };
}

// Missed 180: rule-blocked nonland cards filling the mainboard split with the same ranking and creature structure as plan.mjs.
const supportScore = (cls) => {
  const r = new Set(cls.roles);
  return (r.has('multirole') ? 2 : 0) + (r.has('modal') ? 1 : 0) + (r.has('flex') ? 1 : 0);
};
const addCmp = (a, b) =>
  b.info.staple.count - a.info.staple.count ||
  supportScore(b.info.cls) - supportScore(a.info.cls) ||
  Math.abs(a.info.cls.mv - 3) - Math.abs(b.info.cls.mv - 3) ||
  a.card.n.localeCompare(b.card.n);
const cutCmp = (a, b) =>
  a.info.staple.count - b.info.staple.count ||
  supportScore(a.info.cls) - supportScore(b.info.cls) ||
  Math.abs(a.info.cls.mv - 3) - Math.abs(b.info.cls.mv - 3) ||
  a.card.n.localeCompare(b.card.n);
const byGroup = {};
for (const x of blockedPool) {
  if (x.land || !(x.group in expected)) continue;
  (byGroup[x.group] ||= []).push(x);
}
for (const list of Object.values(byGroup)) list.sort(addCmp);
for (const g of Object.keys(byGroup)) byGroup[g] = uniqueByCluster(byGroup[g]);
const picked = [];
for (const [g, target] of Object.entries(expected)) picked.push(...(byGroup[g] || []).slice(0, target));
const pickedSet = new Set(picked);
const inGroup = (g) => picked.filter((x) => x.group === g);
const creaturesIn = (g) => inGroup(g).filter((x) => x.creature).length;
const totalCreatures = () => picked.filter((x) => x.creature).length;
const cutVictim = (g, creature) => inGroup(g).filter((x) => x.creature === creature).sort(cutCmp)[0];
const addCandidate = (g, creature) => (byGroup[g] || []).find((x) => !pickedSet.has(x) && x.creature === creature);
function swap(g, cutType, addType) {
  const victim = cutVictim(g, cutType === 'creature');
  const add = addCandidate(g, addType === 'creature');
  if (!victim || !add) return false;
  picked.splice(picked.indexOf(victim), 1);
  pickedSet.delete(victim);
  picked.push(add);
  pickedSet.add(add);
  return true;
}
for (const g of WUBRG) {
  while (creaturesIn(g) > config.structure.perColorCreatureMax) { if (!swap(g, 'creature', 'spell')) break; }
  while (creaturesIn(g) < config.structure.perColorCreatureMin) { if (!swap(g, 'spell', 'creature')) break; }
}
const swapGroups = Object.keys(expected);
const groupsToAdjust = (creature, keep) => swapGroups
  .filter((g) => keep(g) && cutVictim(g, creature) && addCandidate(g, !creature))
  .sort((a, b) => cutCmp(cutVictim(a, creature), cutVictim(b, creature)));
while (totalCreatures() > config.structure.creaturesMax) {
  const g = groupsToAdjust(true, (g) => !WUBRG.includes(g) || creaturesIn(g) > config.structure.perColorCreatureMin)[0];
  if (!g || !swap(g, 'creature', 'spell')) break;
}
while (totalCreatures() < config.structure.creaturesMin) {
  const g = groupsToAdjust(false, (g) => !WUBRG.includes(g) || creaturesIn(g) < config.structure.perColorCreatureMax)[0];
  if (!g || !swap(g, 'spell', 'creature')) break;
}
for (const [g, target] of Object.entries(expected)) {
  if (inGroup(g).length !== target) throw new Error(`Missed 180: group ${g} has ${inGroup(g).length}, expected ${target}`);
}
if (totalCreatures() < config.structure.creaturesMin || totalCreatures() > config.structure.creaturesMax) {
  throw new Error(`Missed 180: creatures ${totalCreatures()} outside ${config.structure.creaturesMin}-${config.structure.creaturesMax}`);
}
for (const g of WUBRG) {
  const n = creaturesIn(g);
  if (n < config.structure.perColorCreatureMin || n > config.structure.perColorCreatureMax) {
    throw new Error(`Missed 180: ${g} creatures ${n} outside ${config.structure.perColorCreatureMin}-${config.structure.perColorCreatureMax}`);
  }
}
const missed = picked.map(blockedDisplay);

const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>The Staple Box — Card Gallery</title>
<style>
  :root { color-scheme: light dark; --bg: #121212; --fg: #eee; --muted: #9aa0a6; --panel: #1e1e1e; --line: #333; }
  @media (prefers-color-scheme: light) { :root { --bg: #f6f6f4; --fg: #1b1b1b; --muted: #5f6368; --panel: #fff; --line: #ddd; } }
  * { box-sizing: border-box; }
  body { margin: 0; font: 14px/1.4 system-ui, sans-serif; background: var(--bg); color: var(--fg); }
  header { position: sticky; top: 0; z-index: 2; padding: 12px 16px; background: var(--panel); border-bottom: 1px solid var(--line); display: flex; flex-wrap: wrap; gap: 10px; align-items: center; }
  h1 { margin: 0; font-size: 16px; margin-right: auto; }
  input[type=search] { padding: 6px 10px; border: 1px solid var(--line); border-radius: 6px; background: var(--bg); color: var(--fg); min-width: 200px; }
  .tabs { display: flex; flex-wrap: wrap; gap: 6px; padding: 0; width: 100%; }
  .subtabs { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 16px; }
  .tab { border: 1px solid var(--line); background: var(--panel); color: var(--fg); padding: 4px 10px; border-radius: 999px; cursor: pointer; }
  .tab.active { border-color: currentColor; font-weight: 600; }
  .legend { width: 100%; color: var(--muted); font-size: 12px; }
  main { padding: 0 16px 40px; }
  section h2 { font-size: 16px; margin: 24px 0 4px; }
  section h3 { font-size: 13px; margin: 16px 0 6px; color: var(--muted); font-weight: 600; }
  .grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(300px, 1fr)); gap: 16px; }
  .card { background: var(--panel); border: 1px solid var(--line); border-radius: 8px; overflow: hidden; display: flex; flex-direction: column; }
  .card img { width: 100%; aspect-ratio: 488 / 680; object-fit: cover; background: var(--line); display: block; }
  .meta { padding: 8px 10px 10px; }
  .name { font-weight: 600; }
  .sub { color: var(--muted); font-size: 13px; margin-top: 2px; }
  .ratings { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 6px; }
  .rating { font-size: 12px; border: 1px solid var(--line); border-radius: 4px; padding: 1px 6px; }
  .flags { display: flex; flex-wrap: wrap; gap: 4px; margin-top: 6px; }
  .flag { font-size: 12px; border: 1px solid var(--line); border-radius: 4px; padding: 1px 6px; }
  .flag.active { border-color: #c0392b; color: #e74c3c; }
  .flag.waived { border-color: #27ae60; color: #2ecc71; }
  .flag.oracle { border-color: #b8860b; color: #d4a017; }
  .flag.balance { border-color: #c0392b; color: #e74c3c; }
  .flag.role { border-color: #4a6fa5; color: #7fa8d8; }
  .flag.theme { border-color: #7d5ba6; color: #b18ee0; }
  .miss { padding: 12px; color: var(--muted); }
  .empty { padding: 20px 0; color: var(--muted); }
</style>
</head>
<body>
<header>
  <h1>The Staple Box — Card Gallery</h1>
  <input id="q" type="search" placeholder="Search name, type, set…" aria-label="Search cards">
  <nav class="tabs" id="tabs" aria-label="Filter by color category"></nav>
  <div class="legend">Staple = share of active cubes · Vers = 1–5 flexibility · Power = Cube Cobra Elo (1200 baseline, 1300 typical staple, 1500+ strong) · Sets = distinct paper English sets · Roles and theme tags are descriptive heuristics · Balance warnings: per-color Elo spread > ${BALANCE.eloSpreadMax}, power outlier > median + ${BALANCE.eloOutlierDelta}</div>
  <div class="legend">${summary.total} cards · ${summary.creatures} creatures / ${summary.spells} spells · per-color creatures ${Object.entries(summary.perColor).map(([c, n]) => `${c} ${n}`).join(' ')} · median Elo ${Math.round(summary.elo.median)} · per-color avg Elo ${Object.entries(summary.elo.perColor).map(([c, v]) => `${c} ${v}`).join(' ')} · spread ${summary.elo.spread}</div>
</header>
<main id="root"></main>
<script>
const CARDS = ${JSON.stringify(cards).replace(/</g, '\\u003c')};
const GEMS_ALL = ${JSON.stringify(gemsAll).replace(/</g, '\\u003c')};
const GEMS_BY_CATEGORY = ${JSON.stringify(gemsByCategory).replace(/</g, '\\u003c')};
const MISSED = ${JSON.stringify(missed).replace(/</g, '\\u003c')};
const GEMS_CATEGORIES = ${JSON.stringify(GEMS_CATEGORIES)};
const GEM_BARS = ${JSON.stringify(GEM_BARS)};
const CATEGORIES = ${JSON.stringify(CATEGORIES)};
const CARD_TYPES = ${JSON.stringify(CARD_TYPES)};
const GUILDS = ${JSON.stringify(Object.values(GUILD_MAP))};
const SHARDS = ${JSON.stringify(Object.values(SHARD_MAP))};
const BLOCKED_TAB = ${JSON.stringify(BLOCKED_TAB)};
const MISSED_TAB = ${JSON.stringify(MISSED_TAB)};
const TABS = [['All', 'All'], ...CATEGORIES.map((c) => [c, c]), [BLOCKED_TAB, BLOCKED_TAB], [MISSED_TAB, MISSED_TAB]];
const state = { q: '', category: 'All', gemsCategory: 'All' };
const root = document.getElementById('root');
const tabs = document.getElementById('tabs');

function el(tag, cls, text) {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text != null) n.textContent = text;
  return n;
}

function textMatch(c) {
  if (!state.q) return true;
  const q = state.q.toLowerCase();
  return [c.name, c.type, c.subgroup, c.print, c.rarity].join(' ').toLowerCase().includes(q);
}

function categoryMatch(c) {
  return state.category === 'All' || c.category === state.category;
}

function subgroupRank(c) {
  if (c.category === 'Multicolored') {
    const i = GUILDS.indexOf(c.subgroup);
    if (i >= 0) return i;
    const s = SHARDS.indexOf(c.subgroup);
    if (s >= 0) return GUILDS.length + s;
    return 100;
  }
  const i = CARD_TYPES.indexOf(c.subgroup);
  return i >= 0 ? i : 50;
}

function countFor(cat) {
  if (cat === BLOCKED_TAB) return GEMS_ALL.filter(textMatch).length;
  if (cat === MISSED_TAB) return MISSED.filter(textMatch).length;
  return CARDS.filter((c) => (cat === 'All' || c.category === cat) && textMatch(c)).length;
}

function gemsCount(cat) {
  if (cat === 'All') return GEMS_ALL.filter(textMatch).length;
  const g = GEMS_BY_CATEGORY[cat];
  return [...g.gems, ...g.next].filter(textMatch).length;
}

function renderBlocked() {
  const subnav = el('nav', 'subtabs');
  for (const cat of GEMS_CATEGORIES) {
    const b = el('button', 'tab' + (state.gemsCategory === cat ? ' active' : ''), cat + ' (' + gemsCount(cat) + ')');
    b.type = 'button';
    b.onclick = () => { state.gemsCategory = cat; render(); };
    subnav.appendChild(b);
  }
  root.appendChild(subnav);
  if (state.gemsCategory === 'All') {
    const list = GEMS_ALL.filter(textMatch);
    if (!list.length) { root.appendChild(el('div', 'empty', 'No cards match.')); return; }
    const sec = el('section');
    sec.appendChild(el('h2', null, BLOCKED_TAB + ' — ' + list.length));
    sec.appendChild(el('h3', null, 'High staple, versatile, fair power, blocked by rule flags'));
    const grid = el('div', 'grid');
    for (const c of list) renderCard(c, grid);
    sec.appendChild(grid);
    root.appendChild(sec);
    return;
  }
  const g = GEMS_BY_CATEGORY[state.gemsCategory];
  const gems = g.gems.filter(textMatch);
  const next = g.next.filter(textMatch);
  if (!gems.length && !next.length) { root.appendChild(el('div', 'empty', 'No cards match.')); return; }
  const sec = el('section');
  sec.appendChild(el('h2', null, BLOCKED_TAB + ' — ' + state.gemsCategory));
  if (gems.length) {
    sec.appendChild(el('h3', null, 'Gems — ' + gems.length + ' (staple ≥ ' + GEM_BARS.stapleMin + '%, Vers ≥ ' + GEM_BARS.versMin + ', Elo ' + GEM_BARS.eloMin + '–' + GEM_BARS.eloMax + ')'));
    const grid = el('div', 'grid');
    for (const c of gems) renderCard(c, grid);
    sec.appendChild(grid);
  }
  if (next.length) {
    sec.appendChild(el('h3', null, 'Next best — ' + next.length + ' (top blocked by Gem score)'));
    const grid = el('div', 'grid');
    for (const c of next) renderCard(c, grid);
    sec.appendChild(grid);
  }
  root.appendChild(sec);
}

function renderTabs() {
  tabs.textContent = '';
  for (const [id, label] of TABS) {
    const b = el('button', 'tab' + (state.category === id ? ' active' : ''), label + ' (' + countFor(id) + ')');
    b.type = 'button';
    b.onclick = () => { state.category = id; render(); };
    tabs.appendChild(b);
  }
}

function renderCard(c, grid) {
  const card = el('article', 'card');
  if (c.image) {
    const img = el('img');
    img.loading = 'lazy';
    img.alt = c.name;
    img.src = c.image;
    img.onerror = () => { img.replaceWith(el('div', 'miss', 'No image')); };
    const link = el('a');
    link.href = c.image; link.target = '_blank'; link.rel = 'noopener'; link.title = 'Open full-size image';
    link.appendChild(img);
    card.appendChild(link);
  } else {
    card.appendChild(el('div', 'miss', 'No image'));
  }
  const meta = el('div', 'meta');
  meta.appendChild(el('div', 'name', c.name));
  meta.appendChild(el('div', 'sub', 'MV ' + c.cmc + ' · ' + (c.color || '—') + (c.print ? ' · ' + c.print : '') + (c.rarity ? ' · ' + c.rarity : '')));
  meta.appendChild(el('div', 'sub', c.type));
  if (c.ratings) {
    const ratings = el('div', 'ratings');
    const staple = el('span', 'rating', 'Staple ' + c.ratings.staple.toFixed(2) + '%');
    if (c.staple) staple.title = c.staple.count + ' / ' + c.staple.total + ' active cubes';
    ratings.appendChild(staple);
    ratings.appendChild(el('span', 'rating', 'Vers ' + c.ratings.vers + '/5'));
    ratings.appendChild(el('span', 'rating', 'Power ' + (c.ratings.elo == null ? '—' : c.ratings.elo)));
    ratings.appendChild(el('span', 'rating', 'Sets ' + (c.ratings.sets == null ? '—' : c.ratings.sets)));
    if (c.score != null) ratings.appendChild(el('span', 'rating', 'Gem ' + c.score.toFixed(2)));
    meta.appendChild(ratings);
  }
  if (c.roles && c.roles.length) {
    const roles = el('div', 'flags');
    for (const r of c.roles) roles.appendChild(el('span', 'flag role', r));
    if (c.pips) roles.appendChild(el('span', 'flag role', 'max pips ' + c.pips));
    if (c.lockedChoice) roles.appendChild(el('span', 'flag role', 'locked choice'));
    meta.appendChild(roles);
  }
  if (c.tags && c.tags.length) {
    const tags = el('div', 'flags');
    for (const t of c.tags) tags.appendChild(el('span', 'flag theme', t));
    meta.appendChild(tags);
  }
  if (c.flags && c.flags.length) {
    const flags = el('div', 'flags');
    for (const f of c.flags) {
      const badge = el('span', 'flag ' + f.kind, f.text);
      if (f.title) badge.title = f.title;
      flags.appendChild(badge);
    }
    meta.appendChild(flags);
  }
  card.appendChild(meta);
  grid.appendChild(card);
}

function render() {
  renderTabs();
  root.textContent = '';
  if (state.category === BLOCKED_TAB) { renderBlocked(); return; }
  const isMissed = state.category === MISSED_TAB;
  const list = (isMissed ? MISSED : CARDS).filter((c) => (isMissed || categoryMatch(c)) && textMatch(c)).slice().sort((a, b) =>
    CATEGORIES.indexOf(a.category) - CATEGORIES.indexOf(b.category) ||
    subgroupRank(a) - subgroupRank(b) ||
    a.subgroup.localeCompare(b.subgroup) ||
    a.cmc - b.cmc || a.name.localeCompare(b.name));
  if (!list.length) { root.appendChild(el('div', 'empty', 'No cards match.')); return; }
  for (const cat of CATEGORIES) {
    const group = list.filter((c) => c.category === cat);
    if (!group.length) continue;
    const sec = el('section');
    sec.appendChild(el('h2', null, cat + ' — ' + group.length));
    const subnames = [...new Set(group.map((c) => c.subgroup))].sort((a, b) =>
      subgroupRank(group.find((c) => c.subgroup === a)) - subgroupRank(group.find((c) => c.subgroup === b)) ||
      a.localeCompare(b));
    for (const sub of subnames) {
      const subcards = group.filter((c) => c.subgroup === sub);
      sec.appendChild(el('h3', null, sub + ' — ' + subcards.length));
      const grid = el('div', 'grid');
      for (const c of subcards) renderCard(c, grid);
      sec.appendChild(grid);
    }
    root.appendChild(sec);
  }
}

document.getElementById('q').addEventListener('input', (e) => { state.q = e.target.value.trim(); render(); });
render();
</script>
</body>
</html>
`;

writeFileSync(out, html);
console.log(`wrote ${out} (${cards.length} cards, ${gemsAll.length} rule-blocked gems, ${missed.length} missed cards)`);
