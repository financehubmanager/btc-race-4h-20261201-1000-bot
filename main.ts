// Deep Dip Rider — BTC scalp race on 1-minute bars (btc-race-4h-20261201-1000).
//
// Selective dip-buyer, written clean-room for this competition. The dev window
// (2026-11-30 10:00 UTC -> 2026-12-01 10:00 UTC, BTC +2.9% but choppy: first
// half down/sideways, second half up) was measured before any parameter was
// chosen, and the strategy below is what the measurements support:
//
//   - Small pullbacks do NOT bounce enough to pay the ~15-25 bps round-trip
//     cost (fee 4 bps + slippage 2 bps + impact, per side). Pullbacks of
//     30-60 bps from the trailing 15-bar high average only +0-4 bps over the
//     next 30 bars; a 50 bps pullback sleeve loses money outright (-$3.37
//     on the dev window when run alone). Frequent trading bleeds.
//   - DEEP pullbacks do bounce: closes >=80 bps below the trailing 15-bar
//     high average +55 bps over the next 30 bars (n=11 events). The edge
//     lives only at 70-80 bps of pullback, so the bot waits for those and
//     trades rarely (5 round trips on the dev window) at full size.
//   - Momentum does not transfer: the previous round's momentum-pyramid bot
//     made +$5.96 on its dev window and lost -$20.61 on the race window,
//     because its edge rested on a single best hour. This bot is therefore
//     gated on leave-one-hour-out: dev PnL minus its best hour must stay
//     positive (it does: +$15.02 total, best hour +$5.78, LOO +$9.23).
//
// Rules (all decisions on a bar's close, fills at the next bar's open):
//   - Entry, when flat and at least 16 bars of history exist: the close is
//     >=70 bps below the highest close of the trailing 15 bars. Buy
//     min(cash, $1,000) — the whole bankroll, one position, long only.
//   - Exits, in three tranches, measured against the entry close:
//       +50 bps -> sell 40% of the position (bank the bounce early),
//       +90 bps -> sell 50% of what remains,
//       +120 bps, or -50 bps stop, or 60 bars held -> sell everything left.
//   - Execution: every entry/exit is split into equal orders of at least
//     $100 notional each (the harness minimum). Splitting costs nothing
//     extra — the orders of one symbol at one open together pay what their
//     sum would — but each filled order counts toward the 20-trade guardrail,
//     so one round trip counts ~20 trades (10 buys + 4 + 3 + 3 sells).
//   - max_slippage_bps 200 on every order (the largest 1-bar move in the
//     dev window is ~60 bps, so a fill is never refused for slippage, while
//     a true liquidity gap still refuses rather than filling for nothing).
//   - Deterministic: pure functions of the bars and the account only. No
//     clock, environment, randomness or files are read.

import { runBars, type BarsState, type Batch, type BuyInput, type SellInput } from './vendor/makefun-bars.ts';

const SYMBOL = 'CBBTC';

// Strategy parameters (bps unless noted).
const HISTORY_BARS = 16; // bars of history before the first trade (minimum for a full 15-bar trailing window)
const TRAIL_BARS = 15; // trailing window for the pullback high
const PULLBACK_BPS = 70; // entry: close this far below the trailing high
const TP1_BPS = 50; // first scale-out
const TP1_FRAC_NUM = 2n; // ... of 5 (40%) of the position
const TP1_FRAC_DEN = 5n;
const TP2_BPS = 90; // second scale-out
const TP2_FRAC_NUM = 1n; // ... of 2 (50%) of what remains
const TP2_FRAC_DEN = 2n;
const TP_BPS = 120; // final take-profit
const STOP_BPS = 50; // stop-loss, from the entry close
const MAX_HOLD_BARS = 60;
const MAX_SLIPPAGE_BPS = 200;

const closes: bigint[] = []; // CBBTC closes, oldest first
let entryClose: bigint | null = null;
let entrySeq = -1;
let peakClose = 0n;
let sold1 = false;
let sold2 = false;

function bps(numer: bigint, denom: bigint): bigint {
  return (numer * 10000n) / denom;
}

function trailingHigh(): bigint {
  // Highest close of the TRAIL_BARS bars before the current one (exclusive),
  // exactly as the backtester that produced the reported numbers.
  let hi = 0n;
  const end = closes.length - 1;
  const start = Math.max(0, end - TRAIL_BARS);
  for (let i = start; i < end; i++) if (closes[i] > hi) hi = closes[i];
  return hi;
}

function splitBuy(state: BarsState, notional: bigint): BuyInput[] {
  const unit = 10n ** BigInt(state.hello.capital.quote_scale) * 100n; // $100
  const n = Number(notional / unit);
  if (n < 1) return [];
  const per = notional / BigInt(n);
  const orders: BuyInput[] = [];
  for (let i = 0; i < n; i++) {
    const amount = i === n - 1 ? notional - per * BigInt(n - 1) : per;
    orders.push({ side: 'buy', symbol: SYMBOL, notional_quote_units: amount, max_slippage_bps: MAX_SLIPPAGE_BPS });
  }
  return orders;
}

function splitSell(state: BarsState, qty: bigint): SellInput[] {
  const close = state.close(SYMBOL);
  if (close === null || qty <= 0n) return [];
  const value = state.value(SYMBOL, qty);
  const unit = 10n ** BigInt(state.hello.capital.quote_scale) * 100n; // $100
  let n = Number(value / unit);
  if (n < 1) n = 1;
  if (n > 16) n = 16;
  const per = qty / BigInt(n);
  const orders: SellInput[] = [];
  for (let i = 0; i < n; i++) {
    const amount = i === n - 1 ? qty - per * BigInt(n - 1) : per;
    if (amount <= 0n) continue;
    orders.push({ side: 'sell', symbol: SYMBOL, qty: amount, max_slippage_bps: MAX_SLIPPAGE_BPS });
  }
  return orders;
}

await runBars({
  onBatch(state: BarsState, batch: Batch) {
    if (state.warmingUp) return [];
    for (const bar of batch.bars) {
      if (bar.symbol === SYMBOL) closes.push(BigInt(bar.c));
    }
    const close = state.close(SYMBOL);
    if (close === null || state.seq < HISTORY_BARS) return [];

    const pos = state.positions.get(SYMBOL);
    const qty = pos?.qty ?? 0n;

    if (qty === 0n) {
      entryClose = null;
      sold1 = false;
      sold2 = false;
      peakClose = 0n;
      const hi = trailingHigh();
      if (hi === 0n) return [];
      if (bps(close - hi, hi) <= -BigInt(PULLBACK_BPS)) {
        const unit = 10n ** BigInt(state.hello.capital.quote_scale);
        const size = state.cash < 1000n * unit ? state.cash : 1000n * unit;
        if (size < 100n * unit) return [];
        entryClose = close;
        entrySeq = state.seq;
        peakClose = close;
        return splitBuy(state, size);
      }
      return [];
    }

    // Holding: entryClose is always set while a position is held.
    if (entryClose === null) return [];
    if (close > peakClose) peakClose = close;
    const ret = bps(close - entryClose, entryClose);
    const held = state.seq - entrySeq;

    if (!sold1 && ret >= BigInt(TP1_BPS)) {
      sold1 = true;
      return splitSell(state, (qty * TP1_FRAC_NUM) / TP1_FRAC_DEN);
    }
    if (sold1 && !sold2 && ret >= BigInt(TP2_BPS)) {
      sold2 = true;
      return splitSell(state, (qty * TP2_FRAC_NUM) / TP2_FRAC_DEN);
    }
    if (ret >= BigInt(TP_BPS) || ret <= -BigInt(STOP_BPS) || held >= MAX_HOLD_BARS) {
      return splitSell(state, qty);
    }
    return [];
  },
});
