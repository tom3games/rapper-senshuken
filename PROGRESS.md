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

## 2026-12-04 夜: 自分でビートを作る（本人の企画書 MVP・最初の段）
- [済] 読んだ: bakage SKILL・game-rules・design.md・anti-ai-tells・ideas/rapper-senshuken.md・game.js・sfx.js・verify.mjs。UI の実物はサンプラーのパッド（MPC）と拍の LED
- [済] 音素材: 手持ちの CATALOG に単発のドラムが無かったので、lofi の CC0 ビートからキック・スネア・ベース、Jazz ride pattern（PD）からハイハット代わり、Slow starting applause（PD）からクラップ、100-cc0-sfx-2 の wood_hit_01 からパーカッションを切り出した（tools/mkpads.mjs・snd/pad/*.wav）。ダウンロード無し・合成無し。頭の無音も削った
- [済] beat.js（拍・補正・ミックス・評価）、game.js（パッド・録音・ループ・自作ビートの本番）、index.html（vMaker）、data.js（文言 日英）
- [済] 声の拍合わせ: 自作ビートは4小節を1本の AudioBuffer に混ぜて頭=0 で loop。おまかせと同じ barAt / toAudio のまま。書き出しで、キックが小節の頭に±6ms 以内・4小節目の継ぎ目の先も崩れない・声は格子に乗る
- [済] verify.mjs に追加: 本物の指でパッド6つ / 同時発音の上限 / 格子補正 / 救済 / 録音の通し（実時間）/ ずれ直しの切替 / 自作ビートで最後の曲まで / もう一回・作り直し・さっきのビート / 書き出しのキック位置

## 2026-12-05: 舞台と歓声（レビュー11件の直し）
- [済] 読んだ: bakage SKILL・game-rules（全部）・design.md・anti-ai-tells.md
- [済] 舞台: 客を3列（奥ほど明るい・頭の縁に逆光・1人ずつ腕）、戦う2人を #stage に（#mcL/#mcR・縁取りと逆光・相手4人は形が違う）。言葉を選ぶ画面は帳の上の帯に客と2人
- [済] 勝ち負け: 審査員をやめ、歓声の量（自分=合計点・相手=持ち点を同じ物差し）で決める。基準は前と同じ total >= rv.score。小節ごとに綱引きのメーター、最後は 相手→自分→勝った方 の3小節。ビートはこもらせない
- [済] 拍手の録音: Slow starting applause（PD）からまばら・中くらいを切り出し（snd/clap_s.mp3・clap_m.mp3）
- [済] パッド6つに楽器の線画・見直し中に鳴っているパッドが光る・重ね録り（重ねる）
- [済] 裏から戻って触るまで時計を止める（音なしで進む不具合）
- [済] 対戦表に倒した印・4人で優勝・自己ベストの印・相手はまだ倒していない人から
- [済] sim.mjs を今の流れ（ビートを作る画面を通る）に直した。?v=5
