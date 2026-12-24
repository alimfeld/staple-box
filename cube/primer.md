# The Staple Box

The Staple Box is a 180-card singleton Battle Box for two players: one shared spell-only library, no deck-building, no accessories. Every card is a cube staple: it is played in active landless public Cube Cobra cubes (0 mainboard lands, 100–540 cards, at least 1 follower, updated within the last two years).

## Setup

- Each player brings the same 10-land station outside the game: 5 basics plus the five ally ETB-tapped duals (Coastal Tower, Salt Marsh, Urborg Volcano, Shivan Oasis, Elfhame Palace). Station lands are the only lands; no land cards start in libraries, hands, graveyards, or exile. Play one station land per turn; it enters directly. Effects that expect land cards outside the station do nothing.
- The station has at most 3 lands of any one color, so no card may require 4+ pips of one color; hybrid, Phyrexian and `{2/B}` pips count as no color.
- Shuffle the shared library once. Opening hand 4, no mulligans, 20 life, max hand size 7, no sideboard. A card belongs to whoever most recently took it from the shared library; graveyards are separate.
- No drafting or booster packs; draft-matters cards do nothing.
- Otherwise normal Magic rules apply.

## Rules

These rules are hard and enforced by the tools.

### §1 No accessories

The cards are the only components: play them as printed, with all game state readable from them.

- No tokens, counters, energy, poison, dice, coins, markers, stickers or other accessories; planeswalkers, sagas, battles and suspend are out because they need counters.
- No sleeves, proxies, double-faced or flip cards, or anything that turns a card face down or over; split and aftermath cards are fine.
- No hidden state or memory: no clones or permanent copy effects, adventures, permanent type or base-power/toughness changes, lasting chosen names/types/colors (choices ending at cleanup are fine), class levels, phasing, monarch/initiative/dungeons/day-night, companions, "for the rest of the game", or graveyard-order tracking. Linked exile and "for as long as" effects are fine; memory must end at a named event, phase, step or turn.
- Cards that require or produce anything excluded here are caught by Scryfall keywords, Tagger tag signals, and a minimal token-word text check. Incidental text references are not matched by text patterns; cards that slip through are curated with `exclude` overrides.

### §2 No library manipulation

The library is shared and belongs to both players. Its contents and order never change except by cards leaving from the top, and cards in it are unknown until they leave it.

- No searching, shuffling, scrying, surveilling, fatesealing, tucking, bottoming, reordering, cascade, or otherwise putting a card into a library. Caught by Scryfall keywords, Tagger tag signals, and a minimal bottom-of-library text check.
- No private looks at cards in the library, and no revealing a top card and leaving it there.
- Cards may leave the top into a hand, battlefield, graveyard, or exile in their existing order, including milling and dredge. Public reveal-and-remove effects are fine, but every revealed card must leave the library.

### §3 No acceleration

Mana comes only from the station.

- No card may add mana, grant extra land plays, or grant an extra turn.
- One-time untaps of lands are fine: they refund mana already spent rather than accelerating permanently.
- Station lands cannot be destroyed, bounced, animated, stolen, or kept off the battlefield; tapping and temporary exile that returns the land are fine. Effects may check their printed land types.
- Affinity, delve, emerge, cost reduction and cost increases (tax) are fine.

## Guiding principles (advisory)

These are judgement calls for the maintainer, not enforced rules. The audit's categories, roles and stats surface them; add an `exclude` override in `config/overrides.json` when you decide a card crosses a line.

1. **Favor versatility.** Avoid single-minded hate and dead draws: a hate card should bring a body or a fallback mode. Favor modal spells and two-job cards; minimize vanilla creatures unless they are icons. Avoid parasitic build-arounds that need specific other cards to be worth a slot (a particular type or strategy payoff, or a condition that is often false).
2. **Avoid power outliers.** Keep power flat: avoid cards about a tier above the pool's average, or that win the game on their own.

## Pool structure

The 180-card library is filled purely by popularity across all colors and card types, then adjusted by lowest-cost popularity swaps to satisfy the hard bounds in `config/config.json` (`structure`): 90 creatures (the rest noncreature cards), per-color min/max for W/U/B/R/G (currently 25–30 each), plus overall colorless (currently 10–20) and multicolor (currently 20–30). Optional per-guild and per-triple bounds are supported but unconfigured. Unconfigured groups are left unconstrained. Colors without configured bounds keep an advisory 12–40 warning. No lands are in the library; the station entries stay outside it.

## How the pool was chosen

Every card had to pass the setup rules and hard rules §1–§3 above (guiding principles are advisory and never reject a card), have an ordinary paper printing, and be a staple of active landless public cubes (0 mainboard lands, 100–540 cards, at least 1 follower, updated within the last two years; bounds in `config/config.json` `cube`). The remaining cards were ranked globally by how many active landless cubes play them, with alphabetical name only as the exact-tie breaker. Elo is an advisory display rating, never a selection criterion. The top 180 cards were taken, then the tool swapped cards by lowest popularity cost until the creature, per-color, colorless and multicolor bounds were met.
