// ビートメーカーのパッド6つの単発音を作る（合成音は使わない）。node tools/mkpads.mjs
// 出所は CREDITS.md。ドラムは stargate-sample-pack（CC0）、メトロノームは 51 UI SFX（CC0）
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
const A = process.env.HOME + '/Desktop/claudecode/_assets/audio'
const OUT = import.meta.dirname + '/../snd/pad'
const LOFI = A + '/music/japanese-lofi-hiphop-track/gods_notebook_-_main_theme.mp3'
const ff = (...a) => execFileSync('ffmpeg', ['-v', 'error', '-y', ...a])
const SG = A + '/stargate-drums'   // stargate-sample-pack（CC0）。2026-12-05 本人「ドラムの音も差し替えて」でダウンロード
const pads = {
  // [入力, 開始秒, 長さ秒, フィルタ, 頭のフェード, 終わりのフェード]
  kick:  [SG + '/347166__dvbeats__kick-drum-1.wav', 0, 0.25, 'highpass=f=30', 0.0005, 0.08],
  snare: [SG + '/212233__alexthegr81__tapesnare-5.wav', 0, 0.15, 'highpass=f=90', 0.0005, 0.06],
  // 808 の低いベース。スマホのスピーカーでも聞こえるよう軽く歪ませて倍音を足す
  bass:  [SG + '/sdbkit-sub-a.wav', 0, 0.55, 'volume=8dB,asoftclip=type=atan,lowpass=f=1600', 0.002, 0.2],
  hat:   [SG + '/439766__twentytwentymusic__electronic-closed-hat-9.wav', 0, 0.12, 'highpass=f=3000', 0.0005, 0.05],
  clap:  [SG + '/448221__toxicfilmzsrsounds__hip-hop-clap.wav', 0, 0.076, 'highpass=f=200', 0.0005, 0.03],
  // メトロノーム（パッドとは別の音。金属っぽいと叩いた音と紛らわしい 2026-12-04 本人）
  tick:  [A + '/51-ui-sound-effects-buttons-switches-and-clicks/UI_SFX_Set/click1.wav', 0, 0.08, 'highpass=f=200', 0.0005, 0.03],
  perc:  [SG + '/219157__jagadamba__bongo01.wav', 0, 0.3, 'highpass=f=100', 0.0005, 0.12],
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
