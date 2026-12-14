# Tillmatch 2.0

**Offline UPI reconciliation for kirana shops**

[Open Tillmatch](https://eswaryeluri-13.github.io/Tillmatch/#main) · [Download Tillmatch 2.0](https://github.com/eswaryeluri-13/Tillmatch/releases/download/v2.0.0/Tillmatch.html) · [Codex evidence pack](docs/EVIDENCE.md) · [Open the ShopLedger workshop](https://eswaryeluri-13.github.io/Tillmatch/workshop/#invoice)

[![Build and browser checks](https://github.com/eswaryeluri-13/Tillmatch/actions/workflows/verify.yml/badge.svg?branch=main)](https://github.com/eswaryeluri-13/Tillmatch/actions/workflows/verify.yml) [![Three ShopLedger tickets](https://github.com/eswaryeluri-13/Tillmatch/actions/workflows/workshop.yml/badge.svg?branch=main)](https://github.com/eswaryeluri-13/Tillmatch/actions/workflows/workshop.yml) [![Public release](https://github.com/eswaryeluri-13/Tillmatch/actions/workflows/public-demo.yml/badge.svg?branch=main)](https://github.com/eswaryeluri-13/Tillmatch/actions/workflows/public-demo.yml)

A ₹245 bank credit could belong to either of two sales. A deposit today could repay last month's khata. Tillmatch compares both kinds of ledger entry with the bank statement, shows the competing receipts and keeps uncertain amounts open until someone checks them.

Open the live demo or download **Tillmatch.html** from the release assets and open it in Chrome or Edge. The file runs offline without an account or installation. The built-in shift uses synthetic data. Use **Quick tour** for guidance or **हिन्दी** to switch languages.

![Tillmatch overview showing the ledger, bank receipts, reconciliation progress and outstanding entries](docs/match-desk.png)

The hosted app caches the interface after a successful initial visit in supported browsers. Keep the standalone HTML for reliable offline access. Saving a shift is a separate action.

## Try a 60-second close

1. Start on **Overview**. The sample has **19 of 29** entries reconciled for **₹32,500**.
2. In **Match desk**, search for `UPI-8102`. Look at `O-302` and `O-303`. Each is ₹245. Leave both open because the receipt alone cannot tell them apart.
3. Search for `O-305`, open the entry, select `UPI-8105` and choose **Confirm match**. **Overview** now shows **₹32,820**. Return to **Match desk → Reconciled**, reopen `O-305` and choose **Undo confirmation** to restore **₹32,500**.
4. In **Needs review**, open `O-401`. Select `UPI-8401` and `UPI-8402` together and confirm. The two receipts cover the ₹900 sale. The reconciled value is now **₹33,400**.
5. Open `O-304`, select `UPI-8104` and choose **Apply partial payment**. The ₹179 deposit leaves **₹1 outstanding**. The reconciled value stays at **₹33,400** because this sale is still open.

In **Match desk**, look for duplicate references on `O-402`, a missing payment on `O-403` and a reversal on `O-404`. Open **Bank activity** to trace the receipts and **Reports** to see outstanding amounts. A complete close requires a nonempty ledger, every entry covered and no unpaired bank movements.

<details>
<summary>See the ₹900 split and the Hindi mobile dashboard</summary>

The operator selects ₹550 and ₹350 for the same sale. The amount left to assign falls to zero.

![Two credits selected for O-401 with zero remaining](docs/split-review.png)

After confirmation, 20 of 29 entries are reconciled. The Hindi dashboard shows the same shift at 390 px.

<img src="docs/mobile-hi.png" alt="Hindi dashboard after confirming the split, showing ₹33,400 reconciled" width="320">

</details>

## Keep your work

| Goal | Action |
|---|---|
| Continue in this browser | Choose **Saved shifts → Save shift**. Save again after further changes. After reloading, use **Open saved shift**. |
| Take a copy to another computer | Choose **Download backup**. In the other browser, choose **Restore backup** and select that JSON file. The backup includes records and decision history. |
| Share a close report | Choose **Export report**. JSON stores amounts in paise. CSV uses rupees. Use the print option to print or save a PDF from the browser. A report cannot restore a shift. |
| Finish on a shared device | Use **Delete saved shift** to remove the local snapshot. Close the tab and manage any downloaded files separately. |

Review happens locally. Explicit saves use this browser's IndexedDB storage, which can be cleared or unavailable in private browsing. Keep a backup before moving the HTML file or clearing browser data. Treat backups and reports as sensitive because they retain transaction identifiers.

## Architecture and data storage

| Layer | Implementation |
|---|---|
| Interface | React 19, TypeScript, custom CSS with Tailwind CSS 4, Radix Dialog, Recharts, Lucide icons and bundled Inter typography |
| Import and matching | Zod, local CSV parser, ShopLedger JSON adapter and a deterministic JavaScript engine using integer paise |
| Persistence | React state for the active session. Dexie manages IndexedDB database `tillmatch-local-v2` and the `snapshots` store for explicit saves. |
| Recovery | Web Crypto computes a SHA-256 ID from normalized records. Restore validates the backup and replays receipt ownership. The fingerprint identifies the batch and provides no encryption. |
| Delivery | Vite 7 and vite-plugin-singlefile build one offline HTML file. GitHub Pages serves the same HTML with a web manifest, icons and service worker. GitHub Releases hosts the download. |
| Verification | Node test runner, tsx, Vitest, TypeScript, Playwright Core, axe-core and GitHub Actions |

The [workspace](src/workspace.ts) saves the shift label, normalized ledger and bank rows, decisions and timestamps. These stay in the current browser profile and origin. There is no cloud database, cross-device sync, bank connection, runtime AI call or automatic server backup. Use the portable backup to move a review. The [service worker](release/sw.js) caches the public interface separately from saved shifts.

## Import files

Choose **Import files**. Select a ShopLedger JSON export and a UTF-8 bank CSV for the same period. Check the proposed headers, map any unfamiliar ones and inspect the preview before selecting **Load files**. A rejected import preserves the active shift.

Try the smaller [sample ledger](examples/ledger.json) and [bank credits](examples/credits.csv). This pair has seven eligible entries. Confirming `O-305` changes ₹2,890 to ₹3,210.

The ledger reads `orders` with `id`, `date`, `total` and `paymentMode` of `upi`. Completed orders qualify, including records without a status under the starter's convention. The optional `settlements` array uses `id`, `date`, `amount` and `mode` of `upi`. A khata sale creates a debt. Only its UPI repayment counts as money received.

| Bank field | Example | Meaning |
|---|---|---|
| date | 2026-12-06 | Transaction date in YYYY-MM-DD or DD/MM/YYYY format |
| amount | 640.00 | Positive INR amount with up to two decimal places. Quote values containing commas. |
| receipt | UPI-8101 | Unique movement ID |
| ledger_ref | O-301 | Optional order ID prefixed with O- or settlement ID prefixed with S- |
| kind | credit | Defaults to credit. Use refund or reversal for a deduction. |
| original | UPI-8101 | Required for a refund or reversal. Identifies the original credit. |

**Limits.** Each file can be up to 10 MB with up to 10,000 eligible ledger entries and 10,000 bank movements. Use one record per line. A single unadjusted credit with an exact reference, date and amount can match automatically. An operator can combine receipts for one entry, including deposits up to seven days after the ledger date. A receipt cannot cover multiple entries, exceed the balance or override a conflicting reference. Bulk payouts and processing fees need separate reconciliation. Tillmatch has no bank connection and moves no money.

## Develop and verify

The React and TypeScript interface uses Vite, Recharts, Radix Dialog, Zod and Dexie. The [matching engine](src/match.js) exposes `reconcileShift(ledger, bank, approvals)` and `canApply(row, credit)`. The [workspace](src/workspace.ts) turns the decision history into approvals, a map from ledger IDs to receipt ID arrays. Browser and test code run the same rules.

Use Node.js 22.12+ and npm. Set `CHROME_PATH` if Chrome is outside the default Windows or Linux location. Run `npm run dev` for the development server.

```sh
npm ci --ignore-scripts
npm run check
npm test
npm run build
npm run test:browser
node scripts/check-shell.cjs
node scripts/benchmark.cjs
```

The [build script](scripts/build.cjs) packages the app into [release/Tillmatch.html](release/Tillmatch.html). The default browser run exercises that file offline. For the extended browser matrix and checks against the public deployment, run the following with network access.

```sh
node node_modules/playwright-core/cli.js install firefox webkit
npm run test:browser -- --all
node scripts/browser-check.cjs --url https://eswaryeluri-13.github.io/Tillmatch/
node scripts/check-shell.cjs https://eswaryeluri-13.github.io/Tillmatch/
node scripts/check-public.cjs
node scripts/check-docs.cjs
```

## Project boundary

Tillmatch is the original one-month project. Its input adapter follows the public ShopLedger data model. The **ShopLedger workshop** link in Tillmatch opens a separate interactive demonstration of the three workshop tickets.

On desktop, choose **ShopLedger workshop** near the bottom of the sidebar. On a phone, open the top-left menu first. The demo uses synthetic records in memory and resets on refresh. The original Node.js and Express server uses a JSON file and runs in a disposable copy for verification.

| Workshop demo | What to try |
|---|---|
| [Invoice & GST](https://eswaryeluri-13.github.io/Tillmatch/workshop/#invoice) | Compare printed totals with checkout across tax slabs and coupons. |
| [History & khata](https://eswaryeluri-13.github.io/Tillmatch/workshop/#khata) | Filter January 2022 and record a ₹500 repayment. |
| [Stock & cancellation](https://eswaryeluri-13.github.io/Tillmatch/workshop/#stock) | Sell the last available unit and cancel without consuming reserved stock. |

The [workshop evidence](docs/workshop/README.md) includes the combined source patch and screenshots. The [checkpoint replay](docs/workshop/CHECKPOINTS.md) and [workshop CI runs](https://github.com/eswaryeluri-13/Tillmatch/actions/workflows/workshop.yml) show how to verify the original and fixed ShopLedger code independently of the demo.

The [ShopLedger fork](https://github.com/eswaryeluri-13/ShopLedger) keeps the original application on `main`. Open [the fixed branch](https://github.com/eswaryeluri-13/ShopLedger/tree/fix/shop) to run it, or inspect [the open pull request](https://github.com/eswaryeluri-13/ShopLedger/pull/1) and [checkpoint screenshots](https://github.com/eswaryeluri-13/ShopLedger/blob/fix/shop/docs/REVIEW.md).
