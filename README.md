# The Staple Box

A 180-card singleton Battle Box for two players: one shared spell-only library, no deck-building, no accessories. Every card is a cube staple (played in active public Cube Cobra cubes updated within the last year).

The design rules, guidelines, setup, and default pool structure live in [`cube/primer.md`](cube/primer.md). The current list is `cube/cubecobra-import.csv`, ready to import into Cube Cobra.

## How cards are selected

In short: rank every card purely by cube popularity, throw out anything that breaks the rules, has no paper printing, or is excluded, then fill all 180 slots globally with the best remaining cards, adjusting only to keep the creature range. Elo is an advisory display rating, never a selection criterion.

1. **Popularity.** A card's staple share is the percentage of active public Cube Cobra cubes (updated within the last year) that play it; `refresh.mjs` computes this from Cube Cobra's public export and caches the top `total * 6` cards plus the current list and overrides, so the cache cutoff scales with the pool size. The share is a display rating only; selection is pure ranking.
2. **Hard filters.** A card must pass the setup rules and hard rules §1–§3 in `cube/primer.md`, have a paper English non-foil printing (Scryfall), and not be excluded in `config/overrides.json`. The guiding principles there are advisory for the maintainer, never filters: the audit's categories, oracle-tag flags, roles and stats surface them, and you act on them with an `exclude` override. The CSV uses each card's earliest regular such printing (non-promo, non-variation, non-borderless, non-full/extended-art), falling back to alternate art only when no regular printing exists, so the imported cube and gallery share the canonical first-printing art. Overrides are `include` (pin a card in Mainboard and waive hard-rule rejection for that card, with the reason shown) or `exclude` (ban it), always with a reason.
3. **Structure.** The pool fills all 180 slots in one global popularity ranking; there are no color, multicolor-pair or colorless quotas, so colors may skew, and cards may have any number of colors. The one hard composition guardrail is creature density: 82–94 creatures (creature = any card with the Creature type). This range lives in `config/config.json` (`structure`) and `cube/primer.md`; `plan.mjs` swaps the lowest-popularity spells for the best remaining creatures (or vice versa) to hit it, refusing to write on conflicts, and `check.mjs` errors if the list drifts. Every run re-ranks the full legal staple pool by raw staple share descending, with alphabetical name only as the exact-tie breaker. `node tools/plan.mjs` proposes the cuts and additions; `--write` applies them.
4. **Balance and color (advisory).** `check.mjs` warns when any color falls below 12 cards or rises above 40, when the per-color average Elo spread exceeds 150, or when a card sits more than 200 Elo above the pool median. These are warnings only — they never cut or add cards; use `config/overrides.json` if you decide to act.
5. **Audit.** `node tools/check.mjs` verifies the list against the setup rules, hard rules §1–§3, creature range and station entries, and warns on color distribution, soft composition targets (creature, removal, curve and theme coverage), oracle-tag matches of open-ended rules, power outliers, and more than two cards from one functional tag family in a color (for example `banish`). Checks are read-only and do not influence selection; warnings flag where to edit overrides by hand.

## Repository layout

```
.
├── README.md
├── Makefile                   # target shortcuts for the tools below
├── cube/
│   ├── primer.md              # standalone Cube Cobra overview (rules, guidelines, setup, pool structure)
│   └── cubecobra-import.csv   # 180 mainboard cards + fixed station entries
├── config/
│   ├── config.json            # creature guardrail, cube recency filter, station entries
│   └── overrides.json         # per-card include/exclude overrides with reasons
└── tools/
    ├── lib.mjs                # shared paths, CSV, config, overrides, cache helpers
    ├── rules.mjs              # setup/hard rules §1-§3, advisory oracle signals, descriptive stats
    ├── refresh.mjs            # rebuild .cache from Cube Cobra + Scryfall
    ├── audit.mjs              # shared audit used by check.mjs and gallery.mjs
    ├── check.mjs              # audit the CSV against the list definition; structure errors, color/balance warnings
    ├── plan.mjs               # propose cuts/additions for the global popularity fill and creature guardrail; --write applies them
    ├── why.mjs                # explain a single card
    ├── gallery.mjs            # build static card gallery cube/gallery.html
    └── selftest.mjs           # assert-based rule/grouping checks
```
`.cache/` is created at the repo root by `refresh` (gitignored): compact `staple-stats.json`, `cards.json` (including Cube Cobra pick-derived Elo), and `tags.json` (Scryfall Oracle Tag advisory matches and grouped signal tags) snapshots for offline checks, plus `.cache/raw/` holding the downloaded Cube Cobra and Scryfall source files. `refresh` records each source's upstream version in `.cache/raw/meta.json` and reuses the local copy until Cube Cobra's export or Scryfall's bulk data updates.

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
- **Change a hard rule**: update the rule in `cube/primer.md` and the matching detector in `tools/rules.mjs` (add an override for a one-off exception). Detection combines Scryfall keywords, Tagger tag groups (`TAG_SIGNAL_GROUPS`: explicit `slugs` for exact rule categories and hierarchy-expanded `roots` where safe), and narrow oracle-text regexes for context-sensitive cases or a missing tag cache (tags alone can be noisy or incomplete). To exclude a card on a guiding principle, add an `exclude` override instead.
- **Refresh staple data**: run `node tools/refresh.mjs`. It uses public exports and rebuilds the compact cache files; the raw downloads are kept in `.cache/raw/` and only re-downloaded when the upstream version changes (delete a file there or its entry in `meta.json` to force a re-download).

## Card ratings (gallery)

Every library card in `cube/gallery.html` shows the three ratings and any per-card flags (including a Power outlier badge):

- **Staple** — share of active public cubes, shown as a raw percentage.
- **Power** — Cube Cobra Elo from `export/simpleCardDict.json`, shown raw (1200 baseline, 1300 typical staple, 1500+ strong).
- **Sets** — number of distinct paper English sets the card was printed in (Scryfall `default_cards`), promo sets not counted separately from their set, shown raw.

The gallery has five top-level tabs:

- **Mainboard** — the 180 library cards grouped by color category, type and mana value. The `Stats` sub-tab shows the same audit summary and grouped advisory warnings as `check.mjs`, plus `plan.mjs` status; warnings link to the matching card or color filter where possible.
- **Maybeboard** — the next 100 rule-legal staples by the same pure-popularity ranking (lands excluded), filterable by color category. Excluded cards keep their ranked slot and are marked excluded.
- **Missed** — the top 100 rule-blocked nonland staples by the same ranking, showing their active rule flags, filterable by color category. Lands are never in a Battle Box and are filtered out. Excluded cards keep their ranked slot and are marked excluded.
- **Overrides** — every card with an entry in `config/overrides.json`, shown as a card with its override badges, reason and live status (for excluded cards, where it would otherwise rank). `include` overrides also appear marked on Mainboard.
- **Lands** — the 10 fixed station entries (5 basics and 5 duals), kept outside Mainboard so they never count toward its 180-card stats.
