# Reusable Codex prompts for Tillmatch

These prompts are templates derived from the build. The [evidence pack](EVIDENCE.md) records the work performed. Use one bounded change at a time and retain any counterexample that changes a decision.

### Understand

> Trace one completed UPI order, one khata sale and one UPI repayment from the public ShopLedger schema into the shift. Show which fields establish money received. Cite each source and label assumptions. Return a minimal fixture where counting only orders gives the wrong total.

### Plan

> Read docs/V2-PLAN.md and AGENTS.md. Choose one unresolved behavior. Specify the smallest fixture, expected paise totals before and after, what evidence the shopkeeper lacks, the files to change and the rollback. Separate deterministic rules from decisions requiring the operator.

### Build

> Keep the engine, import and recovery changes in separate scopes. Agree on IDs, money units, error handling and the result shape first. Add one counterexample before changing behavior. Use the same matching rules in the browser and tests. Return changed files, commands, observations and remaining risks to the integrator.

### Test

> For O-304, apply ₹179 against ₹180 and show why ₹1 stays open. Confirm two receipts against O-401. Try reusing one against a different entry, undo the first decision and reverse the input order. After each valid step assert both conservation equations and check that rejected actions preserve the previous shift. Compare exported figures with visible values.

### Review

> Independently inspect the diff for a way to double count a receipt or silently discard a bank movement. Try a conflicting reference, an invalid decision followed by undo, a blank credit type and an older snapshot deleting a newer save. Inspect negative CSV amounts and identifiers separately. Report a minimal reproduction, expected result, observed result and source location for each verified finding. Rerun each reproduction after correction.

### Document

> Walk through the bundled 29-entry shift from a fresh profile. Check the ₹245 ambiguity, ₹320 confirmation, ₹900 split and ₹1 shortfall. Repeat with the separate seven-entry import files. Record actual labels and totals, storage scope and exporter units. Distinguish measured performance from unmeasured operator savings.

### Ship

> Build from the locked dependencies. Open the generated HTML offline, switch languages and test a narrow viewport. Save, reload, restore a portable backup and compare decisions and amounts. Inspect JSON, CSV and print output. Verify public and downloadable bytes after release. Stop on any discrepancy and record the exact failing stage. Leave competition forms untouched.

### Automate

> Run type checks, fixtures, artifact reproducibility and browser scenarios on proposed changes. Keep publishing permissions scoped to release work. Compare the deployed HTML with the latest downloadable artifact by SHA-256 on a schedule. Provide a link to the actual run and separate skipped checks from passes.

### Workshop replay

> Use a fresh extraction of the pinned ShopLedger starter. For each ticket, characterize the existing behavior in its designated test file before applying a fix. Show a failing correctness assertion and a passing control where available. Apply only the scoped library patch, rerun the tests and verify HTTP results on temporary data. Compare the database digest and lockfile state. Label retrospective evidence explicitly. Follow the [replay procedure](workshop/CHECKPOINTS.md).

### Refresh evidence for 2.0

> Read the [release skill](../.agents/skills/verify-tillmatch/SKILL.md) and compare the checked-out release to the public HTML. Use a clean profile, synthetic sample data and the unmodified workshop renderer for the before image. Run [the screenshot capture](../scripts/capture-docs.cjs) and inspect the overview, split selection, Hindi mobile result, invoice, January payment and stock reversal. Verify image links and identify any historical material. Preserve the original selector evidence. Do not infer a model setting from a previous session or modify a submitted response.

### Check the two competitions separately

> Compare the [build rubric](https://www.geeksforgeeks.org/build-with-codex-access-code) and [workshop slides](https://codex-workshop-jayan.radiantbuffalo1.chatgpt.site/). Identify required artifacts, optional additions and unresolved eligibility details. Match each ticket to its permitted production files, test suite, HTTP observation and live demo. Report evidence of technical completion separately from evidence of receipt by an organizer.

### Effort selection for a future run

Use a short read for navigation and wording. Reserve deeper analysis for conflicting evidence, balance conservation or recovery. Once there is a counterexample, encode it as an assertion and rerun the same input. Record the actual model and effort shown at each change, the decision that required it and whether the outcome improved. Mark unavailable settings as unknown.
