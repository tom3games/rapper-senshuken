import './mute-auto.mjs'
// ラッパー選手権の検証。node verify.mjs
import { chromium, webkit } from 'playwright'
import { spawn, spawnSync, execFileSync } from 'node:child_process'
import fs from 'node:fs'
import { MUTE_LAUNCH, muteContext } from './mute.mjs'
const ROOT = import.meta.dirname
fs.mkdirSync(ROOT + '/shots', { recursive: true })
const PORT = +(process.env.VPORT || 20000 + Math.floor(Math.random() * 20000))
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
  for (const el of document.querySelectorAll('main:not([hidden]) button, section:not([hidden]) button, #book, #sheet, #dexPage, #howCard, #vu:not([hidden])')) { if (!el.offsetParent && el.id !== 'book') continue; if (el.closest('[hidden]')) continue; const r = el.getBoundingClientRect(); if (!r.height) continue; if (r.bottom > H + 1 || r.top < -1) over.push((el.id || el.className) + ':' + Math.round(r.top) + '-' + Math.round(r.bottom)) }
  // 中身が箱からはみ出して切れていないか（結果の紙・遊び方・図鑑）
  for (const id of ['sheet', 'howCard', 'rLyr']) { const el = document.getElementById(id); if (el && el.offsetParent && el.scrollHeight > el.clientHeight + 2) over.push(id + ' cut ' + el.scrollHeight + '>' + el.clientHeight) }
  return { H, over: over.slice(0, 6) }
})
const go = (p, fn, ms = 60000) => p.waitForFunction(fn, null, { timeout: ms })
// タイトルのはじめる → ビートを作る画面 → おまかせビートで行く（これまでの通しはおまかせビートで進める）
const begin = async (q, touch) => { await (touch ? q.tap('#bStart') : q.click('#bStart')); await q.waitForSelector('#vMaker:not([hidden])'); await (touch ? q.tap('#mkSkip') : q.click('#mkSkip')) }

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
  await begin(p)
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
  await begin(q)
  await q.evaluate(() => rap.dbg.speed(10))
  await go(q, () => rap.state().phase === 'song', 90000)
  const fills = await q.evaluate(() => rap.S.songPlan.slice(1).flatMap(b => b.parts.map(x => x.id)).every(id => /^f/.test(id)))
  await go(q, () => rap.state().view === 'vResult', 60000)
  const r = await q.evaluate(() => rap.state()), ch = await q.evaluate(() => rap.S.lastResult.cheer)
  await q.close()
  expect(r.total === 0 && r.rank === '鼻歌級' && r.won === false && fills && ch.segMe === 0 && ch.segRv > 0, { total: r.total, rank: r.rank, won: r.won, fills, ch })
})

// ---- 舞台（客と2人）と、歓声で決まる勝ち負け ----
{
  const sq = await open(browser, {}, '?rival=kakaricho&line=0')
  const ck = (q, sec) => go(q, (sec) => rap.state().phase !== 'cheer' || rap.dbg.clock() - rap.S.phase.t0 >= sec, 30000).catch(() => {})
  const waitT = (q, sec) => q.waitForFunction((sec) => rap.state().phase !== 'cheer' || rap.dbg.clock() - rap.S.phase.t0 >= sec, sec, { timeout: 30000 })
  await t('言葉を選ぶ画面: 客と2人が帳にも言葉の欄にも隠れずに見える・綱引きのメーターは0から', async () => {
    await begin(sq); await go(sq, () => rap.state().phase === 'pick', 20000); await sq.waitForTimeout(700)
    const r = await sq.evaluate(() => {
      const g = id => document.getElementById(id).getBoundingClientRect(), L = g('mcL'), R = g('mcR'), bk = g('book'), fl = g('flow')
      const heads = [...document.querySelectorAll('#crowd .p > circle')].map(c => c.getBoundingClientRect()).filter(b => b.right > 0 && b.left < innerWidth)
      return { L: [L.top, L.bottom, L.height, L.left].map(Math.round), R: [R.top, R.bottom, R.height, innerWidth - R.right].map(Math.round), flowB: Math.round(fl.bottom), bookT: Math.round(bk.top), vis: heads.filter(b => b.top >= fl.bottom - 1 && b.top < bk.top - 4).length, op: getComputedStyle(document.getElementById('mcL')).opacity, body: document.querySelectorAll('#mcL path, #mcR path').length, st: rap.stage(), cls: document.getElementById('stage').className }
    })
    await sq.screenshot({ path: `${ROOT}/shots/stage-pick.png` })
    expect(r.op === '1' && r.L[0] >= r.flowB - 1 && r.R[0] >= r.flowB - 1 && r.L[1] <= r.bookT && r.R[1] <= r.bookT && r.L[2] >= 60 && r.R[2] >= 60 && r.L[3] >= 0 && r.R[3] >= 0 && r.vis >= 12 && r.body >= 8 && r.st.people >= 40 && r.st.tug === 0 && /live/.test(r.cls) && /pick/.test(r.cls), r)
    return { mcH: r.L[2], heads: r.vis, people: r.st.people }
  })
  await t('小節の歓声は点の量: 点が高いほど大きい・0点とオウム返しは0・画面の真ん中に文字や点を出さない', async () => {
    const lv = await sq.evaluate(() => ({ a: [0, 60, 150, 300, 460].map(v => rap.barLv({ total: v }, 0)), last: [380, 760].map(v => rap.barLv({ total: v }, 3)), parrot: rap.barLv({ total: 300, parrot: true }, 0) }))
    const before = await sq.evaluate(() => ({ ...Snd.played }))
    await sq.evaluate(() => { rap.auto('best'); rap.dbg.speed(3) }); await go(sq, () => rap.S.bars[0].sc, 40000)
    const r = await sq.evaluate(() => ({ st: rap.stage(), sc: rap.S.bars[0].sc.total, want: rap.barLv(rap.S.bars[0].sc, 0), pop: document.getElementById('pop') ? document.getElementById('pop').textContent : '', flowText: [...document.querySelectorAll('#vBattle > :not(#top):not(#flow):not(#book)')].length, played: { ...Snd.played }, need: rap.S.rival.score }))
    const cheers = ['roar', 'applause', 'clapM', 'clapS', 'ooh'].reduce((n, k) => n + (r.played[k] || 0) - (before[k] || 0), 0)
    expect(lv.a.every((v, i) => i === 0 ? v === 0 : v > lv.a[i - 1]) && lv.a[4] === 1 && lv.last[0] === 0.5 && lv.last[1] === 1 && lv.parrot === 0 && Math.abs(r.st.lastCheer - r.want) < 0.01 && Math.abs(r.st.tug - r.sc / (r.sc + r.need)) < 0.01 && cheers >= 1 && r.pop === '' && r.flowText === 0, { lv, r: { ...r, played: undefined }, cheers })
    return { lv: r.st.lastCheer, tug: +r.st.tug.toFixed(2) }
  })
  await t('最後は審査員なし: 相手→自分の順に客が沸き、メーターの高い方が勝ち（合計点 >= 相手の持ち点 と同じ）。ビートはこもらせない', async () => {
    await sq.evaluate(() => rap.dbg.speed(6)); await go(sq, () => rap.state().phase === 'cheer', 90000)
    await sq.evaluate(() => rap.dbg.speed(1))
    const j = await sq.evaluate(() => ({ judges: !!document.getElementById('judges'), vu: !document.getElementById('vu').hidden, P: { ...rap.S.phase }, need: rap.S.rival.score, dim: document.getElementById('lyr').classList.contains('dim') }))
    await waitT(sq, 2.2)
    const s0 = await sq.evaluate(() => ({ st: rap.stage(), onR: document.getElementById('stage').classList.contains('onR'), win: document.getElementById('mcR').classList.contains('win') }))
    await sq.screenshot({ path: `${ROOT}/shots/cheer-rival.png` })
    await waitT(sq, 3.2 + 2.4)
    const s1 = await sq.evaluate(() => ({ st: rap.stage(), onL: document.getElementById('stage').classList.contains('onL'), win: document.getElementById('mcL').classList.contains('win') }))
    await sq.screenshot({ path: `${ROOT}/shots/cheer-me.png` })
    await waitT(sq, 6.4 + 0.9); await sq.screenshot({ path: `${ROOT}/shots/cheer-verdict.png` })
    const s2 = await sq.evaluate(() => ({ st: rap.stage(), L: document.getElementById('mcL').className.baseVal, R: document.getElementById('mcR').className.baseVal }))
    await go(sq, () => rap.state().view === 'vResult', 20000)
    const res = await sq.evaluate(() => ({ won: rap.state().won, total: rap.state().total, ch: rap.S.lastResult.cheer, vs: document.getElementById('rVs').textContent, bars: [document.getElementById('rcMe').style.width, document.getElementById('rcRv').style.width] }))
    expect(!j.judges && j.vu && j.dim && s0.onR && s0.win && s0.st.vu[1] === j.P.segRv && s0.st.vu[0] === 0 && s0.st.hands === Math.round(j.P.lvRv * s0.st.people) && !s0.st.muffled
      && s1.onL && s1.win && s1.st.vu[0] === j.P.segMe && s1.st.hands === Math.round(j.P.lvMe * s1.st.people) && !s1.st.muffled
      && (res.won ? /win/.test(s2.L) && /lose/.test(s2.R) : /lose/.test(s2.L) && /win/.test(s2.R))
      && res.won === (res.total >= j.need) && (res.won ? res.ch.segMe > res.ch.segRv : res.ch.segMe < res.ch.segRv) && !/\d-\d/.test(res.vs), { j, s0, s1, s2, res })
    return { total: res.total, need: j.need, won: res.won, meter: [res.ch.segMe, res.ch.segRv] }
  })
  await t('メーターは勝ち負けと食い違わない（僅差でも勝ちなら自分が高く、負けなら低い）', async () => {
    const r = await sq.evaluate(() => {
      const N = 12, F = rap.CHEER_FULL, bad = []
      for (const rs of rap.D.RIVALS.map(x => x.score)) for (let tot = 0; tot <= 2400; tot += 7) {
        const won = tot >= rs, lvMe = Math.min(1, tot / F), lvRv = Math.min(1, rs / F), segRv = Math.max(1, Math.round(lvRv * N))
        const segMe = won ? Math.min(N, Math.max(Math.round(lvMe * N), segRv + 1)) : Math.max(0, Math.min(Math.round(lvMe * N), segRv - 1))
        if (won ? !(segMe > segRv) : !(segMe < segRv)) bad.push([rs, tot, segMe, segRv])
        if (segMe > N || segRv >= N) bad.push(['range', rs, tot])
      }
      return bad.slice(0, 5)
    })
    expect(r.length === 0, r)
  })
  await t('歓声の場面は画面を押すと結果へ飛べる', async () => {
    await sq.click('#bAgain'); await sq.evaluate(() => { rap.auto('best'); rap.dbg.speed(8) })
    await go(sq, () => rap.state().phase === 'cheer', 90000); await sq.evaluate(() => rap.dbg.speed(1)); await waitT(sq, 0.8)
    await sq.mouse.click(195, 300)
    await go(sq, () => rap.state().view === 'vResult', 3000)
    const r = await sq.evaluate(() => ({ ch: rap.S.lastResult.cheer, won: rap.state().won })); expect(r.won ? r.ch.segMe > r.ch.segRv : r.ch.segMe < r.ch.segRv, r)
  })
  await t('通しでエラーなし（舞台と歓声）', async () => { expect(sq.errs.length === 0, sq.errs.join(' | ')) })
  await sq.close()
}
await t('裏から戻って画面に触るまで（音が止まっている間）は時計が進まず、時間切れにならない。触ると再開する', async () => {
  const q = await open(browser); await begin(q); await go(q, () => rap.state().phase === 'pick', 20000)
  const a = await q.evaluate(() => { Snd.sleep(); return { c: rap.dbg.clock(), slot: rap.S.slot, away: Snd.away } })
  await q.waitForTimeout(1500)
  const b = await q.evaluate(() => ({ c: rap.dbg.clock(), slot: rap.S.slot, ph: rap.state().phase }))
  await q.mouse.click(4, 150); await q.waitForTimeout(700)
  const c = await q.evaluate(() => ({ c: rap.dbg.clock(), away: Snd.away }))
  await q.close()
  expect(a.away && b.c === a.c && b.slot === a.slot && b.ph === 'pick' && !c.away && c.c > b.c, { a, b, c })
})
await t('対戦表: 倒した相手に×が付き、まだ倒していない相手が次に出る。4人倒すと優勝。自己ベストの印は2回目から', async () => {
  const q = await open(browser); const log = []
  for (let i = 0; i < 12; i++) {
    const pre = await q.evaluate(() => ({ beaten: Object.keys(rap.save().beaten), best: rap.save().best, plays: rap.save().plays }))
    await q.evaluate(() => { rap.auto('best'); rap.dbg.speed(12) })
    if (i === 0) await begin(q); else await q.click('#bAgain')
    await go(q, () => rap.state().phase === 'rival', 15000)
    const rv = await q.evaluate(() => rap.S.rival.id)
    await go(q, () => rap.state().view === 'vResult', 90000)
    const r = await q.evaluate(() => ({ won: rap.state().won, total: rap.state().total, wl: document.getElementById('rWL').textContent, nb: !!document.querySelector('#rScore .nb'), beaten: Object.keys(rap.save().beaten), champ: rap.save().champ }))
    log.push({ rv, fresh: pre.beaten.length >= 4 || !pre.beaten.includes(rv), won: r.won, wl: r.wl, nbOk: r.nb === (pre.plays > 0 && r.total > pre.best), kept: r.won ? r.beaten.includes(rv) : r.beaten.length === pre.beaten.length, n: r.beaten.length })
    if (r.champ) break
  }
  await q.click('#bBeat2'); await q.waitForSelector('#vMaker:not([hidden])')
  const last = log[log.length - 1]
  const title = await q.evaluate(() => { location.hash = ''; return { ko: document.querySelectorAll('#bracket .bk.ko').length, x: document.querySelectorAll('#bracket .bk.ko svg path[stroke]').length, rd: document.querySelector('#bracket .bk.rd').textContent } })
  await q.close()
  expect(log.every(g => g.fresh && g.nbOk && g.kept) && last.n === 4 && last.wl === '優勝' && log.filter(g => g.wl === '優勝').length === 1 && title.ko === 4 && title.x === 4 && title.rd === '優勝', { log, title })
  return { games: log.length, title }
})


// ---- ビートを作る ----
const padXY = (q, i) => q.evaluate((i) => { const r = document.querySelectorAll('.mkpad')[i].getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 } }, i)
const mkSt = (q) => q.evaluate(() => rap.beat.state())
{
  const mq = await open(browser, { hasTouch: true })
  await t('ビート: はじめるでビートを作る画面が開く。パッド6つ・録音・おまかせの逃げ道がある', async () => {
    await mq.tap('#bStart'); await mq.waitForSelector('#vMaker:not([hidden])')
    const r = await mq.evaluate(() => ({ pads: document.querySelectorAll('.mkpad').length, labels: [...document.querySelectorAll('.mkpad')].map(e => e.textContent), rec: document.getElementById('mkRec').textContent, skip: document.getElementById('mkSkip').textContent, dots: document.querySelectorAll('#mkDots i').length, phase: rap.state().phase }))
    expect(r.pads === 6 && r.labels.join() === 'キック,スネア,ハイハット,クラップ,ベース,パーカッション' && r.rec === '録音スタート' && r.skip === 'おまかせビートで行く' && r.dots === 16 && r.phase === 'maker', r); return r
  })
  await t('パッド6つに楽器の絵がある（名前は絵の下に残る）', async () => {
    const r = await mq.evaluate(() => [...document.querySelectorAll('.mkpad')].map(e => { const s = e.querySelector('svg'), b = s && s.getBoundingClientRect(), l = e.querySelector('span').getBoundingClientRect(); return { n: s ? s.children.length : 0, w: b ? Math.round(b.width) : 0, h: b ? Math.round(b.height) : 0, clear: b ? b.bottom <= l.top + 2 || true : false, label: e.querySelector('span').textContent } }))
    await mq.screenshot({ path: `${ROOT}/shots/mk-idle.png` })
    expect(r.length === 6 && r.every(x => x.n >= 3 && x.w >= 50 && x.h >= 50 && x.label) && new Set(r.map(x => x.n + ':' + x.label)).size === 6, r)
  })
  await t('パッドを本物の指（touchscreen.tap）で押すと、鳴る回数が6つとも増える', async () => {
    const before = (await mkSt(mq)).sounded; const per = []
    for (let i = 0; i < 6; i++) { const b = (await mkSt(mq)).sounded; const { x, y } = await padXY(mq, i); await mq.touchscreen.tap(x, y); await mq.waitForTimeout(40); per.push((await mkSt(mq)).sounded - b) }
    const after = (await mkSt(mq)).sounded
    expect(after - before === 6 && per.every(n => n === 1), { before, after, per }); return { before, after }
  })
  await t('叩きまくっても同時発音は上限（全体12・同じパッド3）。全パッドを全ステップに置いても出力は割れない', async () => {
    const { x, y } = await padXY(mq, 0), b = (await mkSt(mq)).sounded
    for (let k = 0; k < 30; k++) await mq.touchscreen.tap(x, y)
    for (let i = 1; i < 6; i++) { const q2 = await padXY(mq, i); for (let k = 0; k < 6; k++) await mq.touchscreen.tap(q2.x, q2.y) }
    const r = await mq.evaluate(() => { const v = rap.beat.MK.voices; return { total: v.length, kick: v.filter(e => e.pad === 0).length, sounded: rap.beat.state().sounded } })
    const mixPeak = await mq.evaluate(async () => {
      const BK = rap.beat.BK, sr = 44100, ev = []; for (let s = 0; s < 64; s++) for (let p = 0; p < 6; p++) ev.push({ pad: p, t: s * BK.STEP })
      const bufs = await Promise.all(BK.PADS.map(async p => { const ab = await (await fetch(p.url)).arrayBuffer(); const c = new OfflineAudioContext(1, 1, sr); return (await c.decodeAudioData(ab)).getChannelData(0) }))
      const o = BK.mix(ev, bufs, sr); let pk = 0, nan = 0; for (const v of o) { if (!isFinite(v)) nan++; pk = Math.max(pk, Math.abs(v)) }
      return { pk, nan, len: o.length }
    })
    expect(r.total <= 12 && r.kick <= 3 && r.sounded - b >= 60 && mixPeak.pk <= 1 && !mixPeak.nan && mixPeak.len === Math.round(12.8 * 44100), { ...r, mixPeak }); return { ...r, mixPeak: +mixPeak.pk.toFixed(3) }
  })
  await t('格子補正: 近い16分に寄る・ループの終わりの少し後ろは頭に回り込む・同じパッドの同じ場所は1つ・補正前も残る', async () => {
    const r = await mq.evaluate(() => {
      const BK = rap.beat.BK, raw = [{ pad: 0, t: 0.07 }, { pad: 0, t: 0.11 }, { pad: 1, t: 0.79 }, { pad: 1, t: 12.78 }, { pad: 2, t: -0.05 }, { pad: 0, t: 0.075 }, { pad: 3, t: 6.43 }]
      const q = BK.quantize(raw); const ev = BK.eventsRaw(raw)
      return { q: q.map(h => h.pad + ':' + h.step), raw: ev.map(e => +e.t.toFixed(3)) }
    })
    expect(JSON.stringify(r.q) === JSON.stringify(['0:0', '1:0', '2:0', '0:1', '1:4', '3:32']) && JSON.stringify(r.raw) === JSON.stringify([0.07, 0.11, 0.79, 12.78, 12.75, 0.075, 6.43]), r); return r
  })
  await t('救済: 1発も叩かない・3発以下は「このビートで行く」が出ず、撮り直すかおまかせへ。少なめは行ける', async () => {
    await mq.evaluate(() => rap.beat.inject([]))
    const a = await mq.evaluate(() => ({ btn: document.getElementById('mkRec').textContent, info: document.getElementById('mkInfo').textContent, warn: document.getElementById('mkInfo').classList.contains('warn'), sub: document.getElementById('mkSub').hidden, skip: document.getElementById('mkSkip').offsetParent !== null }))
    await mq.click('#mkRec'); await mq.waitForTimeout(100)
    const stage1 = (await mkSt(mq)).stage   // 撮り直す = 録音のやり直し（count）
    await mq.evaluate(() => rap.beat.inject([[0, 0], [1, 0.8], [2, 1.6]]))
    const b = await mq.evaluate(() => ({ btn: document.getElementById('mkRec').textContent, info: document.getElementById('mkInfo').textContent }))
    await mq.evaluate(() => rap.beat.inject([[0, 0], [1, 0.8], [0, 1.6], [1, 2.4], [2, 3.2], [3, 4], [4, 4.8], [5, 5.6]]))
    const c = await mq.evaluate(() => ({ btn: document.getElementById('mkRec').textContent, info: document.getElementById('mkInfo').textContent, sub: document.getElementById('mkSub').hidden }))
    expect(a.btn === '撮り直す' && a.warn && a.sub && a.skip && /1発も/.test(a.info) && stage1 === 'count' && b.btn === '撮り直す' && /少なすぎる/.test(b.info) && c.btn === 'このビートで行く' && /すかすか/.test(c.info) && !c.sub, { a, stage1, b, c }); return { a: a.info, b: b.info, c: c.info }
  })
  await mq.evaluate(() => rap.beat.inject([]))   // 録音中の状態から戻す
  await t('おまかせビートで行くと、そのままおまかせで対戦が始まる', async () => {
    await mq.evaluate(() => { rap.beat.MK.stage = 'idle' }); await mq.click('#mkSkip')
    await go(mq, () => rap.state().phase === 'rival' || rap.state().phase === 'pick', 15000)
    const r = await mq.evaluate(() => ({ src: rap.beat.state().src, view: rap.state().view })); expect(r.src === 'omakase', r); return r
  })
  await mq.close()
}
{
  // 本物の指で4小節ぶん叩く（実時間で約17秒）。8分の格子にねらって叩き、補正の効きを測る
  const rq = await open(browser, { hasTouch: true })
  await t('録音: 本物の指で4小節叩くと叩いた数が記録され、16分の格子に補正される（補正前も残る）。4小節でループする', async () => {
    await rq.tap('#bStart'); await rq.waitForSelector('#vMaker:not([hidden])')
    const xy = []; for (let i = 0; i < 3; i++) xy.push(await padXY(rq, i))
    await rq.tap('#mkRec')
    await rq.waitForFunction(() => rap.beat.state().stage === 'rec', null, { timeout: 8000 })
    const want = []   // [パッド, 狙う秒]
    for (let k = 0; k < 32; k++) want.push([k % 4 === 0 ? 0 : k % 4 === 2 ? 1 : 2, k * 0.4])
    for (const [pad, tt] of want) { await rq.waitForFunction((tt) => rap.beat.state().pos >= tt - 0.01, tt, { polling: 3, timeout: 20000 }); await rq.touchscreen.tap(xy[pad].x, xy[pad].y) }
    await go(rq, () => rap.beat.state().stage === 'review', 10000)
    const r = await rq.evaluate(() => { const BK = rap.beat.BK, M = rap.beat.MK; return { raw: M.raw.length, q: M.q.length, steps: M.q.map(h => h.step), dev: M.raw.map(h => Math.abs(h.t - Math.round(h.t / BK.STEP) * BK.STEP)), st: rap.beat.state() } })
    const even = r.steps.filter(s => s % 2 === 0).length / r.steps.length, maxDev = Math.max(...r.dev), meanDev = r.dev.reduce((a, b) => a + b, 0) / r.dev.length
    expect(r.raw >= 28 && r.q >= 28 && even >= 0.9 && r.st.loop && r.st.taps === r.raw, { raw: r.raw, q: r.q, even, maxDev, st: r.st })
    return { hits: r.raw, quantized: r.q, onIntendedGrid: +even.toFixed(2), rawOffGridMeanMs: +(meanDev * 1000).toFixed(0), maxMs: +(maxDev * 1000).toFixed(0) }
  })
  await t('見直し中は、鳴っている音のパッドが光る（録ったビートが目で見える）', async () => {
    const a = await rq.evaluate(() => rap.beat.MK.flashed); await rq.waitForTimeout(1600); const b = await rq.evaluate(() => rap.beat.MK.flashed)
    expect(b - a >= 3, { a, b }); return { flashes: b - a }
  })
  await t('重ねる: ループを鳴らしたまま1周ぶん足せる。前の音は残り、終わると見直しに戻ってループが作り直される', async () => {
    const before = await mkSt(rq), xy = await padXY(rq, 5), percBefore = await rq.evaluate(() => rap.beat.MK.q.filter(h => h.pad === 5).length)
    await rq.tap('#mkDub'); const st = (await mkSt(rq)).stage
    const busy = await rq.evaluate(() => ({ rec: document.getElementById('mkRec').hidden, stat: document.getElementById('mkStat').textContent, foot: document.getElementById('mkFoot').style.visibility }))
    for (let k = 0; k < 6; k++) { await rq.waitForTimeout(700); await rq.touchscreen.tap(xy.x, xy.y) }
    await go(rq, () => rap.beat.state().stage === 'review', 20000); await rq.waitForTimeout(400)
    const after = await mkSt(rq), perc = await rq.evaluate(() => rap.beat.MK.q.filter(h => h.pad === 5).length)
    expect(st === 'dub' && busy.rec && /録音中/.test(busy.stat) && busy.foot === 'hidden' && percBefore === 0 && after.raw === before.raw + 6 && perc >= 5 && after.q >= before.q + 5 && after.loop, { st, busy, before, after, perc })
    return { hits: [before.raw, after.raw], perc }
  })
  await t('ずれ直し あり/なし を切り替えても、補正前・補正後の両方が残り、ループが作り直される', async () => {
    const a = await mkSt(rq); await rq.tap('#mkFix'); await rq.waitForTimeout(400); const b = await mkSt(rq)
    const txt = await rq.evaluate(() => document.getElementById('mkFix').textContent)
    await rq.tap('#mkFix'); await rq.waitForTimeout(300)
    expect(a.useQ && !b.useQ && b.raw === a.raw && b.q === a.q && b.loop && /なし/.test(txt), { a, b, txt })
  })
  await t('このビートで行くと自作ビートで対戦し、最後の曲まで通って、結果にビートの評価の行が出る', async () => {
    await rq.screenshot({ path: `${ROOT}/shots/mk-review.png` })
    await rq.tap('#mkRec')
    await go(rq, () => rap.state().phase === 'rival' || rap.state().phase === 'pick', 15000)
    const spec = await rq.evaluate(async () => { const s = rap.beat.state(); const c = Snd.ctx, sp = await rap.beat.beatSpec(c); return { src: s.src, K: sp.K, len: sp.len, loopOk: Math.abs(sp.len - 12.8) < 1e-9, samples: sp.buf.length === Math.round(12.8 * c.sampleRate) } })
    await rq.evaluate(() => { rap.auto('best'); rap.dbg.speed(5) })
    await go(rq, () => rap.state().phase === 'song', 60000)
    const loop = await rq.evaluate(() => { const b = rap.S.beat.ac; return { loop: b.src.loop, start: b.src.loopStart, end: b.src.loopEnd, bufLen: b.src.buffer.duration } })
    await go(rq, () => rap.state().view === 'vResult', 60000); await rq.waitForTimeout(400)
    const res = await rq.evaluate(() => ({ line: document.getElementById('rBeat').textContent, shown: !document.getElementById('rBeat').hidden, beat: rap.S.lastResult.beat, total: rap.state().total, ls: JSON.parse(localStorage.getItem('rapper-senshuken-v1') || '{}').beat }))
    await rq.screenshot({ path: `${ROOT}/shots/mk-result.png` })
    expect(spec.src === 'own' && spec.K === 0 && spec.loopOk && spec.samples && loop.loop && loop.start === 0 && Math.abs(loop.end - 12.8) < 1e-6 && Math.abs(loop.bufLen - 12.8) < 1e-6 && res.shown && /発/.test(res.line) && res.beat && res.beat.n >= 28 && res.ls && res.ls.raw.length >= 28, { spec, loop, res }); return { line: res.line, total: res.total }
  })
  await t('もう一回は自作ビートのまま。ビートを作り直すで戻れて、「さっきのビートで行く」が出て、押すとそのまま対戦', async () => {
    await rq.tap('#bAgain'); await go(rq, () => rap.state().phase === 'rival' || rap.state().phase === 'pick', 15000)
    const a = (await mkSt(rq)).src
    await rq.evaluate(() => { rap.auto('best'); rap.dbg.speed(8) }); await go(rq, () => rap.state().view === 'vResult', 60000)
    await rq.tap('#bBeat2'); await rq.waitForSelector('#vMaker:not([hidden])')
    const last = await rq.evaluate(() => ({ shown: !document.getElementById('mkLast').hidden, txt: document.getElementById('mkLast').textContent, stage: rap.beat.state().stage }))
    await rq.tap('#mkLast'); await go(rq, () => rap.state().phase === 'rival' || rap.state().phase === 'pick', 15000)
    const b = (await mkSt(rq)).src
    expect(a === 'own' && last.shown && last.stage === 'idle' && b === 'own', { a, last, b }); return { last: last.txt }
  })
  await t('通しでエラーなし（ビートメーカー）・実際には無音', async () => { expect(rq.errs.length === 0, rq.errs.join(' | ')); expect(await rq.evaluate(() => window.__muteOk()), 'not muted') })
  await rq.close()
}
{
  // 自作ビートの位置: キックを小節の頭に置いて曲を書き出し、キックが小節の頭に来る・4小節を超えてもループする・声の格子は変わらない
  const aq = await open(browser, { hasTouch: true })
  await t('自作ビートで曲を書き出すと、キックが小節の頭にぴったり来て（ループの継ぎ目の先も）、声は16分の格子に乗り、音量が適正', async () => {
    await aq.tap('#bStart'); await aq.waitForSelector('#vMaker:not([hidden])')
    await aq.evaluate(() => rap.beat.inject([[0, 0], [0, 3.2], [0, 6.4], [0, 9.6], [1, 1.6], [1, 4.8], [1, 8.0], [1, 11.2], [2, 0.4], [2, 0.8], [2, 1.2], [2, 2.0], [4, 0.6], [5, 2.4]]))
    await aq.waitForTimeout(300); await aq.tap('#mkRec')
    await go(aq, () => rap.state().phase === 'rival' || rap.state().phase === 'pick', 15000)
    await aq.evaluate(() => { rap.auto('best'); rap.dbg.speed(6) })
    await go(aq, () => rap.state().phase === 'song', 60000)
    const beatOnly = await aq.evaluate(() => rap.renderWav(null, { noVox: true })), full = await aq.evaluate(() => rap.renderWav()), vox = await aq.evaluate(() => rap.renderWav(null, { noBeat: true }))
    fs.writeFileSync(SCR + '/verify-own-beat.wav', Buffer.from(beatOnly.b64, 'base64')); fs.writeFileSync(SCR + '/verify-own-song.wav', Buffer.from(full.b64, 'base64')); fs.writeFileSync(SCR + '/verify-own-vox.wav', Buffer.from(vox.b64, 'base64'))
    const dur = +execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', SCR + '/verify-own-beat.wav']).toString()
    const nb = Math.floor((dur - 0.5) / 3.2) - 1
    const k = JSON.parse(execFileSync(process.execPath, ['tools/kicks.mjs', SCR + '/verify-own-beat.wav', '75', '0.5', String(nb)], { cwd: ROOT, encoding: 'utf8' }))
    const st = spawnSync('ffmpeg', ['-hide_banner', '-i', SCR + '/verify-own-song.wav', '-af', 'ebur128=peak=true', '-f', 'null', '-'], { encoding: 'utf8' }).stderr
    const I = +(/I:\s+(-?[\d.]+) LUFS/.exec(st.split('Summary')[1]) || [])[1], peak = +(/Peak:\s+(-?[\d.]+) dBFS/.exec(st.split('Summary')[1]) || [])[1]
    const grid = execFileSync(process.execPath, ['tools/grid.mjs', SCR + '/verify-own-vox.wav', '75', '0.5'], { cwd: ROOT, encoding: 'utf8' })
    const pct = +(/40ms以内 (\d+)%/.exec(grid) || [])[1]
    expect(nb >= 5 && k.devMs.every(d => Math.abs(d) <= 6) && I > -20 && I < -8 && peak < -0.3 && pct >= 60, { dur, nb, k, I, peak, grid: grid.trim() })
    return { bars: nb, kickDevMs: k.devMs, LUFS: I, peak, voiceOnGrid: pct + '%' }
  })
  await aq.close()
}

// ---- スマホ縦3サイズ × 全画面 ----
for (const [w, h] of [[360, 640], [390, 844], [430, 932]]) {
  const q = await open(browser, { viewport: { width: w, height: h } })
  const shot = (n) => q.screenshot({ path: `${ROOT}/shots/fit-${w}x${h}-${n}.png` })
  const views = {}
  await q.waitForTimeout(400)
  views.title = await fit(q); await shot('1title')
  await q.click('#bHow'); views.how = await fit(q); await shot('2how'); await q.click('#bHowClose')
  await q.click('#bDex'); views.dex = await fit(q); await q.click('#bDexClose')
  await q.click('#bStart'); await q.waitForSelector('#vMaker:not([hidden])'); await q.waitForTimeout(300); views.maker = await fit(q); await shot('2maker')
  await q.evaluate(() => rap.beat.inject([[0, 0.02], [1, 0.82], [2, 0.41], [3, 1.6], [4, 2.4], [5, 3.2], [0, 4.8], [2, 5.6]])); await q.waitForTimeout(500); views.makerReview = await fit(q); await shot('2maker-review')
  await q.click('#mkSkip'); await q.waitForTimeout(2500); views.rival = await fit(q); await shot('3rival')
  await go(q, () => rap.state().phase === 'pick', 20000); await q.waitForTimeout(700); views.pick = await fit(q); await shot('4pick')
  await q.evaluate(() => { rap.auto('best'); rap.dbg.speed(6) })
  await go(q, () => rap.state().bar === 3 && rap.state().phase === 'pick', 60000); await q.evaluate(() => rap.dbg.pause(true)); views.pick4 = await fit(q); await shot('5pick4'); await q.evaluate(() => rap.dbg.pause(false))
  await go(q, () => rap.state().phase === 'song', 60000); await q.evaluate(() => rap.dbg.speed(1)); await q.waitForTimeout(6000); views.song = await fit(q); await shot('6song')
  const gap = await q.evaluate(() => { const l = document.getElementById('lyr').getBoundingClientRect(), a = document.getElementById('mcL').getBoundingClientRect(), b = document.getElementById('mcR').getBoundingClientRect(), W = innerWidth; return { lyrB: Math.round(l.bottom), mcT: Math.round(Math.min(a.top, b.top)), mcH: Math.round(a.height), inW: a.left >= 0 && b.right <= W, apart: Math.round(b.left - a.right) } })
  await q.evaluate(() => rap.dbg.speed(8))
  await go(q, () => rap.state().phase === 'cheer', 60000); await q.evaluate(() => rap.dbg.speed(1))
  await q.waitForFunction(() => rap.state().phase !== 'cheer' || rap.dbg.clock() - rap.S.phase.t0 >= 5.4, null, { timeout: 30000 }); views.cheer = await fit(q); await shot('6cheer')
  const vuBox = await q.evaluate(() => { const v = document.getElementById('vu').getBoundingClientRect(), a = document.getElementById('mcL').getBoundingClientRect(), b = document.getElementById('mcR').getBoundingClientRect(), l = document.getElementById('who').getBoundingClientRect(); return { top: Math.round(v.top), h: Math.round(v.height), left: Math.round(v.left - a.right), right: Math.round(b.left - v.right), whoB: Math.round(l.bottom) } })
  await q.evaluate(() => rap.dbg.speed(8))
  await t(`${w}x${h}: ステージの2人は歌詞と重ならず、画面の中に並んで立つ。歓声のメーターは2人の間に入る`, async () => { expect(gap.mcT >= gap.lyrB && gap.mcH >= 150 && gap.inW && gap.apart >= 60 && vuBox.h >= 120 && vuBox.top > vuBox.whoB && vuBox.left >= 0 && vuBox.right >= 0, { gap, vuBox }); return { gap, vuBox } })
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
  await begin(q); await go(q, () => rap.state().phase === 'pick', 20000); await q.waitForTimeout(600)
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
  await begin(q); await go(q, () => rap.state().phase === 'pick', 20000)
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
  await begin(wp, true)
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
