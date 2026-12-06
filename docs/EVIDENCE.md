# Codex evidence pack · Tillmatch

**[Public demo](https://eswaryeluri-13.github.io/Tillmatch/)** · **[Scheduled availability check](../.github/workflows/public-demo.yml)** · **[Reusable Codex release skill](../.agents/skills/verify-tillmatch/SKILL.md)**. The public check compares the served HTML with the latest release asset by SHA-256.
**Entry:** an offline UPI match desk for a kirana shop. A single receipt can correspond to today's sale or an old khata repayment. Equal amounts on the same day can belong to different sales. Tillmatch makes the operator resolve that ambiguity before either sale is counted as reconciled.

**[Runnable release](https://github.com/eswaryeluri-13/Tillmatch/releases/latest)** · **[Commit history](https://github.com/eswaryeluri-13/Tillmatch/commits/main/)** · **[Verification runs](https://github.com/eswaryeluri-13/Tillmatch/actions/workflows/verify.yml)**

## Eight lifecycle stages
| Stage | Decision and action | Inspect or replay |
|---|---|---|
| Understand | Read the workshop starter. Traced paymentMode on orders and mode on settlements. A read-only compatibility check extracted two UPI orders and two UPI settlements from the starter. Identified a separate need beyond its invoice audit. | [Project boundary](../README.md#project-boundary), [schema adapter](../src/match.js) |
| Plan | Chose one-to-one INR credits, integer paise, explicit references and human confirmation. Wrote acceptance criteria before implementing the engine. | [First commit](https://github.com/eswaryeluri-13/Tillmatch/commit/362e8fd), [decision record](PLAN.md) |
| Build | Implemented parsers, matching, a review queue, reversals and close export. Browser and tests call the same engine. | [Engine commit](https://github.com/eswaryeluri-13/Tillmatch/commit/63c0a21), [offline UI commit](https://github.com/eswaryeluri-13/Tillmatch/commit/dd71ade) |
| Test | The initial fixture tests failed to load before implementation. Afterward all four passed. Expanded to twelve unit tests and a real offline browser flow covering import, confirmation, undo, export and narrow-screen navigation. | [First test commit](https://github.com/eswaryeluri-13/Tillmatch/commit/f851fcf), [edge cases](../test/edges.test.cjs), [browser check](../scripts/browser-check.cjs) |
| Review | Examined explicit-reference conflicts, orphan credits, duplicate receipt use and rejected imports. Added a reason on unpaired bank entries and showed competing ledger IDs beside ambiguous credits. Re-ran the browser against the rebuilt release. | [Review changes](https://github.com/eswaryeluri-13/Tillmatch/commit/da24635), [review prompt](PROMPTS.md#review) |
| Document | Wrote the judge walkthrough, input contract and limitations. Verified the figures against the demo and captured the rendered screen. | [Walkthrough](../README.md#try-a-60-second-close), [screen capture](match-desk.png), [AGENTS.md](../AGENTS.md) |
| Ship | Created the public repository, committed source and fixtures in sequence, and packaged the app as one self-contained HTML file. | [Runnable HTML source](../release/Tillmatch.html), [versioned releases](https://github.com/eswaryeluri-13/Tillmatch/releases) |
| Automate | Pushes and pull requests execute units, reproducibility checks and the offline browser scenario. A successful tag run publishes the HTML. | [Workflow](../.github/workflows/verify.yml), [first passing public run](https://github.com/eswaryeluri-13/Tillmatch/actions/runs/47625118860) |

## Model and capability evidence
The Codex desktop selector displayed **GPT-6.2 Astra · Medium** during this session. The capture records the visible setting. Per-call routing, token use and cost were unavailable. This was a single chat, with planning, implementation and review performed in sequence.

![Codex session model and effort selector](session-setting.png)

Codex read both workshop decks, inspected files, used shell commands to test hypotheses, applied targeted edits, exercised the release in Chrome, and used the signed-in browser to create the repository. Reasoning concentrated on ambiguous receipts, source-of-truth selection and conservation of money. Node and browser assertions checked arithmetic and state transitions. The app itself uses deterministic matching and works offline.

| Task | Why the capability fit | Observable result |
|---|---|---|
| Infer the receipt population | Read-only source tracing exposed two distinct payment flows. | Synthetic S-81 participates alongside order receipts. |
| Resolve accounting ambiguity | Worked examples made the rules inspectable. | O-302 and O-303 both remain open against one ₹245 credit. |
| Validate interaction | A browser can check actual controls, downloads and rejected files. | Confirmation raises reconciled value by ₹320, undo restores the original value. |
| Repeat prior checks | Shell and CI replay identical inputs. | Conservation checks cover 30 fixture sizes and reversed input order. |

[Reusable stage prompts and future effort choices](PROMPTS.md)

## Judging guide
| Published criterion | Weight | Evidence |
|---|---:|---|
| Lifecycle coverage and depth | 30 | Eight-stage table, commit sequence, runnable checks and release. |
| Codex capability use and fit | 25 | Source inspection, patching, shell, browser verification and release automation. |
| Model and reasoning-effort discipline | 20 | Visible model setting, bounded reasoning tasks and deterministic verification. |
| Working result and engineering craft | 15 | One-file offline release, transactional import, reversible one-to-one matching and CI. |
| Problem worth solving and originality | 10 | Reconciles both sales and repayments against external bank credits. This is a new companion to the workshop POS. |

The supplied challenge screenshots specify a solo entry and a one-month window from workshop attendance. The participant supplies attendance and account information in the form. The shop workflow is a problem hypothesis supported by the starter schema. Production adoption and time savings have yet to be measured. The [workshop ticket](workshop/README.md) is an additional exercise with a separate result.

## Usability pass in v1.1
A first-time reviewer previously had to subtract the displayed amounts to find the ₹1 discrepancy and know an order ID to locate an easy confirmation. The demo now opens that discrepancy, labels its direction, and offers a shortcut to the next suggested pair. The shift summary shows both unresolved populations and a progress meter. The queue can be searched by receipt, ledger ID or amount. An offline Chrome check verifies the ₹1 difference, two candidates for UPI-8102, empty search feedback, keyboard focus on the receipt selector, and the change from three to four paired entries. These are regression checks with synthetic data. A field usability study remains open.
