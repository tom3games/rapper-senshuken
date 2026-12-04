# ラッパー選手権 進み具合

## 2026-12-04
- [済] 読んだ: bakage SKILL.md・game-rules.md・anti-ai-tells.md・design.md（ゲームの行・点検）・game-ship-checklist
- [済] ひな形コピー・node_modules のリンク
- [済] ビート選び: funky-hip-hop-lofi-jam は生演奏で拍が最大150ms揺れる（8小節の当てはめのずれ約50ms）ので不採用。
  japanese-lofi-hiphop-track（CC0 pickentcode）は 75.00 BPM で揺れない。ドラムは 26.67秒から。26.67〜39.47秒の4小節（12.8秒）をループ
- [済] VOICEVOX 0.26.2 の声を13候補で測った（F0・明るさ）。自分=玄野武宏 ツンギレ(40)、相手=雀松朱司(52)・ちび式じい(42)・麒ヶ島宗麟(53)・白上虎太郎 おこ(34)
- [済] 規約: エンジンの /speaker_info で全員「VOICEVOX:名前 のクレジットで商用・非商用可」。ちび式じいの規約スライドは本文まで読んだ。VIRVOX の規約ページはメンテナンス中（503）で本文は未取得。公開前にもう一度読む
- [済] 声の作り方 tools/vv.mjs・一括生成 tools/gen-voice.mjs（330本・2.6MB・遊ぶ時に選んだ分だけ読む）
- [済] 単語表 303語（A 60・B 63・C 180）＋つなぎ3
- [済] 画面とゲーム（index.html / game.js / rhyme.js / data.js）
- [済] 曲の再生と書き出し（OfflineAudioContext・同じ関数）。声だけの書き出しで母音の立ち上がりが16分の格子に乗るのを確認
- [済] sim.mjs: best/human/random/parrot/none の分布。相手の持ち点を 900〜1350 に上げた
- [済] verify.mjs（3サイズ×全画面・本物の指・通し・何もしない通し・図鑑・曲・英語・X・WebKit）
- [済] ux-reviewer の指摘3つを直した（紙の演出を減らす・タイトルに相手の影絵・曲の画面のバッジを消す）
- [済] og.png
- [済] 遊び方の画面のクレジットに CC BY の名前（Work With Sounds / Torsten Nilsson）
- [済] verify 54/55（落ちた1件は基準の誤り。直して該当部分を再確認）
- [済] ローカルにコミット（公開・push・横丁はメイン）
