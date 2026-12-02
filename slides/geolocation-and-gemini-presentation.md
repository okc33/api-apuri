---
marp: true
theme: default
paginate: true
size: 16:9
style: |
  section {
    background-color: #0c121d;
    color: #e2e8f0;
    font-family: 'DotGothic16', 'Helvetica Neue', 'Hiragino Kaku Gothic ProN', Meiryo, sans-serif;
    padding: 28px 40px;
    font-size: 17px;
    line-height: 1.45;
  }
  h1 {
    font-size: 1.55rem;
    color: #fbbf24;
    border-bottom: 3px solid #3b82f6;
    padding-bottom: 5px;
    margin-bottom: 12px;
    text-shadow: 2px 2px 0 #000;
  }
  h2 {
    font-size: 1.2rem;
    color: #38bdf8;
    margin-bottom: 8px;
  }
  h3 {
    font-size: 1.0rem;
    color: #4ade80;
    margin-bottom: 5px;
  }
  strong {
    color: #38bdf8;
  }
  .highlight-box {
    background-color: #141f30;
    border-left: 4px solid #38bdf8;
    padding: 7px 12px;
    margin: 6px 0;
    border-radius: 2px;
  }
  .highlight-warn {
    background-color: #241618;
    border-left: 4px solid #f87171;
    padding: 7px 12px;
    margin: 6px 0;
    border-radius: 2px;
  }
  .tag {
    display: inline-block;
    padding: 2px 6px;
    border-radius: 3px;
    font-size: 0.72rem;
    font-weight: bold;
  }
  .tag-green { background: #065f46; color: #6ee7b7; border: 1px solid #10b981; }
  .tag-blue { background: #1e3a8a; color: #93c5fd; border: 1px solid #3b82f6; }
  .tag-amber { background: #78350f; color: #fde68a; border: 1px solid #f59e0b; }
  pre, code {
    font-family: 'Consolas', 'Courier New', monospace;
    font-size: 0.75rem;
    background-color: #070c14;
    border: 1px solid #1e293b;
    border-radius: 4px;
    line-height: 1.3;
  }
  table {
    font-size: 0.78rem;
    border-collapse: collapse;
    width: 100%;
    margin-top: 6px;
  }
  th {
    background-color: #1e293b;
    color: #38bdf8;
    border: 1px solid #334155;
    padding: 4px 8px;
    text-align: left;
  }
  td {
    border: 1px solid #334155;
    padding: 4px 8px;
    background-color: #0f1724;
  }
  footer {
    font-size: 0.65rem;
    color: #64748b;
  }
---

<!-- 
_class: lead
_paginate: false
-->

# Weather Mission 機能拡張
## 位置情報の取得方法 & 今後の Gemini API 導入計画
### ― ユーザー体験の即時性向上とパーソナライズミッション生成 ―

<div style="display: flex; gap: 20px; align-items: center; margin-top: 10px;">
  <div style="flex: 1.4;">
    <p style="font-size: 0.95rem; margin-bottom: 4px;"><strong>発表テーマ</strong>: Geolocation API による現在地連動 と Cloudflare × Gemini API の設計</p>
    <p style="font-size: 0.88rem; margin-bottom: 8px;"><strong>プロジェクト</strong>: Weather Mission（Life Pilot: Reboot 先行プロトタイプ）</p>
    <div class="highlight-box">
      <strong>本資料のポイント:</strong><br>
      ① ブラウザ Geolocation API と Open-Meteo による安全な現在地天気の取得<br>
      ② Cloudflare Workers を活用した、APIキーを露出させない Gemini API 導入手法
    </div>
  </div>
</div>

---

# 1. 機能拡張の全体像・背景と目的

<div style="display: grid; grid-template-columns: 1fr 1fr; gap: 16px;">
  <div class="highlight-box">
    <h3>📍 1. 位置情報（現在地）の連動</h3>
    <p><strong>【課題】</strong><br>手動の都市選択（名古屋/東京/大阪）だけでは、移動中や対象外エリアで即時性が損なわれる。</p>
    <p><strong>【解決策】</strong><br>ブラウザ標準の <strong>Geolocation API</strong> を活用し、ワンタップで現在地の天気を取得。ユーザーの手間をゼロに。</p>
    <span class="tag tag-green">実装完了</span> <span class="tag tag-blue">プライバシー配慮</span>
  </div>

  <div class="highlight-box">
    <h3>🤖 2. Gemini API の導入計画</h3>
    <p><strong>【課題】</strong><br>固定ルール判定（5種類）のみでは単調になりやすく、ユーザーの細かな希望（時間や気分）に寄り添えない。</p>
    <p><strong>【解決策】</strong><br><strong>Gemini 2.5 Flash</strong> と連携し、天気条件と希望に応じたミッション候補を動的生成。</p>
    <span class="tag tag-amber">コード実装済</span> <span class="tag tag-blue">Worker経由秘匿</span>
  </div>
</div>

<div class="highlight-box" style="margin-top: 10px;">
  <strong>設計方針</strong>: どちらの機能も「安全第一」。位置情報は永続保存せず、AI生成は厳格な安全バリデーションで制御。
</div>

---

# 2. 【位置情報】現在地取得の全体処理フロー

```
【トリガー】
  ├─ ① アプリ起動時（initApp）: サイレントで位置情報確認（エラー通知は出さない）
  └─ ② ボタン押下（#location-btn）: 明示的な取得 & 都市選択モードとのトグル
                                  │
                                  ▼
      【navigator.geolocation.getCurrentPosition()】
                                  │
          ┌───────────────────────┴───────────────────────┐
          ▼                                               ▼
       【成功時】                                      【失敗・拒否時】
  ・緯度・経度をメモリ(state)に保持              ・都市選択モード（名古屋）へ自動復帰
  ・fetchWeatherDataByCoordinates(lat, lon)       ・「現在地を取得できませんでした」通知
  ・UIに「📍 現在地を使用中」と明示               ・固定都市の天気データを通常通り取得
```

- **ユーザー操作の煩わしさを排除**: 許可されていれば自動取得、拒否されても操作を阻害せず通常利用可能。

---

# 3. 【位置情報】技術仕様とプライバシー設計

### ① 高速化と省電力を両立する測位オプション
```javascript
navigator.geolocation.getCurrentPosition(onSuccess, onError, {
  enableHighAccuracy: false, // バッテリー消費を抑え、Wi-Fi/基地局ベースの測位を許容
  timeout: 8000,             // 8秒でタイムアウトし、画面のフリーズを防止
  maximumAge: 300000         // 過去5分間（300,000ms）以内のキャッシュを再利用し高速化
});
```

### ② プライバシーへの配慮（トラッキング防止）
- **メモリ内（`state.coordinates`）のみに保持**: `localStorage` や Cookie には一切保存しない。
- **画面表示での明示**: ステータス欄に `「現在地を使用中（座標は保存しません）」` と表示。
- **外部送信は天気APIのみ**: 取得した座標は Open-Meteo の予報リクエストにのみ使用。

---

# 4. 【位置情報】Open-Meteo API 連携処理

- 取得した座標（緯度・経度）をパラメータにして、Open-Meteo API を呼び出します。

```javascript
// weather.js: fetchWeatherDataByCoordinates(lat, lon)
const params = new URLSearchParams({
  latitude: String(lat),
  longitude: String(lon),
  current: 'temperature_2m,weather_code',
  daily: 'temperature_2m_max,precipitation_probability_max',
  timezone: 'auto',
  forecast_days: '1'
});
const res = await fetch(`https://api.open-meteo.com/v1/forecast?${params}`);
```

- **統一インターフェース**: 都市選択時と同じ形式（気温、天候コード、降水確率）に正規化。
- **ミッション判定エンジンとの接続**: そのまま既存の安全ルール判定や AI プロンプトへ受け渡し可能。

---

# 5. 【Gemini API】導入の背景とアーキテクチャ設計

### 静的サイトにおける「APIキー秘匿」の課題と解決策
- **課題**: GitHub Pages（静的ホスティング）の JS に Gemini API キーを埋め込むと、誰でも閲覧・不正利用が可能になってしまう。
- **解決策**: **Cloudflare Workers（BFF）** を中継地点とし、API キーを安全に隠蔽。

```
【ブラウザ（GitHub Pages）】
       │  POST /api/missions （天気データ・ユーザー希望条件）
       ▼
【Cloudflare Worker】 (weather-mission-ai)
       │  ※ 環境変数（Secret: GEMINI_API_KEY）を安全に保持
       │  ※ プロンプト整形・安全条件事前チェック
       ▼
【Google Gemini API】 (gemini-2.5-flash)
```

- クライアント側には API キーが一切渡らないセキュアな設計を実現。

---

# 6. 【Gemini API】導入の具体的手順（4ステップ）

<table>
  <thead>
    <tr>
      <th style="width: 15%;">ステップ</th>
      <th style="width: 35%;">作業内容</th>
      <th style="width: 50%;">実行コマンド / 設定箇所</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <td><strong>Step 1</strong></td>
      <td><strong>APIキーの作成</strong><br>Google AI Studioでキー発行</td>
      <td>・<a href="https://aistudio.google.com/app/apikey">Google AI Studio</a> より作成<br>・Gemini API 専用に制限することを推奨</td>
    </tr>
    <tr>
      <td><strong>Step 2</strong></td>
      <td><strong>Workerへキー登録</strong><br>Cloudflare Secretに保存</td>
      <td><code>cd worker</code><br><code>npx wrangler login</code><br><code>npx wrangler secret put GEMINI_API_KEY</code></td>
    </tr>
    <tr>
      <td><strong>Step 3</strong></td>
      <td><strong>Worker デプロイ</strong><br>エッジサーバーへ反映</td>
      <td><code>npx wrangler deploy</code><br>デプロイ後に <code>https://&lt;Worker名&gt;.workers.dev</code> が発行</td>
    </tr>
    <tr>
      <td><strong>Step 4</strong></td>
      <td><strong>クライアント設定</strong><br>index.htmlにURLを定義</td>
      <td><code>window.WEATHER_MISSION_AI_ENDPOINT = 'https://...';</code><br>（app.js 読み込み直前に追記）</td>
    </tr>
  </tbody>
</table>

---

# 7. 【Gemini API】二重バリデーションによる安全性担保

- 生成 AI を健康・行動支援に使う上で最も重要なのは **「危険な提案を絶対にさせないこと」**。

<div style="display: grid; grid-template-columns: 1fr 1fr; gap: 14px; margin-top: 6px;">
  <div class="highlight-box">
    <h3>🛡️ Worker 側での安全ガード</h3>
    <ul>
      <li>システムプロンプトで危険行動（過度な運動・長時間の屋外等）を厳格に禁止。</li>
      <li>猛暑（35℃以上）・極寒（10℃未満）・悪天候（大雨・雷雨）時の屋外ウォーキングをコードレベルで強制排除。</li>
      <li>所要時間を <strong>3〜30分</strong> の整数に制限。</li>
    </ul>
  </div>

  <div class="highlight-box">
    <h3>🔒 クライアント側（ai.js）での安全ガード</h3>
    <ul>
      <li>AI から受信した JSON を <code>validateMissionCandidates()</code> で再検証。</li>
      <li>不正な値や危険条件が含まれる場合、即座に例外処理。</li>
      <li>通信エラーやバリデーション失敗時は、即座に **「固定安全ルールミッション」** に自動フォールバック。</li>
    </ul>
  </div>
</div>

---

# 8. まとめ・今後の展望

<div class="highlight-box">
  <h3>✨ 今回の実装・設計による進化</h3>
  <ul>
    <li><strong>現在地取得</strong>: 手動選択なしで「今、ユーザーがいる場所」の気象条件に即したミッションを提案可能に。</li>
    <li><strong>Gemini API 導入設計</strong>: セキュアな Cloudflare Worker 構成により、安心・安全なパーソナライズ AI 提案を実現。</li>
  </ul>
</div>

### 🚀 今後のロードマップ
1. **Cloudflare Worker の本番環境へのデプロイ**（APIキー登録・URL紐付け）
2. **実地テスト**: 異なる地域・天候シナリオにおける現在地取得精度と AI 提案内容の妥当性検証
3. **卒業制作「Life Pilot: Reboot」への展開**: カレンダー連携や習慣化トラッキングとの統合へ発展

---

<!-- 
_class: lead
_paginate: false
-->

# ご清聴ありがとうございました

## Weather Mission
### 今日の天気を、今日の行動に変える。

- 💻 GitHub: `https://okc33.github.io`
- 🛠️ 使用技術: `Vanilla JS`, `Open-Meteo API`, `Geolocation API`, `Cloudflare Workers`, `Gemini 2.5 Flash`
