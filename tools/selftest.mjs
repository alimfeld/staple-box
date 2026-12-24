// Tiny assert-based self-checks for the pure rule/grouping logic.
import assert from 'node:assert/strict';
import { classify, themeTags, stripReminder, TAG_SIGNAL_GROUPS } from './rules.mjs';
import { groupOfColors, validateConfig, pairKey, tagGroupMap, tagConfigErrors, earlierPrinting, resolveFlags, comparePopularity, cubeIncludedInPopularity, normalizeGuildKey, normalizeTripleKey } from './lib.mjs';

const card = (x, extra = {}) => ({ o: 'x', n: 'X', m: '{1}', v: 1, t: 'Instant', x, k: [], l: 'normal', c: [], i: [], ...extra });
const ids = (c, signals = []) => classify(c, signals).flags.map((f) => f.id);
const has = (c, id, signals = []) => assert.ok(ids(c, signals).includes(id), `expected ${id} on ${JSON.stringify(c.x)}; got ${ids(c, signals)}`);
const not = (c, id, signals = []) => assert.ok(!ids(c, signals).includes(id), `did not expect ${id} on ${JSON.stringify(c.x)}; got ${ids(c, signals)}`);

// Hard rules use Scryfall keywords, type/layout, pips, existing tag signals, and minimal text checks for tokens and library search/shuffle.
not(card('Lightning Bolt deals 3 damage to any target.'), 'r1-token');
has(card('Create a 1/1 white Soldier creature token.'), 'r1-token', ['token']);
has(card('Create a 1/1 white Soldier creature token.'), 'r1-token', []);
has(card('Create a Blood token.'), 'r1-token', []);
has(card('Create a 2/2 white Knight creature token with vigilance.'), 'r1-token', []);
has(card('Living weapon', { t: 'Artifact — Equipment', k: ['Living weapon'] }), 'r1-token');
has(card('When this creature enters, investigate.', { k: ['Investigate'] }), 'r1-token');
not(card('Nontoken creatures you control get +1/+1.', { t: 'Enchantment' }), 'r1-token');
not(card('Whenever this creature attacks, defending player reveals the top card of their library. If it\'s a land card, that player puts it into their hand.'), 'r2-shuffle', []);
not(card('Whenever this creature attacks, defending player reveals the top card of their library. If it\'s a land card, that player puts it into their hand.'), 'r2-shuffle', ['top']);
not(card('Counter target spell.'), 'r1-counter');
has(card('Put a +1/+1 counter on target creature.'), 'r1-counter', ['counter']);
assert.ok(!ids(card('Draw three cards.')).length);
has(card('Search your library for a basic land card, put it onto the battlefield tapped, then shuffle.'), 'r2-shuffle', ['search']);
has(card('Plainscycling {1} ({1}, Discard this card: Search your library for a Plains card, reveal it, put it into your hand, then shuffle.)', { k: ['Plainscycling'] }), 'r2-shuffle');
not(card('Cycling {2} ({2}, Discard this card: Draw a card.)', { k: ['Cycling'] }), 'r2-shuffle');
has(card('Look at the top three cards of your library, then put them back in any order. You may shuffle your library. Draw a card.'), 'r2-shuffle');
not(card('Scry 2.', { k: ['Scry'] }), 'r2-shuffle');
not(card('Look at the top three cards of your library. Put one into your hand and the rest on the bottom of your library in any order.'), 'r2-shuffle', ['top']);
not(card('Put target creature on the bottom of its owner\'s library.'), 'r2-shuffle');
not(card('Cascade', { k: ['Cascade'] }), 'r2-shuffle');
not(card('Reveal cards from the top of your library until you reveal a nonland card with lesser mana value. Put that card into your hand and the rest on the bottom of your library in a random order.'), 'r2-shuffle');
has(card('This creature connives.', { k: ['Connive'] }), 'r1-counter');
has(card('Proliferate.', { k: ['Proliferate'] }), 'r1-counter');
has(card('Eternalize {5}{G}{G}', { k: ['Eternalize'] }), 'r1-token');
has(card('Mobilize 2 (Whenever this creature attacks, create two tapped and attacking 1/1 red Warrior creature tokens. Sacrifice them at the beginning of the next end step.)', { k: ['Mobilize'] }), 'r1-token');
assert.ok(!ids(card('Noncreature spells cost {1} more to cast.')).length);
assert.ok(!ids(card('As CARD enters, choose a color.', { t: 'Enchantment' })).length);
assert.ok(!ids(card('You may have this creature enter as a copy of any creature on the battlefield.')).length);
assert.ok(!ids(card('{R/W}: This creature becomes a Kithkin Spirit with base power and toughness 2/2.')).length);
assert.ok(!ids(card('', { t: 'Creature — Giant // Instant — Adventure', l: 'adventure' })).length);
assert.ok(!ids(card('Its controller manifests the top card of their library.', { k: ['Manifest'] })).length);
has(card('', { l: 'transform' }), 'r1-face');
has(card('', { k: ['Transform'] }), 'r1-face');
not(card('', { l: 'flip' }), 'r1-face');
not(card('', { t: 'Creature — Hulk', k: ['Morph'] }), 'r1-face');
has(card('X', { m: '{W}{W}{W}{W}' }), 'setup-pips');
has(card('Ability costs {W}{W}{W}{W}.'), 'setup-pips');
not(card('X', { m: '{W/U}{W/U}{W/U}{W/U}' }), 'setup-pips');
has(card('Flip a coin. If you win the flip, draw a card.'), 'r1-dice', ['dice']);
not(card('Scry 2.', { k: ['Scry'] }), 'r2-shuffle');
not(card('Surveil 1.', { k: ['Surveil'] }), 'r2-shuffle');
not(card('Look at the top card of target player\'s library.'), 'r2-shuffle', ['top']);
not(card('Play with the top card of your library revealed.'), 'r2-shuffle', ['top']);
not(card('When Vendilion Clique enters, look at target player\'s hand. You may choose a nonland card from it. If you do, that player reveals the chosen card, puts it on the bottom of their library, then draws a card.'), 'r2-shuffle', ['top']);
not(card('Mill three cards.', { k: ['Mill'] }), 'r2-shuffle');
not(card('Dredge 3', { k: ['Dredge', 'Mill'] }), 'r2-shuffle');
has(card('', { t: 'Land' }), 'setup-land');
not(card('Scry 1', { t: 'Creature — Human Wizard' }), 'setup-land');
has(card('Draft this card face up.\nAs you draft a card, you may draft an additional card from that booster pack.'), 'setup-draft', ['draft']);
has(card('Open a sealed Magic booster pack, reveal the cards, and put one of them into your hand.'), 'setup-draft', ['draft']);
not(card('When CARD enters, draw a card.'), 'setup-draft');

// Reminder stripping handles nested parens.
assert.equal(stripReminder('Draw a card. (Outer (nested) reminder.) End.').replace(/\s+/g, ' ').trim(), 'Draw a card. End.');
assert.ok(!ids(card('X', { t: 'Enchantment — Class' })).length);
assert.ok(!ids(card('X', { t: 'Enchantment — Room' })).length);
has(card('X', { k: ['Companion'] }), 'setup-companion');

// Keyword priority fixes.
has(card('', { t: 'Artifact — Equipment', k: ['For Mirrodin!', 'Equip'] }), 'r1-token');
has(card('X', { k: ['Plainscycling'] }), 'r2-shuffle');
has(card('X', { k: ['Plainscycling'] }), 'setup-land-assume');
has(card('X', { k: ['Basic landcycling'] }), 'r2-shuffle');
has(card('X', { k: ['Basic landcycling'] }), 'setup-land-assume');
has(card('Search your library for a basic land card, put it onto the battlefield tapped, then shuffle.'), 'setup-land-assume');
has(card('Draw a card. You may put a land card from your hand onto the battlefield.'), 'setup-land-assume');
has(card('You may play an additional land this turn. Draw a card.'), 'setup-land-assume');
not(card('Target player reveals their hand. You choose a nonland card from it.'), 'setup-land-assume');
not(card('Destroy target land.'), 'setup-land-assume');
not(card('Whenever a land you control enters, draw a card.'), 'setup-land-assume');
not(card('X', { k: ['Cycling'] }), 'r2-shuffle');
not(card('', { t: 'Creature — Eldrazi', k: ['Battle Cannon'] }), 'r1-type');
not(card('Boros Charm deals 4 damage to target player or planeswalker.'), 'r1-type');
not(card('Destroy target creature or planeswalker.'), 'r1-type');
not(card('Deals 4 damage divided as you choose among any number of target creatures and/or planeswalkers.'), 'r1-type');
not(card('Destroy target planeswalker.'), 'r1-type');
not(card('Each opponent sacrifices a planeswalker of their choice.'), 'r1-type');
has(card('', { t: 'Legendary Planeswalker — Jace' }), 'r1-type');
has(card('', { t: 'Enchantment — Saga' }), 'r1-type');
has(card('', { t: 'Battle — Siege' }), 'r1-type');
assert.equal(classify(card('Choose two target creature cards in your graveyard. Return them to your hand.')).modal, false);

// Keyword and tag-signal replacements.
has(card('Fabricate 2', { k: ['Fabricate'] }), 'r1-token');
has(card('Offspring {4}', { k: ['Offspring'] }), 'r1-token');
has(card('Endure 1', { k: ['Endure'] }), 'r1-token');
has(card('Fabricate 1', { k: ['Fabricate'] }), 'r1-counter');
has(card('Level up {W}', { k: ['Level Up'] }), 'r1-counter');
has(card('Ravenous', { k: ['Ravenous'] }), 'r1-counter');
has(card('Earthbend 2', { k: ['Earthbend'] }), 'r1-counter');
not(card('When this creature enters, counter up to one target activated or triggered ability.'), 'r1-counter');
assert.ok(!ids(card('Counter target spell. If that spell is countered this way, put it on top of its owner\'s library instead of into that player\'s graveyard.')).length);
has(card('Create three tokens that are copies of it.'), 'r1-token');
assert.ok(!classify(card('Spells cost {1} more to cast.'), ['tax']).flags.length);
assert.ok(!classify(card('Scry 1.'), ['top']).flags.some((f) => f.id === 'r2-shuffle'));
assert.ok(classify(card('Draw a card, then shuffle your library.'), []).flags.some((f) => f.id === 'r2-shuffle'));

// Signals: hard rules use tags/keywords plus the token text check; role/theme stats keep regex fallback for descriptive data.
assert.ok(classify(card('Destroy target creature.'), ['removal']).roles.includes('removal'));
assert.ok(classify(card(''), ['draft']).flags.some((f) => f.id === 'setup-draft'));
assert.ok(classify(card('Destroy target creature.'), []).roles.includes('removal'));
assert.ok(classify(card('Destroy target creature.')).roles.includes('removal'));
assert.ok(classify(card(''), ['modal']).modal);
assert.ok(themeTags(card(''), ['graveyard-hate']).has('graveyard-specific'));
const sigTags = tagGroupMap(
  [{ name: 'removal', roots: [{ id: 't1', slug: 'spot-removal' }] }],
  [
    { id: 't1', parent_ids: [], taggings: [{ oracle_id: 'a', weight: 'strong' }] },
    { id: 't2', parent_ids: ['t1'], taggings: [{ oracle_id: 'b', weight: 'median' }, { oracle_id: 'c', weight: 'weak' }] },
  ],
  new Set(['a', 'b', 'c', 'z']),
);
assert.deepEqual(sigTags, { a: ['removal'], b: ['removal'] });
const searchSig = tagGroupMap(TAG_SIGNAL_GROUPS.filter((g) => g.name === 'search'), [
  { id: '2985debe-a8e9-490b-87ba-56a673d87bda', slug: 'force-shuffle', parent_ids: [], child_ids: [], taggings: [{ oracle_id: 'a', weight: 'median' }] },
  { id: '2dd4acda-3e47-4bf2-91e4-d128271c13dc', slug: 'other', parent_ids: [], child_ids: [], taggings: [{ oracle_id: 'b', weight: 'median' }] },
], new Set(['a', 'b']));
assert.deepEqual(searchSig, { a: ['search'] });
const poisonSig = tagGroupMap(TAG_SIGNAL_GROUPS.filter((g) => g.name === 'poison'), [
  { id: '4a498561-a13c-4c55-ab24-28a2f6b99e85', slug: 'poison-mechanics', parent_ids: [], child_ids: ['t2'], taggings: [{ oracle_id: 'c', weight: 'median' }] },
  { id: 't2', slug: 'poison-child', parent_ids: ['4a498561-a13c-4c55-ab24-28a2f6b99e85'], child_ids: [], taggings: [{ oracle_id: 'd', weight: 'median' }] },
], new Set(['c', 'd']));
assert.deepEqual(poisonSig, { c: ['poison'], d: ['poison'] });
const suspendSig = tagGroupMap(TAG_SIGNAL_GROUPS.filter((g) => g.name === 'suspend'), [
  { id: 's1', slug: 'gives-suspend', parent_ids: [], child_ids: ['s2'], taggings: [{ oracle_id: 'a', weight: 'median' }] },
  { id: 's2', slug: 'suspend-child', parent_ids: ['s1'], child_ids: [], taggings: [{ oracle_id: 'b', weight: 'median' }] },
  { id: 's3', slug: 'nope', parent_ids: [], child_ids: [], taggings: [{ oracle_id: 'c', weight: 'median' }] },
], new Set(['a', 'b', 'c']));
assert.deepEqual(suspendSig, { a: ['suspend'] });
assert.deepEqual(tagGroupMap(
  [{ name: 'exact', slugs: ['leaf'] }],
  [
    { id: 't1', slug: 'leaf', parent_ids: [], taggings: [{ oracle_id: 'a', weight: 'strong' }, { oracle_id: 'b', weight: 'weak' }] },
    { id: 't2', slug: 'child', parent_ids: ['t1'], taggings: [{ oracle_id: 'b', weight: 'strong' }] },
  ],
  new Set(['a', 'b']),
), { a: ['exact'] });

const dualTags = themeTags(card('Destroy target artifact or enchantment.'));
assert.ok(dualTags.has('artifact-specific') && dualTags.has('enchantment-specific'));
const touchTags = themeTags(card('When this enchantment enters, exile up to one target artifact or creature until this enchantment leaves the battlefield.'));
assert.ok(touchTags.has('artifact-specific'));
assert.ok(!touchTags.has('enchantment-specific'));
const universalTags = themeTags(card('Destroy target nonland permanent.'));
assert.ok(universalTags.has('artifact-generic') && universalTags.has('enchantment-generic'));
assert.ok(!universalTags.has('artifact-specific') && !universalTags.has('enchantment-specific'));
assert.ok(themeTags(card('', { t: 'Artifact' })).has('artifact-enabler'));
const colorlessTags = themeTags(card('{1}, Sacrifice this creature: Destroy target colorless nonland permanent.', { t: 'Creature' }));
assert.ok(colorlessTags.has('artifact-specific') && !colorlessTags.has('enchantment-specific') && !colorlessTags.has('enchantment-generic'));
assert.ok(themeTags(card('Exile all graveyards.')).has('graveyard-specific'));
const vortexTags = themeTags(card('If a player would gain life, that player gains no life instead.'));
assert.ok(vortexTags.has('lifegain-specific') && !vortexTags.has('lifegain-enabler'));
assert.ok(themeTags(card('You gain 2 life.')).has('lifegain-enabler'));
assert.ok(themeTags(card('', { t: 'Creature — Spider', k: ['Reach'] })).has('flying-specific'));
assert.ok(themeTags(card('', { t: 'Creature — Bird', k: ['Flying'] })).has('flying-enabler'));
assert.ok(themeTags(card('Destroy target creature.')).has('flying-generic'));
assert.ok(!themeTags(card('Destroy target creature.')).has('flying-specific'));
assert.ok(themeTags(card('Target player discards a card.')).has('discard-enabler'));
assert.ok(themeTags(card('Gain control of target creature.')).has('theft-enabler'));
assert.ok(themeTags(card('Draw two cards.')).has('draw-enabler'));
assert.ok(!themeTags(card('Draw two cards.')).has('draw-specific'));
assert.ok(themeTags(card('Target player mills two cards.')).has('mill-enabler'));
assert.ok(themeTags(card('Put the top three cards of your library into your graveyard.')).has('mill-enabler'));
assert.ok(!themeTags(card('Draw two cards.')).has('mill-enabler'));
assert.ok(themeTags(card('Return target creature card from your graveyard to the battlefield.')).has('reanimate-enabler'));
assert.ok(themeTags(card('Deals 3 damage to any target.')).has('burn-enabler'));
assert.ok(themeTags(card('Counter target instant or sorcery spell.')).has('spellslinger-enabler'));
assert.ok(themeTags(card('Players can\'t draw more than one card each turn.')).has('draw-specific'));
assert.ok(themeTags(card('Whenever an opponent draws their second card each turn, you draw a card.')).has('draw-enabler'));
assert.ok(themeTags(card('Destroy target artifact.'), ['artifact-answer']).has('artifact-specific'));
assert.ok(themeTags(card('Destroy target nonland permanent.'), ['artifact-answer', 'nonland-answer']).has('artifact-generic') && !themeTags(card('Destroy target nonland permanent.'), ['artifact-answer', 'nonland-answer']).has('artifact-specific'));

assert.equal(groupOfColors([]), 'C');
assert.equal(groupOfColors(['W']), 'W');
assert.equal(groupOfColors(['W', 'U']), 'M:WU');
assert.equal(groupOfColors(['U', 'W']), 'M:WU');
assert.equal(pairKey('U', 'W'), 'WU');
assert.equal(groupOfColors(['W', 'U', 'B']), 'X:WUB');

const cfg = { total: 180, structure: { creaturesMin: 82, creaturesMax: 94 }, cube: { maxAgeYears: 1 }, station: { basics: ['a'], duals: ['b'] } };
assert.deepEqual(validateConfig(cfg), []);
assert.ok(validateConfig({ ...cfg, structure: { creaturesMin: 82, creaturesMax: 200 } }).length);
assert.ok(validateConfig({ ...cfg, structure: { creaturesMin: 94, creaturesMax: 82 } }).length);
assert.ok(validateConfig({ ...cfg, total: 0 }).length);
assert.ok(validateConfig({ ...cfg, cube: { maxAgeYears: 0 } }).length);
const landlessCfg = { ...cfg, cube: { maxAgeYears: 1, landlessOnly: true, minCards: 90, minFollowing: 0 } };
assert.deepEqual(validateConfig(landlessCfg), []);
assert.ok(validateConfig({ ...cfg, cube: { maxAgeYears: 1, landlessOnly: 'yes' } }).length);
assert.ok(validateConfig({ ...cfg, cube: { maxAgeYears: 1, minCards: 0 } }).length);
assert.deepEqual(validateConfig({ ...cfg, cube: { maxAgeYears: 1, minCards: 90, maxCards: 720, minFollowing: 2 } }), []);
assert.ok(validateConfig({ ...cfg, cube: { maxAgeYears: 1, maxCards: 0 } }).length);
assert.ok(validateConfig({ ...cfg, cube: { maxAgeYears: 1, minCards: 720, maxCards: 540 } }).length);
assert.ok(validateConfig({ ...cfg, cube: { maxAgeYears: 1, minFollowing: -1 } }).length);
const popFilter = { landlessOnly: true, minCards: 2 };
assert.equal(cubeIncludedInPopularity(popFilter, new Set(['a', 'b']), new Set(['b'])), false);
assert.equal(cubeIncludedInPopularity(popFilter, new Set(['a', 'b']), new Set(['c'])), true);
assert.equal(cubeIncludedInPopularity(popFilter, new Set(['a']), new Set(['c'])), false);
assert.equal(cubeIncludedInPopularity(cfg.cube, new Set(), new Set(['c'])), true);
assert.equal(cubeIncludedInPopularity({ maxCards: 3 }, new Set(['a', 'b', 'c', 'd']), new Set()), false);
assert.equal(cubeIncludedInPopularity({ minFollowing: 2 }, new Set(['a']), new Set(), 1), false);
assert.equal(cubeIncludedInPopularity({ minFollowing: 2 }, new Set(['a']), new Set(), 2), true);
assert.equal(normalizeGuildKey('UW'), 'WU');
assert.equal(normalizeGuildKey('WG'), 'GW');
assert.equal(normalizeGuildKey('WW'), null);
assert.equal(normalizeTripleKey('GWU'), 'WUG');
assert.equal(normalizeTripleKey('RGW'), 'WRG');
assert.equal(normalizeTripleKey('WWU'), null);
const boundedCfg = { ...cfg, structure: { ...cfg.structure, colors: { W: { min: 20, max: 30 } }, guilds: { WU: { min: 2, max: 2 } } } };
assert.deepEqual(validateConfig(boundedCfg), []);
assert.deepEqual(validateConfig({ ...boundedCfg, structure: { ...boundedCfg.structure, multicolor: { min: 20, max: 30 } } }), []);
assert.ok(validateConfig({ ...boundedCfg, structure: { ...boundedCfg.structure, multicolor: { min: 30, max: 20 } } }).length);
assert.deepEqual(validateConfig({ ...boundedCfg, structure: { ...boundedCfg.structure, colorless: { min: 8, max: 8 } } }), []);
assert.ok(validateConfig({ ...boundedCfg, structure: { ...boundedCfg.structure, colors: { C: { min: 8, max: 8 } } } }).length);
assert.ok(validateConfig({ ...boundedCfg, structure: { ...boundedCfg.structure, colorless: { min: 9, max: 8 } } }).length);
assert.ok(validateConfig({ ...boundedCfg, structure: { ...boundedCfg.structure, colors: { X: { min: 1, max: 2 } } } }).length);
assert.ok(validateConfig({ ...boundedCfg, structure: { ...boundedCfg.structure, colors: { W: { min: 31, max: 30 } } } }).length);
assert.ok(validateConfig({ ...boundedCfg, structure: { ...boundedCfg.structure, guilds: { ZZ: { min: 1, max: 1 } } } }).length);
assert.ok(validateConfig({ ...boundedCfg, structure: { ...boundedCfg.structure, guilds: { WU: { min: 2, max: 2 }, UW: { min: 1, max: 1 } } } }).length);
const tripleCfg = { ...boundedCfg, structure: { ...boundedCfg.structure, triples: { WUB: { min: 0, max: 1 } } } };
assert.deepEqual(validateConfig(tripleCfg), []);
assert.ok(validateConfig({ ...tripleCfg, structure: { ...tripleCfg.structure, triples: { WWU: { min: 0, max: 1 } } } }).length);
assert.ok(validateConfig({ ...tripleCfg, structure: { ...tripleCfg.structure, triples: { WUB: { min: 0, max: 1 }, BUW: { min: 0, max: 1 } } } }).length);

const pr = (x) => ({ released_at: '2024-01-01', promo: false, variation: false, border_color: 'black', frame_effects: [], full_art: false, collector_number: '1', set: 's', ...x });
assert.ok(earlierPrinting(pr({ released_at: '1993-08-05', collector_number: '286', set: 'lea' }), pr({ released_at: '2019-07-12', collector_number: '337', set: 'm20' })));
assert.ok(earlierPrinting(pr({}), pr({ promo: true, released_at: '2023-12-31' })));
assert.ok(earlierPrinting(pr({ collector_number: '33' }), pr({ collector_number: '331' })));
assert.ok(earlierPrinting(pr({ collector_number: '2' }), pr({ collector_number: '10' })));
assert.ok(earlierPrinting(pr({}), pr({ border_color: 'borderless' })));
assert.ok(earlierPrinting(pr({}), pr({ frame_effects: ['showcase'] })));
assert.ok(earlierPrinting(pr({ set: 'lcc', collector_number: '86' }), pr({ set: 'lcc', collector_number: '54', frame_effects: ['extendedart'] })));
assert.ok(earlierPrinting(pr({}), pr({ full_art: true })));
assert.ok(earlierPrinting(pr({}), pr({ variation: true })));

assert.deepEqual(tagConfigErrors(
  [{ name: 'g', roots: [{ id: 't1', slug: 'root' }], slugs: ['child'] }],
  [
    { id: 't1', slug: 'root', parent_ids: [], child_ids: ['t2'] },
    { id: 't2', slug: 'child', parent_ids: ['t1'], child_ids: [] },
  ],
), []);
assert.ok(tagConfigErrors([{ name: 'g', roots: [{ id: 'x', slug: 'root' }] }], [{ id: 't1', slug: 'root', parent_ids: [], child_ids: [] }]).length);
assert.ok(tagConfigErrors([{ name: 'g', roots: [{ id: 't1', slug: 'renamed' }] }], [{ id: 't1', slug: 'root', parent_ids: [], child_ids: [] }]).length);
assert.ok(tagConfigErrors([{ name: 'g', slugs: ['missing'] }], [{ id: 't1', slug: 'root', parent_ids: [], child_ids: [] }]).length);
assert.ok(tagConfigErrors([], [{ id: 't1', slug: 'root', parent_ids: ['nope'], child_ids: [] }]).length);
assert.ok(tagConfigErrors([], [{ id: 't1', slug: 'root', parent_ids: [], child_ids: ['t2'] }, { id: 't2', slug: 'child', parent_ids: [], child_ids: [] }]).length);

// Override semantics: include waives rule flags, exclude does not; popularity is raw staple count then name.
const clsStub = { name: 'Test Card', flags: [{ id: 'setup-pips', rule: 'Setup', label: 'test flag' }] };
const included = resolveFlags(clsStub, [{ card: 'Test Card', action: 'include', reason: 'test' }]);
assert.equal(included.active.length, 0);
assert.equal(included.waived.length, 1);
const excluded = resolveFlags(clsStub, [{ card: 'Test Card', action: 'exclude', reason: 'test' }]);
assert.equal(excluded.active.length, 1);
assert.equal(excluded.waived.length, 0);
const statsStub = { counts: { a: 100, b: 200, c: 100 } };
const cardsStub = [{ o: 'a', n: 'Alpha' }, { o: 'b', n: 'Beta' }, { o: 'c', n: 'Gamma' }];
assert.deepEqual([...cardsStub].sort((x, y) => comparePopularity(x, y, statsStub)).map((c) => c.n), ['Beta', 'Alpha', 'Gamma']);

console.log('selftest OK');
