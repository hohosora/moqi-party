# 測試紀錄

## 2026-12-30 · 《經鋒相對》第四批第二部分　點數兌換、外觀與人物時刻

基於 `main` 的 `66b1bf8`，在 `codex/jingfeng-v2-moments` 使用 Node.js 24、Playwright 1.62 和 Chromium 156。以下皆為本機測試進度。

- `node --test jingfeng-duel/tests/*.test.js` 共 86 項通過，沒有失敗或略過。
- `CHROMIUM_PATH=/usr/bin/chromium JF_SHOTS=/tmp/jfx-final-shots node jingfeng-duel/tests/ui-smoke.cjs` 在 390 × 844 與 1200 × 900 通過第一至四批測試。檢查網頁錯誤、橫向溢出及兩個中文字型。
- 驗證額外卡包每日上限、換日、點數不足、收齊與寫入失敗。11 款外觀均檢查預覽、出處、兌換、換回和再套用，並驗證還原、重新整理、己方與對方的顯示及減少動態。
- 驗證新玩家逐步開放、舊進度及引導中備份還原後完整開放、前兩關手牌、首次翻面提示、規則與進度管理。每日複習第一次記住只問書卷，後續複習問完整出處。
- 使用既有引擎結算指定決勝回合，檢查首次獎勵、存檔失敗後重試、重打、跳過、重整和第十關保羅。圖鑑逐字比對 12 位人物的三幕原文、出處及本命經文，重看不改變存檔。
- 另以本機單檔版在 320、390、768、1200 像素寬檢查所有人物時刻的立繪和版面，在 Chromium 核對兩套字型各自繪製 931 個中文與標點字元。
- 未在實體手機、Safari、Firefox、實體讀屏軟體或正式站驗證。未合併或部署。

[手機與電腦截圖、重現方式](jingfeng-batch4-moments/README.md)

## 2026-12-30 · 《經鋒相對》第四批第一部分　背經與每日複習

以 #86 合併後的 `0d4959d` 為基準，本機測試 `codex/jingfeng-v2-memory` 的第一、二節與兩處文案。

- `node --test jingfeng-duel/tests/*.test.js` 共 86 項通過，0 失敗、0 略過。
- `CHROMIUM_PATH=/usr/bin/chromium JF_SHOTS=/tmp/jfm-final-shots node jingfeng-duel/tests/ui-smoke.cjs` 在 390 × 844 和 1200 × 900 通過本批及前三批測試。使用 Node.js 24、Playwright 1.62 和 Chromium 156。
- 圖鑑和對戰後均可升銀卡。驗證排句、錯滿重排、空格標點、無障礙樹與存檔失敗回復。舊金卡從隔天排入，每天最多三節。複習失敗排到最後，全部完成只給一次點數。覆蓋重新整理、同節跨午夜、答錯出處、全名和簡寫，以及未打第一局已有背經進度的情況。
- 另用本機單檔版在兩種寬度逐節排完 48 節共 267 段，核對每個步驟的空格和完整原文，選項高度至少 48 像素。以瀏覽器時鐘觸發跨年午夜計時器，確認舊題不消耗新題、不重複給點。另把頁面和已載入腳本中的 784 個中文字與標點交給 Chromium 繪製，確認 Hei 和 Sung 均無系統字型代打。驗收畫面無程式錯誤或橫向溢出。
- 未在實體手機、Safari、Firefox、實體讀屏軟體或正式站驗證。第三至五節的介面留待後續 PR。

[手機與電腦截圖、重現方式](jingfeng-batch4-memory/README.md)

## 2026-12-29 · 《經鋒相對》第三批介面

以 #83 合併後的 `c962735` 為基準。只驗本機未發布版本。

- `node --test jingfeng-duel/tests/*.test.js` 共 66 項通過，0 失敗、0 略過。
- Playwright 與 Chromium 在 390 × 844、1200 × 900 驗證三批介面。使用合成進度，還原後逐欄比對人物與經文、牌組、銀金卡、小燈、皇冠、每日紀錄、技能點、錦囊及卡包。另以兩個獨立瀏覽器環境驗證從開場換機。
- 測試剪貼簿成功與拒絕、空字串、缺碼、改字、空白換行、取消和寫入失敗。失敗時保留原進度與正在選牌的對戰。確認還原會清除舊牌局，跨日補包。用等量但不同的卡測試自動配牌，另驗清除進度後重建暫存。
- 新玩家首頁保留開場，未完成每日挑戰看得到說明但不能開包。自由對戰、一般第 2 關、每日練習和第 2 關高手各連開三局，以決勝一手縮短測試。前兩者先手輪替，後兩者分別維持當日先手與玩家先手。
- 手機 320、360、390 寬錦囊按鈕高 44 像素，與回合數、燈列和離開按鈕無重疊。初測曾在導覽列轉場途中量到 45 像素差距，等兩次畫面轉場完成後，帶或不帶錦囊的手牌、出招位置相同。核對 Hei、Sung 字元表和瀏覽器實際使用字型，未見缺字、頁面橫向捲動或程式錯誤。
- 未驗實體裝置、原生剪貼簿權限與行動鍵盤、Safari、Firefox 和公開網址。剪貼簿與儲存失敗均由測試模擬。

[17 張畫面與重現測試的方法](jingfeng-batch3/README.md)

## 2026-12-29 · 《經鋒相對》第二批介面

#79、#80 已合併。GitHub Pages 完成 `a9a14cb` 建置，已核對公開遊戲的 35 個檔案（含入口）及原網站首頁。以下第二批驗收在本機進行，基準為同一個 `main` 版本。

- `node --test jingfeng-duel/tests/*.test.js` 全數通過，63 項，無跳過。
- 以 Playwright 載入本機檔案，在 Chromium 的 390 × 844、1200 × 900 視窗執行 `jingfeng-duel/tests/ui-smoke.cjs`。含原有字型、手牌、雙方翻面、首次高手皇冠、24 張立繪檢查。兩套字型均核對實際繪製的「招冠皇頂檔核《》嗎哪錦囊」及字型字元表。
- 用第一版、第二版測試進度檢查燈、卡、皇冠、額外卡包與技能點。以台北時區模擬跨日及重回頁面。每日挑戰預排決勝前一手，分別以勝、負結算。指定卡池位置，實際執行引擎開包，檢查存檔失敗、連點、略過、動畫中重新整理、新卡、重複卡、點數與收齊經文。
- 確認花點前可取消，學習、帶上、卸下後重載不變。分別使用四個錦囊，記錄引擎出招次數、對手人物與經文，核對清除選牌、提示重算、不能重用、守望效果結束與第四關限制。對照帶與不帶錦囊的出招及手牌位置。
- 另將靜態資源嵌入單檔，以本機攔截回應在 320、360、430、600、768、992、1440 寬抽查圖鑑、錦囊、換經文與對戰。未測實體手機、Safari、Firefox、第二批公開部署與未來新一季人物。未更動引擎、資料與規則紀錄。

[手機和電腦共 24 張截圖及重現指令](jingfeng-batch2/README.md)

## 2026-12-29 · 《經鋒相對》人物動作

以第二版 `ac9b36b` 為基準。61 項規則測試全數通過。以本機 Chromium 在 320、390 和 1440 像素寬檢查 24 個造型的左右對戰位置和圖鑑，均未超出人物展示區。390 寬另跑瀏覽器測試，確認圖檔解碼、立繪與小卡身分、手牌、雙方翻面及皇冠存檔。未測實體手機、Safari、Firefox 與公開網址。

## 2026-12-28 · 《經鋒相對》第二版第一批介面

以 #77 的 `851be42` 為基準。規則測試 61 項全部通過。以本機 Chromium 在 390、1200 寬各跑教學、十關、高手、每日及自由對戰，合計 28 局、155 次交鋒。核對比光結果、經文、燈數、原名、新名與引擎結算後的牌局，全部相符。另以 320 × 568 至 1440 × 900 七種視窗檢查 12 位人物翻面，含橫向小螢幕。

瀏覽器驗收確認兩套內嵌字型實際繪製指定八字，390 寬起手 6、3、2 節都能在選牌前讀一行。以固定決勝局確認首次打贏高手、接經文、再載入及再勝，皇冠及額外卡包只記一次。未驗實體手機、Safari 或 Firefox。公開網址需待 Pages 建置後核對。

## 2026-12-28 · 《經鋒相對》第一版

在本機靜態伺服器以 Chromium 測試 1440 × 900 與 390 × 844 兩種視窗。子目錄的 HTML、21 個圖像與字型檔和發布包一致。兩種尺寸的教學出牌、計分點燈、圖鑑翻面、重新整理後讀取進度與約瑟出戰均通過。原首頁與發布前的公開檔案逐位元組一致。本次未使用實體手機，公開網址待合併後驗證。

## 2026-12-12 · 寫實機械風（panel）複合材質 + WebGL 鋁合金旋鈕

分支 `muse/realistic-mechanical-webgl`（PR 待 Ho 審查，未合併 main）。panel 主題改為芥末黃霧面烤漆／橘紅面板／奶油米色塑膠／灰色金屬複合材質色帶，實體按鍵與打擊墊、LCD 題目窗、LED、螺絲、編織圓盤與透明壓克力指針；主旋鈕為 WebGL 鋁合金旋鈕（菱形滾花、放射拉絲楔形亮區、倒角亮線、刻出指示線），正對面板軸向視角、正方形 canvas，拖動與方向鍵可旋轉，WebGL 不可用或 context lost 時退回 CSS 旋鈕並顯示提示。theme id 維持 `panel`，party／minimal、遊戲邏輯、計分與房間同步未改；錯誤捲動、sticky 計時／教學卡、確認送出可見、提前開獎保留。

本機驗證（沙箱 Chromium，file:// 載入）：theme-contrast 438、surface-text-contrast 10,905、scoring-rules 64、quick-host 3,420、client-security 76 斷言通過；host-vote-sync／connection-recovery／room-retention 共 60 項通過；browser-contrast 39 屏 0 對比失敗；emoji-compat 42 項通過。另以 axe 檢查 panel 主題 7 屏（主持設定、首頁、加入、等候室、投票兩步、開獎）0 對比失敗、橫向溢出 0px、無 pageerror。旋鈕量測：手機 canvas 60×60px（緩衝 120×120）、桌機 82×82px，皆正圓；拖動角度 326°→56°；停用 WebGL 時 fallback 提示與 CSS 旋鈕正確顯示。未驗：真 iPhone Safari 實機、正式多人房間、CI 上的 host-create／connection-recovery 瀏覽器測試（本機沙箱瀏覽器無法連 localhost，待 PR CI 驗證）。

## 2026-11-29 · G3 容量定向複驗

前端修訂 `dcf99a0`。連線恢復測試 11 項通過。Chrome 與 Firestore Emulator 分別完成正常及高負載的 20 人、12 回合流程，各核對 240 張票與 240 筆回執。高負載成員監聽目標開啟數從 90 降至 28，相同版本重送從 57,669 增至 60,521。這些是模擬器傳輸指標。staging 裝置證明失敗，雲端每場計費讀取與發布容量待驗。

## 2026-11-25 · 建房等待 30–60 秒與像素房號熱修

使用者回報正式建房遲遲不顯示房號及像素風亮黃綠字難辨識。靜態查核發現 SDK/App Check 依序載入、點擊後才開始連線、等待沒有階段提示；未取得此次真實 Firebase 分段耗時，不能將根因歸為 App Check 或網路。修正版於主持入口預備 SDK 與 App Check（不匿名登入、不讀寫 Firestore），並行下載 SDK、共享初始化、實際建房時才登入；分段提示與禁止重複點擊，房號僅在父房間和主持人文件均獲伺服器確認後顯示。舊 Rules 要求父文件已存在，保留兩次寫入；未改規則、金鑰、計費、App Check 或 V3 開關。新增 mock SDK 真實頁面測試含慢驗證、慢寫入、拒絕及像素房號對比與手機寬度；等待 CI。真實雲端耗時與可用性仍須已授權 Codex 於 staging 分段驗收。

## 正式實機第二輪結果

7 項設定下票數更新正常，但手機重新整理後重加延遲；正式金鑰已回復 25 項並讀回核實。正式 Rules 暫緩發布。[實機回報與 staging 對照](P25-P32-CLOUD-ACCEPTANCE.md)。

## 2026-11-25 · P2.5／P3-2 雲端驗收

使用者回報桌機、實體手機操作順暢，退出重加正常。正式 Web key 由 25 項縮至 7 項後，正式 Pages 自動瀏覽器取證收到 403，已還原並讀回原有完整 25 項限制。原設定複測亦遭拒絕裝置證明。正式 Rules 發布暫停，警示 #1 保留。[版本、驗收與還原證據](P25-P32-CLOUD-ACCEPTANCE.md)。

## 2026-11-25 · P3-2 PR #41 整合驗收

第一輪 [Rules CI](https://github.com/hohosora/moqi-party/actions/runs/45571812466) 於 V3 12 題原子建房達到 1,000 個 Rules expressions 上限。將原有題庫格式檢查拆分至必須同時提交的 room 與 invite 寫入；新增首題及末題不合法時拒絕全筆交易、無殘留 invite/player 驗證。第二輪 head `3b446a92a84b7f64d94e2b2b88a35d5d33c6ee72`：[Rules](https://github.com/hohosora/moqi-party/actions/runs/45575702160) 日誌明示 PASS: 91 Firestore security emulator assertions；[UI/計分](https://github.com/hohosora/moqi-party/actions/runs/45575702119) 成功。包括舊協定、V3 原子建立、非會員拒絕、20 席、並行最後名額、21 人拒絕、重連、開始與入房綁定、投票、揭曉、下一題。鎖定 head squash 合併為 `d2142df696d081dbe46ecfd6629562c1feb50a92`。合併後 CI、Pages 另行核對。前端兩開關仍 false；本次未部署正式 Rules、未啟用 V3、未重跑正式實機遊戲或 20 人投票壓測。

## P2.5 · 30 天金鑰使用查核

2026-11-25 以 main e36cb70、API Keys、Service Usage、Cloud Monitoring、GitHub 與官方產品清單交叉核對。30 天 28 條序列合計 270 次，其中 94 次可歸屬此 key。隔離端到端與還原演練待核准。 [完整查核與修正方案](P25-KEY-REVIEW.md)

## 2026-11-25 · P2.5 依賴與安全性驗證

P2 結案 PR #34 合併於 `36e5c47`。[Rules](https://github.com/hohosora/moqi-party/actions/runs/45563186274) 與 [UI／計分](https://github.com/hohosora/moqi-party/actions/runs/45563186194) 皆成功。下方六題實測屬 P2 正式版驗收。

| 更新 | 合併版本 | main 上成功的工作 |
| --- | --- | --- |
| #26 firebase-tools 14.27.0 → 15.37.0 | caed4e7 | [Rules](https://github.com/hohosora/moqi-party/actions/runs/45563961010)、[Pages](https://github.com/hohosora/moqi-party/actions/runs/45563960586) |
| #24 checkout v4/v5 → v7 | 01c6711 | [Rules](https://github.com/hohosora/moqi-party/actions/runs/45564141894)、[UI](https://github.com/hohosora/moqi-party/actions/runs/45564141880)、[Pages](https://github.com/hohosora/moqi-party/actions/runs/45564141002) |
| #22 setup-java v5 → v6，Temurin 21 | 381766c | [Rules](https://github.com/hohosora/moqi-party/actions/runs/45564349858)、[Pages](https://github.com/hohosora/moqi-party/actions/runs/45564348927) |
| #35 取代 #23，setup-node v4/v5 → v7 | 92df403 | [Rules](https://github.com/hohosora/moqi-party/actions/runs/45564734423)、[UI](https://github.com/hohosora/moqi-party/actions/runs/45564734341)、[Pages](https://github.com/hohosora/moqi-party/actions/runs/45564733638) |

#36 合併版本為 `790f6a2`。PR 的 [UI／計分](https://github.com/hohosora/moqi-party/actions/runs/45564854644) 與 [Rules](https://github.com/hohosora/moqi-party/actions/runs/45564854675) 均成功（39 項模擬器權限斷言）。main 合併後通過 [Rules](https://github.com/hohosora/moqi-party/actions/runs/45565075347) 與 [Pages](https://github.com/hohosora/moqi-party/actions/runs/45565075007)。UI 工作在這次 push 依路徑篩選未觸發。

CI 使用 GitHub 管理的 Ubuntu runner。#26 的發布說明列出 MCP SDK、undici 與 proxy-addr 的安全修補。三個 Actions 均核對上游公告頁與 PR diff，沒有將例行版本升級認定為特定 CVE 修補。#26 和 #22 合併時，main 的路徑篩選只觸發 Rules 與 Pages；原 PR 的 UI 也通過。

#25 的 [job 138940429128](https://github.com/hohosora/moqi-party/actions/runs/45535336444/job/138940429128) 顯示 rules-unit-testing 4.0.1 要求 firebase ^11；#27 的 [job 138940600192](https://github.com/hohosora/moqi-party/actions/runs/45535386833/job/138940600192) 顯示 6.0.0 要求 firebase ^13。兩者均在 npm 安裝時 ERESOLVE。6.0.0 另要求 Node >=24.12.0。此前工作使用 Node 22、無鎖定檔，每次重新解析依賴。

#36 的 [Rules job](https://github.com/hohosora/moqi-party/actions/runs/45564854675/job/139037048713) 已用 Node 24.22.3、Java 21 與 npm ci 通過。測試端使用 firebase 13.4.0、rules-unit-testing 6.0.0、CLI 15.37.0，正式站仍從 gstatic 載入 11.10.0。鎖檔中 713 個含下載來源的項目均來自官方 npm registry 且有 integrity。舊版組合與單純配對新版皆有 5 個 high、14 個 moderate、0 個 critical 的套件項目。針對 Firestore Node 相依指定已修補的 gRPC 1.14.7 後，high 與 critical 均為 0。

尚有 14 個 moderate 套件項目（含上層相依），涵蓋 [OpenTelemetry](https://github.com/advisories/GHSA-8988-4f7v-96qf)、[glob](https://github.com/advisories/GHSA-3g3m-2fjr-6pw4)、[minimatch](https://github.com/advisories/GHSA-g3hv-75wg-m249)、[uuid](https://github.com/advisories/GHSA-w5hq-g745-h8pq)。這是 npm 測試依賴樹的稽核範圍。後續應分支驗證上游升級，重新執行 npm audit、npm ci、完整 Rules 與 UI 工作，並於 Firestore 上游支援修補版後檢視 gRPC override。前端 CDN 與瀏覽器測試工具各自獨立於此鎖檔。

## P2 最終驗收

2026-11-25，P2 結案。驗收版本為 main [e90d8b8](https://github.com/hohosora/moqi-party/commit/e90d8b8e6b905e928b289c890d122564fab5baac)，[正式 Pages 建置與部署成功](https://github.com/hohosora/moqi-party/actions/runs/45561057609)。

使用者於正式站以手機送出答案，觀察桌機主持人票數更新。第 1 至 6 題依序約為 **3、1、1、1、1、1 秒**，平均約 **1.33 秒**，最大約 **3 秒**，**6/6 題達到 1–3 秒目標**。重新加入、提前揭曉及最終計分均正常。秒數來自使用者回報，未另行獨立量測。

第 5 階段唯讀預覽共掃描 12 間房間，候選 0、跳過 0、刪除 0。使用者確認 Cloud Firestore 的 App Check 已強制執行，Authentication 維持監控。

以下保留各次核對的歷史結果。「待測」及「正式環境未量測，0 題」記載的是使用者回報前的狀態，已由本節取代。

## 2026-11-25 · main / d4a0644

| 檢查 | 結果與依據 |
|---|---|
| UI 與計分回歸 | [GitHub Actions 通過](https://github.com/hohosora/moqi-party/actions/runs/45554325980)。此版本已納入主持人票數同步及舊房間保留政策測試。 |
| Firestore 規則回歸 | [GitHub Actions 通過](https://github.com/hohosora/moqi-party/actions/runs/45554326020)。 |
| GitHub Pages | [建置與部署成功](https://github.com/hohosora/moqi-party/actions/runs/45554325770)。 |
| 主持人票數實機驗收 | 待測。依 [P2-4](P2-security-hardening.md)，每題 30 秒，至少連測 6 題，量測手機送達至桌機主持人更新的時間（正常網路目標 1–3 秒），並核對重連、提前揭曉與最終分數。 |
| Firestore 讀取 | 依環境回報，控制台唯讀開啟文件成功。MCP 直接讀取 rooms 待驗證；PowerShell CLI 讀取登入檔遇 EPERM。 |
| P2 第 5 階段正式房間預覽 | 尚未執行。掃描數、候選數及跳過數均未取得。 |

本次文件核對採用 GitHub 既有執行紀錄，未另外重跑遊戲或連線 Firebase。

## 2026-11-25 · P2 第 5 階段唯讀預覽

依據 PR #32（`f306c0a`）及 main `d4a0644` 的 P2-2 保留政策與預覽工具。已登入的官方 MCP 回報作用中專案為 `moqi-party`，但其工具清單缺少 Firestore 查詢。使用本機 Firebase CLI 15.37.0 啟動獨立 MCP，列出查詢工具後，對正式 `(default)` 資料庫的 `rooms` 送出上限 3 筆的唯讀請求。該程序在 CLI 登入檢查時拒絕請求，試查筆數未取得。

| 分頁涵蓋 | 實際掃描房間數 | 人工審核候選數 | 跳過數 |
|---|---|---|---|
| 首頁前停止，已完成 0 頁 | 未取得 | 未取得 | 未取得 |

全部房間均未評估；尚未讀取房間或子集合的伺服器 `updateTime`，無從分類個別跳過原因。接手時須先在已授權且提供查詢工具的同一程序重試 3 筆查詢，成功後從首頁執行 P2-2 預覽。

### 2026-11-25 · 依 PR #33 再次試查

沿用 main `d4a0644` 的 P2-2 政策與 `9445d87` 的交接紀錄。已登入的外掛仍可辨識專案，但未列出 Firestore 查詢工具。獨立官方 MCP 已對 `moqi-party` 預設資料庫的 `rooms` 重試上限 3 筆的唯讀查詢，於 CLI 登入檢查停止。該程序已啟動 Google 授權流程，待操作者完成。

本次試查筆數、實際掃描房間數、候選數與跳過數均未取得。已完成 0 頁；未進入首頁或讀取子集合。完成授權後須先驗證 3 筆試查，再從首頁執行預覽。

### 2026-11-25 14:24（臺北）· P2 第 5 階段完成

同一官方 MCP 程序完成 Google 授權後，`firestore_query_collection` 的正式資料請求因指定的 `read_time` 在未來而收到 HTTP 400。以官方 MCP `firestore_list_documents` 對 `moqi-party` 的 `(default)/rooms` 設定上限 3 筆，成功返回 3 筆。試查與正式掃描分開計數。

| 政策版本 | 分頁涵蓋 | 實際掃描 | 人工審核候選 | 跳過／未評估 |
|---|---|---:|---:|---:|
| main `d4a0644` 的 P2-2 | 全部 1 頁，無後續頁 | 12 | 0 | 0 |

以每頁最多 50 筆列出房間，只要求 `phase` 欄位與文件中繼資料。使用 Firestore 服務的 HTTP 日期作為判定時間（06:24:30 UTC），沿用 `admin/room-retention.cjs` 的 `assessRoom`。12 間房間的父文件 `updateTime` 全部在各自階段的保留期內（lobby、finished 為 7 天；voting、reveal 為 30 天）。依既有預覽工具的父文件初篩，沒有房間需要檢查 players 或 votes，子文件讀取數為 0。全程僅讀取正式資料，紀錄只保留彙總。

## 2026-11-25 · #33、#32 合併與正式部署驗收

| 階段 | 核對的提交 | 結果 |
|---|---|---|
| [#33](https://github.com/hohosora/moqi-party/pull/33) 合入 #32 分支 | head `cc292bbd4e0ab6f0e18febf9883f525858fd7df8`，base 為 #32 分支的 `f306c0a` | [UI 與計分](https://github.com/hohosora/moqi-party/actions/runs/45560477343)、[Firestore 規則](https://github.com/hohosora/moqi-party/actions/runs/45560477326) 均成功。合併時鎖定上述 head，產生 `c9213c931fd18bea4bb7931ca966fc3d2d0d4f23`。 |
| 更新後的 [#32](https://github.com/hohosora/moqi-party/pull/32) 合入 main | head `c9213c931fd18bea4bb7931ca966fc3d2d0d4f23` | [UI 與計分](https://github.com/hohosora/moqi-party/actions/runs/45560858090)、[Firestore 規則](https://github.com/hohosora/moqi-party/actions/runs/45560858040) 均成功。以同一 head 合併，main 提交為 [e90d8b8](https://github.com/hohosora/moqi-party/commit/e90d8b8e6b905e928b289c890d122564fab5baac)。 |
| 正式 Pages | `e90d8b8e6b905e928b289c890d122564fab5baac` | [建置與部署成功](https://github.com/hohosora/moqi-party/actions/runs/45561057609)。部署完成後從[正式站](https://hohosora.github.io/moqi-party/)讀回首頁及其直接引用的 3 份 CSS、4 份 JS，以 Git blob SHA-1 對照此提交，8/8 相符。 |

正式首頁引用 `app.js?v=20261125-host-vote-sync-v1`，檔案 blob 為 `9e634eca85c8ed9aa827823b72f0b51c69c913f2`。主持人同步功能來自 [#31](https://github.com/hohosora/moqi-party/pull/31)，#32、#33 僅更新協作文件。

**主持人票數同步：正式環境未量測，0 題。** 正式站開房、加入及投票會寫入 Firestore，因此只讀取公開靜態檔案。既有實機回報記載，改善前手機已確認送達，主持人有時到倒數剩 3–5 秒才看到票數。此數字是題目剩餘時間。每 2 秒最多一次是新版的查詢頻率；目前沒有本版手機送達至主持人畫面更新的成對時間戳。

依 [P2-4](P2-security-hardening.md)，仍待在可寫入的獨立測試環境，以手機與桌機連測至少 6 題、每題 30 秒，核對正常網路的 1–3 秒目標，以及重連、提前揭曉與最終分數。既有第 5 階段唯讀掃描的 12 間、候選 0、跳過 0 沿用上節紀錄。
