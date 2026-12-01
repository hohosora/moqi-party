# 測試紀錄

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

## 2026-12-01 · P1-02 混版第二批及截止測試排錯

P1-02 第二批：e1c6963 三歷史版本真實 loopback SDK 混版20/30/50全部PASS；UI與Rules PASS、P3 11/12，唯一 lower-cap 50 在deadlineChecks Rules L420權限拒絕，前候選相同產品程式及Rules曾PASS，未確定根因。測試以Emulator serverTimestamp取代runner Date.now作老化起點，兩host非cache/無pending讀回精確fixture再驗證截止，保留截止前拒絕/截止後成功、無重試繞過或Rules放寬，新增失敗定位。新增maintenance空席（3版本拒絕，既有成員重入、新建拒絕、恢復後同UID加入且無幽靈席）及前端新舊分頁指引，保留原瀏覽器/網站資料，不自動刷新，不宣稱舊分頁即時更新。index app.js cache key 20261201-p1-compat-2。picker/guard/guidance JS adapter 11/11，語法通過；新增SDK、瀏覽器CI待實際回執。正式20/Rules/雲端不變。
[混版 SDK](https://github.com/hohosora/moqi-party/actions/runs/46579436185/job/142409972725) · [lower-cap 失敗](https://github.com/hohosora/moqi-party/actions/runs/46579436185/job/142409973274)。

## 2026-12-01 · P1-01 結案／P1-02 混版候選

P1-01 隔離關卡 PASS：同SHA 9369822f9a63b8065399e84c8c05e78285a46081，UI 46576711102、Rules 46576711027（240斷言）、P3 46576711031（12/12 jobs、36回合1200票、跨瀏覽器12/12、50降容量12回合600票）皆成功。30/50 burst 29/29及49/49、4185/6727ms，零拒絕，Emulator非雲端SLA。正式雲端/手機驗收留P1-05/06；PR #64 draft，正式20與main不變。

P1-02 第一批：已在三實際版本 admission helper 做24/24預期 mock（含 pre-P0 錯報20人滿）；新增 mixed-compatibility.cjs，git show兩個固定歷史SHA，讀取當前候選，真實 loopback SDK/Rules 20/30/50混版入房、容量凍結、原成員重連、最後席位競爭、維護既有房開始/結算/切題、不可改票及唯一結算。重用P3 emulator-games job，僅同repo P1 PR執行，checkout完整歷史且無持久憑證。已驗語法及3版本helper匯出，尚未執行新Emulator案例；未改遊戲或Rules，未改公開容量。
[UI](https://github.com/hohosora/moqi-party/actions/runs/46576711102) · [Rules](https://github.com/hohosora/moqi-party/actions/runs/46576711027) · [P3](https://github.com/hohosora/moqi-party/actions/runs/46576711031)。新增案例不計入已通過結果。

## 2026-12-01 · P1-01 首輪 CI 排錯

P1-01 PR #64 首輪集中CI（fb073d4）：Rules 240斷言成功、P3 12/12 jobs成功（36回合1200票；20/30/50 same-uid；30 burst 29/29、3907ms；50 burst49/49、7703ms；0拒絕；皆本機Emulator）。UI host-vote-sync 19/20，test16第182行 expected2 actual1：既有已live receipts與未收到首筆 own-ballot 的重掛時間門檻混用。修正測試明確驗證已live 12秒、未首筆30秒，13秒不重掛、29999ms不重掛、30000ms重掛、server absence可ready但不封存。另加已確認absence的12秒測例。完整host-vote-sync JS adapter舊版19/20、修正21/21；生產 app.js、Rules、index未改。UI後續回歸/刷新案例首輪被跳過，需新SHA原生CI。P0 paired skipped（預定延後）。
[UI failure](https://github.com/hohosora/moqi-party/actions/runs/46575776912/job/142397759521) · [Rules](https://github.com/hohosora/moqi-party/actions/runs/46575776941) · [P3](https://github.com/hohosora/moqi-party/actions/runs/46575776872)。本次 JS adapter 非Node runner；初次摘取fixture漏載setup所致錯誤未計入，改為完整測試檔執行。正式實機/雲端計費仍HOLD。

## 2026-12-01 · P1-01 集中 CI 候選

P1-01 集中驗收候選：index app.js cache key 更新為 20261201-p1-recovery-1；重用 UI/Rules/P3 既有 public ubuntu 標準 runner，p1/capacity-release 的同 repo PR checkout 固定 head SHA 且不保留憑證；增加 picker guard、20/30/50 same-uid 三 SDK 客戶端及真實 Emulator 已 commit 後人工遺失 ACK 對帳案例；P3 既有 large matrix 與 edges 適配 P1。P0 paired transport/Rules proxy 重量測留待 P1-04 最終量測候選，未將 proxy 當實際帳務。無部署 workflow 或 Firebase 操作；CI 待實際觸發及回執。
新增 game-matrix 測試語法可編譯，真實 Emulator 尚未執行。CI 以草稿 PR 實際運行為準，不以工作流程修改宣告驗收。發布仍 HOLD。

## 2026-12-01 · P1-01 刷新恢復

P1-01 第六批：V3 private 本分頁 sessionStorage 在 dispatch 前暫存 room/UID/round/createdAt 的送出標記，無答案內容、不向外上傳；同題刷新後建立 read-only unknown delivery、不呼叫 write，伺服器本人票證實才顯示已送達，缺席不解鎖；換題/截止後清除該題標記。存取被禁時退回原有 server proof/Rules，跨分頁不共用標記；已送出但未提交且永久不送達時，保守鎖定至題終，不能宣告已取消。新增4個 Playwright mock SDK 真正 reload 時序案例，尚未執行瀏覽器。既有 Emulator same-uid 三用戶端案例待本候選重跑；未改Rules或正式環境。
實際 helper、自製 JS test adapter：基準 30/33、候選 33/33 PASS。含3新增標記隔離/恢復不寫/接線測試。app.js及browser測試語法可編譯；未執行原生Node/Playwright/Emulator。四個 browser fixture: before-submit、pending-absent、committed-no-ack、after-ack；合成伺服器狀態非真實SDK。

## 2026-12-01 · P1-01 第五批收尾

修復重查席位逾時提示仍應標記可能占席；Firebase 初始化不再改寫活躍遊戲UID，僅明確建房或已確認入房時設定，避免晚到Auth覆蓋教學身分。相同JS adapter：第五批基準25/26、候選26/26，另容量選單與建房guard 10/10。非真實瀏覽器/SDK/Node CI。

## 2026-12-01 · P1-01 入房有界等待

P1-01 第五批：入房整體60秒本地有界等待（暫定，非取消 SDK）；late gate/transaction/batch/room read 隔離 continuation，寫入已開始或 ACK不明則本頁同房同UID標記，下一次加入只讀本人 server seat及V3 room，非cache/無pending/uid相符才恢復；缺席不重送。正常路徑不額外查本人，既有 Rules/原子 gate 不變。跨分頁／刷新不共用此記憶體標記，仍依固定 UID 及原子規則；待真實多分頁SDK驗收。不以本地逾時判取消；已送出交易可能晚到。
實際 helper、自製 JS test adapter、替代 timer/performance，候選 25/25 PASS（19既有、6新增），舊版未包含新helper，新增案例無法初始化；非原生Node、SDK或CI。完整真實競爭及刷新待驗。

## 2026-12-01 · P1-01 主持結算回歸

P1-01 第四批：主工程獨立重現永久 pending 讀票，autoRevealing 不釋放、第二次操作無效。private 結算本地20秒有界等待，僅隔離舊 continuation、不聲稱取消 RPC；未知結果停止自動重送，主持人工恢復最多2次，同題/同host/同原 reason，先查非cache無pending room，再由既有phase/round transaction保護。晚到 close/read 不得啟動下一階段；晚到 commit 仍可能完成，依 transaction compare-and-set 及 Rules，不以本地 timeout 判定未寫。手動私房開獎不占 global busy；只依 room server snapshot 切題，不以ACK直接改分；正常路徑無額外 proof read。legacy 路徑不變。實際SDK競爭/Browser/CI未驗，20秒為暫定參數。
實際 helper、自製 node:test/assert/fs adapter 及假時鐘/交易相位模型（非 Node runner 或 emulator）：基準 22/30、候選 30/30 PASS；8新增正常/close-read-commit pending、late ACK、cache/pending proof、身份/題號、舊session及接線測試。模擬交易 compare-and-set 非真實 Firebase 競爭證明。

## 2026-12-01 · P1-01 投票對帳回歸

P1-01 第三批：V3 private 作答 unknown/rejected 提供手動查詢本人固定票件（非重新送票）；每次 delivery 最多3次、單一在途、非全域 busy、權限拒絕停止；僅非cache且無pending、uid/round相符的票件確認，缺席不解鎖，遲到ACK/切題隔離保留，V3晚到absence不得覆蓋已確認本人票。無正常作答額外讀取、無Rules/schema變更。永久pending查詢不釋放單一在途，但不阻擋切題；無自動重送、無真實 SDK/瀏覽器/CI 驗收。
使用實際 app.js helper 與定向測試、自製 node:test/assert/fs adapter（非原生 Node runner）：舊版 14/22、候選 22/22 PASS；含8項新增測試（確認、缺席、cache/pending/錯票、單一在途、拒絕、ACK競爭、timeout及接線靜態）。未動雲端。正式20/Spark/$0不變。

## 2026-12-01 · P1-01 入房異常回歸

P1-01 第二批：主工程復現已 commit 後 room read unavailable，以及 transaction/batch unknown ACK；共用讀取 helper 僅對已返回的 transient error 最多再讀2次（250/750ms），permission-denied 不重試；已確認席位但讀取耗盡提示原房恢復；未知寫入先對帳自身 server doc，非cache且無pending才確認存在，不存在或仍未知不在當次重送。原子 gate、固定 UID、競爭 fallback 條件不變。未處理永久 pending RPC 或跨分頁 inflight；未驗真實 SDK/Rules/瀏覽器。
實際基準 app.js helper 與新增測例（自製 node:test/assert/fs adapter、替代 timer/performance、非原生 Node runner；前兩次 adapter 異常，未計入結果）舊版 9/19、候選 19/19 PASS；既有8項及新增11項，含交易/批次已提交讀回失敗、未知ACK存在/不存在、讀取耗盡、拒絕終止及cache/pending負例。非 SDK/emulator/CI。未操作正式或 staging。

## 2026-12-01 · P1-01 慢監聽定向回歸

P1-01 Codex 唯讀報告已由 owner 貼回；基準 ba30784f，無 Codex commit。主工程獨立 mock 重現慢首筆快照（13s、90s內4次訂閱/0接受/blocked），首批採30s first-server 等待、已確認後 cache stale 保留12s；終端 transient 仍3次有界重試、權限拒絕停止、generation 與 server-only readiness 不變。尚待真實 SDK/瀏覽器及同 SHA CI。入房 ACK/讀回、送票 unknown、主持 pending、刷新時序未修正。
以實際 app.js helper 及既有 connection-recovery.cjs，在隔離 JS harness 使用自製 node:test/assert/fs adapter 執行全部 14 項，候選 14/14 PASS；舊版新增慢首筆案例未通過。新增11/13/20s（有/無cache）、永無首筆有界等待、已live後重掛20s測例。非 Node 原生 runner、非真實 SDK、非雲端計費。正式及 staging 無變更。

## 2026-12-01 · P1 容量基線獨立複驗

main ba30784f967658eb27343f5a0a3fc752469b7d09 與候選 a075ce8 compare 無檔案差異；P3 run 46544339150 10/10、容量 run 46544339162 6/6；同時入房30/50為29/29、49/49（4311/7292ms），六組正常/壓力12題成功。V2 proxy 20:2673/2932、30:4315/4570、50:8057/8601，不是計費。主工程以基準 app.js 實際函式及受控JS mock 查核 capacityPicker 3種 cap、create guard/payload 7組，共10/10，無網路；新增可重跑 Node 測試，尚未執行 Node runner 或瀏覽器。完整矩陣與待驗證項見 [P1 容量發布](P1-CAPACITY-RELEASE.md)。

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
