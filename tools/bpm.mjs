// ビートの BPM と最初の拍の位置を測る。使い方: node tools/bpm.mjs <音声ファイル> [開始秒] [長さ秒]
// ffmpeg で 11025Hz モノラルにして、音の立ち上がり（低域と全体のエネルギーの増え方）から自己相関で周期を取る
import { execFileSync } from 'node:child_process'
const [file, ss = '0', dur = '60'] = process.argv.slice(2)
const SR = 11025
const raw = execFileSync('ffmpeg', ['-v', 'error', '-ss', ss, '-t', dur, '-i', file, '-ac', '1', '-ar', String(SR), '-f', 'f32le', '-'], { maxBuffer: 1 << 28 })
const x = new Float32Array(raw.buffer, raw.byteOffset, raw.byteLength / 4)
const HOP = 128, WIN = 512
// 低域（キック）を見るため簡単な1次ローパスをかけた信号も作る
const lp = new Float32Array(x.length); let y = 0; const a = Math.exp(-2 * Math.PI * 150 / SR)
for (let i = 0; i < x.length; i++) { y = a * y + (1 - a) * x[i]; lp[i] = y }
const env = (sig) => { const n = Math.floor((sig.length - WIN) / HOP); const e = new Float32Array(n); for (let f = 0; f < n; f++) { let s = 0; for (let i = 0; i < WIN; i++) { const v = sig[f * HOP + i]; s += v * v } e[f] = Math.log(1e-9 + s) } return e }
const flux = (e) => { const o = new Float32Array(e.length); for (let i = 1; i < e.length; i++) o[i] = Math.max(0, e[i] - e[i - 1]); return o }
const oAll = flux(env(x)), oLow = flux(env(lp))
const o = oAll.map((v, i) => v + 1.5 * oLow[i])
const fps = SR / HOP
const res = []
for (let bpm = 60; bpm <= 180; bpm += 0.25) {
  const lag = fps * 60 / bpm
  let s = 0, n = 0
  for (let i = 0; i + lag * 4 < o.length - 2; i++) {
    const l1 = i + lag, l2 = i + lag * 2, l4 = i + lag * 4
    const g = (p) => { const k = Math.floor(p), t = p - k; return o[k] * (1 - t) + o[k + 1] * t }
    s += o[i] * (g(l1) + 0.5 * g(l2) + 0.25 * g(l4)); n++
  }
  res.push([bpm, s / n])
}
res.sort((p, q) => q[1] - p[1])
console.log('候補', res.slice(0, 8).map(r => r[0] + ':' + r[1].toFixed(3)).join('  '))
const bpm = res[0][0]
// 位相: 拍の格子をずらして、低域の立ち上がりが一番乗る位置
const per = fps * 60 / bpm
let best = [0, -1]
for (let ph = 0; ph < per; ph += 0.25) {
  let s = 0; for (let p = ph; p < oLow.length - 1; p += per) s += oLow[Math.round(p)]
  if (s > best[1]) best = [ph, s]
}
console.log(JSON.stringify({ bpm, beatSec: +(60 / bpm).toFixed(4), firstBeat: +(Number(ss) + best[0] / fps).toFixed(3) }))
