# SIM-JUDGE REPORT — btc-race-4h-20261201-1000 (Deep Dip Rider, pasca-fix)

**Tanggal:** 1 Des 2026 ~22:30 WIB (run watcher 22:07)
**Metode:** adaptasi OBJEKTIF tanpa panggilan model — bounty program/v1 (scorer
objektif, preseden Vibration / BTC Race 24h). Duel contact sheet/teks tidak
berlaku untuk bot trading; yang dibandingkan adalah angka grade-local resmi.

## Yang dibandingkan

- OLD (pra-fix, commit 53a0315): HISTORY_BARS = 60
- NEW (pasca-fix, commit 1ee59bf): HISTORY_BARS = 16 (satu-satunya perubahan
  strategi; +2 baris komentar; LOO dibulatkan $9,23 di README + header)

## Hasil (grade-local kit, `--driver process`, 2 run)

| Metrik | OLD | NEW | Putusan |
|---|---|---|---|
| Net PnL dev | +$15,002389 | +$15,002389 | seri (identik) |
| Trade | 98 | 98 | seri (identik) |
| Win rate / max DD | 0,80 / 0,87% | 0,80 / 0,87% | seri (identik) |
| action_log_sha256 | b589d6c5… | b589d6c5… | BYTE-IDENTIK |
| LOO (dev − jam terbaik) | +$9,227743 | +$9,227743 | seri, gate > 0 LOLOS |
| Jendela race efektif | 180 / 240 bar | 225 / 240 bar | NEW menang |
| Ekspektasi trade race | ~12,2 (< guardrail 20) | ~15,3 | NEW menang |
| P(≥1 round trip di race) | ~46% | ~54% | NEW menang |

## Verdict: WORTH SUBMIT

NEW **strictly-dominant** atas OLD: semua angka dev identik (bukan
mendekati — byte-identik di action log), sementara ekspektasi race membaik
di setiap sumbu. Tidak ada trade-off yang dikorbankan: fix tidak menambah
filler trade, tidak mengubah logika entry/exit, tidak menyentuh vendor.

Risiko residu (jujur, dari TEST_REPORT.md): satu round trip hanya 19–20
trade, tepat di batas guardrail 20 — peluang lolos guardrail tetap < 50%
bahkan setelah fix. Tapi fix ini gratis (dev tidak berubah), jadi tetap
diambil.

## Langkah berikut

Repo GitHub → push (+ owner.json + README badges) → bundle → check →
submit sebelum tutup 2 Des 17:00 WIB. Kuota: day cap 6/hari (cek ulang
saat submit).
