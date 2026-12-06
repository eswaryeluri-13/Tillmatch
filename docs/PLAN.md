# Decision record
## Problem
A kirana shop may receive UPI for a new sale and for an old khata debt on the same day. A comparison limited to orders misses the repayment. Two unrelated receipts can also have identical amounts. The workshop schema represents these flows in separate arrays.
## Acceptance
1. Read a local ShopLedger JSON export and a credit-only CSV. Ignore customer information and extract just identifiers, dates and amounts.
2. Match a unique explicit bank-to-ledger reference when date and amount agree. Reserve conflicting or duplicate references for investigation.
3. Let the operator confirm or undo a candidate after checking the bank receipt. Conserve every eligible ledger entry and credit.
4. Export a close report with both IDs and a reason for every decision. A zero net difference alone cannot close the day.
5. Ship one offline HTML file, a reproducible build, synthetic demo, automated checks and an evidence pack.
## Trade-offs
Amounts use integer paise. Matching uses the transaction date as written, with no timezone conversion. Batched payouts, refunds, fees and settlement delays require separate handling. No backend or runtime model handles financial records. Real-world time savings remain unmeasured.
