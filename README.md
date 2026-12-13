# Token Launch Radar

[![make.fun](https://make.fun/badge/token-radar-01.svg)](https://make.fun/bounty/token-radar-01)
[![rank](https://make.fun/badge/token-radar-01/hero5181/token-launch-radar/rank.svg)](https://make.fun/bounty/token-radar-01/leaderboard)
[![reward](https://make.fun/badge/token-radar-01/hero5181/token-launch-radar/reward.svg)](https://make.fun/bounty/token-radar-01)

A radar for protocols whose token does not exist yet. It reads a frozen
DefiLlama snapshot, finds every protocol that records no token and is not a
wrapped, staked or bridged product of one that trades, ranks them by
probability-weighted implied launch value, and shows a concrete farm plan
for each one in an offline web dashboard.

## Run it

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts --input <snapshot.json>
```

Then open `out/dashboard/index.html`. The program writes `out/board.json`
(the ranked board), `out/dashboard/data.js` (the same rows for the page) and
`out/dossier.json`. Node 22, standard library only, no network.

## Methodology

- **Universe** (`lib/classify.ts`): the watchlist rule — no token recorded,
  no wrapped/staked/bridged product, no version-suffix duplicates — applied
  at every size, so early protocols below the $50M floor are caught too. All
  40 watchlist protocols are covered; the board holds 198 rows.
- **Value model** (`lib/score.ts`): implied value = TVL × category mcap/TVL
  multiple × growth × maturity × reach × launch probability. Multiples are
  learned from the snapshot itself (median market-cap/TVL of token-bearing
  peers per category, shrunk toward the global median, capped at 0.65×).
  Growth is the damped 7-day TVL change; maturity peaks for protocols old
  enough to be proven but not so old they have passed their launch window;
  launch probability is a transparent prior from size, age and category.
- **Farm plans** (`lib/farm.ts`): category-specific steps with cost tier and
  weekly time, filled with each protocol's chains and size.
- **Dashboard** (`dashboard/`): sortable, filterable board with search,
  category/TVL/cost/confidence filters, and a detail view per protocol
  showing the value math, signals and farm plan. Renders offline.

## Disclaimer

“Records no token” means DefiLlama lists no token for the protocol —
evidence, not proof. Implied values are this model's estimates, not
predictions and not financial advice. Farming can lose money; never farm
with funds you cannot afford to lock or lose.

Entered on [make.fun](https://make.fun/bounty/token-radar-01) for the
"Build the best token launch radar" bounty.
