// 単語表の検査: モーラ数の上限・重複・お題ごとに何文字合う言葉がいくつあるか
import fs from 'node:fs'
globalThis.window = globalThis
eval(fs.readFileSync(new URL('../rhyme.js', import.meta.url), 'utf8')); eval(fs.readFileSync(new URL('../data.js', import.meta.url), 'utf8'))
const { A, B, C, RIVALS } = window.RAP, R = window.Rhyme
let ng = 0
const lim = (arr, max, f) => arr.forEach(w => { const m = R.moras(f(w)); if (m > max) { console.log('長すぎ', w.t, m); ng++ } })
lim(A, 6, w => w.r); lim(B, 6, w => w.r + w.p); lim(C, 6, w => w.r)
for (const arr of [A, B, C]) { const s = new Set(); arr.forEach(w => { if (s.has(w.t)) { console.log('重複', w.t); ng++ } s.add(w.t) }) }
console.log('数 A', A.length, 'B', B.length, 'C', C.length, '合計', A.length + B.length + C.length)
for (const rv of RIVALS) for (const ln of rv.lines) {
  const [t, r] = ln[2].split('|'), dist = {}
  C.forEach(c => { if (c.t === t) return; const n = Math.min(5, R.tail(c.r, r)); dist[n] = (dist[n] || 0) + 1 })
  const bars = ln.map(x => R.moras(x.split('|')[1])).reduce((a, b) => a + b, 0)
  console.log(rv.name, t, R.vowels(r).join(''), '相手の小節', bars, 'モーラ', JSON.stringify(dist), 'B中の韻2+', B.filter(b => R.tail(b.r, r) >= 2).length)
}
console.log(ng ? 'NG ' + ng : 'OK')
