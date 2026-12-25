# HONEY★BEE★GIRL

**[ゲームで遊ぶ](https://spinel-azure.github.io/honey-bee-girl/)**

ハニーちゃんとシスターが花畑を守る、縦画面の弾幕シューティング。ステージ01「FLOWER GARDEN」は、中ボスのフラワーガードと最終ボスのヴェスパ・クラリスが登場します。

## ローカルで遊ぶ

フォルダー構成を保ったまま index.html をダブルクリックすると、ステージ5まで遊べます。HTTPで試す場合は、Python 3が使える環境で次のコマンドを実行し、[ローカル版](http://127.0.0.1:8000/)を開きます。

```sh
python -m http.server 8000 --bind 127.0.0.1
```

| 操作 | キーボード | ゲームパッド（Xbox / PlayStation） | スマートフォン |
| --- | --- | --- | --- |
| 移動 | 方向キー / WASD | 左スティック / 十字キー | 相対ドラッグ |
| ショット | 自動 | 自動 | 自動 |
| 低速 | Shiftを押している間 | LB / L1を押している間 | SLOWで切り替え |
| ボム | X | B / ○ | BOMB |
| ACTION（橋の下を潜る） | C | X / □ | QTEバー表示中に中央下のACTIONをタップ |
| ポーズ・再開 | P / Esc | Menu / OPTIONS | 右上のⅡ / RESUME |
| メニュー | Tab・Enter | 上下で選択、A / ×で決定 | タップ |

スマートフォンでもUSB・Bluetoothゲームパッドを使用できます。USBで接続するか端末の設定でペアリングし、ゲーム画面を一度タップしてからパッドのボタンを押してください。PCと同じボタン配置です。ブラウザが標準配列として認識する機種に対応し、配列情報がない機種でも左スティックとボタンを読み取ります。この場合、ボタン配置は機種によって異なります。

ハニーはHP10の拡散ショット機。シスターはHP8の高速機で、通常は威力2の直進弾を2発、SLOWでは白い芯の青レーザーで正面の敵1体を狙います。キャラクター選択の確認画面で両方の撃ち方を見比べられます。

PLAYABLE DEMO Ver.1.3 では通常モードでステージ5まで進めます。スマートフォンで動作が重い場合は OPTION の「STAGE 5 背景」を 2D に切り替えてください。地上・地下回廊、縦穴、女王の間が従来の背景になり、設定はブラウザに保存されます。

ステージ1〜4のボスには戦闘前後のボイスと退場演出があります。台詞に合わせて文字と口元が動きます。既読のイベントをもう一度見るには、OPTION の EVENT SCENE を ALWAYS に設定してください。ボイスの音量は効果音と連動します。

通常モードは FLOWER GARDEN → FOREST STREAM → BONUS 1st（FLOWER EXPRESS）→ SILKWOOD FOREST → VIOLET GREENHOUSE → BONUS 2nd（VIOLET GREENHOUSE）→ STAGE 5（QUEEN’S HIVE）の順に進みます。次のステージには機体、得点、HP、ボム、ショットレベルを引き継ぎます。POWER HONEYで最大レベル4まで強化でき、被弾すると1段階下がります。レベル4でさらにPOWER HONEYを取ると、1個につき10,000点を獲得します。

各ステージのボス戦では「HONEY CHANCE!」が発動します。中ボスとボーナスステージは対象外です。ボス登場から10秒以内の撃破で200,000点、以降は毎秒10,000点ずつ減少し、30秒以降は0点です。時間切れでも戦闘は続きます。

初弾命中前の接近時間も含めて1/60秒単位で計測し、会話、ポーズ、バリアなど戦闘が止まる時間と撃破後の演出は除きます。得点は小数点以下を切り捨て、撃破時に一度だけ加算します。通常プレイでは次の面、最終得点、自己ベスト、共有コード、ランキングに反映されます。世界・機体別ランキングへの登録は従来どおり運用者が共有コードを登録します。

ボーナスステージではジェム1個につき500点を獲得します。取り逃すとCHAINが切れます。終了時に最長CHAIN × 5,000点をMAX CHAIN BONUSとして1回だけ加算します。全60個を連続で取ると通常点30,000点とボーナス300,000点で合計330,000点です。満タン時の補給ボーナスは別に加算します。

1st・2nd共通でHPは＋5、BOMBは＋1です。取得直前に満タンならHPは50,000点、BOMBは10,000点に変換します。どちらも最長チェインと満タン補給を合わせて最大440,000点です。2ndの検証手順は [VIOLET GREENHOUSE](VIOLET_GREENHOUSE.md) を参照してください。

ステージクリア時には、残りHP × 2,000点と残りボム × 10,000点がスコアに加算されます。

スマートフォンでは、上下の黒帯を含む戦闘画面に指を置くと、指を動かした分だけ自機が移動します。指を止めると自機も停止します。SLOWで通常移動と低速移動を切り替えます。ショットは自動です。移動中も別の指でBOMBを押せます。ハイスコアはブラウザの `localStorage` に `honey-best` で保存します。

## ボス会話の再生設定

OPTION の `EVENT SCENE` で `ALWAYS`（毎回）、`FIRST ONLY`（初期設定・未視聴のみ）、`SKIP`（会話を省略）を選べます。設定と再生完了の履歴はブラウザに保存します。ボス出現の警報とBGMの切り替えは、会話を省略しても流れます。

戦闘前の会話を最後まで再生すると、戦闘再開から2秒間は自機とボスにバリアが付き、ボムを使えません。この2秒は HONEY CHANCE! の計測から除きます。

## スコアシェアコード Ver.1.3

通常プレイのゲームオーバー画面では、SHARE CODE から名前を入力してコードを発行できます。発行せずに RETRY または TITLE も選べます。自己ランキングはコード発行後も同じプレイを1件として扱います。デバッグプレイは記録対象外です。

13文字コードは従来の STAGE 1、STAGE 2、BONUS CLEAR（旧デモクリア）に加え、STAGE 3、STAGE 4、2ND CLEAR を区別します。到達面のない旧コードは「---」と表示します。追加した3種類は2,000万点未満を分単位、それ以上の8桁以内の得点を15分単位で記録します。得点は丸めません。従来のコードの意味と時刻精度は変わりません。

STAGE 5 と ALL CLEAR の記録には14文字のコードを発行し、得点を丸めず時刻を分単位で記録します。旧版の13文字コードも読み取れます。

ランキングJSONの形式は `HBG-score-ranking-1.1` のままです。公式ランキングの登録には、旧版と新しい到達面の両方を読み取れる Ver.1.3 対応の登録ツールを使用します。

真クイーンを倒して女王の間に帰還すると、自動でNAME ENTRYへ進み、半角英数字・ピリオド・@で1～3文字の名前を入力します。パネルをタップするか、方向キーとEnter／Space、または文字キーで入力します。DEL／Backspaceで削除、ENDで確定すると、最終リザルトから14文字のコードをコピーできます。ボーナス込みのスコアとクリア時刻（JST）はそのプレイで固定されます。NEXTでエンドカードを表示します。

## ランキングの見方

タイトル画面で15秒待つと、自己・世界総合・ハニー・シスターの順に、各部門の上位10件が表示されます。自己ランキングには、このブラウザで遊んだ記録が残ります。ランキング表示中にキーを押すか、画面をクリック・タップするとタイトルに戻れます。

## 構成

- `index.html` と `css/style.css` はタイトル、HUD、オーバーレイ、画面サイズへの対応。
- `js/main.js` は画面遷移、ゲームループ、ハイスコア。 `js/game.js` は戦闘の状態とルール。
- `js/input.js` はキーボードとPointer Events。 `js/gamepad.js` はゲームパッド。 `js/renderer.js` はCanvas 2D描画とAVIFシートの切り出し。
- `assets/images/avif/` のAVIFをゲームで使用。 `assets/player/`、`assets/enemies/`、`assets/backgrounds/` のPNGは試作版の素材。
- `assets/fonts/` のTHS VRAMとDotGothic16を使用。 `assets/se/` のWAVは自機ショット、被弾、雑魚撃破、ボス命中、ボス撃破、ボスショットの6種類。

## 確認と公開

Node.js 24で戦闘ルールとゲームパッドの回帰テストを実行できます。

```sh
node --test
```

ゲーム本体はビルド不要です。GitHub Pagesでは公開元を `main` の `/(root)` に設定します。リポジトリ名のサブパスからも参照できるよう、素材とコードのURLは相対パスです。[GitHub Pagesの公開元設定](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site)

THS VRAMはWeb表示にWOFF2版を参照しています。フォントの文書は `assets/fonts/` にあります。

## 著作権とゲーム素材の利用について

© 2026 Spinel azure

『HONEY★BEE★GIRL』に含まれるキャラクター、イラスト、背景画像、アニメーション、音楽、効果音、ロゴなどの権利は、それぞれの権利者に帰属します。

ゲームの一般公開に伴って、ゲーム素材を自由に利用できるようになるわけではありません。通常のゲームプレイ、法令上認められる利用、以下のガイドラインで認める利用、または別途許可された利用を除き、ゲーム素材の転載、複製、改変、二次利用、再配布および商用利用を許諾していません。

別途明記がない限り、ソースコードのライセンスはゲーム素材には適用されません。

## 実況プレイ・動画配信ガイドライン

SPINEL GAME STUDIO では、『HONEY★BEE★GIRL』の実況プレイ、動画投稿、ライブ配信、SNS での紹介を歓迎しています！

以下の範囲であれば、事前のご連絡や個別の許可申請は不要です。

### 歓迎する活動

- 実況あり・実況なしのプレイ動画の投稿とライブ配信
- 攻略動画、解説動画、レビュー動画の制作と投稿
- タイムアタックやスコアアタックの動画投稿と配信
- 自分のプレイ映像の編集、切り抜き、字幕の追加
- SNS へのスクリーンショットやプレイ動画の投稿
- ゲーム画面を使った動画サムネイルの制作
- 動画投稿・配信サービスの公式機能による収益化（広告収益、投げ銭、メンバーシップなど）

通常のプレイ中に流れる BGM や効果音は、プレイ映像の一部としてそのまま動画や配信に含めていただけます。ラスボス戦やエンディングを含め、ゲームの進行度による配信範囲の制限はありません。

### このガイドラインで許可していないこと

- BGM や効果音を単体で取り出して公開、配布すること
- ゲーム内の楽曲を聴くことが主な目的となる動画の投稿や配信
- キャラクター画像、背景、アニメーションなどを取り出し、単体または素材集として配布すること
- ゲーム素材を無断で他のゲームやアプリなどに流用すること
- ゲーム素材を使った商品を無断で販売すること
- 本作品やゲーム素材を自分が制作したと偽ること
- 公式の作品、動画、配信、アカウントであるかのように誤認させること
- 第三者が本作品の楽曲やゲーム映像を Content ID などの権利管理システムに登録すること

### クレジット表記のお願い

動画の概要欄や配信ページなどで、以下の情報をご紹介いただけると嬉しいです。クレジット表記とリンクの掲載は任意です。

- ゲームタイトル　HONEY★BEE★GIRL
- 制作　SPINEL GAME STUDIO
- © 2026 Spinel azure
- [公式ゲームページ](https://spinel-azure.github.io/honey-bee-girl/)

### ご注意

- 本ガイドラインは、SPINEL GAME STUDIO が許諾できる権利の範囲内で適用されます。
- 第三者が権利を持つ素材については、各権利者の利用条件が優先されます。
- ご利用の動画投稿・配信サービスの規約を守ってください。
- 本ガイドラインは、法令上認められた利用を制限しません。
- 本ガイドラインは、必要に応じて更新することがあります。

皆さまのプレイ動画や実況配信を楽しみにしています！

SPINEL GAME STUDIO

## Copyright and Game Asset Usage

© 2026 Spinel azure

The rights to the characters, illustrations, backgrounds, animations, music, sound effects, logos, and other assets in HONEY★BEE★GIRL belong to their respective rights holders.

Making the game publicly available does not grant unrestricted permission to use its assets. Except for ordinary gameplay, uses permitted by law, uses covered by the guidelines below, or uses separately authorized, we do not grant permission to republish, copy, modify, reuse, redistribute, or commercially exploit game assets.

Unless otherwise stated, the source code license does not apply to game assets.

## Gameplay Video and Streaming Guidelines

SPINEL GAME STUDIO welcomes gameplay videos, live streams, and social media posts featuring HONEY★BEE★GIRL!

You do not need to contact us in advance or request individual permission for activities covered by these guidelines.

### Activities we welcome

- Posting gameplay videos and live streaming gameplay with or without commentary
- Creating and posting walkthroughs, tutorials, and reviews
- Posting videos and live streaming speedruns and score attacks
- Editing, clipping, and adding subtitles to your own gameplay footage
- Sharing screenshots and gameplay clips on social media
- Creating video thumbnails using in-game screenshots
- Monetizing videos and streams through official platform features such as advertising, tips, and memberships

You may include in-game music and sound effects as they occur during normal gameplay in your videos and streams. You may show any part of the game, including the final boss and ending.

### Activities not authorized by these guidelines

- Extracting music or sound effects for standalone publication or distribution
- Posting or streaming content primarily intended for listening to the game's music
- Extracting and distributing artwork, backgrounds, animations, or other game assets individually or in collections
- Reusing game assets in other games or applications without permission
- Selling merchandise featuring game assets without permission
- Falsely claiming that you created the game or its assets
- Misleading viewers into thinking your work, video, stream, or account is official
- Registering the game's music or footage with Content ID or similar rights management systems as a third party

### Credits

We would appreciate a mention in your video description or on your streaming page. Credits and links are optional.

- Game title: HONEY★BEE★GIRL
- Developed by SPINEL GAME STUDIO
- © 2026 Spinel azure
- [Official game page](https://spinel-azure.github.io/honey-bee-girl/)

### Additional notes

- These guidelines apply only to rights that SPINEL GAME STUDIO is authorized to license.
- For third-party assets, the terms set by their respective rights holders take precedence.
- Please follow the terms of the video or streaming platform you use.
- These guidelines do not restrict uses permitted by law.
- We may update these guidelines as needed.

We look forward to watching your gameplay videos and live streams!

SPINEL GAME STUDIO
