const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const {pathToFileURL} = require('node:url');
const {chromium} = require('playwright-core');
const root = path.resolve(__dirname, '..');
const executablePath = process.env.CHROME_PATH || (process.platform === 'win32'
  ? 'C:/Program Files/Google/Chrome/Application/chrome.exe' : '/usr/bin/google-chrome');

async function verify() {
  const browser = await chromium.launch({executablePath,headless:true});
  try {
    const page = await browser.newPage({viewport:{width:1280,height:820},offline:true});
    const pageErrors = [];
    page.on('pageerror', error => pageErrors.push(error.message));
    await page.goto(pathToFileURL(path.join(root,'release/Tillmatch.html')).href + '#main');
    const workshop = page.getByRole('link', {name: 'ShopLedger workshop'});
    assert.equal(await workshop.getAttribute('href'), 'https://eswaryeluri-13.github.io/Tillmatch/workshop/#invoice');
    assert.equal(await page.locator('header').evaluate(el => el.getBoundingClientRect().top), 0);
    assert.equal(await page.locator('#matched').innerText(),'₹2,890.00');
    const screenshot = process.env.TILLMATCH_SCREENSHOT;
    if (screenshot) await page.screenshot({path:screenshot,fullPage:true});
    assert.match(await page.locator('#detail').innerText(),/₹1.00 below ledger/);
    await page.getByLabel('Find a record').fill('upi-8102');
    assert.equal(await page.locator('#queue tr').count(),2);
    await page.getByLabel('Find a record').fill('does-not-exist');
    assert.match(await page.locator('#empty').innerText(),/No matching records/);
    await page.getByRole('button',{name:/Review a suggested match/}).click();
    assert.equal(await page.locator('#choice').evaluate(el=>el === document.activeElement),true);
    await page.getByLabel('Verified receipt').selectOption('UPI-8105');
    await page.getByRole('button',{name:'Confirm match',exact:true}).click();
    assert.equal(await page.locator('#matched').innerText(),'₹3,210.00');
    assert.equal(await page.locator('#shiftRatio').innerText(),'4 of 7 entries paired');
    const [download] = await Promise.all([page.waitForEvent('download'),page.getByRole('button',{name:/Export close report/}).click()]);
    const report = JSON.parse(await fs.readFile(await download.path(),'utf8'));
    assert.equal(report.complete,false);
    assert.equal(report.rows.find(r=>r.id==='O-305').receipt,'UPI-8105');
    assert.equal(report.matched,321000);
    await page.getByRole('button',{name:'Reconciled',exact:true}).click();
    await page.getByRole('button',{name:'O-305',exact:true}).click();
    await page.getByRole('button',{name:'Undo confirmation'}).click();
    assert.equal(await page.locator('#matched').innerText(),'₹2,890.00');
    await page.getByRole('button',{name:'Import files'}).click();
    await page.getByLabel('ShopLedger export').setInputFiles(path.join(root,'examples/ledger.json'));
    await page.getByLabel('Bank credits').setInputFiles({name:'bad.csv',mimeType:'text/csv',buffer:Buffer.from('bad header')});
    await page.getByRole('button',{name:'Load files'}).click();
    await page.getByRole('alert').filter({hasText:'CSV header'}).waitFor();
    assert.equal(await page.locator('#matched').innerText(),'₹2,890.00');
    await page.getByLabel('Bank credits').setInputFiles(path.join(root,'examples/credits.csv'));
    await page.getByRole('button',{name:'Load files'}).click();
    await page.getByText('Imported batch',{exact:true}).waitFor();
    await page.getByRole('button',{name:'Unpaired bank'}).click();
    assert.equal(await page.locator('tbody tr').count(),4);
    await page.setViewportSize({width:375,height:812});
    assert(await page.evaluate(()=>document.documentElement.scrollWidth <= window.innerWidth));
    await page.getByRole('button',{name:'UPI-8104',exact:true}).click();
    assert.match(await page.locator('#detail').innerText(),/O-304/);
    assert.deepEqual(pageErrors,[]);
    console.log('Offline browser passed: open, confirm, export, undo, invalid import, valid import, bank credits and mobile layout.');
  } finally { await browser.close(); }
}
verify().catch(error=>{console.error(error);process.exitCode=1;});
