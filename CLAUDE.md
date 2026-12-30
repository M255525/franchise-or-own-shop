# franchise-or-own-shop — 加盟或自己開店評估

加盟還是自己開？把加盟金、權利金、保證金、進貨價差攤開，比較兩條路的開辦資金、每月損益與回本期，再逐條檢查加盟合約紅旗（2026-12-02 由 tool-scaffold 建立骨架）

- 純靜態：`index.html`（CSS）＋`data.js`（計算引擎 `window.FOOS`，node 可 require）＋`app.js`（畫面）＋`watermark.js`（`TOOL_WATERMARK` 馬克老師浮水印，列印用）＋`manual.html`＋PWA。
- 本機預覽 port **8927**（`.claude/launch.json` 的 `franchise-or-own-shop`）。visitor-badge `m255525.franchiseorownshop`（手冊 `.manual`）。
- **2026-12-02 已上線** <https://m255525.github.io/franchise-or-own-shop/>（`publish.mjs`：建 repo＋push → 開 Pages → 補 master 部署規則 → workflow_dispatch）。程式牆 `REPO_META`、github-dashboard、AI 工具導航已登記。改版後升 `service-worker.js` 的 `CACHE_NAME` 再 push。

## 規則（`data.js`，改了跑 `node tools/test_engine.mjs`）
- 要回本的錢＝一次性支出 − 保證金（期滿可退）− 週轉金（是手上現金）。每月淨現金＝營業額 ×（1 − 進貨率 − 抽成%）− 固定支出（含**老闆薪水**、系統費、固定權利金／行銷）；不扣折舊。
- 起步期：前 N 月營業額由「第一個月 %」線性爬到 100%（第 N 月還沒到 100%，第 N+1 月才滿）。回本模擬到 240 個月，`payback:null`＝超過 20 年。
- 週轉金不夠：累計營運現金最低點 < −週轉金 → `shortM`、`shortage`。期滿累計＝年限內累計＋保證金退回（假設全退）。
- 付給總部＝加盟金＋訓練＋權利金＋行銷分攤＋系統費（假設付總部）＋進貨價差（進貨成本 × 貴% ÷（100＋貴%））。
- 結論：兩邊期滿累計都 ≤0 → none；差距 < 10%（以兩邊累計與投入的最大值為尺度）→ tie；否則較高者。
- 合約紅旗 19 條 `FLAGS`：`disclose`／`deposit1`（第三點：締約或收不退費用前 10 日提供 7 類資訊）、`review`（第四點：審閱期至少 5 日）、`copy`（第四點：30 日內交付契約）依公平交易委員會〈對於加盟業主經營行為案件之處理原則〉107.8.1 修正發布（2026-12-02 查證 ftc.gov.tw docid=11795）；其餘標「自訂檢查重點」，文字自寫、不是法定要件。
- 範例 3 組全部虛構，**不可出現任何真實加盟品牌名稱**（AI 提示詞也禁止推薦或評論真實品牌）。

## 架構
- localStorage 前綴 `foos.`：`state`、`tab`、`fold`、`fsize`、`warnSeen`、`marquee`。
- 輸入只呼叫 `refresh()`，不重繪表單（焦點才不會跑掉）；欄位 change 時**只有數值真的被修正才重繪**，否則會吃掉使用者的下一次點擊。
- 備份 JSON `app:'franchise-or-own-shop'`。測試掛鉤 `window._tool`。
- 分頁：🧮 兩條路試算（`calcHTML`＋`refresh()` 只重繪 `#result` 與報告）／🚩 合約紅旗（`renderFlags`，按鈕 `data-flag`＋`data-v`）／📋 結論報告（`renderReport`，**列印只印這頁**）／說明。state＝`{input, flags, ai}`，`fix()` 正規化（備份還原也走它）。貼上的合約 `CONTRACT` 只在記憶體。
- 畫風：街角店面——頂端藍白橘遮陽棚條紋、雙岔路標圖示、左「加盟＝制服藍 `--fr`」右「自己開＝陶土橘 `--own`」、奶油點紋底；手機 `.row` 兩欄、有下拉的 `.pair` 欄位佔整列。圖示由 `tools/make_icons.py` 程式自繪（遮陽棚＋路標）。

## AI（BYOK）
- `ai.js`：7 家 `callLLM`＋`geminiModelFix` 複製自 `政府補助認證產生器/shop-opening-checklist/ai.js`（正本改了這裡也要改）。金鑰存 `foos.ai`，只在這台瀏覽器。⚙「🤖 AI 設定」。
- 原則：AI 只做解說與文字，數字與判斷一律由 `data.js` 規則決定；每個 AI 功能都要有「📋 複製提示詞」（沒金鑰也能用）。
- 讀合約：`aiFlagsPrompt` 要 JSON `{flags:[{id,status,quote,note}]}`，`cleanAiFlags` 只收認得的 id、狀態亂寫變 unk、引用截 200 字；結果存 `S.ai` 顯示在各條下方，**不寫進 `S.flags`**（使用者自己按）。沒金鑰可「貼回 AI 回覆」。

## 標準配備
跑馬燈（工作區公告 GAS，滑鼠移入暫停，不可關）、⚙ 常用設定（收合式：資料／顯示／關於本工具）、首訪警語＋頁面入口、`manual.html#creator` 完整版（改 `tools/manual_body.html` 後跑 `python tools/build_manual.py`，創作者區塊從賞鳥地圖範本複製）、PWA、訪客計數器、列印浮水印。

## 測試
- `node tools/test_engine.mjs`：預設值逐項手算（淨現金、損益兩平、起步期、回本月數、付總部）、固定權利金、週轉金不夠、都虧、ym 格式、正規化、紅旗摘要與問題清單、AI 回覆清理、範例、2000 組亂數（共 8050 項）。
- `python tools/e2e_foos.py [截圖資料夾]`（Playwright，自己在 port 8937 起伺服器）：標準配備（警語、跑馬燈、收合設定、關於本工具、大字、備份還原、SW、manifest、手冊創作者、列印浮水印、390px）＋主功能。

## AI 備援
**AI 備援共用檔 `ai-backup.js`**（2026-12-30 加，正本在 `小工具/tool-scaffold/template/`，改正本後跑 `node ai-backup-sync.mjs --write`，不要直接改這份）：攔截送往 6 家 AI 官方網址的請求——停用的舊模型名稱自動換新、額度用完／忙碌／下架時換同一家其他模型（Gemini 都有免費額度的全試，其他家只往更便宜的換）、失敗時丟出中文原因與處理方法；要在其他程式之前載入。
