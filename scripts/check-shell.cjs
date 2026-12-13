const assert = require('node:assert/strict')
const {chromium} = require('playwright-core')
const http = require('node:http')
const fs = require('node:fs/promises')
const path = require('node:path')
const chrome = process.env.CHROME_PATH || (process.platform === 'win32' ?
  'C:/Program Files/Google/Chrome/Application/chrome.exe' : '/usr/bin/google-chrome')

async function verify() {
  const files = new Map([
    ['Tillmatch.html','text/html'], ['sw.js','text/javascript'],
    ['manifest.webmanifest','application/manifest+json'], ['mark-192.png','image/png'], ['mark-512.png','image/png']
  ])
  const server = http.createServer(async (req, res) => {
    const file = req.url === '/Tillmatch/' ? 'Tillmatch.html' : req.url.slice('/Tillmatch/'.length)
    if (!files.has(file)) return res.writeHead(404).end()
    const data = await fs.readFile(path.resolve(__dirname, '../release', file))
    res.writeHead(200, {'Content-Type': files.get(file) + (file.endsWith('png') ? '' : ';charset=utf-8')}).end(data)
  })
  const browser = await chromium.launch({executablePath:chrome})
  try {
    await new Promise(resolve => server.listen(0,'127.0.0.1',resolve))
    const url = process.argv[2] || 'http://localhost:' + server.address().port + '/Tillmatch/'
    const page = await browser.newPage()
    page.setDefaultTimeout(12000)
    await page.goto(url)
    await page.locator('#matched').waitFor()
    await page.waitForFunction(() => navigator.serviceWorker?.controller)
    const manifest = await page.evaluate(async () => (await fetch(document.querySelector('link[rel=manifest]').href)).json())
    assert.equal(manifest.short_name,'Tillmatch')
    assert.deepEqual(manifest.icons.map(icon=>icon.sizes),['192x192','512x512'])
    await page.context().setOffline(true)
    await page.reload()
    await page.locator('#matched').waitFor()
    for (const icon of manifest.icons) {
      const size = await page.evaluate(async src => {
        const image = new Image()
        image.src = src
        await image.decode()
        return image.naturalWidth+'x'+image.naturalHeight
      }, icon.src)
      assert.equal(size, icon.sizes)
    }
    console.log('Offline restart, manifest and both icons passed')
    const press = async name => page.getByRole('button',{name,exact:true}).press('Enter')
    await press('Quick tour')
    await press('Next step')
    await press('Next step')
    await press('Start review')
    await press('O-305')
    await page.keyboard.press('Escape')
    await page.getByRole('dialog').waitFor({state:'hidden'})
    await press('Overview')
    await page.getByLabel('Chart range').selectOption('30')
    await press('Reports')
    await press('Monthly')
    await page.getByText('December 2026',{exact:true}).waitFor()
    await page.evaluate(()=>{window.print=()=>{window.printed=true}})
    await press('Export report')
    await press('Print / PDF')
    await page.waitForFunction(()=>window.printed)
    await page.emulateMedia({media:'print'})
    assert.equal(await page.locator('aside').isVisible(),false)
    assert.match(await page.locator('body').innerText(),/Unpaired bank records/)
    assert((await page.pdf({format:'A4'})).length>10000)
    console.log('Keyboard tour, review dismissal, trend range, monthly totals and offline print PDF passed')
    for (const width of [375,320]) {
      await page.emulateMedia({media:'screen'})
      await page.setViewportSize({width,height:812})
      for (const name of ['Overview','Match desk','Bank activity','Reports','Saved shifts']) {
        await press('Open menu')
        await page.locator('nav').getByRole('button',{name}).click()
        assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),name+' overflows at '+width)
      }
    }
    console.log('All five mobile destinations passed at 375 and 320px')
  } finally {
    await browser.close()
    server.close()
  }
}
verify().catch(e=>{console.error(e);process.exitCode=1})
