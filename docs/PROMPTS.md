# Codex prompts for the next change
These are reusable prompts derived from the build. The [evidence pack](EVIDENCE.md) records observed actions from this session. Each prompt identifies a decision, a constraint and an observable stopping point.

### Understand
> Read the public schema and source. Trace one UPI sale, one khata credit sale and one UPI repayment. Name the fields that establish money received. Cite a file for each fact. Mark any inference. Return the smallest example where counting only orders gives the wrong answer.

### Plan
> Starting from docs/PLAN.md, propose a single change and two examples that distinguish correct from incorrect behavior. Include a case with two equal amounts. Identify what the operator can know from these files, and what needs a receipt check. Give the simplest rollback and verification command.

### Build
> Implement the smallest change that satisfies those examples. Keep monetary amounts in paise, preserve both original IDs, and leave shared inputs untouched. Reuse the matching engine from the browser. Update the offline build using its existing script.

### Test
> Write a failing counterexample before changing the rule. Reverse input order, try a repeated receipt and vary the date by one day. Verify both conservation equations after manual confirmation and undo. Record expected and actual figures and run the full suite.

### Review
> Read the diff from the operator's perspective. Find a case where a credit disappears, is counted twice, or is marked confirmed without enough evidence. Exercise a rejected import with a valid shift already open. Report each finding with its impact, concrete input, and affected file. Recheck after any correction.

### Document
> Starting from the built HTML, walk a first-time judge through the ₹245 ambiguity, the ₹1 conflict and a reversible confirmation. Verify every button label, ID and figure against the demo. Identify any sample data or limits explicitly.

### Ship
> Build from a clean checkout. Open the generated HTML with networking disabled. Confirm one receipt, export and inspect the report, then undo. Verify the tagged asset matches the local file byte for byte. Record the release URL and commands.

### Automate
> Encode the checks that caught errors in CI. Run them on pull requests and pushes. Allow a tagged release only after the unit, rebuild and browser checks pass. Use read-only access for the checks and limit release permissions to the publishing job.

### Effort selection for a future run
Start with a quick read for navigation and wording. Use medium reasoning when deriving acceptance criteria or changing matching rules. Escalate a bounded review when two accounting invariants disagree, then return to deterministic tests once a counterexample exists. Record the displayed model and effort at the time of each switch. Compare outcomes on the same fixtures before attributing a gain to a model change.
