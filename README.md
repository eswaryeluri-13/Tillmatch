# Tillmatch

**Live projects:** [Tillmatch receipt reconciliation](https://eswaryeluri-13.github.io/Tillmatch/#main) · [ShopLedger workshop](https://eswaryeluri-13.github.io/Tillmatch/workshop/#invoice)

**Workshop tickets:** [Invoice & GST](https://eswaryeluri-13.github.io/Tillmatch/workshop/#invoice) · [History & khata](https://eswaryeluri-13.github.io/Tillmatch/workshop/#khata) · [Stock & cancellation](https://eswaryeluri-13.github.io/Tillmatch/workshop/#stock)

Reconcile a kirana shop's UPI receipts, including payments against old khata balances. Open one HTML file, compare the bank credits with the ledger, and export the evidence for each match.

**[Download the runnable release](https://github.com/eswaryeluri-13/Tillmatch/releases/latest)** · **[Codex evidence pack](docs/EVIDENCE.md)** · **[ShopLedger workshop ticket](docs/workshop/README.md)**

![Tillmatch showing three reconciled receipts and four open ledger entries](docs/match-desk.png)

## Try a 60-second close
1. Download **Tillmatch.html** from the release assets and open it in a current Chrome or Edge browser. A synthetic shift loads immediately and works offline.
2. Open **O-302**. Two ₹245 sales compete for one receipt. Both remain open until someone identifies the right sale.
3. Open **O-304**. Its reference points to a ₹179 credit for a ₹180 sale. The detail shows both figures.
4. Choose **Review a suggested match** to open **O-305**, select **UPI-8105** and confirm. The reconciled amount rises from ₹2,890 to ₹3,210. Under **Reconciled**, open the same entry to undo.
5. Export the close report. The JSON records each pair, unresolved entry, bank credit, and reason. The shift stays incomplete while either side has unresolved items.

## Import files
Select **Import files**, then choose a ShopLedger JSON export and a UTF-8 CSV for the same period. Try the [sample ledger](examples/ledger.json) and [bank credits](examples/credits.csv). Import validates both files before replacing the current review.

| CSV column | Example | Meaning |
|---|---|---|
| date | 2026-12-06 | Transaction date. DD/MM/YYYY is also accepted. |
| amount | 640.00 | Positive INR credit with up to two decimals and no group separators. |
| receipt | UPI-8101 | Unique bank-side identifier. |
| ledger_ref | O-301 | Optional value. Use O- for order IDs and S- for settlement IDs. Keep the header even when all values are empty. |

The ledger adapter reads completed UPI orders and UPI settlements. A missing order status follows the starter's completed-order convention. Files may contain up to 500 eligible records per side and 2 MB per file. Convert bank-specific headers to the four columns above. Batched payouts, fees, reversals and split payments fall outside this version's one-credit-per-entry contract.

All processing happens in browser memory. Review decisions last for the tab session. Export before reloading or closing. The report omits customer names and contact fields. Bank receipt identifiers are retained for tracing.

## Develop and verify
Use Node 22+ and a local Chrome installation. The downloadable HTML has no runtime dependencies.

```sh
npm ci --ignore-scripts
npm test
npm run build
npm run test:browser
```

Set `CHROME_PATH` if Chrome is installed outside the standard Windows or Linux path. The [build script](scripts/build.cjs) embeds the matching engine, interface and synthetic examples into the release. CI rebuilds, checks for drift, and tests the resulting file with the network disabled. Passing version tags publish an HTML asset.

## Project boundary

The three workshop fixes have a separate [live ShopLedger desk](https://eswaryeluri-13.github.io/Tillmatch/workshop/) with interactive invoices, khata payments and inventory cancellations.
Tillmatch is a new companion application. Its input adapter follows the workshop's public ShopLedger schema. The [workshop addendum](docs/workshop/README.md) contains all three ShopLedger fixes, screenshots and a combined patch. The [workshop CI runs](https://github.com/eswaryeluri-13/Tillmatch/actions/workflows/workshop.yml) apply the patch to the original starter revision and test its invoice, order history, customer payments and stock handling.
