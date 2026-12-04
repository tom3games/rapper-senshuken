import './mute-auto.mjs'
// 通しで遊んで場面ごとに撮る＋最後の曲を書き出す。node shot.mjs [mode=best] [w] [h]
import { chromium } from 'playwright'
import { spawn } from 'node:child_process'
import fs from 'node:fs'
const ROOT = import.meta.dirname, PORT = 5463
fs.mkdirSync(ROOT + '/shots', { recursive: true })
const server = spawn(process.execPath, ['server.mjs'], { cwd: ROOT, env: { ...process.env, PORT: String(PORT) } })
await new Promise(r => setTimeout(r, 400))
const [mode = 'best', w = '390', h = '844', lang = 'ja'] = process.argv.slice(2)
const b = await chromium.launch()
const ctx = await b.newContext({ locale: 'ja-JP', viewport: { width: +w, height: +h }, deviceScaleFactor: 2 })
const p = await ctx.newPage(); const errs = []
p.on('pageerror', e => errs.push('pageerror ' + e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()) })
await p.goto(`http://localhost:${PORT}/?lang=${lang}&rival=${process.env.RIVAL || 'nuka'}&line=${process.env.LINE || 0}`)
await p.waitForFunction(() => window.__rapReady, null, { timeout: 15000 })
await p.waitForTimeout(500)
const tag = `${mode}-${w}x${h}-${lang}`
await p.screenshot({ path: `shots/${tag}-1title.png` })
await p.click('#bStart')
await p.waitForTimeout(2600)
await p.screenshot({ path: `shots/${tag}-2rival.png` })
await p.waitForFunction(() => rap.state().phase === 'pick', null, { timeout: 15000 })
await p.waitForTimeout(1500)
await p.screenshot({ path: `shots/${tag}-3pick.png` })
await p.evaluate(m => rap.auto(m), mode)
await p.waitForFunction(() => rap.state().bar >= 2, null, { timeout: 90000 })
await p.waitForTimeout(900)
await p.screenshot({ path: `shots/${tag}-4pick2.png` })
await p.waitForFunction(() => rap.state().phase === 'song', null, { timeout: 90000 })
await p.waitForTimeout(9000)
await p.screenshot({ path: `shots/${tag}-5song.png` })
if (process.env.WAV) {
  const r = await p.evaluate(() => rap.renderWav())
  fs.writeFileSync(process.env.WAV, Buffer.from(r.b64, 'base64'))
  const v = await p.evaluate(() => rap.renderWav(null, { noBeat: true })); fs.writeFileSync(process.env.WAV.replace('.wav', '-vox.wav'), Buffer.from(v.b64, 'base64'))
  fs.writeFileSync(process.env.WAV + '.json', JSON.stringify({ marks: r.marks, K: r.K, bar: r.bar, plan: await p.evaluate(() => rap.S.songPlan) }, null, 1))
}
await p.waitForFunction(() => rap.state().view === 'vResult', null, { timeout: 40000 })
await p.waitForTimeout(800)
await p.screenshot({ path: `shots/${tag}-6result.png` })
console.log(JSON.stringify(await p.evaluate(() => rap.state())))
console.log('errs', errs)
await b.close(); server.kill()
