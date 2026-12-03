# Life Pilot: Reboot

天気と利用者のコンディションを、無理なく実行できる「今日のミッション」に変換するレトロゲーム風 PWA です。Open-Meteo の気象データを安全ルールで判定し、7 人の AI パイロットが生活改善をサポートします。

本リポジトリは、大学の経営情報システム系ゼミにおける REST API 活用実習と、卒業制作 **Life Pilot: Reboot** の先行開発を兼ねています。

## 公開先

- GitHub Pages: <https://okc33.github.io/api-apuri/>
- Repository: <https://github.com/okc33/api-apuri>

## 主な機能

- 名古屋・東京・大阪の天気を Open-Meteo Weather Forecast API から取得
- ブラウザの Geolocation API による現在地の天気取得（座標は保存せずメモリ上だけで利用）
- 現在気温、天候、今日の予想最高気温、最大降水確率の表示
- 気分（絶好調／ふつう／ちょっと不調／サボり気味）に合わせたミッション調整
- 天候条件に応じた固定ミッションの自動選定と、選定理由の表示
- 猛暑・大雨／雷雨・高降水確率・寒冷・快適な晴天を確認できる DEMO シナリオ
- 4〜5 問の相性診断と、7 人のパイロットからの選択・変更
- Gemini API による人格別のミッション候補生成（利用できない場合は固定ミッションを継続）
- ミッションのタイマー、手動完了、達成ログ（最大 30 件）
- Speech Synthesis、バイブレーション、シェイク検知、水平設置判定、ブラウザ通知
- プロフィール、診断結果、設定、達成ログの localStorage 保存
- Service Worker によるオフライン時のアプリシェルキャッシュと PWA 対応

## ミッション判定

天気に応じて、上から順に最初に一致したルールを適用します。

| 優先度 | ルール | 条件 | 提案 |
|:---:|:---|:---|:---|
| 1 | `EXTREME_HEAT` | 予想最高気温が 35℃以上 | 室内ストレッチ（5分） |
| 2 | `SEVERE_WEATHER` | WMO コード 65, 67, 82, 95, 96, 99 | 屋内運動（5分） |
| 3 | `HIGH_PRECIP_PROB` | 最大降水確率が 60%以上 | 室内運動（10分） |
| 4 | `COLD_WEATHER` | 予想最高気温が 10℃未満 | 室内ウォームアップ（5分） |
| 5 | `OUTDOOR_WALK` | 上記以外 | 屋外ウォーキング（10分） |
| - | `DATA_FALLBACK` | 重要な気象データが欠損 | 室内の軽いリフレッシュ（3分） |

同じ天候でも、低調時は回復を優先し、サボり気味のときは再起動しやすい内容に調整します。猛暑・荒天・寒冷・気温不明時には、AI 候補生成でも屋外ミッションを許可しません。

## パイロット

相性診断は医学的な診断ではなく、行動サポートの距離感を選ぶための機能です。診断結果は Gemini を利用できない場合もローカル判定で生成されます。

`dog`、`grandma`、`operator`、`scientist`、`lady`、`sergeant`、`blackcat` の 7 人を収録しています。診断結果に縛られず、いつでも一覧から変更できます。

## 技術構成

- フロントエンド: HTML5 / CSS3 / Vanilla JavaScript（ES Modules）
- 気象 API: [Open-Meteo Weather Forecast API](https://open-meteo.com/en/docs)
- AI: Google Gemini API（Cloudflare Workers 経由）
- 端末機能: Geolocation API、Speech Synthesis、Vibration API、DeviceMotion、DeviceOrientation、Notifications
- 永続化: `localStorage`
- PWA: `manifest.json`、`sw.js`、GitHub Pages
- テスト: Node.js 標準 `assert`、Puppeteer 用の検証スクリプト

主要ファイル:

| ファイル | 役割 |
|:---|:---|
| `index.html` | 画面構成と UI |
| `app.js` | 画面遷移、状態管理、イベント処理 |
| `weather.js` | Open-Meteo 通信、WMO コード変換、DEMO データ |
| `mission.js` | 天候・気分からのミッション判定 |
| `profile.js` | パイロット、プロフィール、診断結果の管理 |
| `ai.js` | Gemini Worker 通信、ローカル診断、候補の再検証 |
| `intervention.js` | 音声、振動、センサー、通知の制御 |
| `worker/src/index.js` | Gemini API のプロキシ、CORS、入力・出力検証 |

## ローカルで起動

ES Modules と Service Worker を使うため、`file://` ではなく HTTP サーバー経由で起動してください。

```bash
npx serve .
# または
python -m http.server 8000
```

ブラウザで <http://localhost:8000/>（`serve` の場合は表示された URL）を開きます。

## テスト

```bash
npm install
npm test
```

個別に実行する場合:

```bash
node tests/mission.test.js
node tests/ai.test.js
node tests/profile.test.js
```

## Gemini Worker の設定

AI 機能は必須ではありません。未設定・通信失敗・不正なレスポンスの場合は、相性診断はローカル診断へ、ミッションは固定ルールへフォールバックします。

本番で AI を有効にする場合:

1. `worker/` で Cloudflare にログインする。
2. `wrangler secret put GEMINI_API_KEY` で API キーを Worker Secret に登録する。
3. `worker/wrangler.toml` の `ALLOWED_ORIGIN` を公開サイトの Origin に設定する。
4. `worker/` から `wrangler deploy` を実行する。
5. デプロイされた Worker の `/api/missions` URL を `ai-config.js` の `WEATHER_MISSION_AI_ENDPOINT` に設定する。

API キーを `ai-config.js` やフロントエンドへ直接書き込まないでください。疎通確認には Worker の `/api/health` を利用できます。

## 安全上の注意

このアプリは医療機器・医療行為ではありません。ミッションは軽い生活改善の提案であり、体調や天候に不安がある場合は実行を中止してください。AI が生成した候補も、クライアントと Worker の両方でカテゴリ・時間・屋外行動の安全条件を検証します。

## ライセンス・クレジット

気象データには Open-Meteo を使用しています。キャラクターアート、UI、アプリケーションコードは本リポジトリの制作物です。
