# BassEar

結合功能性音感訓練與 Jeff Berlin Chord Tone System 的個人練習 Web App。

**實作任何功能前，先讀 `PLAN.md`（完整計畫書），並遵循其中的模組定義、資料模型與路線圖。**

## 技術棧

- React + Vite + TypeScript，純前端 SPA + PWA，無後端
- 音訊：Tone.js（Web Audio）
- 記譜：VexFlow（低音譜號 + 5 線 TAB）
- 音高偵測：pitchy（MPM），輸入來自錄音介面 DI 訊號
- 儲存：IndexedDB（Dexie.js），支援 JSON 匯出/匯入

## 核心慣例

- 預設 5 弦 bass（BEADG，音域 B0 起）；4 弦為設定選項
- 所有練習譜面由規則生成（9 和弦屬性 × 12 根音 × 排列），禁止硬編碼譜面，禁止重製書中原譜
- 音高以 pitch class（0–11）+ octave 表示；和弦屬性用 PLAN.md §3.2 的半音數定義
- 記譜拼法依 PLAN.md §3.2 規則：字母名由度數決定（3rd=根音+2 字母、5th=+4、7th=+6），再補升降記號；不可直接用 pitch class 查表拼音名
- getUserMedia 須關閉 echoCancellation / noiseSuppression / autoGainControl
- UI 語言：繁體中文
- 開發順序依 PLAN.md §8 路線圖：P1 內容引擎+M1 → P2 輸入管線+驗證 → P3 聽辨模組 → P4 AP+PWA

## 指令

```bash
npm run dev      # 開發伺服器
npm run build    # 產出
npm run test     # 測試（生成器邏輯必須有單元測試）
```
