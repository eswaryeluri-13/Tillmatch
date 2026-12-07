const assert = require('node:assert/strict');
const path = require('node:path');
const {pathToFileURL} = require('node:url');
const {chromium} = require('playwright-core');
const target = process.argv[2] || pathToFileURL(path.resolve(__dirname, '../release/workshop/index.html')).href;

async function run() {
  const executablePath = process.env.CHROME_PATH || (process.platform === 'win32'
    ? 'C:/Program Files/Google/Chrome/Application/chrome.exe' : '/usr/bin/google-chrome');
  const browser = await chromium.launch({executablePath, headless: true});
  try {
    const page = await browser.newPage({viewport: {width: 1200, height: 860}});
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.goto(target + '#invoice');
    const expectText = async (id, expected) => assert.equal(await page.locator('#' + id).innerText(), expected);
    await expectText('invoice-total', '₹963.90');
    await expectText('difference', '₹0.00');
    await page.getByLabel('Sample invoice').selectOption('1004');
    await expectText('invoice-total', '₹2,194.50');
    assert.match(await page.locator('#tax-note').innerText(), /Discount ₹150\.00/);
    const printed = page.waitForEvent('popup');
    await page.getByRole('button', {name: 'Open printable invoice'}).click();
    const popup = await printed;
    await popup.getByText('INV-1004', {exact: true}).waitFor();
    assert.match(await popup.locator('tr.grand').innerText(), /2194\.50/);
    await popup.close();

    async function nav(name) {
      await page.getByRole('link', {name, exact: true}).click();
      await page.getByRole('heading', {name, exact: true}).waitFor();
    }
    await nav('History & khata');
    await page.getByLabel('From', {exact: true}).fill('2022-01-01');
    await page.getByLabel('To', {exact: true}).fill('2022-01-31');
    await page.getByRole('button', {name: 'Apply dates'}).click();
    assert.deepEqual(await page.locator('#history tr td:first-child').allTextContents(), ['#1004', '#1003', '#1002']);
    await page.getByRole('button', {name: 'Record payment'}).click();
    await expectText('balance', '₹732.01');
    assert.match(await page.locator('#receipt').innerText(), /Receipt #501/);
    await nav('Stock & cancellation');
    await page.getByLabel('Quantity').fill('2');
    await page.getByRole('button', {name: 'Place order'}).click();
    assert.match(await page.locator('#stock-status').innerText(), /out of stock/);
    await expectText('physical', '4');
    await page.getByLabel('Quantity').fill('1');
    await page.getByLabel('Checkout', {exact: true}).selectOption('khata');
    await page.getByRole('button', {name: 'Place order'}).click();
    assert.match(await page.locator('#stock-status').innerText(), /Order #1009 placed for ₹826\.56/);
    await expectText('physical', '3');
    await expectText('reserved', '3');
    await expectText('sellable', '0');
    await nav('Invoice & GST');
    await page.getByLabel('Sample invoice').selectOption('1009');
    await expectText('invoice-total', '₹826.56');
    await expectText('difference', '₹0.00');
    await nav('History & khata');
    await expectText('balance', '₹1,558.57');
    await nav('Stock & cancellation');
    await page.getByRole('button', {name: 'Cancel selected order'}).click();
    await expectText('physical', '4');
    await expectText('sellable', '1');
    await page.getByRole('button', {name: 'Cancel selected order'}).click();
    assert.match(await page.locator('#cancel-status').innerText(), /already cancelled/);
    await expectText('physical', '4');
    await nav('History & khata');
    await expectText('balance', '₹732.01');

    const mobile = await browser.newPage({viewport: {width: 375, height: 812}});
    for (const view of ['invoice', 'khata', 'stock']) {
      await mobile.goto(target + '#' + view);
      await mobile.locator('#' + view + '-title').waitFor();
      assert.equal(await mobile.locator('header').evaluate(el => el.getBoundingClientRect().top), 0,
        view + ' must open with the ShopLedger header at the top');
      assert.equal(await mobile.locator('nav [aria-current="page"]').getAttribute('href'), '#' + view);
      assert(await mobile.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), view + ' must fit a phone');
    }
    await mobile.getByRole('link', {name: 'History & khata', exact: true}).click();
    assert.equal(await mobile.locator('#balance').innerText(), '₹1,232.01', 'New visitors must receive a fresh account');
    assert.deepEqual(errors, []);
    console.log('Passed all three ticket links, original printed invoice, filters, payment, stock guard, credit sale, cancellation, mobile layout and isolated sessions.');
  } finally { await browser.close(); }
}
run().catch(error => {
  console.error(error);
  if (process.env.GITHUB_ACTIONS) {
    const detail = String(error.stack).replaceAll('%', '%25').replaceAll('\n', '%0A').replaceAll('\r', '%0D');
    console.log('::error title=Workshop browser verification::' + detail);
  }
  process.exitCode = 1;
});
