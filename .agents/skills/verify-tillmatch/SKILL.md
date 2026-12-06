---
name: verify-tillmatch
description: Verify a Tillmatch release candidate, its offline review flow, and the published demo before handing the links to a reviewer. Use for Tillmatch release or submission readiness checks.
---

# Verify a Tillmatch release

Work from the repository root. Run `npm ci --ignore-scripts`, `npm test`, `npm run build`, and `git diff --exit-code -- release/Tillmatch.html`. Run `npm run test:browser` with a local Chrome installation. The browser check exercises the actual offline HTML with synthetic records.

For public availability, run `node scripts/check-public.cjs`. This verifies agreement between the deployed demo and the latest downloadable release. If a release candidate differs from the last published version, report the two checks separately.

Record the tested commit, test results, public addresses, and any failure. Verify all three workshop tickets independently by applying `docs/workshop/all-three-tickets.patch` once to a fresh starter and running `node --test` there.
