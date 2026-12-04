// 決めた BPM の格子に対して、区間ごとの拍の位置のずれを測る。node tools/phase.mjs <file> <bpm> <first>
import { execFileSync } from 'node:child_process'
const [file, bpmS, firstS] = process.argv.slice(2); const bpm = +bpmS, first = +firstS
const SR = 11025, HOP = 64, WIN = 256
const raw = execFileSync('ffmpeg', ['-v', 'error', '-i', file, '-ac', '1', '-ar', String(SR), '-f', 'f32le', '-'], { maxBuffer: 1 << 28 })
const x = new Float32Array(raw.buffer, raw.byteOffset, raw.byteLength / 4)
const lp = new Float32Array(x.length); let y = 0; const a = Math.exp(-2 * Math.PI * 150 / SR); for (let i = 0; i < x.length; i++) { y = a * y + (1 - a) * x[i]; lp[i] = y }
const n = Math.floor((lp.length - WIN) / HOP), e = new Float32Array(n); for (let f = 0; f < n; f++) { let s = 0; for (let i = 0; i < WIN; i++) { const v = lp[f * HOP + i]; s += v * v } e[f] = Math.log(1e-9 + s) }
const o = new Float32Array(n); for (let i = 1; i < n; i++) o[i] = Math.max(0, e[i] - e[i - 1])
const fps = SR / HOP, per = 60 / bpm
for (let w = 0; w < 180; w += 20) {
  let best = [0, -1]
  for (let d = -0.15; d <= 0.15; d += 0.005) { let s = 0; for (let t = first + Math.ceil((w - first) / per) * per; t < w + 20; t += per) { const k = Math.round((t + d) * fps); if (k > 0 && k < n) s += o[k] } if (s > best[1]) best = [d, s] }
  console.log(w + 's ずれ ' + (best[0] * 1000).toFixed(0) + 'ms')
}
