# AI 任務清單

## 2026-12-01 · P1-04 高負載補充校正結案

P1-04 高負載短回合補充結案：6f6edc5 四workflow全PASS，P3 12/12。量測run46613123211 四組全PASS，凍結產品/工具76bc142及正式基線ba30784f。30 stress6 V2 proxy 2970→2977 (+0.236%)、30 stress8 3515→3526 (+0.313%)、50 stress6 5866→5908 (+0.716%)、50 stress10 7719→7770 (+0.661%)，八場2440票，8/8按實測clock C代入(2N+3)(R+1)+C與observedWriteACK吻合（非計費）。6/12 anchors留出檢驗：30 stress8 基線3500.333/3515（0.417%），候選3523/3526（0.085%）；50 stress10 基線7702.667/7719（0.212%），候選7738.667/7770（0.403%）；單樣本絕對相對誤差非未來上界、計費或SLA。4組候選raw proxy 14067/15427/53453/60554，Rules all 16954/21704/30203/45642，ACK 463/591/771/1170；不混合口徑。50 stress沿用runner heap6144MiB通過。17組歷史配對保留；鎖定新增job只在原派發6f6edc5執行，避免後續提交重跑；不改產品/Rules、正式main ba30784f及20人上限。P1隔離量測已收斂；雲端配額、即時資產/Rules/控制、B0及30/50仍HOLD，官方支援尚無回覆證據。P2及Gemini由另一GPT對話負責，P1不派發P2、不交出Writer、不干擾其準備。零新增支出、Windows status-only、Studio暫停。

## 2026-12-01 · P1-04 高負載補充量測

P1-04 補足30/50高負載短回合：96e320d四workflow全PASS（Node31/31、Python3/3、P3 12/12），產品/Rules仍與76bc142一致；歷史六組12題及七組短回合不重跑。既有run-pair.sh、固定正式基線ba30784f與凍結產品/工具76bc142，新增四組獨立Emulator同容量配對：30/50 stress6兩組校正6/12 anchors、30 stress8與50 stress10留出驗證。max-parallel2標準public repo runner，75min job、每archive30m、原50stress heap限制、無雲端憑證/部署。執行回執未取得；下一輪先核對四組及同SHA CI，不更改分支、不重派；完成後鎖定新job dispatch SHA。單樣本非統計信賴區間、計費或SLA。公開Pages/Staging直接讀回本輪工具不可達，既有staging-final-04.yml為main owner單次metadata probe，禁止讀遊戲文件/部署，歷史Monitoring403不重派。正式live Rules/資產/control仍待合法管理者補證；官方支援獨立等待，不阻塞隔離工作。正式20、Spark/$0、Windows status-only、Studio暫停、唯一Writer。

## 2026-12-01 · P1-07 控制旗標回退證據

P1-07 控制旗標安全回退證據第一批：c08c6bd四workflow全PASS（Node21/21、Python3/3、P3 12/12含50降容量）。沿用rolloutControls/p3Admission、既有mixed-compatibility及50 lower-cap實測；新增純離線rollback-evidence helper，僅判定維護凍結/降容量，不自動恢復或寫雲端。明確project/default、授權時窗內前後證據、完整inventory/quiet window、Rules/資產指紋不變、App Check/匿名/Spark/billing、create=false/legacy=false/maintenance=true/明示容量不得提高。前後按20/30/50聚合房/成員/票/回執/結算須一致；靜止視窗若有合法遊戲進度也HOLD而非宣稱資料破壞，需另行核對，絕不為量測中斷既有玩家。一般玩家拒絕新建/准入及既有活躍容量的獨立受控重連/作答/唯一結算/排名/房容量保存回執另證。EVIDENCE_MATCH僅檢查輸入一致性，非來源真實、授權、逐房完整性或回退完成；必須由合法owner獨立核驗且不得提供UID/房碼/票件。5項JS adapter PASS，原生CI待。官方支援待回覆，A/B0/30/50 HOLD。無產品/Rules/正式/main/雲端變更、無新費用或Work/Codex、不重跑13組。

## 2026-12-01 · P1-05/07 隔離建置指紋

P1-05/07 隔離建置指紋第一批：0442276四workflow全PASS（Node17/17、Python3/3、P3 12/12）。新增純離線staging-fingerprint helper與4項原生fixture（語法驗證，實際CI待回執）：13項固定遊戲資產bytes allowlist，來源SHA必填；只允許精確20常數→指定20/30/50、獨立staging公開config及App Check key（需owner獨立核准SHA256且與正式key不同）、三script cache key更新，其他資產不變；輸出逐檔SHA256/bytes與manifest，不輸出key。verifyReadback比對完整allowlist、舊快取或單byte漂移fail。只在記憶體生成、無網路/寫檔/部署、無實際staging credentials/asset readback。來源SHA與owner核准hash需外部驗證，manifest吻合不代表Rules/控制/真實App Check或授權。保留舊版還原清單，待A/B0安全核准。官方支援已送出待回覆；正式20、Spark/$0、Windows status-only、Studio暫停，不重跑13組，不改產品/Rules/雲端。

## 2026-12-01 · P1-04 雲端預算判定

P1-04 雲端預算fail-closed gate：重用capacity-model available，新增離線cloud-budget.cjs與5定向測試；read/write/delete各Pacific日（含DST）、storage點時、egress官方月度證據；分專案(default)、來源/單位、時間窗與新鮮度、verified外部證據欄、used/background/lag/committed/planned整數上界；20% reserve不得突破，未知任一欄或Hosting/Emulator proxy替代即HOLD。30m日計數、48h storage、24h egress新鮮度為暫定保守工程政策，不是Google保證，lag上界仍必要。WITHIN_BUDGET不等於授權或證明來源真實。JS adapter5/5，原生CI待驗。現有兩環境egress、背景/lag/承諾/計畫上界與時窗仍不足，HOLD。正式20、Spark/$0、唯一Writer、Windows status-only、Studio暫停；不讀雲端資料、不擴權、不部署、不派Work/Codex、不重跑13組容量。

## 2026-12-01 · P1-05 瀏覽器效能證據

P1-05 R09瀏覽器接入第一批：b81e5e8四workflow全PASS，P3 12/12；歷史六組及七組不重跑。重用connection-recovery-browser與sla-evidence collector，新增30/50各10 sync+10 reconnect（共40預定觀察）。以實際rendered round、已同步及題目可操作區塊為完成，觸發前driver單調時鐘、missing/timeout/error保留分母；離線狀態先核對再起算恢復。僅loopback mock route啟用原makeConnectionDiagnostics（stage/ms/outcome、room-first、100上限），不變產品；本樣本同房group1，不能證明獨立性或雲端SLA。記錄工程成功率不因CI負載時間判定發布，功能/完整性硬gate保留。新增瀏覽器測試語法通過，原生CI尚待；正式main/Rules/產品/20/Spark/$0不變。

## 2026-12-01 · P1-04 六組配對結案／短回合

P1-04 六組12回合配對完成（76bc142807bd4e5f4ab2675245991475494d8447 / run46585823461），UI/Rules/P3同SHA全PASS。V2 proxy 20正常2654→2652，高壓2967→2979；30正常4256→4253，高壓4561→4615；50正常8059→8060，高壓8621→8654。50stress raw63385→63450、Rules all53507→54116、ACK1389→1389、clock50→50、重連window proxy523→515、elapsed8967→8603ms。6/6 pair 12場4800票，12/12版本情境以實測C代入成功寫入模型均與ACK吻合。整場V2變化−0.08%至+1.18%，單樣本不可宣稱顯著改善；非Firebase帳務或SLA。切換既有P1 workflow至七組短回合（20/30/50 normal6、20 stress6、30 normal8、50 normal10、20 normal6 reload），固定checkout及產品候選76bc142與原基線ba30784f，無產品/工具變更、不重跑已成功六組。待短回合校正和雲端唯讀/配額證據；30/50 stress短回合未校正；R06–11獨立研究已派發，正式20/Spark/$0/Windows status-only/Studio暫停。

## 2026-12-01 · P1-04 第三批

P1-04第三批：3259f6a同SHA工具CI 7 Node/3 Python/bash syntax與UI/Rules/P3 12/12通過。既有P3 SDK故障測試新增候選端操作窗口計數（server doc/query、query result docs、tx callback attempts/get/set/update/ACK、batch calls/sets/commits/ACK）：20/30/50 admission真實commit後注入失ACK並同UID重入；20人5 offline投票及單一真實commit後失ACK再單次私票proof；20人round1真實close/result commit後注入失ACK，以privateSettlementSteps recover只讀確認不重複結算。計數不是RPC傳輸或計費，也非全局/新舊配對。新game-matrix語法通過，SDK案例仍待CI。啟用既有p0 workflow的獨立P1配對job（needs tool gate，same-repo exact head，固定正式ba30784f，20/30/50×normal/stress×12題，標準runner max2，75min job/每archive30min），舊P0 job仍skipped。六組候選凍結，未啟用短回合/reload，先取得六組實測；不部署/改Rules/正式20，帳務HOLD。

## 2026-12-01 · P1-04 第二批

P1-04第二批：c1a3333 同SHA UI/Rules/P3 12/12全過。P1限定同tab sessionStorage numeric counter（pagehide與明確checkpoint、generation檢查，reload不繼承target identity）；獨立20人6回合normal reload（送票前、已確認票後，保持UID、不重送；非在途ACK注入），不混入六組配對。stress逐回合記錄選定client恢復窗口proxy/raw/ACK與elapsed，非全局增量或雲端SLA。all-finished snapshot後關browser再讀coverage，非原子截止；每archive外部timeout 30m。比較器檢查事件身份與非負計數。新增同branch exact-head輕量CI檢查Node/Python/bash（不開Emulator），大型配對仍不啟用。JS meter fixture 4/4（自製adapter非原生vm）；Python/bash/真實browser待CI。產品/Rules/main未改，配額HOLD。

## 2026-12-01 · P1-03結案／P1-04研究整合第一批

P1-03隔離關卡同SHA 62a4f983f2329c267b269657986fe83d29447b73 UI 46582139052、Rules 46582139056、P3 46582139079全PASS；日誌確認兩主持容量12/12、大房UI12/12、picker13/13。P1-04 R01–05 owner交接已接收，研究固定4370fd0、研究查核68cfa87均為祖先；正式main ba30784f不變。第一批重用p0工具，新增p1 profile同容量雙版本、固定正式main基線、6/8/10/12回合、參數及票件對帳、Rules來源完全匹配及非負delta、ACK計數與proxy分離、規劃model與fail-closed缺遙測。歷史P0 CLI及V2口徑保留，不重新派發歷史CI。JS model fixture 3/3（24情境、缺失遙測及非法輸入）；capacity.cjs語法通過，Python/shell/Emulator尚未執行。P1 workflow未啟用；待刷新前後meter保存、異常成本、截止與工具完整性補齊才凍結派發。未量實際帳務，配額HOLD。

## 2026-12-01 · P1-03 第二批

P1-03 第二批：68cfa87 第一批同SHA UI/Rules/P3 12/12 PASS；UI實際12/12大房320px（30/50×三風格×host/guest）及picker12/12、39既有對比畫面。新增12個host-create-browser隔離場景（quick/custom×build20/30/50×各合法容量），只在本機測試路由替換cap常數；正式app仍20。驗選項、預設20、保留選擇、窄版、房/gate一致、舊20省欄、拒絕不露房號與明確重試。容量選單顯示伺服器核准說明、過期偏好顯示預設20（原create guard仍拒不合法設定）。更新app cache key。定向JS adapter 13/13及三檔語法通過，新增browser未執行；正式實機與雲端仍HOLD。獨立P1-04研究尚未接收，不派新任務。

## 2026-12-01 · P1-03 第一批

P1-03 第一批：P1-02隔離gate 4370fd0 三必要CI全過，正式快取/回退留P1-07。30/50 online大房名單、記名結果與排行榜使用可鍵盤聚焦且獨立垂直捲動區，暱稱換行、不裁減資料；同房同phase/round重繪維持清單捲動與排行榜展開；新題隔離。記名查找改Map（不新增Firestore讀取）。沿用三款主題、計分、權限、20人正式cap。更新app與ui-clarity資產key。12個320px mock SDK browser案例（30/50×三主題×host/guest）涵蓋lobby、voting、reveal、named/anonymous、完整/最終rank及捲動保持，未執行瀏覽器；JS adapter 12/12、語法通過。P1-04獨立研究指令已由owner派發，唯讀無Writer。

## 2026-12-01 · P1 容量開放前置整合

[Issue #46](https://github.com/hohosora/moqi-party/issues/46#issuecomment-7295793778) P1-01～07 已解除20人發布前置依賴；R01–R06 摘要複驗、定向基線及 HOLD 條件見 [P1 容量發布](P1-CAPACITY-RELEASE.md)。P1-01 Codex 原始報告已接收；慢監聽首批修正及 mock 回歸完成，待同 SHA CI；入房 ACK/讀回第二批 mock 修復完成；待同SHA驗收、入房永久pending第五批 mock 完成，同分頁刷新送出標記第六批 mock 完成，4個Playwright時序及20/30/50 same-uid SDK競爭納入集中CI候選，首輪fb073d4 Rules與P3通過，UI host-vote-sync 19/20，修正測試時序後待新SHA全CI；主持結算第四批 mock 完成，待同SHA CI；送票 unknown 第三批手動只讀對帳完成 mock，仍須 CI／真實瀏覽器驗收。先隔離分支，不開放正式30/50、不重跑舊CI、Studio暫停。

P1-01 隔離關卡 PASS：同SHA 9369822f9a63b8065399e84c8c05e78285a46081，UI 46576711102、Rules 46576711027（240斷言）、P3 46576711031（12/12 jobs、36回合1200票、跨瀏覽器12/12、50降容量12回合600票）皆成功。30/50 burst 29/29及49/49、4185/6727ms，零拒絕，Emulator非雲端SLA。正式雲端/手機驗收留P1-05/06；PR #64 draft，正式20與main不變。

P1-02 第一批：已在三實際版本 admission helper 做24/24預期 mock（含 pre-P0 錯報20人滿）；新增 mixed-compatibility.cjs，git show兩個固定歷史SHA，讀取當前候選，真實 loopback SDK/Rules 20/30/50混版入房、容量凍結、原成員重連、最後席位競爭、維護既有房開始/結算/切題、不可改票及唯一結算。重用P3 emulator-games job，僅同repo P1 PR執行，checkout完整歷史且無持久憑證。已驗語法及3版本helper匯出；第一批新Emulator 3/3 通過。

P1-02 第二批：e1c6963 三歷史版本真實 loopback SDK 混版20/30/50全部PASS；UI與Rules PASS、P3 11/12，唯一 lower-cap 50 在deadlineChecks Rules L420權限拒絕，前候選相同產品程式及Rules曾PASS，未確定根因。測試以Emulator serverTimestamp取代runner Date.now作老化起點，兩host非cache/無pending讀回精確fixture再驗證截止，保留截止前拒絕/截止後成功、無重試繞過或Rules放寬，新增失敗定位。新增maintenance空席（3版本拒絕，既有成員重入、新建拒絕、恢復後同UID加入且無幽靈席）及前端新舊分頁指引，保留原瀏覽器/網站資料，不自動刷新，不宣稱舊分頁即時更新。index app.js cache key 20261201-p1-compat-2。picker/guard/guidance JS adapter 11/11，語法通過；新增SDK、瀏覽器CI待實際回執。正式20/Rules/雲端不變。

## 2026-11-29 · G3 容量定向複驗

PR #59 的私房成員監聽器及回執訂閱已縮小範圍。G3 維持 HOLD，須用 staging 的可信遙測核對高負載完整場次與 20% 餘量。

## 2026-11-25 · 緊急建房延遲驗收

使用者回報建房等待約 30–60 秒。前端熱修提前預備 SDK/App Check、分段等待提示、房號深色字及伺服器確認後顯示。具權限 Codex 接續 [Issue #46](https://github.com/hohosora/moqi-party/issues/46) staging 自動化工作時，優先以最新 main 的 `diagnostics=1` 量測 `sdk`, `appcheck-sdk`, `appcheck-token`, `auth-restore`, `auth-anonymous`, `create-code-read`, `create-room-write`, `create-host-write`, `room-first`, `roster-first`。包含冷啟動、暖啟動、主持人設定停留 0/5/10 秒、正常及高延遲網路、App Check 錯誤；記錄樣本數、P50/P95/最大值、錯誤類別，不輸出房號、UID 或憑證。預熱可與人類填表時間重疊，不能將總取證耗時宣稱縮短。維持正式 25 targets、Firestore 強制驗證與 Spark，未獲證據不得調整雲端安全設定。

## 正式實機第二輪結果

7 項設定下票數更新正常，但手機重新整理後重加延遲；正式金鑰已回復 25 項並讀回核實。正式 Rules 暫緩發布。[實機回報與 staging 對照](P25-P32-CLOUD-ACCEPTANCE.md)。

## 2026-11-25 · P2.5／P3-2 雲端驗收

使用者回報桌機、實體手機操作順暢，退出重加正常。正式 Web key 由 25 項縮至 7 項後，正式 Pages 自動瀏覽器取證收到 403，已還原並讀回原有完整 25 項限制。原設定複測亦遭拒絕裝置證明。正式 Rules 發布暫停，警示 #1 保留。[版本、驗收與還原證據](P25-P32-CLOUD-ACCEPTANCE.md)。

## P3-2 · #41 已合併；雲端部署受阻

PR #41 已合併為 `d2142df`，第二輪 Rules emulator 91 項、UI/計分皆通過。[驗收與部署關卡](P3-ADMISSION-ROLLOUT.md)。現行前端兩開關仍為 false，尚未部署正式 Rules。已授權 Firebase 工作階段須先執行 P2.5 隔離金鑰驗證，核對正式 rules/release、App Check 與免費配額（只回報版本及彙總），並準備受控發布。注意前端旗標不是 Rules 安全控制：相容 Rules 一旦部署便可能允許直接 V3 建房，須先建立並測試伺服器端關閉機制／受控切換方案，避免舊客戶端無法加入。不得因本 PR 通過而跳過 P2.5 核准、正式 Rules 部署和實機驗收。P3-3 正式改版仍待 P3-2 驗收。

## P3-2 · 遊戲整合暫存

已提交 [入房協定整合與發布順序](P3-ADMISSION-ROLLOUT.md)。兩個啟用常數維持 false；待 CI、相容 Rules 正式部署、隔離及實機驗收、P2.5 風險處理後才啟用。P3-3 至 P3-7 不得視為已完成。

## P3 第一、二批 · 隔離入房實作與依賴審查

新增 [隔離實作與批次驗收](P3-ISOLATED-LAB.md)，以獨立 demo emulator 驗證 20 人硬性上限、原子入房、會員讀取及並行競爭；新增唯讀 npm audit/outdated 工作。等待 CI；未變更正式規則、前端或金鑰。通過後再依序推進第三至第五批，禁止將入房測試視為完整遊戲壓測。

## P3-1 · 架構盤點（唯讀）

已建立 [P3 架構、安全性與依賴盤點](P3-ARCHITECTURE-REVIEW.md)。待隔離驗證交易入房與版本化協定（P3-2），依序 P3-3 至 P3-7。P2.5 金鑰驗證與中度依賴修補仍未結案；先允許設計／隔離驗證，正式發布須待各關卡完成。中度依賴四組公告已比對，現行受影響相依的修補版均跨上層要求的主版本；須在 Node 24 隔離重新 audit、解析、CI，未確認前不強制升級。

## P2.5 · 30 天金鑰使用查核

30 天唯讀核查已完成。下一步請管理者確認其他 Pages／REST 消費端並批准隔離驗證。正式設定變更與警示分類另行決定。 [完整查核與修正方案](P25-KEY-REVIEW.md)

## P2.5 · 後續工作

依賴更新已透過 #26、#24、#22、#35、#36 合併。請追蹤測試依賴樹的 14 個 moderate 套件項目，按上游相容版本修補並重跑完整回歸。[公告與測試證據](TEST-LOG.md)。

### Secret Scanning #1（待授權管理者審核）

已取得 Web App、來源限制、API targets、已啟用服務與停用計費的唯讀證據，詳見[環境狀態](FIREBASE-STATUS.md)。保留警示。請已授權的 Firebase Codex 唯讀執行以下核查，回覆時只記錄時間、服務名稱、彙總結果與缺少的權限。

1. 從 Firebase Management 的正式 Web App 取得 apiKeyId，以 API Keys v2 讀取該資源的 restrictions，再以 Service Usage 的 ENABLED 清單交叉比對。不要匯出 SDK 設定或金鑰字串。
2. 在 Cloud Monitoring 依該憑證與服務篩選最近 30 天的彙總請求，註明期間、可見範圍與缺漏。對照桌機與手機匿名登入、權杖更新、App Check 取證及 Firestore 讀寫所需服務。零觀測不等於服務可以移除。
3. 列出每個額外 target 的用途或移除建議，尤其是具計費能力的服務。確認同一 Pages 來源其他專案的使用情形。擬定最小 API 清單與還原方式，交管理者核准；目前僅授權查核。
4. 如另獲准變更，先在隔離環境測試允許來源與被拒來源、匿名登入與更新、App Check、加入、投票、提前揭曉、計分與重新加入。保留免費方案，使用測試房間或模擬器，避免寫入正式資料。僅於用途、限制與測試都有證據時，再由有權限者依 GitHub 選項決定是否解除分類。

## 2026-11-25 · P2 已結案

正式版六題同步均達標，重新加入、提前揭曉及最終計分通過。第 5 階段唯讀預覽共掃描 12 間房間，候選 0、跳過 0、刪除 0。詳見[最終驗收紀錄](TEST-LOG.md#p2-最終驗收)。

## 後續任務

- **P2.5**　處理 API Key 警示及相依套件更新。
- **P3**　處理投票保密、匿名濫用防護及硬性人數限制，並執行 10–20 人壓測。

## P2 第 5 階段 · 舊房間唯讀清理預覽

**狀態：完成（2026-11-25）。** 接手者為具備 Firebase 唯讀存取的 Codex 工作階段。目標是統計需要人工審核的舊房間，本階段禁止實際清理。

1. 確認專案為 `moqi-party`、資料庫為 `(default)`。檢查 MCP 是否提供 Firestore 查詢，先對 `rooms` 做最多 3 筆的唯讀查詢，只回報成功與筆數。失敗時記下錯誤類別，標為受阻。
2. 依 [P2-2 保留政策](P2-security-hardening.md) 與 [既有唯讀預覽工具](../admin/preview-old-rooms.cjs) 分頁掃描。以房間及其 players、votes 文件最新的伺服器 updateTime 判定活動時間。finished、lobby 至少 7 天，voting、reveal 至少 30 天。未知階段、時間不可靠或超出工具上限者跳過。缺少所需中繼資料或讀取權限時記為未評估。
3. 在 [測試紀錄](TEST-LOG.md) 填寫日期、政策版本、實際掃描數、候選數、跳過數及原因，說明涵蓋全部或部分分頁。未掃描的數量填「未取得」。GitHub 只保存統計，不張貼房號、玩家資料或原始輸出。
4. 更新本任務與 [Firebase 狀態](FIREBASE-STATUS.md)。唯讀查詢及預覽結果可追溯時，將任務標為完成；僅完成部分時記錄停止位置的範圍及後續工作，不公開分頁游標。

本次授權僅限唯讀作業。禁止執行刪除、寫入標記、部署規則、變更 App Check 或修改遊戲。

2026-11-25 已嘗試最多 3 筆的正式資料查詢。獨立 MCP 程序在登入檢查即停止，尚未進入第一頁。待同一程序具備有效授權與查詢工具後，從第 1 步重試。詳見[測試紀錄](TEST-LOG.md)。

2026-11-25 14:24（臺北）完成。官方 MCP 唯讀試查取得 3 筆；全量預覽 1 頁共 12 間，候選 0、跳過 0。見[測試紀錄](TEST-LOG.md)。
