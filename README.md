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
| 移動 | 方向キー / WASD | 左スティック / 十字キー | フローティングスティック |
| ショット | 自動 | 自動 | 自動 |
| 低速 | Shiftを押している間 | LB / L1を押している間 | SLOWで切り替え |
| ボム | X | B / ○ | BOMB |
| ポーズ・再開 | P / Esc | Menu / OPTIONS | 右上のⅡ / RESUME |
| メニュー | Tab・Enter | 上下で選択、A / ×で決定 | タップ |

ゲームパッドは、ブラウザが標準マッピングとして認識するものに対応しています。接続したらゲーム画面を手前にして、パッドのボタンを押してください。

スマートフォンでは、上下の黒帯を含む戦闘画面に指を置くと、その位置にスティックが現れます。少し倒すとその方向へ一定速度で移動し、指を離すと停止します。速度はSLOWで切り替えます。移動中も別の指でBOMBを押せます。ハイスコアはブラウザの `localStorage` に `honey-best` で保存します。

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
