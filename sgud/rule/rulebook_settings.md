# 規則帳本：設定、提示區與使用端函數（w-vditor-vue）

本檔為 `sgud/rule/rulebook.md` 之分冊，收 R-05～R-07（2026-12-29 vv1828 新增）。設計理由見 `spec/設計要點與取捨.md` ADR-010，對使用端之改變見 README〈Breaking changes〉。

## R-05 props 與 settings 之無效值一律視為未給

- **規則**（依跨套件規格「輸入參數之檢測機制」〈前端元件之 props(Vue)〉：無效者視同未給、不發警告、不回寫）：
  1. 各 prop 於 computed 內取有效值，模板與方法只用 computed，不直接用 prop；數值用 `numOr`，整數用 `iseint`，不用 `parseFloat`、`isNumber`。
  2. 專用 prop 與 `settings` 之同義鍵並存者（`height`、`hintTimeDetect`）：prop 有效時採 prop，否則採 `settings` 之對應鍵，皆無效才用預設；故該 prop 宣告預設為 `null`，實際預設寫於 computed、JSDoc 與 README。
  3. `settings` 只收一般物件。第一層各鍵之型別由 `src/js/settingKinds.mjs` 一處列出，依所釘選之 vditor 版本之 `dist/types/index.d.ts` 之 `IOptions` 列全部之鍵（`height`、`undoDelay` 由 computed 判定、`input` 由元件接管，三者不列），型別不符（含 `null`）者視為未給，不另寫判斷；定義以外之鍵原樣交給 vditor。`icon` 給空值於 vditor 代表不載入圖示，為刻意之例外。值之型別正確而內容不合法者（`mode`、`lang` 之未知字串）不在此列，仍停留於載入圖示。
  4. 只有 `settings.hint` 與元件預設合併到第二層；其他巢狀設定整組取代，第二層以下不檢查。
  5. 不改動使用端給予之物件與陣列：vditor 會就地改寫收到之設定物件，並往 `hint.extend` 推入項目，並改寫工具列物件項目之 `toolbar` 與 `level`，故交給 vditor 者一律為新物件；工具列由 `copyToolbar` 複製陣列與各物件項目（含下層），函數與字串沿用，類別實例之項目保留原型。`customRenders` 不被 vditor 改寫，不複製。
- **站點全集與判準**（2026-12-29）：

| prop 或鍵 | 有效 | 無效時 | 站點（computed） |
|---|---|---|---|
| `value` | 任何可轉為字串者；`null`、`undefined` 為空字串 | 無法轉為字串者、Symbol 為空字串 | `toMarkdown`（`loadValue`、`isEcho` 皆經此） |
| `height` | 0 以上之有限數字、數字字串 | `settings.height`，再無則 400 | `useHeight` |
| `settings.height` | 同上，另收瀏覽器認可之 CSS 高度字串 | 400 | `useHeight` |
| `settings` | 一般物件 | `{}` | `userSettings` |
| `settings` 第一層其餘各鍵 | 依 `src/js/settingKinds.mjs` 之表：物件、陣列、有內容之字串（`cdn`、`lang`、`mode`、`theme`）、字串（`placeholder`、`tab`、`value`、`_lutePath`）、布林值、數字（`minHeight`，數字字串無效）、數字或字串（`width`）、函數 | 採元件或 vditor 之預設；`icon` 給空值除外 | `useSettings`（經 `pickSettings`） |
| `keyHint` | 非空字串，或陣列內之非空字串（去重） | 不啟用提示區 | `keyHints` |
| `hintTimeDetect`、`settings.undoDelay` | 0～2147483647 | 依序退用，再無則 100 | `useUndoDelay` |
| `settings.hint.delay` | 0～2147483647 | 0 | `mergeHint` |
| `hintBorderRadius` | 0 以上之有限數字、數字字串 | 4 | `useHintBorderRadius` |
| `hintBackgroundColor` | 非空白字串（不檢查 CSS 語法）；具名色依 w-component-vue 之色名對照，與 CSS 同名之顏色不同（刻意維持，JSDoc 與 README 載明） | `#fff` | `useHintBackgroundColor` |
| `hintShadow` | 只有 `false` 關閉 | 顯示 | `useHintShadow` |
| `hintShadowStyle` | 非空白字串，取第一個分號以前 | 預設陰影 | `useHintShadow` |
| `cmpZIndex` | 整數（含負數、數字字串） | 3000 | `useCmpZIndex` |
| `editable` | 依真假值：`false`、`null`、`0`、`NaN` 為唯讀，其餘為可編輯（`''` 由 Vue 轉為 `true`，同模板只寫屬性名） | 刻意不套本規則（未給時為 `true`） | `editable` 直接取用 |

  `editable` 不套之理由：`null`、`0`、`NaN` 若比照其他 prop 取宣告預設，會由唯讀變為可編輯而放寬權限；`'false'` 等字串與物件仍為可編輯，是否改為只收布林待裁示。
- **盤點指令**（可重跑，於 `src/components/WVditorVue.vue`）：
  1. Grep `vo\.(height|hintTimeDetect|hintBorderRadius|hintBackgroundColor|hintShadow|hintShadowStyle|cmpZIndex|keyHint|settings)\b` → 每處皆在上表之 computed 內。
  2. Grep `parseFloat|isNumber|Number\(` → 0。
  3. vditor 之第一層鍵：跑 `unit-wVditorVue` 之 UV-037（以型別表對 `node_modules/vditor/dist/types/index.d.ts` 之 `IOptions`，缺鍵、多鍵、型別不同皆紅）；vditor 升版後轉紅者，補或改 `settingKinds`。
  4. vditor 改寫設定之站點：Grep `\.(toolbar|level)\s*=[^=]` 於 `node_modules/vditor/src/ts` → 4 處，其中改寫項目者 2 處（`util/Options.ts` 之 `mergeToolbar`、`toolbar/index.ts`）；新版多出改寫使用端物件之處者，於 `pickSettings` 複製該層。
- **對應測試**：`test/unit-wVditorVue.test.mjs` UV-001～010、UV-021～024、UV-029、UV-030、UV-034、UV-036～038；`test/e2e-load.test.mjs` E2E-029～032。

## R-06 提示區只由本元件之標記開啟，偵測同時至多一個計時器

- **規則**：
  1. `keyHint` 之標記只由 `genHintMark` 產生，觸發字串經 `htmlEncode(…, { onlySymbols: true })` 寫入屬性，由 `getUseHint` 取回；其他地方不以字串組 html。
  2. 標記只在輸入恰為某一觸發字串時交給 vditor（`hint` 函數回空陣列即不顯示）。
  3. 開啟提示區之條件：vditor 之提示元素顯示中、其內有本元件之標記、標記之觸發字串正是游標前之文字（`isHintTyped`）。內建表情與 `settings.hint.extend` 自備之提示不開啟提示區，也不使編輯區失焦。
  4. 偵測只於游標前為觸發字串時啟動；計時器只存於 `vo.hintTimer`，啟動前先 `stopDetectHint`；提示延遲加 5 秒（至多 60 秒）期滿、唯讀、銷毀時停止，皆不輸出。
  5. 註冊與偵測用同一份 `keyHints`（建立編輯器時之快照）。
- **盤點指令**（可重跑）：Grep `html:` 於 `src/components/WVditorVue.vue` → 註解外只有 `genHintMark` 1 處；Grep `setInterval` → 2 處（`removeExportPdf`，以 `stage` 為 `destroyed` 停止；`detectAndShowHint`）；Grep `evShow\('popup'` → 1 處。
- **上游依據**（vditor 4.0.1 `src/ts/hint/index.ts`）：`getKey` 取最靠近游標之關鍵字，其後文字須少於 32 字且無頭尾空白，其前須為行首或空白；同一關鍵字有多項時逐項執行，後註冊者之結果留下。vditor 升版時須重讀。
- **測試陷阱**：`.vditor-hint` 類別同時用於工具列之下拉面板，測試選提示清單須限可見者（`.vditor-hint button:visible`）；元件以 `[class="vditor-hint"]` 完全相等取提示元素。
- **對應測試**：`test/e2e-key-hint.test.mjs` E2E-007（開啟時焦點不在編輯區）、E2E-010～015；`test/unit-wVditorVue.test.mjs` UV-008～020。

## R-07 元件自己呼叫之使用端函數一律經 `callUserFun`

- **規則**：元件呼叫使用端給予之函數時，同步拋錯與所回傳 Promise 之拒絕都接住，以 `console.error` 輸出一則固定字樣（`[w-vditor-vue] settings.after執行失敗`）與該錯誤，後續步驟照常執行；錯誤輸出前經 wsemi `maskDiagErr` 遮罩憑證（跨套件規格〈診斷輸出與遮罩〉D3），不含憑證者為原物件。由 vditor 直接呼叫者（`select`、`keydown`、`esc`、`ctrlEnter`、`hint.extend` 之 `hint`、`link.click` 等）不包裝，維持 vditor 原行為。
- **站點全集**（2026-12-29）：`settings.after`（`onEditorReady`）、`settings.focus` 與 `settings.blur`（`useSettings` 內包裝，可編輯時由 vditor 呼叫、唯讀時由 `guardLock` 代為呼叫）。
- **盤點指令**（可重跑）：Grep `callUserFun\(` 於 `src/components/WVditorVue.vue` → 2 處；Grep `\.call\(opt` → 1 處（`guardLock`，其函數已由 `useSettings` 包裝）。
- **對應測試**：`test/unit-wVditorVue.test.mjs` UV-025～028、UV-033、UV-035；`test/e2e-load.test.mjs` E2E-028。

## 改動範圍與必跑之測試

| 改動 | 必跑 |
|---|---|
| `src/js/callUserFun.mjs` | `unit-wVditorVue`、`e2e-load`、`e2e-readonly-focus` |
| `src/js/settingKinds.mjs`、`pickSettings`、`copyToolbar`、`mergeHint`、各 `use*` computed | `unit-wVditorVue`、`e2e-load`、`e2e-key-hint` |
| `keyHints`、`genHintMark`、`isHintTyped`、`detectAndShowHint` | `unit-wVditorVue`、`e2e-key-hint` |
| `getImageLink`、`guardLock` 之點擊處置 | `unit-wVditorVue`、`e2e-readonly`、`e2e-readonly-focus` |

變異檢查以 `unit-wVditorVue` 為對象：以真實之 Vue 建立實例而不掛載，vditor 以替身取代（`test/tools/loadWVditorVue.mjs`），全檔數秒，可逐一變異；真瀏覽器之行為仍由 `e2e-*` 驗證。
