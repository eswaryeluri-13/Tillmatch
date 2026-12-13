// Usage: node scripts/capture-docs.cjs /path/to/unmodified-shopledger
// Exercise the two release files offline in a clean profile. Use only synthetic records.
const {chromium} = require('playwright-core')
const assert = require('node:assert/strict')
const path = require('node:path')
const {pathToFileURL} = require('node:url')
const root = path.resolve(__dirname, '..')
const file = name => pathToFileURL(path.join(root, 'release', name)).href
const executablePath = process.env.CHROME_PATH || (process.platform === 'win32'
  ? 'C:/Program Files/Google/Chrome/Application/chrome.exe' : '/usr/bin/google-chrome')

async function capture() {
  if (!process.argv[2]) throw Error('Supply an unmodified ShopLedger extraction for the original invoice')
  const original = path.resolve(process.argv[2])
  const browser = await chromium.launch({executablePath})
  const images = new Map()
  try {
    const page = await browser.newPage({offline:true, reducedMotion:'reduce', locale:'en-IN',
      viewport:{width:1360,height:1120}, deviceScaleFactor:1.5})
    page.setDefaultTimeout(10000)
    async function snap(name, target = page) {
      await target.evaluate(()=>document.fonts.ready)
      await target.mouse.move(0,0)
      await target.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done()))))
      images.set(name, await target.screenshot({fullPage:true,animations:'disabled'}))
    }
    const click = name => page.getByRole('button',{name,exact:true}).click()
    await page.goto(file('Tillmatch.html'))
    assert.equal(await page.locator('#matched').innerText(),'₹32,500.00')
    await page.locator('.recharts-surface').first().waitFor()
    await snap('match-desk')
    await click('View all')
    await click('O-401')
    for(const name of ['UPI-8401','UPI-8402']) await page.getByRole('checkbox',{name}).check()
    await page.getByRole('dialog').getByText('₹0.00',{exact:true}).waitFor()
    await snap('split-review')
    await click('Confirm match')
    await click('Overview')
    assert.equal(await page.locator('#matched').innerText(),'₹33,400.00')
    await page.setViewportSize({width:390,height:1320})
    await click('हिन्दी')
    await page.getByRole('button',{name:'English'}).waitFor()
    await snap('mobile-hi')
    await page.setViewportSize({width:1240,height:910})
    await page.goto(file('workshop/index.html')+'#invoice')
    assert.equal(await page.locator('#invoice-total').innerText(),'₹963.90')
    await snap('workshop/invoice-desk')
    const popup = page.waitForEvent('popup')
    await click('Open printable invoice ↗')
    const printed = await popup
    await printed.setViewportSize({width:914,height:825})
    assert.match(await printed.locator('tr.grand').innerText(),/963\.90/)
    await snap('workshop/after',printed)
    // Run the original invoice renderer on the same basket without importing the starter database.
    await page.addScriptTag({path:path.join(root,'workshop/fixtures.js')})
    const order = await page.evaluate(()=>sampleShift().orders.find(o=>o.id===1002))
    require(path.join(original,'config.js')).shop = {
      name:'ShopLedger · Demo store',address:'Workshop sample',phone:'—',gstin:'—',stateCode:'Maharashtra'
    }
    const oldHtml = require(path.join(original,'lib/invoice.js')).render(order)
    await printed.setContent(oldHtml)
    assert.match(await printed.locator('tr.grand').innerText(),/1083\.24/)
    await snap('workshop/before',printed)
    await printed.close()
    await page.locator('[data-link=khata]').click()
    await page.locator('#from').fill('2022-01-01')
    await page.locator('#to').fill('2022-01-31')
    await click('Apply dates')
    await click('Record payment')
    assert.deepEqual(await page.locator('#history tr td:first-child').allTextContents(),['#1004','#1003','#1002'])
    assert.equal(await page.locator('#balance').innerText(),'₹732.01')
    await snap('workshop/january-orders')
    await page.locator('[data-link=stock]').click()
    await page.locator('#checkout').selectOption('khata')
    await click('Place order')
    assert.match(await page.locator('#stock-status').innerText(),/826\.56/)
    for(const [phase,stock] of [['sale','3'],['cancel','4']]){
      if(phase==='cancel') await click('Cancel selected order')
      assert.equal(await page.locator('#physical').innerText(),stock)
      assert.equal(await page.locator('#reserved').innerText(),'3')
      await snap('workshop/reserved-after-'+phase)
    }
    for(const [name,bytes] of images){
      require('node:fs').writeFileSync(path.join(root,'docs',name+'.png'),bytes)
      console.log(name,bytes.length)
    }
    const fs = require('node:fs')
    const names = ['release/Tillmatch.html','release/workshop/index.html',...[...images.keys()].map(n=>'docs/'+n+'.png')]
    const hashes = Object.fromEntries(names.map(name=>[name,require('node:crypto').createHash('sha256')
      .update(fs.readFileSync(path.join(root,name))).digest('hex')]))
    fs.writeFileSync(path.join(root,'docs/screenshots.json'),JSON.stringify(hashes,null,2)+'\n')
  } finally {await browser.close()}
}
capture().catch(error=>{console.error(error);process.exitCode=1})
