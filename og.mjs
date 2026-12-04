import './mute-auto.mjs'
// og.png（1200x630）: 言葉が流れて、リリック帳に「4文字韻」のハンコが押された場面＋右に題名
import { chromium } from 'playwright'
import { spawn } from 'node:child_process'
import fs from 'node:fs'
const ROOT = import.meta.dirname, PORT = 5463
const server = spawn(process.execPath, ['server.mjs'], { cwd: ROOT, env: { ...process.env, PORT: String(PORT) } })
await new Promise(r => setTimeout(r, 400))
const b = await chromium.launch()
const ctx = await b.newContext({ locale: 'ja-JP', viewport: { width: 400, height: 630 }, deviceScaleFactor: 2 })
const p = await ctx.newPage()
await p.goto(`http://localhost:${PORT}/?rival=nuka&line=0`)
await p.waitForFunction(() => window.__rapReady, null, { timeout: 15000 })
await p.click('#bStart')
await p.waitForFunction(() => rap.state().phase === 'pick', null, { timeout: 20000 })
await p.evaluate(() => { Math.random = (() => { let s = 11; return () => ((s = (s * 16807) % 2147483647) / 2147483647) })(); rap.auto('best'); rap.dbg.speed(4) })
await p.waitForFunction(() => rap.state().bar === 2 && rap.state().phase === 'pick', null, { timeout: 60000 })
await p.evaluate(() => { rap.auto(null); rap.dbg.speed(1) })
await p.waitForTimeout(1200)
await p.evaluate(() => rap.dbg.pause(true))
const shot = await p.screenshot({ type: 'png' })
const html = `<!doctype html><html><head><meta charset="utf-8"><link href="https://fonts.googleapis.com/css2?family=Reggae+One&family=Yusei+Magic&family=Zen+Kaku+Gothic+New:wght@700;900&display=swap" rel="stylesheet"><style>
*{margin:0;padding:0;box-sizing:border-box}body{width:1200px;height:630px;overflow:hidden;background:radial-gradient(90% 90% at 30% 0%,#3a2a22,#141114 70%);font-family:'Zen Kaku Gothic New',sans-serif;position:relative}
img{position:absolute;left:70px;top:0;width:400px;height:630px;box-shadow:0 0 60px rgba(0,0,0,.7)}
.t{position:absolute;left:530px;top:110px;font-family:'Reggae One';font-size:104px;line-height:1.02;color:#f3efe4;transform:rotate(-4deg);text-shadow:5px 5px 0 #000}
.t span{display:block;color:#f2b33d}
.s{position:absolute;left:540px;top:400px;font-family:'Yusei Magic';font-size:38px;color:#ffd57a;line-height:1.4}
.v{position:absolute;left:540px;top:520px;font-size:24px;font-weight:900;color:#9b9097;letter-spacing:.04em}
</style></head><body><img src="data:image/png;base64,${shot.toString('base64')}"><div class="t"><span>ラッパー</span>選手権</div><div class="s">流れてくる言葉で<br>韻を踏め。最後は声つきで1曲</div><div class="v">妄想 × 暴走 = o・o・o・o</div></body></html>`
const og = await b.newPage({ viewport: { width: 1200, height: 630 } })
await og.setContent(html, { waitUntil: 'networkidle' })
await og.evaluate(() => document.fonts.ready)
await og.screenshot({ path: ROOT + '/og.png' })
await b.close(); server.kill()
console.log('og.png')
