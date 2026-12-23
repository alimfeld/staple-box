// Hard rules, unambiguous principles, and descriptive stats for the Staple Box.

export const COLORS = ['W', 'U', 'B', 'R', 'G'];
export const PAIRS = ['WU', 'UB', 'BR', 'RG', 'GW', 'WB', 'UR', 'BG', 'RW', 'GU'];
// Functional roles counted by the 1–5 versatility heuristic.
export const VERSATILE_ROLES = ['removal', 'sweeper', 'counterspell', 'draw2', 'cantrip', 'selection', 'engine', 'trick', 'evasion', 'anthem', 'theft', 'reanimate', 'discard'];

// Advisory Scryfall Oracle Tag roots (stable UUIDs; slugs may drift). Expanded through the tag hierarchy in refresh.
export const ORACLE_TAG_CHECKS = [
  { id: '03b17ebf-f5d3-4063-bfd4-1ae156a16a8f', slug: 'extra-turn', rule: 'P2', label: 'grants extra turns' },
  { id: '333eca4b-cd56-41b5-b250-b3a711e501c1', slug: 'burst-draw', rule: 'P3', label: 'can draw 3+ cards at once' },
  { id: 'c768d2ec-3264-4a90-a98f-bea8467857d3', slug: 'tutor', rule: 'R4', label: 'searches a library' },
  { id: '5de06c91-5a7b-42ab-8f55-9d1fbb68cfa7', slug: 'dice-roll', rule: 'R1', label: 'rolls dice' },
  { id: '4a498561-a13c-4c55-ab24-28a2f6b99e85', slug: 'poison-mechanics', rule: 'R1', label: 'uses poison counters' },
  { id: '79a091cf-7720-47ca-93ef-5265659ed013', slug: 'face-up-face-down-effects', rule: 'R2', label: 'turns cards face down or over' },
  { id: '5f1260dd-e1dc-435a-a9ff-ce7172b7a5cd', slug: 'mana-producer', rule: 'R5', label: 'produces mana' },
  { id: '8c0894c6-7275-4ea9-afbb-fe621e588b5b', slug: 'copy', rule: 'R3', label: 'copies a card or spell' },
];

// Narrow functional oracle tags used as an extra near-duplicate signal (exact tag IDs, no hierarchy expansion).
// Broad tags (sweeper, burn-any, removal-exile, counterspell-soft, spot-removal) are too noisy to cluster on.
export const FUNCTIONAL_TAG_FAMILIES = [
  { id: 'd4c5578c-e9a9-41b5-beb3-0fbcd4068094', slug: 'banish' },
  { id: '5f7cc6f6-d0f8-412d-8ba1-1d0e9aaceaf8', slug: 'pacifism' },
  { id: '5c75484f-369a-4021-808b-ebf854d1269a', slug: 'disenchant-naturalize' },
  { id: 'fcbd585a-d194-4d06-bdbb-5880be549c8e', slug: 'giant-growth' },
];

// Scryfall Tagger oracle tag roots grouped into signals for classify()/themeTags().
// Roots expand through the tag hierarchy in refresh. Keywords are checked first, then these
// signals, then the regex fallbacks in classify().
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
  { name: 'burst', roots: [{ id: '333eca4b-cd56-41b5-b250-b3a711e501c1', slug: 'burst-draw' }] },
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
  ] },
  { name: 'energy', roots: [
    { id: 'eeee4e98-b0c7-40ed-8d6d-5ebb2958ac15', slug: 'energy-generator' },
    { id: '7ca2733e-747f-4471-a8b5-530409d67dcd', slug: 'energy-increaser' },
    { id: '0c50f595-a5c0-4e71-b90c-ea45298907af', slug: 'counter-fuel-energy' },
  ] },
  { name: 'dice', roots: [
    { id: '5de06c91-5a7b-42ab-8f55-9d1fbb68cfa7', slug: 'dice-roll' },
    { id: '286edc99-2b19-4a90-8c82-12a6c32f180d', slug: 'coin-flip' },
  ] },
  { name: 'poison', roots: [{ id: '4a498561-a13c-4c55-ab24-28a2f6b99e85', slug: 'poison-mechanics' }] },
  { name: 'extra-turn', roots: [{ id: '03b17ebf-f5d3-4063-bfd4-1ae156a16a8f', slug: 'extra-turn' }] },
  { name: 'face', roots: [{ id: '79a091cf-7720-47ca-93ef-5265659ed013', slug: 'face-up-face-down-effects' }] },
  { name: 'search', roots: [
    { id: 'c768d2ec-3264-4a90-a98f-bea8467857d3', slug: 'tutor' },
    { id: '2985debe-a8e9-490b-87ba-56a673d87bda', slug: 'force-shuffle' },
  ] },
  { name: 'top', roots: [{ id: 'f2486826-9b36-4aba-88bb-c2482e72f9ec', slug: 'library-manipulation' }] },
  { name: 'cascade', roots: [
    { id: 'a9e54ad1-076b-4a02-ad34-4e520ef95248', slug: 'gives-cascade' },
    { id: '4197aed6-97bc-4a55-be39-09c29ce79b26', slug: 'gains-cascade' },
    { id: '9b942e73-cdc5-4a54-96fb-09973b0dd56d', slug: 'synergy-cascade' },
  ] },
  { name: 'mana', roots: [
    { id: '5f1260dd-e1dc-435a-a9ff-ce7172b7a5cd', slug: 'mana-producer' },
    { id: 'e6ca4e8a-7261-4e96-afb0-9b07777b2481', slug: 'ritual' },
  ] },
  { name: 'landplay', roots: [
    { id: '88e643b3-9fd4-4f46-9f36-cb1a72a7bc3c', slug: 'extra-land' },
  ] },
  { name: 'station', roots: [
    { id: 'd2a563f5-66f7-442c-91cd-3e8b6c0fc0c5', slug: 'removal-land' },
    { id: '0b3dc294-4a73-4fe6-b2b6-f1560df64e82', slug: 'untapper-land' },
    { id: '73a27d8b-e267-47dc-887c-8f9a2a2f3e1e', slug: 'tapper-land' },
    { id: 'b22df5c9-4679-42aa-838f-5f0b69609041', slug: 'animate-land' },
    { id: '23ac6310-39a5-484f-a6d4-9551169837e8', slug: 'rescue-land' },
    { id: '917ab124-2cfb-46a1-9b63-b893bc9718c3', slug: 'rescue-permanent' },
    { id: 'cd9220c5-c4bc-4f31-857b-260dc6571cb1', slug: 'sacrifice-outlet-land' },
    { id: '2635e17c-0f04-4dcd-80f6-1cdf633ba86b', slug: 'sacrifice-cost-land' },
    { id: 'a00b79bd-b890-4279-a3b5-0c744772f7e9', slug: 'flicker-land' },
    { id: 'e4ec0dc1-8826-430b-bf77-9ca518d1ba19', slug: 'freeze-land' },
    { id: '846fe0d4-cb48-49db-b87c-73ae97bad3e9', slug: 'lockdown-land' },
    { id: '6e3b4cc6-a9f7-484f-be72-04eee8237db2', slug: 'theft-land' },
    { id: '534622f1-3350-457e-b20e-bb39e25370d0', slug: 'copy-land' },
    { id: 'cd12a44c-1aee-4ece-b8ea-3eb118ef0230', slug: 'mass-land-denial' },
  ] },
  { name: 'tax', roots: [
    { id: 'ba520586-7a1b-43bb-86ea-847385a9654a', slug: 'cost-increaser' },
    { id: 'ad4c8156-1a70-4da1-93b6-f59ddd86be8c', slug: 'cast-tax' },
  ] },
  { name: 'clone', roots: [
    { id: '8873d737-51bf-416b-8124-9db521e00541', slug: 'clone' },
    { id: '7a6f7b6d-45b1-423f-97a7-4d083ea47ea0', slug: 'copy-creature' },
    { id: '22009eba-4c66-4c7b-9d7f-accb19f7f099', slug: 'copy-nonland' },
    { id: '2b357c24-a179-4322-8e81-17691874888f', slug: 'shapesharing' },
  ] },
  { name: 'phasing', roots: [{ id: '27f2eb0a-135c-4e53-81a5-29149a2b74b6', slug: 'phasing' }] },
  { name: 'graveyard-hate', roots: [
    { id: '486b89e1-bd1c-4cbc-8aaf-5e9249478650', slug: 'hate-graveyard' },
    { id: '68c31261-51e7-4120-b23a-ba900e9a5bb0', slug: 'single-minded-graveyard-hate' },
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
];

// Scryfall keywords used directly where a keyword fully answers the question.
const TOKEN_KEYWORDS = new Set(['living weapon', 'investigate', 'incubate', 'amass', 'for mirrodin!', 'eternalize', 'embalm', 'afterlife', 'mobilize']);
const COUNTER_KEYWORDS = new Set(['undying', 'persist', 'infect', 'toxic', 'poisonous', 'wither', 'graft', 'modular', 'sunburst', 'fabricate', 'evolve', 'adapt', 'bolster', 'support', 'outlast', 'scavenge', 'unleash', 'monstrosity', 'tribute', 'bloodthirst', 'renown', 'mentor', 'training', 'backup', 'riot', 'devour', 'amass', 'incubate', 'vanishing', 'fading', 'connive', 'proliferate']);
const EVASION_KEYWORDS = new Set(['flying', 'trample', 'menace', 'intimidate', 'fear', 'shadow', 'horsemanship']);
const FLEX_KEYWORDS = new Set(['kicker', 'multikicker', 'cycling', 'flashback', 'jump-start', 'evoke', 'escape', 'aftermath', 'unearth', 'dash', 'overload', 'cleave', 'spree', 'entwine', 'escalate', 'bargain', 'rebound', 'investigate', 'convoke', 'delve', 'affinity', 'emerge']);
// Choice mechanics that add an option to the 1–5 Options rating (distinct keywords; cycling variants count once).
const OPTION_KEYWORDS = /\b(?:kicker|multikicker|flashback|jump-start|evoke|escape|unearth|dash|overload|cleave|spree|entwine|escalate|bargain|bestow|plot|suspend|madness|retrace|buyback|rebound|investigate|channel|aftermath|\w*cycling)\b/gi;
const FACE_LAYOUTS = new Set(['transform', 'modal_dfc', 'meld', 'flip', 'reversible', 'double_faced_token']);
const FACE_KEYWORDS = new Set(['morph', 'megamorph', 'manifest', 'manifest dread', 'disguise', 'cloak', 'foretell', 'transform']);

export const stripReminder = (s = '') => s.replace(/\([^()]*\)/g, ' ').replace(/\([^()]*\)/g, ' ');
const escapeRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const costValue = (cost = '') => (cost.match(/\{[^}]+\}/g) || []).reduce((n, sym) => {
  const p = sym.slice(1, -1);
  const d = p.match(/^\d+$/);
  return n + (d ? +d[0] : p.toUpperCase() === 'X' ? 0 : 1);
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

// Exact oracle-text signature for near-duplicate clustering: reminder text and self-references
// are ignored; numbers, clause order, keywords, and creature stats are kept as printed.
export function effectSignature(card) {
  const names = [card.n, ...(card.faces || []).map((f) => f.n)].filter(Boolean);
  const texts = cardTexts(card).map((raw) => {
    let text = stripReminder(raw).toLowerCase();
    for (const name of names) text = text.replace(new RegExp(escapeRe(name.toLowerCase()), 'g'), '~');
    text = text.replace(/\bthis (?:creature|enchantment|artifact|permanent|spell|land|card)\b/g, '~');
    return text.replace(/\s+/g, ' ').trim();
  });
  const keywords = (card.k || []).map((k) => String(k).toLowerCase()).sort().join(',');
  const type = cardType(card).toLowerCase();
  const pt = /\bcreature\b/.test(type) ? `${card.p || ''}/${card.u || ''}` : '';
  return [texts.join('|'), keywords, pt].join(';');
}

// Clusters of functionally near-duplicate cards: same color identity and card class
// (creature/land/spell), equal mana value, and matching exact oracle text or a pinned functional tag family.
export function nearDuplicateClusters(cards, functionalTags = {}) {
  const colorIdentity = (card) => [...new Set(card.i?.length ? card.i : (card.c || []))].filter((c) => COLORS.includes(c)).sort().join('');
  const cardClass = (card) => {
    const type = cardType(card).toLowerCase();
    return /\bcreature\b/.test(type) ? 'creature' : /\bland\b/.test(type) ? 'land' : 'spell';
  };
  const unique = new Map();
  for (const card of cards) unique.set(card.n, card);
  const buckets = new Map();
  for (const card of unique.values()) {
    const key = `${colorIdentity(card)}||${cardClass(card)}`;
    if (!buckets.has(key)) buckets.set(key, []);
    buckets.get(key).push(card);
  }
  const keysOf = (card) => [
    `text:${effectSignature(card)}`,
    ...(functionalTags[card.o] || []).map((tag) => `tag:${tag}`),
  ];
  const clusters = [];
  for (const list of buckets.values()) {
    list.sort((a, b) => cardMv(a) - cardMv(b) || String(a.n).localeCompare(String(b.n)));
    const open = [];
    for (const card of list) {
      const keys = keysOf(card);
      const hit = open.find((cl) => cardMv(card) === cl.anchorMv && keys.some((k) => cl.keys.has(k)));
      if (hit) {
        hit.cards.push(card);
        for (const k of keys) hit.keys.add(k);
      } else {
        open.push({ anchorMv: cardMv(card), cards: [card], keys: new Set(keys) });
      }
    }
    for (const cl of open) if (cl.cards.length > 1) clusters.push(cl.cards);
  }
  return clusters;
}

const NUM = { a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10 };
const numValue = (w) => NUM[w.toLowerCase()] ?? (Number(w) || 0);

function purePips(cost = '') {
  const pips = { W: 0, U: 0, B: 0, R: 0, G: 0 };
  for (const sym of (cost.match(/\{[^}\n]+\}/g) || [])) {
    const parts = sym.slice(1, -1).split('/').map((p) => p.trim().toUpperCase());
    if (parts.length === 1 && COLORS.includes(parts[0])) pips[parts[0]]++;
  }
  return pips;
}

export function maxPips(card) {
  let max = 0;
  const costs = card.faces?.length ? card.faces.map((f) => f.m || '') : [card.m || ''];
  for (const cost of costs) max = Math.max(max, ...Object.values(purePips(cost)));
  for (const raw of cardTexts(card)) {
    const text = stripReminder(raw);
    for (const seq of (text.match(/(?:\{[^}\n]+\}\s*){2,}/g) || [])) {
      max = Math.max(max, ...Object.values(purePips(seq)));
    }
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
  let maxRaw = 0;
  let unboundedDraw = false;
  let reduced = costDiscards > 0;
  for (const line of lines) {
    const pile = line.match(pileDraw);
    if (pile) {
      const draws = Math.ceil(numValue(pile[1]) / 2);
      maxRaw = Math.max(maxRaw, draws);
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
      if (capped || discards > 0) reduced = true;
      maxRaw = Math.max(maxRaw, draws);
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
  return { maxNet, maxRaw, engine, reduced };
}

const COUNTER_SPELL = /\bcounters?\s+(?:target|that|this|it|them)(?:\s+[\w'-]+){0,4}\s+(?:spell|ability)\b|\bcountered\b|\bcountering\b/gi;

function hasCounters(text) {
  const s = text.replace(COUNTER_SPELL, ' ');
  return (
    /\+\d+\/\+\d+ counter|-\d+\/-\d+ counter/i.test(s) ||
    /\bcounters?\s+(?:on|placed|are put|is put|remain on|with)\b/i.test(s) ||
    /\b(?:put|remove|enter|enters|get|gets|gain|gains|create|creates|add|adds|move|moves)\b[^.;\n]{0,50}\bcounters?\b/i.test(s) ||
    /\bwith\s+(?:a|an|one|two|three|four|\d+|x)\b[^.;\n]{0,30}\bcounters?\b/i.test(s)
  );
}

const GY_ORDER = /\b(?:top|bottom|second from the top)\b[^.;\n]{0,80}\bgraveyard\b|\bfrom the (?:top|bottom) of\b[^.;\n]{0,50}\bgraveyard\b|\bgraveyard\b[^.;\n]{0,30}\border\b/i;

export function classify(card, signals = null) {
  const flags = [];
  const seen = new Set();
  const add = (id, rule, label) => {
    if (!seen.has(id)) { seen.add(id); flags.push({ id, rule, label }); }
  };

  const rawText = cardTexts(card).join('\n');
  const text = stripReminder(rawText).replace(/\bnon-?tokens?\b/gi, 'creatures');
  const type = cardType(card).toLowerCase();
  const kw = (card.k || []).map((k) => String(k).toLowerCase());
  const kset = new Set(kw);
  const hasKw = (...words) => words.some((w) => kset.has(w));
  const hasSig = (...names) => signals !== null && names.some((n) => signals.includes(n));
  // Tag signals when present, always falling back to regex for untagged cards.
  const bySignal = (names, regexFallback) => hasSig(...names) || regexFallback();
  const layout = (card.l || '').toLowerCase();
  const allText = `${text}\n${kw.join(' ')}`;
  const isCreatureType = /\bcreature\b/i.test(type);

  // Rule 1: only cards as components.
  if (/\btokens?\b/i.test(text) || kw.some((k) => TOKEN_KEYWORDS.has(k))) add('r1-token', 'R1', 'creates or references tokens');
  if (hasCounters(text) || kw.some((k) => COUNTER_KEYWORDS.has(k)) || hasSig('counter')) add('r1-counter', 'R1', 'uses counters');
  if (bySignal(['energy'], () => /\{E\}|\benergy\b/i.test(text))) add('r1-energy', 'R1', 'uses energy');
  if (hasKw('infect', 'toxic') || bySignal(['poison'], () => /\bpoison(?:ed|ous)?\b|\btoxic\b|\binfect\b/i.test(allText))) add('r1-poison', 'R1', 'uses poison');
  if (hasSig('dice') || /\bcoin\b|\bdice\b|\bd\d+\b|\broll\s+(?:a|one|two|three|\d+)\s+(?:d\d+|six-sided die|die)\b/i.test(text)) add('r1-dice', 'R1', 'flips coins or rolls dice');
  if (/\b(?:stickers?|attractions?|contraptions?|emblems?|markers?|tickets?|planechase|scheme|vanguard)\b/i.test(text)) add('r1-marker', 'R1', 'needs another accessory');
  if (/\bland cards?\b/i.test(text)) add('r1-land-card', 'R1', 'references a land card outside the battlefield');
  const refText = kw.reduce((s, k) => s.replace(new RegExp(`\\b${escapeRe(k)}\\b`, 'gi'), ' '), text);
  const excludedTypeRef = /\b(?:planeswalkers?|sagas?|rooms?|battles?)\b/i;
  if (excludedTypeRef.test(type) || excludedTypeRef.test(refText)) add('r1-type', 'R1', 'references an excluded card type');
  if (hasKw('suspend') || /\bsuspend\b/i.test(allText)) add('r1-suspend', 'R1', 'uses suspend');

  // Rule 2: single face, played as printed.
  if (FACE_LAYOUTS.has(layout) || kw.some((k) => FACE_KEYWORDS.has(k)) || hasSig('face') ||
      /\bface[- ]?down\b|\bturn\b[^.;\n]{0,30}\bface\s+(?:up|down)\b|\bturn\s+(?:it|that card|this card|a card)?\s*over\b|\btransform\b/i.test(text)) {
    add('r2-face', 'R2', 'double-faced, flip, or face-down effect');
  }

  // Rule 3: readable state, bounded memory.
  if (/\bchoose\s+(?:a|an|one)\s+(?:nonland\s+)?(?:card name|creature type|basic land type|land type|card type|type|color|name|word|number)\b|\bas\b[^.;\n]{0,80}\benters\b[^.;\n]{0,80}\bchoose\b|\bchosen\s+(?:color|type|name|creature type|card name)\b/i.test(text)) {
    add('r3-choice', 'R3', 'needs a chosen name, type, or color');
  }
  if (hasKw('daybound', 'nightbound', 'companion') || hasSig('phasing') ||
      /\bclass\b/i.test(type) || /\blevel\s+\d+\b/i.test(text) ||
      /\bphases?\s+(?:out|in)\b|\bphasing\b/i.test(text) ||
      /\bmonarch\b|\bthe initiative\b|\bdungeon\b|\bventure into\b|\bdaybound\b|\bnightbound\b|\bday or night\b|\bday becomes night\b|\bnight becomes day\b/i.test(text) ||
      /\bcompanion\b|\boutside the game\b/i.test(allText) ||
      /\bfor the rest of the game\b|\buntil end of game\b/i.test(text) ||
      GY_ORDER.test(text) ||
      /\brooms?\b/i.test(type) || /\bunlock\b/i.test(text)) {
    add('r3-state', 'R3', 'state or memory not readable from the cards');
  }

  // Adventure cards need an unprinted "on an adventure" state in exile that isn't readable from the card.
  if (layout === 'adventure' || /—\s*adventure\b/i.test(type)) {
    add('r3-adventure', 'R3', 'adventure card needs an unprinted exile state');
  }

  // Copy/clone effects hide the card's own characteristics and need memory to track.
  if (hasSig('clone') || /\bcopy of\b/i.test(text)) add('r3-copy', 'R3', 'copy/clone effect hides the card\'s characteristics');

  // Leveler-style permanent type/base-P/T changes need an accessory to track; temporary ones end at cleanup.
  if (text.split(/[.\n]/).some((clause) => /\bbecomes?\b[^.\n]*\bwith base power and toughness\b/i.test(clause) && !/\buntil end of turn\b|\bthis turn\b/i.test(clause))) {
    add('r3-leveler', 'R3', 'permanent type/base-P/T change needs tracking');
  }

  // Rule 4: the library is shared; no search/shuffle/scry/surveil/tuck/reorder/put into library/mill.
  const cyclingVariant = kw.some((k) => k.endsWith('cycling') && k !== 'cycling');
  if (cyclingVariant || hasSig('search') ||
      /\bsearch\w*\b[^.;\n]{0,80}\blibrary\b|\bshuffl\w*\b/i.test(allText)) add('r4-search', 'R4', 'searches or shuffles a library');
  // Keyword actions: Mill covers dredge; Cascade randomizes the bottom of the shared library.
  if (hasKw('mill') ||
      /\b(?:puts?|putting|places?|mills?)\b[^.;\n]{0,120}\blibrary\b[^.;\n]{0,80}\bgraveyard\b/i.test(text)) add('r4-mill', 'R4', 'mills from the shared library');
  if (hasKw('cascade') || hasSig('cascade')) add('r4-cascade', 'R4', 'randomizes the bottom of the shared library');
  if (hasKw('scry', 'surveil', 'fateseal') || hasSig('top') ||
      /\bscry\b|\bsurveil\b|\bfateseal\b|\breorder\b|\btuck\b/i.test(text) ||
      /\b(?:puts?|places?|returns?|moves?)\b[^.;\n]{0,120}\b(?:onto|into|to|on top of|on the bottom of|at the bottom of)\b[^.;\n]{0,50}\blibrary\b/i.test(text)) {
    add('r4-top', 'R4', 'scries, surveils, tucks, reorders, or puts a card into a library');
  }

  // Rule 5: mana only from station lands; station lands untouchable; max 3 pips of one color.
  if (hasSig('mana') ||
      /\badds?\b[^.;\n]{0,60}\bmana\b|\badds?\s+(?:an?\s+additional\s+)?(?:\{[^}\n]+\}\s*)+|\badd\b[^.;\n]{0,40}\bmana\b|\bproduces?\b[^.;\n]{0,40}(?:\bmana\b|\{[^}\n]+\})/i.test(text)) {
    add('r5-mana', 'R5', 'adds mana');
  }
  if (hasSig('landplay') ||
      /\bplays? an additional land\b|\bplays? an extra land\b|\badditional land drop\b|\bplay\s+any\s+number\s+of\s+lands?\b|\bputs?\b[^.;\n]{0,80}\bland\b[^.;\n]{0,80}\bonto the battlefield\b|\bland(?: card)?\b[^.;\n]{0,100}\bonto the battlefield\b|\bplays?\b[^.;\n]{0,60}\blands?\b[^.;\n]{0,60}\b(?:from|off)\b/i.test(text)) {
    add('r5-landplay', 'R5', 'adds land plays or moves a land onto the battlefield');
  }
  let station = hasSig('station');
  const LAND_NOUN = '(?:land(?:\\s+card)?|plains|island|swamp|mountain|forest)s?';
  if (new RegExp(`\\btarget\\s+(?:a\\s+|an\\s+|up to one\\s+|up to two\\s+)?(?:basic\\s+)?${LAND_NOUN}\\b|\\btarget\\b[^.;\\n]{0,60}\\b(?:or|and)\\s+(?:a\\s+|one\\s+)?${LAND_NOUN}\\b`, 'i').test(text)) station = true;
  for (const m of text.matchAll(/\btarget\b[^.;,\n]{0,90}\bpermanent\b(?:\s+card\b)?/gi)) {
    if (!/\bnonland\b|\bpermanent card\b/i.test(m[0])) station = true;
  }
  if (new RegExp(`\\bsacrifices?\\b[^.;\\n]{0,60}\\b${LAND_NOUN}\\b|\\bsacrifices?\\b[^.;\\n]{0,60}\\bpermanents?\\b|\\b${LAND_NOUN}\\b[^.;\\n]{0,120}\\bsacrifices?\\s+(?:the rest|them|it|any number of them)\\b`, 'i').test(text)) station = true;
  if (new RegExp(`\\b(?:destroys?|exiles?)\\s+(?:target|all|each|any number of)?\\s*(?:basic\\s+)?${LAND_NOUN}\\b`, 'i').test(text)) station = true;
  if (new RegExp(`\\breturns?\\b[^.;,\\n]{0,60}\\b${LAND_NOUN}\\b[^.;\\n]{0,40}\\b(?:to|from)\\b`, 'i').test(text)) station = true;
  for (const m of text.matchAll(/\breturns?\b[^.;\n]{0,80}\bpermanents?\b(?:\s+card\b)?/gi)) {
    if (!/\bnonland\b|\bpermanent card\b/i.test(m[0])) station = true;
  }
  if (new RegExp(`\\bputs?\\b[^.;\\n]{0,60}\\b${LAND_NOUN}\\b[^.;\\n]{0,60}\\b(?:onto the battlefield|into (?:its owner's|your) hand|on top of|on the bottom of|into (?:its owner's|your) library)\\b`, 'i').test(text)) station = true;
  for (const m of text.matchAll(/\b(?:destroys?|exiles?|sacrifices?|returns?|bounce|untaps?)\b[^.;\n]{0,60}\b(?:all|each|any number of)\b[^.;\n]{0,60}\bpermanents?\b/gi)) {
    if (!/\bnonland\b/i.test(m[0])) station = true;
  }
  for (const m of text.matchAll(new RegExp(`\\buntaps?\\b[^.;,\\n]{0,90}\\b(?:${LAND_NOUN}|permanents?)\\b`, 'gi'))) {
    if (!/\bnonland\b/i.test(m[0])) station = true;
  }
  if (new RegExp(`\\b${LAND_NOUN}\\b[^.;\\n]{0,60}\\b(?:is|are|becomes?|become)\\b[^.;\\n]{0,50}\\bcreatures?\\b|\\banimates?\\b[^.;\\n]{0,40}\\b${LAND_NOUN}\\b`, 'i').test(text)) station = true;
  if (/\benchant\s+(?:a\s+|an\s+)?(?:basic\s+)?land\b/i.test(text)) station = true;
  if (station) add('r5-station', 'R5', 'targets or changes a station land');

  if (hasSig('tax') || /\bcosts?\b[^.;\n]{0,60}\bmore to (?:cast|activate)\b/i.test(text)) {
    add('r5-tax', 'R5', 'increases spell or ability costs');
  }

  const pips = maxPips(card);
  if (pips >= 4) add('r5-pips', 'R5', `requires ${pips} pips of one color`);

  // Format setup: no lands in the shared library.
  if (/\bland\b/i.test(cardType(card))) add('setup-land', 'setup', 'land in the library');

  // Guiding principles with unambiguous clauses.
  if (hasSig('extra-turn') || /\bextra turn\b/i.test(text)) add('p2-extra-turn', 'P2', 'takes an extra turn');
  const draw = drawInfo(card);
  const draw2 = hasSig('burst') || draw.maxNet >= 2;
  const draw3 = draw.maxNet >= 3 || (hasSig('burst') && draw.maxNet > 0 && !draw.reduced);
  const drawEngine = hasSig('engine') || draw.engine;
  if (draw3) add('p3-draw3', 'P3', 'can net draw 3+ cards');
  if (drawEngine) add('p3-engine', 'P3', 'repeatable draw-1 engine');

  // Descriptive stats (not pass/fail).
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
  const locked = flags.some((f) => f.id === 'r3-choice');
  const isModal = !locked && bySignal(['modal'], () => /•|\bchoose (?:one|two|three|one or more|one or both|any number)\b[^\n]*—/i.test(text));
  if (isModal) roles.add('modal');
  const flex = isModal || kw.some((k) => FLEX_KEYWORDS.has(k)) || /\b(?:kicker|multikicker|cycling|flashback|jump-start|evoke|escape|aftermath|unearth|dash|overload|cleave|spree|entwine|escalate|bargain|rebound|investigate|convoke|delve|affinity|emerge)\b/i.test(text) || ['split', 'aftermath'].includes(layout);
  if (flex) roles.add('flex');
  if (VERSATILE_ROLES.filter((r) => roles.has(r)).length >= 2) roles.add('multirole');
  // Options 1–5: decision points the controller chooses (targets, modes, alternate uses, instant/flash).
  const bullets = (text.match(/•/g) || []).length;
  const chooseNum = text.match(/\bchoose\s+(two|three|four)\b/i);
  const modeExtra = bullets >= 2 ? bullets - 1 : (chooseNum ? ['two', 'three', 'four'].indexOf(chooseNum[1].toLowerCase()) + 1 : 0);
  const optionKeywords = new Set((`${text}\n${kw.join(' ')}`.match(OPTION_KEYWORDS) || []).map((m) => m.toLowerCase().replace(/\w*cycling/, 'cycling')));
  const instantOrFlash = /\binstant\b/i.test(type) || kset.has('flash') || /\bflash\b/i.test(text);
  const options = Math.min(5, 1 + (/\btarget\b/i.test(text) ? 1 : 0) + modeExtra + optionKeywords.size + (instantOrFlash ? 1 : 0));
  if (['removal', 'sweeper', 'counterspell', 'draw2', 'engine', 'trick', 'evasion', 'theft', 'reanimate', 'discard', 'modal', 'flex', 'multirole'].some((r) => roles.has(r))) roles.add('functional');

  return {
    id: card.o,
    name: card.n,
    mv: cardMv(card),
    pips,
    flags,
    roles: [...roles],
    lockedChoice: locked,
    modal: isModal,
    flex,
    options,
    drawNet: draw.maxNet,
    engine: drawEngine,
  };
}

// Descriptive theme coverage: targets (cards a theme cares about) vs answers (hate/removal).
export function themeTags(card, signals = null) {
  const text = stripReminder(cardTexts(card).join('\n'));
  const type = cardType(card).toLowerCase();
  const kw = (card.k || []).map((k) => String(k).toLowerCase());
  const kset = new Set(kw);
  const hasSig = (...names) => signals !== null && names.some((n) => signals.includes(n));
  const bySignal = (names, regexFallback) => (signals !== null ? hasSig(...names) : regexFallback());
  const allText = `${text}\n${kw.join(' ')}`;
  const tags = new Set();

  if (/\bartifact\b/.test(type)) tags.add('artifact-target');
  if (/\benchantment\b/.test(type)) tags.add('enchantment-target');
  if (/\bgraveyards?\b/i.test(text)) tags.add('graveyard-target');

  const lifegainHate = bySignal(['lifegain-hate'], () => /\bwould gain life\b|\bcan'?t gain life\b|\bcan'?t cause\b[^.;\n]{0,40}\bgain life\b/i.test(text));
  if (lifegainHate) tags.add('lifegain-hate');
  else if (bySignal(['lifegain'], () => /\bgains?\b[^.;\n]{0,30}\blife\b|\bgain life\b|\blifelink\b/i.test(allText))) tags.add('lifegain-target');

  if (/\bcreature\b/.test(type) && (kset.has('flying') || /\bflying\b/i.test(allText))) tags.add('flying-target');
  if (kset.has('reach') || /\breach\b/i.test(allText)) tags.add('flying-reach');

  const dual = /\b(?:destroy|exile)\b[^.;\n]{0,70}\b(?:noncreature )?artifact or (?:noncreature )?enchantment\b|\b(?:destroy|exile)\b[^.;\n]{0,70}\b(?:noncreature )?enchantment or (?:noncreature )?artifact\b/i.test(text);
  const artifactSpecific = /\bdestroy target (?:noncreature )?artifact\b|\bexile (?:up to one |another )?target (?:creature or artifact|artifact or creature)\b|\bdestroy target colorless nonland permanent\b|\bdeals? \d+ damage to target artifact\b/i.test(text);
  const enchantmentSpecific = /\bdestroy target enchantment\b/i.test(text);
  const universal = /\b(?:destroy|exile|return)\b[^.;\n]{0,90}\bnonland permanent\b/i.test(text) && !/\bcolorless nonland permanent\b/i.test(text);

  if (dual || artifactSpecific) { tags.add('artifact-dedicated'); tags.add('artifact-answer'); }
  if (dual || enchantmentSpecific) { tags.add('enchantment-dedicated'); tags.add('enchantment-answer'); }
  if (universal) { tags.add('artifact-answer'); tags.add('enchantment-answer'); }
  if (bySignal(['graveyard-hate'], () => /\bexile all graveyards\b|\bexile (?:all cards from )?(?:target player's|each opponent's) graveyard\b|\bexile target card from a graveyard\b/i.test(text))) tags.add('graveyard-hate');

  return tags;
}
