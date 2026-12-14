# ShopLedger workshop · Three-ticket evidence

**[Run the corrected fork](https://github.com/eswaryeluri-13/ShopLedger/tree/fix/shop)** · [View PR #1](https://github.com/eswaryeluri-13/ShopLedger/pull/1) · [Read the Codex explanation](https://github.com/eswaryeluri-13/ShopLedger/blob/fix/shop/docs/Codex-CP1-ticket-trace.md) · [Inspect CP1 through CP5](https://github.com/eswaryeluri-13/ShopLedger/blob/fix/shop/docs/REVIEW.md)

The 14 December rerun verified all 12 named tests in the fork, the isolated HTTP checks and the [additional boundary cases](https://github.com/eswaryeluri-13/ShopLedger/blob/fix/shop/scripts/check-boundaries.cjs). All ten library files agreed with the combined patch after line-ending normalization. Both the rebuilt and hosted ticket demos passed the browser checks. The public page matched the rebuilt HTML byte for byte.

**[Replay all three checkpoints](CHECKPOINTS.md)** · [Architecture](architecture.svg) · [Combined patch](all-three-tickets.patch) · [CI runs](https://github.com/eswaryeluri-13/Tillmatch/actions/workflows/workshop.yml)

The [workshop deck](https://codex-workshop-jayan.radiantbuffalo1.chatgpt.site/) asks participants to solve and submit all three tickets for its separate prize opportunity. This page documents the technical work. [Tillmatch 2.0](../../README.md) is the original one-month build.

On 13 December 2026 the fresh ZIP replay passed 10 tests that recorded the starter's existing behaviour. The nine desired-behaviour tests then produced eight failures on the original code and nine passes on the corrected code. The replay also reproduced the defects through the original Express endpoints.

| Live desk | Try this |
|---|---|
| [Invoice and GST](https://eswaryeluri-13.github.io/Tillmatch/workshop/#invoice) | Open invoice #1002, then select #1004 to inspect the ₹150 discount cap. Open the printable invoice to see the original renderer. |
| [History and khata](https://eswaryeluri-13.github.io/Tillmatch/workshop/#khata) | Filter 1–31 January 2022. Record a ₹500 payment and check the ₹732.01 balance and receipt. |
| [Stock and cancellation](https://eswaryeluri-13.github.io/Tillmatch/workshop/#stock) | Try two packs of chilli, then one. Choose “Add rice + SAVE10 · khata” to make a ₹826.56 credit sale. Cancel the sale and check both the stock and account. |

The desk runs the patched ShopLedger order and payment handlers, invoice renderer, and business modules in the browser. A small adapter supplies the router and an in-memory store. Sample records are synthetic. Use the navigation within a tab to carry a sale across desks. Refreshing starts a fresh session. The Express routes are also exercised on the pinned starter in CI.

To rebuild the single-file deployment, run `node workshop/build.cjs /path/to/patched-shopledger` from the Tillmatch root. Open `release/workshop/index.html` or serve its directory. With Tillmatch’s dependencies installed, `node workshop/check-browser.cjs` drives all three desks in Chrome. The scheduled CI check compares the hosted file with the release and exercises the same public flows.

Download the [combined patch for all three tickets](all-three-tickets.patch). From a clean starter, run `git apply --check /path/to/all-three-tickets.patch`, then `git apply /path/to/all-three-tickets.patch` and `node --test`. Use the combined patch once on a fresh extraction. It already contains the invoice correction.

| Ticket | Observed before | Verified after |
|---|---|---|
| Invoice and GST | Order 1002 printed ₹1,083.24 for a ₹963.90 sale. | Printed total ₹963.90. All eight sample orders reconcile. |
| Order history and khata | December 2021 appeared above March 2022. A text payment of 500 produced a balance of −₹1,198,067.99. | January filtering returned 1004, 1003, 1002 newest first. The payment left ₹732.01 due. |
| Stock and cancellation | The last sellable unit was blocked. Cancelling a sale left physical stock at 3 instead of 4. | Checkout accepts the final available unit. Cancellation restores physical stock exactly once and preserves the wholesale hold. |

## Current browser evidence

The [capture script](../../scripts/capture-docs.cjs) generated these images on 13 December 2026 using the release HTML and the original invoice renderer. The synthetic workshop desk has six initial orders. The independent Express audit uses eight records in the disposable starter. These two sets deliberately have different sizes.

### Ticket 1 · Invoice and GST

[Open invoice #1002](https://eswaryeluri-13.github.io/Tillmatch/workshop/#invoice). The ledger and printed invoice agree at ₹963.90. The ₹102 SAVE10 discount applies before GST of ₹45.90. Select #1004 to verify the ₹150 discount cap.

![Invoice desk with billed and printed totals of ₹963.90 and a zero difference](invoice-desk.png)

| Original renderer | Corrected renderer |
|---|---|
| ![Before correction, invoice 1002 shows ₹1083.24 and a reconciliation warning](before.png) | ![After correction, invoice 1002 shows ₹963.90 and GST of ₹45.90](after.png) |

Both images use the same synthetic basket and store label. The before image uses the original calculation. The after image comes from **Open printable invoice**. The correction in `lib/invoice.js` delegates the calculation to checkout pricing and keeps the comparison against the stored total.

### Ticket 2 · History and khata

[Open the register](https://eswaryeluri-13.github.io/Tillmatch/workshop/#khata). Apply 1–31 January 2022. The results show #1004, #1003 and #1002. Record ₹500 against ₹1,232.01. Receipt #501 leaves ₹732.01 due.

![The January register and customer balance after the payment](january-orders.png)

### Ticket 3 · Stock and cancellation

[Open stock](https://eswaryeluri-13.github.io/Tillmatch/workshop/#stock) in the same session. Choose the rice and chilli khata checkout. Three chilli units are reserved, so only one of the four physical units can be sold. The ₹826.56 sale takes the customer's balance to ₹1,558.57. Cancel #1009 to restore the balance to ₹732.01 and release the sold stock.

| After the sale | After cancellation |
|---|---|
| ![Three physical units, three reserved, zero available](reserved-after-sale.png) | ![Four physical units, three reserved, one available](reserved-after-cancel.png) |

A second cancellation is rejected. The [HTTP test](verify-routes.cjs) checks both products, the earlier receipt, the GST audit and the account. It also verifies the original pending order #1007 independently.

## Verify all three tickets

Follow the [fresh-copy procedure](CHECKPOINTS.md#reproduce-from-the-unmodified-starter). The [workflow](../../.github/workflows/workshop.yml) checks out the [pinned starter](https://github.com/JayanGupta/ShopLedger/commit/68c85a9e1cb97c470b4bfd9d1a3f99488cec8639) and executes the original and patched paths. [Tagged verification](https://github.com/eswaryeluri-13/Tillmatch/actions/runs/49071515107) passed.

Use the [combined patch](all-three-tickets.patch) once. The [earlier invoice-only patch](invoice-ticket.patch) is retained solely to reproduce the original single-ticket work. Applying both would duplicate the invoice change.

![ShopLedger checkout, routers, storage and all three ticket paths](architecture.svg)
