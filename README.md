# The Staple Box

A 180-card singleton Battle Box for two players: one shared spell-only library, no deck-building, no accessories. Every card is a cube staple (at least 2% of active public Cube Cobra cubes).

The design rules, guidelines, setup, and default pool structure live in [`cube/primer.md`](cube/primer.md). The current list is `cube/cubecobra-import.csv`, ready to import into Cube Cobra.

## Repository layout

```
.
├── README.md
├── cube/
│   ├── primer.md              # standalone Cube Cobra overview (rules, guidelines, setup, pool structure)
│   └── cubecobra-import.csv   # 180 mainboard cards + fixed station entries
├── config/
│   ├── config.json            # quotas, staple floor, active-cube filters, station entries
│   └── overrides.json         # per-card allow/include/exclude challenges with reasons
└── tools/
    ├── lib.mjs                # shared paths, CSV, config, overrides, cache helpers
    ├── rules.mjs              # hard rules, unambiguous principles, descriptive stats
    ├── refresh.mjs            # rebuild .cache from Cube Cobra + Scryfall
    ├── check.mjs              # audit the CSV against the list definition
    ├── plan.mjs               # propose cuts/additions; --write applies them
    ├── why.mjs                # explain a single card
    ├── gallery.mjs            # build static card gallery cube/gallery.html
    └── selftest.mjs           # assert-based rule/grouping checks
```
`.cache/` is created at the repo root by `refresh` (gitignored): compact `staple-stats.json`, `cards.json` (including Cube Cobra pick-derived Elo), and `tags.json` (Scryfall Oracle Tag advisory matches) snapshots for offline checks.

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
- **Challenge a card**: add an entry to `config/overrides.json` using `allow` (permit a flagged card), `include` (pin a card in the list), or `exclude` (never add/propose it again), always with a reason.
- **Change a filtering rule**: update the rule in `cube/primer.md` and the matching detector in `tools/rules.mjs` (add an override for a one-off exception).
- **Refresh staple data**: run `node tools/refresh.mjs`. It uses public exports and replaces the compact cache files; the raw downloads are temporary.

## Card ratings (gallery)

Every library card in `cube/gallery.html` shows four ratings plus any per-card flags:

- **Staple** — share of active public cubes (the list's 2% staple floor), shown as a raw percentage.
- **Vers** — 1–5 versatility heuristic from `classify()` roles: `1 + any functional role + up to 2 extra distinct functional roles + modal/flex`, capped at 5.
- **Power** — Cube Cobra Elo from `export/simpleCardDict.json`, shown raw (1200 baseline, 1300 typical staple, 1500+ strong).
- **Sets** — number of distinct paper English sets the card was printed in (Scryfall `default_cards`), shown raw.

The **Rule-Blocked Gems** tab lists up to 30 otherwise-eligible cards that pass the popularity (≥10%), versatility (≥3) and power (Elo 1275–1533) bars but carry active rule or guideline flags, ranked by an equal-weight normalized composite of the three ratings.
