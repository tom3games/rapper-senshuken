import './mute-auto.mjs'
// ラッパー選手権の検証。node verify.mjs
import { chromium, webkit } from 'playwright'
import { spawn, spawnSync, execFileSync } from 'node:child_process'
import fs from 'node:fs'
import { MUTE_LAUNCH, muteContext } from './mute.mjs'
const ROOT = import.meta.dirname
fs.mkdirSync(ROOT + '/shots', { recursive: true })
const PORT = +(process.env.VPORT || 5462)
const server = spawn(process.execPath, ['server.mjs'], { cwd: ROOT, env: { ...process.env, PORT: String(PORT) } })
await new Promise(r => setTimeout(r, 400))
const URL0 = `http://localhost:${PORT}/`
const SCR = process.env.SCR || new URL('./.render', import.meta.url).pathname
fs.mkdirSync(SCR, { recursive: true })
let pass = 0, fail = 0
const results = []
async function t(name, fn) {
  try { const r = await fn(); if (r === false) throw new Error('false'); pass++; results.push(`ok   ${name}${r && r !== true ? '  ' + JSON.stringify(r) : ''}`) }
  catch (e) { fail++; results.push(`FAIL ${name}  ${e.message.split('\n')[0]}`) }
  console.log(results[results.length - 1])
}
const expect = (c, msg) => { if (!c) throw new Error(typeof msg === 'string' ? msg : JSON.stringify(msg)) }
async function open(browser, opts = {}, qs = '') {
  const ctx = await browser.newContext({ locale: 'ja-JP', viewport: { width: 390, height: 844 }, ...opts })
  await muteContext(ctx)
  await ctx.addInitScript(() => { try { if (!sessionStorage.getItem('keep')) localStorage.clear() } catch (e) {} })
  const p = await ctx.newPage(); p.errs = []
  p.on('pageerror', e => p.errs.push('pageerror ' + e.message))
  p.on('console', m => { if (m.type() === 'error') p.errs.push('console ' + m.text()) })
  p.on('requestfailed', r => { if (!/fonts\.(googleapis|gstatic)/.test(r.url())) p.errs.push('reqfail ' + r.url()) })
  await p.goto(URL0 + qs); await p.waitForFunction(() => window.__rapReady, null, { timeout: 15000 })
  return p
}
const overflow = p => p.evaluate(() => {
  const W = document.documentElement.clientWidth, bad = []
  for (const el of document.querySelectorAll('main:not([hidden]) *, section:not([hidden]) *')) {
    if (el.closest('[hidden]') || el.closest('.w') || (el.checkVisibility && !el.checkVisibility({ visibilityProperty: true }))) continue
    const r = el.getBoundingClientRect(); if (r.width && (r.right > W + 1 || r.left < -1)) bad.push((el.id || el.className || el.tagName) + ':' + Math.round(r.left) + '-' + Math.round(r.right))
  }
  return { sw: document.documentElement.scrollWidth, W, bad: bad.slice(0, 5) }
})
const fit = q => q.evaluate(() => {
  const H = innerHeight, de = document.documentElement, over = []
  if (de.scrollHeight > H + 1) over.push('page:' + de.scrollHeight)
  for (const el of document.querySelectorAll('main:not([hidden]) button, section:not([hidden]) button, #book, #sheet, #dexPage, #howCard')) { if (!el.offsetParent && el.id !== 'book') continue; if (el.closest('[hidden]')) continue; const r = el.getBoundingClientRect(); if (!r.height) continue; if (r.bottom > H + 1 || r.top < -1) over.push((el.id || el.className) + ':' + Math.round(r.top) + '-' + Math.round(r.bottom)) }
  // 中身が箱からはみ出して切れていないか（結果の紙・遊び方・図鑑）
  for (const id of ['sheet', 'howCard', 'rLyr']) { const el = document.getElementById(id); if (el && el.offsetParent && el.scrollHeight > el.clientHeight + 2) over.push(id + ' cut ' + el.scrollHeight + '>' + el.clientHeight) }
  return { H, over: over.slice(0, 6) }
})
const go = (p, fn, ms = 60000) => p.waitForFunction(fn, null, { timeout: ms })

const browser = await chromium.launch(MUTE_LAUNCH)
let p = await open(browser)
await t('起動時にエラーが出ない', async () => { expect(p.errs.length === 0, p.errs.join(' | ')) })
await t('古い iPhone（iOS 15）で起動しない書き方が無い（正規表現の後読み）', async () => {
  const bad = fs.readdirSync(ROOT).filter(f => /\.(js|html)$/.test(f)).filter(f => /\(\?<[=!]/.test(fs.readFileSync(ROOT + '/' + f, 'utf8')))
  expect(bad.length === 0, bad.join(','))
})
await t('拡大止め・OGP 一式・canonical', async () => {
  const r = await p.evaluate(() => {
    const g = new Event('gesturestart', { cancelable: true }); document.dispatchEvent(g)
    const w = new WheelEvent('wheel', { ctrlKey: true, deltaY: -10, bubbles: true, cancelable: true }); window.dispatchEvent(w)
    return { vp: document.querySelector('meta[name=viewport]').content, g: g.defaultPrevented, w: w.defaultPrevented, og: ['og:title', 'og:description', 'og:image', 'og:url', 'og:type'].every(k => document.querySelector(`meta[property="${k}"]`)), tw: !!document.querySelector('meta[name="twitter:card"]'), can: !!document.querySelector('link[rel=canonical]'), ta: getComputedStyle(document.documentElement).touchAction, us: getComputedStyle(document.body).userSelect }
  })
  expect(/maximum-scale=1/.test(r.vp) && /user-scalable=no/.test(r.vp) && r.g && r.w && r.og && r.tw && r.can && r.ta === 'manipulation' && r.us === 'none', r)
})
// 公開してはいけない名前は環境変数 NG_NAMES（| 区切り）で渡す。名前そのものをこのファイルに書かない
if (process.env.NG_NAMES) await t('公開物に個人名・アカウント名が無い', async () => {
  const re = new RegExp(process.env.NG_NAMES, 'i')
  const hit = fs.readdirSync(ROOT).filter(f => /\.(js|mjs|html|md)$/.test(f)).filter(f => re.test(fs.readFileSync(ROOT + '/' + f, 'utf8')))
  expect(hit.length === 0, hit)
})
await t('全部の言葉に声の mp3 と表がある', async () => {
  const ids = await p.evaluate(() => [...rap.D.A, ...rap.D.B, ...rap.D.C, ...rap.D.FILL].map(w => w.id).concat(rap.D.RIVALS.flatMap(r => r.lines.flatMap((l, li) => l.map((_, k) => `r_${r.id}${li}${k}`)))))
  const V = await p.evaluate(() => window.VOICE)
  const miss = ids.filter(id => !V[id] || !fs.existsSync(`${ROOT}/voice/${id}.mp3`))
  expect(miss.length === 0, '無い: ' + miss.slice(0, 10).join(','))
  return { words: ids.length }
})
await t('韻の計算（おうをおお・えいをええ・小さいゃゅょ・ん・ー・っ）', async () => {
  const r = await p.evaluate(() => {
    const R = window.Rhyme
    return [R.vowels('もうそう').join(''), R.tail('もうそう', 'ぼうそう'), R.tail('せいかい', 'れいがい'), R.tail('げんかい', 'せかい'), R.vowels('れしーと').join(''), R.vowels('なっとう').join(''), R.moras('きゅうじょうしょう'), R.romaji('しゅうちゅう'), R.romaji('ぜっこうちょう'), R.tail('うちゅう', 'じゆう'), R.vowels('こくふく').join(''), R.vowels('せいとう').join('')]
  })
  const want = ['oooo', 4, 4, 2, 'eiio', 'aoo', 6, 'shuuchuu', 'zekkouchou', 2, 'ouuu', 'eeoo']
  expect(JSON.stringify(r) === JSON.stringify(want), r)
})
await t('採点: オウム返しは韻0で-50、最後の小節は韻の点が倍、選ばない言葉は0点', async () => {
  const r = await p.evaluate(() => {
    const D = rap.D, tg = { t: '妄想', r: 'もうそう' }, w = (t) => D.C.find(x => x.t === t) || D.A.find(x => x.t === t) || D.B.find(x => x.t === t)
    const bar = (a, b, c) => ({ A: { w: w(a), dt: 6.4 }, B: { w: w(b), dt: 6.4 }, C: { w: w(c), dt: 6.4 } })
    const parrot = rap.scoreOf(bar('深夜の', 'コンビニ', '妄想'), 0, tg)
    const b0 = rap.scoreOf(bar('深夜の', 'コンビニ', '暴走'), 0, tg), b3 = rap.scoreOf(bar('深夜の', 'コンビニ', '暴走'), 3, tg)
    const fill = rap.scoreOf({ A: { w: D.FILL[0], fill: true, dt: 6.4 }, B: { w: D.FILL[1], fill: true, dt: 6.4 }, C: { w: D.FILL[2], fill: true, dt: 6.4 } }, 3, tg)
    return { parrot: [parrot.L, parrot.total], b0: b0.rh, b3: b3.rh, fill: fill.total }
  })
  expect(r.parrot[0] === 0 && r.parrot[1] === 0 && r.b0 === 300 && r.b3 === 600 && r.fill === 0, r); return r
})
await t('締めの候補には毎回3文字以上で踏める言葉が入る（お題8つ×50回）', async () => {
  const r = await p.evaluate(() => {
    const out = {}
    rap.D.RIVALS.forEach(rv => rv.lines.forEach((ln, li) => {
      const [t, r] = ln[2].split('|'); rap.S.target = { t, r }; rap.S.used = new Set(); let ok = 0, n = 0, good = 0
      for (let i = 0; i < 50; i++) { const c = rap.candidates('C'); n = c.length; const g = c.filter(w => w.t !== t && window.Rhyme.tail(w.r, r) >= 3).length; if (g >= 1) ok++; good += g }
      out[t] = [ok, n, +(good / 50).toFixed(1)]
    }))
    return out
  })
  expect(Object.values(r).every(v => v[0] === 50 && v[1] >= 10), r); return r
})

// ---- 本物の指で押す（言葉をタップすると選ばれる） ----
await t('本物のクリックで言葉を3つ選ぶと1小節目が埋まり、採点される', async () => {
  await p.click('#bStart')
  await go(p, () => rap.state().phase === 'pick', 20000)
  for (let k = 0; k < 3; k++) {
    await go(p, () => rap.state().phase === 'pick', 5000)
    await p.evaluate(() => rap.dbg.pause(true))
    const xy = await p.evaluate(() => { for (let i = 0; i < 14; i++) { const o = rap.wordXY(i); if (o && o.inView) return { ...o, i } } return null })
    expect(xy, '画面内に言葉が無い')
    await p.mouse.click(xy.x, xy.y)
    await p.evaluate(() => rap.dbg.pause(false))
    await p.waitForTimeout(400)
  }
  await go(p, () => rap.S.bars[0].sc, 5000)
  const r = await p.evaluate(() => ({ book: [...document.querySelectorAll('#book .ln')[0].querySelectorAll('.sl')].map(e => e.textContent), sc: rap.S.bars[0].sc.total, ev: rap.state().events.filter(e => e[1] === 'pick').length }))
  expect(r.book.length === 3 && r.book.every(s => s && !/＿/.test(s)) && r.ev === 3, r); return r
})
await t('言葉は流れる欄の中にあり、5個以上が画面内に見える（3サイズ共通の欄の高さで）', async () => {
  await go(p, () => rap.state().phase === 'pick', 5000)
  await p.evaluate(() => rap.dbg.pause(true))
  const r = await p.evaluate(() => { const f = document.getElementById('flow').getBoundingClientRect(); let inV = 0, outY = 0; rap.S.words.forEach((o, i) => { const x = rap.wordXY(i); if (!x) return; if (x.inView) inV++; if (x.y - x.h / 2 < f.top - 1 || x.y + x.h / 2 > f.bottom + 1) outY++ }); return { inV, outY, n: rap.S.words.length } })
  await p.evaluate(() => rap.dbg.pause(false))
  expect(r.outY === 0 && r.inV >= 5, r); return r
})
await t('遊んでいる間は言語ボタンが隠れる', async () => { const d = await p.evaluate(() => getComputedStyle(document.getElementById('corner')).display); expect(d === 'none', d) })
await t('通し（上手い bot）: 4小節・声つきの曲・判定・結果まで行き、図鑑が貯まる', async () => {
  await p.evaluate(() => { rap.auto('best'); rap.dbg.speed(4) })
  await go(p, () => rap.state().phase === 'song', 60000)
  const plan = await p.evaluate(() => rap.S.songPlan.map(b => b.parts.length))
  await go(p, () => rap.state().view === 'vResult', 60000)
  const r = await p.evaluate(() => ({ s: rap.state(), dex: rap.dexCount(), ls: JSON.parse(localStorage.getItem('rapper-senshuken-v1') || '{}') }))
  expect(plan.length === 5 && plan.every(n => n === 3) && r.s.total > 0 && r.dex[0] >= 1 && Object.keys(r.ls.dex || {}).length === r.dex[0] && r.ls.plays === 1, { plan, ...r, s: { total: r.s.total, rank: r.s.rank } })
  return { total: r.s.total, rank: r.s.rank, won: r.s.won, dex: r.dex }
})
await t('結果画面: もう一回・Xのロゴ・図鑑・勝敗のハンコ・歌詞4行', async () => {
  const r = await p.evaluate(() => ({ again: document.getElementById('bAgain').textContent, x: !!document.querySelector('#bPost svg'), xText: document.getElementById('bPost').textContent.trim(), wl: document.getElementById('rWL').textContent, lines: document.querySelectorAll('#rLyr div').length, corner: getComputedStyle(document.getElementById('corner')).display }))
  expect(r.again === 'もう一回' && r.x && !r.xText && r.wl && r.lines === 4 && r.corner !== 'none', r)
})
await t('曲の書き出し: 長さ・声が入っている・声が16分の格子に乗っている', async () => {
  const full = await p.evaluate(() => rap.renderWav())
  const vox = await p.evaluate(() => rap.renderWav(null, { noBeat: true }))
  fs.writeFileSync(SCR + '/verify-song.wav', Buffer.from(full.b64, 'base64')); fs.writeFileSync(SCR + '/verify-vox.wav', Buffer.from(vox.b64, 'base64'))
  const dur = +execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', SCR + '/verify-song.wav']).toString()
  const st = spawnSync('ffmpeg', ['-hide_banner', '-i', SCR + '/verify-song.wav', '-af', 'ebur128=peak=true', '-f', 'null', '-'], { encoding: 'utf8' }).stderr
  const I = +(/I:\s+(-?[\d.]+) LUFS/.exec(st.split('Summary')[1]) || [])[1], peak = +(/Peak:\s+(-?[\d.]+) dBFS/.exec(st.split('Summary')[1]) || [])[1]
  const grid = execFileSync(process.execPath, ['tools/grid.mjs', SCR + '/verify-vox.wav', '75', '0.5'], { cwd: ROOT, encoding: 'utf8' })
  const ctrl = execFileSync(process.execPath, ['tools/grid.mjs', SCR + '/verify-vox.wav', '75', '0.6'], { cwd: ROOT, encoding: 'utf8' })
  const pct = (s) => +(/40ms以内 (\d+)%/.exec(s) || [])[1]
  expect(dur > 18 && dur < 24 && I > -20 && peak < -0.3 && pct(grid) >= 60 && pct(ctrl) < 30, { dur, I, peak, grid: grid.trim(), ctrl: pct(ctrl) })
  return { dur: +dur.toFixed(1), LUFS: I, peak, onGrid: pct(grid) + '%', shifted100ms: pct(ctrl) + '%' }
})
await t('もう一回で2戦目が始まり、図鑑は残る', async () => {
  const before = await p.evaluate(() => rap.dexCount()[0])
  await p.click('#bAgain')
  await go(p, () => rap.state().phase === 'rival' || rap.state().phase === 'pick', 15000)
  const r = await p.evaluate(() => ({ dex: rap.dexCount()[0], bars: rap.S.bars.filter(b => b.C).length }))
  expect(r.dex === before && r.bars === 0, r)
  await p.evaluate(() => { rap.auto('best'); rap.dbg.speed(8) })
  await go(p, () => rap.state().view === 'vResult', 60000)
  return { dex: [before, await p.evaluate(() => rap.dexCount()[0])] }
})
await t('図鑑の画面: お題8つのタブ・埋まった言葉が出る', async () => {
  await p.click('#bDex2')
  const r = await p.evaluate(() => ({ tabs: document.querySelectorAll('#dexTabs button').length, got: document.querySelectorAll('.dx:not(.no)').length, all: document.querySelectorAll('.dx').length, n: document.getElementById('dexN').textContent }))
  await p.screenshot({ path: `${ROOT}/shots/v-dex.png` })
  await p.click('#bDexClose')
  expect(r.tabs === 8 && r.all > 0, r); return r
})
await t('音を鳴らす操作の後も実際には無音（Chromium）', async () => { expect(await p.evaluate(() => window.__muteOk()), 'not muted') })
await t('通しでエラーなし', async () => { expect(p.errs.length === 0, p.errs.join(' | ')) })
await p.close()

// ---- 何もしない通し: 最低の判定になる ----
await t('何もしない通し: 0点・鼻歌級・負け・曲は「えーと」で歌われる', async () => {
  const q = await open(browser)
  await q.click('#bStart')
  await q.evaluate(() => rap.dbg.speed(10))
  await go(q, () => rap.state().phase === 'song', 90000)
  const fills = await q.evaluate(() => rap.S.songPlan.slice(1).flatMap(b => b.parts.map(x => x.id)).every(id => /^f/.test(id)))
  await go(q, () => rap.state().view === 'vResult', 60000)
  const r = await q.evaluate(() => rap.state())
  await q.close()
  expect(r.total === 0 && r.rank === '鼻歌級' && r.won === false && fills, { total: r.total, rank: r.rank, won: r.won, fills })
})

// ---- スマホ縦3サイズ × 全画面 ----
for (const [w, h] of [[360, 640], [390, 844], [430, 932]]) {
  const q = await open(browser, { viewport: { width: w, height: h } })
  const shot = (n) => q.screenshot({ path: `${ROOT}/shots/fit-${w}x${h}-${n}.png` })
  const views = {}
  await q.waitForTimeout(400)
  views.title = await fit(q); await shot('1title')
  await q.click('#bHow'); views.how = await fit(q); await shot('2how'); await q.click('#bHowClose')
  await q.click('#bDex'); views.dex = await fit(q); await q.click('#bDexClose')
  await q.click('#bStart'); await q.waitForTimeout(2500); views.rival = await fit(q); await shot('3rival')
  await go(q, () => rap.state().phase === 'pick', 20000); await q.waitForTimeout(700); views.pick = await fit(q); await shot('4pick')
  await q.evaluate(() => { rap.auto('best'); rap.dbg.speed(6) })
  await go(q, () => rap.state().bar === 3 && rap.state().phase === 'pick', 60000); await q.evaluate(() => rap.dbg.pause(true)); views.pick4 = await fit(q); await shot('5pick4'); await q.evaluate(() => rap.dbg.pause(false))
  await go(q, () => rap.state().phase === 'song', 60000); await q.evaluate(() => rap.dbg.speed(1)); await q.waitForTimeout(6000); views.song = await fit(q); await shot('6song')
  await q.evaluate(() => rap.dbg.speed(8))
  await go(q, () => rap.state().view === 'vResult', 60000); await q.waitForTimeout(600); views.result = await fit(q); await shot('7result')
  const ov = await overflow(q)
  await q.click('#bDex2'); views.dex2 = await fit(q); await shot('8dex'); await q.click('#bDexClose')
  for (const [v, r] of Object.entries(views)) await t(`一画面に収まる ${w}x${h} ${v}`, async () => { expect(!r.over.length, r) })
  await t(`${w}x${h}: 横のはみ出し・エラーなし`, async () => { expect(ov.sw <= ov.W && !ov.bad.length && !q.errs.length, { ...ov, errs: q.errs }) })
  await q.close()
}

// ---- 英語 ----
await t('英語: 画面が英語になり、言葉はローマ字と意味で出る', async () => {
  const q = await open(browser, {}, '?lang=en')
  const r1 = await q.evaluate(() => ({ start: document.getElementById('bStartT').textContent, title: document.getElementById('tTitle').textContent }))
  await q.click('#bStart'); await go(q, () => rap.state().phase === 'pick', 20000); await q.waitForTimeout(600)
  const r2 = await q.evaluate(() => ({ w: document.querySelector('.w').textContent, odai: document.getElementById('odaiW').textContent }))
  await q.screenshot({ path: `${ROOT}/shots/en-pick.png` })
  await q.evaluate(() => { rap.auto('best'); rap.dbg.speed(8) })
  await go(q, () => rap.state().view === 'vResult', 90000); await q.waitForTimeout(500)
  await q.screenshot({ path: `${ROOT}/shots/en-result.png` })
  const r3 = await q.evaluate(() => ({ again: document.getElementById('bAgain').textContent, rank: document.getElementById('rRank').textContent }))
  const ov = await overflow(q), ft = await fit(q)
  await q.close()
  const jp = /[ぁ-んァ-ヶ一-龠]/
  expect(r1.start === 'Grab the mic' && !jp.test(r1.title) && !jp.test(r2.w) && !jp.test(r2.odai) && r3.again === 'Again' && /Rapper/.test(r3.rank) && !ov.bad.length && !ft.over.length, { r1, r2, r3, ov, ft })
  return { word: r2.w, odai: r2.odai, rank: r3.rank }
})

// ---- X のアプリの中（下52pxにバー）: リリック帳と結果のボタンが隠れない ----
await t('X のアプリの中: 下の52pxにリリック帳・結果のボタンが入らない', async () => {
  const q = await open(browser, { viewport: { width: 390, height: 664 } }, '?inapp=x')
  await q.click('#bStart'); await go(q, () => rap.state().phase === 'pick', 20000)
  const b1 = await q.evaluate(() => document.getElementById('book').getBoundingClientRect().bottom)
  await q.evaluate(() => { rap.auto('best'); rap.dbg.speed(10) })
  await go(q, () => rap.state().view === 'vResult', 90000)
  const b2 = await q.evaluate(() => document.getElementById('bAgain').getBoundingClientRect().bottom)
  const H = 664
  await q.close()
  expect(b1 <= H - 52 && b2 <= H - 52, { book: b1, again: b2, limit: H - 52 }); return { book: Math.round(b1), again: Math.round(b2) }
})
await browser.close()

// ---- WebKit（iPhone 相当）でタッチの通し ----
const wb = await webkit.launch(), wp = await open(wb, { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 })
await t('WebKit: タップで言葉を選べ、通しで結果まで行く', async () => {
  await wp.tap('#bStart')
  await go(wp, () => rap.state().phase === 'pick', 20000); await wp.waitForTimeout(500)
  await wp.evaluate(() => rap.dbg.pause(true))
  const xy = await wp.evaluate(() => { for (let i = 0; i < 14; i++) { const o = rap.wordXY(i); if (o && o.inView) return o } return null })
  await wp.touchscreen.tap(xy.x, xy.y)
  await wp.evaluate(() => rap.dbg.pause(false))
  await wp.waitForTimeout(300)
  const picked = await wp.evaluate(() => !!rap.S.bars[0].A)
  await wp.evaluate(() => { rap.auto('best'); rap.dbg.speed(8) })
  await go(wp, () => rap.state().view === 'vResult', 90000)
  const r = await wp.evaluate(() => rap.state())
  expect(picked && r.total > 0, { picked, total: r.total }); return { total: r.total }
})
await t('WebKit: 実際には無音', async () => { expect(await wp.evaluate(() => window.__muteOk()), 'not muted') })
await t('WebKit: 2本指の touchmove を止める', async () => {
  const r = await wp.evaluate(() => { const e = new Event('touchmove', { cancelable: true, bubbles: true }); Object.defineProperty(e, 'touches', { value: [{}, {}] }); document.body.dispatchEvent(e); return e.defaultPrevented })
  expect(r, r)
})
await t('WebKit: エラーなし', async () => { expect(wp.errs.length === 0, wp.errs.join(' | ')) })
await wb.close()
server.kill()
console.log('\n' + results.join('\n'))
console.log(`\n${pass} passed, ${fail} failed`)
process.exit(fail ? 1 : 0)
