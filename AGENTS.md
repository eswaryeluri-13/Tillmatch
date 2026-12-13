# Working in Tillmatch

A shopkeeper compares a ShopLedger export with a list of UPI credits in a local browser.
Use synthetic fixtures. Include completed UPI orders and UPI khata repayments. Treat pending sales, credit sales and cash as outside the receipt population.
Amounts are integer paise internally. A bank receipt can close at most one ledger entry.
An explicit ledger reference takes precedence over inference. Same-day equal amounts are suggestions that require a human decision.

## Verify a change

Start a behavior change with a counterexample. Run `npm run check`, `npm test`, `npm run build` and `npm run test:browser`. Test receipt exclusivity across partial payments, split deposits and undo.
Keep source in src/, examples in examples/, and the release in release/. The browser requires no account, package installation or network.
Record observed results, the reason for a model or effort choice, and any unavailable metadata in docs/EVIDENCE.md. Describe a proposed prompt as a proposal.

Use [the release skill](.agents/skills/verify-tillmatch/SKILL.md) for a candidate. Run `node scripts/check-shell.cjs` for offline restart and print. Recheck [the stack and storage notes](README.md#architecture-and-data-storage) whenever persistence or delivery changes.

## Evidence and privacy

- Save snapshots only on explicit request. Keep the service worker limited to public assets.
- Use [the capture script](scripts/capture-docs.cjs) for current product images. Keep historical model evidence dated and separate from UI screenshots.
- Run `node scripts/check-docs.cjs` before publishing. Avoid personal details, submitted forms, credentials and original databases.
- Keep the three ShopLedger fixes separate from the main project. Follow the [replay procedure](docs/workshop/CHECKPOINTS.md) on disposable copies. Do not add dependencies to the starter.
