import './mute-auto.mjs'
// 遊び方ごとの点の分布。node sim.mjs [回数=8]
// best=一番合う言葉を0.8秒で / human=2〜4秒で7割は良い方 / random=適当に1.2秒 / parrot=お題の言葉そのものを選ぶ / none=何もしない
import { chromium } from 'playwright'
import { spawn } from 'node:child_process'
const ROOT = import.meta.dirname, PORT = +(process.env.VPORT || 20000 + Math.floor(Math.random() * 20000))
const server = spawn(process.execPath, ['server.mjs'], { cwd: ROOT, env: { ...process.env, PORT: String(PORT) } })
await new Promise(r => setTimeout(r, 400))
const N = +(process.argv[2] || 8)
const b = await chromium.launch()
const ctx = await b.newContext({ locale: 'ja-JP', viewport: { width: 390, height: 844 } })
const p = await ctx.newPage(); const errs = []
p.on('pageerror', e => errs.push(e.message))
await p.goto(`http://localhost:${PORT}/`)
await p.waitForFunction(() => window.__rapReady, null, { timeout: 15000 })
const out = {}
for (const mode of ['best', 'human', 'random', 'parrot', 'none']) {
  const rows = []
  for (let i = 0; i < (mode === 'none' ? 2 : N); i++) {
    // 相手の出方を毎回同じ条件にする（倒した相手を外す仕組みを切る）
    await p.evaluate(m => { rap.dbg.fresh(); rap.dbg.speed(12); rap.auto(m) }, mode)
    // 1戦目はタイトル → ビートを作る画面 → おまかせビート。2戦目からは結果の「もう一回」
    if (await p.evaluate(() => rap.state().view === 'vResult')) await p.evaluate(() => document.getElementById('bAgain').click())
    else { await p.evaluate(() => document.getElementById('bStart').click()); await p.waitForSelector('#vMaker:not([hidden])'); await p.evaluate(() => document.getElementById('mkSkip').click()) }
    await p.waitForFunction(() => rap.state().phase === 'rival', null, { timeout: 15000 })
    await p.waitForFunction(() => rap.state().view === 'vResult', null, { timeout: 120000 })
    const s = await p.evaluate(() => ({ total: rap.state().total, rank: rap.state().rank, won: rap.state().won, rival: rap.S.rival.id, need: rap.S.rival.score }))
    rows.push(s)
  }
  const tot = rows.map(r => r.total).sort((a, c) => a - c)
  out[mode] = { min: tot[0], med: tot[tot.length >> 1], max: tot[tot.length - 1], win: rows.filter(r => r.won).length + '/' + rows.length, sameAsScore: rows.every(r => r.won === (r.total >= r.need)), ranks: rows.map(r => r.rank).join(' ') }
  console.log(mode, JSON.stringify(out[mode]))
}
console.log('errs', errs.length, errs.slice(0, 3))
await b.close(); server.kill()
