import '../mute-auto.mjs'
// 小さな直しの後の確認: 3サイズでタイトル・遊び方が一画面に収まり、はみ出しが無い
import { chromium } from 'playwright'
import { spawn } from 'node:child_process'
const ROOT = new URL('..', import.meta.url).pathname, PORT = 5463
const server = spawn(process.execPath, ['server.mjs'], { cwd: ROOT, env: { ...process.env, PORT: String(PORT) } })
await new Promise(r => setTimeout(r, 400))
const b = await chromium.launch(); let bad = 0
for (const [w, h] of [[360, 640], [390, 844], [430, 932]]) for (const lang of ['ja', 'en']) {
  const p = await (await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 2 })).newPage(); const errs = []
  p.on('pageerror', e => errs.push(e.message))
  await p.goto(`http://localhost:${PORT}/?lang=${lang}`); await p.waitForFunction(() => window.__rapReady); await p.waitForTimeout(500)
  const chk = () => p.evaluate(() => { const H = innerHeight, W = innerWidth, o = []; for (const el of document.querySelectorAll('main:not([hidden]) *, section:not([hidden]) *')) { if (el.closest('[hidden]')) continue; const r = el.getBoundingClientRect(); if (!r.width) continue; if (r.right > W + 1 || r.left < -1 || r.bottom > H + 1) o.push((el.id || el.className.baseVal || el.className || el.tagName) + ' ' + Math.round(r.left) + ',' + Math.round(r.top) + '-' + Math.round(r.right) + ',' + Math.round(r.bottom)) } const hc = document.getElementById('howCard'); if (hc.offsetParent && hc.scrollHeight > hc.clientHeight + 2) o.push('howCard cut'); return o })
  const t1 = await chk(); await p.screenshot({ path: `${ROOT}shots/q-${w}x${h}-${lang}-title.png` })
  await p.click('#bHow'); const t2 = await chk(); await p.screenshot({ path: `${ROOT}shots/q-${w}x${h}-${lang}-how.png` })
  const res = [...t1, ...t2, ...errs]; if (res.length) bad++
  console.log(w + 'x' + h, lang, res.length ? res.slice(0, 4).join(' | ') : 'ok')
}
await b.close(); server.kill(); process.exit(bad ? 1 : 0)
