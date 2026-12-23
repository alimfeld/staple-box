# The Staple Box

A 180-card singleton Battle Box for two players: one shared spell-only library, no deck-building, no accessories. Every card is a cube staple (at least 2% of active public Cube Cobra cubes).

The design rules, guidelines, setup, and default pool structure live in [`cube/primer.md`](cube/primer.md). The current list is `cube/cubecobra-import.csv`, ready to import into Cube Cobra.

## How cards are selected

In short: rank every card by cube popularity in 0.25-point bands, throw out anything that breaks the rules, has no paper printing, is excluded, or falls below the 2% staple floor, then fill all 180 slots globally with the best remaining cards, adjusting only to keep the creature range; inside a band, cards with more Options (choices printed on the card) win, then higher Elo, then mana value nearer 3.

1. **Popularity.** A card's staple share is the percentage of active public Cube Cobra cubes (180–720 cards, updated within two years) that play it; the floor is 2%. `refresh.mjs` computes this from Cube Cobra's public export.
2. **Hard filters.** A card must pass the rules and guiding principles in `cube/primer.md`, have a paper English non-foil printing (Scryfall), be at most two colors, and not be excluded in `config/overrides.json`. The CSV uses each card's earliest regular such printing (non-promo, non-variation, non-borderless, non-full/extended-art), falling back to alternate art only when no regular printing exists, so the imported cube and gallery share the canonical first-printing art. Overrides can waive a rule or the staple floor (`allow`), pin a card in (`include`), or ban it (`exclude`), always with a reason.
3. **Structure.** The pool fills all 180 slots in one global popularity ranking; there are no color, multicolor-pair or colorless quotas, so colors may skew. The one hard composition guardrail is creature density: 82–94 creatures (creature = any card with the Creature type). This range lives in `config/config.json` (`structure`) and `cube/primer.md`; `plan.mjs` swaps the lowest-ranked spells for the best remaining creatures (or vice versa) to hit it, refusing to write on conflicts, and `check.mjs` errors if the list drifts. Every run re-ranks the full legal staple pool: across popularity bands higher popularity wins, and within a 0.25-point band Options, then Elo, then mana value nearer 3 decide. Near-duplicate cards (same color identity, card class, mana value, and matching printed oracle text or a shared narrow functional oracle tag) are capped at one per cluster; `plan.mjs` cuts extra cluster-mates and skips them when topping up, and `check.mjs` warns while any remain. Use an `allow` override with `rule: "duplicate"` to keep both. `node tools/plan.mjs` proposes the cuts and additions; `--write` applies them.
4. **Balance and color (advisory).** `check.mjs` warns when any color falls below 12 cards or rises above 40, when the per-color average Elo spread exceeds 150, or when a card sits more than 200 Elo above the pool median. These are warnings only — they never cut or add cards; use `config/overrides.json` if you decide to act.
5. **Audit.** `node tools/check.mjs` verifies the list against the rules, creature range, staple floor and station entries, and warns on color distribution, soft composition targets (creature, removal, curve and theme coverage), remaining near-duplicate clusters, and more than two cards from one functional tag family in a color (for example `banish`). Checks are read-only and do not influence selection; warnings flag where to edit overrides by hand.

## Repository layout

```
.
├── README.md
├── cube/
│   ├── primer.md              # standalone Cube Cobra overview (rules, guidelines, setup, pool structure)
│   └── cubecobra-import.csv   # 180 mainboard cards + fixed station entries
├── config/
│   ├── config.json            # creature guardrail, staple floor, active-cube filters, station entries
│   └── overrides.json         # per-card allow/include/exclude challenges with reasons
└── tools/
    ├── lib.mjs                # shared paths, CSV, config, overrides, cache helpers
    ├── rules.mjs              # hard rules, unambiguous principles, descriptive stats
    ├── refresh.mjs            # rebuild .cache from Cube Cobra + Scryfall
    ├── check.mjs              # audit the CSV against the list definition; structure errors, color/balance warnings
    ├── plan.mjs               # propose cuts/additions for the global popularity fill and creature guardrail; --write applies them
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

- **Change the pool size or creature guardrail**: edit `config/config.json`, keep `cube/primer.md` in sync, then run `node tools/plan.mjs` and apply.
- **Challenge a card**: add an entry to `config/overrides.json` using `allow` (permit a flagged card or a near-duplicate cluster-mate with `rule: "duplicate"`), `include` (pin a card in the list), or `exclude` (never add/propose it again), always with a reason.
- **Change a filtering rule**: update the rule in `cube/primer.md` and the matching detector in `tools/rules.mjs` (add an override for a one-off exception). Detection combines Scryfall keywords, grouped Tagger tags (`TAG_SIGNAL_GROUPS`) where they match the rule exactly, and oracle-text regexes for context-sensitive cases (tags alone can be noisy or incomplete).
- **Refresh staple data**: run `node tools/refresh.mjs`. It uses public exports and replaces the compact cache files; the raw downloads are temporary.

## Card ratings (gallery)

Every library card in `cube/gallery.html` shows the four ratings, the descriptive roles/pips/theme tags, and any per-card flags (including a Power outlier badge):

- **Staple** — share of active public cubes (the list's 2% staple floor), shown as a raw percentage.
- **Options** — 1–5 count of decision points printed on the card: `1 + has target + extra modal modes + distinct alternate-use keywords (kicker, cycling, flashback, evoke, channel, …) + instant/flash`, capped at 5. Static keywords like flying or anthem add nothing.
- **Power** — Cube Cobra Elo from `export/simpleCardDict.json`, shown raw (1200 baseline, 1300 typical staple, 1500+ strong).
- **Sets** — number of distinct paper English sets the card was printed in (Scryfall `default_cards`), promo sets not counted separately from their set, shown raw.

The **Rule-Blocked Gems** tab lists every otherwise-eligible card that passes the popularity (≥10%) and power (Elo 1275–1533) bars but carries active rule or guideline flags, ranked by an equal-weight normalized composite of staple share, Options and power. Per-color sub-tabs show that color's qualifying gems and top it up to the mainboard's count for that category with the next-best blocked cards by Gem score (lands excluded). The **Missed 180** tab shows a shadow mainboard of rule-blocked nonland cards with the same global popularity fill and creature guardrail as the mainboard.
