// Check local GitHub Markdown links and the release files used for UI evidence.
const fs = require('node:fs')
const path = require('node:path')
const {execFileSync} = require('node:child_process')
const {createHash} = require('node:crypto')
const assert = require('node:assert/strict')
process.chdir(path.resolve(__dirname,'..'))
const files = new Set(execFileSync('git',['ls-files','-z'],{encoding:'utf8'}).split('\0').filter(Boolean))
const markdown = [...files].filter(f=>f.endsWith('.md'))
const read = file=>fs.readFileSync(file,'utf8')
const headings = new Map()
for(const file of markdown) {
  const ids = new Set()
  for(const match of read(file).matchAll(/^#{1,6} +(.+)$/gm)) {
    const slug = match[1].trim().toLowerCase().replace(/[^\p{L}\p{M}\p{N}_ -]/gu,'').replaceAll(' ','-')
    let id = slug
    for(let i=1;ids.has(id);i++) id = slug+'-'+i
    ids.add(id)
  }
  headings.set(file,ids)
}
let count = 0
const linked = new Set()
for(const file of markdown) {
  for(const link of read(file).matchAll(/\]\(([^)\s]+)\)|<img\b[^>]*\bsrc="([^"]+)"/g)) {
    const target = link[1] || link[2]
    if (/^https?:\/\//.test(target)) continue
    const [relative,anchor] = decodeURIComponent(target).split('#')
    const dest = relative ? path.posix.join(path.posix.dirname(file),relative).replace(/\/$/,'') : file
    const folder = [...files].some(name=>name.startsWith(dest+'/'))
    assert(files.has(dest)||folder,file+' references missing '+dest)
    if(anchor) assert(headings.get(dest)?.has(anchor),file+' references missing heading '+target)
    linked.add(dest)
    count++
  }
}
const gallery = JSON.parse(read('docs/screenshots.json'))
for (const [file,sha] of Object.entries(gallery)) {
  assert(files.has(file),'Missing tracked artifact '+file)
  assert.equal(createHash('sha256').update(fs.readFileSync(file)).digest('hex'),sha,
    file+' changed. Refresh the screenshots with scripts/capture-docs.cjs and inspect the result.')
  if(file.endsWith('.png')) assert(linked.has(file),'Unlinked screenshot '+file)
}
for(const file of ['release/Tillmatch.html','release/workshop/index.html']) assert(gallery[file],file)
console.log(markdown.length+' Markdown files, '+count+' local links, and '+Object.keys(gallery).length+' evidence hashes checked.')
