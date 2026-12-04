// ラッパー選手権 本体
;(() => {
  window.__jsUp = true
  const D = window.RAP, R = window.Rhyme, VO = window.VOICE || {}, BK = window.BeatKit
  const $ = (id) => document.getElementById(id)
  const KEY = 'rapper-senshuken-v1'
  const SITE = 'https://tom3games.com/play/rapper-senshuken/'
  let save = { dex: {}, plays: 0, best: 0, lang: null, muted: false, rivalIdx: -1, beat: null }
  try { save = Object.assign(save, JSON.parse(localStorage.getItem(KEY) || '{}')) } catch (e) {}
  const store = () => { try { localStorage.setItem(KEY, JSON.stringify(save)) } catch (e) {} }
  const q = new URLSearchParams(location.search)
  let lang = q.get('lang') || save.lang || (/^ja/i.test(navigator.language || 'ja') ? 'ja' : 'en')
  const T = () => D.T[lang]

  const BAR = 60 / D.BPM * 4, STEP = BAR / 16   // BeatKit と同じ 75BPM
  const RH = [0, 20, 60, 150, 300, 450]
  const SLOT_SEC = BAR * 2
  const SLOTS = ['A', 'B', 'C']
  const BEAT_VOL = 0.5

  // ---- 時計（演出とタイマー）。dbg.pause / step / speed で止めたり早めたりできる。裏に回ったら止まる ----
  let clk = 0, lastNow = performance.now(), paused = false, speed = 1
  const clock = () => clk
  function tickClock() { const n = performance.now(), dt = Math.min(0.1, (n - lastNow) / 1000); lastNow = n; if (!paused && document.visibilityState === 'visible') clk += dt * speed }

  // ---- 音 ----
  Snd.def({ pen: ['snd/pen1.mp3', 'snd/pen2.mp3', 'snd/pen3.mp3'], roar: 'snd/roar.mp3', ooh: 'snd/ooh.mp3', applause: 'snd/applause.mp3', win: 'snd/win.mp3', lose: 'snd/lose.mp3', ok: 'snd/ok.mp3' })
  Snd.muted = !!save.muted
  const AB = {}, BUF = {}
  const fetchAB = (url) => AB[url] || (AB[url] = fetch(url).then(r => { if (!r.ok) throw new Error(url + ' ' + r.status); return r.arrayBuffer() }).catch(e => { delete AB[url]; throw e }))
  async function getBuf(url, ctx) {
    ctx = ctx || Snd.ctx; if (!ctx) return null
    const k = url + '|' + ctx.sampleRate
    if (BUF[k]) return BUF[k]
    const ab = (await fetchAB(url)).slice(0)
    return (BUF[k] = await new Promise((ok, ng) => ctx.decodeAudioData(ab, ok, ng)))
  }
  const vurl = (id) => 'voice/' + id + '.mp3'
  // 音の立ち上がり（tools/gen-voice.mjs と同じ決め方）
  function onset(buf) {
    const d = buf.getChannelData(0), sr = buf.sampleRate; let pk = 0
    for (let i = 0; i < d.length; i++) { const v = Math.abs(d[i]); if (v > pk) pk = v }
    const w = Math.round(sr * 0.002), th = pk * 0.06
    for (let i = 0; i + w < d.length; i += w) { let m = 0; for (let j = 0; j < w; j++) { const v = Math.abs(d[i + j]); if (v > m) m = v } if (m > th) return i / sr }
    return 0
  }
  // ビートの1小節目のキックの位置（mp3 の頭の無音はデコーダーで違うので、毎回ここで測る）
  function kickAt(buf) {
    const d = buf.getChannelData(0), sr = buf.sampleRate, a = Math.exp(-2 * Math.PI * 150 / sr)
    const from = Math.round(0.12 * sr), to = Math.round(0.55 * sr), W = Math.round(sr * 0.004), H = Math.round(sr * 0.001)
    const lp = new Float32Array(to + W * 2); let y = 0
    for (let i = 0; i < lp.length && i < d.length; i++) { y = a * y + (1 - a) * d[i]; lp[i] = y }
    const en = (i) => { let s = 0; for (let j = 0; j < W; j++) s += lp[i + j] * lp[i + j]; return Math.log(1e-9 + s) }
    let best = [0.3, -1]; for (let i = from; i < to; i += H) { const v = en(i + W) - en(i); if (v > best[1]) best = [(i + W) / sr, v] }
    return best[0]
  }

  // ---- 状態 ----
  const S = { beatSrc: 'omakase', ownEv: null, beatInfo: null, view: 'title', rival: null, line: null, target: null, bars: [], bar: 0, slot: 0, words: [], slotT0: 0, picks: 0, results: [], beat: null, song: null, auto: null, events: [], lastResult: null, first: !save.plays }
  const ev = (k, x) => { S.events.push([+clock().toFixed(2), k, x]); if (S.events.length > 400) S.events.shift() }

  // ---- 画面の切り替え ----
  const views = ['vTitle', 'vMaker', 'vBattle', 'vStage', 'vResult', 'vDex', 'vHow']
  function show(id) { for (const v of views) $(v).hidden = v !== id; S.view = id; $('corner').style.display = (id === 'vTitle' || id === 'vMaker' || id === 'vResult' || id === 'vDex' || id === 'vHow') ? '' : 'none' }
  const overlay = (id, on) => { $(id).hidden = !on }

  // ---- 文言 ----
  const hasKanji = (s) => /[一-鿿]/.test(s)
  const disp = (w) => lang === 'ja' ? w.t + (w.p || '') : R.romaji(w.r + (w.p || ''))
  const sub = (w) => lang === 'ja' ? (hasKanji(w.t) ? w.r + (w.p || '') : '') : w.en
  function applyLang() {
    document.documentElement.lang = lang
    const t = T()
    $('bLang').textContent = lang === 'ja' ? 'EN' : '日本語'
    $('tTitle').innerHTML = lang === 'ja' ? '<span>ラッパー</span>選手権' : '<span>RAPPER</span>SHOWDOWN'
    $('tSub').textContent = t.sub; $('bStartT').textContent = t.start; $('bHow').textContent = t.how; $('bDexT').textContent = t.dex
    $('bAgain').textContent = t.again; $('bBeat2').textContent = t.mk.again; $('bDex2T').textContent = t.dex; $('dexT').textContent = t.dex; $('bDexClose').textContent = t.back
    $('howT').textContent = t.how; $('howList').innerHTML = t.howBody.map(s => '<li>' + s + '</li>').join(''); $('howNote').textContent = t.howNote; $('howCredit').textContent = t.credit; $('bHowClose').textContent = t.close
    $('odaiLbl').textContent = t.odai; $('loadT').textContent = t.loading; $('bSkip').textContent = t.skip
    $('bDexN').textContent = dexCount()[0] + '/' + dexCount()[1]; $('bDex2N').textContent = $('bDexN').textContent
    drawBracket(); drawMk()
    if (S.view === 'vResult' && S.lastResult) renderResult(S.lastResult)
  }

  // タイトルの対戦表に相手の名前を並べる
  function drawBracket() {
    const el = $('bracket'); el.querySelectorAll('.bk').forEach(n => n.remove())
    const head = (c) => `<svg viewBox="0 0 34 46" aria-hidden="true"><path d="M5 46V36q0-10 12-10t12 10v10z" fill="#0a080a"/><circle cx="17" cy="16" r="9" fill="#0a080a"/><path d="M7 14q1-11 10-11t10 10l6 2H7z" fill="${c}"/></svg>`
    const add = (txt, cls, css, c) => { const d = document.createElement('div'); d.className = 'bk' + (cls ? ' ' + cls : ''); d.innerHTML = (c ? head(c) : '') + '<span></span>'; d.lastChild.textContent = txt; Object.assign(d.style, css); el.appendChild(d) }
    const names = D.RIVALS.map(r => lang === 'ja' ? r.name : r.en)
    // 四隅に相手、真ん中の上に「お前」
    const C = D.RIVALS.map(r => r.color)
    add(names[0], '', { left: '0', top: '-12%' }, C[0]); add(names[1], '', { left: '0', top: '38%' }, C[1])
    add(names[2], '', { right: '0', top: '-12%', textAlign: 'right' }, C[2]); add(names[3], '', { right: '0', top: '38%', textAlign: 'right' }, C[3])
    add(lang === 'ja' ? 'お前' : 'YOU', 'me', { left: '50%', top: '-14%', transform: 'translateX(-50%)', textAlign: 'center' }, '#f2b33d')
    add(T().round, '', { left: '50%', top: '74%', transform: 'translateX(-50%)', color: '#f2b33d', fontSize: '12px', letterSpacing: '.2em' })
  }

  // ---- 図鑑（お題ごとに 3文字以上 合う言葉） ----
  const TARGETS = []
  D.RIVALS.forEach(rv => rv.lines.forEach((ln, li) => { const [t, r] = ln[2].split('|'); if (!TARGETS.find(x => x.t === t)) TARGETS.push({ t, r, id: rv.id + li, en: '' }) }))
  const DEX = TARGETS.map(tg => ({ tg, list: D.C.filter(c => c.t !== tg.t && R.tail(c.r, tg.r) >= 3).map(c => ({ c, L: Math.min(5, R.tail(c.r, tg.r)) })).sort((a, b) => b.L - a.L) }))
  function dexCount() { let n = 0, m = 0; DEX.forEach(p => p.list.forEach(x => { m++; if (save.dex[p.tg.t + '|' + x.c.id]) n++ })); return [n, m] }
  let dexTab = 0
  function renderDex() {
    const t = T(), [n, m] = dexCount()
    $('dexN').textContent = t.dexCount(n, m)
    $('dexTabs').innerHTML = DEX.map((p, i) => { const got = p.list.filter(x => save.dex[p.tg.t + '|' + x.c.id]).length; return `<button type="button" data-i="${i}" class="${i === dexTab ? 'on' : ''}">${lang === 'ja' ? p.tg.t : R.romaji(p.tg.r)}<i>${got}/${p.list.length}</i></button>` }).join('')
    const p = DEX[dexTab], MAX = 18
    const cells = p.list.slice(0, MAX).map(x => save.dex[p.tg.t + '|' + x.c.id] ? `<div class="dx">${lang === 'ja' ? x.c.t : R.romaji(x.c.r)}<small>${t.rhyme(x.L)}</small></div>` : `<div class="dx no">${'？'.repeat(R.moras(x.c.r))}</div>`)
    if (p.list.length > MAX) { const rest = p.list.slice(MAX).filter(x => save.dex[p.tg.t + '|' + x.c.id]).length; cells.push(`<div id="dexMore">+${p.list.length - MAX} (${rest})</div>`) }
    $('dexPage').innerHTML = cells.join('')
  }
  $('dexTabs').addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; dexTab = +b.dataset.i; renderDex() })
  const openDex = () => { Snd.init(); renderDex(); overlay('vDex', true); $('corner').style.display = '' }
  $('bDex').onclick = openDex; $('bDex2').onclick = openDex
  $('bDexClose').onclick = () => overlay('vDex', false)
  $('bHow').onclick = () => { Snd.init(); overlay('vHow', true) }
  $('bHowClose').onclick = () => overlay('vHow', false)
  $('bLang').onclick = () => { lang = lang === 'ja' ? 'en' : 'ja'; save.lang = lang; store(); applyLang(); if (!$('vDex').hidden) renderDex() }
  function drawMute() { $('muteIco').setAttribute('d', Snd.muted ? 'M4 9h4l5-4v14l-5-4H4zM16 9l5 6M21 9l-5 6' : 'M4 9h4l5-4v14l-5-4H4zM16 8c2 2 2 6 0 8M18.5 5.5c3.5 3.5 3.5 9.5 0 13'); $('muteIco').setAttribute('fill', 'none'); $('muteIco').setAttribute('stroke', 'currentColor'); $('muteIco').setAttribute('stroke-width', '2') }
  $('bMute').onclick = () => { Snd.init(); Snd.setMute(!Snd.muted); save.muted = Snd.muted; store(); drawMute() }

  // ---- ビート（ずっと4小節をループ。言葉を選ぶ間はこもらせる） ----
  // ループにするビートの音。おまかせ = lofi の4小節（1小節目のキックを測って頭を決める）／自作 = 叩いた並びを4小節ぶん1本に混ぜた物（頭は0）
  async function beatSpec(ctx) {
    if (S.beatSrc === 'own' && S.ownEv) {
      const bufs = await Promise.all(BK.PADS.map(p => getBuf(p.url, ctx)))
      const arr = BK.mix(S.ownEv, bufs.map(b => b ? b.getChannelData(0) : null), ctx.sampleRate)
      const buf = ctx.createBuffer(1, arr.length, ctx.sampleRate); buf.getChannelData(0).set(arr)
      return { buf, K: 0, len: arr.length / ctx.sampleRate }
    }
    const buf = await getBuf('snd/beat.mp3', ctx)
    return { buf, K: kickAt(buf), len: BAR * 4 }
  }
  async function startBeat() {
    const c = Snd.ctx; if (!c) return null
    const { buf, K, len } = await beatSpec(c)
    const src = c.createBufferSource(); src.buffer = buf; src.loop = true; src.loopStart = K; src.loopEnd = K + len
    const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 20000; lp.Q.value = 0.7
    const g = c.createGain(); g.gain.value = 0.0001
    src.connect(lp); lp.connect(g); g.connect(Snd.master)
    const a0 = c.currentTime + 0.12
    src.start(a0, K); g.gain.setValueAtTime(0.0001, a0); g.gain.linearRampToValueAtTime(BEAT_VOL, a0 + 0.05)
    return { src, lp, g, a0, K }
  }
  // 前の対戦のビートを止める（もう一回でビートが重ならないように）
  function stopBeat() {
    const b = S.beat && S.beat.ac; if (!b || !Snd.ctx) return
    const t = Snd.ctx.currentTime
    try { b.g.gain.cancelScheduledValues(t); b.g.gain.setValueAtTime(b.g.gain.value, t); b.g.gain.linearRampToValueAtTime(0.0001, t + 0.15); b.src.stop(t + 0.2) } catch (e) {}
    S.beat.ac = null; S.beatsStopped = (S.beatsStopped || 0) + 1
  }
  // 時計の時刻を音の時刻に
  const toAudio = (tc) => S.beat && S.beat.ac ? S.beat.ac.a0 + (tc - S.beat.c0) : 0
  const barAt = (n) => S.beat.c0 + n * BAR
  const barNow = () => (clock() - S.beat.c0) / BAR
  function setBeatMuffle(on, sec = 0.4) {
    const b = S.beat && S.beat.ac; if (!b || !Snd.ctx) return
    const t = Snd.ctx.currentTime
    b.lp.frequency.cancelScheduledValues(t); b.lp.frequency.setValueAtTime(b.lp.frequency.value, t); b.lp.frequency.exponentialRampToValueAtTime(on ? 650 : 20000, t + sec)
    b.g.gain.cancelScheduledValues(t); b.g.gain.setValueAtTime(b.g.gain.value, t); b.g.gain.linearRampToValueAtTime(on ? BEAT_VOL * 0.7 : BEAT_VOL, t + sec)
  }

  // ---- ビートを作る（パッド6つ。タップした瞬間に鳴らし、4小節ぶんの叩いた時刻を記録する） ----
  // 音は事前にデコードした単発の AudioBuffer を直接鳴らす（遅延を最小に）。同時発音は 全体12・同じパッド3 まで（超えたら古い方を12msで消す）
  // 録音の時間は performance.now の秒で数える（検査では AudioContext を止めてあり currentTime が進まないため。案内音だけ音の時計で予約する）
  const MK = { stage: 'idle', raw: [], q: [], useQ: true, p0: 0, rec0: 0, loop: null, loopP0: 0, voices: [], ticks: [], sounded: 0, bus: null, tickBus: null, taps: 0 }
  S.mk = MK
  const mkEv = () => MK.useQ ? BK.eventsQ(MK.q) : BK.eventsRaw(MK.raw)
  function initMaker() {
    $('mkDots').innerHTML = [0, 1, 2, 3].map(() => '<div class="g"><i></i><i></i><i></i><i></i></div>').join('')
    $('mkPads').innerHTML = BK.PADS.map((p, i) => `<button type="button" class="mkpad" data-i="${i}"><span></span></button>`).join('')
    for (const el of $('mkPads').children) {
      el.addEventListener('pointerdown', (e) => {
        e.preventDefault()
        const i = +el.dataset.i
        Snd.init()
        padHit(i)
        el.classList.add('hit'); clearTimeout(el._t); el._t = setTimeout(() => el.classList.remove('hit'), 90)
        if (MK.stage === 'rec' || MK.stage === 'count') recordTap(i, e)
      })
      el.addEventListener('contextmenu', (e) => e.preventDefault())
    }
    // iOS は touchend の中でしか AudioContext が起きない事がある
    document.addEventListener('touchend', () => { if (S.view === 'vMaker' && Snd.ctx && Snd.ctx.state === 'suspended' && !Snd.away) { try { Snd.ctx.resume() } catch (e) {} } }, true)
  }
  function padBus() {
    const c = Snd.ctx
    if (!MK.bus || MK.bus.ctx !== c) {
      const g = c.createGain(); g.gain.value = 0.9
      const comp = c.createDynamicsCompressor(); comp.threshold.value = -12; comp.knee.value = 10; comp.ratio.value = 5; comp.attack.value = 0.003; comp.release.value = 0.12
      g.connect(comp); comp.connect(Snd.master)
      MK.bus = { ctx: c, node: g }
    }
    return MK.bus.node
  }
  function killVoice(v) {
    const c = Snd.ctx, t = c.currentTime
    try { v.g.gain.cancelScheduledValues(t); v.g.gain.setValueAtTime(v.g.gain.value, t); v.g.gain.linearRampToValueAtTime(0, t + 0.012); v.s.stop(t + 0.016) } catch (e) {}
    const k = MK.voices.indexOf(v); if (k >= 0) MK.voices.splice(k, 1)
  }
  function padHit(i) {
    const c = Snd.ctx; if (!c || Snd.away) return false
    if (c.state !== 'running') { try { c.resume() } catch (e) {} }
    const p = BK.PADS[i], buf = BUF[p.url + '|' + c.sampleRate]; if (!buf) return false
    const same = MK.voices.filter(v => v.pad === i); if (same.length >= 3) killVoice(same[0])
    if (MK.voices.length >= 12) killVoice(MK.voices[0])
    const s = c.createBufferSource(), g = c.createGain(); s.buffer = buf; g.gain.value = p.gain
    s.connect(g); g.connect(padBus())
    const v = { s, g, pad: i }; MK.voices.push(v)
    s.onended = () => { const k = MK.voices.indexOf(v); if (k >= 0) MK.voices.splice(k, 1); try { g.disconnect() } catch (e) {} }
    s.start(c.currentTime); MK.sounded++; Snd.played['pad'] = (Snd.played['pad'] || 0) + 1
    return true
  }
  // 叩いた時刻（録音の頭からの秒）。イベントの時刻から今までの遅れを引き、聞こえるまでの遅れ（出力レイテンシ）を引く
  const pnow = () => performance.now() / 1000
  function tapTime(e) {
    const c = Snd.ctx; let ago = 0
    if (e && e.timeStamp && e.timeStamp < 1e10) ago = Math.max(0, Math.min(0.2, pnow() - e.timeStamp / 1000))
    return pnow() - ago - ((c && (c.outputLatency || c.baseLatency)) || 0)
  }
  function recordTap(i, e) {
    const t = tapTime(e) - MK.rec0
    if (t < -BK.STEP / 2 || t >= BK.LOOP) return
    MK.raw.push({ pad: i, t }); MK.taps++
  }
  // メトロノームを拍ごとに（カウント4つ＋録音の16拍）。パッドと別の木のクリック（ハイハットだと金属っぽく紛らわしい 2026-12-04 本人）
  const TICK = 'snd/pad/tick.wav'
  function scheduleTicks() {
    const c = Snd.ctx, buf = c && BUF[TICK + '|' + c.sampleRate]; if (!c || !buf) return
    const out = c.createGain(); out.gain.value = 1; out.connect(Snd.master); MK.tickBus = out
    for (let n = 0; n < 20; n++) {
      const s = c.createBufferSource(), g = c.createGain(); s.buffer = buf; s.playbackRate.value = n % 4 === 0 ? 0.8 : 1; g.gain.value = n % 4 === 0 ? 0.4 : 0.22
      s.connect(g); g.connect(out); s.start(c.currentTime + 0.25 + n * BK.BEAT); MK.ticks.push(s)
    }
  }
  function stopTicks() { const c = Snd.ctx; for (const s of MK.ticks) { try { s.stop() } catch (e) {} } MK.ticks = []; if (MK.tickBus) { try { MK.tickBus.disconnect() } catch (e) {} MK.tickBus = null } }
  async function mkLoopBuild() {
    const c = Snd.ctx; if (!c) return null
    const bufs = await Promise.all(BK.PADS.map(p => getBuf(p.url)))
    const arr = BK.mix(mkEv(), bufs.map(b => b ? b.getChannelData(0) : null), c.sampleRate)
    const buf = c.createBuffer(1, arr.length, c.sampleRate); buf.getChannelData(0).set(arr)
    return buf
  }
  function stopMkLoop() {
    const l = MK.loop; MK.loop = null; if (!l || !Snd.ctx) return
    const t = Snd.ctx.currentTime
    try { l.g.gain.cancelScheduledValues(t); l.g.gain.setValueAtTime(l.g.gain.value, t); l.g.gain.linearRampToValueAtTime(0.0001, t + 0.1); l.src.stop(t + 0.12) } catch (e) {}
  }
  async function mkLoopStart() {
    stopMkLoop()
    const c = Snd.ctx; if (!c || MK.stage !== 'review' || !MK.q.length) return
    const my = (MK.loopTok = (MK.loopTok || 0) + 1)
    const buf = await mkLoopBuild(); if (!buf || my !== MK.loopTok || MK.stage !== 'review') return
    const src = c.createBufferSource(), g = c.createGain(); src.buffer = buf; src.loop = true; src.loopStart = 0; src.loopEnd = buf.length / buf.sampleRate
    g.gain.value = BEAT_VOL; src.connect(g); g.connect(Snd.master)
    MK.loopP0 = pnow() + 0.05; src.start(c.currentTime + 0.05)
    MK.loop = { src, g }
  }
  async function openMaker() {
    if (S.view === 'vMaker' || (S.phase && S.phase.k === 'starting')) return
    Snd.init(); stopBeat(); Snd.loop('amb', null, 0, 0.3); $('crowd').classList.remove('hype')
    show('vMaker'); S.phase = { k: 'maker' }
    mkReset()
    try { await Promise.all([...BK.PADS.map(p => getBuf(p.url)), getBuf(TICK)]) } catch (e) {}
  }
  function mkReset() { stopTicks(); stopMkLoop(); MK.loopTok = (MK.loopTok || 0) + 1; MK.stage = 'idle'; MK.raw = []; MK.q = []; drawMk() }
  async function mkStart() {
    Snd.init(); const c = Snd.ctx; if (!c) return
    try { await Promise.all([...BK.PADS.map(p => getBuf(p.url)), getBuf(TICK)]) } catch (e) {}
    if (c.state !== 'running') { try { await c.resume() } catch (e) {} }
    stopTicks(); stopMkLoop(); MK.loopTok = (MK.loopTok || 0) + 1
    MK.raw = []; MK.q = []; MK.taps = 0
    MK.p0 = pnow() + 0.25; MK.rec0 = MK.p0 + 4 * BK.BEAT
    scheduleTicks(); MK.stage = 'count'; drawMk(); ev('mk', 'count')
  }
  function mkFinish() {
    stopTicks()
    MK.q = BK.quantize(MK.raw); MK.stage = 'review'; drawMk(); mkLoopStart()
    ev('mk', `review:${MK.raw.length}:${MK.q.length}`)
  }
  function mkAbort() { mkReset() }
  function mkGo() {
    if (MK.stage !== 'review' || MK.q.length < BK.MIN_HITS) return
    S.beatSrc = 'own'; S.ownEv = mkEv(); S.beatInfo = BK.rate(MK.q)
    save.beat = { raw: MK.raw.map(h => ({ pad: h.pad, t: +h.t.toFixed(3) })), useQ: MK.useQ }; store()
    startBattle()
  }
  function mkUseLast() {
    const b = save.beat; if (!b || !Array.isArray(b.raw) || !b.raw.length) return
    MK.raw = b.raw.filter(h => h && h.pad >= 0 && h.pad < BK.PADS.length && isFinite(h.t)); MK.q = BK.quantize(MK.raw); MK.useQ = b.useQ !== false
    if (MK.q.length < BK.MIN_HITS) return
    MK.stage = 'review'; mkGo()
  }
  $('mkRec').onclick = () => { if (MK.stage === 'review' && MK.q.length >= BK.MIN_HITS) mkGo(); else if (MK.stage === 'idle' || MK.stage === 'review') mkStart() }
  $('mkRedo').onclick = () => { if (MK.stage === 'review') mkStart() }
  $('mkFix').onclick = () => { if (MK.stage !== 'review') return; MK.useQ = !MK.useQ; drawMk(); mkLoopStart() }
  $('mkSkip').onclick = () => { S.beatSrc = 'omakase'; S.ownEv = null; S.beatInfo = null; mkReset(); startBattle() }
  $('mkLast').onclick = mkUseLast
  $('bBeat2').onclick = () => openMaker()

  function drawMk() {
    const t = T().mk, st = MK.stage, review = st === 'review', n = MK.q.length, busy = st === 'count' || st === 'rec'
    $('mkT').textContent = t.title
    $('mkHint').textContent = st === 'idle' ? t.hint : ''
    BK.PADS.forEach((p, i) => { $('mkPads').children[i].firstChild.textContent = lang === 'ja' ? p.ja : p.en })
    const thin = review && n < BK.MIN_HITS
    $('mkRec').hidden = busy; $('mkStat').hidden = !busy
    $('mkRec').textContent = review ? (thin ? t.redo : t.go) : t.rec
    $('mkSub').hidden = !review || thin
    $('mkRedo').textContent = t.redo
    $('mkFix').innerHTML = `${t.fix}<b>${MK.useQ ? t.on : t.off}</b>`
    $('mkSkip').textContent = t.skip
    $('mkLast').hidden = !(save.beat && Array.isArray(save.beat.raw) && save.beat.raw.length)
    $('mkLast').textContent = t.last
    $('mkFoot').style.visibility = busy ? 'hidden' : ''
    const info = $('mkInfo')
    if (review) {
      const r = BK.rate(MK.q)
      info.textContent = thin ? (MK.raw.length ? t.thin : t.none) : BK.line(r, lang) + (n < BK.THIN_HITS ? '　' + t.sparse : '')
      info.classList.toggle('warn', thin)
    } else { info.textContent = ''; info.classList.remove('warn') }
    if (!busy) $('mkTime').innerHTML = review ? '' : '12.8<small>s</small>'
    mkDots(-1, false)
  }
  function mkDots(idx, past) {
    const dots = $('mkDots').querySelectorAll('i')
    dots.forEach((d, i) => { d.classList.toggle('on', i === idx); d.classList.toggle('past', past && i < idx) })
  }
  function tickMaker() {
    const c = Snd.ctx, st = MK.stage; if (!c) return
    if ((st === 'count' || st === 'rec') && (Snd.away || c.state === 'closed')) { mkAbort(); return }
    const now = pnow(), t = T().mk
    if (st === 'count') {
      const left = Math.max(0, Math.ceil((MK.rec0 - now) / BK.BEAT))
      const k = Math.min(4, left)
      if ($('mkStat').dataset.k !== 'c' + k) { $('mkStat').dataset.k = 'c' + k; $('mkStat').innerHTML = `${t.ready}<b>${k}</b>` }
      $('mkTime').innerHTML = '12.8<small>s</small>'
      if (now >= MK.rec0) { MK.stage = 'rec'; ev('mk', 'rec') }
    } else if (st === 'rec') {
      const p = now - MK.rec0, left = Math.max(0, BK.LOOP - p)
      if ($('mkStat').dataset.k !== 'rec') { $('mkStat').dataset.k = 'rec'; $('mkStat').innerHTML = `<svg viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="7"/></svg>${t.recNow}` }
      $('mkTime').innerHTML = left.toFixed(1) + '<small>s</small>'
      mkDots(Math.min(15, Math.floor(p / BK.BEAT)), true)
      if (p >= BK.LOOP + 0.05) { $('mkStat').dataset.k = ''; mkFinish() }
    } else if (st === 'review' && MK.loop) {
      const p = ((now - MK.loopP0) % BK.LOOP + BK.LOOP) % BK.LOOP
      mkDots(now >= MK.loopP0 ? Math.floor(p / BK.BEAT) : -1, false)
    }
  }

  // ---- 1小節の並べ方: 締めの言葉の最後が小節の最後の16分に来るよう右に寄せる ----
  function layout(parts) {
    // parts: [{ id, moras }]
    const tot = parts.reduce((s, p) => s + p.moras, 0)
    if (tot > 16) { const r = tot / 16; let i = 0; return { rate: r, pos: parts.map(p => { const x = i; i += p.moras; return x / r }) } }
    const gap = tot <= 14 ? 1 : 0
    const pos = []; let i = 16 - tot - gap
    parts.forEach((p, k) => { if (k === parts.length - 1) i = 16 - p.moras; pos.push(i); i += p.moras })
    return { rate: 1, pos }
  }

  // 声を拍に置く（本番の再生と、確かめ用の書き出しで同じ処理を使う）
  // plan: [{ bar, parts:[{id,moras}] }]、barTime(n) は音の時刻
  async function scheduleVocals(ctx, dest, plan, barTime, opt = {}) {
    const bus = ctx.createGain(); bus.gain.value = 1.0
    const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 110
    const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -22; comp.ratio.value = 4; comp.attack.value = 0.004; comp.release.value = 0.16; comp.knee.value = 8
    const out = ctx.createGain(); out.gain.value = 1.0
    bus.connect(hp); hp.connect(comp); comp.connect(out); out.connect(dest)
    // 短い跳ね返り（ラップの声の定番の重ね）と、狭い部屋の響き
    const dl = ctx.createDelay(1); dl.delayTime.value = STEP * 0.6; const dg = ctx.createGain(); dg.gain.value = 0.14; const dlp = ctx.createBiquadFilter(); dlp.type = 'lowpass'; dlp.frequency.value = 3200
    comp.connect(dl); dl.connect(dlp); dlp.connect(dg); dg.connect(dest)
    const cv = ctx.createConvolver(); const n = Math.floor(ctx.sampleRate * 0.7), ir = ctx.createBuffer(2, n, ctx.sampleRate)
    let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647) * 2 - 1
    for (let ch = 0; ch < 2; ch++) { const d = ir.getChannelData(ch); for (let i = 0; i < n; i++) d[i] = rnd() * Math.pow(1 - i / n, 4) }
    cv.buffer = ir; const cg = ctx.createGain(); cg.gain.value = 0.1; comp.connect(cv); cv.connect(cg); cg.connect(dest)
    const nodes = [], marks = []
    for (const b of plan) {
      const lay = layout(b.parts), t0 = barTime(b.bar), step = STEP / lay.rate
      const bufs = await Promise.all(b.parts.map(p => getBuf(vurl(p.id), ctx)))
      const starts = b.parts.map((p, k) => t0 + lay.pos[k] * STEP)
      b.parts.forEach((p, k) => {
        const buf = bufs[k]; if (!buf) return
        const vowel = onset(buf) + (VO[p.id] ? VO[p.id][1] : 0.05)
        const at = starts[k] - vowel / lay.rate
        const s = ctx.createBufferSource(); s.buffer = buf; s.playbackRate.value = lay.rate
        const g = ctx.createGain(); const end = k < b.parts.length - 1 ? starts[k + 1] - 0.015 : at + buf.duration / lay.rate
        g.gain.setValueAtTime(0, Math.max(0, at)); g.gain.linearRampToValueAtTime(p.gain || 1, Math.max(0, at) + 0.006)
        g.gain.setValueAtTime(p.gain || 1, Math.max(at + 0.01, end - 0.03)); g.gain.linearRampToValueAtTime(0, end + 0.01)
        s.connect(g); g.connect(bus); s.start(Math.max(0, at)); s.stop(end + 0.05)
        nodes.push(s); marks.push({ bar: b.bar, k, at: starts[k], dur: p.moras * step })
      })
    }
    return { nodes, marks, out: bus }
  }

  // ---- 対戦の流れ ----
  function pickRival() {
    let i = Math.floor(Math.random() * D.RIVALS.length)
    if (i === save.rivalIdx) i = (i + 1 + Math.floor(Math.random() * (D.RIVALS.length - 1))) % D.RIVALS.length
    if (q.get('rival')) i = Math.max(0, D.RIVALS.findIndex(r => r.id === q.get('rival')))
    save.rivalIdx = i; store()
    const rv = D.RIVALS[i], li = q.get('line') != null ? +q.get('line') : Math.floor(Math.random() * rv.lines.length)
    return [rv, li]
  }
  const rivalParts = (rv, li) => rv.lines[li].map((s, k) => { const [t, r] = s.split('|'), id = `r_${rv.id}${li}${k}`; return { id, t, r, moras: VO[id] ? VO[id][0] : R.moras(r), en: '' } })

  async function startBattle() {
    if (S.starting || !['idle', 'result', 'maker'].includes(S.phase.k)) return
    S.starting = true; setTimeout(() => { S.starting = false }, 600); S.phase = { k: 'starting' }
    Snd.init(); Snd.play('ok', { vol: 0.5, jitter: 0 })
    stopBeat(); stopMkLoop()
    const [rv, li] = pickRival()
    S.rival = rv; S.li = li; S.line = rivalParts(rv, li); S.target = { t: S.line[2].t, r: S.line[2].r }
    S.bars = [0, 1, 2, 3].map(() => ({ A: null, B: null, C: null, sc: null })); S.bar = 0; S.slot = 0; S.used = new Set(); S.results = []; S.song = null; S.events = []
    // 相手の声とビートを先に読む
    const pre = [S.beatSrc === 'own' ? Promise.all(BK.PADS.map(p => getBuf(p.url))) : getBuf('snd/beat.mp3'), ...S.line.map(p => getBuf(vurl(p.id)))]
    show('vStage'); $('bSkip').hidden = true; $('judges').classList.remove('on')
    $('who').innerHTML = `${lang === 'ja' ? rv.name : rv.en}<small>${lang === 'ja' ? rv.intro : rv.introEn}</small>`
    $('lyr').innerHTML = ''; $('lyr').classList.add('big'); setMC(rv.color, false)
    $('vs').innerHTML = `${T().vs}<small>${lang === 'ja' ? rv.name : rv.en}</small>`; $('vs').classList.remove('on'); void $('vs').offsetWidth; $('vs').classList.add('on')
    try { await Promise.all(pre) } catch (e) {}
    const ac = await startBeat().catch(() => null)
    S.beat = { c0: clock() + 0.12, ac }
    Snd.loop('amb', 'snd/crowd.mp3', 0.1)
    // 1小節目はビートだけ、2小節目で相手が歌う
    const plan = [{ bar: 1, parts: S.line.map(p => ({ id: p.id, moras: p.moras })) }]
    S.rivalMarks = null
    if (ac) scheduleVocals(Snd.ctx, Snd.master, plan, (n) => ac.a0 + n * BAR).then(r => { S.rivalVox = r }).catch(() => {})
    S.rivalMarks = plan[0]
    S.phase = { k: 'rival', until: barAt(2.0) }
    drawKaraoke([{ cls: 'rv', bar: 1, parts: S.line }])
    ev('rival', rv.id + li)
  }

  // ---- 言葉を選ぶ ----
  const shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1));[a[i], a[j]] = [a[j], a[i]] } return a }
  function candidates(kind) {
    const tg = S.target.r, free = (arr) => arr.filter(w => !S.used.has(w.id))
    if (kind === 'A') return shuffle(free(D.A)).slice(0, 12)
    if (kind === 'B') {
      const all = shuffle(free(D.B)), good = all.filter(w => R.tail(w.r, tg) >= 2).slice(0, 2)
      return shuffle(good.concat(all.filter(w => !good.includes(w)).slice(0, 12 - good.length)))
    }
    const all = shuffle(free(D.C).filter(w => w.t !== S.target.t)), by = (n) => all.filter(w => Math.min(5, R.tail(w.r, tg)) === n)
    const top = [5, 4, 3].map(by).find(a => a.length) || []
    const pick = []
    pick.push(...top.slice(0, 1))
    pick.push(...by(3).filter(w => !pick.includes(w)).slice(0, 2))
    pick.push(...by(2).filter(w => !pick.includes(w)).slice(0, 3))
    if (Math.random() < 0.4) { const tw = D.C.find(w => w.t === S.target.t); if (tw && !S.used.has(tw.id)) pick.push(tw) }
    pick.push(...all.filter(w => !pick.includes(w) && R.tail(w.r, tg) <= 1).slice(0, 13 - pick.length))
    return shuffle(pick)
  }

  function beginPicks() {
    show('vBattle')
    setBeatMuffle(true)
    const t = T(), rv = S.rival
    $('rvDot').style.background = rv.color; $('rvName').textContent = lang === 'ja' ? rv.name : rv.en
    $('rvIntro').textContent = S.line.map(p => lang === 'ja' ? p.t : R.romaji(p.r)).join(' ')
    $('odaiW').textContent = lang === 'ja' ? S.target.t : R.romaji(S.target.r)
    $('odaiR').textContent = lang === 'ja' ? S.target.r : (D.C.find(c => c.t === S.target.t) || {}).en || ''
    $('odaiV').innerHTML = R.vowels(S.target.r).map(v => `<i>${v}</i>`).join('')
    $('steps').innerHTML = '<i></i>'.repeat(16)
    renderBook(); nextSlot()
  }

  function nextSlot() {
    const kind = SLOTS[S.slot]
    S.cands = candidates(kind); S.slotT0 = clock()
    const t = T()
    $('slotLbl').textContent = (S.first && S.bar === 0 && S.slot === 0) ? (lang === 'ja' ? '流れてくる言葉をタップ' : 'Tap a flying word') : `${t.bar} ${S.bar + 1}  ${[t.pickA, t.pickB, t.pickC][S.slot]}`
    spawnWords(S.cands)
    renderBook()
    S.cands.forEach(w => fetchAB(vurl(w.id)).catch(() => {}))
    S.phase = { k: 'pick' }
  }

  function spawnWords(list) {
    const fl = $('flow'); fl.querySelectorAll('.w').forEach(n => n.remove())
    const W = fl.clientWidth, H = fl.clientHeight
    const lanes = Math.max(4, Math.min(8, Math.floor(H / 48)))
    const laneH = H / lanes
    S.words = list.map((w, i) => {
      const el = document.createElement('div'); el.className = 'w'
      const s = sub(w)
      el.innerHTML = disp(w) + (s ? `<small>${s}</small>` : '')
      el.dataset.i = i
      fl.appendChild(el)
      return { w, el, lane: i % lanes, k: Math.floor(i / lanes), wd: 0 }
    })
    const perLane = []; S.words.forEach(o => { (perLane[o.lane] = perLane[o.lane] || []).push(o) })
    const span = W + 170
    perLane.forEach((arr, li) => {
      const dir = li % 2 ? 1 : -1, sp = (34 + Math.random() * 30) * (W / 390)
      const off = Math.random() * span
      arr.forEach((o, j) => { o.dir = dir; o.sp = sp; o.x0 = off + j * span / arr.length; o.y = li * laneH + (laneH - 44) / 2 + (Math.random() * 8 - 4); o.rot = (Math.random() * 6 - 3).toFixed(1) })
    })
    S.flowW = W; S.span = span
    S.words.forEach(o => { o.wd = o.el.offsetWidth })
    placeWords()
  }
  function placeWords() {
    if (!S.words.length) return
    const el0 = $('flow'), W = el0.clientWidth
    if (W !== S.flowW) { S.flowW = W; S.span = W + 170 }
    const t = clock() - S.slotT0
    for (const o of S.words) {
      if (o.done) continue
      let x = (o.x0 + o.dir * o.sp * t) % S.span; if (x < 0) x += S.span
      x -= 150
      o.x = x
      o.el.style.transform = `translate(${x.toFixed(1)}px,${o.y.toFixed(1)}px) rotate(${o.rot}deg)`
    }
  }
  $('flow').addEventListener('pointerdown', (e) => {
    const el = e.target.closest('.w'); if (!el || S.phase.k !== 'pick') return
    e.preventDefault(); choose(+el.dataset.i, 'tap')
  })

  function choose(i, how) {
    if (S.phase.k !== 'pick') return
    const o = i >= 0 ? S.words[i] : null
    const kind = SLOTS[S.slot], dt = clock() - S.slotT0
    let w, fill = false
    if (o) { w = o.w; o.done = true; o.el.classList.add('picked'); S.used.add(w.id) } else { w = D.FILL[(S.bar * 3 + S.slot) % D.FILL.length]; fill = true }
    S.bars[S.bar][kind] = { w, dt, fill }
    ev('pick', `${S.bar}${kind}:${w.t}${fill ? '(fill)' : ''}:${dt.toFixed(1)}`)
    if (!fill) { Snd.play('pen', { vol: 0.5 }); previewWord(w) }
    S.words.forEach(x => { if (!x.done) x.el.classList.add('gone') })
    S.phase = { k: 'wait' }
    renderBook()
    if (kind === 'C') { scoreBar(S.bar); S.phase = { k: 'bar', until: clock() + 1.05 } }
    else S.phase = { k: 'gap', until: clock() + 0.28 }
  }
  async function previewWord(w) {
    try { if (!Snd.ctx || Snd.away) return; const b = await getBuf(vurl(w.id)); const s = Snd.ctx.createBufferSource(), g = Snd.ctx.createGain(); s.buffer = b; g.gain.value = 0.55; s.connect(g); g.connect(Snd.sfxBus); s.start() } catch (e) {}
  }

  // 1小節の点
  function scoreOf(bar, i, tg) {
    const A = bar.A, B = bar.B, C = bar.C
    const parrot = !C.fill && C.w.t === tg.t
    const L = C.fill || parrot ? 0 : Math.min(5, R.tail(C.w.r, tg.r))
    let rh = RH[L] * (i === 3 ? 2 : 1)
    const innerL = B && !B.fill ? R.tail(B.w.r, tg.r) : 0
    const inner = innerL >= 2 ? 40 * (Math.min(4, innerL) - 1) : 0
    const fv = [A, B, C].map(x => x && !x.fill ? R.vowels(x.w.r)[0] : null)
    const head = fv[0] && fv[0] === fv[1] && fv[1] === fv[2] ? 80 : 0
    const flow = [A, B, C].reduce((s, x) => s + (x && !x.fill ? Math.round(30 * Math.max(0, 1 - x.dt / SLOT_SEC)) : 0), 0)
    const pen = parrot ? -50 : 0
    return { L, rh, inner, head, flow, parrot, total: Math.max(0, rh + inner + head + flow + pen) }
  }
  function scoreBar(i) {
    const sc = scoreOf(S.bars[i], i, S.target); S.bars[i].sc = sc
    const t = T(), pop = $('pop')
    if (sc.parrot) pop.innerHTML = `${t.parrot}<small>${t.boo}</small>`
    else if (sc.L >= 2) pop.innerHTML = `${t.rhyme(sc.L)}<small>+${sc.total}${i === 3 ? '  ' + t.punch : ''}</small>`
    else pop.innerHTML = `<small>+${sc.total}</small>`
    pop.classList.remove('on'); void pop.offsetWidth; pop.classList.add('on')
    if (sc.L >= 4) { Snd.play('roar', { vol: 0.7 }); crowd(2) } else if (sc.L === 3) { Snd.play('roar', { vol: 0.4, rate: 1.05 }); crowd(1) } else if (sc.L <= 1) Snd.play('ooh', { vol: 0.45 })
    ev('bar', `${i}:L${sc.L}:${sc.total}`)
    renderBook()
  }
  let crowdT = 0
  function crowd(lv) { const c = $('crowd'); c.classList.toggle('hype', lv >= 2); c.classList.add('jump'); crowdT = clock() + (lv >= 2 ? 0.9 : 0.3) }

  function renderBook() {
    const t = T()
    $('book').innerHTML = S.bars.map((b, i) => {
      const cur = i === S.bar && S.view === 'vBattle'
      const cells = SLOTS.map((k, j) => {
        const x = b[k]
        if (x) return `<span class="sl${x.fill ? ' fill' : ''}">${disp(x.w)}</span>`
        const now = cur && j === S.slot && S.phase && S.phase.k === 'pick'
        return `<span class="sl blank${now ? ' now' : ''}">${'＿'.repeat(j === 2 ? 3 : 2)}</span>`
      }).join('')
      let st = ''
      if (b.sc) st = b.sc.parrot ? `<span class="stamp zero">${t.parrot}</span>` : b.sc.L >= 2 ? `<span class="stamp${b.sc.L >= 4 ? ' big' : ''}">${t.rhyme(b.sc.L)}</span>` : `<span class="stamp zero">${b.sc.total}</span>`
      return `<div class="ln${cur ? ' cur' : ''}"><span class="no">${i + 1}</span><span class="cells">${cells}</span>${st}</div>`
    }).join('')
  }

  function drawSteps() {
    const el = $('steps'); if (!el.children.length) return
    const left = S.phase.k === 'pick' ? Math.max(0, 1 - (clock() - S.slotT0) / SLOT_SEC) : 0
    const n = Math.ceil(left * 16)
    for (let i = 0; i < 16; i++) { const c = el.children[i]; c.classList.toggle('on', i < n); c.classList.toggle('late', n <= 4) }
  }

  // ---- 曲 ----
  function karaokeRows() {
    const rows = [{ cls: 'rv', bar: 0, parts: S.line }]
    S.bars.forEach((b, i) => rows.push({ cls: '', bar: i + 1, parts: SLOTS.map(k => ({ ...b[k].w, fill: b[k].fill, id: b[k].w.id })), sc: b.sc }))
    return rows
  }
  function drawKaraoke(rows) {
    S.krows = rows
    $('lyr').innerHTML = rows.map((r, ri) => `<div class="kl ${r.cls}" style="--rv:${S.rival.color}" data-r="${ri}">` + r.parts.map((p, k) => `<span class="k${k === 2 ? ' end' : ''}">${lang === 'ja' ? (p.t + (p.p || '')) : R.romaji(p.r + (p.p || ''))}${lang === 'en' && p.en ? `<small>${p.en}</small>` : ''}</span>`).join('') + '</div>').join('')
  }
  async function startSong() {
    S.phase = { k: 'songWait' }
    show('vStage'); $('vs').classList.remove('on'); $('judges').classList.remove('on'); $('judges').innerHTML = ''
    $('who').innerHTML = `${T().song}<small>${lang === 'ja' ? S.rival.name : S.rival.en} ${T().vs} ${lang === 'ja' ? 'お前' : 'YOU'}</small>`
    $('lyr').classList.remove('big'); drawKaraoke(karaokeRows())
    $('bSkip').hidden = false
    // 次の小節の頭から: 0小節目=相手の小節、1〜4=自分、5=締め
    const n0 = Math.ceil(barNow() + 0.35)
    S.songBar0 = n0
    const plan = S.krows.map(r => ({ bar: n0 + r.bar, parts: r.parts.map(p => ({ id: p.id, moras: VO[p.id] ? VO[p.id][0] : R.moras(p.r + (p.p || '')), gain: r.cls === 'rv' ? 0.85 : 1 })) }))
    S.songPlan = plan
    const ac = S.beat && S.beat.ac
    if (ac && Snd.ctx) {
      setBeatMuffle(false, Math.max(0.2, (barAt(n0) - clock()) * 0.9))
      try { S.song = await scheduleVocals(Snd.ctx, Snd.master, plan, (n) => toAudio(barAt(n))) } catch (e) { S.song = null }
    }
    S.phase = { k: 'song', n0, end: barAt(n0 + 5.25), reacted: {} }
    ev('song', n0)
  }
  function stopSong() {
    if (S.song) S.song.nodes.forEach(s => { try { s.stop() } catch (e) {} })
    if (S.song && S.song.out && Snd.ctx) { try { S.song.out.gain.setValueAtTime(0, Snd.ctx.currentTime) } catch (e) {} }
  }
  $('bSkip').onclick = () => { if (S.phase.k === 'song') { stopSong(); S.phase.end = clock(); ev('skip', 1) } }

  function tickSong() {
    const P = S.phase, nb = barNow() - P.n0
    if (nb < 0.9) setMC(S.rival.color, false); else setMC('#f2b33d', true)
    // カラオケ: 今歌っている言葉を光らせる
    const rows = $('lyr').children
    S.krows.forEach((r, ri) => {
      const lay = layout(r.parts.map(p => ({ moras: VO[p.id] ? VO[p.id][0] : 3 })))
      const row = rows[ri]; if (!row) return
      const inBar = nb - r.bar
      row.classList.toggle('done', inBar >= 1)
      r.parts.forEach((p, k) => { const on = inBar >= 0 && inBar * 16 >= lay.pos[k] - 0.2; row.children[k].classList.toggle('on', on) })
      // 締めの言葉を歌い終えたら客が反応する
      if (r.cls !== 'rv' && inBar >= 1 && !P.reacted[ri]) { P.reacted[ri] = 1; const L = r.sc ? r.sc.L : 0; if (L >= 4) { Snd.play('roar', { vol: 0.55 }); crowd(2) } else if (L === 3) { Snd.play('roar', { vol: 0.3 }); crowd(1) } else if (L <= 1) Snd.play('ooh', { vol: 0.3 }) }
    })
    // 拍で客が揺れる
    if (clock() > crowdT) { const ph = (barNow() * 4) % 1; $('crowd').classList.toggle('jump', ph < 0.12); if (ph >= 0.12) $('crowd').classList.remove('hype') }
    if (clock() >= P.end) judge()
  }

  let mcKey = ''
  function setMC(c, me) { const k = c + me; if (k === mcKey) return; mcKey = k; const el = $('mc'); el.style.setProperty('--mcc', c); el.classList.toggle('me', me) }

  // ---- 判定と結果 ----
  function judge() {
    const total = S.bars.reduce((s, b) => s + (b.sc ? b.sc.total : 0), 0)
    const rv = S.rival, th = [0.85, 1, 1.15].map(f => rv.score * f)
    const votes = th.map(x => total >= x ? 1 : 0)
    const won = votes.reduce((a, b) => a + b, 0) >= 2
    S.phase = { k: 'judge', until: clock() + 2.4, won, total, votes }
    $('bSkip').hidden = true
    $('judges').innerHTML = votes.map(v => `<div class="jd"><svg viewBox="0 0 60 90"><circle cx="30" cy="20" r="12" fill="#0a080a"/><path d="M10 90V50q0-14 20-14t20 14v40z" fill="#0a080a"/><g class="flag"><path d="M30 70V8" stroke="#ddd" stroke-width="2"/><path d="M30 8h24v16H30z" fill="${v ? '#f2b33d' : rv.color}"/></g></svg></div>`).join('')
    $('judges').classList.add('on')
    ;[...$('judges').children].forEach((el, i) => setTimeout(() => el.classList.add('up'), 400 + i * 350))
    setBeatMuffle(true, 1.2)
    ev('judge', `${total}:${votes.join('')}`)
  }
  function finish() {
    const P = S.phase
    const rank = [...D.RANKS].reverse().find(r => P.total >= r[0])
    // 図鑑に足す
    const fresh = []
    S.bars.forEach(b => { const C = b.C; if (!C || C.fill) return; const L = R.tail(C.w.r, S.target.r); const k = S.target.t + '|' + C.w.id; if (L >= 3 && C.w.t !== S.target.t && !save.dex[k]) { save.dex[k] = Math.min(5, L); fresh.push(C.w) } })
    save.plays++; save.best = Math.max(save.best, P.total); store()
    S.first = false
    const res = { total: P.total, won: P.won, votes: P.votes, rank, rival: S.rival, bars: S.bars, target: S.target, fresh, beat: S.beatSrc === 'own' ? S.beatInfo : null }
    S.lastResult = res
    Snd.play(P.won ? 'win' : 'lose', { vol: 0.6, jitter: 0 }); if (P.won) Snd.play('applause', { vol: 0.5, jitter: 0, delay: 0.3 })
    renderResult(res); show('vResult')
    S.phase = { k: 'result' }
    ev('result', `${P.total}:${rank[1]}:${P.won ? 'W' : 'L'}`)
  }
  function renderResult(res) {
    const t = T(), rvn = lang === 'ja' ? res.rival.name : res.rival.en
    $('rWL').textContent = res.won ? t.win : t.lose; $('rWL').className = res.won ? '' : 'lose'
    $('rVs').textContent = `${t.round}  ${rvn} ${t.vs} ${lang === 'ja' ? 'お前' : 'YOU'}  ${res.votes.reduce((a, b) => a + b, 0)}-${3 - res.votes.reduce((a, b) => a + b, 0)}`
    $('rRank').innerHTML = lang === 'ja' ? `${res.rank[1]}<small>ラッパー</small>` : `${res.rank[2]}<small>Rapper</small>`
    $('rScore').innerHTML = `<b>${res.total}</b>${t.score}`
    $('rLyr').innerHTML = res.bars.map(b => `<div>${SLOTS.slice(0, 2).map(k => disp(b[k].w)).join(' ')} <em>${disp(b.C.w)}</em></div>`).join('')
    $('rBeat').hidden = !res.beat; $('rBeat').textContent = res.beat ? BK.line(res.beat, lang) : ''
    $('rNew').textContent = res.fresh.length ? `${t.dex} +${res.fresh.length}  ${res.fresh.map(w => lang === 'ja' ? w.t : R.romaji(w.r)).join(' / ')}` : ''
    const [n, m] = dexCount(); $('bDex2N').textContent = n + '/' + m; $('bDexN').textContent = n + '/' + m
  }

  // 共有の画像（対戦後のフライヤー 1080x1080）
  async function shareImage(res) {
    const cv = document.createElement('canvas'); cv.width = 1080; cv.height = 1080; const g = cv.getContext('2d')
    try { await Promise.all([document.fonts.load('80px "Reggae One"', 'ラッパー級'), document.fonts.load('40px "Yusei Magic"', '冷蔵庫')]) } catch (e) {}
    g.fillStyle = '#141114'; g.fillRect(0, 0, 1080, 1080)
    const gr = g.createRadialGradient(540, -100, 50, 540, 200, 900); gr.addColorStop(0, 'rgba(255,214,140,.35)'); gr.addColorStop(1, 'rgba(255,214,140,0)'); g.fillStyle = gr; g.fillRect(0, 0, 1080, 1080)
    g.save(); g.translate(540, 560); g.rotate(0.02); g.fillStyle = '#f3efe4'; g.fillRect(-440, -420, 880, 840)
    g.strokeStyle = '#a9bcd8'; g.lineWidth = 2; for (let y = -200; y < 400; y += 62) { g.beginPath(); g.moveTo(-440, y); g.lineTo(440, y); g.stroke() }
    g.strokeStyle = '#d4493a'; g.beginPath(); g.moveTo(-380, -420); g.lineTo(-380, 420); g.stroke()
    const t = T(), rvn = lang === 'ja' ? res.rival.name : res.rival.en
    g.fillStyle = '#4a4652'; g.font = '900 30px "Zen Kaku Gothic New",sans-serif'; g.fillText(`${lang === 'ja' ? 'ラッパー選手権' : 'RAPPER SHOWDOWN'}  ${t.vs} ${rvn}`, -350, -350)
    g.fillStyle = '#1c1a22'; g.font = '92px "Reggae One",sans-serif'; g.fillText(lang === 'ja' ? res.rank[1] : res.rank[2], -350, -240)
    g.font = '40px "Reggae One",sans-serif'; g.fillStyle = '#4a4652'; g.fillText(lang === 'ja' ? 'ラッパー' : 'Rapper', -350, -185)
    g.fillStyle = '#d4493a'; g.font = '80px "Reggae One",sans-serif'; g.fillText(String(res.total), 120, -240); g.font = '900 32px "Zen Kaku Gothic New",sans-serif'; g.fillText(t.score, 120 + g.measureText(String(res.total)).width + 140, -240)
    g.save(); g.translate(300, -330); g.rotate(0.16); g.strokeStyle = res.won ? '#d4493a' : '#5d5866'; g.fillStyle = g.strokeStyle; g.lineWidth = 6; g.strokeRect(-20, -54, 190, 76); g.font = '58px "Reggae One",sans-serif'; g.fillText(res.won ? t.win : t.lose, -4, 8); g.restore()
    g.font = '46px "Yusei Magic",sans-serif'
    res.bars.forEach((b, i) => { const y = -78 + i * 124; g.fillStyle = '#1c1a22'; const head = SLOTS.slice(0, 2).map(k => disp(b[k].w)).join(' ') + ' '; g.fillText(head, -350, y); g.fillStyle = '#d4493a'; g.fillText(disp(b.C.w), -350 + g.measureText(head).width, y); if (b.sc && b.sc.L >= 2) { g.font = '900 24px "Zen Kaku Gothic New",sans-serif'; g.fillText(t.rhyme(b.sc.L), 280, y - 40); g.font = '46px "Yusei Magic",sans-serif' } })
    if (res.beat) { g.fillStyle = '#4a4652'; g.font = '900 26px "Zen Kaku Gothic New",sans-serif'; g.fillText(BK.line(res.beat, lang), -350, 372) }
    g.restore()
    g.fillStyle = '#f2b33d'; g.font = '900 28px "Zen Kaku Gothic New",sans-serif'; g.fillText('tom3games.com', 60, 1050)
    return new Promise(ok => cv.toBlob(ok, 'image/jpeg', 0.9))
  }
  $('bPost').onclick = async () => {
    const res = S.lastResult; if (!res) return
    const t = T(), text = t.shareText(lang === 'ja' ? res.rank[1] : res.rank[2], res.total, lang === 'ja' ? res.rival.name : res.rival.en, res.won ? t.win : t.lose) + (lang === 'ja' ? ' #ラッパー選手権' : ' #RapperShowdown')
    try {
      const blob = await shareImage(res)
      const f = new File([blob], 'rapper-senshuken.jpg', { type: 'image/jpeg' })
      if (navigator.canShare && navigator.canShare({ files: [f] }) && /iPhone|iPad|Android/i.test(navigator.userAgent)) { await navigator.share({ files: [f], text: text + ' ' + SITE }); return }
    } catch (e) { if (e && e.name === 'AbortError') return }
    window.open('https://x.com/intent/post?text=' + encodeURIComponent(text) + '&url=' + encodeURIComponent(SITE), '_blank', 'noopener')
  }
  $('bAgain').onclick = () => { $('crowd').classList.remove('hype'); startBattle() }
  $('bStart').onclick = () => openMaker()

  // ---- 自動で遊ぶ（検査用）: best=一番合う言葉を1秒で / human=2〜4秒で7割は良い方 / random / none ----
  function autoStep() {
    const m = S.auto; if (!m || S.phase.k !== 'pick' || m === 'none') return
    const dt = clock() - S.slotT0
    const wait = m === 'best' ? 0.8 : m === 'random' ? 1.2 : (S.autoWait = S.autoWait || 2 + Math.random() * 2)
    if (dt < wait) return
    S.autoWait = 0
    const kind = SLOTS[S.slot], tg = S.target.r
    const sc = (w) => kind === 'C' ? (w.t === S.target.t ? -1 : R.tail(w.r, tg)) : kind === 'B' ? R.tail(w.r, tg) : 0
    let i
    if (m === 'random') i = Math.floor(Math.random() * S.words.length)
    else if (m === 'parrot') i = Math.max(0, S.words.findIndex(o => o.w.t === S.target.t))
    else { const order = S.words.map((o, j) => [sc(o.w) + Math.random() * 0.1, j]).sort((a, b) => b[0] - a[0]); i = m === 'best' || Math.random() < 0.7 ? order[0][1] : order[Math.floor(Math.random() * order.length)][1] }
    choose(i, 'auto')
  }

  // ---- 毎フレーム ----
  function frame() {
    tickClock()
    const P = S.phase || {}
    if (P.k === 'rival') {
      const nb = barNow() - 1
      const row = $('lyr').children[0]
      if (row) { const lay = layout(S.line.map(p => ({ moras: p.moras }))); S.line.forEach((p, k) => row.children[k] && row.children[k].classList.toggle('on', nb >= 0 && nb * 16 >= lay.pos[k] - 0.2)) }
      if (clock() >= P.until) beginPicks()
    } else if (P.k === 'pick') {
      placeWords(); drawSteps(); autoStep()
      if (clock() - S.slotT0 >= SLOT_SEC) choose(-1, 'timeout')
    } else if (P.k === 'gap') {
      placeWords()
      if (clock() >= P.until) { S.slot++; nextSlot() }
    } else if (P.k === 'bar') {
      if (clock() >= P.until) { if (S.bar < 3) { S.bar++; S.slot = 0; nextSlot() } else startSong() }
    } else if (P.k === 'maker') tickMaker()
    else if (P.k === 'song') tickSong()
    else if (P.k === 'judge') { if (clock() >= P.until) finish() }
    if (P.k !== 'song' && clock() > crowdT) { $('crowd').classList.remove('jump') }
    requestAnimationFrame(frame)
  }

  // ---- 読み込み ----
  async function boot() {
    const bars = [...$('lvl').children]
    let done = 0
    const need = ['snd/beat.mp3', 'snd/crowd.mp3', 'snd/pen1.mp3', 'snd/roar.mp3', 'snd/ooh.mp3', ...BK.PADS.map(p => p.url)]
    const total = need.length + 1
    const bump = () => { done++; const n = Math.round(done / total * bars.length); bars.forEach((b, i) => { b.classList.toggle('on', i < n); b.classList.toggle('hot', i >= 9) }) }
    const tasks = need.map(u => fetchAB(u).catch(() => {}).then(bump))
    tasks.push((document.fonts ? Promise.race([document.fonts.load('40px "Reggae One"', 'ラッパー選手権'), new Promise(r => setTimeout(r, 4000))]) : Promise.resolve()).catch(() => {}).then(bump))
    await Promise.race([Promise.all(tasks), new Promise(r => setTimeout(r, 12000))])
    $('loading').style.opacity = '0'; setTimeout(() => { $('loading').hidden = true }, 380)
    window.__rapReady = true
  }

  // 確かめ用: 最後の曲を OfflineAudioContext で書き出して WAV にする（本番と同じ並べ方の関数を使う）
  async function renderWav(plan, o = {}) {
    plan = plan || S.songPlan
    const n0 = plan[0].bar, bars = plan[plan.length - 1].bar - n0 + 2
    const sr = 44100, len = BAR * bars + 1
    const oc = new OfflineAudioContext(2, Math.ceil(sr * len), sr)
    const spec = await beatSpec(oc), K = spec.K
    const src = oc.createBufferSource(); src.buffer = spec.buf; src.loop = true; src.loopStart = K; src.loopEnd = K + spec.len
    const bg = oc.createGain(); bg.gain.value = o.noBeat ? 0 : BEAT_VOL; src.connect(bg); bg.connect(oc.destination); src.start(0.5, K)
    const vd = oc.createGain(); vd.gain.value = o.noVox ? 0 : 1; vd.connect(oc.destination)
    const res = await scheduleVocals(oc, vd, plan, (n) => 0.5 + (n - n0) * BAR)
    if (oc.__silent) oc.__silent.gain.value = 1   // 検査の無音化はオフラインの書き出しには不要（スピーカーにはつながらない）
    const out = await oc.startRendering()
    const L = out.getChannelData(0), Rr = out.getChannelData(1), N = L.length
    const ab = new ArrayBuffer(44 + N * 4), v = new DataView(ab)
    const ws = (o, s) => { for (let i = 0; i < s.length; i++) v.setUint8(o + i, s.charCodeAt(i)) }
    ws(0, 'RIFF'); v.setUint32(4, 36 + N * 4, true); ws(8, 'WAVE'); ws(12, 'fmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 2, true); v.setUint32(24, sr, true); v.setUint32(28, sr * 4, true); v.setUint16(32, 4, true); v.setUint16(34, 16, true); ws(36, 'data'); v.setUint32(40, N * 4, true)
    for (let i = 0; i < N; i++) { v.setInt16(44 + i * 4, Math.max(-1, Math.min(1, L[i])) * 32767, true); v.setInt16(46 + i * 4, Math.max(-1, Math.min(1, Rr[i])) * 32767, true) }
    let s = ''; const u8 = new Uint8Array(ab); for (let i = 0; i < u8.length; i += 32768) s += String.fromCharCode.apply(null, u8.subarray(i, i + 32768))
    return { b64: btoa(s), marks: res.marks.map(m => ({ ...m, at: m.at - 0.5 + 0 })), K, bar: BAR, n0 }
  }

  // ---- 検証の窓口 ----
  window.rap = {
    S, D, scoreOf, layout, candidates, renderWav, dexCount, DEX,
    state: () => ({ view: S.view, phase: S.phase && S.phase.k, bar: S.bar, slot: S.slot, words: S.words.filter(o => !o.done).length, total: S.lastResult && S.lastResult.total, rank: S.lastResult && S.lastResult.rank[1], won: S.lastResult && S.lastResult.won, events: S.events.slice(-30) }),
    wordXY: (i) => { const o = S.words[i]; if (!o || o.done) return null; const r = o.el.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2, w: r.width, h: r.height, t: o.w.t, inView: r.left >= 0 && r.right <= innerWidth } },
    pick: (i) => choose(i, 'api'),
    auto: (m) => { S.auto = m },
    dbg: { pause: (v = true) => { paused = v }, step: (n = 1) => { clk += n / 60 }, speed: (v) => { speed = v } },
    setLang: (l) => { lang = l; applyLang() },
    beat: {
      MK, BK, beatSpec,
      state: () => ({ stage: MK.stage, raw: MK.raw.length, q: MK.q.length, sounded: MK.sounded, voices: MK.voices.length, taps: MK.taps, useQ: MK.useQ, pos: pnow() - MK.rec0, loop: !!MK.loop, src: S.beatSrc, saved: !!save.beat }),
      // 検査用: 叩いた時刻を直接入れて見直しの画面にする
      inject: (list, useQ = true) => { stopTicks(); MK.raw = list.map(([pad, t]) => ({ pad, t })); MK.q = BK.quantize(MK.raw); MK.useQ = useQ; MK.stage = 'review'; if (S.view !== 'vMaker') { show('vMaker'); S.phase = { k: 'maker' } } drawMk(); return mkLoopStart() },
      hit: (i) => padHit(i),
    },
  }
  document.addEventListener('visibilitychange', () => { lastNow = performance.now() })

  initMaker(); applyLang(); drawMute(); show('vTitle')
  if (!S.phase) S.phase = { k: 'idle' }
  requestAnimationFrame(frame)
  boot()
})()
