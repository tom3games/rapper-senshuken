// 75BPM の格子で、拍ごとの低域・高域の立ち上がりと音量を出す（どれが1拍目かと、区間の切れ目を見る）
import { execFileSync } from 'node:child_process'
const [file, firstS, bpmS, fromS, toS] = process.argv.slice(2); const per = 60 / +bpmS, first = +firstS
const SR = 11025, HOP = 32, WIN = 256
const raw = execFileSync('ffmpeg', ['-v', 'error', '-i', file, '-ac', '1', '-ar', String(SR), '-f', 'f32le', '-'], { maxBuffer: 1 << 28 })
const x = new Float32Array(raw.buffer, raw.byteOffset, raw.byteLength / 4)
const filt = (fc, hp) => { const out = new Float32Array(x.length); let y = 0; const a = Math.exp(-2 * Math.PI * fc / SR); for (let i = 0; i < x.length; i++) { y = a * y + (1 - a) * x[i]; out[i] = hp ? x[i] - y : y } return out }
const env = (s) => { const n = Math.floor((s.length - WIN) / HOP), e = new Float32Array(n); for (let f = 0; f < n; f++) { let q = 0; for (let i = 0; i < WIN; i++) { const v = s[f * HOP + i]; q += v * v } e[f] = Math.log(1e-9 + q) } const o = new Float32Array(n); for (let i = 1; i < n; i++) o[i] = Math.max(0, e[i] - e[i - 1]); return [e, o] }
const [eL, oL] = env(filt(120)), [eH, oH] = env(filt(2000, true)), fps = SR / HOP
const pk = (o, t) => { let m = 0; for (let k = Math.round((t - 0.04) * fps); k <= Math.round((t + 0.04) * fps); k++) m = Math.max(m, o[k] || 0); return m }
let rows = []
for (let k = Math.ceil((+fromS - first) / per); first + k * per < +toS; k++) { const t = first + k * per; rows.push(`${t.toFixed(2)} b${((k % 4) + 4) % 4} low ${pk(oL, t).toFixed(2)} hi ${pk(oH, t).toFixed(2)} lvl ${eL[Math.round(t * fps) + 10].toFixed(1)}`) }
console.log(rows.join('\n'))
const sum = [0, 0, 0, 0], sumH = [0, 0, 0, 0]; for (let k = Math.ceil((+fromS - first) / per); first + k * per < +toS; k++) { const t = first + k * per; sum[((k % 4) + 4) % 4] += pk(oL, t); sumH[((k % 4) + 4) % 4] += pk(oH, t) }
console.log('low by pos', sum.map(v => v.toFixed(1)).join(' '), ' hi by pos', sumH.map(v => v.toFixed(1)).join(' '))
