# Life Pilot: Reboot 開発引き継ぎメモ

更新日: 2026-12-02

## 今回の決定事項

- 利用者を「機体」、AIキャラクターを「パイロット」とするゲーム設計。
- パイロットは `dog`, `grandma`, `operator`, `scientist`, `lady`, `sergeant`, `blackcat` の7種類。
- 難易度は介入の強さを示すもので、危険な行動や無理な運動は要求しない。
- 診断は4〜5問の選択式回答をブラウザで収集し、結果生成時だけGeminiを1回呼び出す。
- API未設定・通信失敗時はローカル診断へフォールバックする。AIの推薦は強制せず、一覧から自由に変更できる。

## 実装状況

### 完了

- `profile.js`: 7パイロットの人格、色、アイコン、定型セリフ、指令スタイル、localStorage保存。
- `ai.js`: 診断API呼び出し、推薦IDのホワイトリスト検証、ローカル診断。
- `worker/src/index.js`: `/api/diagnosis` を追加。Worker SecretのGeminiキーはクライアントへ公開しない。Worker側でもJSONと推薦IDを検証。
- `index.html` / `app.js` / `style.css`: 診断開始・結果・7人一覧・変更UI、各画面への選択中パイロット反映。
- `assets/art/pilot-*.png`: 女性教官の既存ドット絵テイストに合わせた7体の立ち絵。キャラクター選択時にホーム、ミッション、達成画面へ差し替え表示。
- Google Fonts (`DotGothic16` / `Press Start 2P`) の読み込みを復元し、既存のレトロUIフォントを維持。
- 旧プロフィールID (`teacher`, `butler`, `announcer`, `collector`) は新IDへ安全に移行。

### 未実装

- SpeechSynthesis、バイブレーション、シェイク、水平設置判定、通知。
- HP・レベル・シンクロ率・ツケのゲームデータ連動強化。
- 起床／就寝時刻、曜日タスク、ストリーク。
- データ画面、使い方ガイド、スクリーンショット更新。

## 運用手順

- Worker側の変更を本番反映する場合は `worker/` で `wrangler deploy`。既存の `GEMINI_API_KEY` Secret と `ALLOWED_ORIGIN` は維持する。
- GitHub Pages反映は変更をコミットして `main` にpushする。
- `ai-config.js` にAPIキーを置かない。

## 確認結果

- 変更したJS全件の `node --check`: PASS
- `npm test`: 既存テスト全件PASS
- 未追跡の既存 `slides/geolocation-and-gemini-presentation.*` は今回の作業対象外。
