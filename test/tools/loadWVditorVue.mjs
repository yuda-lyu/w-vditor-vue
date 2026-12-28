//輔助工具(非測試檔): 於node載入src/components/WVditorVue.vue之<script>與<template>並以真實之Vue建立實例, 不掛載、不起瀏覽器, 供單元測試驗證計算屬性與方法
//只替換於node無法載入之外部接縫(vditor本體與其css、WIconLoading.vue、buildPopper之popper相依), 元件自身與其餘相依(wsemi、w-component-vue、src/js)為真實程式碼
//- 元件原始碼預設為專案之src/components, 環境變數E2E_SRC_DIR可改指他版供紅燈驗證(同test/tools/e2e-setup.mjs)
//- 臨時檔寫於test/_tmp/<案名>/, 由cleanup刪除
import fs from 'fs'
import path from 'path'
import { fileURLToPath, pathToFileURL } from 'url'
import Vue from 'vue'
import compiler from 'vue-template-compiler' //由w-package-tools帶入


Vue.config.productionTip = false
Vue.config.devtools = false
Vue.config.silent = true //無效值之案會使Vue輸出型別警告, 非受測內容


let projRoot = fileURLToPath(new URL('../../', import.meta.url))
let fdTmpRoot = path.join(projRoot, 'test', '_tmp')


//STUBS, 以替身取代之import(比對整列), 找不到時拋錯以免元件改寫import後靜默失效
let STUBS = [
    { re: /^import Vditor from 'vditor'.*$/m, to: 'let Vditor = class {}' },
    { re: /^import 'vditor\/dist\/index\.css'.*$/m, to: '' },
    { re: /^import WIconLoading from '.*'$/m, to: 'let WIconLoading = {}' },
    { re: /^import BuildPopper from '.*'$/m, to: 'let BuildPopper = class {}' },
]


//loadComponent, 載入元件, 回傳{ comp, cleanup }: comp為含render之元件選項
export async function loadComponent(name) {

    //src
    let fdSrc = process.env.E2E_SRC_DIR ? path.resolve(process.env.E2E_SRC_DIR) : path.join(projRoot, 'src', 'components')
    let src = fs.readFileSync(path.join(fdSrc, 'WVditorVue.vue'), 'utf8').replace(/\r\n/g, '\n')
    let sfc = compiler.parseComponent(src)

    //code
    let code = sfc.script.content
    for (let { re, to } of STUBS) {
        if (!re.test(code)) {
            throw new Error(`元件內找不到符合${re}之import, 輔助工具須隨元件更新`)
        }
        code = code.replace(re, to)
    }
    code = code.replace(/from '(\.\.\/js\/[^']+)'/g, (m, rel) => `from '${pathToFileURL(path.join(fdSrc, rel)).href}'`)

    //寫入test/_tmp/<案名>/(位於套件根之下, 裸名引用可由node_modules解析)
    let fd = path.join(fdTmpRoot, name)
    fs.mkdirSync(fd, { recursive: true })
    let fp = path.join(fd, 'WVditorVue.mjs')
    fs.writeFileSync(fp, code, 'utf8')
    let mod = await import(pathToFileURL(fp).href)

    //render
    let { render, staticRenderFns } = compiler.compileToFunctions(sfc.template.content)

    return {
        comp: { ...mod.default, render, staticRenderFns },
        cleanup: () => {
            fs.rmSync(fd, { recursive: true, force: true, maxRetries: 20, retryDelay: 100 })
        },
    }
}


//createVm, 以propsData建立實例(執行data、created、computed與watch, 不執行mounted)
export function createVm(comp, propsData = {}) {
    let Ctor = Vue.extend(comp)
    return new Ctor({ propsData })
}


//FakeEle, 元素替身: 只提供元件所用之介面, wsemi之isEle判定為元素
export class FakeEle {
    constructor(opt = {}) {
        this.nodeType = 1
        this.tagName = opt.tagName || 'DIV'
        this.style = opt.style || {}
        this.parent = null
        this.attrs = opt.attrs || {}
        this.classes = opt.classes || []
        this.clicked = 0
        for (let c of opt.children || []) {
            c.parent = this
        }
    }

    contains(ele) {
        for (let e = ele; e; e = e.parent) {
            if (e === this) {
                return true
            }
        }
        return false
    }

    //closest, 只支援元件用到之選擇器: 以逗號分隔之.class、tag[attr]、[attr="v"]、.class tag
    closest(sel) {
        for (let e = this; e; e = e.parent) {
            if (sel.split(',').some((s) => e.isMatch(s.trim()))) {
                return e
            }
        }
        return null
    }

    isMatch(s) {
        if (s === '.vditor-preview') {
            return this.classes.includes('vditor-preview')
        }
        if (s === 'a[href]') {
            return this.tagName === 'A' && 'href' in this.attrs
        }
        if (s === '[data-type="a"]') {
            return this.attrs['data-type'] === 'a'
        }
        if (s === '.vditor-toolbar button') {
            return false
        }
        throw new Error(`元素替身不支援選擇器${s}`)
    }

    click() {
        this.clicked++
    }
}
