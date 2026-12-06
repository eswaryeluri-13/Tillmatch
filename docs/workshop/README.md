# ShopLedger workshop · Three-ticket evidence

Download the [combined patch for all three tickets](all-three-tickets.patch). From a clean starter, run `git apply --check /path/to/all-three-tickets.patch`, then `git apply /path/to/all-three-tickets.patch` and `node --test`. Use the combined patch once on a fresh extraction. It already contains the invoice correction.

| Ticket | Observed before | Verified after |
|---|---|---|
| Invoice and GST | Order 1002 printed ₹1,083.24 for a ₹963.90 sale. | Printed total ₹963.90. All eight sample orders reconcile. |
| Order history and khata | December 2021 appeared above March 2022. A text payment of 500 produced a balance of −₹1,198,067.99. | January filtering returned 1004, 1003, 1002 newest first. The payment left ₹732.01 due. |
| Stock and cancellation | The last sellable unit was blocked. Cancelling a sale left physical stock at 3 instead of 4. | Checkout accepts the final available unit. Cancellation restores physical stock exactly once and preserves the wholesale hold. |

The five additional regression cases failed before the two remaining fixes. All nine passed after applying the combined patch to a freshly extracted workshop archive. A separate HTTP check on that disposable copy exercised January filtering, a string-valued settlement, checkout of the final ghee unit and cancellation. The public package excludes the starter database.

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

![ShopLedger checkout and invoice module map](architecture.svg)

## Observed checkpoints
- Four characterization cases passed against the original behavior.
- Changing the expected result to the billed amount made three cases fail. The all-18% control stayed green.
- After the fix all four passed. The HTTP reconciliation endpoint checked eight seeded orders and returned zero mismatches, down from seven. The printable invoice returned HTTP 200 and showed ₹963.90 total and ₹45.90 GST.
- The data file hash matched before and after. Existing records were read for the integration check. Unit tests use in-memory fixtures.
