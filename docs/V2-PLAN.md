# Tillmatch 2.0 acceptance plan and results

A shopkeeper needs to explain the difference between a ledger and actual UPI deposits, including a credit repayment. The first release handled one-to-one, same-day payments. Version 2.0 keeps uncertain items open and lets the operator resume a saved review.

| Counterexample | Required observation |
| --- | --- |
| A ₹180 sale receives ₹179 | Keep ₹1 outstanding after an explicit partial allocation. |
| Two sales of ₹245 share one receipt | Ask for a human decision, bind at most once and support undo. |
| Two receipts, a late deposit, a duplicate reference or a refund | Surface the relevant evidence before applying an operator decision. Keep unresolved items visible even when net values cancel. |
| Different bank headers or a malformed replacement | Preview mapping and preserve the current review on failure. |
| Reload, offline restart or interruption | Explicitly saved decisions and review history can be restored. Reject damaged backups. |
| End of day | A printable report, CSV and JSON agree with the dashboard. Demo and imported records stay separate. |
| Shared shop computer | Saving is opt-in. Provide local deletion, an offline build and a synthetic teaching example. |

## Release verification

On 13 December 2026 the [release workflow](https://github.com/eswaryeluri-13/Tillmatch/actions/runs/49071515110) and [public comparison](https://github.com/eswaryeluri-13/Tillmatch/actions/runs/49071750947) passed. The [evidence pack](EVIDENCE.md) records the browser matrix and local results.

| Reproduce | Expected in 2.0 |
|---|---|
| Load the built-in shift | 19 of 29 entries reconciled, ₹32,500 matched. The ₹1,351 net difference is distinct from the open ledger amount. |
| Confirm only [the split](split-review.png) | ₹550 + ₹350 covers O-401. [20 of 29 entries](mobile-hi.png) now total ₹33,400. |
| Apply ₹179 to O-304 | ₹1 remains. The fully matched total stays ₹33,400. |
| Load the two example files in a fresh session | Seven entries with ₹2,890 matched. Confirming O-305 takes this smaller batch to ₹3,210. |

## Regression protocol

Use integer paise and deterministic matching. Keep browser and test code on the same engine. Exercise keyboard navigation, Hindi, mobile, the legacy sample, mixed-tax workshop checkout and each workshop link. Measure fixture performance independently of human outcomes. A benchmark cannot establish merchant time savings.
