// 韻の計算（ブラウザと node の両方で使う）
// よみ（ひらがな）から母音の並びを出す。小さい ゃゅょぁぃぅぇぉ は前の母音を置き換え、っ は数えない、ん は n、ー は前の母音
// ラップの踏み方に合わせて「おう」を「おお」、「えい」を「ええ」にそろえる
;(function (root) {
  const V = {}
  const rows = { a: 'あかさたなはまやらわがざだばぱ', i: 'いきしちにひみりぎじぢびぴ', u: 'うくすつぬふむゆるぐずづぶぷゔ', e: 'えけせてねへめれげぜでべぺ', o: 'おこそとのほもよろをごぞどぼぽ' }
  for (const v in rows) for (const ch of rows[v]) V[ch] = v
  const SMALL = { 'ゃ': 'a', 'ゅ': 'u', 'ょ': 'o', 'ぁ': 'a', 'ぃ': 'i', 'ぅ': 'u', 'ぇ': 'e', 'ぉ': 'o' }
  const hira = (s) => s.replace(/[ァ-ヶ]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0x60))
  function vowels(reading) {
    const out = [], src = []   // src: その母音を出したかな（「い」「う」そのものの時だけ伸ばしにそろえる）
    for (const ch of hira(reading)) {
      if (SMALL[ch]) { if (out.length) { out[out.length - 1] = SMALL[ch]; src[src.length - 1] = '' } continue }
      if (ch === 'っ') continue
      if (ch === 'ん') { out.push('n'); src.push(ch); continue }
      if (ch === 'ー') { if (out.length) { out.push(out[out.length - 1]); src.push(ch) } continue }
      if (V[ch]) { out.push(V[ch]); src.push(ch) }
    }
    for (let i = 1; i < out.length; i++) {
      if (src[i] === 'う' && out[i - 1] === 'o') out[i] = 'o'
      if (src[i] === 'い' && out[i - 1] === 'e') out[i] = 'e'
    }
    return out
  }
  // 後ろから何文字合うか
  function tail(a, b) {
    const x = vowels(a), y = vowels(b); let n = 0
    while (n < x.length && n < y.length && x[x.length - 1 - n] === y[y.length - 1 - n]) n++
    return n
  }
  // モーラ数（声の長さ。小さいゃゅょ は前と1つ、っ・ん・ー は1つ）
  function moras(reading) { let n = 0; for (const ch of hira(reading)) { if (SMALL[ch] && !'ぁぃぅぇぉ'.includes(ch)) continue; if ('ぁぃぅぇぉ'.includes(ch)) continue; n++ } return n }
  // ローマ字（英語の画面で読みを見せる）
  const RO = { あ: 'a', い: 'i', う: 'u', え: 'e', お: 'o', か: 'ka', き: 'ki', く: 'ku', け: 'ke', こ: 'ko', さ: 'sa', し: 'shi', す: 'su', せ: 'se', そ: 'so', た: 'ta', ち: 'chi', つ: 'tsu', て: 'te', と: 'to', な: 'na', に: 'ni', ぬ: 'nu', ね: 'ne', の: 'no', は: 'ha', ひ: 'hi', ふ: 'fu', へ: 'he', ほ: 'ho', ま: 'ma', み: 'mi', む: 'mu', め: 'me', も: 'mo', や: 'ya', ゆ: 'yu', よ: 'yo', ら: 'ra', り: 'ri', る: 'ru', れ: 're', ろ: 'ro', わ: 'wa', を: 'o', ん: 'n', が: 'ga', ぎ: 'gi', ぐ: 'gu', げ: 'ge', ご: 'go', ざ: 'za', じ: 'ji', ず: 'zu', ぜ: 'ze', ぞ: 'zo', だ: 'da', ぢ: 'ji', づ: 'zu', で: 'de', ど: 'do', ば: 'ba', び: 'bi', ぶ: 'bu', べ: 'be', ぼ: 'bo', ぱ: 'pa', ぴ: 'pi', ぷ: 'pu', ぺ: 'pe', ぽ: 'po' }
  function romaji(reading) {
    const s = hira(reading); let out = ''
    for (let i = 0; i < s.length; i++) {
      const ch = s[i], nx = s[i + 1]
      if (ch === 'っ') { const r = RO[nx] || ''; out += r ? (r[0] === 'c' ? 't' : r[0]) : ''; continue }
      if (ch === 'ー') { out += out.slice(-1); continue }
      if ('ゃゅょ'.includes(nx || '_') && RO[ch]) { const base = RO[ch]; const y = { ゃ: 'a', ゅ: 'u', ょ: 'o' }[nx]; out += /^(shi|chi|ji)$/.test(base) ? base.slice(0, -1) + y : base.slice(0, -1) + 'y' + y; i++; continue }
      out += RO[ch] || ''
    }
    return out
  }
  root.Rhyme = { vowels, tail, moras, romaji, hira }
  if (typeof module !== 'undefined') module.exports = root.Rhyme
})(typeof window !== 'undefined' ? window : globalThis)
