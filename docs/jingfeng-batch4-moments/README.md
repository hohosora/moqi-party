# 《經鋒相對》第四批第二部分畫面對照

使用模擬進度在本機 Chromium 拍攝，依欄位點開原尺寸截圖。手牌和規則頁保留全頁，其他畫面使用可見範圍。翻面採用減少動態模式，方便查看靜態效果。

| 畫面 | 手機 390 × 844 | 電腦 1200 × 900 |
|---|---|---|
| 第一幕　亞伯蘭離開家鄉 | [手機](390-moment-1.jpg) | [電腦](1200-moment-1.jpg) |
| 第二幕　看星星 | [手機](390-moment-2.jpg) | [電腦](1200-moment-2.jpg) |
| 第三幕　新名亞伯拉罕 | [手機](390-moment-3.jpg) | [電腦](1200-moment-3.jpg) |
| 本命經文 | [手機](390-moment-verse.jpg) | [電腦](1200-moment-verse.jpg) |
| 雅各摔跤的夜晚 | [手機](390-israel.jpg) | [電腦](1200-israel.jpg) |
| 卡片邊框預覽 | [手機](390-look-frame.jpg) | [電腦](1200-look-frame.jpg) |
| 人物底座預覽 | [手機](390-look-base.jpg) | [電腦](1200-look-base.jpg) |
| 翻面特效預覽 | [手機](390-look-turn.jpg) | [電腦](1200-look-turn.jpg) |
| 玩家翻面與第一次提示 | [手機](390-turn-look.jpg) | [電腦](1200-turn-look.jpg) |
| 兌換額外卡包 | [手機](390-pack-buy.jpg) | [電腦](1200-pack-buy.jpg) |
| 第 1 關手牌 | [手機](390-hand-first.jpg) | [電腦](1200-hand-first.jpg) |
| 精簡規則與進度管理 | [手機](390-rules.jpg) | [電腦](1200-rules.jpg) |
| 第一次記住只問書卷 | [手機](390-remembered.jpg) | [電腦](1200-remembered.jpg) |
| 後續複習問完整出處 | [手機](390-full-source.jpg) | [電腦](1200-full-source.jpg) |
| 金卡排句 | [手機](390-gold-puzzle.jpg) | [電腦](1200-gold-puzzle.jpg) |
| 背錯後看全文再重來 | [手機](390-retry.jpg) | [電腦](1200-retry.jpg) |
| 每日複習排句 | [手機](390-daily-puzzle.jpg) | [電腦](1200-daily-puzzle.jpg) |

「雅各摔跤的夜晚」另以同版單檔遊戲拍攝。可在圖鑑點選已加入的以色列，打開「人物時刻」，按一次「下一張」查看。

## 如何重現

從專案根目錄執行以下指令。使用 Playwright 隨附的 Chromium 時可以省略 `CHROMIUM_PATH`，不需要截圖時可省略 `JF_SHOTS`。

```sh
node --test jingfeng-duel/tests/*.test.js
CHROMIUM_PATH=/usr/bin/chromium JF_SHOTS=/tmp/jingfeng-moments node jingfeng-duel/tests/ui-smoke.cjs
```

瀏覽器測試以台北時區模擬換日，用指定手牌重現決勝回合。測試會遍歷圖鑑裡的 12 位人物，逐段核對原名、新名、三幕文字、出處及本命經文，並確認略過或重新整理不會少拿獎勵。另以模擬儲存失敗檢查點數和過關結果。

「圖鑑」裡的「錦囊與兌換」可以換額外卡包。「外觀」可以預覽 11 款圖案及出處，並切換或換回原本的外觀。測試也涵蓋舊進度及引導尚未完成的備份還原。
