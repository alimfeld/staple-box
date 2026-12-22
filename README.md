# The Staple Box

A 180-card singleton Battle Box for two players: one shared spell-only library, no deck-building, no accessories. Every card is a cube staple (at least 2% of active public Cube Cobra cubes).

The design rules, guidelines, setup, and default pool structure live in [`cube/primer.md`](cube/primer.md). The current list is `cube/cubecobra-import.csv`, ready to import into Cube Cobra.

## How cards are selected

In short: rank every card by cube popularity, throw out anything that breaks the rules, has no paper printing or fewer than two sets, is excluded, or falls below the 2% staple floor, then fill each color and quota slot with the best remaining cards, using flexibility (modal or multi-role cards) as the tiebreaker.

1. **Popularity.** A card's staple share is the percentage of active public Cube Cobra cubes (180–720 cards, updated within two years) that play it; the floor is 2%. `refresh.mjs` computes this from Cube Cobra's public export.
2. **Hard filters.** A card must pass the rules and guiding principles in `cube/primer.md`, have a paper English non-foil printing (Scryfall), appear in at least two distinct paper English sets (promo sets count as their parent set), be at most two colors, and not be excluded in `config/overrides.json`. The CSV uses each card's earliest regular such printing (non-promo, non-variation, non-borderless, non-full/extended-art), falling back to alternate art only when no regular printing exists, so the imported cube and gallery share the canonical first-printing art. Overrides can waive a rule or the staple floor (`allow`), pin a card in (`include`), or ban it (`exclude`), always with a reason.
3. **Structure.** The pool has 86–94 creatures (about half) and 8–20 creatures in each monocolor section (creature = any card with the Creature type). These targets live in `config/config.json` (`structure`), are stated in `cube/primer.md`, and are enforced by both tools: `plan.mjs` swaps cards within a group to hit them (refusing to write on conflicts) and `check.mjs` errors if the list drifts. Cards in the list that fail a filter or exceed a quota group are cut (least popular, least flexible first); under-filled groups are topped up from the legal staple pool (most popular, most flexible first). Near-duplicate cards (same color identity, card class, mana value, and matching printed oracle text or a shared narrow functional oracle tag) are capped at one per cluster; `plan.mjs` cuts extra cluster-mates and skips them when topping up, and `check.mjs` warns while any remain. Use an `allow` override with `rule: "duplicate"` to keep both. `node tools/plan.mjs` proposes the cuts and additions; `--write` applies them.
4. **Balance (advisory).** `check.mjs` warns when the per-color average Elo spread exceeds 150 or a card sits more than 200 Elo above the pool median. These are warnings only — they never cut or add cards; use `config/overrides.json` if you decide to act.
5. **Audit.** `node tools/check.mjs` verifies the list against the rules, quotas, structure, staple floor and station entries, and warns on soft composition targets (creature, removal, curve and theme coverage), remaining near-duplicate clusters, and more than two cards from one functional tag family in a color (for example `banish`). Checks are read-only and do not influence selection; warnings flag where to edit overrides or quotas by hand.

## Repository layout

```
.
├── README.md
├── cube/
│   ├── primer.md              # standalone Cube Cobra overview (rules, guidelines, setup, pool structure)
│   └── cubecobra-import.csv   # 180 mainboard cards + fixed station entries
├── config/
│   ├── config.json            # quotas, creature structure, staple floor, active-cube filters, station entries
│   └── overrides.json         # per-card allow/include/exclude challenges with reasons
└── tools/
    ├── lib.mjs                # shared paths, CSV, config, overrides, cache helpers
    ├── rules.mjs              # hard rules, unambiguous principles, descriptive stats
    ├── refresh.mjs            # rebuild .cache from Cube Cobra + Scryfall
    ├── check.mjs              # audit the CSV against the list definition; structure errors, balance warnings
    ├── plan.mjs               # propose cuts/additions to hit quotas and structure; --write applies them
    ├── why.mjs                # explain a single card
    ├── gallery.mjs            # build static card gallery cube/gallery.html
    └── selftest.mjs           # assert-based rule/grouping checks
```
`.cache/` is created at the repo root by `refresh` (gitignored): compact `staple-stats.json`, `cards.json` (including Cube Cobra pick-derived Elo), and `tags.json` (Scryfall Oracle Tag advisory matches and grouped signal tags) snapshots for offline checks.

## Tooling

Requires only Node.js (no dependencies, no install step). Run commands from the repository root:

```bash
node tools/refresh.mjs          # download public Cube Cobra + Scryfall exports; rebuild cache
node tools/check.mjs            # audit the current list
node tools/plan.mjs             # print proposed cuts/additions (no writes)
node tools/plan.mjs --write     # apply the proposal to cube/cubecobra-import.csv
node tools/why.mjs "<card>"     # explain inclusion, flags, staple share, overrides
node tools/gallery.mjs          # build cube/gallery.html (open in a browser)
node tools/selftest.mjs         # run rule/grouping self-checks
```

- **Change quotas** (for example, fewer mono-color cards and more multicolor/artifacts): edit `config/config.json`, keep `cube/primer.md` in sync, then run `node tools/plan.mjs` and apply.
- **Challenge a card**: add an entry to `config/overrides.json` using `allow` (permit a flagged card or a near-duplicate cluster-mate with `rule: "duplicate"`), `include` (pin a card in the list), or `exclude` (never add/propose it again), always with a reason.
- **Change a filtering rule**: update the rule in `cube/primer.md` and the matching detector in `tools/rules.mjs` (add an override for a one-off exception). Detection combines Scryfall keywords, grouped Tagger tags (`TAG_SIGNAL_GROUPS`) where they match the rule exactly, and oracle-text regexes for context-sensitive cases (tags alone can be noisy or incomplete).
- **Refresh staple data**: run `node tools/refresh.mjs`. It uses public exports and replaces the compact cache files; the raw downloads are temporary.

## Card ratings (gallery)

Every library card in `cube/gallery.html` shows the four ratings, the descriptive roles/pips/theme tags, and any per-card flags (including a Power outlier badge):

- **Staple** — share of active public cubes (the list's 2% staple floor), shown as a raw percentage.
- **Vers** — 1–5 versatility heuristic from `classify()` roles: `1 + any functional role + up to 2 extra distinct functional roles + modal/flex`, capped at 5.
- **Power** — Cube Cobra Elo from `export/simpleCardDict.json`, shown raw (1200 baseline, 1300 typical staple, 1500+ strong).
- **Sets** — number of distinct paper English sets the card was printed in (Scryfall `default_cards`), promo sets not counted separately from their set, shown raw.

The **Rule-Blocked Gems** tab lists every otherwise-eligible card that passes the popularity (≥10%), versatility (≥3) and power (Elo 1275–1533) bars but carries active rule or guideline flags, ranked by an equal-weight normalized composite of the three ratings. Per-color sub-tabs show that color's qualifying gems and top it up to the mainboard quota with the next-best blocked cards by Gem score (lands excluded). The **Missed 180** tab shows a shadow mainboard of rule-blocked nonland cards with the same color quotas and creature structure as the mainboard, filled in `plan.mjs` selection order.
