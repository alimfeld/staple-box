// Hard rules (§1-§3 + setup), Scryfall tag signals, and descriptive stats for the Staple Box.

export const COLORS = ['W', 'U', 'B', 'R', 'G'];
export const PAIRS = ['WU', 'UB', 'BR', 'RG', 'GW', 'WB', 'UR', 'BG', 'RW', 'GU'];
// Roles that count toward the multirole heuristic.
export const VERSATILE_ROLES = ['removal', 'sweeper', 'counterspell', 'draw2', 'cantrip', 'selection', 'engine', 'trick', 'evasion', 'anthem', 'theft', 'reanimate', 'discard'];

// Scryfall Tagger tag groups for classify()/themeTags().
// `roots` expand through the tag hierarchy in refresh; `slugs` match only that exact tag (no children).
// Keywords are checked first, then these tag signals, then the regex fallbacks in classify().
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
  { name: 'face', roots: [{ id: '79a091cf-7720-47ca-93ef-5265659ed013', slug: 'face-up-face-down-effects' }],
    slugs: ['synergy-foretell', 'day-night', 'night-matters'] },
  { name: 'search', roots: [
    { id: 'c768d2ec-3264-4a90-a98f-bea8467857d3', slug: 'tutor' },
    { id: '2985debe-a8e9-490b-87ba-56a673d87bda', slug: 'force-shuffle' },
  ], slugs: ['just-shuffle', 'titan-immortality', 'donate-rampant-growth'] },
  { name: 'draft', roots: [{ id: '7788297d-aa4c-4c2d-b5ca-eff40f1e6ba9', slug: 'draft-matters' }], slugs: ['booster-tutor'] },
  { name: 'top', slugs: [
    'tuck', 'counterspell-tuck', 'tuck-self', 'removal-tuck', 'scry', 'scry-like', 'repeatable-scry',
    'fateseal', 'soothsaying', 'brainstorm', 'consult', 'tutor-to-top', 'impulse-to-top', 'restock-to-top',
    'bottom-deck-manipulation', 'restock-to-bottom', 'rummage-to-library', 'discard-to-library',
  ] },
  { name: 'cascade', roots: [
    { id: 'a9e54ad1-076b-4a02-ad34-4e520ef95248', slug: 'gives-cascade' },
    { id: '4197aed6-97bc-4a55-be39-09c29ce79b26', slug: 'gains-cascade' },
    { id: '9b942e73-cdc5-4a54-96fb-09973b0dd56d', slug: 'synergy-cascade' },
  ] },
  { name: 'mana', slugs: [
    'ramp', 'mana-producer', 'ritual', 'adds-multiple-mana', 'mana-ability-with-extra-effect',
    'non-mana-ability-mana', 'gives-mana-ability', 'mana-storage', 'mana-filter', 'offcolor-mana-generation',
    'mana-increaser', 'mana-dork', 'mana-rock', 'mana-dork-egg', 'moxen', 'cycle-lea-moxen',
    'utility-mana-rock', 'mana-rock-with-set-s-mechanic', 'combat-ramp', 'firebend-like', 'gives-firebending',
    'gains-firebending', 'powerstone-mana', 'chromatic-lantern', 'mana-abilities-matter', 'mana-source-type',
    'mana-egg',
  ] },
  { name: 'extra-turn', roots: [{ id: '03b17ebf-f5d3-4063-bfd4-1ae156a16a8f', slug: 'extra-turn' }] },
  { name: 'landplay', roots: [
    { id: '88e643b3-9fd4-4f46-9f36-cb1a72a7bc3c', slug: 'extra-land' },
    { id: '96bf3655-ba91-47b6-a6d7-ad96f41be43c', slug: 'reanimate-land' },
  ], slugs: ['tutor-land-to-battlefield', 'donate-rampant-growth', 'precognition-engine', 'future-sight-engine', 'repeatable-landers'] },
  { name: 'station', roots: [
    { id: 'd2a563f5-66f7-442c-91cd-3e8b6c0fc0c5', slug: 'removal-land' },
    { id: '2dd4acda-3e47-4bf2-91e4-d128271c13dc', slug: 'untapper-permanent' },
    { id: 'b22df5c9-4679-42aa-838f-5f0b69609041', slug: 'animate-land' },
    { id: '23ac6310-39a5-484f-a6d4-9551169837e8', slug: 'rescue-land' },
    { id: '917ab124-2cfb-46a1-9b63-b893bc9718c3', slug: 'rescue-permanent' },
    { id: 'cd9220c5-c4bc-4f31-857b-260dc6571cb1', slug: 'sacrifice-outlet-land' },
    { id: '2635e17c-0f04-4dcd-80f6-1cdf633ba86b', slug: 'sacrifice-cost-land' },
    { id: 'e4ec0dc1-8826-430b-bf77-9ca518d1ba19', slug: 'freeze-land' },
    { id: '846fe0d4-cb48-49db-b87c-73ae97bad3e9', slug: 'lockdown-land' },
    { id: '6e3b4cc6-a9f7-484f-be72-04eee8237db2', slug: 'theft-land' },
    { id: '9eb8eaa8-5821-4a40-b49e-f3fe2c1b390a', slug: 'theft-permanent' },
    { id: '534622f1-3350-457e-b20e-bb39e25370d0', slug: 'copy-land' },
    { id: 'cd12a44c-1aee-4ece-b8ea-3eb118ef0230', slug: 'mass-land-denial' },
  ] },
  { name: 'station-temp', roots: [
    { id: '73a27d8b-e267-47dc-887c-8f9a2a2f3e1e', slug: 'tapper-land' },
    { id: 'a00b79bd-b890-4279-a3b5-0c744772f7e9', slug: 'flicker-land' },
  ] },
  { name: 'untapper-land', slugs: ['untapper-land'] },
  { name: 'ritual-untap', slugs: ['ritual-untap'] },
  { name: 'clone', roots: [
    { id: '8873d737-51bf-416b-8124-9db521e00541', slug: 'clone' },
    { id: '7a6f7b6d-45b1-423f-97a7-4d083ea47ea0', slug: 'copy-creature' },
    { id: '22009eba-4c66-4c7b-9d7f-accb19f7f099', slug: 'copy-nonland' },
    { id: '2b357c24-a179-4322-8e81-17691874888f', slug: 'shapesharing' },
  ], slugs: [
    'copy-permanent', 'copy-artifact', 'copy-enchantment', 'copy-aura', 'copy-equipment', 'copy-planeswalker',
    'copy-land', 'copy-token', 'copy-from-graveyard', 'copy-noncreature', 'copy-legendary', 'multi-copy',
  ] },
  { name: 'phasing', roots: [{ id: '27f2eb0a-135c-4e53-81a5-29149a2b74b6', slug: 'phasing' }] },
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
    'token-errata', 'token-without-a-card', 'creates-token-of-a-card', 'creates-oracle-copy', 'predefined-token',
    'repeatable-treasures', 'repeatable-food', 'repeatable-clues', 'repeatable-maps', 'repeatable-blood',
    'unprinted-token', 'unique-token', 'token-doubler', 'token-increaser', 'token-replacer', 'synergy-token',
    'synergy-token-creature', 'tokenfall', 'hate-token', 'out-of-color-token', 'copy-token',
    'young-pyromancer-ability', 'synergy-treasure', 'synergy-food', 'synergy-clue', 'synergy-blood',
    'karnstructs', 'living-weapon',
  ] },
  { name: 'marker', slugs: [
    'place-sticker', 'synergy-sticker', 'open-attraction', 'synergy-attraction', 'planechase-mechanic',
    'synergy-contraption', 'roll-to-visit', 'un-design',
  ] },
  { name: 'suspend', slugs: ['gives-suspend', 'gains-suspend', 'recurring-suspend', 'synergy-suspend', 'hate-suspend'] },
  { name: 'state', slugs: [
    'leveler', 'graveyard-order-matters', 'monarch-matters', 'deck-requirement', 'day-night', 'synergy-dungeon',
    'take-the-initiative', 'phasing', 'phasing-matters', 'gives-phasing', 'restart-game', 'restart-turn',
    'noted-tracked-information', 'emblem-lite', 'synergy-class',
  ] },
  { name: 'leveler', slugs: ['shapechange', 'pseudo-leveler'] },
  { name: 'choice', slugs: ['color-choose-land', 'hate-named', 'nemesis-mega-cycle'] },
];

// Scryfall keywords used directly where a keyword fully answers the question.
const TOKEN_KEYWORDS = new Set(['living weapon', 'investigate', 'incubate', 'amass', 'for mirrodin!', 'eternalize', 'embalm', 'afterlife', 'mobilize', 'fabricate', 'offspring', 'endure', 'treasure', 'food', 'clue', 'blood', 'map', 'role token']);
const COUNTER_KEYWORDS = new Set(['undying', 'persist', 'infect', 'toxic', 'poisonous', 'wither', 'graft', 'modular', 'sunburst', 'fabricate', 'evolve', 'adapt', 'bolster', 'support', 'outlast', 'scavenge', 'unleash', 'monstrosity', 'tribute', 'bloodthirst', 'renown', 'mentor', 'training', 'backup', 'riot', 'devour', 'amass', 'incubate', 'vanishing', 'fading', 'connive', 'proliferate', 'level up', 'cumulative upkeep', 'earthbend', 'endure', 'ravenous', 'suspend']);
const EVASION_KEYWORDS = new Set(['flying', 'trample', 'menace', 'intimidate', 'fear', 'shadow', 'horsemanship']);
const FLEX_KEYWORDS = new Set(['kicker', 'multikicker', 'cycling', 'flashback', 'jump-start', 'evoke', 'escape', 'aftermath', 'unearth', 'dash', 'overload', 'cleave', 'spree', 'entwine', 'escalate', 'bargain', 'rebound', 'investigate', 'convoke', 'delve', 'affinity', 'emerge']);
const FACE_LAYOUTS = new Set(['transform', 'modal_dfc', 'meld', 'flip', 'reversible', 'double_faced_token']);
const FACE_KEYWORDS = new Set(['morph', 'megamorph', 'manifest', 'manifest dread', 'disguise', 'cloak', 'foretell', 'transform']);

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

const COUNTER_SPELL = /\bcounters?\s+(?:up to\s+(?:one|two|three|\d+)\s+)?(?:target|that|this|it|them)(?:\s+[\w'-]+){0,6}\s+(?:spell|ability)\b|\bcountered\b|\bcountering\b/gi;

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
  // Tag signals are authoritative when the tag cache is loaded; regex is only the missing-cache fallback.
  const tagOnly = (names, regexFallback) => (signals !== null ? hasSig(...names) : regexFallback());
  // Role/theme signals keep the old OR-with-regex behavior while stats remain descriptive.
  const bySignal = (names, regexFallback) => hasSig(...names) || regexFallback();
  const layout = (card.l || '').toLowerCase();
  const allText = `${text}\n${kw.join(' ')}`;
  const isCreatureType = /\bcreature\b/i.test(type);

  // §1: no accessories.
  if (/\btokens?\b/i.test(text) || kw.some((k) => TOKEN_KEYWORDS.has(k)) || hasSig('token')) add('r1-token', '§1', 'creates or references tokens');
  if (hasCounters(text) || kw.some((k) => COUNTER_KEYWORDS.has(k)) || hasSig('counter')) add('r1-counter', '§1', 'uses counters');
  if (tagOnly(['energy'], () => /\{E\}|\benergy\b/i.test(text))) add('r1-energy', '§1', 'uses energy');
  if (hasKw('infect', 'toxic') || tagOnly(['poison'], () => /\bpoison(?:ed|ous)?\b|\btoxic\b|\binfect\b/i.test(allText))) add('r1-poison', '§1', 'uses poison');
  if (hasKw('suspend') || tagOnly(['suspend'], () => /\bsuspend\b/i.test(allText))) add('r1-suspend', '§1', 'uses suspend');
  if (tagOnly(['dice'], () => /\bcoin\b|\bdice\b|\bd\d+\b|\broll\s+(?:a|one|two|three|\d+)\s+(?:d\d+|six-sided die|die)\b/i.test(text))) add('r1-dice', '§1', 'flips coins or rolls dice');
  if (tagOnly(['marker'], () => /\b(?:stickers?|attractions?|contraptions?|emblems?|markers?|tickets?|planechase|scheme|vanguard)\b/i.test(text))) add('r1-marker', '§1', 'needs another accessory');
  const refText = kw.reduce((s, k) => s.replace(new RegExp(`\\b${escapeRe(k)}\\b`, 'gi'), ' '), text)
    .replace(/(?:and\/)?or\s+(?:planeswalkers?|sagas?|rooms?|battles?)\b/gi, ' ');
  const excludedTypeRef = /\b(?:planeswalkers?|sagas?|rooms?|battles?)\b/i;
  if (excludedTypeRef.test(type) || excludedTypeRef.test(refText)) add('r1-type', '§1', 'references an excluded card type');

  // §1: no sleeves or proxies; play as printed.
  if (FACE_LAYOUTS.has(layout) || kw.some((k) => FACE_KEYWORDS.has(k)) || hasSig('face') ||
      /\bface[- ]?down\b|\bturn\b[^.;\n]{0,30}\bface\s+(?:up|down)\b|\bturn\s+(?:it|that card|this card|a card)?\s*over\b|\btransform\b/i.test(text)) {
    add('r1-face', '§1', 'double-faced, flip, or face-down effect');
  }

  // §1: state lives on the cards, no hidden memory.
  const choiceAsEnters = /\bas\b[^.;\n]{0,80}\benters\b[^.;\n]{0,80}\bchoose\b/i;
  const oldChoice = /\bchoose\s+(?:a|an|one)\s+(?:nonland\s+)?(?:card name|creature type|basic land type|land type|card type|type|color|name|word|number)\b|\bchosen\s+(?:color|type|name|creature type|card name)\b/i;
  if (choiceAsEnters.test(text) || tagOnly(['choice'], () => oldChoice.test(text))) {
    add('r1-choice', '§1', 'needs a chosen name, type, or color');
  }
  const stateInType = /\bclass\b|\brooms?\b/i.test(type);
  const stateInText = [
    /\blevel\s+\d+\b/i,
    /\bphases?\s+(?:out|in)\b|\bphasing\b/i,
    /\bmonarch\b|\bthe initiative\b|\bdungeon\b|\bventure into\b|\bdaybound\b|\bnightbound\b|\bday or night\b|\bday becomes night\b|\bnight becomes day\b/i,
    /\b(?:top|bottom)\b[^.;\n]{0,30}\b(?:card|cards)\b[^.;\n]{0,20}\bgraveyard\b/i,
    /\bunlock\b/i,
    /\b(?:for the rest of the game|until end of game|outside the game)\b/i,
  ].some((re) => re.test(text));
  const stateText = stateInType || stateInText;
  const oldState = stateInType || stateInText || GY_ORDER.test(text) || /\bcompanion\b/i.test(text);
  if (hasKw('daybound', 'nightbound', 'companion') || hasSig('state') || stateText || (signals === null && oldState)) {
    add('r1-state', '§1', 'state or memory not readable from the cards');
  }

  // Adventure cards need an unprinted "on an adventure" state in exile that isn't readable from the card.
  if (layout === 'adventure' || /—\s*adventure\b/i.test(type)) {
    add('r1-adventure', '§1', 'adventure card needs an unprinted exile state');
  }

  // Copy/clone effects hide the card's own characteristics and need memory to track.
  if (hasSig('clone') || /\bcop(?:y|ies)\s+of\b/i.test(text)) add('r1-copy', '§1', 'copy/clone effect hides the card\'s characteristics');

  // Leveler-style permanent type/base-P/T changes need an accessory to track; temporary ones end at cleanup.
  if (tagOnly(['leveler'], () => text.split(/[.\n]/).some((clause) => /\bbecomes?\b[^.\n]*\bwith base power and toughness\b/i.test(clause) && !/\buntil end of turn\b|\bthis turn\b/i.test(clause)))) {
    add('r1-leveler', '§1', 'permanent type/base-P/T change needs tracking');
  }

  // §2: the shared library is fixed and opaque. Removing top cards in order is allowed; peeking, revealing-and-leaving, and reordering are not.
  const cyclingVariant = kw.some((k) => k.endsWith('cycling') && k !== 'cycling');
  if (cyclingVariant || hasSig('search') || /\bshuffl\w*\b/i.test(allText) ||
      (signals === null && /\bsearch\w*\b[^.;\n]{0,80}\blibrary\b/i.test(allText))) add('r2-search', '§2', 'searches or shuffles a library');
  if (hasKw('cascade') || hasSig('cascade')) add('r2-cascade', '§2', 'randomizes the bottom of the shared library');
  const putIntoLibrary = /\b(?:puts?|places?|returns?|moves?)\b[^.;\n]{0,120}?\b(?:onto|into|on top of|on the top of|on the bottom of|at the bottom of|to the top of|to the bottom of)\s+(?:(?!\bfrom\b)[^.;\n]){0,35}?\blibrary\b/i;
  const oldTop = /\bscry\b|\bsurveil\b|\bfateseal\b|\breorder\b|\btuck\b/i.test(text) ||
    /\b(?:puts?|places?|returns?|moves?)\b[^.;\n]{0,120}\b(?:onto|into|to|on top of|on the bottom of|at the bottom of)\b[^.;\n]{0,50}\blibrary\b/i.test(text);
  // shortcut: text checks cover private looks and persistent top reveals; conditional reveal-and-leave wording relies on other flags or review, upgrade if a legal card slips through.
  const privateLook = /\blook\w*\b[^.;\n]{0,60}\btop\b/i.test(text);
  const topRevealed = /\btop card\b[^.;\n]{0,60}\brevealed\b/i.test(text);
  if (hasKw('scry', 'surveil', 'fateseal') || hasSig('top') || putIntoLibrary.test(text) || privateLook || topRevealed || (signals === null && oldTop)) {
    add('r2-top', '§2', 'privately looks at or leaves top cards revealed, scries, surveils, tucks, reorders, or puts a card into a library');
  }

  // §3: no acceleration (mana or extra turns); station lands untouchable except tapping, one-time untapping, and returning flicker.
  if (tagOnly(['mana'], () =>
      /\badds?\b[^.;\n]{0,60}\bmana\b|\badds?\s+(?:an?\s+additional\s+)?(?:\{[^}\n]+\}\s*)+|\badd\b[^.;\n]{0,40}\bmana\b|\bproduces?\b[^.;\n]{0,40}(?:\bmana\b|\{[^}\n]+\})/i.test(text))) {
    add('r3-mana', '§3', 'adds mana');
  }
  if (tagOnly(['extra-turn'], () => /\b(?:take|takes)\s+(?:an?\s+|\d+\s+|two\s+|three\s+|four\s+|that many\s+)?extra\s+turns?\b/i.test(text) && !/\bwould\s+(?:take|get)\b/i.test(text))) {
    add('r3-extraturn', '§3', 'grants extra turns');
  }
  const playLandsFrom = /\bplays?\b[^.;\n]{0,60}\blands?\b[^.;\n]{0,60}\b(?:from|off)\b/i;
  const oldLandplay = /\bplays? an additional land\b|\bplays? an extra land\b|\badditional land drop\b|\bplay\s+any\s+number\s+of\s+lands?\b|\bputs?\b[^.;\n]{0,80}\bland\b[^.;\n]{0,80}\bonto the battlefield\b|\bland(?: card)?\b[^.;\n]{0,100}\bonto the battlefield\b|\bplays?\b[^.;\n]{0,60}\blands?\b[^.;\n]{0,60}\b(?:from|off)\b/i;
  if (hasSig('landplay') || playLandsFrom.test(text) || (signals === null && oldLandplay.test(text))) {
    add('r3-landplay', '§3', 'adds land plays or moves a land onto the battlefield');
  }
  let station = hasSig('station');
  if (hasSig('untapper-land') && !hasSig('ritual-untap')) station = true;
  const tempStation = hasSig('station-temp') && !station;
  if (!tempStation) {
    if (/\benchant\s+(?:a\s+|an\s+)?(?:basic\s+)?land\b/i.test(text) || /\btarget\s+(?:a\s+|an\s+|up to one\s+|up to two\s+)?(?:(?:basic|nonbasic|noncreature)\s+)?land\b(?!\s+card)/i.test(text)) station = true;
    if (signals === null) {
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
      for (const m of text.matchAll(/\b(?:destroys?|exiles?|sacrifices?|returns?|bounce)\b[^.;\n]{0,60}\b(?:all|each|any number of)\b[^.;\n]{0,60}\bpermanents?\b/gi)) {
        if (!/\bnonland\b/i.test(m[0])) station = true;
      }
      if (new RegExp(`\\b${LAND_NOUN}\\b[^.;\\n]{0,60}\\b(?:is|are|becomes?|become)\\b[^.;\\n]{0,50}\\bcreatures?\\b|\\banimates?\\b[^.;\\n]{0,40}\\b${LAND_NOUN}\\b`, 'i').test(text)) station = true;
    }
  }
  if (station) add('r3-station', '§3', 'targets or changes a station land');

  // Format setup: no land cards in any zone, no drafting or booster packs, station mana caps colored pips.
  if (/\bland\b/i.test(cardType(card))) add('setup-land', 'Setup', 'land in the library');
  if (/\bland cards?\b/i.test(text)) add('setup-land-card', 'Setup', 'references a land card outside the battlefield');
  if (tagOnly(['draft'], () => /\bdraft(?:s|ed|ing)?\b|\bbooster pack\b/i.test(text))) add('setup-draft', 'Setup', 'draft-matters text does nothing in a Battle Box');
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
  const locked = flags.some((f) => f.id === 'r1-choice');
  const isModal = !locked && bySignal(['modal'], () => /•|\bchoose (?:one|two|three|one or more|one or both|any number)\b[^\n]*—/i.test(text));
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
