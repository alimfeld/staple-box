# The Staple Box

A 180-card singleton Battle Box for two players: one shared spell-only library, no deck-building, no accessories. Every card is a cube staple (played in active landless public Cube Cobra cubes: no mainboard lands, 100–540 cards, at least 1 follower, updated within the last two years).

The design rules, guidelines, setup, and default pool structure live in [`cube/primer.md`](cube/primer.md). The current list is `cube/cubecobra-import.csv`, ready to import into Cube Cobra.

## How cards are selected

In short: rank every card purely by cube popularity, throw out anything that breaks the rules, has no paper printing, or is excluded, then fill all 180 slots globally with the best remaining cards, adjusting by lowest-cost swaps to satisfy the configured creature, color and guild bounds. Elo is an advisory display rating, never a selection criterion.

1. **Popularity.** A card's staple share is the percentage of active landless public Cube Cobra cubes (0 mainboard lands, 100–540 cards, at least 1 follower, updated within the last two years — bounds live in `config/config.json` `cube`: `maxAgeYears`, `landlessOnly`, `minCards`, optional `maxCards`, `minFollowing`) that play it; `refresh.mjs` computes this from Cube Cobra's public export and caches the top `total * 6` cards plus the current list and overrides, so the cache cutoff scales with the pool size. The share is a display rating only; selection is pure ranking.
2. **Hard filters.** A card must pass the setup rules and hard rules §1–§3 in `cube/primer.md`, have a paper English non-foil printing (Scryfall), and not be excluded in `config/overrides.json`. Hard-rule detection uses Scryfall keywords, layout/type/pips, existing Scryfall Tagger tag signals, and minimal oracle-text checks for tokens, library search/shuffle, and land-card assumptions; cards with no match pass and are curated with `exclude` overrides. The guiding principles there are advisory for the maintainer, never filters: the audit's categories, roles and stats surface them, and you act on them with an `exclude` override. The CSV uses each card's earliest regular such printing (non-promo, non-variation, non-borderless, non-full/extended-art), falling back to alternate art only when no regular printing exists, so the imported cube and gallery share the canonical first-printing art. Overrides are `include` (pin a card in Mainboard and waive hard-rule rejection for that card, with the reason shown) or `exclude` (ban it), always with a reason.
3. **Structure.** The pool fills all 180 slots in one global popularity ranking, then `plan.mjs` swaps cards by lowest popularity cost to satisfy the hard bounds in `config/config.json` (`structure`): creature density (90 creatures), per-color min/max for W/U/B/R/G (currently 25–30 each), overall `colorless` (currently 10–20), and overall `multicolor` (currently 20–30). Optional per-guild min/max (`guilds`, canonical pairs like `WU`, `GW`, `RW`) and per-triple min/max (`triples`, like `WUB`, `WRG`, `UBG`) are supported but currently unconfigured; unconfigured groups are left unconstrained. `plan.mjs` refuses to write on conflicts, and `check.mjs` errors if the list drifts. Every run re-ranks the full legal staple pool by raw staple share descending, with alphabetical name only as the exact-tie breaker. `node tools/plan.mjs` proposes the cuts and additions; `--write` applies them.
4. **Balance (advisory).** `check.mjs` warns when the per-color average Elo spread exceeds 150 or when a card sits more than 200 Elo above the pool median. Colors without a configured min/max fall back to a 12–40 advisory warning. These warnings never cut or add cards; use `config/overrides.json` if you decide to act.
5. **Audit.** `node tools/check.mjs` verifies the list against the setup rules, hard rules §1–§3, creature range, configured color/multicolor/guild/triple bounds and station entries, and warns on power balance (per-color Elo spread and power outliers). Checks are read-only and do not influence selection; warnings flag where to edit overrides by hand.

## Repository layout

```
.
├── README.md
├── Makefile                   # target shortcuts for the tools below
├── cube/
│   ├── primer.md              # standalone Cube Cobra overview (rules, guidelines, setup, pool structure)
│   └── cubecobra-import.csv   # 180 mainboard cards + fixed station entries
├── config/
│   ├── config.json            # creature/color/guild bounds, cube recency/population filters, station entries
│   └── overrides.json         # per-card include/exclude overrides with reasons
└── tools/
    ├── lib.mjs                # shared paths, CSV, config, overrides, cache helpers
    ├── rules.mjs              # setup/hard rules §1-§3, tag signals, descriptive stats
    ├── refresh.mjs            # rebuild .cache from Cube Cobra + Scryfall
    ├── audit.mjs              # shared audit used by check.mjs and gallery.mjs
    ├── check.mjs              # audit the CSV against the list definition; structure errors, color/balance warnings
    ├── plan.mjs               # propose cuts/additions for the popularity fill and structure bounds; --write applies them
    ├── why.mjs                # explain a single card
    ├── gallery.mjs            # build static card gallery cube/gallery.html
    └── selftest.mjs           # assert-based rule/grouping checks
```
`.cache/` is created at the repo root by `refresh` (gitignored): compact `staple-stats.json`, `cards.json` (including Cube Cobra pick-derived Elo), and `tags.json` (grouped Scryfall tag signals for rules and stats) snapshots for offline checks, plus `.cache/raw/` holding the downloaded Cube Cobra and Scryfall source files. `refresh` records each source's upstream version in `.cache/raw/meta.json` and reuses the local copy until Cube Cobra's export or Scryfall's bulk data updates.

## Tooling

Requires only Node.js (no dependencies, no install step). Run commands from the repository root, either directly or via the `Makefile` targets:

```bash
node tools/refresh.mjs          # download public Cube Cobra + Scryfall exports; rebuild cache
node tools/check.mjs            # audit the current list
node tools/plan.mjs             # print proposed cuts/additions (no writes)
node tools/plan.mjs --write     # apply the proposal to cube/cubecobra-import.csv
node tools/why.mjs "<card>"     # explain inclusion, flags, staple share, overrides
node tools/gallery.mjs          # build cube/gallery.html (open in a browser)
node tools/selftest.mjs         # run rule/grouping self-checks

make refresh                    # same as node tools/refresh.mjs
make check                      # same as node tools/check.mjs
make plan                       # same as node tools/plan.mjs
make plan-write                 # same as node tools/plan.mjs --write
make why CARD="<card>"          # same as node tools/why.mjs "<card>"
make gallery                    # same as node tools/gallery.mjs
make selftest                   # same as node tools/selftest.mjs
```

- **Change the pool size or creature guardrail**: edit `config/config.json`, keep `cube/primer.md` in sync, then run `node tools/plan.mjs` and apply. The cache candidate cutoff follows `total` automatically.
- **Challenge a card**: add an entry to `config/overrides.json` using `include` (pin a card in Mainboard and waive rule rejection for it) or `exclude` (never add/propose it again), always with a reason.
- **Change a hard rule**: update the rule in `cube/primer.md` and the matching detector in `tools/rules.mjs` (add an override for a one-off exception). Detection uses Scryfall keywords, layout/type/pips, existing Tagger tag groups (`TAG_SIGNAL_GROUPS`: explicit `slugs` for exact rule categories and hierarchy-expanded `roots` where safe), a minimal oracle-text check for token creation (`token` after stripping `nontoken`), a minimal oracle-text check for searching or shuffling a library (`search`/`shuffle` after stripping reminder text), and a minimal oracle-text check for land-card assumptions (`land card`/`additional land` after stripping reminder text, plus non-plain cycling keywords). Avoid adding new text regexes: if an existing tag is merely missing on an obvious card, add that tag on Scryfall Tagger and refresh; if no existing tag fits, leave the card legal and add an `exclude` override. To exclude a card on a guiding principle, add an `exclude` override instead.
- **Refresh staple data**: run `node tools/refresh.mjs`. It uses public exports and rebuilds the compact cache files; the raw downloads are kept in `.cache/raw/` and only re-downloaded when the upstream version changes (delete a file there or its entry in `meta.json` to force a re-download).

## Card ratings (gallery)

Every library card in `cube/gallery.html` shows the three ratings and any per-card flags (including a Power outlier badge):

- **Staple** — share of active landless public cubes (100–540 cards, ≥1 follower, ≤2y), shown as a raw percentage.
- **Power** — Cube Cobra Elo from `export/simpleCardDict.json`, shown raw (1200 baseline, 1300 typical staple, 1500+ strong).
- **Sets** — number of distinct paper English sets the card was printed in (Scryfall `default_cards`), promo sets not counted separately from their set, shown raw.

The gallery has five top-level tabs:

- **Mainboard** — the 180 library cards grouped by color category, type and mana value. The `Stats` sub-tab shows the same audit summary and grouped advisory warnings as `check.mjs`, plus `plan.mjs` status; warnings link to the matching card or color filter where possible.
- **Maybeboard** — the next 180 rule-legal staples by the same pure-popularity ranking (lands excluded), filterable by color category. Excluded cards keep their ranked slot and are marked excluded.
- **Missed** — the top 180 rule-blocked nonland staples by the same ranking, showing their active rule flags, filterable by color category. Lands are never in a Battle Box and are filtered out. Excluded cards keep their ranked slot and are marked excluded.
- **Overrides** — every card with an entry in `config/overrides.json`, shown as a card with its override badges, reason and live status (for excluded cards, where it would otherwise rank). `include` overrides also appear marked on Mainboard.
- **Lands** — the 10 fixed station entries (5 basics and 5 duals), kept outside Mainboard so they never count toward its 180-card stats.
