// Build a self-contained static gallery page from the Cube Cobra CSV,
// grouped like Cube Cobra's default sorts: Color Category > Types-Multicolor > Mana Value > Alphabetical.
import { writeFileSync } from 'node:fs';
import { ROOT, readCsv, loadCache, norm } from './lib.mjs';

const out = process.argv[2] || `${ROOT}cube/gallery.html`;
const { rows } = readCsv();
const cache = loadCache();

const WUBRG = ['W', 'U', 'B', 'R', 'G'];
const COLOR_NAMES = { W: 'White', U: 'Blue', B: 'Black', R: 'Red', G: 'Green' };
const SUPERTYPES = ['Snow', 'Legendary', 'Tribal', 'Basic', 'Elite', 'Host', 'Ongoing', 'World'];
const CARD_TYPES = ['Creature', 'Planeswalker', 'Instant', 'Sorcery', 'Artifact', 'Enchantment', 'Conspiracy', 'Contraption', 'Phenomenon', 'Plane', 'Scheme', 'Vanguard', 'Land', 'Battle'];
const GUILD_MAP = { WU: 'Azorius', UB: 'Dimir', BR: 'Rakdos', RG: 'Gruul', WG: 'Selesnya', WB: 'Orzhov', UR: 'Izzet', BG: 'Golgari', WR: 'Boros', UG: 'Simic' };
const SHARD_MAP = { WUG: 'Bant', WUB: 'Esper', UBR: 'Grixis', BRG: 'Jund', WRG: 'Naya', WBG: 'Abzan', WUR: 'Jeskai', UBG: 'Sultai', WBR: 'Mardu', URG: 'Temur' };
const CATEGORIES = ['White', 'Blue', 'Black', 'Red', 'Green', 'Hybrid', 'Multicolored', 'Colorless', 'Lands'];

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

const cards = rows.map((r) => {
  const cached = cache.byName.get(norm(r.name));
  const colorSource = cached?.i?.length ? cached.i.join('') : (r.Color || '').toUpperCase();
  const colors = WUBRG.filter((c) => colorSource.includes(c));
  const type = r.Type || '';
  const category = /\bLand\b/i.test(type) ? 'Lands'
    : !colors.length ? 'Colorless'
    : colors.length === 1 ? COLOR_NAMES[colors[0]]
    : (r['Color Category'] === 'Hybrid' ? 'Hybrid' : 'Multicolored');
  const subgroup = subtypeOf(type, colors);
  const set = (r.Set || '').trim();
  const num = (r['Collector Number'] || '').trim();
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
  };
});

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
  .tab { border: 1px solid var(--line); background: var(--panel); color: var(--fg); padding: 4px 10px; border-radius: 999px; cursor: pointer; }
  .tab.active { border-color: currentColor; font-weight: 600; }
  main { padding: 0 16px 40px; }
  section h2 { font-size: 16px; margin: 24px 0 4px; }
  section h3 { font-size: 13px; margin: 16px 0 6px; color: var(--muted); font-weight: 600; }
  .grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(300px, 1fr)); gap: 16px; }
  .card { background: var(--panel); border: 1px solid var(--line); border-radius: 8px; overflow: hidden; display: flex; flex-direction: column; }
  .card img { width: 100%; aspect-ratio: 488 / 680; object-fit: cover; background: var(--line); display: block; }
  .meta { padding: 8px 10px 10px; }
  .name { font-weight: 600; }
  .sub { color: var(--muted); font-size: 13px; margin-top: 2px; }
  .miss { padding: 12px; color: var(--muted); }
  .empty { padding: 20px 0; color: var(--muted); }
</style>
</head>
<body>
<header>
  <h1>The Staple Box — Card Gallery</h1>
  <input id="q" type="search" placeholder="Search name, type, set…" aria-label="Search cards">
  <nav class="tabs" id="tabs" aria-label="Filter by color category"></nav>
</header>
<main id="root"></main>
<script>
const CARDS = ${JSON.stringify(cards).replace(/</g, '\\u003c')};
const CATEGORIES = ${JSON.stringify(CATEGORIES)};
const CARD_TYPES = ${JSON.stringify(CARD_TYPES)};
const GUILDS = ${JSON.stringify(Object.values(GUILD_MAP))};
const SHARDS = ${JSON.stringify(Object.values(SHARD_MAP))};
const TABS = [['All', 'All'], ...CATEGORIES.map((c) => [c, c])];
const state = { q: '', category: 'All' };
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
  if (c.category === 'Multicolored' || c.category === 'Hybrid') {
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
  return CARDS.filter((c) => (cat === 'All' || c.category === cat) && textMatch(c)).length;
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

function render() {
  renderTabs();
  root.textContent = '';
  const list = CARDS.filter((c) => categoryMatch(c) && textMatch(c)).slice().sort((a, b) =>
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
      for (const c of subcards) {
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
        card.appendChild(meta);
        grid.appendChild(card);
      }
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
console.log(`wrote ${out} (${cards.length} cards)`);
