---
name: verify-tillmatch
description: Verify a Tillmatch release candidate, its offline review flow, and the published demo before handing the links to a reviewer. Use for Tillmatch release or submission readiness checks.
---

# Verify a Tillmatch release

From the repository root, use Node 22.12+ and Chrome. Supply `CHROME_PATH` when needed. Run these commands in order.

```sh
npm ci --ignore-scripts
npm run check
npm test
node scripts/benchmark.cjs
npm run build
git diff --exit-code -- release/Tillmatch.html
npm run test:browser
node scripts/check-shell.cjs
node scripts/check-docs.cjs
```

For an extended run, install the Playwright Firefox and WebKit binaries and run `npm run test:browser -- --all`. Use synthetic data and a clean browser profile.

1. **Screenshots.** When interface evidence changes, run `node scripts/capture-docs.cjs /path/to/unmodified-shopledger` before patching. Inspect the outputs. The original renderer provides the before invoice. Preserve the genuine historical selector image.
2. **ShopLedger.** Follow [the replay steps](../../../docs/workshop/CHECKPOINTS.md). Record original behavior, expected failures, corrected tests, HTTP results, database hash and lockfile state. Apply the combined patch once to a fresh disposable copy. Run `node --test` there. Rebuild the desk and compare the tracked HTML.
3. **Deployment.** Run `node scripts/check-public.cjs` to compare the hosted HTML and the latest release. Compare both to the candidate's own SHA-256. Report discrepancies separately. Run the following after deployment.

```sh
node scripts/browser-check.cjs --url https://eswaryeluri-13.github.io/Tillmatch/
node scripts/check-shell.cjs https://eswaryeluri-13.github.io/Tillmatch/
node workshop/check-browser.cjs https://eswaryeluri-13.github.io/Tillmatch/workshop/
```

Record the tested commit, actual results, public links, skipped steps and any failures. Verification requires no form submissions or external review requests.
