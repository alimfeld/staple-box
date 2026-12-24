// Tiny assert-based self-checks for the pure rule/grouping logic.
import assert from 'node:assert/strict';
import { classify, themeTags, stripReminder, TAG_SIGNAL_GROUPS } from './rules.mjs';
import { groupOfColors, validateConfig, pairKey, tagGroupMap, tagConfigErrors, earlierPrinting, resolveFlags, comparePopularity, cubeIncludedInPopularity, normalizeGuildKey, normalizeTripleKey } from './lib.mjs';

const card = (x, extra = {}) => ({ o: 'x', n: 'X', m: '{1}', v: 1, t: 'Instant', x, k: [], l: 'normal', c: [], i: [], ...extra });
const ids = (c, signals = []) => classify(c, signals).flags.map((f) => f.id);
const has = (c, id, signals = []) => assert.ok(ids(c, signals).includes(id), `expected ${id} on ${JSON.stringify(c.x)}; got ${ids(c, signals)}`);
const not = (c, id, signals = []) => assert.ok(!ids(c, signals).includes(id), `did not expect ${id} on ${JSON.stringify(c.x)}; got ${ids(c, signals)}`);

// Hard rules use Scryfall keywords, type/layout, pips, existing tag signals, and minimal text checks for tokens and bottom-of-library.
not(card('Lightning Bolt deals 3 damage to any target.'), 'r1-token');
has(card('Create a 1/1 white Soldier creature token.'), 'r1-token', ['token']);
has(card('Create a 1/1 white Soldier creature token.'), 'r1-token', []);
has(card('Create a Blood token.'), 'r1-token', []);
has(card('Create a 2/2 white Knight creature token with vigilance.'), 'r1-token', []);
has(card('Living weapon', { t: 'Artifact — Equipment', k: ['Living weapon'] }), 'r1-token');
has(card('When this creature enters, investigate.', { k: ['Investigate'] }), 'r1-token');
not(card('Nontoken creatures you control get +1/+1.', { t: 'Enchantment' }), 'r1-token');
not(card('Whenever this creature attacks, defending player reveals the top card of their library. If it\'s a land card, that player puts it into their hand.'), 'r2-top', []);
has(card('Whenever this creature attacks, defending player reveals the top card of their library. If it\'s a land card, that player puts it into their hand.'), 'r2-top', ['top']);
not(card('Counter target spell.'), 'r1-counter');
has(card('Put a +1/+1 counter on target creature.'), 'r1-counter', ['counter']);
assert.ok(!ids(card('Draw three cards.')).length);
has(card('Take an extra turn after this one.'), 'r3-extraturn', ['extra-turn']);
has(card('Target player takes two extra turns after this one.'), 'r3-extraturn', ['extra-turn']);
not(card('If a player would take an extra turn, skip that turn instead.'), 'r3-extraturn');
has(card('Search your library for a basic land card, put it onto the battlefield tapped, then shuffle.'), 'r2-search', ['search']);
has(card('Plainscycling {1} ({1}, Discard this card: Search your library for a Plains card, reveal it, put it into your hand, then shuffle.)', { k: ['Plainscycling'] }), 'r2-search');
not(card('Cycling {2} ({2}, Discard this card: Draw a card.)', { k: ['Cycling'] }), 'r2-search');
has(card('You may play any number of lands on each of your turns.'), 'r3-landplay', ['landplay']);
has(card('Whenever enchanted land is tapped for mana, its controller adds an additional {G}.'), 'r3-mana', ['mana']);
has(card('Enchant land', { t: 'Enchantment — Aura' }), 'r3-station', ['station']);
has(card('This creature connives.', { k: ['Connive'] }), 'r1-counter');
has(card('Proliferate.', { k: ['Proliferate'] }), 'r1-counter');
has(card('Eternalize {5}{G}{G}', { k: ['Eternalize'] }), 'r1-token');
has(card('Mobilize 2 (Whenever this creature attacks, create two tapped and attacking 1/1 red Warrior creature tokens. Sacrifice them at the beginning of the next end step.)', { k: ['Mobilize'] }), 'r1-token');
has(card('You may play a land card from your graveyard.'), 'r3-landplay', ['landplay']);
has(card('Reveal the top card of your library. If it\'s a land card, put it onto the battlefield.'), 'r3-landplay', ['landplay']);
has(card('You may play lands from the top of your library.'), 'r3-landplay', ['landplay']);
not(card('Return target nonland permanent card from your graveyard to your hand.'), 'r3-landplay');
has(card('Target land becomes a 3/3 creature until end of turn. It is still a land.'), 'r3-station', ['station']);
not(card('Target nonland permanent gets -3/-3 until end of turn.'), 'r3-station');
assert.ok(!ids(card('Noncreature spells cost {1} more to cast.')).length);
has(card('Add {G}.'), 'r3-mana', ['mana']);
not(card('Spells you cast cost {1} less to cast.'), 'r3-mana');
has(card('As CARD enters, choose a color.', { t: 'Enchantment' }), 'r1-choice', ['choice']);
not(card('{T}: Target creature you control gains protection from the color of your choice until end of turn.'), 'r1-choice');
not(card('Target creature gets +1/+1 for as long as you control a Forest.'), 'r1-state');
not(card('Exile target creature. Return it to the battlefield under its owner\'s control at the beginning of the next end step.'), 'r1-state');
has(card('', { t: 'Creature — Giant // Instant — Adventure', l: 'adventure' }), 'r1-adventure');
has(card('', { t: 'Creature — Giant // Instant — Adventure' }), 'r1-adventure');
not(card('Destroy target artifact or enchantment.'), 'r1-adventure');
has(card('You may have this creature enter as a copy of any creature on the battlefield.'), 'r1-copy', ['clone']);
not(card('Copy target instant or sorcery spell. You may choose new targets for the copy.'), 'r1-copy');
has(card('{R/W}: This creature becomes a Kithkin Spirit with base power and toughness 2/2.'), 'r1-leveler', ['leveler']);
not(card('Until end of turn, this creature becomes a Dragon with base power and toughness 4/4.'), 'r1-leveler');
has(card('X', { m: '{W}{W}{W}{W}' }), 'setup-pips');
has(card('Ability costs {W}{W}{W}{W}.'), 'setup-pips');
not(card('X', { m: '{W/U}{W/U}{W/U}{W/U}' }), 'setup-pips');
has(card('Flip a coin. If you win the flip, draw a card.'), 'r1-dice', ['dice']);
has(card('Scry 2.', { k: ['Scry'] }), 'r2-top');
not(card('Exile the top card of your library. You may play it this turn.'), 'r2-top');
has(card('Look at the top three cards of your library. Put one into your hand and the rest on the bottom of your library in any order.'), 'r2-top', ['top']);
has(card('Look at the top three cards of your library. Put one into your hand and the rest on the bottom of your library in any order.'), 'r2-top');
has(card('Put target creature on the bottom of its owner\'s library.'), 'r2-top');
has(card('Look at the top card of target player\'s library.'), 'r2-top', ['top']);
has(card('Surveil 1.', { k: ['Surveil'] }), 'r2-top');
has(card('Play with the top card of your library revealed.'), 'r2-top', ['top']);
not(card('Reveal the top card of your library and put it into your hand.'), 'r2-top');
has(card('When Vendilion Clique enters, look at target player\'s hand. You may choose a nonland card from it. If you do, that player reveals the chosen card, puts it on the bottom of their library, then draws a card.'), 'r2-top', ['top']);
not(card('Mill three cards.'), 'r2-top');
not(card('Mill three cards.', { k: ['Mill'] }), 'r2-top');
not(card('Dredge 3', { k: ['Dredge', 'Mill'] }), 'r2-top');
has(card('Cascade', { k: ['Cascade'] }), 'r2-cascade');
has(card('Each player sacrifices a land.'), 'r3-station', ['station']);
has(card('All lands you control become 1/1 creatures until end of turn. They\'re still lands.'), 'r3-station', ['station']);
has(card('When this creature enters, return a permanent you control to its owner\'s hand.'), 'r3-station', ['station']);
not(card('Return target permanent card with mana value 3 or less from your graveyard to the battlefield.'), 'r3-station');
not(card('Return target nonland permanent to its owner\'s hand.'), 'r3-station');
has(card('{T}: Untap target Forest.'), 'r3-station', ['untapper-land']);
has(card('Each player chooses a number of lands they control equal to the number of lands controlled by the player who controls the fewest, then sacrifices the rest.'), 'r3-station', ['station']);
not(card('Creatures you control get +1/+1 as long as you control a Forest.'), 'r3-station');
has(card('Destroy target permanent.'), 'r3-station', ['station']);
not(card('Destroy target nonland permanent.'), 'r3-station');
has(card('Return target permanent to its owner\'s hand.'), 'r3-station', ['station']);
not(card('Return target creature to its owner\'s hand.'), 'r3-station');
not(card('Draw two cards, then discard two cards. Untap up to three lands.'), 'r3-station');
not(card('Return target creature to its owner\'s hand. Untap up to two lands.'), 'r3-station');
has(card('Untap target permanent you control.'), 'r3-station', ['station']);
not(card('Untap target nonland permanent.'), 'r3-station');
not(card('Untap all permanents you control.'), 'r3-station');
has(card('', { t: 'Land' }), 'setup-land');
not(card('Scry 1', { t: 'Creature — Human Wizard' }), 'setup-land');
has(card('Draft this card face up.\nAs you draft a card, you may draft an additional card from that booster pack.'), 'setup-draft', ['draft']);
has(card('Open a sealed Magic booster pack, reveal the cards, and put one of them into your hand.'), 'setup-draft', ['draft']);
not(card('When CARD enters, draw a card.'), 'setup-draft');

// Reminder stripping handles nested parens.
assert.equal(stripReminder('Draw a card. (Outer (nested) reminder.) End.').replace(/\s+/g, ' ').trim(), 'Draw a card. End.');
has(card('X', { t: 'Enchantment — Class' }), 'r1-state');
has(card('X', { t: 'Enchantment — Room' }), 'r1-state');
has(card('X', { k: ['Companion'] }), 'r1-state');

// Keyword priority fixes.
has(card('', { t: 'Artifact — Equipment', k: ['For Mirrodin!', 'Equip'] }), 'r1-token');
has(card('Its controller manifests the top card of their library.', { k: ['Manifest'] }), 'r1-face');
has(card('X', { k: ['Plainscycling'] }), 'r2-search');
not(card('', { t: 'Creature — Eldrazi', k: ['Battle Cannon'] }), 'r1-type');
not(card('Boros Charm deals 4 damage to target player or planeswalker.'), 'r1-type');
not(card('Destroy target creature or planeswalker.'), 'r1-type');
not(card('Deals 4 damage divided as you choose among any number of target creatures and/or planeswalkers.'), 'r1-type');
not(card('Destroy target planeswalker.'), 'r1-type');
not(card('Each opponent sacrifices a planeswalker of their choice.'), 'r1-type');
has(card('Destroy target creature or planeswalker.'), 'r1-type', ['planeswalker-target']);
has(card('Counter target creature or planeswalker spell.'), 'r1-type', ['planeswalker-target']);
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
assert.ok(!classify(card('Counter target spell. If that spell is countered this way, put it on top of its owner\'s library instead of into that player\'s graveyard.'), []).flags.some((f) => f.id === 'r1-state'));
has(card('You may have this creature enter as a copy of any creature on the battlefield.'), 'r1-copy', ['clone']);
not(card('You may have this creature enter as a copy of any creature on the battlefield.'), 'r1-copy', []);
has(card('Create three tokens that are copies of it.'), 'r1-copy', ['clone']);
assert.ok(classify(card('Add {G}.'), ['mana']).flags.some((f) => f.id === 'r3-mana'));
assert.ok(!classify(card('Creature spells cost {1} more to cast.'), []).flags.some((f) => f.id === 'r3-mana'));
assert.ok(classify(card('You may play lands from your graveyard.'), ['landplay']).flags.some((f) => f.id === 'r3-landplay'));
assert.ok(classify(card('Destroy target land.'), ['station']).flags.some((f) => f.id === 'r3-station'));
assert.ok(!classify(card('Destroy target nonland permanent.'), []).flags.some((f) => f.id === 'r3-station'));
assert.ok(classify(card('Enchant land'), ['station']).flags.some((f) => f.id === 'r3-station'));
assert.ok(!classify(card('Spells cost {1} more to cast.'), ['tax']).flags.length);
assert.ok(classify(card('Scry 1.'), ['top']).flags.some((f) => f.id === 'r2-top'));
assert.ok(!classify(card('Mill three cards.'), []).flags.some((f) => f.id === 'r2-top'));
const ritualUntap = card('Draw two cards, then discard two cards. Untap up to three lands.');
assert.ok(!classify(ritualUntap, ['untapper-land', 'ritual-untap']).flags.some((f) => f.id === 'r3-station'));
assert.ok(classify(ritualUntap, ['untapper-land']).flags.some((f) => f.id === 'r3-station'));
assert.ok(classify(card('Gain control of target permanent.'), ['station']).flags.some((f) => f.id === 'r3-station'));
assert.ok(classify(card('Untap target permanent.'), ['station']).flags.some((f) => f.id === 'r3-station'));
assert.ok(!classify(card('Tap target permanent.'), ['station-temp']).flags.some((f) => f.id === 'r3-station'));
assert.ok(!classify(card('Tap target land.'), ['station-temp']).flags.some((f) => f.id === 'r3-station'));
assert.ok(!classify(card('Exile another target permanent. Return that card to the battlefield at the beginning of the next end step.'), ['station-temp']).flags.some((f) => f.id === 'r3-station'));
assert.ok(classify(card('Tap target permanent.'), ['station', 'station-temp']).flags.some((f) => f.id === 'r3-station'));

// Signals: hard rules use tags/keywords plus the token text check; role/theme stats keep regex fallback for descriptive data.
assert.ok(classify(card('Destroy target creature.'), ['removal']).roles.includes('removal'));
assert.ok(classify(card(''), ['draft']).flags.some((f) => f.id === 'setup-draft'));
assert.ok(classify(card('Life text'), ['station']).flags.some((f) => f.id === 'r3-station'));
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
const stationSig = tagGroupMap(TAG_SIGNAL_GROUPS.filter((g) => g.name === 'station'), [
  { id: '9eb8eaa8-5821-4a40-b49e-f3fe2c1b390a', slug: 'theft-permanent', parent_ids: [], child_ids: [], taggings: [{ oracle_id: 'a', weight: 'median' }] },
  { id: '2dd4acda-3e47-4bf2-91e4-d128271c13dc', slug: 'untapper-permanent', parent_ids: [], child_ids: [], taggings: [{ oracle_id: 'b', weight: 'median' }] },
], new Set(['a', 'b']));
assert.deepEqual(stationSig, { a: ['station'] });
const stationTempSig = tagGroupMap(TAG_SIGNAL_GROUPS.filter((g) => g.name === 'station-temp'), [
  { id: '73a27d8b-e267-47dc-887c-8f9a2a2f3e1e', slug: 'tapper-land', parent_ids: [], child_ids: ['t2'], taggings: [{ oracle_id: 'c', weight: 'median' }] },
  { id: 't2', slug: 'tapper-permanent', parent_ids: ['73a27d8b-e267-47dc-887c-8f9a2a2f3e1e'], child_ids: [], taggings: [{ oracle_id: 'd', weight: 'median' }] },
], new Set(['c', 'd']));
assert.deepEqual(stationTempSig, { c: ['station-temp'], d: ['station-temp'] });
const untapSig = tagGroupMap(TAG_SIGNAL_GROUPS.filter((g) => g.name === 'untapper-land' || g.name === 'ritual-untap'), [
  { id: 'u1', slug: 'untapper-land', parent_ids: [], child_ids: ['u2'], taggings: [{ oracle_id: 'a', weight: 'median' }] },
  { id: 'u2', slug: 'untapper-permanent', parent_ids: ['u1'], child_ids: [], taggings: [{ oracle_id: 'b', weight: 'median' }] },
  { id: 'r1', slug: 'ritual-untap', parent_ids: [], child_ids: [], taggings: [{ oracle_id: 'a', weight: 'median' }] },
], new Set(['a', 'b']));
assert.deepEqual(untapSig, { a: ['untapper-land', 'ritual-untap'] });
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
const clsStub = { name: 'Test Card', flags: [{ id: 'r3-mana', rule: '§3', label: 'adds mana' }] };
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
