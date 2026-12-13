// Run against an unpatched extraction. Only the generated sandbox is changed.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const {createHash} = require('node:crypto');
const {spawnSync} = require('node:child_process');

if (process.argv.length !== 3) throw Error('Usage: node replay.cjs /path/to/unpatched-shopledger');
const source = path.resolve(process.argv[2]);
const patch = path.join(__dirname, 'all-three-tickets.patch');
const expectedFailures = [
  'mixed slabs',
  'coupon before tax',
  'discount cap',
  'order history crosses month and year boundaries in both date formats',
  'numeric and text payments update balance and receipt consistently',
  'invalid settlements preserve ledger and receipt sequence',
  'last sellable unit can be sold while reserved stock stays unavailable',
  'cancelling a sale restores physical stock exactly once and preserves the hold'
];

function fingerprint(dir) {
  const sha = file => createHash('sha256').update(fs.readFileSync(path.join(dir, file))).digest('hex');
  return {
    database: sha('data/db.json'),
    lockfile: fs.existsSync(path.join(dir, 'package-lock.json')) ? sha('package-lock.json') : 'absent'
  };
}

function run(cwd, command, args, expectedStatus = 0) {
  const result = spawnSync(command, args, {cwd, encoding: 'utf8', timeout: 30000});
  if (result.error) throw result.error;
  assert.equal(result.status, expectedStatus, result.stdout + result.stderr);
  return result.stdout;
}

function test(dir, title, expectedPasses, failures = []) {
  const tap = run(dir, process.execPath, ['--test', '--test-reporter=tap'], failures.length ? 1 : 0);
  const failed = Array.from(tap.matchAll(/^not ok \d+ - (.+)$/gm), match => match[1]);
  const passed = Array.from(tap.matchAll(/^ok \d+ - (.+)$/gm), match => match[1]);
  assert.deepEqual(failed.sort(), [...failures].sort(), tap);
  assert.equal(passed.length, expectedPasses, tap);
  if (failures.length) {
    assert.equal((tap.match(/ERR_ASSERTION/g) || []).length, failures.length, tap);
    assert.deepEqual(passed, ['all 18 percent']);
  }
  console.log(title);
  console.log(tap.split(/\r?\n/).filter(line => /^(?:not ok|ok|# pass|# fail) /.test(line)).join('\n'));
}

const before = fingerprint(source);
console.log('Before', before);
const scratch = fs.mkdtempSync(path.join(os.tmpdir(), 'shopledger-checkpoint-'));
try {
  // No database, dependencies or server code are available to the in-memory suites.
  for (const name of ['lib', 'config.js']) {
    fs.cpSync(path.join(source, name), path.join(scratch, name), {recursive: true});
  }
  const testDir = path.join(scratch, 'test');
  fs.mkdirSync(testDir);
  const tickets = ['invoice', 'orders-ledger', 'inventory'];
  for (const ticket of tickets) {
    fs.copyFileSync(path.join(__dirname, 'checkpoints', ticket + '.cjs'), path.join(testDir, ticket + '.test.js'));
  }
  test(scratch, 'Characterization on the original modules', 10);
  // Swap suites at the same three paths. Both sets remain available in the repository.
  for (const ticket of tickets) fs.unlinkSync(path.join(testDir, ticket + '.test.js'));
  run(scratch, 'git', ['apply', '--include=test/*', patch]);
  test(scratch, 'Acceptance on the original modules', 1, expectedFailures);
  run(scratch, 'git', ['apply', '--include=lib/*', patch]);
  test(scratch, 'Acceptance after the scoped fixes', 9);
} finally {
  if (path.dirname(scratch) === path.resolve(os.tmpdir()) && path.basename(scratch).startsWith('shopledger-checkpoint-')) {
    fs.rmSync(scratch, {recursive: true, force: true});
  }
  const after = fingerprint(source);
  assert.deepEqual(after, before);
  console.log('After', after);
}
