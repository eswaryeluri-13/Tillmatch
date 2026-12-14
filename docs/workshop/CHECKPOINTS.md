# ShopLedger checkpoint replay

**14 December 2026** · [Public fork and test history](https://github.com/eswaryeluri-13/ShopLedger/tree/fix/shop) · [Screenshot of the read-only response](https://github.com/eswaryeluri-13/ShopLedger/blob/fix/shop/docs/evidence/CP1-read-only.png) · [Review and reproductions](https://github.com/eswaryeluri-13/ShopLedger/blob/fix/shop/docs/REVIEW.md)

This replay covers the nine original acceptance cases. The fork adds three more named tests and a separate script for invoice boundaries, stock combinations, leap-year filters and repeated one-paise payments. Its updated CP1 image shows the verbatim follow-up Codex explanation on GitHub. The required folder name and read-only label are visible.

On 12 December 2026, Codex replayed the [workshop checkpoints](https://codex-workshop-jayan.radiantbuffalo1.chatgpt.site/) on fresh copies of the workshop ZIP. The fixes already existed at replay time. This page records what a reviewer can reproduce from the [original source](https://github.com/JayanGupta/ShopLedger/tree/68c85a9e1cb97c470b4bfd9d1a3f99488cec8639), including the behaviour that the first pass left undocumented.

| Stage | Invoice | History and khata | Stock | Total |
|---|---:|---:|---:|---:|
| Original behaviour pinned | 5 pass | 3 pass | 2 pass | **10 pass** |
| Correct behaviour expected on original modules | 1 pass, 3 fail | 3 fail | 2 fail | **1 pass, 8 fail** |
| Same expectations on fixed modules | 4 pass | 3 pass | 2 pass | **9 pass** |

## Checkpoint coverage by ticket

A fresh replay on 13 December 2026 confirmed the table above. The [current workshop deck](https://codex-workshop-jayan.radiantbuffalo1.chatgpt.site/) groups the tasks into **Understand & map** and **Test & fix**. The first step uses the [module map and order trace](#understand-and-map), [architecture diagram](architecture.svg) and the ShopLedger instructions included in the [combined patch](all-three-tickets.patch). The second step is reproducible below.

| Ticket | Production changes in the patch | Acceptance file | Current browser result |
|---|---|---|---|
| [Invoice and GST](#1--invoice-and-gst) | `lib/invoice.js` | `test/invoice.test.js` | [Zero invoice difference](invoice-desk.png) |
| [History and khata](#2--order-history-and-khata) | `lib/orders.js` listing, `lib/dates.js`, `lib/ledger.js` | `test/orders-ledger.test.js` | [January results and ₹732.01 due](january-orders.png) |
| [Inventory](#3--inventory-and-cancellation) | `lib/inventory.js` | `test/inventory.test.js` | [Sale](reserved-after-sale.png) and [cancellation](reserved-after-cancel.png) |

The recheck reproduced the original failures through Express, applied the patch once, passed all nine tests, verified the corrected routes and rebuilt the workshop HTML byte for byte. The database digest and lockfile state matched the recorded values. The [tagged run](https://github.com/eswaryeluri-13/Tillmatch/actions/runs/49071515107) supplies independent logs.

## Reproduce from the unmodified starter

Use Node 22+, Git and a fresh extraction. From the Tillmatch repository, run the first command with the path to that extraction. The replay needs no installed packages and writes only to its own temporary directory.

```sh
node docs/workshop/replay.cjs /path/to/fresh-shopledger
```

[The runner](replay.cjs) copies only the starter libraries and configuration into the scratch directory. It installs the three test sources at `test/invoice.test.js`, `test/orders-ledger.test.js` and `test/inventory.test.js`. Each uses `node:test`, strict assertions and in-memory fixtures. It then switches to the acceptance tests from the [combined patch](all-three-tickets.patch), requires the exact eight named assertion failures and the passing control, applies only library fixes, and requires all nine tests to pass. A syntax or module-loading error fails the replay.

To refresh the [gallery](README.md#current-browser-evidence), first install the locked Tillmatch dependencies, then run `node scripts/capture-docs.cjs /path/to/fresh-shopledger` from Tillmatch before applying any starter patch. The script uses only synthetic invoice items. The original renderer is required for the comparison.

For the HTTP checks, work in a **disposable extraction**. Start with a fresh folder, excluding any existing `node_modules`. These are the same steps used by [continuous verification](../../.github/workflows/workshop.yml).

```sh
cd /path/to/fresh-shopledger
npm install --ignore-scripts --no-package-lock --no-audit --no-fund
node /path/to/Tillmatch/docs/workshop/verify-routes.cjs --original .
git apply --check /path/to/Tillmatch/docs/workshop/all-three-tickets.patch
git apply /path/to/Tillmatch/docs/workshop/all-three-tickets.patch
node --test
node /path/to/Tillmatch/docs/workshop/verify-routes.cjs .
```

[The HTTP verifier](verify-routes.cjs) starts Express on an available loopback port, sends requests to a temporary copy of the records, and closes the server in a finally block. Its two runs use independent databases. [Inspect workflow logs](https://github.com/eswaryeluri-13/Tillmatch/actions/workflows/workshop.yml) for the individual test names.

## Understand and map

**I am sure** — ShopLedger is a small point-of-sale system for cash, UPI and khata purchases. It tracks inventory and repayments. The GST report compares saved checkout figures with the figures computed at print time.

| Module | I am sure, from source |
|---|---|
| `server.js` | Serves the UI, mounts four Express routers under `/api`, and prints invoices at `/orders/:id/invoice`. |
| `config.js` | Supplies HSN rates, coupon conditions, defaults and shop details. |
| `routes/` | Products exposes stock and coupons, orders handles purchases and cancellation, customers handles settlement, and reports supplies previews and GST reconciliation. |
| `lib/` | Pricing, tax and coupons calculate the bill. Orders, dates, inventory, ledger, invoice and reports handle the business rules. Store reads and writes the records. |
| `public/` | Browser JavaScript collects cart lines, ISO date bounds and settlement input, then calls the routes. |
| `data/db.json` | Stores products, orders, customers, settlements, counters and audit entries. |

**I am sure** — The [diagram](architecture.svg) labels all four routers and ten library files. Its four checkout steps and three colour-coded paths use the filenames checked against the ZIP. The standalone SVG is 1200 × 790, uses system fonts at 14 px or larger, and includes a legend. The patch places it at `docs/architecture.svg` and adds `AGENTS.md` with run commands, ticket boundaries and data-preservation rules.

### Order trace verified in source

1. **I am sure** — `public/js/app.js` posts the cart to `/api/orders`. In `routes/orders.js`, `store.read` loads a snapshot and `inventory.find` resolves the product. The saved fields are `id, sku, name, hsn, price, qty`.
2. **I am sure** — `inventory.check` checks sellable quantities. The handler calls `pricing.subtotal`, `coupons.normalizeCode` and, for a supplied coupon, `coupons.validate`.
3. **I am sure** — `pricing.computeTotals` allocates the capped discount, uses `tax.getRateForItem` on each line and splits GST with `tax.splitCgstSgst`. Khata purchases also call `ledger.chargeOrderToKhata`.
4. **I am sure** — `inventory.reserve` deducts physical stock. `orders.add` stores the items and totals. `store.appendAudit` records the event and `store.write` saves that snapshot.

### Risks and open questions

**I am sure** — The ZIP declares Express and body-parser version ranges and omits a lockfile. The store rewrites a single JSON file. The order route defaults a zero or negative parsed quantity to one before calling inventory. The scoped library tests check zero directly. Route-level quantity coercion remains outside the allowed production files.

**I suspect** — Dependency resolution could drift between installations. Multiple processes writing one file could overwrite each other's work. A future tax-rate change could affect a historical reprint because the original lines omit rate history.

1. Which tax schedule should apply when a customer requests a reprint after a rate change?
2. Should an overpayment create a customer credit or be rejected?
3. Should checkout reject a zero quantity before the route converts it to one?

## Test and fix

Every original test title starts with `CURRENT BEHAVIOUR:`. The tables use the remainder of each title. The final acceptance suites replace the deliberately incorrect expectations, retaining the valid controls. The replay keeps the original assertions available for reviewers.

### 1 · Invoice and GST

[Original tests](checkpoints/invoice.cjs) · [Live invoice](https://eswaryeluri-13.github.io/Tillmatch/workshop/#invoice)

| Test name | What it pins | Looks wrong? |
|---|---|---|
| 1001 mixed slabs | Printed ₹719.80 against ₹676.90 billed | Yes |
| 5% and 12% without coupon | ₹236 printed on a ₹217 sale | Yes |
| 1002 SAVE10 | ₹1,083.24 printed with ₹183.60 tax against ₹963.90 billed | Yes |
| 1004 capped SAVE10 | ₹264.32 discount on the original print, above the ₹150 cap | Yes |
| 1008 control | Both calculators produce ₹590 | No |

**I am sure** — The ZIP's #1001 uses HSN 0902 and 0713 at 18% and 5%. A separate basket covers the slide's 5% and 12% example. The original `invoice.computeInvoiceFigures` defaulted to 18% on these stored lines and calculated a discount after tax. Only `lib/invoice.js` changed for this ticket. It now consumes `pricing.computeTotals`. The acceptance tests compare line taxes, split GST, discount, subtotal and total. The Express audit went from seven mismatches to zero across eight orders. The combined sale exercises 5% and 12% together.

### 2 · Order history and khata

[Original tests](checkpoints/orders-ledger.cjs) · [Live history and account](https://eswaryeluri-13.github.io/Tillmatch/workshop/#khata)

| Test name | What it pins | Looks wrong? |
|---|---|---|
| history and bounds | January, December, March in that order. January's filter returns all three. The ISO key becomes day-first text. | Yes |
| numeric and text settlements | Numeric 500 leaves ₹732.01. Text 500 produces −₹1,198,067.99. | Yes for text |
| zero, negative and nonnumeric amounts | Zero and negative rejected. Text abc succeeds and produces a nonnumeric balance. | Yes for abc |

**I am sure** — `lib/orders.js` changed only in `list`. It sorts the chronological keys supplied by `lib/dates.js`, which also preserves fiscal-year interpretation. `routes/customers.js` passes the request amount into `lib/ledger.js`. Conversion and validation occur in `recordSettlement` before any mutation. The same payment now produces ₹1,700 settled and ₹732.01 due for either input type. Rejections preserve the receipt counter. In Express the original January filter included #1001 from December. The fixed result is #1004, #1003 and #1002.

### 3 · Inventory and cancellation

[Original tests](checkpoints/inventory.cjs) · [Live stock desk](https://eswaryeluri-13.github.io/Tillmatch/workshop/#stock)

| Test name | What it pins | Looks wrong? |
|---|---|---|
| last unit, excess and zero | With one available, quantities 1, 2, 0 return false, false, true for both stock fixtures. | Yes for 1 and 0 |
| reserve and cancel a pending order | Physical/reserved counts move from 4/3 to 3/3 and stay 3/3 after cancellation. | Yes |

**I am sure** — The saved line uses `id`. The old release path looked for `productId` and reduced reserved units. Only `lib/inventory.js` changed for this ticket. It checks the aggregate requested quantity and restores physical stock using the saved line ID with a legacy fallback. The existing `orders.cancel` guard rejects a second reversal. Both last-unit purchases originally returned HTTP 409. Both now succeed. The HTTP check compares every product around #1007 and retries cancellation to ensure quantities stay correct.

## Review and integrity

The review traced the changed methods to their callers, checked duplicate product lines, date boundaries and invalid payments, and replayed a mixed-GST credit sale after a payment. Its cancellation returned the account to ₹732.01, restored both products and preserved the payment receipt. No starter dependency was added. The earlier invoice-only record in the patch describes its own four original examples. This replay adds the separate 5% and 12% case.

| Checked item | Before and after the replay |
|---|---|
| Workshop ZIP SHA-256 | `d309925a94b6428479062540d1ed04fddfb2a15c9a21fbf84da82096c7229f11` |
| Original and patched starter database SHA-256 | `5eb8a81a552ca87e4d0a1a5c78ae0312af93e45cb70f490470a761460c141b09` |
| Starter package-lock.json | Absent at both checks |
