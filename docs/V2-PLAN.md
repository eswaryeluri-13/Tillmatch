# Tillmatch 2.0 acceptance plan

A shopkeeper needs to explain the difference between a ledger and actual UPI deposits, including a credit repayment. The existing sample can be reconciled only for one-to-one, same-day receipts. The revised desk must preserve uncertainty and let the user continue the next day.

| Counterexample | Required observation |
| --- | --- |
| A ₹180 sale receives ₹179 | Keep ₹1 outstanding after an explicit partial allocation. |
| Two sales of ₹245 share one receipt | Ask for a human decision, bind at most once and support undo. |
| Two receipts, a late deposit, a duplicate reference or a refund | Surface the relevant evidence before applying an operator decision. Keep unresolved items visible even when net values cancel. |
| Different bank headers or a malformed replacement | Preview mapping and preserve the current review on failure. |
| Reload, offline restart or interruption | Explicitly saved decisions and review history can be restored. Reject damaged backups. |
| End of day | A printable report, CSV and JSON agree with the dashboard. Demo and imported records stay separate. |
| Shared shop computer | Saving is opt-in. Provide local deletion, an offline build and a synthetic teaching example. |

Use integer paise and deterministic matching. Keep browser and test code on the same engine. Exercise keyboard navigation, Hindi, mobile, the legacy sample, mixed-tax workshop checkout and each workshop link. Measure fixture performance independently of human outcomes. A benchmark cannot establish merchant time savings.
