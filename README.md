# The Staple Box

A singleton Battle Box for two players: one shared spell-only library, no deck-building, no accessories. The configured cube sizes are 180, 360, 540 and 720; each larger size extends the previous one by the next slice (prefix-cumulative). Every card is a cube staple (played in active public Cube Cobra battle-box cubes: 90–720 cards, ≤10 nonbasic mainboard lands, battle box in keywords/tags/categories (including the Overview Settings checkbox), updated within the last two years; no minimum follower).

The design rules, card selection rationale, and guiding principles live in [`cube/primer.md`](cube/primer.md). The current list is `cube/cubecobra-import.csv`, ready to import into Cube Cobra.

## How cards are selected

In short: rank every card purely by cube popularity, throw out anything that breaks the rules, has no paper printing, or is excluded, then fill each configured slice with the best remaining cards in order, adjusting by lowest-cost swaps inside that slice to satisfy the percentage structure bounds at every cube size. Elo is an advisory display rating, never a selection criterion.

1. **Popularity.** A card's staple share is the percentage of active public Cube Cobra battle-box cubes (90–720 cards, updated within the last two years, ≤10 nonbasic mainboard lands, and `battle box` in keywords/tags/categories (including the Overview Settings checkbox) — bounds live in `config/config.json` `cube`: `maxAgeYears`, `stationLandsMax`, `minCards`, optional `maxCards`, `minFollowing`) that play it. `refresh.mjs` fetches public Cube Cobra metadata for candidate cubes (cached in `.cache/cube-meta.json` and refreshed only when a cube changes), uses only the positive `battle box` signal in keywords/tags/categories (no title, primer or negative signals), and caches the top `largestSize * 6` cards plus the current list and overrides. Land cards are never part of the library and are skipped when tallying staples. The share is a display rating only; selection is pure ranking.
2. **Hard filters.** A card must pass the hard rules in `cube/primer.md`, have a paper English non-foil printing (Scryfall), and not be excluded in `config/overrides.json`. The hard rules only reject cards that do something real: cards of excluded types, cards that create or need an excluded mechanism, cards that name a land on the battlefield to destroy/exile/sacrifice it, active library search/shuffle, and cards outside the setup. Naming absent things (planeswalker targets, counters in dead text, land cards in other zones, search hate) is harmless text; `classify()` reports those as advisory per-card warnings (`WARNING_DEFS`), which the gallery shows as badges/filters and `check.mjs` lists, but never rejects. Hard-rule detection uses Scryfall keywords, layout/type/pips, existing Scryfall Tagger tag signals, and minimal oracle-text checks (after stripping reminder text and the card name); cards with no match pass and are curated with `exclude` overrides. The guiding principles are advisory for the maintainer, never filters: the audit's categories, roles and stats surface them, and you act on them with an `exclude` override. The CSV uses each card's earliest regular such printing (non-promo, non-variation, non-borderless, non-full/extended-art), falling back to alternate art only when no regular printing exists, so the imported cube and gallery share the canonical first-printing art. Overrides are `include` (waive hard-rule rejection for that card, with the reason shown; it then ranks naturally by popularity) or `exclude` (ban it), always with a reason.
3. **Structure.** `config/config.json` lists `sizes` (currently 180, 360, 540, 720) and percentage bounds in `structure`: creature density (50%), per-color min/max for W/U/B/R/G (13.89–16.67% each), `colorless` (5.56–11.11%) and `multicolor` (11.11–16.67%). Optional per-guild (`guilds`, canonical pairs like `WU`, `GW`, `RW`) and per-triple (`triples`, like `WUB`, `WRG`, `UBG`) percentages are supported but currently unconfigured. Bounds become integer card counts per size (`Math.round` of the percentage times the size). Slices are the consecutive bands derived from `sizes` (1–180, 181–360, 361–540, 541–720) and every card in the CSV carries its slice tag (`slice-1-180`, …) in the `tags` column. `plan.mjs` fills bands in order: each band takes the best remaining cards up to its checkpoint size, then lowest-cost swaps only within that band satisfy that size's bounds while earlier bands stay frozen; if a band cannot satisfy its bounds the plan reports a conflict and refuses to write. Every run re-ranks the full legal staple pool by raw staple share descending, with alphabetical name only as the exact-tie breaker. `node tools/plan.mjs` proposes the cuts and additions; `--write` applies them and retags the slices.
4. **Balance (advisory).** `check.mjs` warns when the per-color average Elo spread exceeds 150 or when a card sits more than 200 Elo above the pool median. Colors without a configured min/max fall back to a 12–40 advisory warning. These warnings never cut or add cards; use `config/overrides.json` if you decide to act.
5. **Audit.** `node tools/check.mjs` verifies the list against the setup rules, hard rules §1–§3, slice counts and tags, the percentage structure bounds at every configured size, and station entries, and warns on power balance (per-color Elo spread and power outliers). Checks are read-only and do not influence selection; warnings flag where to edit overrides by hand.

## Repository layout

```
.
├── README.md
├── Makefile                   # target shortcuts for the tools below
├── cube/
│   ├── primer.md              # standalone Cube Cobra primer (rules, card selection, guiding principles)
│   └── cubecobra-import.csv   # mainboard cards for all slices (tags slice-1-180 …) + fixed station entries
├── config/
│   ├── config.json            # cube sizes, percentage structure bounds, cube recency/population filters, station entries, optional printProfile
│   ├── overrides.json         # per-card include/exclude overrides with reasons
│   └── print-overrides.json   # optional per-card MPC variant/image ID overrides (card name -> suffix/regex or image ID)
└── tools/
    ├── lib.mjs                # shared paths, CSV, config, overrides, cache helpers
    ├── rules.mjs              # setup/hard rules §1–§3, tag signals, descriptive stats
    ├── refresh.mjs            # rebuild .cache from Cube Cobra + Scryfall
    ├── audit.mjs              # shared audit used by check.mjs and gallery.mjs
    ├── check.mjs              # audit the CSV against the list definition; structure errors, color/balance warnings
    ├── plan.mjs               # propose cuts/additions for the popularity fill and structure bounds; --write applies them
    ├── planner.mjs            # shared prefix-cumulative band fill + structure repair
    ├── why.mjs                # explain a single card
    ├── mpc-lib.mjs            # MPC query names, variant suffix parsing/selection, image IDs
    ├── mpc-data.mjs           # MPC API lookup + .cache/mpc source/coverage caches
    ├── mpc-profile.mjs        # print profile coverage, station overrides, print selection, missed/replacements
    ├── mpcfill.mjs            # write cube/mpcfill.txt for mpcfill.com (profile-aware; --size/--refresh)
    ├── gallery.mjs            # build static card gallery cube/gallery.html
    └── selftest.mjs           # assert-based rule/grouping/MPC checks
```
`.cache/` is created at the repo root by `refresh` (gitignored): compact `staple-stats.json`, `cards.json` (including Cube Cobra pick-derived Elo), and `tags.json` (grouped Scryfall tag signals for rules and stats) snapshots for offline checks, `cube-meta.json` holding cached Cube Cobra tags/categories for candidate cubes, plus `.cache/raw/` holding the downloaded Cube Cobra and Scryfall source files. `refresh` records each source's upstream version in `.cache/raw/meta.json` and reuses the local copy until Cube Cobra's export or Scryfall's bulk data updates. `.cache/mpc/` holds cached MPC Autofill source image metadata (`source-*.json`) and the contributor coverage ranking (`coverage.json`), fetched lazily for the active print profile and refreshed explicitly by `make mpc-refresh`.

## Tooling

Requires only Node.js (no dependencies, no install step). Run commands from the repository root, either directly or via the `Makefile` targets:

```bash
node tools/refresh.mjs          # download public Cube Cobra + Scryfall exports; rebuild cache
node tools/check.mjs            # audit the current list
node tools/plan.mjs             # print proposed cuts/additions (no writes)
node tools/plan.mjs --write     # apply the proposal to cube/cubecobra-import.csv
node tools/why.mjs "<card>"     # explain inclusion, flags, staple share, overrides
node tools/mpcfill.mjs          # write cube/mpcfill.txt for mpcfill.com (uses printProfile if configured)
node tools/mpcfill.mjs --size 180  # one-off size override (must be a configured size)
node tools/mpcfill.mjs --refresh   # force-refresh MPC caches, then write cube/mpcfill.txt
node tools/gallery.mjs          # build cube/gallery.html (open in a browser)
node tools/selftest.mjs         # run rule/grouping/MPC self-checks

make refresh                    # same as node tools/refresh.mjs
make check                      # same as node tools/check.mjs
make plan                       # same as node tools/plan.mjs
make plan-write                 # same as node tools/plan.mjs --write
make why CARD="<card>"          # same as node tools/why.mjs "<card>"
make gallery                    # same as node tools/gallery.mjs
make mpcfill                    # same as node tools/mpcfill.mjs
make mpc-refresh                # same as node tools/mpcfill.mjs --refresh
make selftest                   # same as node tools/selftest.mjs
```

- **Change cube sizes or structure percentages**: edit `config/config.json` (`sizes`, `structure`), refresh if the largest size grew, then run `node tools/plan.mjs` and apply. The cache candidate cutoff follows the largest size automatically; slice tags follow the configured ranges.
- **Challenge a card**: add an entry to `config/overrides.json` using `include` (waive rule rejection for it; it still ranks by popularity) or `exclude` (never add/propose it again), always with a reason.
- **Change a hard rule**: update the rule in `cube/primer.md` and the matching detector in `tools/rules.mjs` (add an override for a one-off exception). Hard rules reject only what a card creates/needs, direct land destruction, or active search/shuffle; inert mentions become advisory warnings (`WARNING_DEFS`) instead of blocks. Detection uses Scryfall keywords, layout/type/pips, existing Tagger tag groups (`TAG_SIGNAL_GROUPS`: explicit `slugs` for exact rule categories and hierarchy-expanded `roots` where safe), and minimal oracle-text checks on `rulesText(card)` (reminder text and the card's own name stripped). Prefer a keyword or tag when one already covers the wording: if an existing tag is merely missing on an obvious card, add that tag on Scryfall Tagger and refresh; only add a text pattern when no existing tag fits, otherwise leave the card legal and add an `exclude` override. To exclude a card on a guiding principle or warning, add an `exclude` override instead.
- **Refresh staple data**: run `node tools/refresh.mjs`. It uses public exports and rebuilds the compact cache files; the raw downloads are kept in `.cache/raw/` and only re-downloaded when the upstream version changes (delete a file there or its entry in `meta.json` to force a re-download).

## Print profile (MPC Autofill)

`config/config.json` may carry an optional `printProfile` block. Without it, `mpcfill.mjs` keeps the plain export (all mainboard names + station names); with it, the mainboard is filtered to one primary MPC contributor's images (with optional fallback contributors) and each line carries an `@imageID`:

```json
"printProfile": {
  "source": "WillieTanner",
  "fallbackSources": ["Pozzum"],
  "size": 540,
  "minDPI": 800,
  "language": "EN",
  "variantPreference": ["^$", "^a$", "^b$"],
  "stationOverrides": { "basics": "Chilli_Axe", "duals": "Pozzum" }
}
```

- `source` (required) is the primary MPC Autofill contributor/source for mainboard cards. `fallbackSources` (optional) lists contributors tried in order for a mainboard card when the primary source has no eligible image. `size` (required) selects one of the configured `sizes`; `--size` overrides it for one export. `minDPI` defaults to 800 and `language` to `EN`.
- Coverage is exact: a card needs an English image at or above `minDPI` from the primary source or a fallback source. Cards no source covers are excluded and replaced by the next-best covered cards from the full list using the same prefix-cumulative band planner and structure bounds; conflicts abort the export rather than distorting the cube. The canonical cube CSV is untouched.
- `variantPreference` is an ordered list of regexes matched against a variant's trailing parenthetical suffix (e.g. `a` in `Faerie Guidemother (a)`; `^$` is the unsuffixed image). If omitted, the deterministic heuristic prefers unsuffixed, then suffixes `a`…`z`, then natural lexicographic order, then image ID. `config/print-overrides.json` can override individual cards by suffix/regex or an explicit MPC image ID; it applies before the global patterns.
- `stationOverrides` is group-level only (`basics` / `duals`), each naming a source; all cards in the group must resolve under the same DPI/language/variant rules or export fails. Unconfigured groups (and cardbacks) remain plain names, so MPC Autofill picks them in the UI.
- MPC exposes no bulk card dump; `mpcfill.mjs` fetches the needed names through the public API (`/2/editorSearch/` + `/2/cards/`) and caches the result in `.cache/mpc/`. Gallery uses the cached source data; `make mpc-refresh` refreshes source caches and the all-contributor coverage ranking. When a line uses `@imageID`, the source must still be enabled with compatible search filters in MPC Autofill's UI.
- Names containing `//` are canonicalized because MPC treats `//` as the front/back separator: Adventures use the front face only, Split cards use a space (`Fire // Ice` -> `Fire Ice`).

## Card ratings (gallery)

Every library card in `cube/gallery.html` shows the three ratings, any per-card hard flags, advisory warnings, and a Power outlier badge (Elo > full-mainboard median + 200):

- **Staple** — share of active public battle-box cubes (90–720 cards, ≤2y, ≤10 nonbasic mainboard lands, battle box in keywords/tags/categories), shown as a raw percentage.
- **Power** — Cube Cobra Elo from `export/simpleCardDict.json`, shown raw (1200 baseline, 1300 typical staple, 1500+ strong).
- **Sets** — number of distinct paper English sets the card was printed in (Scryfall `default_cards`), promo sets not counted separately from their set, shown raw.

The gallery has four top-level tabs, plus a **Print profile** tab when `printProfile` is configured:

- **Mainboard** — all library cards grouped by color category, type and mana value, with a checkbox per slice (1–180, 181–360, 361–540, 541–720). Checking the slices of a cube size shows that size; any single slice or combination can be isolated. A second checkbox row filters by warning kind (mentions of tokens/counters/etc., land card outside battlefield) and by Power outlier; checked filters are OR-matched and persist in the URL hash. The `Stats` sub-tab shows the same audit summary and grouped advisory warnings as `check.mjs`, plus `plan.mjs` status; warnings link to the matching card or color filter where possible.
- **Missed** — every hard-rule-blocked nonland staple that outranks the weakest selected card in the largest cube, showing its active rule flags, filterable by color category and by rule (checkbox per rule group such as Setup or §1; cards matching several rules appear under each). Lands are never in a Battle Box and are filtered out. Excluded cards keep their ranked slot and are marked excluded.
- **Overrides** — every card with an entry in `config/overrides.json`, shown as a card with its override badges, reason and live status (for excluded cards, whether they would rank into the largest cube or Missed). `include` overrides also appear marked on Mainboard when selected.
- **Lands** — the 10 fixed station entries (5 basics and 5 duals), kept outside Mainboard so they never count toward its stats.
- **Print profile** — profile summary, status filters (All / Included / Fallback / Replacements / Excluded–missed), exact printed mainboard list (regular mainboard order, replacements last), missed/uncovered cards with reasons and replacement mapping; when `fallbackSources` is configured, the **Fallback** sub-tab isolates cards whose image came from a fallback contributor; the **Stations** sub-tab shows the station lands with their MPC images, and the **Coverage** sub-tab holds the contributor coverage ranking (180/360/540/720 + stations) cached by `make mpc-refresh`. In this tab only, covered cards show the selected contributor's MPC image (with Scryfall fallback) and card details list all contributor variants with the chosen one marked; other tabs keep the canonical Scryfall images.
