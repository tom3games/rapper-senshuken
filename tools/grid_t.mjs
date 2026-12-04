// 声だけの書き出しで、母音の立ち上がりが16分の格子にどれだけ乗っているかを測る。node tools/grid.mjs vox.wav [bpm] [start=0.5]
import { execFileSync } from 'node:child_process'
const [file, bpmS = '75', st = '0.5'] = process.argv.slice(2)
const SR = 16000, raw = execFileSync('ffmpeg', ['-v', 'error', '-i', file, '-ac', '1', '-ar', String(SR), '-f', 'f32le', '-'], { maxBuffer: 1 << 28 }); const x = new Float32Array(raw.buffer, raw.byteOffset, raw.byteLength / 4)
// 有声音の帯（300〜1500Hz 付近）の音量の増え方を山として拾う
const W = 160, H = 80, env = []
let y1 = 0, y2 = 0; const a1 = Math.exp(-2 * Math.PI * 1500 / SR), a2 = Math.exp(-2 * Math.PI * 300 / SR)
const bp = new Float32Array(x.length); for (let i = 0; i < x.length; i++) { y1 = a1 * y1 + (1 - a1) * x[i]; y2 = a2 * y2 + (1 - a2) * x[i]; bp[i] = y1 - y2 }
for (let i = 0; i + W < bp.length; i += H) { let s = 0; for (let j = 0; j < W; j++) s += bp[i + j] ** 2; env.push(Math.log(1e-8 + s / W)) }
const fps = SR / H, step = 60 / +bpmS / 4
const peaks = []
for (let i = 2; i < env.length - 2; i++) { const d = env[i] - env[i - 2]; if (d > 1.6 && env[i] > -9 && env[i] >= env[i + 1] && (!peaks.length || i / fps - peaks[peaks.length - 1] > 0.09)) peaks.push(i / fps) }
const off = peaks.map(t => { let ph = ((t - +st) / step) % 1; if (ph < 0) ph += 1; return ph > 0.5 ? ph - 1 : ph })
const ms = off.map(o => Math.abs(o * step * 1000)).sort((a, b) => a - b)
console.log('立ち上がり', peaks.length, '個 / 格子からのずれ 中央', ms[ms.length >> 1].toFixed(0) + 'ms', '80%', ms[Math.floor(ms.length * 0.8)].toFixed(0) + 'ms', ' 40ms以内', (ms.filter(v => v < 40).length / ms.length * 100).toFixed(0) + '%')
