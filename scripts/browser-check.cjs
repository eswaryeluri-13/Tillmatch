const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium, firefox, webkit } = require('playwright-core');

const root = path.resolve(__dirname, '..');
const args = process.argv.slice(2);
const urlIndex = args.indexOf('--url');
const target = urlIndex < 0 ? pathToFileURL(path.join(root, 'release/Tillmatch.html')) : new URL(args[urlIndex + 1]);
const engines = args.includes('--all') ? [chromium, firefox, webkit] : [chromium];
const chrome = process.env.CHROME_PATH || (process.platform === 'win32'
  ? 'C:/Program Files/Google/Chrome/Application/chrome.exe' : '/usr/bin/google-chrome');
const examples = file => path.join(root, 'examples', file);
const button = (page, name) => page.getByRole('button', { name: name === 'Match desk' ? /^Match desk(?:\s*\d+)?$/ : name, exact: true });
const click = (page, name) => button(page, name).click();
const row = (report, id) => report.rows.find(item => item.id === id);

async function getFile(page, action) {
  const [download] = await Promise.all([page.waitForEvent('download'), action()]);
  return fs.readFile(await download.path(), 'utf8');
}

async function exportFile(page, name) {
  await click(page, 'Export report');
  return getFile(page, () => page.getByText(name, {exact: true}).click());
}

async function getReport(page) {
  return JSON.parse(await exportFile(page, 'JSON report'));
}

async function accessibility(page) {
  if (!await page.evaluate(() => Boolean(window.axe))) {
    await page.addScriptTag({path: require.resolve('axe-core/axe.min.js')});
  }
  const issues = await page.evaluate(async () => {
    const results = await window.axe.run(document, {
      runOnly: {type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']}
    });
    return results.violations.filter(item => ['serious', 'critical'].includes(item.impact))
      .map(item => ({rule: item.id, examples: item.nodes.slice(0, 4).map(node => [node.target, node.failureSummary])}));
  });
  assert.deepEqual(issues, [], 'Serious or critical axe violations: ' + JSON.stringify(issues));
}

async function fitsViewport(page) {
  // Let ResizeObserver deliver the new chart width before checking the layout.
  await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))));
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  if (overflow > 1) console.log(await page.evaluate(() => Array.from(document.querySelectorAll('body *')).filter(e => e.getBoundingClientRect().right > innerWidth).slice(0,10).map(e => e.outerHTML.slice(0,120))));
  assert(overflow <= 1, 'Page overflows the viewport by ' + overflow + 'px');
}

async function openEntry(page, id) {
  await page.getByLabel('Find a record', {exact: true}).fill(id);
  await click(page, id);
  await page.getByRole('dialog').waitFor();
}

async function approve(page, receipts, action = 'Confirm match') {
  const dialog = page.getByRole('dialog');
  for (const name of receipts) await dialog.getByRole('checkbox', {name, exact: true}).check();
  await click(dialog, action);
  await dialog.waitFor({state: 'hidden'});
}

async function verify(browserType) {
  const browser = await browserType.launch({
    headless: true,
    executablePath: browserType === chromium ? chrome : undefined
  });
  const name = browserType.name();
  let completed = 0;
  async function scenario(title, run) {
    try {
      await run();
      completed++;
      console.log(name + ' ✓ ' + title);
    } catch (error) {
      throw new Error(name + ' failed at ' + title, {cause: error});
    }
  }
  try {
    // A fresh browser profile isolates each run from the participant's real saved shifts.
    const page = await browser.newPage({
      viewport: {width: 1360, height: 900}, offline: target.protocol === 'file:', reducedMotion: 'reduce'
    });
    page.setDefaultTimeout(8000);
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('dialog', dialog => dialog.accept());
    const dialog = page.getByRole('dialog');
    const search = page.getByLabel('Find a record', {exact: true});
    const matched = page.locator('#matched');
    const overviewAmount = async value => {
      await click(page, 'Overview');
      await matched.waitFor();
      assert.equal(Number((await matched.innerText()).replace(/[₹,\s]/g, '')), value);
    };

    await scenario('open the release, inspect the baseline and workshop link', async () => {
      await page.goto(target.href, {waitUntil: 'load', timeout: 30000});
      await matched.waitFor();
      const link = page.getByRole('link', {name: /ShopLedger workshop/});
      assert.equal(await link.getAttribute('href'), 'https://eswaryeluri-13.github.io/Tillmatch/workshop/#invoice');
      assert.match(await page.locator('#shiftRatio').innerText(), /19.*29/);
      await overviewAmount(32500);
      if (process.env.TILLMATCH_SCREENSHOT && browserType === chromium) {
        await page.screenshot({path: process.env.TILLMATCH_SCREENSHOT, fullPage: true, animations:'disabled'});
      }
    });
    await scenario('check the overview with axe', () => accessibility(page));
    await scenario('inspect the exported baseline and all six review cases', async () => {
      const report = await getReport(page);
      assert.equal(report.matched, 3250000);
      assert.equal(report.complete, false);
      assert.equal(report.rows.length, 29);
      for (const [id, status] of Object.entries({
        'O-302':'ambiguous', 'O-305':'suggested', 'O-401':'split',
        'O-402':'duplicate', 'O-403':'missing', 'O-304':'partial'
      })) assert.equal(row(report, id).status, status, id);
    });
    await scenario('find both competing sales through the same bank receipt', async () => {
      await click(page, 'View all');
      await search.fill('upi-8102');
      await button(page, 'O-302').waitFor();
      await button(page, 'O-303').waitFor();
      assert.equal(await button(page, 'O-305').count(), 0);
    });
    await scenario('empty search clears the previous results', async () => {
      await search.fill('no-such-record-123456');
      await button(page, 'O-302').waitFor({state:'hidden'});
      assert.equal(await button(page, 'O-303').count(), 0);
    });
    await scenario('confirm a suggested receipt and verify the increase', async () => {
      await openEntry(page, 'O-305');
      await approve(page, ['UPI-8105']);
      await overviewAmount(32820);
      const report = await getReport(page);
      assert.deepEqual(row(report, 'O-305').receipts, ['UPI-8105']);
      assert.equal(report.complete, false);
    });
    await scenario('undo from reconciled entries and release the receipt', async () => {
      await click(page, 'Match desk');
      await click(page, 'Reconciled');
      await openEntry(page, 'O-305');
      await click(dialog, 'Undo confirmation');
      await dialog.waitFor({state:'hidden'});
      await overviewAmount(32500);
      assert.equal(row(await getReport(page), 'O-305').status, 'suggested');
    });
    await scenario('combine two bank credits for one sale', async () => {
      await click(page, 'Match desk');
      await click(page, 'Needs review');
      await openEntry(page, 'O-401');
      await approve(page, ['UPI-8401','UPI-8402']);
      await overviewAmount(33400);
      assert.deepEqual(row(await getReport(page), 'O-401').receipts, ['UPI-8401','UPI-8402']);
    });
    await scenario('keep the ₹1 shortfall visible after applying ₹179', async () => {
      await click(page, 'Match desk');
      await openEntry(page, 'O-304');
      await approve(page, ['UPI-8104'], 'Apply partial payment');
      await overviewAmount(33400);
      const item = row(await getReport(page), 'O-304');
      assert.equal(item.applied, 17900);
      assert.equal(item.remaining, 100);
      assert.equal(item.status, 'partial');
    });
    await scenario('export spreadsheet-compatible amounts and decisions', async () => {
      const csv = await exportFile(page, 'CSV report');
      assert.match(csv, /"remaining_inr"/);
      assert.match(csv, /"O-304".*"179\.00","1\.00".*UPI-8104/);
    });
    let backup;
    await scenario('download a portable backup with decision history', async () => {
      await click(page, 'Saved shifts');
      backup = await getFile(page, () => click(page, 'Download backup'));
      const saved = JSON.parse(backup);
      assert.equal(saved.version, 2);
      assert.equal(saved.history.length, 4);
      assert.equal(saved.history.at(-1).id, 'O-304');
    });
    await scenario('save this shift locally and reopen after reload', async () => {
      await click(page, 'Save shift');
      await button(page, 'Open saved shift').waitFor();
      await page.reload({waitUntil:'load', timeout:30000});
      await click(page, 'Saved shifts');
      await click(page, 'Open saved shift');
      await overviewAmount(33400);
      assert.equal(row(await getReport(page), 'O-304').remaining, 100);
    });
    await scenario('remove the saved snapshot', async () => {
      await click(page, 'Saved shifts');
      await click(page, 'Delete saved shift');
      await button(page, 'Open saved shift').waitFor({state:'hidden'});
    });
    await scenario('reject a malformed CSV without changing the active review', async () => {
      await overviewAmount(33400);
      await click(page, 'Import files');
      await page.locator('#ledgerFile').setInputFiles(examples('ledger.json'));
      await page.locator('#bankFile').setInputFiles({
        name:'bad.csv', mimeType:'text/csv', buffer:Buffer.from('bad header')
      });
      await dialog.getByRole('alert').filter({hasText:'CSV header'}).waitFor();
      assert(await button(dialog, 'Load files').isDisabled());
      await page.keyboard.press('Escape');
      await dialog.waitFor({state:'hidden'});
      await overviewAmount(33400);
    });
    await scenario('map an unfamiliar column and preview valid bank entries', async () => {
      await click(page, 'Import files');
      await page.locator('#ledgerFile').setInputFiles(examples('ledger.json'));
      const custom = (await fs.readFile(examples('credits.csv'),'utf8')).replace('receipt,','Custom ID,');
      await page.locator('#bankFile').setInputFiles({
        name:'statement.csv', mimeType:'text/csv', buffer:Buffer.from(custom)
      });
      await dialog.getByRole('alert').filter({hasText:'Select the date'}).waitFor();
      await dialog.getByRole('combobox', {name:'Receipt ID', exact:true}).selectOption({label:'Custom ID'});
      await dialog.getByRole('table').getByText('UPI-8101').waitFor();
      await accessibility(page);
      await click(dialog, 'Load files');
      await dialog.waitFor({state:'hidden'});
      await overviewAmount(2890);
    });
    await scenario('reconcile a newly imported shift', async () => {
      await click(page, 'Match desk');
      await click(page, 'Needs review');
      await openEntry(page, 'O-305');
      await approve(page, ['UPI-8105']);
      await overviewAmount(3210);
      const report = await getReport(page);
      assert.equal(report.rows.length, 7);
      assert.equal(report.matched, 321000);
    });
    await scenario('restore the original backup over a different shift', async () => {
      await click(page, 'Saved shifts');
      await page.getByLabel('Restore backup', {exact:true}).setInputFiles({
        name:'Tillmatch-backup.json', mimeType:'application/json', buffer:Buffer.from(backup)
      });
      await page.waitForFunction(() => document.querySelector('#matched')?.textContent.includes('33,400'));
      assert.equal(row(await getReport(page), 'O-304').remaining, 100);
    });
    await scenario('switch the dashboard language and return to English', async () => {
      await click(page, 'हिन्दी');
      await button(page, 'English').waitFor();
      assert.match(await page.locator('body').innerText(), /[\u0900-\u097f]{3}/);
      await click(page, 'English');
      await overviewAmount(33400);
    });
    for (const width of [768, 375, 320]) {
      await scenario('fit dashboard and file picker at ' + width + 'px', async () => {
        await page.setViewportSize({width, height:812});
        await fitsViewport(page);
        await click(page, 'Import files');
        await dialog.waitFor();
        await fitsViewport(page);
        await click(dialog, 'Cancel');
        await dialog.waitFor({state:'hidden'});
      });
    }
    assert.deepEqual(errors, [], 'Uncaught browser errors: ' + errors.join('\n'));
    console.log(name + ' passed ' + completed + ' browser scenarios.');
  } finally {
    await browser.close();
  }
}

(async () => {
  for (const engine of engines) await verify(engine);
})().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
