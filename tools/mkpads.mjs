// ビートメーカーのパッド6つの単発音を、手持ちの録音素材から切り出す（合成音は使わない・ダウンロードしない）。node tools/mkpads.mjs
// 出所は CREDITS.md。元: lofi ビート（CC0）からキック・スネア・ベース / Jazz ride pattern（Public domain）からハイハット代わり /
// Slow starting applause（Public domain）からクラップ / 100-cc0-sfx-2 の wood_hit_01（CC0）からパーカッション
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
const A = process.env.HOME + '/Desktop/claudecode/_assets/audio'
const OUT = import.meta.dirname + '/../snd/pad'
const LOFI = A + '/music/japanese-lofi-hiphop-track/gods_notebook_-_main_theme.mp3'
const ff = (...a) => execFileSync('ffmpeg', ['-v', 'error', '-y', ...a])
const pads = {
  // [入力, 開始秒, 長さ秒, フィルタ, 頭のフェード, 終わりのフェード, 目標ピーク dB]
  kick:  [LOFI, 26.655, 0.40, 'lowpass=f=140', 0.002, 0.14],
  snare: [LOFI, 27.440, 0.22, 'highpass=f=260', 0.001, 0.14],
  bass:  [LOFI, 27.620, 0.46, 'lowpass=f=300', 0.012, 0.16],
  hat:   [A + '/commons/cymbal/Jazz_ride_pattern.ogg', 0.560, 0.16, 'highpass=f=5000', 0.001, 0.10],
  clap:  [A + '/commons/venue/Slow_starting_applause.ogg', 2.415, 0.17, 'highpass=f=500', 0.001, 0.08],
  perc:  [A + '/100-cc0-sfx-2/sfx_100_v2/sfx100v2_wood_hit_01.ogg', 0.025, 0.30, 'highpass=f=120', 0.0005, 0.12],
}
fs.mkdirSync(OUT, { recursive: true })
const TMP = fs.mkdtempSync(os.tmpdir() + '/pads-')
for (const [k, [src, ss, dur, flt, fi, fo]] of Object.entries(pads)) {
  const tmp = TMP + '/' + k + '.wav'
  ff('-ss', String(ss), '-t', String(dur), '-i', src, '-ac', '1', '-ar', '44100', '-af', `${flt},afade=t=in:d=${fi},afade=t=out:st=${dur - fo}:d=${fo}`, tmp)
  const raw = execFileSync('ffmpeg', ['-v', 'error', '-i', tmp, '-f', 'f32le', '-'], { maxBuffer: 1 << 26 })
  const x = new Float32Array(raw.buffer, raw.byteOffset, raw.byteLength / 4); let pk = 0; for (const v of x) pk = Math.max(pk, Math.abs(v))
  const g = 0.89 / pk   // ピークを -1dB にそろえる
  // 頭の無音を削る（叩いてから鳴るまでを短くする）: ピークの4%を超える最初の点の1ms前から
  let i0 = 0; while (i0 < x.length && Math.abs(x[i0]) < pk * 0.04) i0++
  const lead = Math.max(0, i0 / 44100 - 0.001)
  ff('-ss', lead.toFixed(4), '-i', tmp, '-af', `volume=${g.toFixed(3)}`, '-ar', '44100', '-ac', '1', '-c:a', 'pcm_s16le', OUT + '/' + k + '.wav')
  console.log(k, 'lead trimmed ms', (lead * 1000).toFixed(1))
  console.log(k, 'peak', pk.toFixed(3), 'gain', g.toFixed(2))
}
