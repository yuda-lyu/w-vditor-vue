# w-vditor-vue
A wrapper vditor for vue.

![language](https://img.shields.io/badge/language-JavaScript-orange.svg) 
[![language](https://img.shields.io/badge/vue-2.x-brightgreen.svg)](https://github.com/vuejs/vue) 
[![npm version](http://img.shields.io/npm/v/w-vditor-vue.svg?style=flat)](https://npmjs.org/package/w-vditor-vue) 
[![license](https://img.shields.io/npm/l/w-vditor-vue.svg?style=flat)](https://npmjs.org/package/w-vditor-vue) 
[![npm download](https://img.shields.io/npm/dt/w-vditor-vue.svg)](https://npmjs.org/package/w-vditor-vue) 
[![npm download](https://img.shields.io/npm/dm/w-vditor-vue.svg)](https://npmjs.org/package/w-vditor-vue) 
[![jsdelivr download](https://img.shields.io/jsdelivr/npm/hm/w-vditor-vue.svg)](https://www.jsdelivr.com/package/npm/w-vditor-vue)

## 定位
以Vue2封裝vditor之Markdown編輯器元件套件

## 何時用 / 不適用
- 適用:Vue 2 頁面以 `v-model` 綁定 Markdown 字串進行編輯,模式可選所見即所得(預設)、即時渲染或分割預覽(`settings.mode`)
- 適用:於行首或空白字元之後輸入指定觸發字串(`keyHint`)時彈出自訂提示區(slot `content`),以 `funInsert(v)` 插入內容(v 以 HTML 片段插入,不可信資料須先跳脫;分割預覽模式不支援提示區)
- 適用:需隨時切換唯讀(`editable`),例如上傳資料期間鎖定編輯
- 適用:內網部署,以 `settings.cdn` 指向自架之 vditor 資源(見〈For intranet / offline deployment〉)
- 不適用:編輯 HTML 富文本請用 w-quill-vue 或 w-ckeditor-vue
- 不適用:只要把 Markdown 轉成 html 而不需編輯,請用 w-md2html
- 不適用:多人同時共編同一份文件(本元件為單一編輯者之輸入元件,不支援 CRDT 等協作機制)
- 不適用:Vue 3 專案

## API 一覽
<!-- wpt:api:start files=components/WVditorVue.vue -->

| 名稱 | 參數 | 說明 |
| --- | --- | --- |
| WVditorVue | [value], [height], [settings], [settings.mode], [settings.lang], [settings.theme], [settings.cdn], [settings.i18n], [settings.icon], [settings.toolbar], [settings.placeholder], [settings.height], [settings.undoDelay], [settings.hint], [keyHint], [hintTimeDetect], [hintBorderRadius], [hintBackgroundColor], [hintShadow], [hintShadowStyle], [cmpZIndex], [editable] | 基於vditor之markdown編輯器組件，vditor本體與其樣式已打包至dist，故使用時不需再由外部引入vditor之js與css。 事件:input |

<!-- wpt:api:end -->

## Example
To view some examples for more understanding, visit examples:

> **all examples:** [web](https://yuda-lyu.github.io/w-vditor-vue/examples/app.html) [[source code](https://github.com/yuda-lyu/w-vditor-vue/blob/master/docs/examples/app.html)]

## Installation

### Using npm(ES6 module):
```alias
npm i w-vditor-vue
```

### In a browser(UMD module):

Add script for vue.
```alias
<script src="https://cdn.jsdelivr.net/npm/vue@2.x/dist/vue.min.js"></script>
```

Add script for w-vditor-vue, vditor has been bundled into the umd file(css included), only vue is required.
```alias
<script src="https://yuda-lyu.github.io/w-vditor-vue/dist/w-vditor-vue.umd.js"></script>
```

> Note: vditor still downloads its runtime resources(lute, i18n, icons, katex...) from `https://unpkg.com/vditor@[version]` on demand, it can be redirected by `settings.cdn`.

### For intranet / offline deployment

The umd file already contains vditor itself and its css, but vditor loads a few resources at runtime by `<script>`/`<link>` from `options.cdn`(default `https://unpkg.com/vditor@[version]`). To run without internet access, copy `node_modules/vditor/dist` to a folder served by your own site, then point `settings.cdn` to the folder **containing** `dist`:

```alias
<w-vditor-vue
    :settings="{ cdn: '/static/vditor' }"
    v-model="content"
></w-vditor-vue>
```

so that vditor resolves `/static/vditor/dist/js/lute/lute.min.js` and so on.

Resources actually requested(verified by serving them locally with all external requests blocked):

| resource | when | size |
|---|---|---|
| `dist/js/lute/lute.min.js` | always(markdown engine) | 3.7 MB |
| `dist/js/i18n/[lang].js` | always, unless `settings.i18n` is given as an object | 3 KB |
| `dist/js/icons/[icon].js` | always(`settings.icon` default `'ant'`), unless `settings.icon` is given as an empty value(`null`, `undefined`, `''`) | 42 KB |
| `dist/css/content-theme/[theme].css` | always | 20 KB(whole folder) |
| `dist/js/katex/*` | only when the content has `$$...$$` | 1.5 MB |
| `dist/images/emoji/*` | only when image emojis are used | 112 KB |
| `dist/js/{mermaid,echarts,graphviz,abcjs,markmap,flowchart.js,mathjax,...}` | only when the content has the matching code block | 0.03 ~ 6.5 MB each |

The whole `dist` is about 22 MB, most of which belongs to renderers that are never fetched unless the corresponding syntax appears. It is safe to copy only the folders your content needs, plus `js/lute`, `js/i18n`, `js/icons` and `css/`.

Copy the `dist` of the same vditor version as the one bundled in the umd file (see `dependencies.vditor` in `package.json`); `js/lute/lute.min.js` differs between vditor versions and must match.

## 用法
以 `v-model` 綁定 Markdown 字串(取自示範頁 `src/AppValue.vue` 與 `docs/examples/ex-value.html`)。vditor 本體與樣式已打包,不必另外引入;但執行期仍會下載 lute、語系與圖示等資源(預設 unpkg),內網部署見〈For intranet / offline deployment〉。

```vue
<template>
    <w-vditor-vue v-model="content"></w-vditor-vue>
</template>

<script>
import WVditorVue from 'w-vditor-vue'

export default {
    components: { WVditorVue },
    data: function() {
        return {
            content: '# w-vditor-vue\n\n**粗體**、*斜體*',
        }
    },
}
</script>
```

## vditor 4 notes

w-vditor-vue bundles vditor `^4.0.1` (3.x had a preview XSS fixed in 4.0.1: GHSA-x2mx-f527-mxr9). Behaviour changes that matter to users of the component:

- `settings.mode='sv'` (split preview): the editing area is a plain `<textarea>` in vditor 4. Read-only (`editable=false`) still behaves like the native `readonly` (focusable by Tab, scrollable, selectable, not editable); the component sets `readOnly` on the textarea because vditor 4 uses `disabled`, which cannot be focused or selected.
- `keyHint` (the hint area) is **not supported in `sv` mode**: vditor 4 disables hints there. Typing the trigger string is plain text and no hint area is shown. `wysiwyg` and `ir` modes are unchanged.
- The `input` event is still emitted on every change; in `sv` mode it is emitted for every input without debounce, as before.

## Breaking changes

### 晚於 1.0.111

給予型別相符之值且未使用下列各項者,行為不變。

| 對象 | 改前 | 改後 | 使用端該怎麼改 |
|---|---|---|---|
| `settings` 之 `placeholder`、`theme`、`tab`、`i18n`、`debugger`、`rtl`、`typewriterMode`、`minHeight`、`width`、`_lutePath` 給 `null` 或型別不符之值 | 原樣交給 vditor | 視為未給,採預設。有效型別依 vditor 之型別定義:`theme` 為有內容之字串;`placeholder`、`tab`、`_lutePath` 為字串(可為空字串);`i18n` 為物件;`debugger`、`rtl`、`typewriterMode` 為布林值;`minHeight` 為數字;`width` 為數字或字串 | 以 `tab: null` 停用 Tab 鍵插入文字者,改給 `tab: ''`;以 `null`、`0` 關閉布林值之項目者,改給 `false` |
| `settings.toolbar` 內之物件項目(含其下層 `toolbar` 之項目) | vditor 直接使用頁面所給之物件 | vditor 使用其複本,頁面所給之陣列與物件不被改動;項目內之函數與字串沿用 | 建立編輯器後要取得 vditor 所用之項目者,不可再由原物件讀取 |

### 晚於 1.0.110

給予有效值且未使用下列各項者,行為不變。

| 對象 | 改前 | 改後 | 使用端該怎麼改 |
|---|---|---|---|
| `settings.height` | 不生效,高度一律依 `height`(預設 400) | `height` 未給或無效時生效,可給數字或 CSS 高度字串(例如 `'auto'`、`'50vh'`) | 不要採用者,移除 `settings.height` |
| `settings.undoDelay` | 不生效,一律依 `hintTimeDetect`(預設 100) | `hintTimeDetect` 未給或無效時生效 | 不要採用者,移除 `settings.undoDelay`;給 vditor 慣用之 800 者,`input` 事件與提示區會較原本晚出現 |
| `settings.hint.extend` | 不生效 | 自備之提示與 `keyHint` 並存;關鍵字相同時由 `keyHint` 生效 | 不要顯示者,移除該項;要同時使用者,給不同之關鍵字 |
| `settings.hint` 只給部分鍵 | 其餘鍵採 vditor 之預設(`delay` 為 200),提示區不出現 | 其餘鍵採元件之預設(`parse: true`、`delay: 0`),提示區照常出現;`delay` 大於 0 時,提示區等該時間後出現 | 要延後顯示者,明給 `settings.hint.delay` |
| `height` 給字串(例如 `'auto'`) | 原樣成為 CSS 高度 | 只收 0 以上之數字(含數字字串),其餘視為未給 | CSS 高度字串改給 `settings.height` |
| `settings` 各鍵型別不符(例如 `preview: null`、`toolbar: 'bold'`) | 停留在載入圖示或拋出錯誤 | 視為未給,採預設。`settings.icon` 例外:給空值(`null`、`undefined`、`''`)代表不載入圖示檔,供頁面自備圖示者使用 | 無;要使用預設圖示者,不給 `settings.icon` |
| `settings` 給類別實例、陣列或字串 | 展開後使用 | 視為未給 | 改給一般物件(例如 `{ ...obj }`) |
| 提示區之開啟條件 | 只要 vditor 顯示提示即開啟,包括內建表情之 `:` 與觸發字串後另接文字(`/htx`) | 輸入之文字恰為某一 `keyHint` 時才開啟;內建表情與自備之提示維持 vditor 原行為 | 以 `:` 為觸發字串者,改用其他字元(冒號為 vditor 內建表情之關鍵字) |
| `keyHint` 之觸發字串 | 未載明可用之字元 | 可含任意字元,原樣交給 `content` slot | 自行改寫過觸發字串者,改給原字串 |
| `hintShadowStyle` 給空字串、`hintShadow` 給 `null` 或 `0` | 不顯示陰影 | 視為未給,顯示預設陰影 | 不要陰影者給 `:hint-shadow="false"` |
| `hintBorderRadius`、`hintBackgroundColor`、`hintShadowStyle`、`cmpZIndex` 給無效值 | 輸出無效之樣式 | 採各自之預設;數字字串有效。`hintBackgroundColor` 之具名色依 w-component-vue 之色名對照(例如 `'red'` 為 `#f44336`),與 CSS 同名之顏色不同 | 要 CSS 標準色者,`hintBackgroundColor` 給色碼(例如 `'#f00'`) |
| `settings.after`、`settings.focus`、`settings.blur` 拋錯或回傳被拒絕之 Promise | 成為未捕捉之錯誤(`after` 之同步拋錯則以 `console.log` 輸出) | 以 `console.error` 輸出一則 `[w-vditor-vue] settings.after執行失敗` 與該錯誤(其中之憑證已遮罩),不影響編輯器 | 以 `window.onerror`、`unhandledrejection` 收集者,改於自己之函數內處理 |
| `value` 給無法轉為字串之物件或 Symbol | 停留在載入圖示、拋出錯誤或顯示 `Symbol(…)` | 視為空字串 | 無 |
| 唯讀時點擊連結內之圖片 | 所見即所得與即時渲染無反應;分割預覽離開目前頁面 | 與點擊該連結文字相同,由 vditor 另開分頁或呼叫 `settings.link.click` | 無 |

## Documentation
To view documentation or get support, visit [docs](https://yuda-lyu.github.io/w-vditor-vue/module-WVditorVue.html).
