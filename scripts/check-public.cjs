const assert = require('node:assert/strict');
const {createHash} = require('node:crypto');

const demo = 'https://eswaryeluri-13.github.io/Tillmatch/';
// A previously cached redirect can still point to the prior tag after a release.
// Resolve "latest" afresh, without pinning the version that this check should discover.
const download = 'https://github.com/eswaryeluri-13/Tillmatch/releases/latest/download/Tillmatch.html?check=' + Date.now();

async function getDigest(url) {
  const response = await fetch(url, {signal: AbortSignal.timeout(30000)});
  assert.equal(response.status, 200, 'Download failed for ' + url);
  const bytes = Buffer.from(await response.arrayBuffer());
  assert(bytes.includes('<title>Tillmatch · Receipt reconciliation</title>'), 'Expected Tillmatch HTML at ' + url);
  return createHash('sha256').update(bytes).digest('hex');
}

Promise.all([getDigest(demo), getDigest(download)]).then(([hosted, release]) => {
  assert.equal(hosted, release, 'Published HTML differs from the release asset');
  console.log('Verified public demo and release SHA-256:', hosted);
}).catch(error => {console.error(error.message); process.exitCode = 1;});
