// ビートメーカーの部品（音の鳴らし方は game.js。ここは拍・補正・ミックス・評価の計算だけ）
// 75BPM の 4小節 = 12.8秒 = 64 ステップ（16分）。叩いた時刻は raw（秒）と q（ステップ）の両方を持つ
window.BeatKit = (() => {
  const BPM = 75, BEAT = 60 / BPM, BAR = BEAT * 4, STEP = BAR / 16, STEPS = 64, LOOP = BAR * 4
  const MIN_HITS = 4, THIN_HITS = 12
  // 並びは画面のパッドの並び（3列×2行）。gain は鳴らす大きさ（単発の音は全部ピーク -1dB にそろえてある）
  const PADS = [
    { id: 'kick', ja: 'キック', en: 'Kick', url: 'snd/pad/kick.wav', gain: 1.0 },
    { id: 'snare', ja: 'スネア', en: 'Snare', url: 'snd/pad/snare.wav', gain: 0.85 },
    { id: 'hat', ja: 'ハイハット', en: 'Hi-hat', url: 'snd/pad/hat.wav', gain: 0.5 },
    { id: 'clap', ja: 'クラップ', en: 'Clap', url: 'snd/pad/clap.wav', gain: 0.8 },
    { id: 'bass', ja: 'ベース', en: 'Bass', url: 'snd/pad/bass.wav', gain: 0.8 },
    { id: 'perc', ja: 'パーカッション', en: 'Perc', url: 'snd/pad/perc.wav', gain: 0.75 },
  ]
  const mod = (a, n) => ((a % n) + n) % n

  // 叩いた時刻（ループの頭からの秒）を近い16分に寄せる。同じパッドの同じ場所は1つにする。ループの最後の少し後ろは頭に回り込む
  function quantize(raw) {
    const seen = new Set(), q = []
    for (const h of raw) {
      const step = mod(Math.round(h.t / STEP), STEPS), k = h.pad + ':' + step
      if (seen.has(k)) continue
      seen.add(k); q.push({ pad: h.pad, step })
    }
    return q.sort((a, b) => a.step - b.step || a.pad - b.pad)
  }
  // 補正後の格子 → 鳴らす時刻つきの並び。補正なしは raw をそのまま（ループの外に出た分は回り込む）
  const eventsQ = (q) => q.map(h => ({ pad: h.pad, t: h.step * STEP }))
  const eventsRaw = (raw) => raw.map(h => ({ pad: h.pad, t: mod(h.t, LOOP) }))

  // 4小節ぶんの音を1本に混ぜる（ループの終わりをはみ出す余韻は頭に回り込む）。bufs[pad] は Float32Array（1ch）
  function mix(events, bufs, sr) {
    const len = Math.round(LOOP * sr), out = new Float32Array(len)
    for (const e of events) {
      const b = bufs[e.pad]; if (!b) continue
      const g = PADS[e.pad].gain, o0 = Math.round(e.t * sr)
      for (let i = 0; i < b.length; i++) out[(o0 + i) % len] += b[i] * g
    }
    // 重なっても割れないよう、大きい所だけやわらかく潰す
    const knee = 0.7
    for (let i = 0; i < len; i++) { const v = out[i], a = Math.abs(v); if (a > knee) out[i] = Math.sign(v) * (knee + (1 - knee) * Math.tanh((a - knee) / (1 - knee))) }
    return out
  }

  // 叩き方の評価（叩いた数・音の種類・拍の裏の使い方）
  function rate(q) {
    const n = q.length, kinds = new Set(q.map(h => h.pad)).size
    const ura = n ? q.filter(h => h.step % 4 !== 0).length / n : 0
    let k
    if (kinds >= 5 && n >= 20) k = 'craft'
    else if (ura >= 0.45 && n >= 12) k = 'ura'
    else if (n >= 36) k = 'hands'
    else if (kinds <= 2 && n <= 14) k = 'less'
    else k = 'rookie'
    return { k, n, kinds, ura: Math.round(ura * 100) }
  }
  const TITLES = {
    ja: { craft: 'ビート職人', ura: '裏拍の鬼', hands: '手数の鬼', less: '引き算の達人', rookie: 'ビート見習い' },
    en: { craft: 'Beat Craftsman', ura: 'Offbeat Demon', hands: 'Hand Machine', less: 'Less-Is-More', rookie: 'Beat Rookie' },
  }
  const line = (r, lang) => lang === 'ja'
    ? `${TITLES.ja[r.k]}　${r.n}発・${r.kinds}音・裏拍${r.ura}%`
    : `${TITLES.en[r.k]}  ${r.n} hits, ${r.kinds} sounds, ${r.ura}% offbeat`

  return { BPM, BEAT, BAR, STEP, STEPS, LOOP, MIN_HITS, THIN_HITS, PADS, quantize, eventsQ, eventsRaw, mix, rate, line, TITLES }
})()
