# 狀態（現況）— w-vditor-vue

本檔只記現況，不寫過程（過程寫入 `sgud/exp/experience.md`；2026-11 各輪之現況紀錄已移至 `sgud/exp/experience_20261229.md`）。規則帳本為藍圖（`sgud/rule/rulebook.md`），與本檔比對即知尚未做到者。

- 套件：以 Vue 2 封裝 vditor 4.0.1 之 Markdown 編輯器組件 `WVditorVue`（`src/components/WVditorVue.vue`；自寫之共用函數於 `src/js/`）。`package.json` 版本 1.0.110。
- 相依：`vditor ^4.0.1`、`w-component-vue ^2.5.125`、`wsemi ^1.9.129`；測試用 `w-package-tools-e2e ^1.0.104`、`w-package-tools ^1.1.46`。vditor 之 LICENSE（`node_modules/vditor/LICENSE`）為 MIT。
- 最近一次驗證：2026-12-29（vv1828）全套 `npm test` 248 passing、0 failing、0 pending。

## 功能與流程

| 功能（流程） | spec（案例數） | 測試檔（passing 數） | 規則帳本條目 | 狀態 |
|---|---|---|---|---|
| 編輯器載入與關閉 | `spec/流程_編輯器載入與關閉.md`（30） | `test/e2e-load.test.mjs`（43） | e2e 映射、R-05、R-07 | 完成；已知落差見該 spec |
| 編輯與回傳 | `spec/流程_編輯與回傳.md`（12） | `test/e2e-editing.test.mjs`（34） | e2e 映射 | 完成；已知落差見該 spec |
| 頁面更新內容 | `spec/流程_頁面更新內容.md`（10） | `test/e2e-parent-update.test.mjs`（25） | e2e 映射 | 完成；已知落差見該 spec |
| 唯讀鎖定 | `spec/流程_唯讀鎖定.md`（15） | `test/e2e-readonly.test.mjs`（35） | e2e 映射、R-02 | 完成；已知落差見該 spec |
| 唯讀時之焦點 | `spec/流程_唯讀時之焦點.md`（8） | `test/e2e-readonly-focus.test.mjs`（22） | e2e 映射、R-02、R-04、R-07 | 完成；已知落差見該 spec |
| 提示區插入（含提示區外層 `state` 屬性） | `spec/流程_提示區插入.md`（15） | `test/e2e-key-hint.test.mjs`（25） | e2e 映射、R-01、R-02、R-06 | 完成；分割預覽不支援提示區；已知落差見該 spec |
| 預覽之媒體連結安全 | `spec/流程_預覽之媒體連結安全.md`（4） | `test/e2e-preview.test.mjs`（4） | e2e 映射、R-03 | 完成 |
| 設定、提示區與使用端函數之計算（不起瀏覽器） | `spec/設計要點與取捨.md` ADR-010、組件 JSDoc | `test/unit-wVditorVue.test.mjs`（35；UV-001～035） | R-05～R-07 | 完成 |
| e2e 靜態站自動換埠（測試設施，非產品功能） | 跨套件規格〈e2e 埠與多套件同跑〉E1～E8、§5 | `test/unit-e2ePorts.test.mjs`（25；EP-001～EP-017） | R-E2E-PORT-01、e2e 映射 C2／C14 | 完成 |

## 2026-12-29 設定無效值、提示區偵測與使用端函數（vv1828；晚於 1.0.110）

- 各 prop 給無效值時採預設；`height`、`hintTimeDetect` 未給時採 `settings.height`、`settings.undoDelay`；`settings` 第一層型別不符之鍵視為未給（R-05）。
- `settings.hint` 與組件預設合併，自備之 `extend` 與 `keyHint` 並存；觸發字串可含任意字元；只有本組件之標記開啟提示區，偵測同時至多一個計時器（R-06）。
- `settings.after`、`focus`、`blur` 拋錯或拒絕時由組件接住並輸出一則錯誤，其中之憑證已遮罩（R-07）。
- 唯讀時點擊連結內之圖片，等同點擊該連結。
- 對使用端之改變見 README〈Breaking changes〉。

## 已知缺口與待辦

- 無 pending 案例；已知落差以各流程 spec〈已知落差〉為準。
- 待裁示：①`editable` 給字串（如 `'false'`）或物件時仍為可編輯，是否改為只收布林（R-05）；②分割預覽唯讀以 Tab 鍵聚焦時捲動位置在文件末端，是否改到開頭（見 `spec/流程_唯讀時之焦點.md`〈已知落差〉）。
- 判為不做：分割預覽自行實作提示區（vditor 4 起停用，見 `spec/流程_提示區插入.md`）。
- 日後 w-component-vue 升版若再改 `buildPopper` 必備鍵或其他以原始碼引用之模組介面，依 R-01 盤點；vditor 升版時依 R-05 盤點指令核對 `settingKinds`。
