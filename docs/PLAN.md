# Original decision record and 2.0 changes

This preserves the first release rationale. See the [2.0 results](V2-PLAN.md) and [current import contract](../README.md#import-files) for shipped behavior.

## Problem
A kirana shop may receive UPI for a new sale and for an old khata debt on the same day. A comparison limited to orders misses the repayment. Two unrelated receipts can also have identical amounts. The workshop schema represents these flows in separate arrays.

## First release acceptance criteria
1. Read a local ShopLedger JSON export and a credit-only CSV. Ignore customer information and extract just identifiers, dates and amounts.
2. Match a unique explicit bank-to-ledger reference when date and amount agree. Reserve conflicting or duplicate references for investigation.
3. Let the operator confirm or undo a candidate after checking the bank receipt. Conserve every eligible ledger entry and credit.
4. Export a close report with both IDs and a reason for every decision. A zero net difference alone cannot close the day.
5. Ship one offline HTML file, a reproducible build, synthetic demo, automated checks and an evidence pack.

## Decisions carried into 2.0

Amounts use integer paise. Dates are compared as calendar days. A receipt with two plausible owners stays open. A zero net difference can mask two unresolved transactions.

| Earlier constraint | Current decision | Evidence |
|---|---|---|
| One payment per sale | Several deposits can cover one entry. Each credit still has at most one owner. | [Allocation cases](../test/engine.test.cjs) |
| Credit-only file | Read linked refunds and reversals. Let the operator inspect credits up to seven days late. | [Import validation](../test/imports.test.ts) |
| Session ends on reload | Save explicit IndexedDB snapshots and restore portable backups. | [Recovery checks](../checks/workspace.test.ts) |

Bulk payouts covering multiple sales and separate bank fees remain outside the matching rules. No backend or runtime model processes transactions. The benchmark measures software performance. Merchant time savings remain unmeasured.
