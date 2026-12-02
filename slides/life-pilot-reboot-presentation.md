---
marp: true
theme: default
paginate: true
size: 16:9
title: Life Pilot: Reboot
description: 天気とパイロット人格で生活行動を小さなミッションに変えるPWA
style: |
  @import url('https://fonts.googleapis.com/css2?family=DotGothic16&family=Press+Start+2P&display=swap');
  section { background:#100d35; color:#f7f4ff; font-family:'DotGothic16','Yu Gothic',Meiryo,sans-serif; padding:42px 56px; font-size:22px; line-height:1.45; }
  section::after { color:#8d86c7; font-family:monospace; }
  h1,h2 { font-family:'Press Start 2P','DotGothic16',monospace; color:#fff2a8; text-shadow:3px 3px #4d2c9e; }
  h1 { font-size:2em; line-height:1.35; } h2 { font-size:1.25em; border-bottom:3px solid #6fe7ff; padding-bottom:10px; }
  h3 { color:#6fe7ff; margin:8px 0; } strong { color:#ffb9eb; } a { color:#73e8ff; }
  code,pre { background:#090721; color:#bff8ff; border:1px solid #5b51a5; }
  .lead { background:linear-gradient(135deg,#100d35 0%,#25165f 100%); text-align:center; }
  .lead h1 { font-size:2.3em; margin-top:75px; } .lead h2 { border:0; color:#ffb9eb; font-family:'DotGothic16',sans-serif; font-size:1.3em; }
  .lead img { position:absolute; right:30px; bottom:0; width:330px; height:480px; object-fit:cover; object-position:center; opacity:.9; }
  .lead .copy { position:relative; z-index:2; text-align:left; width:66%; }
  .tag { display:inline-block; background:#31276e; border:2px solid #8f80ee; color:#bff8ff; padding:4px 12px; font-size:.72em; }
  .grid2 { display:grid; grid-template-columns:1fr 1fr; gap:22px; align-items:center; } .grid3 { display:grid; grid-template-columns:repeat(3,1fr); gap:16px; }
  .card { background:#211b58; border:2px solid #756dcc; box-shadow:5px 5px #090721; padding:15px 18px; } .card h3 { font-size:.92em; } .card p,.card li { font-size:.8em; }
  .screen-shot { max-height:470px; max-width:100%; object-fit:contain; border:3px solid #9d95e8; box-shadow:5px 5px #090721; }
  .flow { display:flex; align-items:center; justify-content:center; gap:10px; margin:26px 0; } .flow span { background:#2a2366; border:2px solid #8d82e8; padding:16px 13px; text-align:center; font-size:.78em; } .flow b { color:#ffe36e; font-size:1.4em; }
  .small { font-size:.7em; color:#c8c4ef; } .accent { color:#6fe7ff; } .warn { border-left:6px solid #ff718d; background:#321a3e; padding:12px 16px; } .footer-note { position:absolute; bottom:22px; color:#8d86c7; font-size:.58em; }
---

<!-- _class: lead -->
<div class="copy"><span class="tag">LIFE PILOT PROJECT</span><h1>Life Pilot: Reboot</h1><h2>今日の自分を操縦する、生活リズムハック</h2><p>天気とパイロット人格を使い、日常の行動を小さなミッションへ変えるPWA</p></div><img src="../assets/art/title-skyline.png" alt="夜の街を進むパイロット">

---

# 1. コンセプト
<div class="grid2"><div><h3>利用者は「機体」</h3><p>その日の気分、天気、生活状態を入力すると、今できる小さな行動を指令に変換する。</p><h3>AIキャラクターは「パイロット」</h3><p>相棒の犬から毒舌な黒猫まで、人格と指令スタイルが異なるパイロットが行動を支える。</p></div><img class="screen-shot" src="../assets/screenshots/02_mission_completed.png" alt="ミッション達成画面"></div>

---

# 2. 現在のアプリ体験
<div class="flow"><span>機体を起動</span><b>→</b><span>パイロットを選択</span><b>→</b><span>天気と状態を確認</span><b>→</b><span>ミッション実行</span><b>→</b><span>達成</span></div>
<div class="grid2"><div class="card"><h3>入力</h3><ul><li>気分と行動傾向</li><li>エリアまたは現在地</li><li>生活サポートの好み</li></ul></div><div class="card"><h3>出力</h3><ul><li>安全な行動指令</li><li>パイロットの個性的なセリフ</li><li>達成ログとシンクロ率</li></ul></div></div>

---

# 3. 天気から安全なミッションへ
<div class="grid2"><div class="card"><h3>Open-Meteo API</h3><p>現在気温、最高気温、天気コード、降水確率を取得。APIキー不要で無料運用する。</p></div><div class="card"><h3>安全ルール</h3><ol><li>猛暑・荒天・寒冷時は屋外行動を避ける</li><li>降水確率が高い日は屋内を優先する</li><li>データ欠損時は安全な固定ミッションへ戻す</li></ol></div></div>
<div class="warn"><strong>AIは安全ルールの外側へ出ない。</strong> Workerとクライアントの両方でカテゴリ、時間、屋外制限を検証する。</div>

---

# 4. ① パイロット人格と相性診断
<div class="grid2"><div><h3>7人のパイロット</h3><p>相棒の犬、やさしい祖母、専属オペレーター、マッドサイエンティスト、敏腕お嬢様、鬼軍曹、毒舌な黒猫。</p><p>口調だけでなく、指令の粒度、厳しさ、実験的な見立て、励まし方まで変える。</p></div><div class="card"><h3>診断フロー</h3><ol><li>4〜5問の選択式質問</li><li>Geminiを結果生成時だけ1回呼び出す</li><li>行動タイプ、分析、推薦理由、挨拶を表示</li><li>推薦を強制せず自由に変更</li></ol></div></div>

---

# 5. ① 今回の実装結果
<div class="grid3"><div class="card"><h3>人格データ</h3><p>キャラクターID、難易度、色、立ち絵、定型セリフ、指令スタイルを `profile.js` に集約。</p></div><div class="card"><h3>画面連携</h3><p>選択中パイロットをホーム、ミッション、達成画面の名前・立ち絵・セリフへ反映。</p></div><div class="card"><h3>保存と互換性</h3><p>診断結果と選択をlocalStorageに保存。旧IDは新しい7人へ移行。</p></div></div>
<p class="small">画像は静的アセットとして同梱し、利用時に画像生成APIは呼び出さない。</p>

---

# 6. ② 端末センサーと介入体験
<div class="grid2"><div class="card"><h3>実装済み</h3><ul><li>SpeechSynthesisによる音声案内</li><li>開始・達成・中断時のバイブレーション</li><li>DeviceMotionEventによるシェイク検知</li><li>DeviceOrientationEventによる水平設置判定</li></ul></div><div class="card"><h3>安全なフォールバック</h3><p>iOSなどの権限要求に対応。非対応端末ではテキスト表示と手動完了へ切り替える。</p><p>音声、振動、シェイク、水平判定、通知は個別にON/OFFできる。</p></div></div>

---

# 7. Gemini AIが呼び出せなかった原因
<div class="grid2"><div class="card"><h3>ブラウザ側</h3><p>JSON POSTの前に送られるCORSプリフライトで、Workerが204レスポンスにボディを付けていた。Cloudflare Workersでは例外になり、ブラウザからはCORSエラーに見えた。</p></div><div class="card"><h3>Worker側</h3><p>指定モデル `gemini-2.5-flash-lite` がAPIキー・提供状況と合わず、Gemini APIがHTTP 404を返していた。</p></div></div>
<div class="warn"><strong>見かけ上の問題：</strong> GETのヘルスチェックは成功する一方、POSTだけが失敗していた。さらに一部のクライアント処理がエラーを握りつぶし、AI候補へ切り替わらない理由が画面に出なかった。</div>

---

# 8. Gemini接続の修正
<div class="flow"><span>ブラウザ</span><b>→</b><span>Worker</span><b>→</b><span>Gemini API</span></div>
<div class="grid3"><div class="card"><h3>CORS</h3><p>OPTIONSはボディなしの204レスポンスに変更。許可オリジンを判定してヘッダーを返す。</p></div><div class="card"><h3>モデル</h3><p>利用可能なFlash系モデル候補を順番に試し、404・429・5xx時に別モデルへフォールバック。</p></div><div class="card"><h3>診断性</h3><p>GeminiのHTTPステータスとエラー詳細をWorkerのレスポンスへ残し、原因を追えるようにした。</p></div></div>
<p class="small">APIキーはCloudflare Workers Secretに保持。GitHub Pagesのフロントエンドには公開しない。</p>

---

# 9. 技術構成と無料運用
<div class="grid3"><div class="card"><h3>フロントエンド</h3><p>HTML / CSS / Vanilla JavaScript / PWA<br>localStorageでプロフィール、設定、ログを保存</p></div><div class="card"><h3>外部API</h3><p>Open-Meteo：天気<br>Gemini：人格別の診断・指令<br>Cloudflare Workers：APIキー保護</p></div><div class="card"><h3>運用方針</h3><p>診断は1回だけ。ミッション生成はまとめて呼び出し、AI停止時も固定ミッションで継続。</p></div></div>

---

# 10. 現在の実装状況
<div class="grid2"><div><p><span class="accent">完了</span></p><ul><li>天気による安全なミッション判定</li><li>7パイロット、AI相性診断、選択・変更</li><li>Gemini Worker接続とエラー修正</li><li>音声、振動、シェイク、水平設置判定</li><li>localStorage、PWAキャッシュ更新</li></ul></div><div class="card"><h3>次の重点</h3><p>①と②を土台に、行動結果をHP・レベル・シンクロ率・ツケへ接続する。</p></div></div>

---

# 11. ③以降の開発方針
<div class="grid3"><div class="card"><h3>③ ステータス・成長</h3><p>HP、レベル、シンクロ率、サボりへのツケを実データと連動。中断・未達成への介入と態度変化を追加。</p></div><div class="card"><h3>④ 生活リズム</h3><p>起床・就寝時刻、時間帯別指令、曜日タスク、連続達成日数を追加。</p></div><div class="card"><h3>⑤⑥ 整備</h3><p>データ画面、使い方ガイド、達成サマリー、スクリーンショット、README、ロードマップを更新。</p></div></div>

---

<!-- _class: lead -->
# まとめ
## Life Pilot: Rebootは、生活改善を「続けられるゲーム」に変える
<div class="flow"><span>天気</span><b>＋</b><span>パイロット人格</span><b>＋</b><span>安全な小さな行動</span><b>＝</b><span>続けられる体験</span></div>
今後は③のステータス・成長ループから、行動の積み重ねが機体とパイロットの関係へ返ってくる設計へ進める。
<p class="footer-note">Open-Meteo API / Google Gemini API / Cloudflare Workers / GitHub Pages</p>
