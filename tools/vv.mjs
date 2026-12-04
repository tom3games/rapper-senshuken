// VOICEVOX でラップ用の声を作る部品。1モーラ＝16分音符に長さをそろえ、拍に乗る声にする
// 使い方: import { rapWav } from './vv.mjs'; const { wav, moras } = await rapWav('冷蔵庫', { speaker: 40, bpm: 75 })
const HOST = process.env.VV || 'http://127.0.0.1:50021'

export async function query(text, speaker) {
  const r = await fetch(`${HOST}/audio_query?speaker=${speaker}&text=${encodeURIComponent(text)}`, { method: 'POST' })
  if (!r.ok) throw new Error('audio_query ' + r.status + ' ' + text)
  return r.json()
}

// o.bpm: 拍の速さ / o.unit: 1モーラが何拍か（0.25 = 16分）/ o.cons: 子音の長さの上限
// o.pitchShift: 音高（VOICEVOX の pitchScale）/ o.inton: 抑揚 / o.flatten: 0..1 で音高の上下を平らにする（ラップは歌より平ら）
// o.endUp: 最後の言葉の頭のモーラを少し上げて押す（韻を立てる）
export function shape(q, o) {
  const step = 60 / o.bpm * (o.unit || 0.25)
  const consMax = o.cons ?? 0.06
  let moras = 0
  const all = []
  q.accent_phrases.forEach((ap, ai) => {
    ap.pause_mora = null
    ap.moras.forEach((m) => all.push({ m, ai }))
  })
  // 音のある高さの平均（無声化したモーラは pitch 0）
  const voiced = all.filter(x => x.m.pitch > 0).map(x => x.m.pitch)
  const mean = voiced.reduce((s, v) => s + v, 0) / Math.max(1, voiced.length)
  all.forEach(({ m }) => { if (m.consonant) m.consonant_length = Math.min(consMax, m.consonant_length || 0.04) })
  // 母音の頭（＝拍の頭）を格子に乗せる: 次のモーラの子音の分だけ今の母音を短くする
  all.forEach(({ m }, i) => {
    const next = all[i + 1] && all[i + 1].m
    const nc = next && next.consonant ? next.consonant_length : 0
    m.vowel_length = Math.max(0.03, (i === all.length - 1 ? step * (o.tail ?? 1.2) : step - nc))
    if (m.pitch > 0) m.pitch = mean + (m.pitch - mean) * (1 - (o.flatten ?? 0.35)) - (o.drift || 0) * i / all.length
    moras++
  })
  const firstC = all[0] && all[0].m.consonant ? all[0].m.consonant_length : 0
  q.prePhonemeLength = 0.05
  q.postPhonemeLength = 0.06
  q.speedScale = 1
  q.pitchScale = o.pitchShift ?? 0
  q.intonationScale = o.inton ?? 1.2
  q.volumeScale = o.vol ?? 1.1
  q.outputSamplingRate = 24000
  q.outputStereo = false
  return { moras, lead: 0.05 + firstC, step }
}

export async function rapWav(text, o) {
  const q = await query(o.kana ? o.kana : text, o.speaker)
  if (o.kanaQuery) { /* reserved */ }
  const info = shape(q, o)
  const r = await fetch(`${HOST}/synthesis?speaker=${o.speaker}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(q) })
  if (!r.ok) throw new Error('synthesis ' + r.status + ' ' + text)
  return { wav: Buffer.from(await r.arrayBuffer()), ...info, kana: q.kana }
}
