# 《經鋒相對》第四批第一部分畫面對照

在本機 Chromium 使用測試進度拍攝，未使用玩家資料。短句與選項由引擎打散，每次排列可能不同。

| 畫面 | 手機 390 × 844 | 電腦 1200 × 900 |
|---|---|---|
| 金卡排句 | [手機](390-gold-puzzle.jpg) | [電腦](1200-gold-puzzle.jpg) |
| 背錯後看全文、重來 | [手機](390-retry.jpg) | [電腦](1200-retry.jpg) |
| 得到金卡 | [手機](390-gold-earned.jpg) | [電腦](1200-gold-earned.jpg) |
| 首頁的每日複習 | [手機](390-memory-home.jpg) | [電腦](1200-memory-home.jpg) |
| 每日複習排句 | [手機](390-daily-puzzle.jpg) | [電腦](1200-daily-puzzle.jpg) |
| 記住了與完整出處題 | [手機](390-remembered.jpg) | [電腦](1200-remembered.jpg) |
| 今日完成與書卷題 | [手機](390-memory-end.jpg) | [電腦](1200-memory-end.jpg) |
| 說出出處後的金卡 | [手機](390-named.jpg) | [電腦](1200-named.jpg) |
| 開場卡包說明 | [手機](390-cover.jpg) | [電腦](1200-cover.jpg) |
| 新裝置還原確認 | [手機](390-transfer.jpg) | [電腦](1200-transfer.jpg) |

## 重現測試

從專案根目錄執行，使用 Node.js、Playwright 和 Chromium。若使用 Playwright 隨附的 Chromium，可省略 `CHROMIUM_PATH`。若無須存圖，可省略 `JF_SHOTS`。

```sh
node --test jingfeng-duel/tests/*.test.js
CHROMIUM_PATH=/usr/bin/chromium JF_SHOTS=/tmp/jingfeng-memory node jingfeng-duel/tests/ui-smoke.cjs
```

瀏覽器測試以台北時區模擬日期，從圖鑑的普卡開始，驗證存檔失敗、隔日排程、背錯後重排、重新整理和跨年換日。測試從引擎取得正解，比對每格文字、屬性與無障礙樹。畫面只在排好的位置顯示短句，選項不提示順序。
