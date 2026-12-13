# ShopLedger workshop · Three-ticket evidence

**[Replay all three checkpoints](CHECKPOINTS.md)** · [Architecture](architecture.svg) · [Combined patch](all-three-tickets.patch) · [CI runs](https://github.com/eswaryeluri-13/Tillmatch/actions/workflows/workshop.yml)

On 12 December 2026 the original ZIP passed 10 tests that recorded its existing behaviour. The nine desired-behaviour tests then produced eight failures on the original code and nine passes on the corrected code. The replay also reproduced the defects through the original Express endpoints.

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

The five additional regression cases failed before the two remaining fixes. All nine passed after applying the combined patch to a freshly extracted workshop archive. A separate HTTP check on that disposable copy exercised January filtering, a string-valued settlement, checkout of the final ghee unit and cancellation. The public package excludes the starter database.

## Verify all three tickets

The [workshop CI job](../../.github/workflows/workshop.yml) checks out the [commit recorded in the supplied ZIP](https://github.com/JayanGupta/ShopLedger/commit/68c85a9e1cb97c470b4bfd9d1a3f99488cec8639). It applies the combined patch, executes the nine acceptance tests and runs the HTTP verifier against a disposable database. [View individual runs and logs](https://github.com/eswaryeluri-13/Tillmatch/actions/workflows/workshop.yml).

The same nine acceptance tests produced **one pass and eight failures** on the original ZIP and **nine passes** on the patched ZIP. The original passing case was the all-18% invoice without a coupon. The database checksum matched across the original ZIP, the patched starter and the participant's workspace. The starter contained no lockfile.

For a second check, install the starter dependencies in the **patched extraction** with `npm install --no-package-lock`. Download [verify-routes.cjs](verify-routes.cjs) and run the following from any directory.

```sh
node /path/to/verify-routes.cjs /path/to/patched-shopledger
```

The verifier starts a loopback server with a temporary copy of the workshop records. It checks the printed invoice and GST report, filtered and default order history, payment rejection and persisted receipts, both final-unit products and the original pending order #1007. For that order it compares every product before and after cancellation. A second cancellation must leave all quantities unchanged.

One checkout exercises all three fixes together. A customer pays ₹500 toward a ₹1,232.01 balance, then buys ₹640 of rice and the last ₹220 pack of chilli on credit. SAVE10 reduces the taxable amounts to ₹576 and ₹198. At 5% and 12% GST respectively, the tax is ₹52.56 and the invoice is ₹826.56. The verifier checks that the account reaches ₹1,558.57 and the three wholesale units remain reserved. Cancelling the sale restores both products and the ₹732.01 balance, preserves the earlier payment receipt and restores the GST audit to its starting state. A second cancellation is rejected.

### Evidence from the browser

With the January date range applied, the order register returned #1004, #1003 and #1002. In the khata screen, entering 500 against ₹1,232.01 displayed a new balance of ₹732.01.

![January date filters and the three matching orders in descending order](january-orders.png)

The chilli powder has four physical units, three reserved for wholesale. The browser let the cashier sell one. Cancellation restored that one unit and preserved the three-unit hold.

| After selling the last available unit | After cancelling that sale |
|---|---|
| ![Three physical units, all three reserved, zero available](reserved-after-sale.png) | ![Four physical units, three reserved, one available](reserved-after-cancel.png) |

### Code walkthrough

The browser sends the cart to `routes/orders.js`. It resolves each product, checks the requested stock, validates the coupon and calls `lib/pricing.js`. Checkout then charges the customer ledger for a khata sale, deducts the physical stock, creates the order and writes the audit entry with the order. Printing loads that saved order and uses the same pricing calculation. A khata payment goes through `routes/customers.js` and updates the account and its receipt together.

The code stores order dates as text, so the history view needs a chronological comparison key. Physical and reserved quantities describe different commitments. A cancellation reverses the physical deduction exactly once. The historical tax schedule is absent from the starter schema, so the audit deliberately preserves discrepancies if a configured rate changes later. The tests cover the supplied schedule and recorded workshop examples.

## Invoice and GST evidence
The customer paid ₹963.90 for example order 1002, but its printable invoice requested ₹1,083.24. Checkout had charged ₹45.90 GST. The print path calculated ₹183.60 before applying its own discount. This ticket has a direct customer consequence, a worked example and an independent reconciliation screen.

| Before | After |
|---|---|
| ![Original invoice totals](before.png) | ![Corrected invoice totals](after.png) |

Both screenshots are browser renders of the same synthetic basket using the original and corrected renderers. The only changed production file is `lib/invoice.js`. The corrected renderer uses checkout's line breakdown, coupon cap, tax split and total. The existing comparison with the stored ledger stays active.
## Reproduce on a clean starter
Download [invoice-ticket.patch](invoice-ticket.patch). From an extracted workshop starter, run the following with the path to the downloaded patch.

```sh
git apply --check /path/to/invoice-ticket.patch
git apply /path/to/invoice-ticket.patch
node --test test/invoice.test.js
```

The patch includes the fix, four in-memory cases, the ticket notes, AGENTS.md, and the architecture diagram. It was applied and tested on a fresh extraction of the participant ZIP. To see the integration, install the template dependencies with `npm install --no-package-lock`, use `npm start`, then open `/orders/1002/invoice` and the GST Audit tab.

![ShopLedger checkout, router and storage map with all three ticket paths](architecture.svg)

## Observed checkpoints
- Four characterization cases passed against the original behavior.
- Changing the expected result to the billed amount made three cases fail. The all-18% control stayed green.
- After the fix all four passed. The HTTP reconciliation endpoint checked eight seeded orders and returned zero mismatches, down from seven. The printable invoice returned HTTP 200 and showed ₹963.90 total and ₹45.90 GST.
- The data file hash matched before and after. Existing records were read for the integration check. Unit tests use in-memory fixtures.
