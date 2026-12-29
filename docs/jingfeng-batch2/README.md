# 《經鋒相對》第二批畫面對照

使用本機 Chromium 與測試進度，點選連結可檢視原圖。錦囊頁是整頁截圖，其餘保留視窗大小。

| 畫面 | 手機 390 × 844 | 電腦 1200 × 900 |
|---|---|---|
| 每日卡包已存，等待今天的每日挑戰 | [手機](390-stored.jpg) | [電腦](1200-stored.jpg) |
| 挑戰完成，開一包 | [手機](390-ready.jpg) | [電腦](1200-ready.jpg) |
| 今天已開完 | [手機](390-empty.jpg) | [電腦](1200-empty.jpg) |
| 打贏高手的額外卡包 | [手機](390-bonus.jpg) | [電腦](1200-bonus.jpg) |
| 新經文加入圖鑑 | [手機](390-new.jpg) | [電腦](1200-new.jpg) |
| 重複經文換成技能點 | [手機](390-repeat.jpg) | [電腦](1200-repeat.jpg) |
| 重複人物與新名出處 | [手機](390-hero.jpg) | [電腦](1200-hero.jpg) |
| 錦囊與技能點 | [手機](390-skills.jpg) | [電腦](1200-skills.jpg) |
| 確認兌換經文 | [手機](390-trade.jpg) | [電腦](1200-trade.jpg) |
| 能使用錦囊與選牌提示 | [手機](390-available.jpg) | [電腦](1200-available.jpg) |
| 未達落後條件 | [手機](390-unavailable.jpg) | [電腦](1200-unavailable.jpg) |
| 更新的選牌畫面 | [手機](390-renew.jpg) | [電腦](1200-renew.jpg) |

## 重現測試

在專案根目錄使用 Node.js 22 以上版本、Playwright 與 Chromium。若使用 Playwright 隨附的 Chromium，省略 `CHROMIUM_PATH`。省略 `JF_SHOTS` 時僅執行斷言。

```sh
node --test jingfeng-duel/tests/*.test.js
CHROMIUM_PATH=/usr/bin/chromium JF_SHOTS=/tmp/jingfeng-batch2 node jingfeng-duel/tests/ui-smoke.cjs
```
