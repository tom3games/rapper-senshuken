// 書き出した曲（声なし）の中のキックの位置が、小節の頭（開始秒 + n小節）に何ms ずれているかを測る。
// node tools/kicks.mjs song.wav 75 0.5 <小節数> [基準にする単発音 snd/pad/kick.wav]  → JSON を1行
import { execFileSync } from 'node:child_process'
const [file, bpmS = '75', st = '0.5', nS = '6', ref = new URL('../snd/pad/kick.wav', import.meta.url).pathname] = process.argv.slice(2)
const SR = 44100, BAR = 60 / +bpmS * 4
const load = (f) => { const raw = execFileSync('ffmpeg', ['-v', 'error', '-i', f, '-ac', '1', '-ar', String(SR), '-af', 'lowpass=f=150', '-f', 'f32le', '-'], { maxBuffer: 1 << 29 }); return new Float32Array(raw.buffer, raw.byteOffset, raw.byteLength / 4) }
// 指定時刻の前後で、エネルギーが一番立ち上がる位置（1ms 刻み）
const rise = (x, t, w = 0.08) => {
  const W = Math.round(SR * 0.004), H = Math.round(SR * 0.001); let best = [t, -1]
  const en = (i) => { let s = 0; for (let j = 0; j < W; j++) s += (x[i + j] || 0) ** 2; return Math.log(1e-9 + s) }
  for (let i = Math.max(0, Math.round((t - w) * SR)); i < (t + w) * SR; i += H) { const d = en(i + W) - en(i); if (d > best[1]) best = [i / SR + W / SR, d] }
  return best[0]
}
const own = rise(load(ref), 0.02, 0.02)   // 単発のキック自身の「頭から立ち上がりまで」
const x = load(file), res = []
for (let n = 0; n < +nS; n++) { const exp = +st + n * BAR; res.push(+((rise(x, exp + own) - own - exp) * 1000).toFixed(1)) }
console.log(JSON.stringify({ ownMs: +(own * 1000).toFixed(1), devMs: res }))
