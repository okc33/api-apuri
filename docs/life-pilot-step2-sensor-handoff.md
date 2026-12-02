# Life Pilot: Reboot ② 端末センサー・介入体験

更新日: 2026-12-02

## 実装済み

- SpeechSynthesisによるパイロットの音声案内。
- ミッション開始・達成・中断時のバイブレーション。
- DeviceMotionEventによるシェイク検知。
- DeviceOrientationEventによるスマホ水平設置判定。
- iOS系のセンサー権限要求に対応。
- 非対応端末では、テキスト表示と手動完了へフォールバック。
- 音声、振動、シェイク、水平判定、ブラウザ通知のON/OFF設定。
- 設定値は `life_pilot_intervention_v1` としてlocalStorage保存。
- 通知はユーザーがONにしたときだけ権限を要求し、ミッション達成時に表示。

## 変更ファイル

- `intervention.js`
- `app.js`
- `style.css`
- `docs/life-pilot-step2-sensor-handoff.md`

## 確認

- `node --check intervention.js`: PASS
- `node --check app.js`: PASS
- `npm test`: 全件PASS

## 残課題

- 通知の定期リマインド設計。
- 端末ごとのセンサー閾値チューニング。
- センサー利用中のより強い介入演出。
