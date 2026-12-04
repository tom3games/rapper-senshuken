// 拍を1つずつ拾って、8小節ごとに直線を当てはめる（局所の BPM と、直線からのずれ）。node tools/beats.mjs <file> <bpm> <first>
import { execFileSync } from 'node:child_process'
const [file, bpmS, firstS, barsS = '8'] = process.argv.slice(2); const per0 = 60 / +bpmS, BARS = +barsS
const SR = 11025, HOP = 32, WIN = 256
const raw = execFileSync('ffmpeg', ['-v', 'error', '-i', file, '-ac', '1', '-ar', String(SR), '-f', 'f32le', '-'], { maxBuffer: 1 << 28 })
const x = new Float32Array(raw.buffer, raw.byteOffset, raw.byteLength / 4)
const lp = new Float32Array(x.length); let y = 0; const a = Math.exp(-2 * Math.PI * 150 / SR); for (let i = 0; i < x.length; i++) { y = a * y + (1 - a) * x[i]; lp[i] = y }
const n = Math.floor((lp.length - WIN) / HOP), e = new Float32Array(n); for (let f = 0; f < n; f++) { let s = 0; for (let i = 0; i < WIN; i++) { const v = lp[f * HOP + i]; s += v * v } e[f] = Math.log(1e-9 + s) }
const o = new Float32Array(n); for (let i = 1; i < n; i++) o[i] = Math.max(0, e[i] - e[i - 1])
const fps = SR / HOP
// 予測位置の ±90ms で一番強い立ち上がりを拍とする（追いかける）
const beats = []; let t = +firstS
while (t < x.length / SR - 1) { let bk = -1, bv = -1; for (let k = Math.round((t - 0.09) * fps); k <= Math.round((t + 0.09) * fps); k++) if (k > 0 && k < n && o[k] > bv) { bv = o[k]; bk = k } const tt = bk / fps; beats.push([tt, bv]); const prev = beats.length > 1 ? beats[beats.length - 2][0] : tt - per0; t = tt + per0 * 0.7 + (tt - prev) * 0.3 }
const fit = (arr) => { const m = arr.length; let sx = 0, sy = 0, sxx = 0, sxy = 0; arr.forEach((v, i) => { sx += i; sy += v; sxx += i * i; sxy += i * v }); const b = (m * sxy - sx * sy) / (m * sxx - sx * sx), a0 = (sy - b * sx) / m; const r = Math.sqrt(arr.reduce((s, v, i) => s + (v - a0 - b * i) ** 2, 0) / m); return { a0, b, r } }
const N = BARS * 4
const out = []
for (let i = 0; i + N <= beats.length; i += 4) { const f = fit(beats.slice(i, i + N).map(b => b[0])); out.push({ i, start: +f.a0.toFixed(3), bpm: +(60 / f.b).toFixed(3), resMs: +(f.r * 1000).toFixed(1), str: +(beats.slice(i, i + N).reduce((s, b) => s + b[1], 0) / N).toFixed(2) }) }
out.sort((p, q) => p.resMs - q.resMs); console.log(out.slice(0, 10).map(o => JSON.stringify(o)).join('\n'))
