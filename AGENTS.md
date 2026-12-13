# Working in Tillmatch
A shopkeeper compares a ShopLedger export with a list of UPI credits in a local browser.
Use synthetic fixtures. Include completed UPI orders and UPI khata repayments. Treat pending sales, credit sales and cash as outside the receipt population.
Amounts are integer paise internally. A bank receipt can close at most one ledger entry.
An explicit ledger reference takes precedence over inference. Same-day equal amounts are suggestions that require a human decision.
Start a behavior change with a counterexample. Run `npm run check`, `npm test`, `npm run build` and `npm run test:browser`. Test receipt exclusivity across partial payments, split deposits and undo.
Keep source in src/, examples in examples/, and the release in release/. The browser requires no account, package installation or network.
Record observed results, the reason for a model or effort choice, and any unavailable metadata in docs/EVIDENCE.md. Describe a proposed prompt as a proposal.
