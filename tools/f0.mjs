// wav の声の高さ（中央値 Hz・ばらつき）と明るさ（ゼロ交差率）を出す。node tools/f0.mjs a.wav ...
import { execFileSync } from 'node:child_process'
for (const f of process.argv.slice(2)) {
  const SR = 16000, raw = execFileSync('ffmpeg', ['-v', 'error', '-i', f, '-ac', '1', '-ar', String(SR), '-f', 'f32le', '-']); const x = new Float32Array(raw.buffer, raw.byteOffset, raw.byteLength / 4)
  const W = 640, f0s = []; let zc = 0, zn = 0
  for (let s = 0; s + W * 2 < x.length; s += 160) {
    let e = 0; for (let i = 0; i < W; i++) e += x[s + i] ** 2; if (e / W < 1e-4) continue
    let best = 0, bl = 0; for (let l = SR / 400 | 0; l < SR / 60; l++) { let c = 0, n1 = 0, n2 = 0; for (let i = 0; i < W; i++) { c += x[s + i] * x[s + i + l]; n1 += x[s + i] ** 2; n2 += x[s + i + l] ** 2 } c /= Math.sqrt(n1 * n2) + 1e-9; if (c > best) { best = c; bl = l } }
    if (best > 0.6) f0s.push(SR / bl)
    for (let i = 1; i < W; i++) { if ((x[s + i] > 0) !== (x[s + i - 1] > 0)) zc++; zn++ }
  }
  f0s.sort((a, b) => a - b); const med = f0s[f0s.length >> 1], p10 = f0s[f0s.length * 0.1 | 0], p90 = f0s[f0s.length * 0.9 | 0]
  console.log(f.split('/').pop(), 'F0中央', med?.toFixed(0), '10-90%', p10?.toFixed(0) + '-' + p90?.toFixed(0), 'ZCR', (zc / zn * SR / 2).toFixed(0), '長さ', (x.length / SR).toFixed(2))
}
