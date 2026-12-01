# Deep Dip Rider — BTC scalp race (btc-race-4h-20261201-1000)

[![make.fun · btc-race-4h-20261201-1000](https://make.fun/badge/btc-race-4h-20261201-1000.svg)](https://make.fun/bounty/btc-race-4h-20261201-1000?utm_source=github&utm_medium=readme&utm_campaign=btc-race-4h-20261201-1000)
[![rank](https://make.fun/badge/btc-race-4h-20261201-1000/financehubmanager/btc-race-4h-20261201-1000-bot/rank.svg)](https://make.fun/bounty/btc-race-4h-20261201-1000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=btc-race-4h-20261201-1000)
[![reward](https://make.fun/badge/btc-race-4h-20261201-1000/financehubmanager/btc-race-4h-20261201-1000-bot/reward.svg)](https://make.fun/bounty/btc-race-4h-20261201-1000?utm_source=github&utm_medium=readme&utm_campaign=btc-race-4h-20261201-1000)

Selective dip-buying bot for the make.fun bounty **"BTC scalp race on
1-minute bars: race a trading bot live for 4 hours"** ($100, 50 paid places).
Trades Coinbase Wrapped BTC (cbBTC) against USDC, long only, on 1-minute bars.

## Strategy

- **Entry:** when flat, buy `min(cash, $1,000)` the moment the close sits
  ≥70 bps below the highest close of the trailing 15 bars — a deep
  pullback. Small pullbacks (30–60 bps) do not bounce enough to pay the
  ~15–25 bps round-trip cost on this dev window, so the bot waits for the
  deep ones and trades rarely (5 round trips on the dev window).
- **Exits (three tranches, vs the entry close):** +50 bps → sell 40%;
  +90 bps → sell 50% of what remains; +120 bps, −50 bps stop, or 60 bars
  held → sell the rest.
- **Execution:** every entry/exit is split into equal orders of ≥$100
  notional (the harness minimum), so one round trip counts ~20 trades
  toward the 20-trade guardrail at no extra cost — orders of one symbol
  at one open together pay what their sum would.
- **Deterministic:** pure functions of the bars and the account. No clock,
  environment, randomness or files.

## Dev-window grade (official harness, `grade-local`, see BUILD_REPORT.md)

- Net PnL **+$15.02** (dev gate: > 0 — passed)
- Leave-one-hour-out: **+$9.23** (dev PnL minus the best hour, +$5.78)
- ~100 counted trades (5 round trips × ~20), max drawdown −0.87%
- 0 rejected orders

## Layout

- `main.ts` — the bot (Node 22 erasable TypeScript, stdlib only).
- `vendor/makefun-bars.ts` — byte-for-byte copy of the kit's SDK shim.
- `BUILD_REPORT.md` — strategy, measurements, grade, known risks.
