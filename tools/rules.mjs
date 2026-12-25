// Hard rules (§1-§3 + setup), Scryfall tag signals, and descriptive stats for the Staple Box.

export const COLORS = ['W', 'U', 'B', 'R', 'G'];
export const PAIRS = ['WU', 'UB', 'BR', 'RG', 'GW', 'WB', 'UR', 'BG', 'RW', 'GU'];
// Roles that count toward the multirole heuristic.
export const VERSATILE_ROLES = ['removal', 'sweeper', 'counterspell', 'draw2', 'cantrip', 'selection', 'engine', 'trick', 'evasion', 'anthem', 'theft', 'reanimate', 'discard'];

// §1 exclusion reasons, used by the gallery subfilters and classify().
export const S1_REASONS = [
  { id: 'type', label: 'Excluded types' },
  { id: 'token-gen', label: 'Token generators' },
  { id: 'counter-gen', label: 'Counter generators' },
  { id: 'other', label: 'Other' },
];

// Advisory per-card warnings: inert mentions of excluded mechanisms or land cards outside the battlefield.
// They never block a card; the gallery shows them as badges and filters.
export const WARNING_DEFS = [
  { id: 'mentions-tokens', label: 'Mentions tokens' },
  { id: 'mentions-counters', label: 'Mentions counters' },
  { id: 'mentions-energy', label: 'Mentions energy' },
  { id: 'mentions-poison', label: 'Mentions poison' },
  { id: 'mentions-suspend', label: 'Mentions suspend' },
  { id: 'mentions-dice', label: 'Mentions dice or coins' },
  { id: 'mentions-markers', label: 'Mentions markers' },
  { id: 'mentions-face', label: 'Mentions transform or meld' },
  { id: 'mentions-excluded-type', label: 'Mentions excluded card type' },
  { id: 'land-zone', label: 'Land card outside battlefield' },
];

// Scryfall Tagger tag groups for classify()/themeTags().
// `roots` expand through the tag hierarchy in refresh; `slugs` match only that exact tag (no children).
// Hard rules use Scryfall keywords, these tag signals, and minimal text checks for tokens, counters, excluded types/mechanisms, land cards and library search/shuffle; roles/theme stats keep regex fallbacks.
export const TAG_SIGNAL_GROUPS = [
  { name: 'removal', roots: [{ id: 'cc12d27d-1d0e-4849-9551-71caead74d24', slug: 'spot-removal' }] },
  { name: 'sweeper', roots: [{ id: '3fb7e4fd-5304-4120-b7c4-8a89f70ad3f0', slug: 'sweeper' }] },
  { name: 'counterspell', roots: [{ id: '690fc968-48ba-4854-a948-3db6bf19d3a9', slug: 'counterspell' }] },
  { name: 'reanimate', roots: [{ id: '524d7da0-9b4b-4567-bf38-a867673e21f3', slug: 'reanimate' }] },
  { name: 'theft', roots: [{ id: '3404c16e-d708-492a-8c0f-27bb388e4cc8', slug: 'theft' }] },
  { name: 'discard', roots: [{ id: 'fce2f2c1-bb65-45e8-8c0a-dd66093067d7', slug: 'discard' }] },
  { name: 'trick', roots: [{ id: '36f2a0d4-b689-4011-9750-472dd786f2de', slug: 'combat-trick' }] },
  { name: 'modal', roots: [{ id: '947c480e-ca29-4778-a66f-88a8c6c4d310', slug: 'modal' }] },
  { name: 'anthem', roots: [
    { id: '0454fcef-0118-4f10-b9d7-c071845bfbd4', slug: 'anthem' },
    { id: '2032b8a1-4dea-4742-9fce-3dd2c6e69604', slug: 'keyword-anthem' },
  ] },
  { name: 'cantrip', roots: [
    { id: '42313c19-8be2-47d9-9d3a-99c39725b87d', slug: 'cantrip' },
    { id: '85b1752c-eb9a-47e9-b5f3-eb7aad93f897', slug: 'delayed-cantrip' },
  ] },
  { name: 'engine', roots: [
    { id: '0e87cf9c-591e-4f2a-b4fd-675021f120ae', slug: 'draw-engine' },
    { id: '524845ed-ea82-4a60-8b54-8a38ab06a503', slug: 'repeatable-pure-draw' },
    { id: '12cc0718-e08e-485c-85ee-3331f688fd54', slug: 'repeatable-impulse' },
    { id: 'dfe316d4-3996-44dc-a1d0-a8d8cc21c545', slug: 'future-sight-engine' },
    { id: '401cb7eb-f849-458e-8fbe-47b9df4ee901', slug: 'precognition-engine' },
    { id: 'd78256ae-3a8b-4b09-96d5-ebac711ed533', slug: 'creature-engine' },
    { id: '729b31fd-d563-4985-b40b-f1b0941d9156', slug: 'enchantment-engine' },
  ] },
  { name: 'evasion', roots: [{ id: 'c7756471-d290-452f-bfc6-24866c841f28', slug: 'evasion' }] },
  { name: 'counter-gen', roots: [
    { id: 'c1100c9e-08bf-4845-9263-1a5f86b9005f', slug: 'gives-p1-p1-counters' },
    { id: 'eb4a8d84-9daa-4aee-8491-2566673a5749', slug: 'gains-p1-p1-counters' },
    { id: 'ef08c6b9-df6d-4a3c-913f-c647db945555', slug: 'gives-m1-m1-counters' },
    { id: '2787eb44-03bf-46b2-a1dc-1f338c40be98', slug: 'gains-m1-m1-counters' },
    { id: '30f57b58-e3b4-4c14-a1f2-f00f1a4a4cd1', slug: 'keyword-counter' },
    { id: '3956e366-f9d6-43bb-beb1-7403e9b4e3ad', slug: 'deprecated-p-t-counter' },
    { id: '9a3f1038-140e-447a-ba5d-020893c49977', slug: 'repeatable-p1-p1-counters' },
  ], slugs: ['gives-charge-counter'] },
  { name: 'counter', roots: [
    { id: '9cbfd4f0-aa13-4d0e-9e57-11d1d482e8a0', slug: 'counters-matter' },
    { id: 'c1100c9e-08bf-4845-9263-1a5f86b9005f', slug: 'gives-p1-p1-counters' },
    { id: 'eb4a8d84-9daa-4aee-8491-2566673a5749', slug: 'gains-p1-p1-counters' },
    { id: '3956e366-f9d6-43bb-beb1-7403e9b4e3ad', slug: 'deprecated-p-t-counter' },
    { id: '41be5ace-daa7-424f-a94e-836c2fda601e', slug: 'remove-counters' },
    { id: 'ef08c6b9-df6d-4a3c-913f-c647db945555', slug: 'gives-m1-m1-counters' },
    { id: '2787eb44-03bf-46b2-a1dc-1f338c40be98', slug: 'gains-m1-m1-counters' },
    { id: '30f57b58-e3b4-4c14-a1f2-f00f1a4a4cd1', slug: 'keyword-counter' },
    { id: '8e485937-d341-4c12-b929-ce1d3d18a116', slug: 'aesthetic-counter' },
    { id: '1f681e54-b6ff-4d84-85f7-5955113eee5d', slug: 'move-counters' },
    { id: '0a46847b-c39d-4e65-a621-582cd82c1299', slug: 'exile-with-counter' },
    { id: '2979fdca-0861-4939-adb4-b8c7cc6e8dcf', slug: 'temporary-counter' },
    { id: 'cc912656-660a-46e8-8d31-782319006946', slug: 'unique-counter' },
  ], slugs: [
    'repeatable-p1-p1-counters', 'p1-p1-counters-matter', 'm1-m1-counters-matter', 'charge-counters-matter',
    'oil-counters-matter', 'stun-counters-matter', 'counter-fuel-charge', 'counter-fuel-energy',
    'counter-fuel-pp', 'counter-fuel-fade', 'counter-fuel-keyword', 'counter-fuel-pt', 'counter-fuel-shield',
    'counter-fuel-stun', 'counter-fuel-time', 'counter-fuel-aesthetic', 'finality-counter',
    'gives-charge-counter', 'mm-counter-cost', 'counter-doubler', 'counter-increaser', 'counter-preservation',
    'counter-preservation-self', 'removes-mm-counters', 'remove-counters-other', 'remove-counters-player',
    'remove-counters-you', 'lifelink-counter', 'flying-counter', 'gives-p1-p1-counters-to-all',
  ] },
  { name: 'energy', roots: [
    { id: 'eeee4e98-b0c7-40ed-8d6d-5ebb2958ac15', slug: 'energy-generator' },
    { id: '7ca2733e-747f-4471-a8b5-530409d67dcd', slug: 'energy-increaser' },
    { id: '0c50f595-a5c0-4e71-b90c-ea45298907af', slug: 'counter-fuel-energy' },
  ], slugs: ['synergy-energy'] },
  { name: 'dice', roots: [
    { id: '5de06c91-5a7b-42ab-8f55-9d1fbb68cfa7', slug: 'dice-roll' },
    { id: '286edc99-2b19-4a90-8c82-12a6c32f180d', slug: 'coin-flip' },
  ], slugs: ['coin-flips-matter', 'dice-reroll', 'synergy-dice', 'exchange-dice-roll', 'scooch-dice', 'hate-dice', 'roll-to-visit'] },
  { name: 'poison', roots: [{ id: '4a498561-a13c-4c55-ab24-28a2f6b99e85', slug: 'poison-mechanics' }],
    slugs: ['synergy-infect', 'synergy-toxic', 'hate-infect', 'hate-toxic', 'removes-toxic', 'removes-infect'] },
  { name: 'search', roots: [
    { id: 'c768d2ec-3264-4a90-a98f-bea8467857d3', slug: 'tutor' },
    { id: '2985debe-a8e9-490b-87ba-56a673d87bda', slug: 'force-shuffle' },
  ], slugs: ['just-shuffle', 'titan-immortality', 'donate-rampant-growth'] },
  { name: 'land-interference', roots: [
    { id: 'b22df5c9-4679-42aa-838f-5f0b69609041', slug: 'animate-land' },
    { id: 'f6ba5380-259b-4f37-b1bf-1a53033ec70e', slug: 'recursion-land' },
  ], slugs: [
    'removal-land', 'theft-land', 'mass-land-denial',
    'graveyard-fuel-land', 'synergy-land-graveyard', 'lands-in-graveyard-matter',
    'impulse-land', 'sneak-land', 'land-or-hand',
    'sacrifice-outlet-land', 'sacrifice-cost-land', 'discard-outlet-land',
  ] },
  { name: 'graveyard-hate', roots: [
    { id: '486b89e1-bd1c-4cbc-8aaf-5e9249478650', slug: 'hate-graveyard' },
    { id: '68c31261-51e7-4120-b23a-ba900e9a5bb0', slug: 'single-minded-graveyard-hate' },
  ] },
  // Theme coverage signals (see THEMES/themeTags).
  { name: 'artifact-enabler', roots: [
    { id: '54360b2f-4858-4bc8-b0fe-69a2904e0246', slug: 'artifact-count-matters' },
    { id: '56907a60-c8bc-4427-a62c-517bdc55fb79', slug: 'synergy-artifact' },
  ], slugs: ['synergy-artifact-creature'] },
  { name: 'enchantment-enabler', roots: [
    { id: 'fe836fff-ab69-4e46-9ada-0733717862c4', slug: 'synergy-enchantment' },
  ], slugs: ['enchantmentfall', 'enchantment-engine', 'affinity-for-enchantments'] },
  { name: 'gy-enabler', roots: [
    { id: '7b69d9ad-db35-4299-9335-76e20e01e709', slug: 'cards-in-graveyard-matter' },
    { id: '50ca3b86-4bbb-405c-baf3-40a87f941e2a', slug: 'graveyard-fuel' },
    { id: 'd87843cd-0ae2-4c1e-a87c-c080594b295b', slug: 'castable-from-graveyard' },
    { id: 'c975bac8-a67c-4183-9b66-e223a9334c70', slug: 'activate-from-graveyard' },
    { id: '524d7da0-9b4b-4567-bf38-a867673e21f3', slug: 'reanimate' },
    { id: '82b4e653-20f8-44a9-ab46-621f7c49b135', slug: 'mill' },
    { id: 'fe5475a7-5410-478e-946c-8cd432495f9d', slug: 'surveil' },
  ], slugs: ['leaving-graveyard-matters', 'leaves-graveyard-trigger', 'gives-castable-from-graveyard', 'trigger-from-graveyard', 'continuous-effect-from-graveyard'] },
  { name: 'artifact-answer', roots: [
    { id: 'ea1ae714-3500-481b-9bdd-f33c57db8678', slug: 'removal-artifact' },
    { id: '5c75484f-369a-4021-808b-ebf854d1269a', slug: 'disenchant-naturalize' },
  ], slugs: ['hate-artifact', 'hate-artifact-creature'] },
  { name: 'enchantment-answer', roots: [
    { id: 'ecee5d4b-f573-4ec8-b918-ad134873005e', slug: 'removal-enchantment' },
    { id: '5c75484f-369a-4021-808b-ebf854d1269a', slug: 'disenchant-naturalize' },
  ], slugs: ['hate-enchantment', 'hate-enchantment-creature'] },
  { name: 'nonland-answer', roots: [{ id: '89d7c9d3-f820-4b16-8507-75977dba8d39', slug: 'removal-nonland' }] },
  { name: 'creature-answer', roots: [{ id: 'd91e421d-ff87-4aad-a4bf-5aefc51252b6', slug: 'removal-creature' }] },
  { name: 'flying-answer', roots: [
    { id: 'a637dcd8-3e04-4cd2-b0d0-8341723e58ca', slug: 'hate-flying' },
    { id: '114264c5-d07a-4a60-bd36-59382e392da1', slug: 'gives-reach' },
  ], slugs: ['removes-flying'] },
  { name: 'sacrifice', roots: [
    { id: 'c7bd55a7-1ea0-49da-b25e-0be470fbe8ec', slug: 'sacrifice-outlet' },
    { id: '22aee825-b6ba-4175-8056-5f88fce1205a', slug: 'sacrifice-matters' },
  ], slugs: ['free-sacrifice-outlet', 'your-sacrifice-matters', 'alternate-cost-sacrifice'] },
  { name: 'blink', roots: [{ id: 'e4f2ccba-e715-40cb-8540-5a5d50a5a7bc', slug: 'flicker' }] },
  { name: 'draw-enabler', roots: [
    { id: 'e09bd7ce-86c3-4870-87d9-f213ecae2c17', slug: 'draw-matters' },
    { id: '2402703f-62e0-4018-94ca-cd549549ab9e', slug: 'second-draw-matters' },
    { id: '0905c1e7-eecf-42e3-b5ac-344a5a481faa', slug: 'third-draw-matters' },
    { id: '0e87cf9c-591e-4f2a-b4fd-675021f120ae', slug: 'draw-engine' },
    { id: '524845ed-ea82-4a60-8b54-8a38ab06a503', slug: 'repeatable-pure-draw' },
  ] },
  { name: 'draw-answer', roots: [{ id: '4c4a713b-b4b3-45dc-98e1-f8aa8adeb3ca', slug: 'draw-hate' }] },
  { name: 'mill-enabler', roots: [
    { id: '82b4e653-20f8-44a9-ab46-621f7c49b135', slug: 'mill' },
    { id: 'b4cf9660-ad82-454d-ab13-6f010d282315', slug: 'synergy-mill' },
  ] },
  { name: 'burn-enabler', roots: [{ id: 'd58bcedc-2dcd-42c3-8b52-5359457e6802', slug: 'burn-any' }], slugs: ['opponent-loses-life', 'drain-life', 'life-loss-matters'] },
  { name: 'spellslinger-enabler', roots: [
    { id: '643c76a4-7481-4105-9a00-f523cf984056', slug: 'synergy-instant' },
    { id: '8babb8fc-230a-4a2f-b948-722402e7d6d9', slug: 'synergy-sorcery' },
  ] },
  { name: 'lifegain-hate', roots: [
    { id: '9c438113-7fe4-46fd-868a-f73778a377ac', slug: 'hate-lifegain' },
    { id: '596cb67e-4382-4690-b3e4-65eb675a3843', slug: 'hate-lifelink' },
  ] },
  { name: 'lifegain', roots: [
    { id: '4caab3cc-1d60-44fb-a26a-cc833bc67c97', slug: 'lifegain' },
    { id: '72cb9a08-aeff-4928-aed0-56523d308edb', slug: 'lifegain-matters' },
    { id: '33aff104-fb99-4b0f-936a-5296bba57701', slug: 'opponent-lifegain' },
  ] },
  { name: 'token', slugs: [
    'repeatable-creature-tokens', 'repeatable-artifact-tokens', 'repeatable-noncreature-tokens', 'multiple-bodies',
    'creates-bigger-body', 'splits-on-death', 'leaves-body-behind', 'donate-token', 'temporary-token',
    'token-errata', 'creates-token-of-a-card', 'creates-oracle-copy', 'predefined-token', 'enters-in-company',
    'repeatable-treasures', 'repeatable-food', 'repeatable-clues', 'repeatable-maps', 'repeatable-blood',
    'unprinted-token', 'token-doubler', 'token-increaser', 'token-replacer', 'synergy-token',
    'synergy-token-creature', 'tokenfall', 'hate-token', 'out-of-color-token', 'copy-token',
    'young-pyromancer-ability', 'synergy-treasure', 'synergy-food', 'synergy-clue', 'synergy-blood',
    'karnstructs', 'living-weapon',
  ] },
  { name: 'marker', roots: [{ id: '0ff56ea6-7643-42e6-996c-70be5ab2d2a0', slug: 'synergy-sticker' }], slugs: [
    'place-sticker', 'open-attraction', 'synergy-attraction', 'hate-attraction', 'planechase-mechanic',
    'synergy-contraption', 'hate-contraption', 'roll-to-visit', 'un-design',
    'synergy-dungeon', 'take-the-initiative', 'synergy-initiative',
  ] },
  { name: 'suspend', slugs: ['gives-suspend', 'gains-suspend', 'recurring-suspend', 'synergy-suspend', 'hate-suspend'] },
];

// Scryfall keywords used directly where a keyword fully answers the question.
const TOKEN_KEYWORDS = new Set(['living weapon', 'investigate', 'incubate', 'amass', 'for mirrodin!', 'eternalize', 'embalm', 'afterlife', 'mobilize', 'fabricate', 'offspring', 'endure', 'treasure', 'food', 'clue', 'blood', 'map', 'role token', 'populate', 'squad', 'myriad', 'encore', 'job select']);
const COUNTER_KEYWORDS = new Set(['undying', 'persist', 'infect', 'toxic', 'poisonous', 'wither', 'graft', 'modular', 'sunburst', 'fabricate', 'evolve', 'adapt', 'bolster', 'support', 'outlast', 'scavenge', 'unleash', 'monstrosity', 'tribute', 'bloodthirst', 'renown', 'mentor', 'training', 'backup', 'riot', 'devour', 'amass', 'incubate', 'vanishing', 'fading', 'connive', 'proliferate', 'level up', 'cumulative upkeep', 'earthbend', 'endure', 'ravenous', 'suspend', 'blight', 'reinforce']);
const EVASION_KEYWORDS = new Set(['flying', 'trample', 'menace', 'intimidate', 'fear', 'shadow', 'horsemanship']);
const FLEX_KEYWORDS = new Set(['kicker', 'multikicker', 'cycling', 'flashback', 'jump-start', 'evoke', 'escape', 'aftermath', 'unearth', 'dash', 'overload', 'cleave', 'spree', 'entwine', 'escalate', 'bargain', 'rebound', 'investigate', 'convoke', 'delve', 'affinity', 'emerge']);
const FACE_LAYOUTS = new Set(['transform', 'modal_dfc', 'meld', 'reversible', 'double_faced_token']);
const FACE_KEYWORDS = new Set(['transform', 'convert']);
const MARKER_KEYWORDS = new Set(['venture into the dungeon', 'take the initiative']);

export function stripReminder(s = '') {
  let out = '';
  let depth = 0;
  for (const ch of String(s)) {
    if (ch === '(') depth++;
    else if (ch === ')') { if (depth && --depth === 0) out += ' '; }
    else if (!depth) out += ch;
  }
  return out;
}
const escapeRe = (s) => String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// Oracle text with reminder text and the card's own name(s) removed, for word-based rule checks.
export function rulesText(card) {
  let t = stripReminder(cardTexts(card).join('\n'));
  const names = new Set();
  if (card.n) names.add(card.n);
  for (const part of String(card.n || '').split('//')) if (part.trim()) names.add(part.trim());
  for (const f of card.faces || []) if (f.n) names.add(f.n);
  for (const name of [...names].sort((a, b) => b.length - a.length)) {
    if (name.length < 3) continue;
    const esc = escapeRe(name);
    const rx = /^[A-Za-z0-9]/.test(name) && /[A-Za-z0-9]$/.test(name) ? new RegExp(`\\b${esc}\\b`, 'gi') : new RegExp(esc, 'gi');
    t = t.replace(rx, ' ');
  }
  return t;
}

const isLetter = (ch) => {
  const c = ch.charCodeAt(0);
  return (c >= 65 && c <= 90) || (c >= 97 && c <= 122);
};

function hasWord(value, word) {
  const text = String(value || '').toLowerCase();
  const target = String(word || '').toLowerCase();
  if (!target) return false;
  let at = text.indexOf(target);
  while (at >= 0) {
    if ((at === 0 || !isLetter(text[at - 1])) && (at + target.length >= text.length || !isLetter(text[at + target.length]))) return true;
    at = text.indexOf(target, at + 1);
  }
  return false;
}

function symbols(value = '') {
  const out = [];
  const s = String(value);
  for (let i = 0; i < s.length; i++) {
    if (s[i] !== '{') continue;
    const j = s.indexOf('}', i + 1);
    if (j <= i + 1) continue;
    const inner = s.slice(i + 1, j);
    if (!inner.includes('\n')) out.push(inner);
    i = j;
  }
  return out;
}

const isDigits = (s) => s.length > 0 && [...s].every((ch) => ch >= '0' && ch <= '9');

const costValue = (cost = '') => symbols(cost).reduce((n, sym) => {
  const p = sym.trim();
  return n + (isDigits(p) ? Number(p) : p.toUpperCase() === 'X' ? 0 : 1);
}, 0);

export function cardMv(card) {
  if (card.faces?.length) return Math.min(...card.faces.map((f) => costValue(f.m)));
  return Number(card.v) || 0;
}

export function cardTexts(card) {
  if (card.faces?.length) return card.faces.map((f) => f.x || '');
  return [card.x || ''];
}

export function cardType(card) {
  return [card.t || '', ...(card.faces || []).map((f) => f.t || '')].join(' ');
}

const NUM = { a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10 };
const numValue = (w) => NUM[w.toLowerCase()] ?? (Number(w) || 0);

function purePips(syms) {
  const pips = { W: 0, U: 0, B: 0, R: 0, G: 0 };
  for (const sym of syms) {
    const parts = sym.split('/').map((p) => p.trim().toUpperCase());
    if (parts.length === 1 && COLORS.includes(parts[0])) pips[parts[0]]++;
  }
  return pips;
}

export function maxPips(card) {
  let max = 0;
  const costs = card.faces?.length ? card.faces.map((f) => f.m || '') : [card.m || ''];
  for (const cost of costs) max = Math.max(max, ...Object.values(purePips(symbols(cost))));
  for (const raw of cardTexts(card)) {
    const text = stripReminder(raw);
    let run = [];
    const flush = () => {
      if (run.length >= 2) max = Math.max(max, ...Object.values(purePips(run)));
      run = [];
    };
    let i = 0;
    while (i < text.length) {
      if (text[i] === '{') {
        const j = text.indexOf('}', i + 1);
        if (j > i + 1) {
          const inner = text.slice(i + 1, j);
          if (!inner.includes('\n')) { run.push(inner); i = j + 1; continue; }
        }
        flush();
        i++;
        continue;
      }
      if (text[i].trim() === '') { i++; continue; }
      flush();
      i++;
    }
    flush();
  }
  return max;
}

function drawInfo(card) {
  const text = stripReminder(cardTexts(card).join('\n'));
  const lines = text.split('\n');
  const num = '(a|an|one|two|three|four|five|six|seven|eight|nine|ten|\\d+)';
  const drawRe = new RegExp(`\\bdraws?\\s+${num}\\s+cards?\\b`, 'gi');
  const discardRe = new RegExp(`\\bdiscards?\\s+${num}\\s+cards?\\b`, 'gi');
  const variableDraw = /\bdraws?\s+(?:cards?\s+equal to|that many cards?|(?:a number of cards equal to|half x cards?|x cards?))\b|\bdraws?\b[^.;\n]{0,40}\bfor each\b/i;
  const variableDiscard = /\bdiscards?\s+(?:cards?\s+equal to|that many cards?|(?:half x cards?|x cards?))\b|\bdiscards?\b[^.;\n]{0,40}\bfor each\b/i;
  const cappedDraw = new RegExp(`\\bdiscards?\\s+up to\\s+${num}\\s+cards?[\\s\\S]{0,120}\\bdraws?\\s+that many cards?`, 'i');
  const pileDraw = /\b(?:reveals?|looks? at) the top ([a-z]+|\d+) cards?\b[\s\S]*\bseparat(?:es|e)\b[\s\S]*\bpiles?\b[\s\S]*\bput one pile\b[\s\S]*\binto your hand\b/i;
  const putBack = new RegExp(`\\bputs?\\s+${num}\\s+cards?\\s+from\\s+your\\s+hand\\b[^.;\n]*\\b(?:on top of|into) your library\\b`, 'gi');
  const drawEffectSentence = (sentences, i) => {
    let sentence = sentences[i];
    if (i + 1 < sentences.length && /^\s*(?:then\b|if you do\b|that player\b)/i.test(sentences[i + 1]) && /\bdiscards?\b/i.test(sentences[i + 1])) {
      sentence += ` ${sentences[i + 1]}`;
    }
    return sentence;
  };
  // Discard costs paid elsewhere on the card still reduce the net hand gain.
  let costDiscards = 0;
  for (const line of lines) {
    if (!/\badditional cost\b/i.test(line)) continue;
    for (const m of line.matchAll(discardRe)) costDiscards += numValue(m[1]);
  }
  let maxLineNet = 0;
  let unboundedDraw = false;
  for (const line of lines) {
    const pile = line.match(pileDraw);
    if (pile) {
      const draws = Math.ceil(numValue(pile[1]) / 2);
      maxLineNet = Math.max(maxLineNet, draws);
    }
    const sentences = line.split(/(?<=\.)\s+/);
    for (let i = 0; i < sentences.length; i++) {
      const sentence = drawEffectSentence(sentences, i);
      let draws = 0;
      for (const m of sentence.matchAll(drawRe)) draws += numValue(m[1]);
      const capped = sentence.match(cappedDraw);
      if (capped) draws = Math.max(draws, numValue(capped[1]));
      const variable = !capped && variableDraw.test(sentence);
      const variableOut = !capped && variableDiscard.test(sentence);
      if (variable && !variableOut) {
        unboundedDraw = true;
        draws = Math.max(draws, 3);
      }
      if (!draws) continue;
      let discards = 0;
      for (const m of sentence.matchAll(discardRe)) discards += numValue(m[1]);
      if (variableOut) discards = Math.max(discards, variable ? draws : 3);
      for (const m of sentence.matchAll(putBack)) discards += numValue(m[1]);
      maxLineNet = Math.max(maxLineNet, draws - discards);
    }
  }
  let maxNet = unboundedDraw ? 3 : Math.max(0, maxLineNet - costDiscards);
  let engine = false;
  // A modal spell that may repeat a mode can multiply its draw mode.
  if (/\bchoose the same mode more than once\b/i.test(text)) {
    const choose = text.match(new RegExp(`\\bchoose\\s+(?:up to\\s+)?${num}\\b`, 'i'));
    if (choose && maxLineNet > 0) maxNet = Math.max(maxNet, numValue(choose[1]) * maxLineNet - costDiscards);
  }
  for (const line of lines) {
    if (/\breveal the top card of (?:your|their|target player's) library and put that card into (?:your|their) hand\b/i.test(line)) engine = true;
    if (!/\bdraw a card\b/i.test(line)) continue;
    if (/\bdiscards?\b/i.test(line)) continue; // looting and rummaging are fine
    if (/\bdraws?\s+an additional card\b/i.test(line)) engine = true;
    if (/\bwhenever\b[^,]*,[^]*\bdraw a card\b/i.test(line)) engine = true;
    if (/\bat the beginning of\b[^,]*,[^]*\bdraw a card\b/i.test(line)) engine = true;
    const colon = line.indexOf(':');
    if (colon >= 0 && /\bdraw a card\b/i.test(line.slice(colon + 1))) {
      const cost = line.slice(0, colon);
      const esc = String(card.n || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const selfRemoved = new RegExp(`(?:sacrifice|exile)\\s+(?:this\\b|~\\b|${esc}\\b)`, 'i').test(cost);
      if (!selfRemoved) engine = true;
    }
  }
  return { maxNet, engine };
}

// A card searches or shuffles only when its effect actually instructs it; trigger conditions,
// prevention and replacement effects that merely mention searching/shuffling are inert.
function activeSearchShuffle(text) {
  let t = String(text)
    .replace(/\b(?:can'?t|cannot|couldn'?t|doesn'?t|don'?t|won'?t|never)\s+(?:search|shuffle)\b[^.;\n]*/gi, ' ')
    .replace(/\bif\b[^.;\n]{0,80}?\bwould\s+(?:search|shuffle)\b[^.;\n]*/gi, ' ');
  t = t.replace(/\b(?:whenever|when)\s+[^.;\n]{0,80}?\b(?:search(?:es)?|shuffles?)\b[^,.;\n]*,/gi, ' ');
  return /\b(?:search(?:es|ing)?|shuffles?|shuffling)\b/i.test(t);
}

// Direct land destruction: names a land on the battlefield as what it destroys, exiles or sacrifices.
function directLandDestruction(text) {
  const landObj = '(?:lands?(?!\\s+cards?\\b)|plains|islands?|swamps?|mountains?|forests?)';
  const fillers = '(?:(?:a|an|the|all|target|another|each|any number of|up to \\w+|one|two|three|four|five|six|seven|eight|nine|ten|\\d+|basic|nonbasic|legendary|snow|colorless|tapped|untapped|artifact|artifacts|creature|creatures|enchantment|enchantments|permanent|permanents|or|and|and/or)\\s*,?\\s*)*?';
  const before = new RegExp(`\\b(?:destroy(?:s|ed|ing)?|exile(?:s|ed|ing)?|sacrific(?:e|es|ed|ing))\\s+${fillers}${landObj}\\b`, 'i');
  if (before.test(text)) return true;
  // e.g. Balance: "lands ... then sacrifices the rest".
  return /\blands?\b[^.;\n]{0,160}?\bsacrific(?:e|es|ed|ing)\s+(?:the rest|them|it)\b/i.test(text);
}

export function classify(card, signals = null) {
  const flags = [];
  const seen = new Set();
  const add = (id, rule, label, reason) => {
    if (!seen.has(id)) { seen.add(id); flags.push({ id, rule, label, ...(reason ? { reason } : {}) }); }
  };
  const warnings = [];
  const warned = new Set();
  const warn = (id, label) => {
    if (!warned.has(id)) { warned.add(id); warnings.push({ id, label }); }
  };

  const text = stripReminder(cardTexts(card).join('\n'));
  const plain = rulesText(card);
  const type = cardType(card).toLowerCase();
  const kw = (card.k || []).map((k) => String(k).toLowerCase());
  const kset = new Set(kw);
  const hasKw = (...words) => words.some((w) => kset.has(w));
  const hasSig = (...names) => signals !== null && names.some((n) => signals.includes(n));
  // Role/theme signals keep the old OR-with-regex behavior while stats remain descriptive.
  const bySignal = (names, regexFallback) => hasSig(...names) || regexFallback();
  const layout = (card.l || '').toLowerCase();
  const isCreatureType = hasWord(type, 'creature');

  // §1: no accessories. Only cards that create or need something listed are out; mentions are warned.
  const tokenText = /\btokens?\b/i.test(plain.replace(/\bnon-?tokens?\b/gi, ''));
  // Gift a tapped Fish/Treasure/Food creates a token via reminder text, which is stripped from plain.
  const giftToken = /\bgift\b[^.;\n]{0,30}\b(?:fish|treasure|food)\b/i.test(plain);
  const tokenGen = kw.some((k) => TOKEN_KEYWORDS.has(k)) || giftToken
    || /\bcreates?\b[^.;\n]{0,160}\btokens?\b/i.test(plain)
    || /\btokens?\b[^.;\n]{0,80}\bonto the battlefield\b/i.test(plain)
    || /\bsquirrellink\b/i.test(plain);
  if (tokenGen) add('r1-token', '§1', 'creates tokens', 'token-gen');
  else if (tokenText || hasSig('token')) warn('mentions-tokens', 'Mentions tokens');
  // Counter nouns ("put a stun counter on"), not counterspell verbs ("counter target spell", "can't be countered").
  const withoutCounterspells = plain
    .replace(/\bcounter\b(?=\s+(?:spells?|ability|abilities)\b|\s+(?:target|that|this|all|up to|any|each|another|one|two|three|\d+|a|an|the)\b[\s\S]{0,100}?\b(?:spells?|ability|abilities)\b)/gi, ' ')
    .replace(/\bcounter\s+it\b/gi, ' ');
  const counterTriggerRef = /\b(?:whenever|when|if)\s+(?:a player|an opponent|you|a creature|a permanent|one or more)\s+(?:put|puts|putting|get|gets|getting|gain|gains)\b[^.;\n]{0,60}(?:\bcounters?|\{E\})/i.test(withoutCounterspells);
  const counterText = /\bcounter(?:s)?\b/i.test(withoutCounterspells);
  const counterGenText = !counterTriggerRef && (
    /\bput(?:s|ting)?\b[^.;\n]{0,80}\bcounter/i.test(withoutCounterspells) ||
    /\benter(?:s)?\b[^.;\n]{0,60}\bwith\b[^.;\n]{0,40}\bcounter/i.test(withoutCounterspells) ||
    /\bgives?\b[^.;\n]{0,50}\bcounter/i.test(withoutCounterspells) ||
    /\bdistributes?\b[^.;\n]{0,80}\bcounter/i.test(withoutCounterspells) ||
    /\bgets?\b[^.;\n]{0,40}\bcounter/i.test(withoutCounterspells)
  );
  const counterGen = hasSig('counter-gen') || kw.some((k) => COUNTER_KEYWORDS.has(k)) || counterGenText;
  if (counterGen) add('r1-counter', '§1', 'uses counters', 'counter-gen');
  else if (hasSig('counter') || counterText) warn('mentions-counters', 'Mentions counters');
  const energyGen = !counterTriggerRef && /\bget(?:s)?\b[^.;\n]{0,40}\{E\}/i.test(withoutCounterspells);
  if (energyGen) add('r1-energy', '§1', 'uses energy', 'counter-gen');
  else if (hasSig('energy') || /\{E\}/i.test(withoutCounterspells)) warn('mentions-energy', 'Mentions energy');
  const poisonGen = hasKw('infect', 'toxic', 'poisonous') || (!counterTriggerRef && /\bgets?\b[^.;\n]{0,40}\bpoison counters?/i.test(withoutCounterspells));
  if (poisonGen) add('r1-poison', '§1', 'uses poison', 'counter-gen');
  else if (hasSig('poison') || /\bpoison\b/i.test(plain)) warn('mentions-poison', 'Mentions poison');
  const suspendGen = hasKw('suspend') || /\bsuspend\s+[x\d]|\bgains?\s+suspend\b/i.test(plain);
  if (suspendGen) add('r1-suspend', '§1', 'uses suspend', 'counter-gen');
  else if (hasSig('suspend')) warn('mentions-suspend', 'Mentions suspend');
  const diceGen = hasSig('dice') || /\broll(?:s|ed|ing)?\s+(?:a\s+)?d(?:ie|\d+)|\bflip(?:s|ped|ping)?\s+a\s+coin\b/i.test(plain);
  if (diceGen) add('r1-dice', '§1', 'flips coins or rolls dice', 'other');
  else if (/\b(?:dice|coins?)\b/i.test(plain)) warn('mentions-dice', 'Mentions dice or coins');
  const markerType = ['attraction', 'contraption', 'plane', 'scheme', 'vanguard', 'phenomenon'].some((w) => hasWord(type, w));
  if (markerType || kw.some((k) => MARKER_KEYWORDS.has(k)) || hasSig('marker')) add('r1-marker', '§1', 'needs a marker or extra component', markerType ? 'type' : 'other');
  else if (/\b(?:dungeons?|initiative|attractions?|contraptions?|planechase|stickers?|emblems?)\b/i.test(plain)) warn('mentions-markers', 'Mentions markers');
  const excludedTypeCard = ['planeswalker', 'saga', 'battle'].some((w) => hasWord(type, w));
  if (excludedTypeCard) add('r1-type', '§1', 'is an excluded card type', 'type');
  else if (/\bplaneswalker/i.test(plain) || /\bsagas?\b/i.test(plain) || /\bbattle\b(?!\s*cry\b)/i.test(plain)) {
    warn('mentions-excluded-type', 'Mentions excluded card type');
  }

  // §1: no sleeves or substitute cards, so double-faced and meld cards are out; face-down and flip cards are fine.
  const faceCard = FACE_LAYOUTS.has(layout) || kw.some((k) => FACE_KEYWORDS.has(k));
  if (faceCard) add('r1-face', '§1', 'double-faced or meld card needs sleeves or substitute cards', 'type');
  else if (/\b(?:transform(?:s|ed|ing)?|meld(?:s|ed|ing)?|convert(?:s|ed|ing)?)\b/i.test(plain)) warn('mentions-face', 'Mentions transform or meld');

  // §2: the shared library never searches or shuffles. Looking, revealing, reordering, and putting cards on top, bottom, or any position are fine.
  const cyclingVariant = kw.some((k) => k.endsWith('cycling') && k !== 'cycling');
  if (cyclingVariant || activeSearchShuffle(plain)) add('r2-shuffle', '§2', 'searches or shuffles a library');

  // §3: only direct land destruction is out; other land effects are fine, and land-card references warn.
  if (directLandDestruction(plain)) add('r3-land', '§3', 'directly destroys, exiles or sacrifices a land');
  if (/\bland cards?\b|\blands?\b[^.;\n]{0,60}\b(?:graveyards?|librar(?:y|ies)|exile[ds]?|hands?)\b/i.test(plain)) warn('land-zone', 'Land card outside battlefield');

  // Format construction: no land cards in the library, station mana caps colored pips.
  if (hasWord(type, 'land')) add('setup-land', 'Setup', 'land in the library');
  const pips = maxPips(card);
  if (pips >= 4) add('setup-pips', 'Setup', `requires ${pips} pips of one color`);

  // Descriptive stats (not pass/fail).
  const draw = drawInfo(card);
  const draw2 = draw.maxNet >= 2;
  const drawEngine = hasSig('engine') || draw.engine;

  const roles = new Set();
  if (bySignal(['sweeper'], () => /\bdestroy all\b|\bexile all\b|\breturn all creatures\b|\bdeals? \d+ damage to each (?:other )?creature\b|\beach player sacrifices a creature\b/i.test(text))) roles.add('sweeper');
  if (bySignal(['counterspell'], () => /\bcounter target\b[^.;\n]{0,40}\bspell\b/i.test(text))) roles.add('counterspell');
  if (bySignal(['removal'], () => /\bdestroy target\b|\bexile target (?:creature|permanent|nonland|artifact|enchantment|attacking|blocking|spell)|\bdeals? (?:\d+|x) damage to (?:target creature|any target|target attacking|target blocking|target planeswalker)|\bdeals? damage equal to [^.;\n]{0,40}\bpower\b|\btarget creature gets -\d|\bfights? (?:target|another|up to)\b|\bsacrifices? a creature\b|\benchant creature\b[^.;\n]{0,80}(?:can't attack|can't block|doesn't untap)/i.test(text))) roles.add('removal');
  if (bySignal(['theft'], () => /\bgain control of target\b/i.test(text))) roles.add('theft');
  if (bySignal(['reanimate'], () => /\breturn target creature card from\b[^.;\n]{0,80}\bgraveyard to the battlefield\b/i.test(text))) roles.add('reanimate');
  if (bySignal(['discard'], () => /\b(?:target player|each opponent|that player|defending player)\s+discards?\b|\beach player discards?\b/i.test(text))) roles.add('discard');
  if (bySignal(['cantrip'], () => draw.maxNet === 1 && !drawEngine)) roles.add('cantrip');
  if (draw2) roles.add('draw2');
  if (drawEngine) roles.add('engine');
  if (/scry|surveil|look at the top|reveal the top|draw a card|discard a card/i.test(text)) roles.add('selection');
  if (bySignal(['trick'], () => /\b(?:gets? \+|target creature gains|creatures you control get \+)\b/i.test(text) && /\binstant\b/i.test(type))) roles.add('trick');
  if (kw.some((k) => EVASION_KEYWORDS.has(k)) || hasSig('evasion') || /\bcan't be blocked\b/i.test(text)) roles.add('evasion');
  if (bySignal(['anthem'], () => /\bcreatures you control get \+/i.test(text))) roles.add('anthem');
  const isModal = bySignal(['modal'], () => /•|\bchoose (?:one|two|three|one or more|one or both|any number)\b[^\n]*—/i.test(text));
  if (isModal) roles.add('modal');
  const flex = isModal || kw.some((k) => FLEX_KEYWORDS.has(k)) || /\b(?:kicker|multikicker|cycling|flashback|jump-start|evoke|escape|aftermath|unearth|dash|overload|cleave|spree|entwine|escalate|bargain|rebound|investigate|convoke|delve|affinity|emerge)\b/i.test(text) || ['split', 'aftermath'].includes(layout);
  if (flex) roles.add('flex');
  if (VERSATILE_ROLES.filter((r) => roles.has(r)).length >= 2) roles.add('multirole');
  return {
    id: card.o,
    name: card.n,
    mv: cardMv(card),
    pips,
    flags,
    warnings,
    roles: [...roles],
    modal: isModal,
    flex,
    drawNet: draw.maxNet,
    engine: drawEngine,
  };
}

// Descriptive theme coverage on the stats page: per theme, enablers vs specific/generic answers.
export const THEMES = [
  { key: 'artifact', label: 'artifact', generic: true },
  { key: 'enchantment', label: 'enchantment', generic: true },
  { key: 'graveyard', label: 'graveyard', generic: false },
  { key: 'reanimate', label: 'reanimate', generic: false },
  { key: 'lifegain', label: 'lifegain', generic: false },
  { key: 'burn', label: 'burn', generic: false },
  { key: 'flying', label: 'flying', generic: true },
  { key: 'draw', label: 'draw', generic: false },
  { key: 'mill', label: 'mill', generic: false },
  { key: 'discard', label: 'discard', generic: false },
  { key: 'theft', label: 'theft', generic: false },
  { key: 'sacrifice', label: 'sacrifice', generic: false },
  { key: 'blink', label: 'blink', generic: false },
  { key: 'spellslinger', label: 'spellslinger', generic: false },
];

export function themeTags(card, signals = null) {
  const text = stripReminder(cardTexts(card).join('\n'));
  const plain = rulesText(card);
  const type = cardType(card).toLowerCase();
  const kw = (card.k || []).map((k) => String(k).toLowerCase());
  const kset = new Set(kw);
  const hasSig = (...names) => signals !== null && names.some((n) => signals.includes(n));
  const tagOnly = (names, regexFallback) => (signals !== null ? hasSig(...names) : regexFallback());
  const allText = `${text}\n${kw.join(' ')}`;
  const tags = new Set();

  // Answers first, so hate cards never double as enablers.
  const gyHate = tagOnly(['graveyard-hate'], () => /\bexile all graveyards\b|\bexile (?:all cards from )?(?:target player's|each opponent's) graveyard\b|\bexile target card from a graveyard\b/i.test(text));
  const lifeHate = tagOnly(['lifegain-hate'], () => /\bwould gain life\b|\bcan'?t gain life\b|\bcan'?t cause\b[^.;\n]{0,40}\bgain life\b/i.test(text));
  if (gyHate) { tags.add('graveyard-specific'); tags.add('reanimate-specific'); }
  if (lifeHate) tags.add('lifegain-specific');

  const dual = /\b(?:destroy|exile)\b[^.;\n]{0,70}\b(?:noncreature )?artifact or (?:noncreature )?enchantment\b|\b(?:destroy|exile)\b[^.;\n]{0,70}\b(?:noncreature )?enchantment or (?:noncreature )?artifact\b/i.test(text);
  const artifactSpecific = /\bdestroy target (?:noncreature )?artifact\b|\bexile (?:up to one |another )?target (?:creature or artifact|artifact or creature)\b|\bdestroy target colorless nonland permanent\b|\bdeals? \d+ damage to target artifact\b/i.test(text);
  const enchantmentSpecific = /\bdestroy target enchantment\b/i.test(text);
  const universal = /\b(?:destroy|exile|return)\b[^.;\n]{0,90}\bnonland permanent\b/i.test(text) && !/\bcolorless nonland permanent\b/i.test(text);
  const nonlandAnswer = tagOnly(['nonland-answer'], () => universal);
  const artifactAnswer = tagOnly(['artifact-answer'], () => dual || artifactSpecific);
  const enchantmentAnswer = tagOnly(['enchantment-answer'], () => dual || enchantmentSpecific);
  if (nonlandAnswer) { tags.add('artifact-generic'); tags.add('enchantment-generic'); }
  if (artifactAnswer && !nonlandAnswer) tags.add('artifact-specific');
  if (enchantmentAnswer && !nonlandAnswer) tags.add('enchantment-specific');

  const flyingSpecific = kset.has('reach') || /\breach\b/i.test(allText) || hasSig('flying-answer');
  const creatureAnswer = tagOnly(['creature-answer'], () => /\b(?:destroy|exile) target creature\b|\bdeals? \d+ damage to (?:target creature|any target)\b/i.test(text));
  if (flyingSpecific) tags.add('flying-specific');
  else if (creatureAnswer) tags.add('flying-generic');

  if (/\bartifact\b/.test(type) || tagOnly(['artifact-enabler'], () => /\b(?:counts? of|number of|for each) artifacts?\b/i.test(text))) tags.add('artifact-enabler');
  if (/\benchantment\b/.test(type) || tagOnly(['enchantment-enabler'], () => /\b(?:counts? of|number of|for each) enchantments?\b/i.test(text))) tags.add('enchantment-enabler');
  if (!gyHate && tagOnly(['gy-enabler'], () => /\bgraveyards?\b/i.test(text))) tags.add('graveyard-enabler');
  if (!lifeHate && tagOnly(['lifegain'], () => /\bgains?\b[^.;\n]{0,30}\blife\b|\bgain life\b|\blifelink\b/i.test(allText))) tags.add('lifegain-enabler');
  if (/\bcreature\b/.test(type) && (kset.has('flying') || /\bflying\b/i.test(allText))) tags.add('flying-enabler');
  const draw = drawInfo(card);
  if (draw.maxNet >= 1 || draw.engine || hasSig('draw-enabler')) tags.add('draw-enabler');
  if (tagOnly(['draw-answer'], () => /\bcan'?t draw\b|\bdraw no more than one card\b|\bcan'?t draw more than one\b/i.test(text))) tags.add('draw-specific');
  if (tagOnly(['mill-enabler'], () => /\bmills?\b|\bputs? the top [\w-]+ cards? of (?:your|their|target player's|each player's) library into (?:your|their|its owner's)? graveyard\b/i.test(text))) tags.add('mill-enabler');
  if (tagOnly(['reanimate'], () => /\breturn (?:target|up to \w+|all) [^.\n]{0,80}\bfrom (?:your|a|their|all) graveyards? to the battlefield\b/i.test(text))) tags.add('reanimate-enabler');
  if (tagOnly(['burn-enabler'], () => /\bdeals? \d+ damage to (?:any target|target player|each opponent|target creature or player)\b|\bloses? \d+ life\b|\beach opponent loses\b/i.test(text))) tags.add('burn-enabler');
  if (tagOnly(['spellslinger-enabler'], () => /\binstant (?:or|and) sorcery\b/i.test(text))) tags.add('spellslinger-enabler');
  if (tagOnly(['discard'], () => /\b(?:target player|each opponent|that player|defending player)\s+discards?\b|\beach player discards?\b/i.test(text))) tags.add('discard-enabler');
  if (tagOnly(['theft'], () => /\bgain control of target\b/i.test(text))) tags.add('theft-enabler');
  if (tagOnly(['sacrifice'], () => /\bsacrifices?\s+(?:a|an|another|any number|two|three)\b|\bwhenever\b[^.;\n]{0,60}\bsacrifice\b/i.test(text))) tags.add('sacrifice-enabler');
  if (tagOnly(['blink'], () => /\bexile\b[^.;\n]{0,90}\breturn\b[^.;\n]{0,60}\bbattlefield\b/i.test(text))) tags.add('blink-enabler');

  return tags;
}
