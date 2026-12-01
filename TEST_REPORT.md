# TEST_REPORT.md — Deep Dip Rider (btc-race-4h-20261201-1000)

Independent tester verification of the builder's entry (commit `53a0315`,
BUILD_REPORT.md). Every number below was re-measured by the tester, not
copied from the builder. Kit:
`~/workspace/makefun/btc-race-4h-20261201-kit/btc-race-4h-20261201-1000-kit/`.
Grade command (run from inside the kit):
`node cli/makefun.mjs grade-local --kit . --bot ~/workspace/makefun/btc-race-4h-20261201 --driver process`
(local Node v24.22.1; Docker not available on this machine, see §5).

## Verdict: PERLU PERBAIKAN — 1 defect SEDANG, the rest verified

The entry passes every hard gate (dev PnL > 0, leave-one-hour-out > 0,
determinism, vendor identity, no network/env/clock), so it is submittable
as-is. But one strictly-dominant one-line fix exists — it costs nothing on
the dev grade (proven below: dev grade is unchanged) and buys 25% more
race-window opportunity against the entry's single biggest risk, the
20-trade race guardrail. Fix it, re-run grade-local, then proceed to
sim-judge. Do not add filler trades (the builder already measured that
they lose money and fail LOO — that rejection stands).

## 1. Grade-local, run independently twice (driver process)

Both runs byte-identical to each other and to the builder's claimed
numbers, except `result_sha256` (see KECIL-1):

| metric | run 1 | run 2 | builder claimed |
|---|---|---|---|
| net PnL (USDC) | +15.002389 | +15.002389 | +15.002389 ✓ |
| trades | 98 | 98 | 98 ✓ |
| win rate | 0.80 | 0.80 | 0.80 ✓ |
| max drawdown | 0.008661884 (0.87%) | same | 0.87% ✓ |
| fees | 4.006815 | 4.006815 | 4.006815 ✓ |
| net PnL at 2x fees | +10.981779 | +10.981779 | +10.981779 ✓ |
| rejected orders | 0 | 0 | 0 ✓ |
| guardrails | trades ok, symbols ok, drawdown ok, compliant | same | ✓ |
| action_log_sha256 | b589d6c5ed4d98d1770350b05b860950b92675ffc63bddf25396ce31c37bdee6 | same | same ✓ |
| result_sha256 | 580c6785c32a2fe27424a639188b0edd4bd3f863cd4e5af22327f7efcde37b4b | same | a11c8457e6638884… ✗ (see KECIL-1) |
| L1 regrade | reproduced byte for byte | reproduced byte for byte | reproduced ✓ |

Dev gate (net PnL > 0): PASSED. Exposure 0.1136, Sharpe 0.0344.

## 2. Leave-one-hour-out, from the official scorer's own per_block

Re-measured from `result.json` (`per_block`, the scorer's hourly split —
not the builder's backtester):

| hour | 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8–11 | 12 | 13 | 14–23 |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| PnL ($) | 0 | 0 | +5.7746 | 0 | +1.0424 | −2.8107 | +2.0514 | +3.6035 | 0 | +4.7051 | +0.6360 | 0 |

- Total +15.002389, best hour +5.774646 (hour 2), 7 non-zero hours.
- **LOO = 15.002389 − 5.774646 = +9.227743 > 0 — GATE LOLOS** (builder
  claimed +$9.23 ✓; README's "+$9.24" is a rounding slip, see KECIL-2).

## 3. Race-window trade-count gate — verified arithmetic, residual risk

Action-log audit (from `--save` output, 98 orders: 49 buy + 49 sell,
all symbol CBBTC, max_slippage_bps 200 on every order, max 10
orders/bar ≤ 16 cap, min buy notional exactly $100.00):

- 5 round trips, entries at bars 128, 292, 332, 389, 750 — exactly the
  builder's trace. Trades per trip: 20, 19, 19, 20, 20 (mean 19.6).
  Exits match the stated legs (TP1/TP2/final/stop), e.g. trip 2 exits
  4 sells @296 then 5 sells @331 (stop-loss leg, TP2 never hit).
- Dev rate: 5 trips / 1,440 bars. One trip alone yields 19–20 trades —
  right on the 20-trade guardrail boundary (a 19-trade trip FAILS it).
- Race window is 240 bars, but the bot's own `HISTORY_BARS = 60` silences
  the first 60 bars, leaving 180 effective bars:
  expected trips = 5 × 180/1,440 = **0.625**, expected trades ≈ **12.2**
  (< 20). Poisson estimate: P(≥1 trip) ≈ 46%, P(≥2 trips) ≈ 13%.
  Even ignoring the 60-bar silence: 0.83 trips, ≈ 16.3 trades — still
  below 20. So at dev-level activity the entry is more likely than not
  to miss the race guardrail. The builder disclosed this (BUILD_REPORT
  §6 risk 2); the arithmetic checks out. The previous round's race
  window was more active than its dev window (83 vs 42 trades), but
  that is not a guarantee — it is the honest residual risk.

## 4. Determinism, vendor, runtime, no-network — all verified

- **Determinism:** two full grade-local runs produce identical
  `action_log_sha256`; each run's internal L1 regrade (bot executed
  twice) reproduced byte for byte. Strategy math is BigInt-only; no
  clock, env, randomness, or file reads in `main.ts` (grep clean for
  `fetch|http|Date.|Math.random|process.env|require(|fs.|child_process|
  WebSocket|setTimeout|setInterval` — the single hit is a comment in
  the vendor shim). Only import is `./vendor/makefun-bars.ts`.
- **Vendor byte-identical:** `vendor/makefun-bars.ts` sha256
  `9677370b0ab7e759c486a929afc95a11fb0fb32c7ec37053d3ebabd426aec5c8`
  — identical to the kit's `sdk/makefun-bars.ts` and to the baseline
  copies. Matches the builder's claim.
- **Node 22 runtime:** `main.ts` uses only erasable TypeScript (type
  annotations + `import type`; no enums, namespaces, parameter
  properties, or Node builtins — grep clean). It should run under the
  server's pinned Node 22.23.4 image. Not executed under Node 22 here:
  Docker is unavailable on this machine, and local Node is v24.22.1
  (the grade-local note confirms the server grader runs Node v26.13.1
  while the entry runs in the pinned node22 image, so the local Node
  version moves `result_sha256`, not the score).
- **Repo state:** git status clean, HEAD `53a0315`; `.makefun/owner.json`
  correctly absent (parent's step). No network calls anywhere.

## 5. Defects

### SEDANG-1 — `HISTORY_BARS = 60` forfeits the first hour of the race window for nothing

- **Evidence:** `main.ts` gates the first trade on `state.seq < 60`,
  but the trailing-high window is only 15 bars, and the kit's `hello`
  carries no `warmup_bars` (verified in the saved action log) — there
  is no harness warm-up to wait for. The 60-bar silence is purely the
  bot's own choice.
- **Measured impact:** in a 240-bar race window it leaves 180
  tradeable bars instead of 225. Expected race trades 12.2 → 15.3;
  P(≥1 round trip) 46% → 54%; P(≥2 trips) 13% → 18% (Poisson, dev
  rate). It does not fix the guardrail risk outright, but it is free.
- **Proof the dev grade is unchanged:** recomputed the entry signal
  directly from the kit dataset (`dataset/bars/CBBTC.ndjson.gz`):
  the first bar with a ≥70 bps pullback from the trailing 15-bar high
  is bar 128; there is NO signal in bars 15–127. Lowering the gate
  therefore cannot change any dev-window decision or the dev grade.
  (My recomputation uses floor division, slightly more permissive than
  the bot's truncating BigInt division, so the "no signal before 128"
  conclusion is robust.)
- **Fix:** set `HISTORY_BARS` to 16 (the minimum for a full 15-bar
  trailing window: at seq 16 the bot has 16 closes, 15 of them prior).
  Then re-run grade-local twice and confirm net PnL +15.002389,
  98 trades, action_log_sha256 unchanged.

### KECIL-1 — `result_sha256` differs from the builder's report

My runs: `580c6785…`; builder reported `a11c8457…`. Both runs of mine
agree, `action_log_sha256` matches the builder byte-for-byte, and
`result.json` contains no timestamp field I could find. Likely cause:
the builder graded a slightly different tree state or with different
flags. Not blocking — determinism is proven by the action log — but
the parent should know the builder's `result_sha256` is not
reproducible from commit `53a0315` as it stands.

### KECIL-2 — README/BUILD_REPORT rounding slip

README says LOO "+$9.24", BUILD_REPORT says "+$9.23". Exact value is
+$9.227743, i.e. $9.23. Cosmetic only; fix while touching the repo.

### Notes (not defects)

- `grade-local` reports `prize_eligible: false` with reasons
  `no_transcripts, coverage_below_gate, cost_unpriced` — expected
  before submission; transcripts are supplied at bundle/submit time
  (parent's step), not a code issue.
- The bot never trades in the second half's flat stretch (hours 8–11,
  14–23 all zero PnL): 5 trips only. That selectivity is the strategy,
  not a bug — but it is exactly why the race-window trade count is the
  dominant risk (see §3).

## 6. Tester reproduction commands

```
cd ~/workspace/makefun/btc-race-4h-20261201-kit/btc-race-4h-20261201-1000-kit
node cli/makefun.mjs grade-local --kit . --bot ~/workspace/makefun/btc-race-4h-20261201 --driver process --save /tmp/btc-grade-save --json
# per_block LOO + action-log audit from /tmp/btc-grade-save/result.json and action-log.json
sha256sum ~/workspace/makefun/btc-race-4h-20261201/vendor/makefun-bars.ts <kit>/sdk/makefun-bars.ts
```

Tester: independent subagent session, 1 Dec 2026 ~22:10–22:30 WIB.
No push, no submit, no GitHub repo created by this session.
