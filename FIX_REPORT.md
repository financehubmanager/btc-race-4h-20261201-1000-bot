# FIX_REPORT.md — Deep Dip Rider (btc-race-4h-20261201-1000)

Fixer session, 1 Dec 2026 ~22:30–22:45 WIB. Fixes the defects in
TEST_REPORT.md (tester commit `1dd4573`, verdict PERLU PERBAIKAN).
Builder commit `53a0315`. Only the defects below were changed — no
strategy logic, entry/exit parameters, or vendor code touched.

Kit: `~/workspace/makefun/btc-race-4h-20261201-kit/btc-race-4h-20261201-1000-kit/`.
Grade command (from inside the kit):
`node cli/makefun.mjs grade-local --kit . --bot ~/workspace/makefun/btc-race-4h-20261201 --driver process --save <dir> --json`
(local Node v24.22.1; Docker unavailable on this machine, same as tester).

## Verdict: LAYAK SUBMIT — all defects fixed, grade unchanged, deterministic

## 1. Fixes applied

### SEDANG-1 — `HISTORY_BARS` 60 → 16 (`main.ts`)

- One-line change: `const HISTORY_BARS = 16;` (minimum for a full
  15-bar trailing window: at seq 16 the bot has 16 closes, 15 prior).
- Comment updates only: header comment "at least 60 bars" → "16 bars".
- Race window grows from 180 to 225 tradeable bars (of 240):
  expected race trades 12.2 → 15.3, P(≥1 round trip) 46% → 54%
  (tester's Poisson arithmetic, dev rate). No filler trades added —
  the tester-confirmed rejection of filler sleeves stands.
- Dev grade is PROVEN unchanged (see §2): the first ≥70 bps pullback
  signal in the dev dataset is at bar 128, so bars 16–59 cannot trade
  either way.

### KECIL-2 — LOO rounding slip (+$9.24 → +$9.23)

- Exact LOO = 15.002389 − 5.774646 = +$9.227743 → **$9.23**.
- Fixed in `README.md` ("+$9.24" → "+$9.23") and in the `main.ts`
  header comment (same slip). `BUILD_REPORT.md` already said $9.23 —
  untouched.

### KECIL-1 — `result_sha256` mismatch (builder a11c8457… vs tester 580c6785…) — INVESTIGATED, not blocking

- Root cause class identified, quickly, from the kit source
  (`cli/makefun.mjs`, `scoreDigest`): `result_sha256` is
  `sha256(canonicalJson(score))` — a digest of the WHOLE result
  document, not of the action log. Verified by recomputation: my
  run's `result_sha256` (`7ae6e980…`) equals
  `sha256(canonicalJson(result.json))` exactly.
- The result document embeds environment/tree-sensitive metadata:
  `harness.version` carries the grading Node version
  (`"harness@88a4… node v24.22.1"`), and `authorship`/`cost` are
  derived from the bot source. Any source-text change or different
  grading Node moves `result_sha256` even when every trade is
  identical — my two post-fix runs prove it: same action log as the
  tester, different `result_sha256` (`7ae6e980…` vs tester `580c6785…`)
  because `main.ts` text changed. The builder's `a11c8457…` was
  therefore graded on a different tree state / flags, not a different
  strategy.
- Determinism is proven by `action_log_sha256`, which matches the
  builder and tester byte-for-byte (see §2). `result_sha256` is not a
  determinism signal. Not blocking.

## 2. Verification — grade-local twice after the fix

| metric | run 1 (fix1) | run 2 (fix2) | pre-fix (builder/tester) |
|---|---|---|---|
| net PnL (USDC) | +15.002389 | +15.002389 | +15.002389 ✓ unchanged |
| trades | 98 | 98 | 98 ✓ |
| win rate | 0.80 | 0.80 | 0.80 ✓ |
| max drawdown | 0.008661884 | same | same ✓ |
| fees | 4.006815 | (same result.json) | 4.006815 ✓ |
| net PnL at 2x fees | +10.981779 | (same result.json) | +10.981779 ✓ |
| rejected orders | 0 | 0 | 0 ✓ |
| guardrails | compliant | compliant | compliant ✓ |
| action_log_sha256 | b589d6c5ed4d98d1770350b05b860950b92675ffc63bddf25396ce31c37bdee6 | same | same ✓ byte-identical |
| result_sha256 | 7ae6e9802a849b41fbadb482fc40f5d87b4bfa2c5ce51f5622711bb35d24c187 | same | 580c6785… (tester) — differs, see KECIL-1 |
| L1 regrade | reproduced | reproduced | reproduced ✓ |
| result.json run1 vs run2 | — | byte-identical | — |

- `per_block` (scorer's hourly split) identical to the tester's:
  hour 2 +5.774646, hour 4 +1.042354, hour 5 −2.810704,
  hour 6 +2.051437, hour 7 +3.603468, hour 12 +4.705141,
  hour 13 +0.636047, all other hours 0. Total +15.002389.
- **LOO re-confirmed: 15.002389 − 5.774646 = +9.227743 → +$9.23 > 0 — GATE LOLOS.**
- `action-log.json` run 1 vs run 2: byte-identical (`cmp` clean).
- Dev gate (net PnL > 0): PASSED. Exposure 0.1136, Sharpe 0.0344
  (unchanged from tester).
- Only expected mismatch note: local Node v24.22.1 vs server grader
  Node v26.13.1 (moves `result_sha256`, not the score — kit's own
  note). `prize_eligible: false` with `no_transcripts,
  coverage_below_gate, cost_unpriced` — expected before submission,
  transcripts are supplied at bundle/submit time (parent's step).

## 3. Diff summary (vs tester commit `1dd4573`)

- `main.ts`: `HISTORY_BARS` 60 → 16 + 2 comment lines (LOO $9.23,
  "16 bars").
- `README.md`: LOO "+$9.24" → "+$9.23".
- `FIX_REPORT.md`: this file (new).
- Nothing else changed. No push, no submit, no GitHub repo created
  by this session — next step is the parent's sim-judge gate, then
  push → bundle → submit.

Fixer: subagent session, 1 Dec 2026 ~22:30–22:45 WIB.
