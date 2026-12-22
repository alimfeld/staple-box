// Hard rules, unambiguous principles, and descriptive stats for the Staple Box.

export const COLORS = ['W', 'U', 'B', 'R', 'G'];
export const PAIRS = ['WU', 'UB', 'BR', 'RG', 'GW', 'WB', 'UR', 'BG', 'RW', 'GU'];
// Functional roles counted by the 1–5 versatility heuristic.
export const VERSATILE_ROLES = ['removal', 'sweeper', 'counterspell', 'draw2', 'cantrip', 'selection', 'engine', 'trick', 'evasion', 'anthem', 'theft', 'reanimate', 'discard'];

// Advisory Scryfall Oracle Tag roots (stable UUIDs; slugs may drift). Expanded through the tag hierarchy in refresh.
export const ORACLE_TAG_CHECKS = [
  { id: '03b17ebf-f5d3-4063-bfd4-1ae156a16a8f', slug: 'extra-turn', rule: 'P2', label: 'grants extra turns' },
  { id: '333eca4b-cd56-41b5-b250-b3a711e501c1', slug: 'burst-draw', rule: 'P3', label: 'can net draw 2+ cards' },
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

export const stripReminder = (s = '') => s.replace(/\([^()]*\)/g, ' ').replace(/\([^()]*\)/g, ' ');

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

// Normalized effect text for near-duplicate clustering: ignores reminder text, self-references,
// numbers, clause order, and regeneration riders; keeps mana symbols, keywords, and creature stats.
export function effectSignature(card) {
  const clauses = [];
  const names = [card.n, ...(card.faces || []).map((f) => f.n)].filter(Boolean);
  for (const raw of cardTexts(card)) {
    let text = stripReminder(raw).toLowerCase();
    for (const name of names) {
      const escaped = name.toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      text = text.replace(new RegExp(escaped, 'g'), '~');
    }
    text = text.replace(/\bthis (?:creature|enchantment|artifact|permanent|spell|land|card)\b/g, '~');
    for (const part of text.split(/[\n•;.]/)) {
      const clause = part.replace(/\d+/g, '#').replace(/\s+/g, ' ').trim();
      if (!clause || /can'?t be regenerated/.test(clause)) continue;
      clauses.push(clause);
    }
  }
  clauses.sort();
  const keywords = (card.k || []).map((k) => String(k).toLowerCase()).sort().join(',');
  const type = cardType(card).toLowerCase();
  const pt = /\bcreature\b/.test(type) ? `${card.p || ''}/${card.u || ''}` : '';
  const land = /\bland\b/.test(type) ? 'land' : '';
  return [clauses.join('|'), keywords, pt, land].join(';');
}

// Clusters of functionally near-duplicate cards: same color identity and card class
// (creature/land/spell), equal mana value, and matching normalized text or a pinned functional tag family.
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
  const clauses = text.split(/[.\n•;]/);
  let maxNet = 0;
  let maxRaw = 0;
  for (const clause of clauses) {
    let draws = 0;
    for (const m of clause.matchAll(/\bdraws?\s+(a|an|one|two|three|four|five|six|seven|eight|nine|ten|\d+)\s+cards?\b/gi)) {
      draws += numValue(m[1]);
    }
    // Variable or "equal to" draws can be 2+.
    if (/\bdraws?\s+cards?\s+equal to\b|\bdraws?\s+that many cards?\b|\bdraws?\s+(?:a number of cards equal to|x cards?)\b/i.test(clause)) {
      draws += 2;
    }
    if (/\bput\s+(?:one|a|the chosen)\s+pile\b[^.;\n]*\binto your hand\b/i.test(clause)) draws += 2;
    if (!draws) continue;
    let discards = 0;
    for (const m of clause.matchAll(/\bdiscards?\s+(a|an|one|two|three|four|five|six|seven|eight|nine|ten|\d+)\s+cards?\b/gi)) {
      discards += numValue(m[1]);
    }
    maxRaw = Math.max(maxRaw, draws);
    maxNet = Math.max(maxNet, draws - discards);
  }
  let engine = false;
  // A modal spell that may repeat a mode can draw twice when it has a draw mode.
  if (/\bchoose the same mode more than once\b/i.test(text) && /\bdraw a card\b/i.test(text)) {
    maxNet = Math.max(maxNet, 2);
  }
  for (const line of text.split('\n')) {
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
  return { maxNet, maxRaw, engine };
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

const COUNTER_KEYWORDS = /\b(?:undying|persist|infect|toxic|poisonous|wither|graft|modular|sunburst|fabricate|evolve|adapt|bolster|support|outlast|scavenge|unleash|monstrosity|tribute|bloodthirst|renown|mentor|training|backup|riot|devour|amass|incubate|vanishing|fading|connive|proliferate)\b/i;

const TOKEN_KEYWORDS = /\b(?:living weapon|investigate|incubate|amass|for mirrodin!|eternalize|embalm|afterlife|mobilize)\b/i;

const GY_ORDER = /\b(?:top|bottom|second from the top)\b[^.;\n]{0,80}\bgraveyard\b|\bfrom the (?:top|bottom) of\b[^.;\n]{0,50}\bgraveyard\b|\bgraveyard\b[^.;\n]{0,30}\border\b/i;

export function classify(card) {
  const flags = [];
  const seen = new Set();
  const add = (id, rule, label) => {
    if (!seen.has(id)) { seen.add(id); flags.push({ id, rule, label }); }
  };

  const rawText = cardTexts(card).join('\n');
  const text = stripReminder(rawText).replace(/\bnon-?tokens?\b/gi, 'creatures');
  const type = cardType(card).toLowerCase();
  const kw = (card.k || []).map((k) => String(k).toLowerCase());
  const kwText = kw.join(' ');
  const layout = (card.l || '').toLowerCase();
  const allText = `${text}\n${kwText}`;

  // Rule 1: only cards as components.
  if (/\btokens?\b/i.test(text) || TOKEN_KEYWORDS.test(allText)) add('r1-token', 'R1', 'creates or references tokens');
  if (hasCounters(text) || COUNTER_KEYWORDS.test(kwText)) add('r1-counter', 'R1', 'uses counters');
  if (/\{E\}|\benergy\b/i.test(text)) add('r1-energy', 'R1', 'uses energy');
  if (/\bpoison(?:ed|ous)?\b|\btoxic\b|\binfect\b/i.test(allText)) add('r1-poison', 'R1', 'uses poison');
  if (/\bcoin\b|\bdice\b|\bd\d+\b|\broll\s+(?:a|one|two|three|\d+)\s+(?:d\d+|six-sided die|die)\b/i.test(text)) add('r1-dice', 'R1', 'flips coins or rolls dice');
  if (/\b(?:stickers?|attractions?|contraptions?|emblems?|markers?|tickets?|planechase|scheme|vanguard)\b/i.test(text)) add('r1-marker', 'R1', 'needs another accessory');
  const excludedTypeRef = /\b(?:planeswalkers?|sagas?|rooms?)\b|\bbattles?\b(?! cry)/i;
  if (excludedTypeRef.test(type) || excludedTypeRef.test(text)) add('r1-type', 'R1', 'references an excluded card type');
  if (/\bsuspend\b/i.test(text) || /\bsuspend\b/i.test(kwText)) add('r1-suspend', 'R1', 'uses suspend');

  // Rule 2: single face, played as printed.
  if (/^(?:transform|modal_dfc|meld|flip|reversible|double_faced_token)$/.test(layout) ||
      /\bface[- ]?down\b|\bmegamorph\b|\bmorph\b|\bmanifest\b|\bdisguise\b|\bcloak\b|\bforetell\b|\btransform\b|\bturn\b[^.;\n]{0,30}\bface\s+(?:up|down)\b|\bturn\s+(?:it|that card|this card|a card)?\s*over\b/i.test(text)) {
    add('r2-face', 'R2', 'double-faced, flip, or face-down effect');
  }

  // Rule 3: readable state, bounded memory.
  if (/\bchoose\s+(?:a|an|one)\s+(?:nonland\s+)?(?:card name|creature type|basic land type|land type|card type|type|color|name|word|number)\b|\bas\b[^.;\n]{0,80}\benters\b[^.;\n]{0,80}\bchoose\b|\bchosen\s+(?:color|type|name|creature type|card name)\b/i.test(text)) {
    add('r3-choice', 'R3', 'needs a chosen name, type, or color');
  }
  if (/\bclass\b/i.test(type) || /\blevel\s+\d+\b/i.test(text) ||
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
  if (/\bcopy of\b/i.test(text)) add('r3-copy', 'R3', 'copy/clone effect hides the card\'s characteristics');

  // Leveler-style permanent type/base-P/T changes need an accessory to track; temporary ones end at cleanup.
  if (text.split(/[.\n]/).some((clause) => /\bbecomes?\b[^.\n]*\bwith base power and toughness\b/i.test(clause) && !/\buntil end of turn\b|\bthis turn\b/i.test(clause))) {
    add('r3-leveler', 'R3', 'permanent type/base-P/T change needs tracking');
  }

  // Rule 4: the library is shared; no search/shuffle/scry/surveil/tuck/reorder/put into library/mill.
  if (/\bsearch\w*\b[^.;\n]{0,80}\blibrary\b|\bshuffl\w*\b|\b(?!cycling\b)\w*cycling\b/i.test(allText)) add('r4-search', 'R4', 'searches or shuffles a library');
  // Keyword actions: Mill covers dredge; Cascade randomizes the bottom of the shared library.
  if (kw.includes('mill')) add('r4-mill', 'R4', 'mills from the shared library');
  if (kw.includes('cascade')) add('r4-cascade', 'R4', 'randomizes the bottom of the shared library');
  if (/\bscry\b|\bsurveil\b|\bfateseal\b|\breorder\b|\btuck\b/i.test(text) ||
      /\b(?:puts?|places?|returns?|moves?)\b[^.;\n]{0,120}\b(?:onto|into|to|on top of|on the bottom of|at the bottom of)\b[^.;\n]{0,50}\blibrary\b/i.test(text)) {
    add('r4-top', 'R4', 'scries, surveils, tucks, reorders, or puts a card into a library');
  }

  // Rule 5: mana only from station lands; station lands untouchable; max 3 pips of one color.
  if (/\badds?\b[^.;\n]{0,60}\bmana\b|\badds?\s+(?:an?\s+additional\s+)?(?:\{[^}\n]+\}\s*)+|\badd\b[^.;\n]{0,40}\bmana\b|\bproduces?\b[^.;\n]{0,40}(?:\bmana\b|\{[^}\n]+\})/i.test(text)) {
    add('r5-mana', 'R5', 'adds mana');
  }
  if (/\bplays? an additional land\b|\bplays? an extra land\b|\badditional land drop\b|\bplay\s+any\s+number\s+of\s+lands?\b|\bputs?\b[^.;\n]{0,80}\bland\b[^.;\n]{0,80}\bonto the battlefield\b|\bland(?: card)?\b[^.;\n]{0,100}\bonto the battlefield\b|\bplays?\b[^.;\n]{0,60}\blands?\b[^.;\n]{0,60}\b(?:from|off)\b/i.test(text)) {
    add('r5-landplay', 'R5', 'adds land plays or moves a land onto the battlefield');
  }
  let station = false;
  const LAND_NOUN = '(?:land(?:\\s+card)?|plains|island|swamp|mountain|forest)s?';
  if (new RegExp(`\\btarget\\s+(?:a\\s+|an\\s+|up to one\\s+|up to two\\s+)?(?:basic\\s+)?${LAND_NOUN}\\b|\\btarget\\b[^.;\\n]{0,60}\\b(?:or|and)\\s+(?:a\\s+|one\\s+)?${LAND_NOUN}\\b`, 'i').test(text)) station = true;
  for (const m of text.matchAll(/\btarget\b[^.;,\n]{0,90}\bpermanent\b(?:\s+card\b)?/gi)) {
    if (!/\bnonland\b|\bpermanent card\b/i.test(m[0])) station = true;
  }
  if (new RegExp(`\\bsacrifices?\\b[^.;\\n]{0,60}\\b${LAND_NOUN}\\b|\\bsacrifices?\\b[^.;\\n]{0,60}\\bpermanents?\\b|\\b${LAND_NOUN}\\b[^.;\\n]{0,120}\\bsacrifices?\\s+(?:the rest|them|it|any number of them)\\b`, 'i').test(text)) station = true;
  if (new RegExp(`\\b(?:destroys?|exiles?)\\s+(?:target|all|each|any number of)?\\s*(?:basic\\s+)?${LAND_NOUN}\\b`, 'i').test(text)) station = true;
  if (new RegExp(`\\breturns?\\b[^.;,\\n]{0,60}\\b${LAND_NOUN}\\b[^.;\\n]{0,40}\\b(?:to|from)\\b`, 'i').test(text)) station = true;
  if (new RegExp(`\\bputs?\\b[^.;\\n]{0,60}\\b${LAND_NOUN}\\b[^.;\\n]{0,60}\\b(?:onto the battlefield|into (?:its owner's|your) hand|on top of|on the bottom of|into (?:its owner's|your) library)\\b`, 'i').test(text)) station = true;
  for (const m of text.matchAll(/\b(?:destroys?|exiles?|sacrifices?|returns?|bounce|untaps?)\b[^.;\n]{0,60}\b(?:all|each|any number of)\b[^.;\n]{0,60}\bpermanents?\b/gi)) {
    if (!/\bnonland\b/i.test(m[0])) station = true;
  }
  for (const m of text.matchAll(new RegExp(`\\buntaps?\\b[^.;,\\n]{0,90}\\b(?:${LAND_NOUN}|permanents?)\\b`, 'gi'))) {
    if (!/\bnonland\b/i.test(m[0])) station = true;
  }
  if (new RegExp(`\\b${LAND_NOUN}\\b[^.;\\n]{0,60}\\b(?:is|are|becomes?|become)\\b[^.;\\n]{0,50}\\bcreature\\b|\\banimates?\\b[^.;\\n]{0,40}\\b${LAND_NOUN}\\b`, 'i').test(text)) station = true;
  if (/\benchant\s+(?:a\s+|an\s+)?(?:basic\s+)?land\b/i.test(text)) station = true;
  if (station) add('r5-station', 'R5', 'targets or changes a station land');

  if (/\bcosts?\b[^.;\n]{0,60}\bmore to (?:cast|activate)\b/i.test(text)) {
    add('r5-tax', 'R5', 'increases spell or ability costs');
  }

  const pips = maxPips(card);
  if (pips >= 4) add('r5-pips', 'R5', `requires ${pips} pips of one color`);

  // Format setup: no lands in the shared library.
  if (/\bland\b/i.test(card.t || '')) add('setup-land', 'setup', 'land in the library');

  // Guiding principles with unambiguous clauses.
  if (/\bextra turn\b/i.test(text)) add('p2-extra-turn', 'P2', 'takes an extra turn');
  const draw = drawInfo(card);
  if (draw.maxNet >= 2) add('p3-draw2', 'P3', `can net draw ${draw.maxNet}+ cards`);
  if (draw.engine) add('p3-engine', 'P3', 'repeatable draw-1 engine');
  if (/\bdefender\b/i.test(kwText) || /\bdefender\b/i.test(text) || (/(?:^|\s)creature\b/i.test(type) && /\bwall\b/i.test(type))) add('p4-wall', 'P4', 'defender/wall stalls the game');

  // Descriptive stats (not pass/fail).
  const roles = new Set();
  const lowerType = type;
  if (/\bdestroy all\b|\bexile all\b|\breturn all creatures\b|\bdeals? \d+ damage to each (?:other )?creature\b|\beach player sacrifices a creature\b/i.test(text)) roles.add('sweeper');
  if (/\bcounter target\b[^.;\n]{0,40}\bspell\b/i.test(text)) roles.add('counterspell');
  if (/\bdestroy target\b|\bexile target (?:creature|permanent|nonland|artifact|enchantment|attacking|blocking|spell)|\bdeals? (?:\d+|x) damage to (?:target creature|any target|target attacking|target blocking|target planeswalker)|\bdeals? damage equal to [^.;\n]{0,40}\bpower\b|\btarget creature gets -\d|\bfights? (?:target|another|up to)\b|\bsacrifices? a creature\b|\benchant creature\b[^.;\n]{0,80}(?:can't attack|can't block|doesn't untap)/i.test(text)) roles.add('removal');
  if (/\bgain control of target\b/i.test(text)) roles.add('theft');
  if (/\breturn target creature card from\b[^.;\n]{0,80}\bgraveyard to the battlefield\b/i.test(text)) roles.add('reanimate');
  if (/\b(?:target player|each opponent|that player|defending player)\s+discards?\b|\beach player discards?\b/i.test(text)) roles.add('discard');
  if (draw.maxNet === 1 && !draw.engine) roles.add('cantrip');
  if (draw.maxNet >= 2) roles.add('draw2');
  if (draw.engine) roles.add('engine');
  if (/scry|surveil|look at the top|reveal the top|draw a card|discard a card/i.test(text)) roles.add('selection');
  if (/\b(?:gets? \+|target creature gains|creatures you control get \+)\b/i.test(text) && /\binstant\b/i.test(type)) roles.add('trick');
  if (/\b(?:flying|trample|menace|intimidate|fear|shadow|horsemanship)\b/i.test(kwText) || /\bcan't be blocked\b/i.test(text)) roles.add('evasion');
  if (/\bcreatures you control get \+/i.test(text)) roles.add('anthem');
  const locked = flags.some((f) => f.id === 'r3-choice');
  const isModal = !locked && /\bchoose one\b|\bchoose two\b|\bchoose three\b|\bchoose one or more\b|\bchoose any number\b|•/i.test(text);
  if (isModal) roles.add('modal');
  const flex = isModal || /\b(?:kicker|multikicker|cycling|flashback|jump-start|evoke|escape|aftermath|unearth|dash|overload|cleave|spree|entwine|escalate|bargain|rebound|investigate|convoke|delve|affinity|emerge)\b/i.test(allText) || ['split', 'aftermath'].includes(layout);
  if (flex) roles.add('flex');
  const versatileCount = VERSATILE_ROLES.filter((r) => roles.has(r)).length;
  const versatility = Math.min(5, 1 + (versatileCount >= 1 ? 1 : 0) + Math.min(2, Math.max(0, versatileCount - 1)) + (flex ? 1 : 0));
  const FUNCTIONAL = ['removal', 'sweeper', 'counterspell', 'draw2', 'cantrip', 'selection', 'engine', 'trick', 'evasion', 'anthem', 'theft', 'reanimate', 'discard'];
  if (FUNCTIONAL.filter((r) => roles.has(r)).length >= 2) roles.add('multirole');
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
    versatility,
    drawNet: draw.maxNet,
    engine: draw.engine,
  };
}

// Descriptive theme coverage: targets (cards a theme cares about) vs answers (hate/removal).
export function themeTags(card) {
  const text = stripReminder(cardTexts(card).join('\n'));
  const type = cardType(card).toLowerCase();
  const kws = (card.k || []).map((k) => String(k).toLowerCase());
  const allText = `${text}\n${kws.join(' ')}`;
  const tags = new Set();

  if (/\bartifact\b/.test(type)) tags.add('artifact-target');
  if (/\benchantment\b/.test(type)) tags.add('enchantment-target');
  if (/\bgraveyard\b/i.test(text)) tags.add('graveyard-target');

  const lifegainHate = /\bwould gain life\b|\bcan'?t gain life\b|\bcan'?t cause\b[^.;\n]{0,40}\bgain life\b/i.test(text);
  if (lifegainHate) tags.add('lifegain-hate');
  else if (/\bgains?\b[^.;\n]{0,30}\blife\b|\bgain life\b|\blifelink\b/i.test(allText)) tags.add('lifegain-target');

  if (/\bcreature\b/.test(type) && /\bflying\b/i.test(allText)) tags.add('flying-target');
  if (/\breach\b/i.test(allText)) tags.add('flying-reach');

  const dual = /\b(?:destroy|exile)\b[^.;\n]{0,70}\b(?:noncreature )?artifact or (?:noncreature )?enchantment\b|\b(?:destroy|exile)\b[^.;\n]{0,70}\b(?:noncreature )?enchantment or (?:noncreature )?artifact\b/i.test(text);
  const artifactSpecific = /\bdestroy target (?:noncreature )?artifact\b|\bexile (?:up to one |another )?target (?:creature or artifact|artifact or creature)\b|\bdestroy target colorless nonland permanent\b|\bdeals? \d+ damage to target artifact\b/i.test(text);
  const enchantmentSpecific = /\bdestroy target enchantment\b/i.test(text);
  const universal = /\b(?:destroy|exile|return)\b[^.;\n]{0,90}\bnonland permanent\b/i.test(text) && !/\bcolorless nonland permanent\b/i.test(text);

  if (dual || artifactSpecific) { tags.add('artifact-dedicated'); tags.add('artifact-answer'); }
  if (dual || enchantmentSpecific) { tags.add('enchantment-dedicated'); tags.add('enchantment-answer'); }
  if (universal) { tags.add('artifact-answer'); tags.add('enchantment-answer'); }
  if (/\bexile all graveyards\b|\bexile (?:all cards from )?(?:target player's|each opponent's) graveyard\b|\bexile target card from a graveyard\b/i.test(text)) tags.add('graveyard-hate');

  return tags;
}
