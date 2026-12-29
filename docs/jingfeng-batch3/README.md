# 《經鋒相對》第三批畫面對照

以本機 Chromium 和合成的測試進度拍攝。畫面不包含真實玩家資料。手機與電腦分別使用 390 × 844 和 1200 × 900 視窗。

| 畫面 | 手機 | 電腦 |
|---|---|---|
| 開場提示與換機入口 | [手機](390-cover.jpg) | [電腦](1200-cover.jpg) |
| 新玩家的每日卡包 | [手機](390-first-daily.jpg) | [電腦](1200-first-daily.jpg) |
| 備份與複製成功 | [手機](390-backup.jpg) | [電腦](1200-backup.jpg) |
| 還原前比較兩份進度 | [手機](390-confirm.jpg) | [電腦](1200-confirm.jpg) |
| 新裝置還原確認 | [手機](390-transfer.jpg) | [電腦](1200-transfer.jpg) |
| 備份碼不完整 | [手機](390-error.jpg) | [電腦](1200-error.jpg) |
| 對戰中的錦囊按鈕 | [手機](390-charm.jpg) | [電腦](1200-charm.jpg) |

## 小螢幕

- 在 [320 × 568 開場](320-cover.jpg) 中，換機入口移到副標題旁邊，無須先捲動。
- [320 寬](320-charm.jpg) 和 [360 寬](360-charm.jpg) 都可使用兩行的錦囊按鈕，點擊高度至少 44 像素。

## 重現測試

從專案根目錄使用 Node.js 22 以上版本、Playwright 與 Chromium。若使用 Playwright 隨附的 Chromium，省略 `CHROMIUM_PATH`。省略 `JF_SHOTS` 時只執行斷言。

```sh
node --test jingfeng-duel/tests/*.test.js
CHROMIUM_PATH=/usr/bin/chromium JF_SHOTS=/tmp/jingfeng-batch3 node jingfeng-duel/tests/ui-smoke.cjs
```

測試使用兩個獨立的瀏覽器環境，模擬剪貼簿允許與拒絕、瀏覽器寫入失敗。再戰測試只預排決勝前的手牌與燈數，仍由遊戲決定先手並執行結算。
