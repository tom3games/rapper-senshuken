// 全部の言葉の声を VOICEVOX で作って voice/*.mp3 と voice/v.js（長さと拍の位置の表）にする
// node tools/gen-voice.mjs [--only c12,a3] [--force]
import fs from 'node:fs'
import { execFileSync } from 'node:child_process'
import { query, shape } from './vv.mjs'
globalThis.window = globalThis
const dir = new URL('..', import.meta.url).pathname
eval(fs.readFileSync(dir + 'rhyme.js', 'utf8')); eval(fs.readFileSync(dir + 'data.js', 'utf8'))
const { A, B, C, FILL, RIVALS, BPM } = window.RAP, R = window.Rhyme
const args = process.argv.slice(2), only = (args[args.indexOf('--only') + 1] || '').split(','), force = args.includes('--force')
const SCR = process.env.SCR || new URL('../.render/wav', import.meta.url).pathname
fs.mkdirSync(SCR, { recursive: true }); fs.mkdirSync(dir + 'voice', { recursive: true })
const HOST = process.env.VV || 'http://127.0.0.1:50021'

// 声の作りの設定。自分=玄野武宏 ツンギレ。締めの言葉は抑揚を強め、少し大きく、最後を伸ばす
const ME = { speaker: 40, bpm: BPM, inton: 1.25, flatten: 0.3, vol: 1.1, tail: 1.3 }
const ME_C = { ...ME, inton: 1.45, flatten: 0.15, vol: 1.25, tail: 1.8 }
const RIV = { 52: { inton: 1.2, pitchShift: -0.03 }, 42: { inton: 1.4 }, 53: { inton: 1.2 }, 34: { inton: 1.35 } }

// 立ち上がり（ブラウザ側と同じ決め方）: 2ms の窓で、全体の山の 6% を初めて超えた所
function onset(f32, sr) {
  let pk = 0; for (const v of f32) pk = Math.max(pk, Math.abs(v))
  const w = Math.round(sr * 0.002), th = pk * 0.06
  for (let i = 0; i + w < f32.length; i += w) { let m = 0; for (let j = 0; j < w; j++) m = Math.max(m, Math.abs(f32[i + j])); if (m > th) return i / sr }
  return 0
}
const decode = (file) => { const raw = execFileSync('ffmpeg', ['-v', 'error', '-i', file, '-ac', '1', '-ar', '24000', '-f', 'f32le', '-']); return new Float32Array(raw.buffer, raw.byteOffset, raw.byteLength / 4) }

const jobs = []
A.forEach(w => jobs.push({ id: w.id, text: w.t, read: w.r, o: ME }))
B.forEach(w => jobs.push({ id: w.id, text: w.t + w.p, read: w.r + w.p, o: ME }))
C.forEach(w => jobs.push({ id: w.id, text: w.t, read: w.r, o: ME_C }))
FILL.forEach(w => jobs.push({ id: w.id, text: w.r, read: w.r, o: { ...ME, inton: 0.9, flatten: 0.5, vol: 0.9 } }))
RIVALS.forEach(rv => rv.lines.forEach((ln, li) => ln.forEach((part, pi) => {
  const [t, r] = part.split('|')
  const base = { speaker: rv.voice, bpm: BPM, flatten: 0.3, vol: 1.1, tail: pi === 2 ? 1.8 : 1.3, ...RIV[rv.voice] }
  if (pi === 2) base.inton = (base.inton || 1.2) + 0.15
  jobs.push({ id: `r_${rv.id}${li}${pi}`, text: t, read: r, o: base })
})))

const manPath = dir + 'voice/v.js'
let man = {}
try { man = JSON.parse(fs.readFileSync(manPath, 'utf8').replace(/^window\.VOICE = /, '').replace(/;\s*$/, '')) } catch (e) {}
let made = 0, fixed = []
for (const j of jobs) {
  if (only[0] && !only.includes(j.id)) continue
  const mp3 = dir + 'voice/' + j.id + '.mp3'
  if (!force && man[j.id] && fs.existsSync(mp3)) continue
  // 漢字で読ませ、読みが違えばひらがなで読ませ直す（母音の並びで比べる）
  let q = await query(j.text, j.o.speaker)
  const want = R.vowels(j.read).join(''), got = R.vowels(q.kana.replace(/[\/'_、]/g, '')).join('')
  if (want !== got) { fixed.push(`${j.id} ${j.text} ${got} を ${want} に`); q = await query(j.read, j.o.speaker) }
  const info = shape(q, j.o)
  const r = await fetch(`${HOST}/synthesis?speaker=${j.o.speaker}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(q) })
  if (!r.ok) throw new Error('synthesis ' + r.status)
  const wav = SCR + '/' + j.id + '.wav'
  fs.writeFileSync(wav, Buffer.from(await r.arrayBuffer()))
  // 頭の無音を詰めすぎない程度に音量をそろえて mp3 に
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', wav, '-af', 'highpass=f=80', '-ac', '1', '-ar', '24000', '-b:a', '48k', mp3])
  const w = decode(wav)
  const on = onset(w, 24000)
  man[j.id] = [info.moras, +(info.lead - on).toFixed(4), +(w.length / 24000).toFixed(3)]
  made++
}
fs.writeFileSync(manPath, 'window.VOICE = ' + JSON.stringify(man) + ';\n')
console.log('作った', made, '/ 全', jobs.length, '/ 表', Object.keys(man).length)
if (fixed.length) console.log('読みを直した', fixed.length + '件\n' + fixed.join('\n'))
