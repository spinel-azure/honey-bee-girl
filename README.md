# HONEY★BEE★GIRL

**[ゲームで遊ぶ](https://spinel-azure.github.io/honey-bee-girl/)**

ハニーちゃんが花畑を守る、縦画面の弾幕シューティング。ステージ01「FLOWER GARDEN」は、中ボスのフラワーガードと最終ボスのホーネットクイーンが登場します。

## ローカルで遊ぶ

`index.html` をダブルクリックしてブラウザで開きます。HTTPで確認したい場合は、例えばPython 3が使える環境で次のコマンドを実行し、[ローカル版](http://127.0.0.1:8000/)を開けます。

```sh
python -m http.server 8000 --bind 127.0.0.1
```

| 操作 | キーボード | ゲームパッド（Xbox / PlayStation） | スマートフォン |
| --- | --- | --- | --- |
| 移動 | 方向キー / WASD | 左スティック / 十字キー | 相対ドラッグ |
| ショット | 自動 | 自動 | 自動 |
| 低速 | Shiftを押している間 | LB / L1を押している間 | SLOWで切り替え |
| ボム | X | B / ○ | BOMB |
| ポーズ・再開 | P / Esc | Menu / OPTIONS | 右上のⅡ / RESUME |
| メニュー | Tab・Enter | 上下で選択、A / ×で決定 | タップ |

スマートフォンでもUSB・Bluetoothゲームパッドを使用できます。USBで接続するか端末の設定でペアリングし、ゲーム画面を一度タップしてからパッドのボタンを押してください。PCと同じボタン配置です。ブラウザが標準配列として認識する機種に対応し、配列情報がない機種でも左スティックとボタンを読み取ります。この場合、ボタン配置は機種によって異なります。

ステージクリア時には、残りHP × 2,000点と残りボム × 10,000点がスコアに加算されます。

スマートフォンでは、上下の黒帯を含む戦闘画面に指を置くと、指を動かした分だけ自機が移動します。指を止めると自機も停止します。SLOWで通常移動と低速移動を切り替えます。ショットは自動です。移動中も別の指でBOMBを押せます。ハイスコアはブラウザの `localStorage` に `honey-best` で保存します。

## スコアシェアコード Ver.1.1

ステージクリア後、ご褒美画像からNAME ENTRYへ進み、半角英数字・ピリオド・@で1～3文字の名前を入力します。パネルをタップするか、方向キーとEnter／Space、または文字キーで入力します。DEL／Backspaceで削除、ENDで確定すると、最終リザルトから13文字のコードをコピーできます。ボーナス込みのスコアとクリア時刻（JST）はそのプレイで固定されます。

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
