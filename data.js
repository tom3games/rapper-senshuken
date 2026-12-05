// ラッパー選手権: 言葉・相手・文言（日英）
// 言葉は「表記|よみ|英語」。B は「表記|よみ|助詞|英語」。韻は よみ の母音の並びで決まる（game.js の vowels）
// 1小節 = A（頭）+ B（真ん中）+ C（締め）。C の韻が点の中心
window.RAP = (() => {
  const A = `深夜の|しんやの|late-night
母ちゃんの|かあちゃんの|mom's
無敵の|むてきの|unbeatable
町内の|ちょうないの|block's
伝説の|でんせつの|legendary
噂の|うわさの|rumored
昭和の|しょうわの|Showa-era
令和の|れいわの|Reiwa-era
地元の|じもとの|hometown
謎の|なぞの|mystery
月曜の|げつようの|Monday
給料日の|きゅうりょうびの|payday
真夏の|まなつの|midsummer
冷えた|ひえた|chilled
熱い|あつい|burning
眠い|ねむい|sleepy
白い|しろい|white
黒い|くろい|black
濡れた|ぬれた|soaked
秒速の|びょうそくの|split-second
本気の|ほんきの|dead-serious
田舎の|いなかの|country
近所の|きんじょの|next-door
大家の|おおやの|landlord's
部長の|ぶちょうの|my boss's
親戚の|しんせきの|my uncle's
半額の|はんがくの|half-price
限定の|げんていの|limited
最後の|さいごの|final
最初の|さいしょの|first-ever
裸足の|はだしの|barefoot
迷子の|まいごの|lost
寝起きの|ねおきの|half-awake
朝イチの|あさいちの|crack-of-dawn
放課後の|ほうかごの|after-school
週末の|しゅうまつの|weekend
雨の日の|あめのひの|rainy-day
三丁目の|さんちょうめの|3rd-street
押し入れの|おしいれの|closet
隣の|となりの|next-door
二度目の|にどめの|second-round
ぬるい|ぬるい|lukewarm
でかい|でかい|massive
細い|ほそい|skinny
甘い|あまい|sweet
しょっぱい|しょっぱい|salty
赤い|あかい|red
古い|ふるい|old-school
懐かしい|なつかしい|nostalgic
ゆるい|ゆるい|loose
硬い|かたい|rock-hard
未来の|みらいの|future
宇宙の|うちゅうの|cosmic
俺の|おれの|my
お前の|おまえの|your
四角い|しかくい|square
丸い|まるい|round
重たい|おもたい|heavy
新品の|しんぴんの|brand-new
特売の|とくばいの|bargain`

  const B = `冷蔵庫|れいぞうこ|で|in the fridge
コンビニ|こんびに|で|at the konbini
炊飯器|すいはんき|で|in the rice cooker
改札|かいさつ|で|at the gate
屋上|おくじょう|で|on the roof
布団|ふとん|で|in my futon
湯船|ゆぶね|で|in the tub
味噌汁|みそしる|に|into miso soup
レシート|れしーと|に|on a receipt
こたつ|こたつ|で|under the kotatsu
ベランダ|べらんだ|で|on the balcony
公園|こうえん|で|in the park
教室|きょうしつ|で|in class
図書館|としょかん|で|at the library
銭湯|せんとう|で|at the bathhouse
台所|だいどころ|で|in the kitchen
自販機|じはんき|で|at the vending machine
レンジ|れんじ|で|in the microwave
洗濯機|せんたくき|で|in the washer
スーパー|すーぱー|で|at the supermarket
バス停|ばすてい|で|at the bus stop
踏切|ふみきり|で|at the crossing
カラオケ|からおけ|で|at karaoke
楽屋|がくや|で|backstage
ステージ|すてーじ|で|on stage
マイク|まいく|を|the mic
ノート|のーと|に|in my notebook
スマホ|すまほ|で|on my phone
メモ帳|めもちょう|に|in my memo pad
年賀状|ねんがじょう|に|on a New Year card
履歴書|りれきしょ|に|on my resume
家計簿|かけいぼ|に|in the budget book
ハンコ|はんこ|を|the stamp
鍋|なべ|で|in the hot pot
餃子|ぎょうざ|で|with gyoza
納豆|なっとう|で|with natto
ちくわ|ちくわ|で|with a chikuwa
大根|だいこん|で|with a radish
キャベツ|きゃべつ|で|with cabbage
もやし|もやし|で|with bean sprouts
牛乳|ぎゅうにゅう|で|with milk
目覚まし|めざまし|で|with the alarm
ため息|ためいき|で|with a sigh
寝言|ねごと|で|in my sleep
鼻歌|はなうた|で|humming
筋肉|きんにく|で|with muscle
背中|せなか|で|with my back
小指|こゆび|で|with my pinky
くしゃみ|くしゃみ|で|with a sneeze
しゃっくり|しゃっくり|で|with hiccups
小銭|こぜに|で|with spare change
定期券|ていきけん|で|with my pass
割り箸|わりばし|で|with chopsticks
長靴|ながぐつ|で|in rain boots
ジャージ|じゃーじ|で|in a tracksuit
パジャマ|ぱじゃま|で|in pajamas
軍手|ぐんて|で|in work gloves
寝癖|ねぐせ|で|with bed hair
押し入れ|おしいれ|から|from the closet
流し|ながし|から|from the sink
天井|てんじょう|から|from the ceiling
床下|ゆかした|から|from under the floor
階段|かいだん|で|on the stairs`

  // C: 締めの言葉。母音の並びが重なるように多めに入れている（〜おう・〜あい・〜えい・〜ゆう・〜あん/えん）
  const C = `妄想|もうそう|delusion
暴走|ぼうそう|rampage
登場|とうじょう|my entrance
放送|ほうそう|broadcast
行動|こうどう|action
衝動|しょうどう|impulse
想像|そうぞう|imagination
東京|とうきょう|Tokyo
平等|びょうどう|equality
校長|こうちょう|the principal
濃厚|のうこう|extra rich
相当|そうとう|seriously
逃走|とうそう|getaway
構想|こうそう|master plan
絶好調|ぜっこうちょう|on fire
最強|さいきょう|strongest
最高|さいこう|the best
太陽|たいよう|the sun
体操|たいそう|calisthenics
大将|たいしょう|the boss
内容|ないよう|the content
細胞|さいぼう|my cells
解凍|かいとう|defrosting
回答|かいとう|the answer
冷凍|れいとう|frozen food
成長|せいちょう|growth
警報|けいほう|alarm
栄養|えいよう|nutrition
炎上|えんじょう|getting flamed
本当|ほんとう|for real
根性|こんじょう|guts
弁当|べんとう|bento
演奏|えんそう|the performance
運動|うんどう|exercise
店長|てんちょう|the manager
社長|しゃちょう|the CEO
課長|かちょう|section chief
納豆|なっとう|natto
豆腐|とうふ|tofu
冷蔵庫|れいぞうこ|the fridge
限界|げんかい|my limit
世界|せかい|the world
正解|せいかい|the right answer
期待|きたい|expectations
未来|みらい|the future
機械|きかい|the machine
視界|しかい|my view
大会|たいかい|the tournament
再会|さいかい|reunion
最下位|さいかい|dead last
都会|とかい|the city
後悔|こうかい|regret
理解|りかい|understanding
誤解|ごかい|misunderstanding
次回|じかい|next time
宴会|えんかい|the party
展開|てんかい|plot twist
全開|ぜんかい|full throttle
町内会|ちょうないかい|block association
毎回|まいかい|every time
業界|ぎょうかい|the industry
天才|てんさい|genius
店内|てんない|inside the store
心配|しんぱい|worry
圏外|けんがい|no signal
満タン|まんたん|full tank
炭酸|たんさん|soda
散々|さんざん|a total mess
完全|かんぜん|completely
安全|あんぜん|safety
満点|まんてん|perfect score
寒天|かんてん|agar jelly
全然|ぜんぜん|not at all
天然|てんねん|airhead
人間|にんげん|human
新鮮|しんせん|fresh
改善|かいぜん|improvement
最前|さいぜん|the front row
現金|げんきん|cash
年金|ねんきん|pension
人生|じんせい|life
金星|きんせい|Venus
神聖|しんせい|sacred
申請|しんせい|application
先生|せんせい|teacher
煎餅|せんべい|rice cracker
宣誓|せんせい|the oath
全盛|ぜんせい|my prime
精神|せいしん|spirit
宇宙|うちゅう|outer space
空中|くうちゅう|midair
夢中|むちゅう|obsessed
集中|しゅうちゅう|focus
注入|ちゅうにゅう|injection
牛乳|ぎゅうにゅう|milk
流通|りゅうつう|distribution
自由|じゆう|freedom
理由|りゆう|the reason
普通|ふつう|ordinary
苦痛|くつう|pain
優勝|ゆうしょう|the win
給料|きゅうりょう|my salary
球場|きゅうじょう|the ballpark
急上昇|きゅうじょうしょう|trending up
流行|りゅうこう|the trend
通報|つうほう|getting reported
重要|じゅうよう|important
十秒|じゅうびょう|ten seconds
入場|にゅうじょう|admission
中央|ちゅうおう|dead center
終了|しゅうりょう|game over
部長|ぶちょう|the boss
修行|しゅぎょう|training
回覧板|かいらんばん|notice board
炊飯器|すいはんき|rice cooker
味噌汁|みそしる|miso soup
家計簿|かけいぼ|budget book
ハンコ|はんこ|the stamp
月曜日|げつようび|Monday
押し入れ|おしいれ|the closet
ちくわ|ちくわ|chikuwa
大根|だいこん|radish
筋肉|きんにく|muscle
くしゃみ|くしゃみ|a sneeze
パジャマ|ぱじゃま|pajamas
寝癖|ねぐせ|bed hair
目覚まし|めざまし|the alarm
コンビニ|こんびに|the konbini
レシート|れしーと|the receipt
カラオケ|からおけ|karaoke
年賀状|ねんがじょう|New Year card
履歴書|りれきしょ|my resume
換気扇|かんきせん|vent fan
定期券|ていきけん|train pass
ため息|ためいき|a sigh
鼻歌|はなうた|humming
銭湯|せんとう|bathhouse
屋上|おくじょう|the rooftop
天井|てんじょう|the ceiling
教室|きょうしつ|classroom
図書館|としょかん|library
商店街|しょうてんがい|shopping street
特売|とくばい|the sale
新品|しんぴん|brand new
伝説|でんせつ|a legend
放課後|ほうかご|after school
親戚|しんせき|relatives
大家|おおや|landlord
迷子|まいご|lost kid
裸足|はだし|barefoot
半額|はんがく|half price
有休|ゆうきゅう|paid leave
吸収|きゅうしゅう|absorption
収入|しゅうにゅう|income
途中|とちゅう|halfway
熱中|ねっちゅう|all in
給油|きゅうゆ|refueling
祝福|しゅくふく|blessing
不服|ふふく|objection
抽出|ちゅうしゅつ|extraction
心霊|しんれい|ghostly
新鋭|しんえい|rising star
品性|ひんせい|class
編成|へんせい|lineup
時計|とけい|the clock
家計|かけい|household budget
番犬|ばんけん|guard dog
晩年|ばんねん|later years
残念|ざんねん|too bad
断念|だんねん|giving up
観戦|かんせん|watching the game
万年|まんねん|forever
例外|れいがい|the exception
霊界|れいかい|the spirit world
世代|せだい|generation
年代|ねんだい|the era
先代|せんだい|the old master
面会|めんかい|visiting hours
難題|なんだい|tough problem
番外|ばんがい|bonus round`

  // 何も選ばなかった時に勝手に入る言葉（点は0。曲でもこのまま歌われる）
  const FILL = `えーと|えーと|uhh
あのー|あのー|umm
なんだっけ|なんだっけ|what was it`

  const parse = (s, kind) => s.trim().split('\n').map((l, i) => {
    const f = l.split('|')
    return kind === 'b' ? { id: 'b' + i, t: f[0], r: f[1], p: f[2], en: f[3] } : { id: kind + i, t: f[0], r: f[1], en: f[2] }
  })

  // 相手（架空のラッパー）。line = 先に投げてくる1小節（A・B・C）。C がお題
  const RIVALS = [
    { id: 'nuka', name: 'MC ぬか床', en: 'MC Nukadoko', voice: 52, score: 1200, color: '#a9bf62',
      intro: '漬けて三年', introEn: 'Fermenting for 3 years',
      lines: [['ぬか床の|ぬかどこの', '底から|そこから', '妄想|もうそう'], ['台所の|だいどころの', '隅で|すみで', '限界|げんかい']] },
    { id: 'nenkin', name: 'リル年金', en: 'Lil Pension', voice: 42, score: 900, color: '#9fb7a3',
      intro: '芸歴は昭和から', introEn: 'Rapping since the Showa era',
      lines: [['縁側の|えんがわの', '昼寝で|ひるねで', '優勝|ゆうしょう'], ['入れ歯を|いればを', '外して|はずして', '宇宙|うちゅう']] },
    { id: 'kakaricho', name: 'ヤング係長', en: 'Young Supervisor', voice: 53, score: 1350, color: '#8fa3c4',
      intro: '定時で帰る男', introEn: 'Leaves at 5 sharp',
      lines: [['定時の|ていじの', 'チャイムで|ちゃいむで', '人生|じんせい'], ['稟議書を|りんぎしょを', '通して|とおして', '完全|かんぜん']] },
    { id: 'hanko', name: 'MC 反抗期', en: 'MC Rebel Phase', voice: 34, score: 1050, color: '#d98b6a',
      intro: '門限は午後六時', introEn: 'Curfew is 6 p.m.',
      lines: [['母ちゃんの|かあちゃんの', '唐揚げ|からあげ', '最高|さいこう'], ['宿題|しゅくだい', '出さずに|ださずに', '正解|せいかい']] },
  ]

  // 点の称号（〇〇級ラッパー）
  const RANKS = [
    [0, '鼻歌級', 'Humming-Level'], [200, '風呂場級', 'Shower-Level'], [450, '町内会級', 'Block-Party-Level'], [750, '県大会級', 'Regional-Level'],
    [1050, '全国大会級', 'National-Level'], [1400, 'ドーム級', 'Dome-Level'], [1800, '伝説級', 'Legend-Level'],
  ]

  const T = {
    ja: {
      title: 'ラッパー選手権', sub: '流れてくる言葉で韻を踏め', start: 'マイクを握る', how: '遊び方',
      howBody: [
        '相手が先に1小節かましてくる。最後の言葉がお題',
        '流れてくる言葉を1つずつ拾って、4小節の歌詞を作る',
        '小節の最後の言葉が、お題と母音の並びで後ろから何文字合うかで点が決まる',
        '早く拾うほど点が乗る。最後の小節は点が倍',
        '審査員はいない。客の歓声が相手より大きければ勝ち',
        'できた歌詞は、自分で作ったビート（おまかせも選べる）に乗って、声つきで流れる',
      ],
      howNote: '母音の並び: 妄想（もうそう）＝ o・o・o・o',
      close: 'とじる', vs: 'VS', round: '決勝', yourTurn: 'お前の番', bar: '小節', pickA: '頭の言葉', pickB: '真ん中', pickC: '締めの言葉',
      odai: 'お題', ready: '踏め', song: 'ステージ', cheer: '歓声', win: '勝ち', lose: '負け', champ: '優勝', best: '自己ベスト',
      rapper: 'ラッパー', again: 'もう一回', post: 'Xでポスト', dex: '韻の図鑑', dexCount: (n, m) => `踏んだ言葉 ${n} / ${m}`,
      dexEmpty: 'まだ何も踏んでいない', back: 'もどる', score: '点', rhyme: (n) => `${n}文字韻`, parrot: 'オウム返し',
      flow: 'フロウ', inner: '中の韻', head: '頭韻', punch: 'パンチライン', fill: 'えーと…', boo: 'ブーイング',
      shareText: (rank, sc, rv, w) => `ラッパー選手権で「${rank}ラッパー」${sc}点。${rv}に${w}`,
      mk: {
        title: 'ビートを作れ', hint: 'パッドを叩いて、4小節ぶん録音', rec: '録音スタート', ready: '用意', recNow: '録音中', left: (s) => `残り ${s}`,
        go: 'このビートで行く', redo: '撮り直す', dub: '重ねる', fix: 'ずれ直し', on: 'あり', off: 'なし', skip: 'おまかせビートで行く', last: 'さっきのビートで行く', again: 'ビートを作り直す',
        info: (n, k) => `叩いた数 ${n}・${k}音`, thin: '少なすぎる。撮り直すか、おまかせビートで', sparse: 'すかすか', none: '1発も叩いていない。撮り直すか、おまかせビートで',
      },
      loading: 'マイクチェック中', skip: '曲を飛ばす', newW: '新',
      credit: '声 VOICEVOX:玄野武宏 / 雀松朱司 / 白上虎太郎 / ちび式じい / 麒ヶ島宗麟　ビート pickentcode (CC0)　パッド音 stargate-sample-pack (CC0)　歓声 Work With Sounds / Torsten Nilsson (CC BY 4.0)　拍手 Wikimedia Commons (Public domain)',
    },
    en: {
      title: 'RAPPER SHOWDOWN', sub: 'Rhyme with the words flying by', start: 'Grab the mic', how: 'How to play',
      howBody: [
        'Your rival drops one bar first. Its last word is the target',
        'Tap words as they fly by to build 4 bars of lyrics',
        'Score comes from how many vowels of each bar\'s last word match the target, counted from the end',
        'Faster picks earn flow points. The last bar counts double',
        'No judges. Get louder cheers than your rival to win',
        'Then your lyrics play over your own beat (or the preset one), with a voice',
      ],
      howNote: 'The words are Japanese. Vowels: mousou = o-o-o-o',
      close: 'Close', vs: 'VS', round: 'FINAL', yourTurn: 'Your turn', bar: 'Bar', pickA: 'Opener', pickB: 'Middle', pickC: 'Closer',
      odai: 'Target', ready: 'Rhyme', song: 'On stage', cheer: 'Cheers', win: 'WIN', lose: 'LOSE', champ: 'CHAMP', best: 'BEST',
      rapper: 'Rapper', again: 'Again', post: 'Post on X', dex: 'Rhyme Book', dexCount: (n, m) => `Words rhymed ${n} / ${m}`,
      dexEmpty: 'Nothing rhymed yet', back: 'Back', score: 'pts', rhyme: (n) => `${n}-vowel rhyme`, parrot: 'Parroting',
      flow: 'Flow', inner: 'Inner rhyme', head: 'Head rhyme', punch: 'Punchline', fill: 'uhh...', boo: 'Boo',
      shareText: (rank, sc, rv, w) => `RAPPER SHOWDOWN: "${rank} Rapper" ${sc} pts vs ${rv} - ${w}`,
      mk: {
        title: 'Make your beat', hint: 'Tap the pads. 4 bars get recorded', rec: 'Record', ready: 'Ready', recNow: 'REC', left: (s) => `${s}s left`,
        go: 'Use this beat', redo: 'Redo', dub: 'Layer', fix: 'Snap', on: 'On', off: 'Off', skip: 'Use the preset beat', last: 'Use the last beat', again: 'Remake the beat',
        info: (n, k) => `${n} hits, ${k} sounds`, thin: 'Too few hits. Redo it or use the preset beat', sparse: 'Sparse', none: 'No hits. Redo it or use the preset beat',
      },
      loading: 'Mic check', skip: 'Skip song', newW: 'NEW',
      credit: 'Voices VOICEVOX:Kurono Takehiro / Suzumatsu Shuji / Shirakami Kotaro / Chibishikiji / Kigashima Sourin. Beat pickentcode (CC0). Pad sounds stargate-sample-pack (CC0). Crowd Work With Sounds / Torsten Nilsson (CC BY 4.0). Applause Wikimedia Commons (Public domain)',
    },
  }

  return { A: parse(A, 'a'), B: parse(B, 'b'), C: parse(C, 'c'), FILL: parse(FILL, 'f'), RIVALS, RANKS, T, BPM: 75 }
})()
