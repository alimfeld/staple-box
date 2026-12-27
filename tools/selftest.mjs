// Tiny assert-based self-checks for the pure rule/grouping logic.
import assert from 'node:assert/strict';
import { classify, themeTags, stripReminder, TAG_SIGNAL_GROUPS, S1_REASONS } from './rules.mjs';
import { groupOfColors, validateConfig, pairKey, tagGroupMap, tagConfigErrors, earlierPrinting, resolveFlags, comparePopularity, cubeIncludedInPopularity, normalizeGuildKey, normalizeTripleKey, percentBounds, sliceBands, structureChecks, sliceTagOf } from './lib.mjs';
import { classifyCubeForPopularity, extractCubeMetadata, hasBattleBoxTag } from './battlebox.mjs';
import { mpcNorm, parseVariantName, queryNameForRow, chooseVariant, isMpcImageId, sortVariants } from './mpc-lib.mjs';
import { buildPrintProfile } from './mpc-profile.mjs';

const card = (x, extra = {}) => ({ o: 'x', n: 'X', m: '{1}', v: 1, t: 'Instant', x, k: [], l: 'normal', c: [], i: [], ...extra });
const ids = (c, signals = []) => classify(c, signals).flags.map((f) => f.id);
const warnIds = (c, signals = []) => classify(c, signals).warnings.map((w) => w.id);
const has = (c, id, signals = []) => assert.ok(ids(c, signals).includes(id), `expected ${id} on ${JSON.stringify(c.x)}; got ${ids(c, signals)}`);
const not = (c, id, signals = []) => assert.ok(!ids(c, signals).includes(id), `did not expect ${id} on ${JSON.stringify(c.x)}; got ${ids(c, signals)}`);
const warns = (c, id, signals = []) => assert.ok(warnIds(c, signals).includes(id), `expected warning ${id} on ${JSON.stringify(c.x)}; got ${warnIds(c, signals)}`);
const reasons = (c, signals = []) => [...new Set(classify(c, signals).flags.filter((f) => f.rule === '§1').map((f) => f.reason))];

// Hard rules use Scryfall keywords, type/layout, pips, tag signals, and minimal text checks for excluded wording.
not(card('Lightning Bolt deals 3 damage to any target.'), 'r1-token');
has(card('Create a 1/1 white Soldier creature token.'), 'r1-token', ['token']);
has(card('Create a 1/1 white Soldier creature token.'), 'r1-token', []);
has(card('Create a Blood token.'), 'r1-token', []);
has(card('Create a 2/2 white Knight creature token with vigilance.'), 'r1-token', []);
has(card('Living weapon', { t: 'Artifact — Equipment', k: ['Living weapon'] }), 'r1-token');
has(card('When this creature enters, investigate.', { k: ['Investigate'] }), 'r1-token');
has(card('When this creature enters, empower Jace 1.', { k: ['Empower Jace'] }), 'r1-token');
not(card('Nontoken creatures you control get +1/+1.', { t: 'Enchantment' }), 'r1-token');
not(card('Whenever this creature attacks, defending player reveals the top card of their library. If it\'s a land card, that player puts it into their hand.'), 'r2-shuffle', []);
not(card('Whenever this creature attacks, defending player reveals the top card of their library. If it\'s a land card, that player puts it into their hand.'), 'r2-shuffle', ['top']);
not(card('Whenever this creature attacks, defending player reveals the top card of their library. If it\'s a land card, that player puts it into their hand.'), 'r3-land');
warns(card('Whenever this creature attacks, defending player reveals the top card of their library. If it\'s a land card, that player puts it into their hand.'), 'land-zone');
not(card('Counter target spell.'), 'r1-counter');
has(card('Put a +1/+1 counter on target creature.'), 'r1-counter', ['counter']);
has(card('Put a +1/+1 counter on target creature.'), 'r1-counter');
has(card('Put a stun counter on up to one target tapped creature.'), 'r1-counter');
has(card('Impending 5—{1}{B}', { k: ['Impending'] }), 'r1-counter');
not(card('Enchanted creature can\'t have counters put on it.'), 'r1-counter');
warns(card('Enchanted creature can\'t have counters put on it.'), 'mentions-counters');
not(card('Exile all other spells and counter all abilities.'), 'r1-counter');
not(card('This spell can\'t be countered.'), 'r1-counter');
has(card('Put a +1/+1 counter on target creature, then counter target spell.'), 'r1-counter');
assert.ok(!ids(card('Draw three cards.')).length);
has(card('Search your library for a basic land card, put it onto the battlefield tapped, then shuffle.'), 'r2-shuffle', ['search']);
has(card('Partner with Cazur, Ruthless Stalker (When this creature enters, target player may put Cazur into their hand from their library, then shuffle.)', { k: ['Partner with'] }), 'r2-shuffle', ['search']);
has(card('Plainscycling {1} ({1}, Discard this card: Search your library for a Plains card, reveal it, put it into your hand, then shuffle.)', { k: ['Plainscycling'] }), 'r2-shuffle');
not(card('Cycling {2} ({2}, Discard this card: Draw a card.)', { k: ['Cycling'] }), 'r2-shuffle');
has(card('Look at the top three cards of your library, then put them back in any order. You may shuffle your library. Draw a card.'), 'r2-shuffle');
not(card('Scry 2.', { k: ['Scry'] }), 'r2-shuffle');
not(card('Look at the top three cards of your library. Put one into your hand and the rest on the bottom of your library in any order.'), 'r2-shuffle', ['top']);
not(card('Put target creature on the bottom of its owner\'s library.'), 'r2-shuffle');
not(card('Whenever an opponent searches their library, draw a card.'), 'r2-shuffle');
not(card('Players can\'t search their libraries.'), 'r2-shuffle');
not(card('If an opponent would search a library, that player searches the top four cards of their library instead.'), 'r2-shuffle');
not(card('Whenever a player shuffles their library, draw a card.'), 'r2-shuffle');
not(card('Cascade', { k: ['Cascade'] }), 'r2-shuffle');
has(card('Destroy target land.'), 'r3-land');
not(card('Target land you control becomes a 4/4 Elemental creature until end of turn. It\'s still a land.'), 'r3-land');
not(card('Return target land you control to its owner\'s hand.'), 'r3-land');
not(card('Tap target artifact, creature, or land.'), 'r3-land');
not(card('Target land becomes a colorless land. It loses all other card types and abilities.'), 'r3-land');
not(card('Untap target Forest.'), 'r3-land');
has(card('Exile two target artifacts, creatures, and/or lands you control.'), 'r3-land');
not(card('Tap target land.'), 'r3-land');
not(card('Untap up to three lands.'), 'r3-land');
not(card('Tap all lands with mana abilities they control.'), 'r3-land');
not(card('Return an Island you control to its owner\'s hand rather than pay this spell\'s mana cost.'), 'r3-land');
not(card('Destroy target permanent.'), 'r3-land');
not(card('Destroy target nonland permanent.'), 'r3-land');
not(card('Domain — Target creature gets +1/+1 until end of turn for each basic land type among lands you control.'), 'r3-land');
not(card('Domain — Deals X damage to any target, where X is the number of basic land types among lands you control.'), 'r3-land');
assert.ok(TAG_SIGNAL_GROUPS.some((g) => g.name === 'counter-gen' && g.roots.some((r) => r.slug === 'gives-p1-p1-counters')));
not(card('Whenever a land you control enters, draw a card.'), 'r3-land', []);
not(card('Search your library for a basic land card, put it onto the battlefield tapped, then shuffle.'), 'r3-land', []);
warns(card('Search your library for a basic land card, put it onto the battlefield tapped, then shuffle.'), 'land-zone');
not(card('Return target land card from your graveyard to your hand.'), 'r3-land');
warns(card('Return target land card from your graveyard to your hand.'), 'land-zone');
not(card('Exile target land card from a graveyard.'), 'r3-land');
warns(card('Exile target land card from a graveyard.'), 'land-zone');
not(card('You may play lands from your graveyard.'), 'r3-land');
warns(card('You may play lands from your graveyard.'), 'land-zone');
not(card('You may play lands and cast spells from the top of your library.'), 'r3-land');
warns(card('You may play lands and cast spells from the top of your library.'), 'land-zone');
not(card('Draw a card. You may put a land card from your hand onto the battlefield.'), 'r3-land');
warns(card('Draw a card. You may put a land card from your hand onto the battlefield.'), 'land-zone');
has(card('You may sacrifice two Mountains rather than pay this spell\'s mana cost.'), 'r3-land');
has(card('Flashback—Sacrifice a Forest.'), 'r3-land');
has(card('Destroy target artifact, enchantment, or land.'), 'r3-land');
has(card('Each player chooses a number of lands they control equal to the number of lands controlled by the player who controls the fewest, then sacrifices the rest.'), 'r3-land');
not(card('Destroy target permanent.'), 'r3-land');
not(card('Each player sacrifices a permanent.'), 'r3-land');
not(card('Arbor Elf: {G}: Untap target Forest.'), 'r3-land');
not(card('Put target land on top of its owner\'s library.'), 'r3-land');
not(card('Return target creature card from your graveyard to your hand.'), 'r3-land', []);
not(card('Return target card from your graveyard to your hand.'), 'r3-land', []);
not(card('You may play an additional land this turn. Draw a card.'), 'r3-land', []);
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
has(card('You may reveal a card you own from outside the game and put it into your hand.'), 'setup-outside');
not(card('Companion — Each nonland card in your starting deck has a different name. (If this card is your chosen companion, you may put it into your hand from outside the game for {3} as a sorcery.)', { k: ['Companion'] }), 'setup-outside');
has(card('X', { m: '{W}{W}{W}{W}' }), 'setup-pips');
has(card('Ability costs {W}{W}{W}{W}.'), 'setup-pips');
not(card('X', { m: '{W/U}{W/U}{W/U}{W/U}' }), 'setup-pips');
has(card('Flip a coin. If you win the flip, draw a card.'), 'r1-dice', ['dice']);
has(card('You get {E}{E}.'), 'r1-energy', ['energy']);
has(card('Target player gets a poison counter.'), 'r1-poison', ['poison']);
has(card('', { k: ['Infect'] }), 'r1-poison');
has(card('', { k: ['Suspend'] }), 'r1-suspend');
has(card('Suspend 2—{1}{R}'), 'r1-suspend', ['suspend']);
has(card('Whenever this creature attacks, venture into the dungeon.', { k: ['Venture into the dungeon'] }), 'r1-marker');
not(card('When Dungeon Geists enters, tap target creature.', { n: 'Dungeon Geists' }), 'r1-marker');
has(card('You get an emblem with "Creatures you control get +1/+1."'), 'r1-marker', ['marker']);
has(card('Put a sticker on target creature.'), 'r1-marker', ['marker']);
has(card('', { t: 'Artifact — Contraption' }), 'r1-marker');
has(card('', { t: 'Plane — Agadeem' }), 'r1-marker');
not(card('Scry 2.', { k: ['Scry'] }), 'r2-shuffle');
not(card('Surveil 1.', { k: ['Surveil'] }), 'r2-shuffle');
not(card('Look at the top card of target player\'s library.'), 'r2-shuffle', ['top']);
not(card('Play with the top card of your library revealed.'), 'r2-shuffle', ['top']);
not(card('When Vendilion Clique enters, look at target player\'s hand. You may choose a nonland card from it. If you do, that player reveals the chosen card, puts it on the bottom of their library, then draws a card.'), 'r2-shuffle', ['top']);
not(card('Mill three cards.', { k: ['Mill'] }), 'r2-shuffle');
not(card('Dredge 3', { k: ['Dredge', 'Mill'] }), 'r2-shuffle');
has(card('', { t: 'Land' }), 'setup-land');
not(card('Scry 1', { t: 'Creature — Human Wizard' }), 'setup-land');
// Draft-matters and companion are legal; their text simply does nothing.
assert.ok(!classify(card('Draft this card face up.'), ['draft']).flags.length);
assert.ok(!ids(card('X', { k: ['Companion'] })).length);

// Reminder stripping handles nested parens.
assert.equal(stripReminder('Draw a card. (Outer (nested) reminder.) End.').replace(/\s+/g, ' ').trim(), 'Draw a card. End.');
assert.ok(!ids(card('X', { t: 'Enchantment — Class' })).length);
assert.ok(!ids(card('X', { t: 'Enchantment — Room' })).length);

// Keyword priority fixes.
has(card('', { t: 'Artifact — Equipment', k: ['For Mirrodin!', 'Equip'] }), 'r1-token');
has(card('X', { k: ['Plainscycling'] }), 'r2-shuffle');
has(card('X', { k: ['Basic landcycling'] }), 'r2-shuffle');
// Additional land plays are fine; references to land cards outside the battlefield are out.
assert.ok(!ids(card('You may play an additional land this turn. Draw a card.')).length);
not(card('Draw a card. You may put a land card from your hand onto the battlefield.'), 'r3-land');
not(card('When this creature enters, reveal the top card of your library. If it\'s a land card, put it onto the battlefield. Otherwise, put it into your hand.'), 'r3-land');
has(card('Search your library for a basic land card, put it onto the battlefield tapped, then shuffle.'), 'r2-shuffle');
not(card('X', { k: ['Cycling'] }), 'r2-shuffle');
not(card('', { t: 'Creature — Eldrazi', k: ['Battle Cannon'] }), 'r1-type');
not(card('Destroy target permanent.'), 'r1-type');
not(card('Destroy target nonland permanent.'), 'r1-type');
not(card('Battle cry', { t: 'Creature — Goblin Warrior', k: ['Battle cry'] }), 'r1-type');
not(card('Boros Charm deals 4 damage to target player or planeswalker.'), 'r1-type');
not(card('Destroy target creature or planeswalker.'), 'r1-type');
not(card('Deals 4 damage divided as you choose among any number of target creatures and/or planeswalkers.'), 'r1-type');
not(card('Destroy target planeswalker.'), 'r1-type');
assert.deepEqual(warnIds(card('Destroy target planeswalker.')), ['mentions-excluded-type']);
assert.deepEqual(warnIds(card('Destroy target Saga.')), ['mentions-excluded-type']);
assert.deepEqual(warnIds(card('Battle cry', { t: 'Creature — Goblin Warrior', k: ['Battle cry'] })), []);
not(card('Each opponent sacrifices a planeswalker of their choice.'), 'r1-type');
not(card('Counter target planeswalker spell.'), 'r1-type');
not(card('Deals 4 damage to target planeswalker.'), 'r1-type');
not(card('Destroy target Saga.'), 'r1-type');
not(card('Destroy target Battle.'), 'r1-type');
has(card('', { t: 'Legendary Planeswalker — Jace' }), 'r1-type');
has(card('', { t: 'Enchantment — Saga' }), 'r1-type');
has(card('', { t: 'Battle — Siege' }), 'r1-type');
assert.equal(classify(card('Choose two target creature cards in your graveyard. Return them to your hand.')).modal, false);

// Companion needs a sideboard, which the shared library lacks.
warns(card('Companion — Each permanent card in your starting deck has mana value 2 or less.', { k: ['Companion'] }), 'mentions-companion');
warns(card('Choose a companion for the journey.'), 'mentions-companion');
assert.deepEqual(warnIds(card('Companion — Your starting deck contains only cards with even mana values.', { k: ['Companion'] })), ['mentions-companion']);

// Keyword and tag-signal replacements.
has(card('Fabricate 2', { k: ['Fabricate'] }), 'r1-token');
has(card('Offspring {4}', { k: ['Offspring'] }), 'r1-token');
has(card('Endure 1', { k: ['Endure'] }), 'r1-token');
has(card('Fabricate 1', { k: ['Fabricate'] }), 'r1-counter');
has(card('Level up {W}', { k: ['Level Up'] }), 'r1-counter');
has(card('Ravenous', { k: ['Ravenous'] }), 'r1-counter');
has(card('Earthbend 2', { k: ['Earthbend'] }), 'r1-counter');
has(card('Blight 2', { k: ['Blight'] }), 'r1-counter');
has(card('Reinforce 2—{1}{G}', { k: ['Reinforce'] }), 'r1-counter');
has(card('Populate.', { k: ['Populate'] }), 'r1-token');
has(card('Squad—{2}', { k: ['Squad'] }), 'r1-token');
not(card('When this creature transforms into X, draw a card.'), 'r1-face');
warns(card('When this creature transforms into X, draw a card.'), 'mentions-face');
not(card('When this creature enters, counter up to one target activated or triggered ability.'), 'r1-counter');
assert.ok(!ids(card('Counter target spell. If that spell is countered this way, put it on top of its owner\'s library instead of into that player\'s graveyard.')).length);
has(card('Create three tokens that are copies of it.'), 'r1-token');

// §1 reason categories: excluded card types, token generators, counter "generators", and other components/markers.
assert.deepEqual(S1_REASONS.map((r) => r.label), ['Excluded types', 'Token generators', 'Counter generators', 'Other']);
assert.deepEqual(reasons(card('', { t: 'Enchantment — Saga' })), ['type']);
assert.deepEqual(reasons(card('Destroy target planeswalker.')), []);
assert.deepEqual(reasons(card('', { l: 'transform' })), ['type']);
assert.deepEqual(reasons(card('When this creature transforms into X, draw a card.')), []);
assert.deepEqual(reasons(card('Create a 1/1 white Soldier creature token.')), ['token-gen']);
assert.deepEqual(
  classify(card('Gift a tapped Fish (You may promise an opponent a gift as you cast this spell. If you do, they create a tapped 1/1 blue Fish creature token before its other effects.)\nPut a +1/+1 counter on target creature.', { k: ['Gift'] })).flags.map((f) => `${f.id}:${f.reason}`),
  ['r1-token:token-gen', 'r1-counter:counter-gen'],
);
assert.ok(!ids(card('Gift a card (You may promise an opponent a gift as you cast this spell. If you do, they draw a card before its other effects.)', { k: ['Gift'] })).includes('r1-token'));
assert.deepEqual(reasons(card('Token creatures you control get +1/+1.')), []);
warns(card('Token creatures you control get +1/+1.'), 'mentions-tokens');
assert.deepEqual(reasons(card('Put a +1/+1 counter on target creature.')), ['counter-gen']);
assert.deepEqual(reasons(card('Distribute two +1/+1 counters among one or two target creatures.'), ['counter']), ['counter-gen']);
assert.deepEqual(reasons(card('Return this card from your graveyard to the battlefield with a +1/+1 counter on it.'), ['counter-gen']), ['counter-gen']);
assert.deepEqual(reasons(card('Enchanted creature can\'t have counters put on it.')), []);
assert.deepEqual(reasons(card('Whenever you put a counter on a creature, draw a card.')), []);
assert.deepEqual(reasons(card('You get {E}{E}.'), ['energy']), ['counter-gen']);
assert.deepEqual(reasons(card('Whenever you get one or more {E}, draw a card.'), ['energy']), []);
warns(card('Whenever you get one or more {E}, draw a card.'), 'mentions-energy', ['energy']);
assert.deepEqual(reasons(card('Target player gets a poison counter.'), ['poison']), ['counter-gen']);
assert.deepEqual(reasons(card('Suspend 2—{1}{R}'), ['suspend']), ['counter-gen']);
assert.deepEqual(reasons(card('Flip a coin. If you win the flip, draw a card.'), ['dice']), ['other']);
assert.deepEqual(reasons(card('', { t: 'Artifact — Contraption' })), ['type']);
assert.deepEqual(reasons(card('You get an emblem with "Creatures you control get +1/+1."'), ['marker']), ['other']);
assert.ok(!classify(card('Spells cost {1} more to cast.'), ['tax']).flags.length);
assert.ok(!classify(card('Scry 1.'), ['top']).flags.some((f) => f.id === 'r2-shuffle'));
assert.ok(classify(card('Draw a card, then shuffle your library.'), []).flags.some((f) => f.id === 'r2-shuffle'));

// Signals: hard rules use tags/keywords plus the token text check; role/theme stats keep regex fallback for descriptive data.
assert.ok(classify(card('Destroy target creature.'), ['removal']).roles.includes('removal'));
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

const cfg = {
  sizes: [180, 360, 450],
  structure: {
    creatures: { min: 0.5, max: 0.5 },
    colors: { W: { min: 0.1389, max: 0.1667 } },
    colorless: { min: 0.0556, max: 0.1111 },
    multicolor: { min: 0.1111, max: 0.1667 },
  },
  cube: { maxAgeYears: 1 },
  station: { basics: ['a'], duals: ['b'] },
};
assert.deepEqual(validateConfig(cfg), []);
assert.ok(validateConfig({ ...cfg, sizes: [] }).length);
assert.ok(validateConfig({ ...cfg, sizes: [0] }).length);
assert.ok(validateConfig({ ...cfg, sizes: [180, 180] }).length);
assert.ok(validateConfig({ ...cfg, sizes: [360, 180] }).length);
assert.ok(validateConfig({ ...cfg, structure: { creatures: { min: 0.6, max: 0.4 } } }).length);
assert.ok(validateConfig({ ...cfg, structure: { creatures: { min: 0.5, max: 1.2 } } }).length);
assert.ok(validateConfig({ ...cfg, structure: { creatures: { min: 0.5, max: 0.5 }, colors: { X: { min: 0, max: 1 } } } }).length);
assert.ok(validateConfig({ ...cfg, structure: { ...cfg.structure, colorless: { min: 0.2, max: 0.1 } } }).length);
assert.ok(validateConfig({ ...cfg, structure: { ...cfg.structure, guilds: { ZZ: { min: 0, max: 1 } } } }).length);
assert.ok(validateConfig({ ...cfg, structure: { ...cfg.structure, guilds: { WU: { min: 0, max: 0.1 }, UW: { min: 0, max: 0.1 } } } }).length);
assert.deepEqual(validateConfig({ ...cfg, structure: { ...cfg.structure, triples: { WUB: { min: 0, max: 0.1 } } } }), []);
assert.ok(validateConfig({ ...cfg, cube: { maxAgeYears: 0 } }).length);

// Percentage bounds round per cube size; slices are derived from the configured sizes.
assert.deepEqual(percentBounds({ min: 0.1389, max: 0.1667 }, 180), { min: 25, max: 30 });
assert.deepEqual(percentBounds({ min: 0.1389, max: 0.1667 }, 360), { min: 50, max: 60 });
assert.deepEqual(percentBounds({ min: 0.1389, max: 0.1667 }, 450), { min: 63, max: 75 });
const bands = sliceBands([180, 360, 450]);
assert.deepEqual(bands.map((b) => b.tag), ['slice-1-180', 'slice-181-360', 'slice-361-450']);
assert.deepEqual(bands.map((b) => b.count), [180, 180, 90]);
assert.equal(sliceTagOf({ tags: 'foo, slice-181-360' }, bands), 'slice-181-360');
assert.equal(sliceTagOf({ tags: '' }, bands), null);
const checks = structureChecks(cfg.structure, 180);
const chk = (label) => checks.find((c) => c.label === label);
assert.deepEqual([chk('creatures').min, chk('creatures').max], [90, 90]);
assert.deepEqual([chk('color W').min, chk('color W').max], [25, 30]);
assert.deepEqual([chk('colorless').min, chk('colorless').max], [10, 20]);
assert.deepEqual([chk('multicolor').min, chk('multicolor').max], [20, 30]);
assert.equal(chk('creatures').match({ t: 'Creature — Human' }), true);
assert.equal(chk('creatures').match({ t: 'Instant' }), false);
assert.equal(chk('color W').match({}, 'W'), true);
assert.equal(chk('color W').match({}, 'U'), false);

const stationCfg = { ...cfg, cube: { maxAgeYears: 1, stationLandsMax: 10, minCards: 90, minFollowing: 0 } };
assert.deepEqual(validateConfig(stationCfg), []);
assert.ok(validateConfig({ ...cfg, cube: { maxAgeYears: 1, stationLandsMax: -1 } }).length);
assert.ok(validateConfig({ ...cfg, cube: { maxAgeYears: 1, stationLandsMax: 1.5 } }).length);
assert.ok(validateConfig({ ...cfg, cube: { maxAgeYears: 1, minCards: 0 } }).length);
assert.deepEqual(validateConfig({ ...cfg, cube: { maxAgeYears: 1, minCards: 90, maxCards: 720, minFollowing: 2 } }), []);
assert.ok(validateConfig({ ...cfg, cube: { maxAgeYears: 1, maxCards: 0 } }).length);
assert.ok(validateConfig({ ...cfg, cube: { maxAgeYears: 1, minCards: 720, maxCards: 540 } }).length);
assert.ok(validateConfig({ ...cfg, cube: { maxAgeYears: 1, minFollowing: -1 } }).length);
const popFilter = { minCards: 2 };
assert.equal(cubeIncludedInPopularity(popFilter, new Set(['a', 'b'])), true);
assert.equal(cubeIncludedInPopularity(popFilter, new Set(['a'])), false);
assert.equal(cubeIncludedInPopularity(cfg.cube, new Set()), true);
assert.equal(cubeIncludedInPopularity({ maxCards: 3 }, new Set(['a', 'b', 'c', 'd'])), false);
assert.equal(cubeIncludedInPopularity({ minFollowing: 2 }, new Set(['a']), 1), false);
assert.equal(cubeIncludedInPopularity({ minFollowing: 2 }, new Set(['a']), 2), true);

// Battle-box detection: positive-only "battle box" signal in structured metadata (checkbox/keywords/tags).
const meta = (x) => extractCubeMetadata(x);
assert.equal(hasBattleBoxTag(meta({ keywords: ['battle', 'box'] })), true);
assert.equal(hasBattleBoxTag(meta({ categoryPrefixes: ['Battle Box'] })), true);
assert.equal(hasBattleBoxTag(meta({ tags: ['bar cube', 'draft'] })), false);
assert.equal(hasBattleBoxTag(meta({ tags: ['shared library'] })), false);
assert.equal(classifyCubeForPopularity({ name: 'Bar Cube', nonbasicLands: 10, meta: meta({ tags: ['bar cube'] }), maxStationLands: 10 }).include, false);
assert.equal(classifyCubeForPopularity({ name: 'Bar Cube', nonbasicLands: 10, meta: meta({ tags: ['bar cube', 'battle box'] }), maxStationLands: 10 }).include, true);
assert.equal(classifyCubeForPopularity({ name: 'Bar Cube', nonbasicLands: 10, meta: meta({}), maxStationLands: 10 }).include, false);
assert.equal(classifyCubeForPopularity({ name: 'Battle Box', nonbasicLands: 10, meta: null, maxStationLands: 10 }).include, false);
assert.equal(classifyCubeForPopularity({ name: 'Battle Box', nonbasicLands: 11, meta: meta({ tags: ['battle box'] }), maxStationLands: 10 }).include, false);
assert.equal(classifyCubeForPopularity({ name: 'Draft Cube', nonbasicLands: 0, meta: meta({}), maxStationLands: 10 }).include, false);

assert.equal(normalizeGuildKey('UW'), 'WU');
assert.equal(normalizeGuildKey('WG'), 'GW');
assert.equal(normalizeGuildKey('WW'), null);
assert.equal(normalizeTripleKey('GWU'), 'WUG');
assert.equal(normalizeTripleKey('RGW'), 'WRG');
assert.equal(normalizeTripleKey('WWU'), null);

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
const statsStub = { counts: { a: 100, b: 200, c: 100, d: 100 } };
const cardsStub = [{ o: 'a', n: 'Alpha', elo: 1200 }, { o: 'b', n: 'Beta', elo: 1100 }, { o: 'c', n: 'Gamma', elo: 1300 }, { o: 'd', n: 'Delta', elo: 1200 }];
assert.deepEqual([...cardsStub].sort((x, y) => comparePopularity(x, y, statsStub)).map((c) => c.n), ['Beta', 'Gamma', 'Alpha', 'Delta']);


// MPC query names, variant parsing, and variant selection.
assert.deepEqual(parseVariantName('Faerie Guidemother (a)'), { base: 'Faerie Guidemother', suffix: 'a' });
assert.deepEqual(parseVariantName('Fire & Ice (Borderless Dan Scott)'), { base: 'Fire & Ice', suffix: 'Borderless Dan Scott' });
assert.deepEqual(parseVariantName('Sol Ring'), { base: 'Sol Ring', suffix: '' });
assert.deepEqual(parseVariantName('Card (a) (Foil)'), { base: 'Card', suffix: 'a Foil' });
assert.equal(mpcNorm('Faerie Guidemother'), 'faerie guidemother');
assert.equal(mpcNorm("Lim-Dûl's Vault"), 'lim-dûls vault');
assert.equal(queryNameForRow({ name: 'Faerie Guidemother // Gift of the Fae' }, { l: 'adventure' }), 'Faerie Guidemother');
assert.equal(queryNameForRow({ name: 'Fire // Ice' }, { l: 'split' }), 'Fire Ice');
assert.equal(queryNameForRow({ name: 'Sol Ring' }, { l: 'normal' }), 'Sol Ring');
assert.ok(isMpcImageId('1ffFnnvFolMfefsnsucH0n-CTpbcAiK8y'));
assert.ok(!isMpcImageId('a'));
assert.ok(!isMpcImageId('Borderless Dan Scott'));

const idPlain = 'id-plain-1234567890123456';
const idA = 'id-a-12345678901234567890';
const idB = 'id-b-12345678901234567890';
const idMis = 'id-mis-1234567890123456789';
const variantImgs = [
  { id: idB, suffix: 'b' },
  { id: idPlain, suffix: '' },
  { id: idA, suffix: 'a' },
  { id: idMis, suffix: 'misprint' },
];
assert.deepEqual(sortVariants(variantImgs).map((x) => x.id), [idPlain, idA, idB, idMis]);
assert.equal(chooseVariant(variantImgs, {}).id, idPlain);
assert.equal(chooseVariant(variantImgs, { patterns: ['^a$'] }).id, idA);
assert.equal(chooseVariant(variantImgs, { patterns: ['^z$'] }).id, idPlain);
assert.equal(chooseVariant(variantImgs, { override: 'b' }).id, idB);
assert.equal(chooseVariant(variantImgs, { override: '^b$' }).id, idB);
assert.equal(chooseVariant(variantImgs, { override: 'mis' }).id, idMis);
assert.equal(chooseVariant(variantImgs, { override: '' }).id, idPlain);
assert.equal(chooseVariant(variantImgs, { override: idA }).id, idA);
assert.equal(chooseVariant(variantImgs, { override: 'nope' }), null);

const profileCfg = {
  ...cfg,
  printProfile: {
    source: 'WillieTanner', size: 180, minDPI: 800, language: 'EN',
    variantPreference: ['^$', '^a$', '^b$'], stationOverrides: { basics: 'Chilli_Axe', duals: 'Pozzum' },
  },
};
assert.deepEqual(validateConfig(profileCfg), []);
assert.ok(validateConfig({ ...profileCfg, printProfile: { ...profileCfg.printProfile, source: '' } }).length);
assert.ok(validateConfig({ ...profileCfg, printProfile: { ...profileCfg.printProfile, size: 999 } }).length);
assert.ok(validateConfig({ ...profileCfg, printProfile: { ...profileCfg.printProfile, minDPI: -1 } }).length);
assert.ok(validateConfig({ ...profileCfg, printProfile: { ...profileCfg.printProfile, variantPreference: ['['] } }).length);
assert.ok(validateConfig({ ...profileCfg, printProfile: { ...profileCfg.printProfile, stationOverrides: { lands: 'X' } } }).length);
assert.ok(validateConfig({ ...profileCfg, printProfile: { ...profileCfg.printProfile, stationOverrides: { basics: '' } } }).length);
assert.deepEqual(validateConfig({ ...profileCfg, printProfile: { ...profileCfg.printProfile, fallbackSources: ['Pozzum'] } }), []);
assert.ok(validateConfig({ ...profileCfg, printProfile: { ...profileCfg.printProfile, fallbackSources: 'Pozzum' } }).length);
assert.ok(validateConfig({ ...profileCfg, printProfile: { ...profileCfg.printProfile, fallbackSources: [''] } }).length);

// Mainboard fallback: primary miss resolves from fallback and stays in the printed pool.
{
  const rows = [
    { name: 'Primary Card', board: 'mainboard', tags: 'slice-1-2' },
    { name: 'Fallback Card', board: 'mainboard', tags: 'slice-1-2' },
  ];
  const cardA = { o: 'a', n: 'Primary Card', t: 'Instant', i: ['W'], elo: 1400 };
  const cardB = { o: 'b', n: 'Fallback Card', t: 'Instant', i: ['U'], elo: 1390 };
  const cardCfg = {
    sizes: [2],
    structure: { creatures: { min: 0, max: 1 } },
    station: { basics: [], duals: [] },
    printProfile: { source: 'Primary', fallbackSources: ['Fallback'], size: 2, minDPI: 800, language: 'EN' },
  };
  const cache = { byName: new Map([['primary card', cardA], ['fallback card', cardB]]), stats: { counts: { a: 10, b: 9 } } };
  const context = { byRow: new Map([[rows[0], { key: 'primary card' }], [rows[1], { key: 'fallback card' }]]) };
  const img = (id, suffix, source, key) => ({ id, suffix, source, key, dpi: 800, tags: [], thumb: id });
  const imagesBySource = new Map([
    ['Primary', [img('img-a', '', 'Primary', 'primary card')]],
    ['Fallback', [img('img-b', '', 'Fallback', 'fallback card')]],
  ]);
  const result = buildPrintProfile({ config: cardCfg, cache, rows, context, imagesBySource });
  assert.equal(result.cardProfiles.get('primary card').fallback, false);
  assert.equal(result.cardProfiles.get('fallback card').fallback, true);
  assert.equal(result.cardProfiles.get('fallback card').status, 'printed');
  assert.equal(result.cardProfiles.get('fallback card').source, 'Fallback');
  assert.deepEqual(result.selectedKeys.sort(), ['fallback card', 'primary card']);
  assert.equal(result.missed.length, 0);
}

console.log('selftest OK');
