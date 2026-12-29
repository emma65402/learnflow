# 知序 LearnFlow

個人學習與生活管理工作台。可管理學習計畫、習慣、任務、專注計時、筆記、錯題，以及閱讀影視等生活探索，並依每日精神狀態切換維持、輕量、休息模式。

網站：https://emma65402.github.io/learnflow/

## 功能

- 今日總覽、學習計畫、習慣、任務、月曆、艾森豪矩陣
- 專注計時、身心調節、知識庫、錯題複習
- 學習數據、學習教練、目標設定
- 資料匯出／匯入 JSON

學習資料存在目前這個瀏覽器。換裝置或清除網站資料前，請先到「資料與設定」匯出 JSON。

## 學習教練

學習教練會依網站上的模式、心情、任務負荷、計畫與統計來回答。AI 金鑰不放在網頁裡。

網頁會呼叫雲端 AI 服務。若服務未就緒，畫面會提示「教練連線失敗」，其他功能仍可使用。任何能打開本網站的裝置都可以使用教練。

## 檔案

- `index.html`、`learnflow.css`、`learnflow-core.js`、`learnflow-views.js`、`learnflow-ai.js`、`learnflow-sync.js`、`learnflow.js`：網站
- `worker.js`、`wrangler.toml`：雲端 AI 服務
