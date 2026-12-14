# Tillmatch 2.0 · Codex evidence pack

[Public demo](https://eswaryeluri-13.github.io/Tillmatch/) · [Runnable release](https://github.com/eswaryeluri-13/Tillmatch/releases/tag/v2.0.0) · [Commit history](https://github.com/eswaryeluri-13/Tillmatch/commits/main/) · [Verification runs](https://github.com/eswaryeluri-13/Tillmatch/actions/workflows/verify.yml) · [Walkthrough](../README.md#try-a-60-second-close)

A kirana shop receives a ₹245 deposit. Two orders match the amount and date. Without a receipt reference, picking the first one makes the books look settled against the wrong customer. Tillmatch keeps both orders visible and lets an operator resolve the ambiguity. It also accounts for UPI payments against older khata balances.

**Try one falsifiable claim.** In the bundled shift, apply `UPI-8104` to `O-304`. Export JSON. The row should show `applied = 17900` and `remaining = 100` in paise. Fully reconciled value must stay unchanged. The CSV should show ₹179 applied and ₹1 remaining.

## Review the deployed version

The [build rules](https://www.geeksforgeeks.org/build-with-codex-access-code) and [project form](https://docs.google.com/forms/d/e/1FAIpQLScmhNGybHj5MBDIqfYy_u_bZWBR7xec9_VbiInaSVbRYESVjg/viewform) describe the individual one-month project. The [three-ticket workshop](https://codex-workshop-jayan.radiantbuffalo1.chatgpt.site/) has its own prize opportunity. The links below let a reviewer verify each independently.

| Item | Public evidence |
|---|---|
| Source, history, project instructions and tests | [Repository](https://github.com/eswaryeluri-13/Tillmatch), [history](https://github.com/eswaryeluri-13/Tillmatch/commits/main), [AGENTS.md](../AGENTS.md), [engine and import tests](../test/), [recovery tests](../checks/) |
| Lifecycle, capabilities and effort | [Stage record](#eight-lifecycle-stages), [model evidence](#model-and-capability-evidence), [reusable prompts](PROMPTS.md) |
| Shipped application | [Live app](https://eswaryeluri-13.github.io/Tillmatch/), [standalone 2.0](https://github.com/eswaryeluri-13/Tillmatch/releases/download/v2.0.0/Tillmatch.html), [public verification](https://github.com/eswaryeluri-13/Tillmatch/actions/runs/49071750947) |
| Optional workflow evidence | [Merged PR](https://github.com/eswaryeluri-13/Tillmatch/pull/1), [release skill](../.agents/skills/verify-tillmatch/SKILL.md), [daily release comparison](../.github/workflows/public-demo.yml), [scheduled workshop replay](../.github/workflows/workshop.yml) |

### Current screenshots

[Overview](match-desk.png) · [Two receipts on one sale](split-review.png) · [Hindi mobile result](mobile-hi.png) · [Workshop gallery](workshop/README.md)

The [capture script](../scripts/capture-docs.cjs) drives the released interfaces in Chrome with networking disabled. It checks displayed amounts before writing the screenshots. The separate model-selector capture is historical.

## Eight lifecycle stages

| Stage | Decision and action | Inspect or replay |
|---|---|---|
| Understand | Traced the starter's order and settlement paths. A read-only compatibility check found two UPI orders and two UPI repayments. Counting sales alone misses real receipts. | [Project boundary](../README.md#project-boundary), [schema adapter](../src/match.js) |
| Plan | Established integer paise, reference priority and receipt exclusivity. The second plan added split deposits, short payments, interrupted work and recovery. | [First commit](https://github.com/eswaryeluri-13/Tillmatch/commit/362e8fd), [original plan](PLAN.md), [2.0 criteria](V2-PLAN.md), [plan commit](https://github.com/eswaryeluri-13/Tillmatch/commit/5a830b2) |
| Build | Started with one credit per entry. The new engine supports several credits per sale and a separate balance for partial allocations. Import and saved shifts feed the same engine. | [Initial engine](https://github.com/eswaryeluri-13/Tillmatch/commit/63c0a21), [first offline UI](https://github.com/eswaryeluri-13/Tillmatch/commit/dd71ade), [import](../src/imports.ts), [workspace](../src/workspace.ts) |
| Test | Initial tests failed to load before the engine existed. Later checks assert balances, receipt ownership, import rejection, recovery and browser interactions against concrete expectations. | [Initial tests](https://github.com/eswaryeluri-13/Tillmatch/commit/f851fcf), [engine](../test/engine.test.cjs), [imports](../test/imports.test.ts), [workspace](../checks/workspace.test.ts), [browser](../scripts/browser-check.cjs) |
| Review | Examined duplicate receipt use and ambiguous references. A separate recovery review traced undo history and CSV sign handling. | [Earlier review](https://github.com/eswaryeluri-13/Tillmatch/commit/da24635), [review cases](#decisions-under-review), [review prompt](PROMPTS.md#review) |
| Document | Separated the bundled demo from the smaller file example, explained the money units and documented what survives a reload. | [Walkthrough](../README.md#try-a-60-second-close), [import contract](../README.md#import-files), [AGENTS.md](../AGENTS.md) |
| Ship | Packaged the browser app as one HTML file. GitHub Pages and downloadable releases give reviewers two ways to run it. | [Build script](../scripts/build.cjs), [artifact](../release/Tillmatch.html), [version history](https://github.com/eswaryeluri-13/Tillmatch/releases) |
| Automate | Configured checks for pushes and pull requests, tagged releases and a scheduled comparison of the public page and latest release by SHA-256. | [Verification](../.github/workflows/verify.yml), [first passing run](https://github.com/eswaryeluri-13/Tillmatch/actions/runs/47625118860), [merged PR #1](https://github.com/eswaryeluri-13/Tillmatch/pull/1), [daily check](../.github/workflows/public-demo.yml), [release skill](../.agents/skills/verify-tillmatch/SKILL.md) |

## Model and capability evidence

During the first build, the Codex desktop selector showed **GPT-6.2 Astra · Medium**. The [selector capture](session-setting.png) records that session only. See the [2.0 overview](match-desk.png) for the current interface. Planning, implementation and review ran sequentially in the original chat.

For 2.0 the owner approved an agentic build, testing and deployment. The scope excluded competition submission. The coordinating Codex session divided the work by responsibility and kept the shared integration and release checks together. The earlier selector image cannot establish per-agent settings. Per-call model routing, effort changes, token counts and cost were unavailable.

| Delegated responsibility | Judgment needed | Check handed back |
|---|---|---|
| Matching | Define what counts as applied, reconciled and outstanding after splits and adjustments. | Shared `reconcileShift` and `canApply` rules, counterexamples and a [benchmark](../scripts/benchmark.cjs). |
| Import and interaction | Distinguish unrecognized bank headers from invalid or unsafe mappings. | [Bilingual file dialog](../src/ImportDialog.tsx), parser fixtures and browser scenarios that preserve the old shift on rejection. |
| Workshop replay | Recover evidence missing from the three previously implemented fixes. | [Original behavior, failing expectations and fixed results](workshop/CHECKPOINTS.md) on disposable copies. |
| Recovery review | Inspect whether a plausible final balance could conceal inconsistent history or export data. | [Workspace tests](../checks/workspace.test.ts) and the recovery cases below. |
| Documentation | Check sample IDs and totals against browser assertions and distinguish the original project from the exercises. | [Judge walkthrough](../README.md), [reusable prompts](PROMPTS.md) and this pack. |

The substantive reasoning went into ambiguous evidence, allowed allocations and whether a decision survives recovery. Arithmetic, browser transitions and artifact comparisons have repeatable checks. The shipped app makes deterministic decisions locally without calling a model.

## Decisions under review

- **Receipt ownership.** A human can apply two deposits to one order. Neither deposit may appear against another order. Undo must restore the original choice set.
- **Money conservation.** Allocated money plus outstanding ledger balances must equal expected receipts. Allocated money plus net unpaired movements must equal bank receipts after adjustments. Partial payments affect the allocated total immediately.
- **Recovery.** Review identified cases where a later undo could hide an invalid earlier decision, an omitted credit type could change a shift fingerprint, or a stale delete could affect a newer save. Replay the history and verify identity before trusting the final snapshot.
- **Exports.** A negative adjustment must keep its numeric sign in CSV. Identifier fields need separate treatment from financial values.

The [benchmark](../scripts/benchmark.cjs) generates 10,000 ledger rows, 10,000 bank movements and 3,000 manual approvals. It derives expected results separately and compares every row in both input orders. Its timing covers parsing and reconciliation. Human time savings and production adoption remain unmeasured.

The [browser suite](../scripts/browser-check.cjs) checks the built app in a fresh profile, including exports, saved shifts, invalid input, language switching, narrow viewports and selected axe rules. Its automated checks cannot establish full accessibility or usability for real shopkeepers. See [reproduction commands](../README.md#develop-and-verify) and the linked CI runs for execution status.

## Verification on 13 December 2026

The [2.0 application commit](https://github.com/eswaryeluri-13/Tillmatch/commit/7f47098) produced this [sample dashboard](match-desk.png). The Windows build of `Tillmatch.html` had SHA-256 `95a7ae3e55e93675bb5031def5e679cc17b84176838b9b4c533cca7f7c0a7d73`.

| Local check | Observed result |
|---|---|
| TypeScript and automated tests | Type check passed. 106 Node tests and 19 Vitest cases passed. |
| Standalone HTML with networking disabled | 21 scenarios passed in each of Chrome, Playwright Firefox and Playwright WebKit. These are desktop browser engines with simulated narrow viewports. |
| Accessibility and layout | An initial axe check flagged a navigation label that omitted its visible count. Removing the overriding label fixed it. The dashboard and import dialog passed the selected serious and critical checks. A 320 px overflow prompted a chart resize and layout fix. |
| [Offline web app](../scripts/check-shell.cjs) | Chrome reloaded the locally served app without network access, loaded both icons, completed the keyboard tour, opened and dismissed a review, switched chart periods, selected monthly totals and rendered a PDF. All five destinations fit 375 px and 320 px widths. |
| Generated volume | All 10,000 result rows agreed with independent expectations in each order. One local run measured 248.0 ms forward and 162.7 ms reversed. These timings exclude UI rendering. |

The [tagged release](https://github.com/eswaryeluri-13/Tillmatch/actions/runs/49071515110), [ticket checks](https://github.com/eswaryeluri-13/Tillmatch/actions/runs/49071515107) and [Pages deployment](https://github.com/eswaryeluri-13/Tillmatch/actions/runs/49071456508) succeeded. All six deployed files matched the local release. The 21 Chrome scenarios, offline restart, print and workshop checks passed against Pages. At 1360 and 375 px the sidebar link opened the invoice, a direct reload of History & khata kept the header visible and the return link reopened Tillmatch.

The first generic download redirect still served 1.1.1 during publication. The [versioned HTML](https://github.com/eswaryeluri-13/Tillmatch/releases/download/v2.0.0/Tillmatch.html) and a fresh latest redirect both matched the SHA-256 above. The scheduled comparison now requests a fresh redirect on every run.

## Verification on 14 December 2026

A clean clone of [bb2cbf9](https://github.com/eswaryeluri-13/Tillmatch/commit/bb2cbf9ab1f3c0d272d6a55de7d67527d2808503) passed type checking, 106 Node tests and 19 Vitest cases. The rebuilt HTML, Pages app and latest downloadable release had the same SHA-256 digest, `95a7ae3e55e93675bb5031def5e679cc17b84176838b9b4c533cca7f7c0a7d73`.

The [browser suite](../scripts/browser-check.cjs) passed all 21 scenarios against the public demo in Chrome, Firefox and WebKit. The [shell checks](../scripts/check-shell.cjs) also passed locally and online in Chrome, including restart without a network, keyboard controls, printing and navigation at 320 and 375 pixels. Tests used synthetic data and emulated widths. They establish software behaviour, not adoption or time saved in a real shop.

## All three workshop tickets

[Public fork](https://github.com/eswaryeluri-13/ShopLedger) · [Three corrected tickets](https://github.com/eswaryeluri-13/ShopLedger/tree/fix/shop) · [Read-only Codex explanation](https://github.com/eswaryeluri-13/ShopLedger/blob/fix/shop/docs/Codex-CP1-ticket-trace.md) · [Checkpoint gallery and review](https://github.com/eswaryeluri-13/ShopLedger/blob/fix/shop/docs/REVIEW.md) · [Open PR inside the fork](https://github.com/eswaryeluri-13/ShopLedger/pull/1)

The workshop is a separate exercise. Codex replayed its checkpoints after the fixes existed. In a fresh copy, **10 characterization tests passed**. Correctness expectations then produced **eight failures and one passing control** on the original libraries. **All nine passed** after the scoped fixes. The starter database digest stayed unchanged and the starter had no lockfile.

| Ticket | Observable result in the Express replay |
|---|---|
| [Invoice & GST](https://eswaryeluri-13.github.io/Tillmatch/workshop/#invoice) | Seven mismatches across eight invoices fell to zero. The suite includes mixed GST rates and a capped coupon. |
| [History & khata](https://eswaryeluri-13.github.io/Tillmatch/workshop/#khata) | January returns #1004, #1003 and #1002 in order. Both numeric and text ₹500 settlements leave ₹732.01 due. |
| [Stock & cancellation](https://eswaryeluri-13.github.io/Tillmatch/workshop/#stock) | Both last-unit purchases succeed and a second cancellation cannot restore stock twice. |

[Source patch and screenshots](workshop/README.md) · [Architecture](workshop/architecture.svg) · [Replay commands and SHA-256 values](workshop/CHECKPOINTS.md) · [Workshop CI](https://github.com/eswaryeluri-13/Tillmatch/actions/workflows/workshop.yml)

One upstream limitation remains outside the scoped libraries. The original checkout route converts a nonpositive parsed quantity to one before inventory validation. The direct library check rejects zero. The [checkpoint notes](workshop/CHECKPOINTS.md#risks-and-open-questions) distinguish those two paths.

## Judging guide

| Published criterion | Weight | Where to inspect |
|---|---:|---|
| Lifecycle coverage and depth | 30 | Eight-stage history, replayable checks and release workflow |
| Codex capability use and fit | 25 | Source traces, delegated responsibilities, browser evidence and reusable verification skill |
| Model and reasoning-effort discipline | 20 | Session evidence, bounded decision tasks and repeatable checks |
| Working result and engineering craft | 15 | Offline release, reversible matches, import validation, recovery and paired accounting checks |
| Problem worth solving and originality | 10 | A separate shift-close tool accounts for today's sales and repayments of prior debts |

The one-month period runs from workshop attendance. Personal account details and submission receipts are excluded from this public evidence. Technical verification cannot establish participant eligibility or whether a separate workshop entry was received.
