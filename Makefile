.PHONY: refresh check plan plan-write why gallery mpcfill mpc-refresh selftest

# refresh writes both files; requiring them makes a fresh clone work.
.cache/staple-stats.json .cache/cards.json:
	node tools/refresh.mjs

refresh:      ## update cache from Cube Cobra + Scryfall exports (raw downloads reused while current)
	node tools/refresh.mjs

check: .cache/staple-stats.json .cache/cards.json  ## audit the current list
	node tools/check.mjs

plan: .cache/staple-stats.json .cache/cards.json  ## print proposed cuts/additions (no writes)
	node tools/plan.mjs

plan-write: plan  ## apply the proposal to cube/cubecobra-import.csv
	node tools/plan.mjs --write

why: .cache/staple-stats.json .cache/cards.json  ## explain one card: make why CARD="Sol Ring"
	node tools/why.mjs "$(CARD)"

gallery: .cache/staple-stats.json .cache/cards.json  ## build cube/gallery.html
	node tools/gallery.mjs

mpcfill:      ## write cube/mpcfill.txt (print profile / mainboard + station lands) for mpcfill.com
	node tools/mpcfill.mjs

mpc-refresh:  ## force-refresh MPC source/coverage caches and rewrite cube/mpcfill.txt
	node tools/mpcfill.mjs --refresh

selftest:     ## run rule/grouping self-checks
	node tools/selftest.mjs
