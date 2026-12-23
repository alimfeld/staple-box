// Build a self-contained static gallery page from the Cube Cobra CSV.
import { writeFileSync } from 'node:fs';
import {
  ROOT, readCsv, loadCache, loadOverrides, overridesFor, resolveFlags,
  stapleInfo, mainboardRows, fixedStationRows, norm, BALANCE,
  isCreature, classifyCard, comparePopularity,
} from './lib.mjs';
import { ORACLE_TAG_CHECKS, cardType } from './rules.mjs';
import { runAudit, CHECKS } from './audit.mjs';

const out = process.argv[2] || `${ROOT}cube/gallery.html`;
const { rows } = readCsv();
const cache = loadCache();
const overrides = loadOverrides();

const WUBRG = ['W', 'U', 'B', 'R', 'G'];
const COLOR_NAMES = { W: 'White', U: 'Blue', B: 'Black', R: 'Red', G: 'Green' };
const MANA_COLORS = { W: '#d8c56e', U: '#4a90e2', B: '#6e6e8a', R: '#e05a4a', G: '#4a9e5c', M: '#b08bd0', C: '#9aa0a6' };
const SUPERTYPES = ['Snow', 'Legendary', 'Tribal', 'Basic', 'Elite', 'Host', 'Ongoing', 'World'];
const CARD_TYPES = ['Creature', 'Planeswalker', 'Instant', 'Sorcery', 'Artifact', 'Enchantment', 'Conspiracy', 'Contraption', 'Phenomenon', 'Plane', 'Scheme', 'Vanguard', 'Land', 'Battle'];
const GUILD_MAP = { WU: 'Azorius', UB: 'Dimir', BR: 'Rakdos', RG: 'Gruul', WG: 'Selesnya', WB: 'Orzhov', UR: 'Izzet', BG: 'Golgari', WR: 'Boros', UG: 'Simic' };
const SHARD_MAP = { WUG: 'Bant', WUB: 'Esper', UBR: 'Grixis', BRG: 'Jund', WRG: 'Naya', WBG: 'Abzan', WUR: 'Jeskai', UBG: 'Sultai', WBR: 'Mardu', URG: 'Temur' };
const CATEGORIES = ['White', 'Blue', 'Black', 'Red', 'Green', 'Multicolored', 'Colorless'];
const CARD_CATEGORIES = CATEGORIES;
const TABS = ['Mainboard', 'Maybeboard', 'Missed', 'Overrides', 'Lands'];
const STATS_SUB = 'Stats';
const TOP_N = 100;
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

function categoryOf(type, colors) {
  return /\bLand\b/i.test(type) ? 'Lands'
    : !colors.length ? 'Colorless'
    : colors.length === 1 ? COLOR_NAMES[colors[0]]
    : 'Multicolored';
}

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
  for (const slug of cache.tags[card.o] || []) {
    const t = tagCheckBySlug.get(slug);
    if (t) flags.push({ kind: 'oracle', text: `Oracle: ${t.label}`, title: `${t.rule} ${t.slug}` });
  }
  const si = stapleInfo(card, cache.stats);
  return {
    cls,
    activeCount: active.length,
    active: active.map((f) => ({ rule: f.rule, label: f.label })),
    flags,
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

function rowDisplay(r, info) {
  const cached = cache.byName.get(norm(r.name));
  const colorSource = cached?.i?.length ? cached.i.join('') : (r.Color || '').toUpperCase();
  const colors = WUBRG.filter((c) => colorSource.includes(c));
  const type = r.Type || '';
  const category = categoryOf(type, colors);
  const set = (r.Set || '').trim();
  const num = (r['Collector Number'] || '').trim();
  return {
    name: r.name,
    category,
    subgroup: subtypeOf(type, colors),
    color: colors.join('') || (category === 'Lands' ? 'L' : 'C'),
    cmc: Number(r.CMC) || 0,
    type,
    rarity: r.Rarity || '',
    print: set && num ? `${set} ${num}` : '',
    image: scryfallImage(set, num),
    ratings: info?.ratings || null,
    flags: info?.flags || [],
    staple: info?.staple || null,
    overrides: info?.overrides || [],
  };
}

function cacheDisplay(card) {
  const info = cardInfo(card);
  const pr = card.pr || {};
  const colors = card.i?.length ? card.i : (card.c || []);
  const type = card.t || '';
  const category = categoryOf(type, colors);
  return {
    name: card.n,
    category,
    subgroup: subtypeOf(type, colors),
    color: colors.join('') || (category === 'Lands' ? 'L' : 'C'),
    cmc: info.cls.mv,
    type,
    rarity: pr.r || '',
    print: `${pr.s || '?'} ${pr.c || '?'}`,
    image: scryfallImage(pr.s, pr.c),
    ratings: info.ratings,
    flags: info.flags,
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
const maybeCards = legalAll.filter((r) => !r.included && !mainNames.has(norm(r.card.n))).slice(0, TOP_N).map((r) => cacheDisplay(r.card));
const missedCards = blockedAll.filter((r) => !mainNames.has(norm(r.card.n))).slice(0, TOP_N).map((r) => {
  const d = cacheDisplay(r.card);
  d.flags = [];
  d.ruleRow = true;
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
    return mainNames.has(key) ? 'in Mainboard (pinned by include override)' : 'not in Mainboard — run plan.mjs --write';
  }
  if (mainNames.has(key)) return 'conflict: excluded card is still in Mainboard';
  const rec = recByName.get(key);
  if (!rec) return 'excluded — not an eligible staple candidate';
  if (rec.land) return 'excluded — lands are never in the Battle Box';
  if (rec.activeCount > 0) {
    const i = blockedAll.findIndex((x) => norm(x.card.n) === key);
    return i >= 0 && i < TOP_N ? `excluded — would be Missed #${i + 1}` : `excluded — rule-blocked (outside Missed top ${TOP_N})`;
  }
  const i = legalAll.findIndex((x) => norm(x.card.n) === key);
  if (i >= 0 && i < 180) return `excluded — would be Mainboard #${i + 1}`;
  if (i >= 0 && i < 180 + TOP_N) return `excluded — would be Maybeboard #${i - 179}`;
  return `excluded — outside Mainboard/Maybeboard top ${TOP_N}`;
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
    : { name: o.card, category: 'Colorless', subgroup: 'Unknown', color: 'C', cmc: 0, type: '', rarity: '', print: '', image: '', ratings: null, flags: [], staple: null, overrides: [] };
  display.overrideRows = entries;
  overrideCards.push(display);
}

// Stats: same audit as check.mjs + plan status from plan.mjs.
const audit = runAudit();
const WARNING_GROUPS = ['Plan', 'Overrides', 'Rules', 'Oracle tags', 'Functional families', 'Color', 'Balance', 'Composition', 'Curve', 'Themes', 'Other'];
function warningGroup(text) {
  if (/^plan\.mjs/.test(text)) return 'Plan';
  if (/^override/.test(text) || /^stale/.test(text)) return 'Overrides';
  if (/oracle tag/.test(text)) return 'Oracle tags';
  if (/^functional family/.test(text)) return 'Functional families';
  if (/^color guardrail/.test(text)) return 'Color';
  if (/^balance:/.test(text)) return 'Balance';
  if (/^theme /.test(text)) return 'Themes';
  if (/^(creature|removal|sweeper|counterspell|multirole|core role) /.test(text) || /share/.test(text)) return 'Composition';
  if (/^(curve|average MV|MV 5\+)/.test(text)) return 'Curve';
  if (/^CSV row/.test(text) || /^mainboard/.test(text) || /^station/.test(text)) return 'Rules';
  return 'Other';
}
function warningAction(text) {
  const cm = text.match(/^color guardrail: ([WUBRG]) /);
  if (cm && COLOR_NAMES[cm[1]]) return { type: 'category', value: COLOR_NAMES[cm[1]], label: `Show ${COLOR_NAMES[cm[1]]}` };
  const om = text.match(/^balance: power outlier (.+?) \(Elo /);
  if (om) return { type: 'search', value: om[1], label: 'Find card' };
  const prefix = text.match(/^(.+?): /);
  if (prefix && mainNames.has(norm(prefix[1]))) return { type: 'search', value: prefix[1], label: 'Find card' };
  return null;
}
const warningItems = audit.warnings.map((text) => ({ text, group: warningGroup(text), action: warningAction(text) }));
const stats = { summary: audit.summary, errors: audit.errors, warnings: warningItems, plan: audit.plan, checks: CHECKS };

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
  .subtabs { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 16px; }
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
  .rule-row { display: grid; grid-template-columns: repeat(4, 1fr); border-bottom: 1px solid var(--line); }
  .rule-cell { display: flex; align-items: center; justify-content: center; padding: 6px 0; color: var(--muted); opacity: 0.4; }
  .rule-cell.on { color: var(--err); opacity: 1; }
  .rule-cell svg { width: 18px; height: 18px; fill: none; stroke: currentColor; stroke-width: 1.8; stroke-linecap: round; stroke-linejoin: round; }
  .rule-cell svg .fill { fill: currentColor; stroke: none; }
  .flags { display: flex; flex-wrap: wrap; gap: 4px; margin-top: 6px; }
  .flag { font-size: 12px; border: 1px solid var(--line); border-radius: 4px; padding: 1px 6px; }
  .flag.active { border-color: #c0392b; color: #e74c3c; }
  .flag.waived { border-color: #27ae60; color: #2ecc71; }
  .flag.oracle { border-color: #b8860b; color: #d4a017; }
  .flag.override { border-color: #d35400; color: #e67e22; }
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
</style>
</head>
<body>
<header>
  <h1>The Staple Box — Card Gallery</h1>
  <input id="q" type="search" placeholder="Search name, type, set…" aria-label="Search cards">
  <nav class="tabs" id="tabs" aria-label="Card lists"></nav>
</header>
<main id="root"></main>
<script>
const CARDS = ${json(cards)};
const STATION = ${json(stationCards)};
const MAYBE = ${json(maybeCards)};
const MISSED = ${json(missedCards)};
const OVERRIDE_CARDS = ${json(overrideCards)};
const STATS = ${json(stats)};
const CATEGORIES = ${json(CATEGORIES)};
const CARD_CATEGORIES = ${json(CARD_CATEGORIES)};
const CARD_TYPES = ${json(CARD_TYPES)};
const GUILDS = ${json(Object.values(GUILD_MAP))};
const SHARDS = ${json(Object.values(SHARD_MAP))};
const WUBRG = ${json(WUBRG)};
const COLOR_NAMES = ${json(COLOR_NAMES)};
const MANA_COLORS = ${json(MANA_COLORS)};
const TABS = ${json(TABS)};
const STATS_SUB = ${json(STATS_SUB)};
const WARNING_GROUPS = ${json(WARNING_GROUPS)};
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
const state = { tab: 'Mainboard', mainSub: 'All', maybeSub: 'All', missedSub: 'All', q: '' };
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

function tabCount(id) {
  if (id === 'Mainboard') return CARDS.filter(textMatch).length;
  if (id === 'Maybeboard') return MAYBE.filter(textMatch).length;
  if (id === 'Missed') return MISSED.filter(textMatch).length;
  if (id === 'Lands') return STATION.filter(textMatch).length;
  return OVERRIDE_CARDS.filter(textMatch).length;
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

function makeSubnav(items, current, counts, onPick) {
  const nav = el('nav', 'subtabs');
  for (const item of items) {
    const label = item === STATS_SUB ? item : item + ' (' + counts(item) + ')';
    const b = el('button', 'tab' + (current === item ? ' active' : ''), label);
    b.type = 'button';
    b.onclick = () => onPick(item);
    nav.appendChild(b);
  }
  root.appendChild(nav);
}

function renderSubList(list) {
  const sub = state[state.tab === 'Maybeboard' ? 'maybeSub' : 'missedSub'];
  const key = state.tab === 'Maybeboard' ? 'maybeSub' : 'missedSub';
  makeSubnav(['All', ...CARD_CATEGORIES], sub, (item) => item === 'All' ? list.filter(textMatch).length : list.filter((c) => c.category === item && textMatch(c)).length, (item) => { state[key] = item; render(); });
  const filtered = list.filter((c) => (sub === 'All' || c.category === sub) && textMatch(c));
  if (!filtered.length) { root.appendChild(el('div', 'empty', 'No cards match.')); return; }
  const sec = el('section');
  sec.appendChild(el('h2', null, state.tab + ' — ' + filtered.length));
  sec.appendChild(el('h3', null, 'Top ' + ${TOP_N} + ' by staple share' + (sub === 'All' ? '' : ' · ' + sub)));
  const grid = el('div', 'grid');
  for (const c of filtered) renderCard(c, grid);
  sec.appendChild(grid);
  root.appendChild(sec);
}

function renderLands() {
  const list = STATION.filter(textMatch);
  if (!list.length) { root.appendChild(el('div', 'empty', 'No cards match.')); return; }
  const sec = el('section');
  sec.appendChild(el('h2', null, 'Lands (station, fixed) — ' + list.length));
  sec.appendChild(el('h3', null, '10 fixed station entries, outside the 180-card Mainboard'));
  const groups = [...new Set(list.map((c) => c.subgroup))].sort();
  for (const name of groups) {
    const group = list.filter((c) => c.subgroup === name);
    sec.appendChild(el('h3', null, name + ' — ' + group.length));
    const grid = el('div', 'grid');
    for (const c of group) renderCard(c, grid);
    sec.appendChild(grid);
  }
  root.appendChild(sec);
}

function renderMainboard() {
  const sub = state.mainSub;
  makeSubnav(['All', ...CATEGORIES, STATS_SUB], sub, (item) => {
    if (item === STATS_SUB) return 0;
    return CARDS.filter((c) => (item === 'All' || c.category === item) && textMatch(c)).length;
  }, (item) => { state.mainSub = item; render(); });
  if (sub === STATS_SUB) { renderStats(); return; }
  const list = CARDS.filter((c) => (sub === 'All' || c.category === sub) && textMatch(c)).slice().sort((a, b) =>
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
    for (const name of subnames) {
      const subcards = group.filter((c) => c.subgroup === name);
      sec.appendChild(el('h3', null, name + ' — ' + subcards.length));
      const grid = el('div', 'grid');
      for (const c of subcards) renderCard(c, grid);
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
  const s = STATS.summary;
  const total = s.mainCount || 1;
  const share = (n) => (n / total) * 100;
  const sec = el('section', 'stats');
  sec.appendChild(el('h2', null, 'Mainboard stats'));

  const kpis = el('div', 'kpi-grid');
  const kpi = (label, value, cls, onClick) => {
    const n = el(onClick ? 'button' : 'div', 'kpi' + (cls ? ' ' + cls : ''));
    if (onClick) { n.type = 'button'; n.onclick = onClick; }
    n.appendChild(el('div', 'kpi-val', value));
    n.appendChild(el('div', 'kpi-label', label));
    kpis.appendChild(n);
  };
  kpi('Cards', s.mainCount + ' / ' + s.target);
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
    bar.style.background = share(x.count) > STATS.checks.curveBucketMax ? 'var(--warn)' : 'var(--accent)';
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
  const checks = STATS.checks;
  const roleRows = [
    ['Removal', s.roles.removal, checks.removal],
    ['Sweepers', s.roles.sweepers, [null, checks.sweepersMax]],
    ['Counterspells', s.roles.counterspells, [null, checks.counterspellsMax]],
    ['Modal', s.roles.modal, null],
    ['Multirole', s.roles.multirole, [checks.multiroleMin, null]],
    ['Flex', s.roles.flex, null],
    ['Draw 2+', s.roles.draw2, null],
    ['Engines', s.roles.engines, null],
    ['3 pips', s.roles.pips3, null],
    ['4+ pips', s.roles.pips4, null],
  ];
  const roleMax = Math.max(1, ...roleRows.map((r) => r[1]));
  for (const [label, n, range] of roleRows) {
    const p = share(n);
    const breach = range && ((range[0] != null && p < range[0]) || (range[1] != null && p > range[1]));
    const threshold = range ? (range[0] != null && range[1] != null ? range[0] + '–' + range[1] + '%' : range[0] != null ? '≥ ' + range[0] + '%' : '≤ ' + range[1] + '%') : '';
    const text = n + ' · ' + p.toFixed(1) + '%' + (threshold ? ' (' + threshold + ')' : '');
    roleWrap.appendChild(barRow(label, n, roleMax, text, breach ? 'var(--warn)' : 'var(--accent)', threshold ? 'target ' + threshold : ''));
  }
  sec.appendChild(roleWrap);

  sec.appendChild(el('h3', null, 'Themes'));
  const table = el('table', 'themes-table');
  const thead = el('thead');
  const hr = el('tr');
  for (const h of ['Theme', 'Targets', 'Dedicated', 'Flex']) hr.appendChild(el('th', null, h));
  thead.appendChild(hr);
  table.appendChild(thead);
  const tbody = el('tbody');
  for (const t of s.themes) {
    const tr = el('tr');
    tr.appendChild(el('td', null, t.label));
    tr.appendChild(el('td', null, String(t.targets)));
    tr.appendChild(el('td', null, String(t.dedicated)));
    tr.appendChild(el('td', null, String(t.flex)));
    tbody.appendChild(tr);
  }
  table.appendChild(tbody);
  sec.appendChild(table);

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
    'Balance warnings: per-color Elo spread > ${BALANCE.eloSpreadMax}, power outlier > median + ${BALANCE.eloOutlierDelta}.',
    '${cards.length} library cards · ${stationCards.length} fixed station entries · Maybeboard/Missed = top ${TOP_N} by staple share (excluded cards keep their slot and are marked).',
    'Staple snapshot: ' + s.staple.activeCubes + ' active public cubes (updated within ' + s.staple.filters.maxAgeYears + 'y) · export ' + (s.staple.exportAt || '?') + (s.staple.generatedAt ? ' · snapshot ' + s.staple.generatedAt : ''),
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

const RULE_COLUMNS = [
  { rule: 'Setup', title: 'Setup', icon: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="3" width="14" height="18" rx="2"/><path d="M9 8h6M9 12h6M9 16h4"/></svg>' },
  { rule: '§1', title: '§1 No accessories', icon: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="4" width="16" height="16" rx="3"/><circle class="fill" cx="9" cy="9" r="1.4"/><circle class="fill" cx="15" cy="9" r="1.4"/><circle class="fill" cx="15" cy="15" r="1.4"/></svg>' },
  { rule: '§2', title: '§2 No library manipulation', icon: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="4" width="5" height="16" rx="1"/><rect x="10" y="6" width="5" height="14" rx="1"/><rect x="16" y="4" width="4" height="16" rx="1"/></svg>' },
  { rule: '§3', title: '§3 No mana acceleration', icon: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M13 3L5 14h5l-1 7 8-11h-5z"/></svg>' },
];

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

function renderCard(c, grid) {
  const excluded = (c.overrides || []).some((o) => o.action === 'exclude') || (c.overrideRows || []).some((o) => o.action === 'exclude');
  const card = el('article', 'card' + (excluded ? ' excluded' : ''));
  if (c.ruleRow) card.appendChild(renderRuleRow(c.active || []));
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
    meta.appendChild(bars);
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
  for (const c of list) renderCard(c, grid);
  sec.appendChild(grid);
  root.appendChild(sec);
}

function render() {
  renderTabs();
  root.textContent = '';
  if (state.tab === 'Mainboard') { renderMainboard(); return; }
  if (state.tab === 'Maybeboard' || state.tab === 'Missed') { renderSubList(state.tab === 'Maybeboard' ? MAYBE : MISSED); return; }
  if (state.tab === 'Lands') { renderLands(); return; }
  renderOverrides();
}

qInput.addEventListener('input', (e) => { state.q = e.target.value.trim(); render(); });
render();
</script>
</body>
</html>
`;

writeFileSync(out, html);
console.log(`wrote ${out} (${cards.length} mainboard, ${maybeCards.length} maybeboard, ${missedCards.length} missed, ${overrideCards.length} overrides, ${audit.warnings.length} warnings)`);
