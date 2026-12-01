# 專案狀態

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

## 2026-12-01 · P1-01隔離關卡結案／P1-02第一批

P1-01 隔離關卡 PASS：同SHA 9369822f9a63b8065399e84c8c05e78285a46081，UI 46576711102、Rules 46576711027（240斷言）、P3 46576711031（12/12 jobs、36回合1200票、跨瀏覽器12/12、50降容量12回合600票）皆成功。30/50 burst 29/29及49/49、4185/6727ms，零拒絕，Emulator非雲端SLA。正式雲端/手機驗收留P1-05/06；PR #64 draft，正式20與main不變。

P1-02 第一批：已在三實際版本 admission helper 做24/24預期 mock（含 pre-P0 錯報20人滿）；新增 mixed-compatibility.cjs，git show兩個固定歷史SHA，讀取當前候選，真實 loopback SDK/Rules 20/30/50混版入房、容量凍結、原成員重連、最後席位競爭、維護既有房開始/結算/切題、不可改票及唯一結算。重用P3 emulator-games job，僅同repo P1 PR執行，checkout完整歷史且無持久憑證。已驗語法及3版本helper匯出，尚未執行新Emulator案例；未改遊戲或Rules，未改公開容量。

## 2026-12-01 · P1-01 首輪 CI 排錯

P1-01 PR #64 首輪集中CI（fb073d4）：Rules 240斷言成功、P3 12/12 jobs成功（36回合1200票；20/30/50 same-uid；30 burst 29/29、3907ms；50 burst49/49、7703ms；0拒絕；皆本機Emulator）。UI host-vote-sync 19/20，test16第182行 expected2 actual1：既有已live receipts與未收到首筆 own-ballot 的重掛時間門檻混用。修正測試明確驗證已live 12秒、未首筆30秒，13秒不重掛、29999ms不重掛、30000ms重掛、server absence可ready但不封存。另加已確認absence的12秒測例。完整host-vote-sync JS adapter舊版19/20、修正21/21；生產 app.js、Rules、index未改。UI後續回歸/刷新案例首輪被跳過，需新SHA原生CI。P0 paired skipped（預定延後）。

## 2026-12-01 · P1-01 集中 CI 候選

P1-01 集中驗收候選：index app.js cache key 更新為 20261201-p1-recovery-1；重用 UI/Rules/P3 既有 public ubuntu 標準 runner，p1/capacity-release 的同 repo PR checkout 固定 head SHA 且不保留憑證；增加 picker guard、20/30/50 same-uid 三 SDK 客戶端及真實 Emulator 已 commit 後人工遺失 ACK 對帳案例；P3 既有 large matrix 與 edges 適配 P1。P0 paired transport/Rules proxy 重量測留待 P1-04 最終量測候選，未將 proxy 當實際帳務。無部署 workflow 或 Firebase 操作；CI 待實際觸發及回執。

## 2026-12-01 · P1-01 刷新恢復第六批

P1-01 第六批：V3 private 本分頁 sessionStorage 在 dispatch 前暫存 room/UID/round/createdAt 的送出標記，無答案內容、不向外上傳；同題刷新後建立 read-only unknown delivery、不呼叫 write，伺服器本人票證實才顯示已送達，缺席不解鎖；換題/截止後清除該題標記。存取被禁時退回原有 server proof/Rules，跨分頁不共用標記；已送出但未提交且永久不送達時，保守鎖定至題終，不能宣告已取消。新增4個 Playwright mock SDK 真正 reload 時序案例，尚未執行瀏覽器。既有 Emulator same-uid 三用戶端案例待本候選重跑；未改Rules或正式環境。

## 2026-12-01 · P1-01 入房有界等待第五批

P1-01 第五批：入房整體60秒本地有界等待（暫定，非取消 SDK）；late gate/transaction/batch/room read 隔離 continuation，寫入已開始或 ACK不明則本頁同房同UID標記，下一次加入只讀本人 server seat及V3 room，非cache/無pending/uid相符才恢復；缺席不重送。正常路徑不額外查本人，既有 Rules/原子 gate 不變。跨分頁／刷新不共用此記憶體標記，仍依固定 UID 及原子規則；待真實多分頁SDK驗收。不以本地逾時判取消；已送出交易可能晚到。

## 2026-12-01 · P1-01 主持結算第四批

P1-01 第四批：主工程獨立重現永久 pending 讀票，autoRevealing 不釋放、第二次操作無效。private 結算本地20秒有界等待，僅隔離舊 continuation、不聲稱取消 RPC；未知結果停止自動重送，主持人工恢復最多2次，同題/同host/同原 reason，先查非cache無pending room，再由既有phase/round transaction保護。晚到 close/read 不得啟動下一階段；晚到 commit 仍可能完成，依 transaction compare-and-set 及 Rules，不以本地 timeout 判定未寫。手動私房開獎不占 global busy；只依 room server snapshot 切題，不以ACK直接改分；正常路徑無額外 proof read。legacy 路徑不變。實際SDK競爭/Browser/CI未驗，20秒為暫定參數。

## 2026-12-01 · P1-01 投票送達對帳第三批

P1-01 第三批：V3 private 作答 unknown/rejected 提供手動查詢本人固定票件（非重新送票）；每次 delivery 最多3次、單一在途、非全域 busy、權限拒絕停止；僅非cache且無pending、uid/round相符的票件確認，缺席不解鎖，遲到ACK/切題隔離保留，V3晚到absence不得覆蓋已確認本人票。無正常作答額外讀取、無Rules/schema變更。永久pending查詢不釋放單一在途，但不阻擋切題；無自動重送、無真實 SDK/瀏覽器/CI 驗收。

## 2026-12-01 · P1-01 入房異常第二批

P1-01 第二批：主工程復現已 commit 後 room read unavailable，以及 transaction/batch unknown ACK；共用讀取 helper 僅對已返回的 transient error 最多再讀2次（250/750ms），permission-denied 不重試；已確認席位但讀取耗盡提示原房恢復；未知寫入先對帳自身 server doc，非cache且無pending才確認存在，不存在或仍未知不在當次重送。原子 gate、固定 UID、競爭 fallback 條件不變。未處理永久 pending RPC 或跨分頁 inflight；未驗真實 SDK/Rules/瀏覽器。

## 2026-12-01 · P1-01 首批隔離修正

P1-01 Codex 唯讀報告已由 owner 貼回；基準 ba30784f，無 Codex commit。主工程獨立 mock 重現慢首筆快照（13s、90s內4次訂閱/0接受/blocked），首批採30s first-server 等待、已確認後 cache stale 保留12s；終端 transient 仍3次有界重試、權限拒絕停止、generation 與 server-only readiness 不變。尚待真實 SDK/瀏覽器及同 SHA CI。入房 ACK/讀回、送票 unknown、主持 pending、刷新時序未修正。

## 2026-12-01 · 正式20人營運發布完成／P1 接續

正式 main ba30784f967658eb27343f5a0a3fc752469b7d09（PR #60）；候選18/18、正式main 5/5。公開資產8/8、兩人六題8/8及最終控制/配額/App Check 為 owner 確認，最終後台原始截圖與實際配額數字待補；不宣告20人滿載或獨立雲端稽核完成。正式維持20，P1 研究與定向驗收見 [P1 容量發布](P1-CAPACITY-RELEASE.md)，30/50各須獨立人工核准。

## 正式實機第二輪結果

7 項設定下票數更新正常，但手機重新整理後重加延遲；正式金鑰已回復 25 項並讀回核實。正式 Rules 暫緩發布。[實機回報與 staging 對照](P25-P32-CLOUD-ACCEPTANCE.md)。

## 2026-11-25 · P2.5／P3-2 雲端驗收

使用者回報桌機、實體手機操作順暢，退出重加正常。正式 Web key 由 25 項縮至 7 項後，正式 Pages 自動瀏覽器取證收到 403，已還原並讀回原有完整 25 項限制。原設定複測亦遭拒絕裝置證明。正式 Rules 發布暫停，警示 #1 保留。[版本、驗收與還原證據](P25-P32-CLOUD-ACCEPTANCE.md)。

## P2.5 · 30 天金鑰使用查核

Secret Scanning #1 唯讀查核完成，警示維持 open。限制提案、共享來源風險與還原程序已提交，待管理者確認後再進入隔離驗證。 [完整查核與修正方案](P25-KEY-REVIEW.md)

## 2026-11-25 · P2.5 供應鏈修正已合併，金鑰警示待審

#26、#24、#22 已依序合併。#23 與當時 main 衝突，以 [#35](https://github.com/hohosora/moqi-party/pull/35) 取代。[#36](https://github.com/hohosora/moqi-party/pull/36) 聯合取代 #25、#27；三個舊 PR 均已關閉，未直接合併。測試端使用 firebase 13.4.0、rules-unit-testing 6.0.0 與 firebase-tools 15.37.0。詳細版本、回歸與剩餘中度公告見[測試紀錄](TEST-LOG.md)。

從 P2 結案版本至 #36，程式差異只在兩個 GitHub Actions 工作流程、package.json 與新增的 npm 鎖定檔。正式前端、計分與 firestore.rules 相同。本次使用 demo 模擬器回歸。Cloud Billing 回報未啟用計費。金鑰用途已核實，但 API 清單超出遊戲直接使用範圍，[警示 #1](https://github.com/hohosora/moqi-party/security/secret-scanning/1) 仍開啟。[下一步與驗收條件](AI-TASKS.md)。

## 2026-11-25 · P2 已結案

驗收版本為 main [e90d8b8](https://github.com/hohosora/moqi-party/commit/e90d8b8e6b905e928b289c890d122564fab5baac)，[正式 Pages 建置與部署成功](https://github.com/hohosora/moqi-party/actions/runs/45561057609)。使用者回報六題同步均達標，重新加入、提前揭曉及最終計分正常。詳見[最終驗收紀錄](TEST-LOG.md#p2-最終驗收)。

第 5 階段唯讀預覽共掃描 12 間房間，候選 0、跳過 0、刪除 0。使用者確認 Cloud Firestore 的 App Check 已強制執行，Authentication 維持監控。

P2.5 待處理 API Key 警示及相依套件更新。P3 待處理投票保密、匿名濫用防護、硬性人數限制及 10–20 人壓測。

## 歷史狀態 · d4a0644（待驗收狀態已由上述結果取代）

2026-11-25 核對 `hohosora/moqi-party` 的 main，基準為 [d4a0644](https://github.com/hohosora/moqi-party/commit/d4a0644e334287d98f2c48e391b0f4151fbaa19e)。

- [PR #31](https://github.com/hohosora/moqi-party/pull/31) 已合併。主持人畫面保留即時監聽，另以有限次數的伺服器票數查詢更新已答人數。手機送出後的實際顯示延遲仍待驗收。
- 此版本的 UI 與計分回歸、Firestore 規則回歸及 Pages 部署均成功。證據與實機驗收條件見 [測試紀錄](TEST-LOG.md)。
- P2 第 5 階段唯讀預覽已完成。共掃描 12 間，人工審核候選 0、跳過 0。見[測試紀錄](TEST-LOG.md)。

既有 [P1 設定紀錄](P1-security-setup.md) 與 [P2 強化及保留政策](P2-security-hardening.md) 提供各階段的背景。
