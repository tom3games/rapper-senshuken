// 指定時刻の前後で、低域の立ち上がりの位置を 1ms 単位で出す。node tools/kick.mjs <file> <t1> <t2> ...
import { execFileSync } from 'node:child_process'
const [file, ...ts] = process.argv.slice(2), SR = 44100
const raw = execFileSync('ffmpeg', ['-v', 'error', '-i', file, '-ac', '1', '-ar', String(SR), '-f', 'f32le', '-'], { maxBuffer: 1 << 29 }); const x = new Float32Array(raw.buffer, raw.byteOffset, raw.byteLength / 4)
const lp = new Float32Array(x.length); let y = 0; const a = Math.exp(-2 * Math.PI * 150 / SR); for (let i = 0; i < x.length; i++) { y = a * y + (1 - a) * x[i]; lp[i] = y }
for (const t of ts.map(Number)) {
  const W = Math.round(SR * 0.004), H = Math.round(SR * 0.001); let best = [0, -1]
  const en = (i) => { let s = 0; for (let j = 0; j < W; j++) s += lp[i + j] ** 2; return Math.log(1e-9 + s) }
  for (let i = Math.round((t - 0.08) * SR); i < (t + 0.08) * SR; i += H) { const d = en(i + W) - en(i); if (d > best[1]) best = [i / SR + W / SR, d] }
  console.log(t, 'at', best[0].toFixed(4), 'rise', best[1].toFixed(2))
}
