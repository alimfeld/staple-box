# The Staple Box

The Staple Box is a singleton Battle Box for two players: one shared spell-only library, no deck-building, no accessories. The base cube is 180 cards, extended prefix-cumulatively to configured larger sizes (360, 540) by adding the next slice. Every card is a cube staple, meaning it is played in active landless public Cube Cobra cubes (0 mainboard lands, 90–540 cards, at least 1 follower, updated within the last two years).

## Setup

- **Station:** each player brings the same 10-land station outside the game: 5 basics plus the five ally ETB-tapped duals (Coastal Tower, Salt Marsh, Urborg Volcano, Shivan Oasis, Elfhame Palace). Play one station land per turn; it enters directly. Effects that let you play an additional land let you play an additional station land that turn.
- **Lands:** station lands are the only lands. No land cards start in libraries, hands, graveyards or exile; a bounced station land in hand is the only land card a player can hold.
- **Color pips:** the station has at most 3 lands of any one color, so no card may require 4+ pips of one color. Hybrid, Phyrexian and `{2/B}` pips count as no color.
- **Game start:** shuffle the shared library once. Opening hand 4, no mulligans, 20 life, max hand size 7. A card belongs to whoever most recently took it from the shared library; graveyards are separate.
- **Extras:** nothing exists outside the shared library and the station: no sideboards, no cards from outside the game, no pregame setup. Companion abilities can't be used (no starting deck or sideboard); companion cards are ordinary cards.
- **Drafting:** no drafts or booster packs; draft-matters cards do nothing.
- Otherwise normal Magic rules apply.

## Rules

These rules are hard.

Generic supertype or negative wording such as "permanent", "nonland" or "nontoken" is fine; naming an excluded type, zone or mechanism is not.

### §1 No accessories

The cards are the only components; only life totals are tracked separately.

- No tokens, counters, emblems, stickers, coins or dice.
- No planeswalkers, sagas or battles, and no level up, poison, energy, suspend or other counter-based mechanics.
- No sleeves or substitute cards: no double-faced or meld cards.
- No supplementary decks: no dungeons (venture, initiative), attractions, contraptions or planes (planechase).
- A card that requires, produces or references any of these is out, even as an optional target or mode.

> **Tip:** keep a card exiled with a source tucked under that source.

### §2 No shuffling or searching

The shared library belongs to both players; no card may search or shuffle a library.

> **Tip:** cards put on the bottom go face down on a separate stack beside the library; when the library runs out, that stack becomes the library.

### §3 No targeting or removing station lands

Station lands can't be destroyed, sacrificed, discarded, exiled, animated or stolen, or put into a library; cards that would do so are out. No card may specifically target a land or reference a land card in a zone other than the battlefield.

## Guiding principles (advisory)

Advisory judgement calls; they never reject a card.

1. **Favor versatility.** Avoid single-minded hate and dead draws: a hate card should bring a body or a fallback mode. Favor modal spells and two-job cards; minimize vanilla creatures unless they are icons. Avoid parasitic build-arounds that need specific other cards to be worth a slot.
2. **Avoid power outliers.** Keep power flat: avoid cards about a tier above the pool's average, or that win the game on their own.
3. **Answer what you enable.** If the library rewards a theme (graveyard, lifegain, artifacts, etc.), include ways to answer it, preferably flexible answers or answers on a body. Avoid themes that are all enablers and no interaction.

## Pool structure

`config/config.json` sets the cube sizes and percentage bounds; each configured size must satisfy the bounds on its own prefix:

- **Sizes:** 180, 360, 540. Slices are the consecutive bands 1–180, 181–360 and 361–540.
- **Creatures:** 50% of each size (90 / 180 / 270).
- **Colors:** 13.89–16.67% of each size per color (W, U, B, R, G), i.e. 25–30 at 180, 50–60 at 360, 75–90 at 540.
- **Colorless:** 5.56–11.11% (10–20 / 20–40 / 30–60).
- **Multicolor:** 11.11–16.67% (20–30 / 40–60 / 60–90).
