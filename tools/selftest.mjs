// Tiny assert-based self-checks for the pure rule/grouping logic.
import assert from 'node:assert/strict';
import { classify } from './rules.mjs';
import { groupOfColors, multicolorTargets, validateConfig, pairKey } from './lib.mjs';

const card = (x, extra = {}) => ({ o: 'x', n: 'X', m: '{1}', v: 1, t: 'Instant', x, k: [], l: 'normal', c: [], i: [], ...extra });
const ids = (c) => classify(c).flags.map((f) => f.id);
const has = (c, id) => assert.ok(ids(c).includes(id), `expected ${id} on ${JSON.stringify(c.x)}; got ${ids(c)}`);
const not = (c, id) => assert.ok(!ids(c).includes(id), `did not expect ${id} on ${JSON.stringify(c.x)}; got ${ids(c)}`);

not(card('Lightning Bolt deals 3 damage to any target.'), 'r1-token');
has(card('Create a 1/1 white Soldier creature token.'), 'r1-token');
has(card('Living weapon', { t: 'Artifact — Equipment', k: ['Living weapon'] }), 'r1-token');
has(card('When this creature enters, investigate.', { k: ['Investigate'] }), 'r1-token');
not(card('Nontoken creatures you control get +1/+1.', { t: 'Enchantment' }), 'r1-token');
not(card('Counter target spell.'), 'r1-counter');
has(card('Put a +1/+1 counter on target creature.'), 'r1-counter');
not(card('Draw two cards, then discard two cards.'), 'p3-draw2');
has(card('Draw two cards.'), 'p3-draw2');
has(card('At the beginning of your upkeep, draw a card.'), 'p3-engine');
has(card('Search your library for a basic land card, put it onto the battlefield tapped, then shuffle.'), 'r4-search');
has(card('You may put a land card from your hand onto the battlefield.'), 'r5-landplay');
has(card('Target land becomes a 3/3 creature until end of turn. It is still a land.'), 'r5-station');
not(card('Target nonland permanent gets -3/-3 until end of turn.'), 'r5-station');
has(card('Add {G}.'), 'r5-mana');
not(card('Spells you cast cost {1} less to cast.'), 'r5-mana');
has(card('As CARD enters, choose a color.', { t: 'Enchantment' }), 'r3-choice');
not(card('Target creature gets +1/+1 for as long as you control a Forest.'), 'r3-state');
not(card('Exile target creature. Return it to the battlefield under its owner\'s control at the beginning of the next end step.'), 'r3-state');
has(card('Take an extra turn after this one.'), 'p2-extra-turn');
has(card('X', { m: '{W}{W}{W}{W}' }), 'r5-pips');
not(card('X', { m: '{W/U}{W/U}{W/U}{W/U}' }), 'r5-pips');
has(card('Flip a coin. If you win the flip, draw a card.'), 'r1-dice');
has(card('Scry 2.'), 'r4-top');
not(card('When CARD enters, draw a card.'), 'p3-engine');
not(card('Exile the top card of your library. You may play it this turn.'), 'r4-top');
has(card('Look at the top three cards of your library. Put one into your hand and the rest on the bottom of your library in any order.'), 'r4-top');
not(card('Mill three cards.'), 'r4-top');
has(card('Each player sacrifices a land.'), 'r5-station');
has(card('Destroy target permanent.'), 'r5-station');
not(card('Destroy target nonland permanent.'), 'r5-station');
has(card('Return target permanent to its owner\'s hand.'), 'r5-station');
not(card('Return target creature to its owner\'s hand.'), 'r5-station');
has(card('Untap all permanents you control.'), 'r5-station');
not(card('Untap target nonland permanent.'), 'r5-station');
has(card('', { t: 'Land' }), 'setup-land');
not(card('Scry 1', { t: 'Creature — Human Wizard' }), 'setup-land');

assert.equal(groupOfColors([]), 'C');
assert.equal(groupOfColors(['W']), 'W');
assert.equal(groupOfColors(['W', 'U']), 'M:WU');
assert.equal(groupOfColors(['U', 'W']), 'M:WU');
assert.equal(pairKey('U', 'W'), 'WU');
assert.equal(groupOfColors(['W', 'U', 'B']), 'X:WUB');

const cfg = { total: 180, colors: { W: 32, U: 32, B: 32, R: 32, G: 32 }, multicolor: 10, multicolorPerPairMax: 1, colorless: 10, stapleThresholdPct: 2, cube: { minCards: 180, maxCards: 720, maxAgeYears: 2 }, station: { basics: ['a'], duals: ['b'] } };
assert.deepEqual(validateConfig(cfg), []);
assert.deepEqual(Object.values(multicolorTargets(cfg)), Array(10).fill(1));
assert.equal(Object.values(multicolorTargets({ ...cfg, multicolor: 11, multicolorPerPairMax: 2 })).reduce((a, b) => a + b, 0), 11);
assert.ok(validateConfig({ ...cfg, multicolor: 20, multicolorPerPairMax: 1 }).length);
assert.ok(validateConfig({ ...cfg, total: 181 }).length);

console.log('selftest OK');
