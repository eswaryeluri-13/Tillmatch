# Selected ticket · Invoice and GST mismatch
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
