// Tiny assert-based self-checks for the pure rule/grouping logic.
import assert from 'node:assert/strict';
import { classify, themeTags, nearDuplicateClusters } from './rules.mjs';
import { groupOfColors, multicolorTargets, validateConfig, pairKey, oracleTagMap, tagGroupMap, exactTagMap, earlierPrinting } from './lib.mjs';

const card = (x, extra = {}) => ({ o: 'x', n: 'X', m: '{1}', v: 1, t: 'Instant', x, k: [], l: 'normal', c: [], i: [], ...extra });
const ids = (c) => classify(c).flags.map((f) => f.id);
const has = (c, id) => assert.ok(ids(c).includes(id), `expected ${id} on ${JSON.stringify(c.x)}; got ${ids(c)}`);
const not = (c, id) => assert.ok(!ids(c).includes(id), `did not expect ${id} on ${JSON.stringify(c.x)}; got ${ids(c)}`);

not(card('Lightning Bolt deals 3 damage to any target.'), 'r1-token');
has(card('Create a 1/1 white Soldier creature token.'), 'r1-token');
has(card('Living weapon', { t: 'Artifact — Equipment', k: ['Living weapon'] }), 'r1-token');
has(card('When this creature enters, investigate.', { k: ['Investigate'] }), 'r1-token');
not(card('Nontoken creatures you control get +1/+1.', { t: 'Enchantment' }), 'r1-token');
has(card('Whenever this creature attacks, defending player reveals the top card of their library. If it\'s a land card, that player puts it into their hand.'), 'r1-land-card');
not(card('Return target nonland permanent card from your graveyard to your hand.'), 'r1-land-card');
not(card('Creatures you control get +1/+1 as long as you control a Forest.'), 'r1-land-card');
not(card('Counter target spell.'), 'r1-counter');
has(card('Put a +1/+1 counter on target creature.'), 'r1-counter');
not(card('Draw two cards, then discard two cards.'), 'p3-draw3');
not(card('Draw two cards.'), 'p3-draw3');
has(card('Draw three cards.'), 'p3-draw3');
not(card('Draw three cards, then discard a card.'), 'p3-draw3');
not(card('As an additional cost to cast this spell, discard two cards.\nDraw three cards.'), 'p3-draw3');
not(card('Discard up to two cards, then draw that many cards.'), 'p3-draw3');
has(card('Reveal the top five cards of your library. An opponent separates those cards into two piles. Put one pile into your hand and the other into your graveyard.'), 'p3-draw3');
not(card('Reveal the top three cards of your library. An opponent separates those cards into two piles. Put one pile into your hand and the other on the bottom of your library in any order.'), 'p3-draw3');
has(card('Target player draws X cards.'), 'p3-draw3');
has(card('Draw cards equal to the greatest power among creatures you control.'), 'p3-draw3');
has(card('Draw a card for each creature you control.'), 'p3-draw3');
has(card('Choose three. You may choose the same mode more than once.\n• Draw a card.\n• Return target creature to its owner\'s hand.'), 'p3-draw3');
not(card('Draw X cards, then discard X cards.'), 'p3-draw3');
not(card('Draw three cards. Then discard two cards.'), 'p3-draw3');
has(card('At the beginning of your upkeep, draw a card.'), 'p3-engine');
has(card('At the beginning of your upkeep, reveal the top card of your library and put that card into your hand. You lose life equal to its mana value.'), 'p3-engine');
not(card('Whenever this creature attacks, defending player reveals the top card of their library. If it\'s a land card, that player puts it into their hand.'), 'p3-engine');
has(card('Search your library for a basic land card, put it onto the battlefield tapped, then shuffle.'), 'r4-search');
has(card('Plainscycling {1} ({1}, Discard this card: Search your library for a Plains card, reveal it, put it into your hand, then shuffle.)', { k: ['Plainscycling'] }), 'r4-search');
not(card('Cycling {2} ({2}, Discard this card: Draw a card.)', { k: ['Cycling'] }), 'r4-search');
has(card('You may play any number of lands on each of your turns.'), 'r5-landplay');
has(card('Whenever enchanted land is tapped for mana, its controller adds an additional {G}.'), 'r5-mana');
has(card('Enchant land', { t: 'Enchantment — Aura' }), 'r5-station');
has(card('This creature connives.', { k: ['Connive'] }), 'r1-counter');
has(card('Proliferate.', { k: ['Proliferate'] }), 'r1-counter');
has(card('Eternalize {5}{G}{G}', { k: ['Eternalize'] }), 'r1-token');
has(card('Mobilize 2 (Whenever this creature attacks, create two tapped and attacking 1/1 red Warrior creature tokens. Sacrifice them at the beginning of the next end step.)', { k: ['Mobilize'] }), 'r1-token');
has(card('You may play a land card from your graveyard.'), 'r5-landplay');
has(card('Reveal the top card of your library. If it\'s a land card, put it onto the battlefield.'), 'r5-landplay');
has(card('You may play lands from the top of your library.'), 'r5-landplay');
not(card('Return target nonland permanent card from your graveyard to your hand.'), 'r5-landplay');
has(card('Target land becomes a 3/3 creature until end of turn. It is still a land.'), 'r5-station');
not(card('Target nonland permanent gets -3/-3 until end of turn.'), 'r5-station');
has(card('Noncreature spells cost {1} more to cast.'), 'r5-tax');
not(card('Counter target spell unless its controller pays {3}.'), 'r5-tax');
has(card('Add {G}.'), 'r5-mana');
not(card('Spells you cast cost {1} less to cast.'), 'r5-mana');
has(card('As CARD enters, choose a color.', { t: 'Enchantment' }), 'r3-choice');
not(card('{T}: Target creature you control gains protection from the color of your choice until end of turn.'), 'r3-choice');
not(card('Target creature gets +1/+1 for as long as you control a Forest.'), 'r3-state');
not(card('Exile target creature. Return it to the battlefield under its owner\'s control at the beginning of the next end step.'), 'r3-state');
has(card('', { t: 'Creature — Giant // Instant — Adventure', l: 'adventure' }), 'r3-adventure');
has(card('', { t: 'Creature — Giant // Instant — Adventure' }), 'r3-adventure');
not(card('Destroy target artifact or enchantment.'), 'r3-adventure');
has(card('You may have this creature enter as a copy of any creature on the battlefield.'), 'r3-copy');
not(card('Copy target instant or sorcery spell. You may choose new targets for the copy.'), 'r3-copy');
has(card('{R/W}: This creature becomes a Kithkin Spirit with base power and toughness 2/2.'), 'r3-leveler');
not(card('Until end of turn, this creature becomes a Dragon with base power and toughness 4/4.'), 'r3-leveler');
has(card('Take an extra turn after this one.'), 'p2-extra-turn');
has(card('X', { m: '{W}{W}{W}{W}' }), 'r5-pips');
not(card('X', { m: '{W/U}{W/U}{W/U}{W/U}' }), 'r5-pips');
has(card('Flip a coin. If you win the flip, draw a card.'), 'r1-dice');
has(card('Scry 2.'), 'r4-top');
not(card('When CARD enters, draw a card.'), 'p3-engine');
not(card('Exile the top card of your library. You may play it this turn.'), 'r4-top');
has(card('Look at the top three cards of your library. Put one into your hand and the rest on the bottom of your library in any order.'), 'r4-top');
has(card('When Vendilion Clique enters, look at target player\'s hand. You may choose a nonland card from it. If you do, that player reveals the chosen card, puts it on the bottom of their library, then draws a card.'), 'r4-top');
not(card('Mill three cards.'), 'r4-top');
has(card('Mill three cards.', { k: ['Mill'] }), 'r4-mill');
has(card('Dredge 3', { k: ['Dredge', 'Mill'] }), 'r4-mill');
has(card('Cascade', { k: ['Cascade'] }), 'r4-cascade');
not(card('Draw a card.', { k: ['Draw'] }), 'r4-mill');
has(card('Each player sacrifices a land.'), 'r5-station');
has(card('All lands you control become 1/1 creatures until end of turn. They\'re still lands.'), 'r5-station');
has(card('When this creature enters, return a permanent you control to its owner\'s hand.'), 'r5-station');
not(card('Return target permanent card with mana value 3 or less from your graveyard to the battlefield.'), 'r5-station');
not(card('Return target nonland permanent to its owner\'s hand.'), 'r5-station');
has(card('{T}: Untap target Forest.'), 'r5-station');
has(card('Each player chooses a number of lands they control equal to the number of lands controlled by the player who controls the fewest, then sacrifices the rest.'), 'r5-station');
not(card('Creatures you control get +1/+1 as long as you control a Forest.'), 'r5-station');
has(card('Destroy target permanent.'), 'r5-station');
not(card('Destroy target nonland permanent.'), 'r5-station');
has(card('Return target permanent to its owner\'s hand.'), 'r5-station');
not(card('Return target creature to its owner\'s hand.'), 'r5-station');
has(card('Untap all permanents you control.'), 'r5-station');
not(card('Untap target nonland permanent.'), 'r5-station');
has(card('', { t: 'Land' }), 'setup-land');
not(card('Scry 1', { t: 'Creature — Human Wizard' }), 'setup-land');

// Keyword priority fixes.
has(card('', { t: 'Artifact — Equipment', k: ['For Mirrodin!', 'Equip'] }), 'r1-token');
has(card('Its controller manifests the top card of their library.', { k: ['Manifest'] }), 'r2-face');
has(card('X', { k: ['Plainscycling'] }), 'r4-search');
not(card('', { t: 'Creature — Eldrazi', k: ['Battle Cannon'] }), 'r1-type');
assert.equal(classify(card('Choose two target creature cards in your graveyard. Return them to your hand.')).modal, false);

// Signals: tags when present, regex fallback always runs for untagged cards.
assert.ok(classify(card('Destroy target creature.'), ['removal']).roles.includes('removal'));
assert.ok(classify(card('Dark Confidant text'), ['engine']).flags.some((f) => f.id === 'p3-engine'));
assert.ok(classify(card('Life text'), ['station']).flags.some((f) => f.id === 'r5-station'));
assert.ok(classify(card('Destroy target creature.'), []).roles.includes('removal'));
assert.ok(classify(card('Destroy target creature.')).roles.includes('removal'));
assert.ok(classify(card(''), ['modal']).modal);
assert.ok(classify(card('When this creature enters, draw a card.'), ['burst']).flags.some((f) => f.id === 'p3-draw3'));
assert.ok(!classify(card('Draw three cards. Then discard two cards.'), ['burst']).flags.some((f) => f.id === 'p3-draw3'));
assert.ok(themeTags(card(''), ['graveyard-hate']).has('graveyard-hate'));
const sigTags = tagGroupMap(
  [{ name: 'removal', roots: [{ id: 't1', slug: 'spot-removal' }] }],
  [
    { id: 't1', parent_ids: [], taggings: [{ oracle_id: 'a', weight: 'strong' }] },
    { id: 't2', parent_ids: ['t1'], taggings: [{ oracle_id: 'b', weight: 'median' }, { oracle_id: 'c', weight: 'weak' }] },
  ],
  new Set(['a', 'b', 'c', 'z']),
);
assert.deepEqual(sigTags, { a: ['removal'], b: ['removal'] });

const dualTags = themeTags(card('Destroy target artifact or enchantment.'));
assert.ok(dualTags.has('artifact-dedicated') && dualTags.has('enchantment-dedicated'));
const touchTags = themeTags(card('When this enchantment enters, exile up to one target artifact or creature until this enchantment leaves the battlefield.'));
assert.ok(touchTags.has('artifact-dedicated'));
assert.ok(!touchTags.has('enchantment-dedicated'));
const universalTags = themeTags(card('Destroy target nonland permanent.'));
assert.ok(universalTags.has('artifact-answer') && universalTags.has('enchantment-answer'));
assert.ok(!universalTags.has('artifact-dedicated'));
assert.ok(themeTags(card('', { t: 'Artifact' })).has('artifact-target'));
const colorlessTags = themeTags(card('{1}, Sacrifice this creature: Destroy target colorless nonland permanent.', { t: 'Creature' }));
assert.ok(colorlessTags.has('artifact-dedicated') && !colorlessTags.has('enchantment-answer'));
assert.ok(themeTags(card('Exile all graveyards.')).has('graveyard-hate'));
const vortexTags = themeTags(card('If a player would gain life, that player gains no life instead.'));
assert.ok(vortexTags.has('lifegain-hate') && !vortexTags.has('lifegain-target'));
assert.ok(themeTags(card('You gain 2 life.')).has('lifegain-target'));
assert.ok(themeTags(card('', { t: 'Creature — Spider', k: ['Reach'] })).has('flying-reach'));

// Options 1–5: decision points (target, modes, alternate uses, instant/flash); static keywords add none.
assert.equal(classify(card('', { t: 'Creature — Bear' })).options, 1);
assert.equal(classify(card('Flying', { t: 'Creature — Bird', k: ['Flying'] })).options, 1);
assert.equal(classify(card('Destroy target creature.', { t: 'Sorcery' })).options, 2);
assert.equal(classify(card('Destroy target creature.')).options, 3);
assert.equal(classify(card('Choose one —\n• Destroy target creature.\n• Destroy target artifact.', { t: 'Sorcery' })).options, 3);
assert.equal(classify(card('Flying\nWhen this creature enters, draw two cards.', { t: 'Creature — Elemental', k: ['Flying', 'Evoke'] })).options, 2);
assert.equal(classify(card('Choose one —\n• Counter target spell.\n• Draw a card.')).options, 4);
assert.equal(classify(card('Kicker {2}\nThis spell deals 3 damage to any target.')).options, 4);
assert.equal(classify(card('Kicker {2}\nThis spell deals 3 damage to any target. Flashback {4}')).options, 5);
assert.equal(classify(card('{1}, {T}: Untap another target artifact.\n{3}, {T}: Target creature can\'t be blocked this turn.', { t: 'Artifact' })).options, 2);

assert.equal(groupOfColors([]), 'C');
assert.equal(groupOfColors(['W']), 'W');
assert.equal(groupOfColors(['W', 'U']), 'M:WU');
assert.equal(groupOfColors(['U', 'W']), 'M:WU');
assert.equal(pairKey('U', 'W'), 'WU');
assert.equal(groupOfColors(['W', 'U', 'B']), 'X:WUB');

const cfg = { total: 180, colors: { W: 32, U: 32, B: 32, R: 32, G: 32 }, multicolor: 10, multicolorPerPairMax: 1, colorless: 10, structure: { creaturesMin: 86, creaturesMax: 94, perColorCreatureMin: 10, perColorCreatureMax: 16 }, stapleThresholdPct: 2, cube: { minCards: 180, maxCards: 720, maxAgeYears: 2 }, station: { basics: ['a'], duals: ['b'] } };
assert.deepEqual(validateConfig(cfg), []);
assert.ok(validateConfig({ ...cfg, structure: { creaturesMin: 86, creaturesMax: 200, perColorCreatureMin: 10, perColorCreatureMax: 16 } }).length);
assert.ok(validateConfig({ ...cfg, structure: { creaturesMin: 94, creaturesMax: 86, perColorCreatureMin: 10, perColorCreatureMax: 16 } }).length);
assert.ok(validateConfig({ ...cfg, structure: { creaturesMin: 86, creaturesMax: 94, perColorCreatureMin: 16, perColorCreatureMax: 10 } }).length);
assert.deepEqual(Object.values(multicolorTargets(cfg)), Array(10).fill(1));
assert.equal(Object.values(multicolorTargets({ ...cfg, multicolor: 11, multicolorPerPairMax: 2 })).reduce((a, b) => a + b, 0), 11);
assert.ok(validateConfig({ ...cfg, multicolor: 20, multicolorPerPairMax: 1 }).length);
assert.ok(validateConfig({ ...cfg, total: 181 }).length);

const tagRoots = [{ id: 't1', slug: 'tutor' }];
const tagRecords = [
  { id: 't1', parent_ids: [], taggings: [{ oracle_id: 'a', weight: 'strong' }] },
  { id: 't2', parent_ids: ['t1'], taggings: [{ oracle_id: 'b', weight: 'median' }, { oracle_id: 'c', weight: 'weak' }, { oracle_id: 'z', weight: 'strong' }] },
  { id: 't3', parent_ids: ['t2'], taggings: [{ oracle_id: 'b', weight: 'strong' }] },
];
assert.deepEqual(oracleTagMap(tagRoots, tagRecords, new Set(['a', 'b', 'c', 'd'])), { a: ['tutor'], b: ['tutor'] });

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

const near = (name, x, extra = {}) => ({ o: name, n: name, m: '{2}{W}{W}', v: 4, t: 'Sorcery', x, k: [], l: 'normal', c: ['W'], i: ['W'], ...extra });
const clusterNames = (cards) => nearDuplicateClusters(cards).map((cs) => cs.map((c) => c.n).sort());
assert.deepEqual(clusterNames([
  near('Wrath of God', "Destroy all creatures. They can't be regenerated."),
  near('Day of Judgment', 'Destroy all creatures.'),
  near('Damnation', "Destroy all creatures. They can't be regenerated.", { m: '{2}{B}{B}', c: ['B'], i: ['B'] }),
]), []);
assert.deepEqual(clusterNames([
  near('Wrath of God', "Destroy all creatures. They can't be regenerated."),
  near('Clone Wipe', "Destroy all creatures. They can't be regenerated."),
]), [['Clone Wipe', 'Wrath of God']]);
assert.deepEqual(clusterNames([
  near('Lightning Bolt', 'Lightning Bolt deals 3 damage to any target.', { t: 'Instant', m: '{R}', v: 1, c: ['R'], i: ['R'] }),
  near('Shock', 'Shock deals 2 damage to any target.', { t: 'Instant', m: '{R}', v: 1, c: ['R'], i: ['R'] }),
  near('Tarfire', 'Tarfire deals 2 damage to any target.', { t: 'Instant', m: '{R}', v: 1, c: ['R'], i: ['R'] }),
  near('Lightning Strike', 'Lightning Strike deals 3 damage to any target.', { t: 'Instant', m: '{1}{R}', v: 2, c: ['R'], i: ['R'] }),
  near('Searing Spear', 'Searing Spear deals 3 damage to any target.', { t: 'Instant', m: '{1}{R}', v: 2, c: ['R'], i: ['R'] }),
]), [['Shock', 'Tarfire'], ['Lightning Strike', 'Searing Spear']]);
assert.deepEqual(clusterNames([
  near('Opt', 'Scry 1.\nDraw a card.', { t: 'Instant', m: '{U}', v: 1, c: ['U'], i: ['U'], k: ['Scry'] }),
  near('Serum Visions', 'Draw a card. Scry 2.', { t: 'Sorcery', m: '{U}', v: 1, c: ['U'], i: ['U'], k: ['Scry'] }),
]), []);
assert.deepEqual(clusterNames([
  near('Llanowar Elves', '{T}: Add {G}.', { t: 'Creature — Elf Druid', p: '1', u: '1', m: '{G}', v: 1, c: ['G'], i: ['G'] }),
  near('Fyndhorn Elves', '{T}: Add {G}.', { t: 'Creature — Elf Druid', p: '1', u: '1', m: '{G}', v: 1, c: ['G'], i: ['G'] }),
  near("Avacyn's Pilgrim", '{T}: Add {W}.', { t: 'Creature — Human Monk', p: '1', u: '1', m: '{G}', v: 1, c: ['G'], i: ['G'] }),
]), [['Fyndhorn Elves', 'Llanowar Elves']]);
assert.deepEqual(clusterNames([
  near('Vanilla A', '', { t: 'Creature — Human', p: '2', u: '1', m: '{W}', v: 1, c: ['W'], i: ['W'] }),
  near('Vanilla B', '', { t: 'Creature — Human', p: '2', u: '2', m: '{W}', v: 1, c: ['W'], i: ['W'] }),
]), []);

const tagClusterNames = (cards) => nearDuplicateClusters(cards, { 'Old Banish': ['banish'], 'New Banish': ['banish'] }).map((cs) => cs.map((c) => c.n).sort());
assert.deepEqual(tagClusterNames([
  near('Old Banish', 'When this enchantment enters, exile another target nonland permanent.\nWhen this enchantment leaves the battlefield, return the exiled card to the battlefield under its owner\'s control.'),
  near('New Banish', 'When this enchantment enters, exile target nonland permanent an opponent controls until this enchantment leaves the battlefield.'),
  near('Extra Ability', 'When this enchantment enters, exile target nonland permanent until this enchantment leaves the battlefield.\nChannel — {1}, Discard this card: Draw a card.'),
]), [['New Banish', 'Old Banish']]);
assert.deepEqual(exactTagMap(
  [{ id: 't1', slug: 'banish' }],
  [
    { id: 't1', parent_ids: [], child_ids: ['t2'], taggings: [{ oracle_id: 'a', weight: 'strong' }] },
    { id: 't2', parent_ids: ['t1'], taggings: [{ oracle_id: 'b', weight: 'strong' }] },
  ],
  new Set(['a', 'b']),
), { a: ['banish'] });

console.log('selftest OK');
