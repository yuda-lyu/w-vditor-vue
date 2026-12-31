//unit-wVditorVue: 元件WVditorVue之計算屬性與方法, 及src/js/callUserFun.mjs(規格: spec/設計要點與取捨.md ADR-010, spec/流程_提示區插入.md, spec/流程_編輯器載入與關閉.md E2E-028～030, 元件JSDoc)
//以真實之Vue建立實例而不掛載, vditor以替身取代(test/tools/loadWVditorVue.mjs); 真瀏覽器內之行為由e2e-*.test.mjs驗證
import assert from 'assert/strict'
import fs from 'fs'
import path from 'path'
import { mock } from 'node:test'
import { fileURLToPath } from 'url'
import Vue from 'vue'
import htmlDecode from 'wsemi/src/htmlDecode.mjs'
import settingKinds from '../src/js/settingKinds.mjs'
import { loadComponent, createVm, FakeEle } from './tools/loadWVditorVue.mjs'


let DEF_SHADOW = '0 5px 5px -3px rgba(0,0,0,.2), 0 8px 10px 1px rgba(0,0,0,.14), 0 3px 14px 2px rgba(0,0,0,.12)'
let NAME_TMP = `unit-wVditorVue-${process.pid}`


//Cls, 類別實例之代表
class Cls {
    constructor() {
        this.mode = 'ir'
    }
}


//noProto, 無原型之物件(無法轉為字串)
let noProto = (o = {}) => Object.assign(Object.create(null), o)


//show, 案名與失敗訊息用之文字
let show = (v) => {
    if (typeof v === 'string') {
        return JSON.stringify(v)
    }
    if (typeof v === 'object' && v !== null) {
        return Object.prototype.toString.call(v) + Object.keys(v).join(',')
    }
    return String(v)
}


describe('unit-wVditorVue：元件之設定、提示區與唯讀', function() {

    let comp = null
    let cleanup = null
    let vms = []
    let errs = []
    let fErrOri = null
    let hadCSS = 'CSS' in globalThis
    let cssOri = globalThis.CSS

    //mk, 建立實例並登記, 案後銷毀
    let mk = (props) => {
        let vm = createVm(comp, props)
        vms.push(vm)
        return vm
    }

    //mkEditor, vditor實例替身, 只含元件所用之介面
    let mkEditor = (opt = {}) => {
        let ele = opt.ele || new FakeEle()
        let ed = {
            mode: 'wysiwyg',
            value: '',
            sets: [],
            blurs: 0,
            destroys: 0,
            vditor: { options: opt.options || {}, wysiwyg: { element: ele }, ir: { element: ele }, sv: { element: ele } },
            getCurrentMode: () => ed.mode,
            getValue: () => ed.value,
            setValue: (v, clearStack) => {
                ed.sets.push({ v, clearStack })
                ed.value = v
            },
            blur: () => {
                ed.blurs++
            },
            destroy: () => {
                ed.destroys++
            },
        }
        return ed
    }

    //mkReady, 已就緒之實例: 編輯器與提示元素皆為替身, typed為游標前之文字, mark為提示元素內之標記(null為無標記)
    let mkReady = (props) => {
        let vm = mk(props)
        vm.contentEditor = mkEditor()
        vm.stage = 'ready'
        let env = { typed: '', mark: null, polls: 0, shows: [], display: 'block', hasTrigger: true }
        vm.getHintRange = () => {
            if (env.typed === null) {
                return null
            }
            return { startContainer: { textContent: `${env.typed}其後文字` }, startOffset: env.typed.length }
        }
        vm.funGetDivTrigger = () => {
            env.polls++
            if (!env.hasTrigger) {
                return null
            }
            let ele = new FakeEle({ style: { display: env.display } })
            ele.querySelector = (sel) => {
                assert.equal(sel, 'div[name="tar"]')
                return env.mark === null ? null : { getAttribute: (k) => (k === 'tpht' ? env.mark : null) }
            }
            return ele
        }
        vm.evShow = (...args) => {
            env.shows.push(args)
        }
        return { vm, env }
    }

    before(async function() {
        let r = await loadComponent(NAME_TMP)
        comp = r.comp
        cleanup = r.cleanup
    })

    after(function() {
        cleanup()
        assert.equal(fs.existsSync(path.join(path.dirname(fileURLToPath(import.meta.url)), '_tmp', NAME_TMP)), false)
    })

    beforeEach(function() {
        errs = []
        fErrOri = console.error
        console.error = (...args) => {
            errs.push(args)
        }
        globalThis.CSS = {
            supports: (k, v) => k === 'height' && ['auto', '50vh', 'calc(100% - 10px)'].includes(v),
        }
        mock.timers.enable({ apis: ['setInterval'] })
    })

    afterEach(function() {
        for (let vm of vms) {
            vm.$destroy()
        }
        vms = []
        mock.timers.reset()
        console.error = fErrOri
        if (hadCSS) {
            globalThis.CSS = cssOri
        }
        else {
            delete globalThis.CSS
        }
    })

    describe('高度與回傳間隔', function() {

        //JSDoc height: 0以上之數字(含數字字串), 未給或無效時採用settings.height, 兩者皆無則400
        let heights = [
            [undefined, undefined, 400],
            [300, undefined, 300],
            [300, 200, 300],
            [0, 200, 0],
            ['500', 200, 500],
            [undefined, 200, 200],
            [undefined, '200', 200],
            [undefined, 0, 0],
            [undefined, 'auto', 'auto'],
            [undefined, '50vh', '50vh'],
            [undefined, 'calc(100% - 10px)', 'calc(100% - 10px)'],
            [null, 200, 200],
        ]
        for (let bad of [null, '', '   ', NaN, Infinity, -1, -5, '-5', 'abc', true, {}, [], () => 1]) {
            heights.push([bad, 200, 200])
            heights.push([undefined, bad, 400])
            heights.push([bad, bad, 400])
        }

        it('UV-001 height有效時採之，否則依序採settings.height與400', function() {
            for (let [height, sh, want] of heights) {
                let vm = mk({ height, settings: { height: sh } })
                assert.equal(vm.useSettings.height, want, `height=${show(height)}, settings.height=${show(sh)}`)
            }
            assert.equal(mk({ height: 'auto' }).useSettings.height, 400) //height只收數字
            assert.equal(mk().useSettings.height, 400)
        })

        //JSDoc hintTimeDetect: 0至2147483647, 未給或無效時採用settings.undoDelay, 兩者皆無則100
        let delays = [
            [undefined, undefined, 100],
            [600, undefined, 600],
            [600, 1500, 600],
            [0, 1500, 0],
            ['250', 1500, 250],
            [2147483647, 1500, 2147483647],
            [2147483648, 1500, 1500],
            [undefined, 1500, 1500],
            [undefined, '1500', 1500],
            [undefined, 0, 0],
            [undefined, 2147483648, 100],
        ]
        for (let bad of [null, '', '   ', NaN, Infinity, -5, 'abc', true, {}, []]) {
            delays.push([bad, 1500, 1500])
            delays.push([undefined, bad, 100])
        }

        it('UV-002 hintTimeDetect有效時採之，否則依序採settings.undoDelay與100', function() {
            for (let [hintTimeDetect, undoDelay, want] of delays) {
                let vm = mk({ hintTimeDetect, settings: { undoDelay } })
                assert.equal(vm.useSettings.undoDelay, want, `hintTimeDetect=${show(hintTimeDetect)}, settings.undoDelay=${show(undoDelay)}`)
            }
            assert.equal(mk().useSettings.undoDelay, 100)
        })

    })

    describe('設定物件之型別', function() {

        let OBJS = ['cache', 'classes', 'comment', 'counter', 'fullscreen', 'image', 'link', 'outline', 'preview', 'resize', 'toolbarConfig', 'upload']
        let FUNS = ['after', 'ctrlEnter', 'customWysiwygMobileToolbar', 'customWysiwygToolbar', 'esc', 'keydown', 'select', 'unSelect']

        //isDefault, 該鍵是否為組件預設(組件無預設者為不存在)
        let checkDefault = (st, k, msg) => {
            let d = mk().useSettings
            assert.equal(k in st, k in d, msg)
            assert.deepEqual(st[k], d[k], msg)
        }

        it('UV-003 settings非一般物件時視為未給', function() {
            for (let settings of [undefined, null, '', 'ab', 5, true, NaN, [], [{ mode: 'ir' }], new Cls(), new Date(0), new Map(), () => {}]) {
                let st = mk({ settings }).useSettings
                assert.deepEqual(Object.keys(st), Object.keys(mk().useSettings), show(settings))
                assert.equal(st.mode, 'wysiwyg', show(settings))
            }
            assert.deepEqual(mk().settings, {})
            assert.equal(mk({ settings: noProto({ mode: 'ir' }) }).useSettings.mode, 'ir')
        })

        it('UV-004 物件類之鍵只收物件', function() {
            for (let k of OBJS) {
                for (let bad of [null, undefined, 5, 'x', '', true, [], () => {}]) {
                    checkDefault(mk({ settings: { [k]: bad } }).useSettings, k, `${k}=${show(bad)}`)
                }
                assert.deepEqual(mk({ settings: { [k]: { a: 1 } } }).useSettings[k], { a: 1 }, k) //整組取代, 不與組件預設合併
                assert.deepEqual(mk({ settings: { [k]: noProto({ a: 1 }) } }).useSettings[k], { a: 1 }, k)
            }
        })

        it('UV-005 陣列、文字、函數類之鍵只收該型別', function() {
            for (let k of ['toolbar', 'customRenders']) {
                for (let bad of [null, undefined, 5, 'bold', {}, true]) {
                    checkDefault(mk({ settings: { [k]: bad } }).useSettings, k, `${k}=${show(bad)}`)
                }
                assert.deepEqual(mk({ settings: { [k]: [] } }).useSettings[k], [], k)
            }
            for (let k of ['mode', 'lang', 'cdn']) {
                for (let bad of [null, undefined, '', 5, {}, [], true]) {
                    checkDefault(mk({ settings: { [k]: bad } }).useSettings, k, `${k}=${show(bad)}`)
                }
                assert.equal(mk({ settings: { [k]: 'ir' } }).useSettings[k], 'ir', k) //內容不檢查
            }
            for (let bad of [null, undefined, 5, {}, []]) {
                checkDefault(mk({ settings: { value: bad } }).useSettings, 'value', `value=${show(bad)}`)
            }
            assert.equal(mk({ settings: { value: '' } }).useSettings.value, '')
            for (let k of [...FUNS, 'focus', 'blur']) {
                for (let bad of [null, undefined, 5, 'x', {}, true]) {
                    checkDefault(mk({ settings: { [k]: bad } }).useSettings, k, `${k}=${show(bad)}`)
                }
            }
            for (let k of FUNS) {
                let f = () => {}
                assert.equal(mk({ settings: { [k]: f } }).useSettings[k], f, k) //原樣交給vditor
            }
        })

        it('UV-006 icon給空值代表不載入圖示，只略去非文字之值', function() {
            for (let v of [undefined, null, '', 'ant', 'material']) {
                let st = mk({ settings: { icon: v } }).useSettings
                assert.equal('icon' in st, true, show(v))
                assert.equal(st.icon, v, show(v))
            }
            for (let bad of [5, true, {}, []]) {
                assert.equal('icon' in mk({ settings: { icon: bad } }).useSettings, false, show(bad))
            }
        })

        it('UV-007 型別定義以外之鍵原樣交給編輯器，且不改動使用端之物件', function() {
            let extend = [{ key: '#', hint: async () => [] }]
            let other = { a: 1 }
            let settings = { placeholder: '請輸入', theme: 'dark', mode: null, hint: { extend }, height: 'abc', undoDelay: 1500, other, otherNull: null, otherNum: 5 }
            let st = mk({ settings, keyHint: '/ht' }).useSettings
            assert.equal(st.placeholder, '請輸入')
            assert.equal(st.theme, 'dark')
            assert.ok(st.other === other, '同一物件')
            assert.equal(st.otherNull, null)
            assert.equal(st.otherNum, 5)
            assert.deepEqual(Object.keys(settings), ['placeholder', 'theme', 'mode', 'hint', 'height', 'undoDelay', 'other', 'otherNull', 'otherNum'])
            assert.equal(settings.mode, null)
            assert.deepEqual(Object.keys(settings.hint), ['extend'])
            assert.ok(settings.hint.extend === extend, '仍為同一陣列')
            assert.equal(extend.length, 1)
        })

        //samples, 各型別之有效值與無效值; undefined、null於各型別皆為無效(icon除外)
        let samples = {
            obj: { goods: [{ a: 1 }, {}], bads: [undefined, null, 5, 'x', '', true, [], () => {}] },
            arr: { goods: [[], ['a']], bads: [undefined, null, 5, 'bold', '', true, {}, () => {}] },
            estr: { goods: ['ab'], bads: [undefined, null, '', 5, true, {}, []] },
            str: { goods: ['ab', ''], bads: [undefined, null, 5, true, {}, []] },
            bol: { goods: [true, false], bads: [undefined, null, 0, 1, '', 'true', {}, []] },
            num: { goods: [200, 0], bads: [undefined, null, NaN, Infinity, '200', '', true, {}, []] },
            size: { goods: [200, 0, '50%', ''], bads: [undefined, null, NaN, Infinity, true, {}, []] },
            fun: { goods: [() => {}], bads: [undefined, null, 5, 'x', '', true, {}, []] },
            icon: { goods: ['ant', 'material', '', null, undefined], bads: [5, true, {}, []] },
        }

        //JSDoc settings: 第一層各鍵依vditor之型別定義判定, 型別不符者(含null)視為未給而採預設
        it('UV-036 第一層各鍵型別不符時採預設，相符時採使用端之值(依型別表逐鍵)', function() {
            let n = 0
            for (let { type, keys } of settingKinds) {
                for (let k of keys) {
                    for (let bad of samples[type].bads) {
                        checkDefault(mk({ settings: { [k]: bad } }).useSettings, k, `${k}=${show(bad)}`)
                        n++
                    }
                    for (let good of samples[type].goods) {
                        let v = mk({ settings: { [k]: good } }).useSettings[k]
                        if (k === 'focus' || k === 'blur') {
                            assert.equal(typeof v, 'function', k) //由組件包裝, 見UV-028
                        }
                        else if (k === 'hint') {
                            assert.equal(v.a, good.a, k) //與組件預設合併, 見UV-008
                        }
                        else {
                            assert.deepEqual(v, good, `${k}=${show(good)}`)
                        }
                        n++
                    }
                }
            }
            assert.ok(n > 300, String(n))
        })

        //型別表與所安裝之vditor型別定義一致: 逐鍵比對鍵名與型別, 其餘3鍵由組件另行判定(useHeight、useUndoDelay)或接管(input)
        it('UV-037 型別表涵蓋編輯器型別定義之第一層全部鍵', function() {
            let fp = fileURLToPath(new URL('../node_modules/vditor/dist/types/index.d.ts', import.meta.url))
            let lines = fs.readFileSync(fp, 'utf8').split(/\r?\n/)
            let i = lines.indexOf('interface IOptions {')
            assert.ok(i >= 0)
            let kinds = {}
            for (i++; lines[i] !== '}'; i++) {
                let m = lines[i].match(/^ {4}(\w+)\?(:|\()\s*(.*)$/)
                if (!m) {
                    continue
                }
                let [, k, sep, t] = m
                if (sep === '(') {
                    kinds[k] = 'fun'
                }
                else if (/^(number \| string);/.test(t)) {
                    kinds[k] = 'size'
                }
                else if (/^(boolean|number|string);/.test(t)) {
                    kinds[k] = { boolean: 'bol', number: 'num', string: 'str' }[t.slice(0, -1)]
                }
                else if (/^("|\(keyof )/.test(t)) {
                    kinds[k] = 'estr' //限定之文字
                }
                else if (/^Array</.test(t)) {
                    kinds[k] = 'arr'
                }
                else if (/^I\w+;/.test(t)) {
                    kinds[k] = 'obj'
                }
                else {
                    assert.equal(t, '{', k)
                    let j = i + 1
                    while (!/^ {4}\}/.test(lines[j])) {
                        j++
                    }
                    kinds[k] = lines[j].startsWith('    }[]') ? 'arr' : 'obj'
                }
            }
            for (let k of ['height', 'input', 'undoDelay']) {
                assert.ok(k in kinds, k)
                delete kinds[k]
            }
            assert.ok(kinds.cdn === 'str' && kinds.icon === 'estr')
            kinds.cdn = 'estr' //空字串非有效之位置
            kinds.icon = 'icon' //空值代表不載入圖示
            let got = {}
            for (let { type, keys } of settingKinds) {
                for (let k of keys) {
                    assert.equal(k in got, false, k)
                    got[k] = type
                }
            }
            assert.deepEqual(got, kinds)
        })

        //mergeBar, 比照vditor對收到之工具列之改寫: 物件項目之toolbar換為新陣列、下層物件項目寫入level(vditor/src/ts/util/Options.ts之mergeToolbar、vditor/src/ts/toolbar/index.ts)
        let mergeBar = (items) => {
            for (let v of items) {
                if (typeof v === 'object' && v !== null && Array.isArray(v.toolbar)) {
                    mergeBar(v.toolbar)
                    v.toolbar = v.toolbar.map((s) => (typeof s === 'string' ? { name: s } : s))
                    for (let s of v.toolbar) {
                        s.level = 2
                    }
                }
            }
        }

        //JSDoc settings: 給予之物件與陣列(含settings.toolbar內之自訂項目)不會被改動
        it('UV-038 工具列之自訂項目以複本交給編輯器，函數與文字沿用', function() {
            let click = () => {}
            class Item {
                constructor() {
                    this.name = 'own3'
                }

                click() {
                    return this.name
                }
            }
            let sub = { name: 'own2', icon: '<svg></svg>', click }
            let bar = ['both', sub]
            let item = { name: 'own1', icon: '<svg></svg>', toolbar: bar }
            let inst = new Item()
            let toolbar = ['bold', item, inst, null, 5]
            let st = mk({ settings: { toolbar } }).useSettings
            assert.ok(st.toolbar !== toolbar && st.toolbar[1] !== item && st.toolbar[1].toolbar !== bar && st.toolbar[1].toolbar[1] !== sub, '各層皆為複本')
            assert.deepEqual(st.toolbar[1], item)
            assert.ok(st.toolbar[1].toolbar[1].click === click, '函數沿用')
            assert.deepEqual([st.toolbar[0], st.toolbar[3], st.toolbar[4], st.toolbar.length], ['bold', null, 5, 5])
            assert.ok(st.toolbar[2] !== inst && st.toolbar[2].click() === 'own3', '類別實例之方法仍可呼叫')
            assert.equal('toolbar' in st.toolbar[2], false)
            mergeBar(st.toolbar)
            assert.equal(st.toolbar[1].toolbar[1].level, 2) //對照: 交給編輯器者已被改寫
            assert.ok(toolbar[1] === item && item.toolbar === bar && bar[1] === sub, '使用端者仍為同一參照')
            assert.deepEqual(toolbar.length, 5)
            assert.deepEqual(item, { name: 'own1', icon: '<svg></svg>', toolbar: ['both', { name: 'own2', icon: '<svg></svg>', click }] })
            assert.equal('toolbar' in mk({ settings: { toolbar: 'bold' } }).userSettings, false)
        })

    })

    describe('提示之設定', function() {

        it('UV-008 settings.hint與組件預設合併，型別不符之鍵採預設', function() {
            let pick = (hint) => {
                let h = mk({ settings: { hint } }).useSettings.hint
                return [h.parse, h.delay, h.extend.length]
            }
            assert.deepEqual(pick(undefined), [true, 0, 0])
            for (let bad of [null, 5, 'x', []]) {
                assert.deepEqual(pick(bad), [true, 0, 0], show(bad))
            }
            assert.deepEqual(pick({}), [true, 0, 0])
            assert.deepEqual(pick({ parse: false }), [false, 0, 0])
            assert.deepEqual(pick({ parse: null }), [true, 0, 0])
            assert.deepEqual(pick({ delay: 500 }), [true, 500, 0])
            assert.deepEqual(pick({ delay: '500' }), [true, 500, 0])
            for (let bad of [null, -1, NaN, 2147483648, 'abc']) {
                assert.deepEqual(pick({ delay: bad }), [true, 0, 0], show(bad))
            }
            let emoji = { a: 'A' }
            assert.deepEqual(mk({ settings: { hint: { emoji } } }).useSettings.hint.emoji, emoji)
            for (let bad of [null, undefined, 5, []]) {
                assert.equal('emoji' in mk({ settings: { hint: { emoji: bad } } }).useSettings.hint, false, show(bad))
            }
            assert.equal(mk({ settings: { hint: { emojiPath: '/e' } } }).useSettings.hint.emojiPath, '/e')
        })

        it('UV-009 自備提示在前、keyHint在後，不完整之項目略去', function() {
            let a = { key: '#', hint: async () => [] }
            let b = { key: '/ht', hint: async () => [] }
            let extend = [null, a, 5, { key: '', hint: () => {} }, { key: 5, hint: () => {} }, { key: '$' }, b]
            let vm = mk({ keyHint: ['/ht', '/kw'], settings: { hint: { extend } } })
            let r = vm.useSettings.hint.extend
            assert.deepEqual(r.map((v) => v.key), ['#', '/ht', '/ht', '/kw'])
            assert.ok(r[0] === a && r[1] === b, '自備項目原樣交給編輯器')
            assert.ok(r[2] !== b, '同關鍵字時keyHint所產生者後註冊')
            assert.ok(r !== extend, '為新陣列')
            for (let bad of [null, 5, 'x', {}]) {
                assert.deepEqual(mk({ keyHint: '/ht', settings: { hint: { extend: bad } } }).useSettings.hint.extend.map((v) => v.key), ['/ht'], show(bad))
            }
        })

        it('UV-010 keyHint只取非空字串並去除重複', function() {
            let cases = [
                [undefined, []],
                ['', []],
                ['/ht', ['/ht']],
                ['   ', ['   ']],
                [[], []],
                [['/ht', '/kw'], ['/ht', '/kw']],
                [['/ht', null, 1, '', {}, '/ht', '@'], ['/ht', '@']],
            ]
            for (let bad of [null, 5, NaN, true, {}, { length: 1, 0: '/ht' }, () => {}]) {
                cases.push([bad, []])
            }
            for (let [keyHint, want] of cases) {
                let vm = mk({ keyHint })
                assert.deepEqual(vm.keyHints, want, show(keyHint))
                assert.deepEqual(vm.useSettings.hint.extend.map((v) => v.key), want, show(keyHint))
            }
        })

        it('UV-011 輸入恰為觸發字串時才回傳標記，且標記可原樣取回觸發字串', async function() {
            let keys = ['/ht', '@', '/a"b', '/"x="1', '/a\'b', '/a>b', '/a&b', '/&amp;', '/&quot;', '/<b>', '/a`b', '/a\nb', '/a b', ' ', '　', '/">中文<i a="']
            let vm = mk({ keyHint: keys })
            let ext = vm.useSettings.hint.extend
            assert.equal(ext.length, keys.length)
            for (let i = 0; i < keys.length; i++) {
                let r = await ext[i].hint('')
                assert.equal(r.length, 1, show(keys[i]))
                assert.equal(r[0].value, '')
                let m = r[0].html.match(/^<div name="tar" tpht="([^"<>]*)" style="display:none;"><\/div>$/)
                assert.ok(m, r[0].html)
                assert.equal(htmlDecode(m[1]), keys[i])
                assert.deepEqual(await ext[i].hint('其後文字'), [], show(keys[i]))
            }
        })

        it('UV-012 觸發字串互為前綴時以實際輸入者為準', async function() {
            let ext = mk({ keyHint: ['/h', '/ht'] }).useSettings.hint.extend
            let get = async (i, v) => {
                let r = await ext[i].hint(v)
                return r.map((o) => o.html.match(/tpht="([^"]*)"/)[1])
            }
            assert.deepEqual(await get(0, ''), ['/h'])
            assert.deepEqual(await get(0, 't'), ['/ht'])
            assert.deepEqual(await get(0, 'tx'), [])
            assert.deepEqual(await get(1, ''), ['/ht'])
        })

    })

    describe('提示區之偵測', function() {

        it('UV-013 游標前以觸發字串結尾且其前為行首或空白時才算輸入', function() {
            let { vm, env } = mkReady()
            let cases = [
                ['/ht', true], ['abc /ht', true], ['abc\u00a0/ht', true],
                ['', false], ['a/ht', false], ['/htx', false], ['/h', false], ['abc\t/ht', false], [' /ht ', false],
            ]
            for (let [typed, want] of cases) {
                env.typed = typed
                assert.equal(vm.isHintTyped(['/kw', '/ht']), want, show(typed))
                assert.equal(vm.isHintTyped([]), false, show(typed))
                assert.equal(vm.isHintTyped(['', null, undefined]), false, show(typed))
            }
            env.typed = null //編輯區內無選取範圍
            assert.equal(vm.isHintTyped(['/ht']), false)
        })

        it('UV-014 標記顯示後開啟提示區並使編輯區失焦', function() {
            let { vm, env } = mkReady()
            env.typed = '內文 /ht'
            env.display = 'none' //vditor尚未顯示
            env.mark = '/ht'
            vm.detectAndShowHint(['/ht'], 0)
            mock.timers.tick(49)
            assert.equal(env.polls, 0)
            mock.timers.tick(1)
            assert.equal(env.polls, 1) //每50毫秒一次
            mock.timers.tick(150)
            assert.equal(env.polls, 4)
            assert.equal(env.shows.length, 0)
            env.display = 'block'
            mock.timers.tick(50)
            assert.deepEqual(env.shows, [['popup', 'call']])
            assert.equal(vm.useHint, '/ht')
            assert.equal(vm.contentEditor.blurs, 1)
            assert.equal(vm.hintTimer, null)
            mock.timers.tick(5000)
            assert.equal(env.polls, 5) //開啟後不再偵測
            assert.equal(env.shows.length, 1)
        })

        it('UV-015 無標記、先前之標記或尚無提示元素時不開啟', function() {
            let { vm, env } = mkReady()
            env.typed = '/ht'
            for (let [mark, hasTrigger] of [[null, true], ['', true], ['/h', true], ['/ht', false]]) {
                env.mark = mark
                env.hasTrigger = hasTrigger
                vm.detectAndShowHint(['/h', '/ht'], 0)
                mock.timers.tick(300)
                assert.equal(env.shows.length, 0, `${show(mark)}, ${hasTrigger}`)
                assert.equal(vm.contentEditor.blurs, 0)
                assert.equal(vm.useHint, '')
            }
            env.mark = '/ht' //等到本次之標記即開啟
            env.hasTrigger = true
            mock.timers.tick(50)
            assert.equal(env.shows.length, 1)
            assert.equal(vm.useHint, '/ht')
        })

        it('UV-016 輸入非觸發字串、分割預覽或未設觸發字串時不建立計時器', function() {
            let { vm, env } = mkReady()
            env.mark = '/ht'
            env.typed = '一般文字'
            vm.detectAndShowHint(['/ht'], 0)
            assert.equal(vm.hintTimer, null)
            env.typed = '/ht'
            vm.detectAndShowHint([], 0)
            assert.equal(vm.hintTimer, null)
            vm.contentEditor.mode = 'sv'
            vm.detectAndShowHint(['/ht'], 0)
            assert.equal(vm.hintTimer, null)
            mock.timers.tick(1000)
            assert.equal(env.polls, 0)
            vm.contentEditor.mode = 'ir'
            vm.detectAndShowHint(['/ht'], 0) //對照: 即時渲染且輸入觸發字串時偵測
            assert.notEqual(vm.hintTimer, null)
        })

        it('UV-017 同時至多一個計時器，新的輸入停掉前一次偵測', function() {
            let { vm, env } = mkReady()
            env.typed = '/ht'
            for (let i = 0; i < 5; i++) {
                vm.detectAndShowHint(['/ht'], 0)
            }
            mock.timers.tick(50)
            assert.equal(env.polls, 1)
            env.typed = '/ht後續'
            vm.detectAndShowHint(['/ht'], 0)
            mock.timers.tick(1000)
            assert.equal(env.polls, 1)
            assert.equal(vm.hintTimer, null)
        })

        it('UV-018 等候時間隨提示延遲延長而有上限，期滿靜默結束', function() {
            for (let [delay, polls] of [[0, 100], [500, 110], [55000, 1200], [2147483647, 1200]]) {
                let { vm, env } = mkReady()
                env.typed = '/ht'
                vm.detectAndShowHint(['/ht'], delay)
                mock.timers.tick(180000)
                assert.equal(env.polls, polls, `delay=${delay}`)
                assert.equal(vm.hintTimer, null)
            }
            assert.deepEqual(errs, [])
        })

        it('UV-019 偵測期間鎖定或銷毀時停止', async function() {
            let { vm, env } = mkReady()
            env.typed = '/ht'
            env.mark = '/ht'
            env.display = 'none'
            vm.applyEditable = () => {} //鎖定之其餘處置非本案內容
            vm.detectAndShowHint(['/ht'], 0)
            vm._props.editable = false
            await Vue.nextTick()
            env.display = 'block'
            mock.timers.tick(1000)
            assert.equal(env.shows.length, 0)
            assert.equal(vm.hintTimer, null)
            let r = mkReady()
            r.env.typed = '/ht'
            r.vm.detectAndShowHint(['/ht'], 0)
            assert.notEqual(r.vm.hintTimer, null)
            r.vm.$destroy()
            assert.equal(r.vm.hintTimer, null)
            mock.timers.tick(1000)
            assert.equal(r.env.polls, 0)
        })

        it('UV-020 編輯回調先偵測再回傳，觸發字串採建立編輯器時者', async function() {
            let { vm } = mkReady({ keyHint: '/ht', settings: { hint: { delay: 500 } } })
            let seq = []
            vm.detectAndShowHint = (...args) => {
                seq.push(['detect', ...args])
            }
            vm.$on('input', (v) => {
                seq.push(['emit', v])
            })
            let st = vm.useSettings
            vm._props.keyHint = '/kw'
            await Vue.nextTick()
            st.input('內容')
            assert.deepEqual(seq, [['detect', ['/ht'], 500], ['emit', '內容']])
            assert.equal(vm.valueEmittedLast, '內容')
            vm.stage = 'destroyed'
            st.input('銷毀後')
            assert.equal(seq.length, 2)
            vm.stage = 'ready'
        })

    })

    describe('提示窗之樣式', function() {

        //box, 自渲染結果取提示窗內外層之樣式
        let box = (props) => {
            let vm = mk(props)
            vm.showPopper = true
            let vn = vm._render()
            let outer = vn.children[2].children.find((c) => c.data && c.data.staticClass === 'WPopperFix')
            return { outer: outer.data.style, inner: outer.children[0].data.style }
        }

        it('UV-021 圓角只收0以上之數字，無效時為4', function() {
            for (let [v, want] of [[undefined, 4], [0, 0], [8, 8], ['8', 8], [2.5, 2.5]]) {
                assert.equal(mk({ hintBorderRadius: v }).useHintBorderRadius, `border-radius:${want}px;`, show(v))
            }
            for (let bad of [null, '', '   ', NaN, Infinity, -1, -5, 'abc', true, {}, []]) {
                assert.equal(mk({ hintBorderRadius: bad }).useHintBorderRadius, 'border-radius:4px;', show(bad))
            }
        })

        it('UV-022 背景顏色只收非空白之文字，無效時為白色', function() {
            for (let [v, want] of [[undefined, '#fff'], ['#abc', '#abc'], ['rgb(1,2,3)', 'rgb(1,2,3)'], ['red', '#f44336'], ['red lighten-5', '#ffebee']]) {
                assert.equal(mk({ hintBackgroundColor: v }).useHintBackgroundColor, want, show(v))
            }
            for (let bad of [null, '', '   ', NaN, 5, true, {}, []]) {
                assert.equal(mk({ hintBackgroundColor: bad }).useHintBackgroundColor, '#fff', show(bad))
            }
        })

        it('UV-023 陰影只取第一個分號以前，無效時採預設，僅false為不顯示', function() {
            for (let [v, want] of [
                [undefined, DEF_SHADOW],
                ['0 0 5px red', '0 0 5px red'],
                ['0 0 5px red;', '0 0 5px red'],
                ['0 0 5px red; color:blue', '0 0 5px red'],
                ['none', 'none'],
                [';color:blue', DEF_SHADOW],
                [' ; ', DEF_SHADOW],
            ]) {
                assert.equal(mk({ hintShadowStyle: v }).useHintShadow, `box-shadow:${want};`, show(v))
            }
            for (let bad of [null, '', '   ', NaN, 5, true, {}, []]) {
                assert.equal(mk({ hintShadowStyle: bad }).useHintShadow, `box-shadow:${DEF_SHADOW};`, show(bad))
            }
            assert.equal(mk({ hintShadow: false }).useHintShadow, '')
            for (let v of [undefined, true, null, 0, NaN, 'false', {}]) {
                assert.equal(mk({ hintShadow: v }).useHintShadow, `box-shadow:${DEF_SHADOW};`, show(v))
            }
        })

        it('UV-024 z-index只收整數，無效時為3000，並寫入提示區外層', function() {
            for (let [v, want] of [[undefined, 3000], [0, 0], [-1, -1], [5000, 5000], ['5000', 5000]]) {
                assert.equal(box({ cmpZIndex: v }).outer, `z-index:${want};`, show(v))
            }
            for (let bad of [null, '', '   ', NaN, Infinity, 2.5, 'abc', true, {}, []]) {
                assert.equal(box({ cmpZIndex: bad }).outer, 'z-index:3000;', show(bad))
            }
            assert.ok(box({ hintBorderRadius: 7 }).inner.includes('background:#fff; border-radius:7px; box-shadow:'))
        })

        it('UV-034 各prop未給時之宣告預設同JSDoc，隨settings而定者為null', function() {
            let vm = mk()
            let wants = {
                value: '',
                height: null, //JSDoc: 未給時採用settings.height
                settings: {},
                keyHint: '',
                hintTimeDetect: null, //JSDoc: 未給時採用settings.undoDelay
                hintBorderRadius: 4,
                hintBackgroundColor: '#fff',
                hintShadow: true,
                hintShadowStyle: DEF_SHADOW,
                cmpZIndex: 3000,
                editable: true,
            }
            assert.deepEqual(Object.keys(comp.props).sort(), Object.keys(wants).sort())
            for (let [k, want] of Object.entries(wants)) {
                assert.deepEqual(k === 'settings' ? { ...vm[k] } : vm[k], want, k)
            }
        })

    })

    describe('使用端之函數與內容', function() {

        //collect, 執行期間收集未處理之拒絕
        let collect = async (f) => {
            let un = []
            let h = (err) => {
                un.push(err)
            }
            let olds = process.listeners('unhandledRejection')
            process.removeAllListeners('unhandledRejection')
            process.on('unhandledRejection', h)
            try {
                await f()
                await new Promise((resolve) => setImmediate(resolve))
                await new Promise((resolve) => setImmediate(resolve))
            }
            finally {
                process.removeListener('unhandledRejection', h)
                for (let o of olds) {
                    process.on('unhandledRejection', o)
                }
            }
            return un
        }

        it('UV-025 使用端函數拋錯或拒絕時只輸出一則錯誤', async function() {
            let { default: callUserFun } = await import('../src/js/callUserFun.mjs')
            let e = new Error('頁面錯誤')
            let bads = [
                () => {
                    throw e
                },
                () => Promise.reject(e),
                async () => {
                    throw e
                },
                () => ({ then: (ok, no) => no(e) }),
                () => ({
                    then: () => {
                        throw e
                    }
                }),
                () => Object.defineProperty({}, 'then', {
                    get: () => {
                        throw e
                    }
                }),
            ]
            for (let f of bads) {
                errs = []
                let un = await collect(() => {
                    assert.equal(callUserFun('settings.after', f, null), undefined)
                })
                assert.equal(errs.length, 1, String(f))
                assert.equal(errs[0][0], '[w-vditor-vue] settings.after執行失敗')
                assert.ok(errs[0][1] === e, '附原錯誤')
                assert.equal(un.length, 0, String(f))
            }
            errs = []
            for (let f of [() => {}, () => 5, () => Promise.resolve(1), async () => {}]) {
                assert.equal((await collect(() => callUserFun('settings.after', f, null))).length, 0)
            }
            assert.deepEqual(errs, [])
        })

        //跨套件規格〈診斷輸出與遮罩〉D3: 使用端函數之錯誤寫入console前移除憑證, 不含憑證者為原物件(見UV-025)
        it('UV-035 使用端函數之錯誤含憑證時輸出已遮罩者', async function() {
            let { default: callUserFun } = await import('../src/js/callUserFun.mjs')
            let e = new TypeError('連線失敗 https://user:pw-example-1@example.com/api')
            for (let f of [
                () => {
                    throw e
                },
                () => Promise.reject(e),
            ]) {
                errs = []
                await collect(() => callUserFun('settings.focus', f, null))
                assert.equal(errs.length, 1, String(f))
                assert.equal(errs[0][0], '[w-vditor-vue] settings.focus執行失敗')
                assert.ok(errs[0][1] instanceof TypeError, '錯誤類別不變')
                assert.ok(errs[0][1].message.startsWith('連線失敗 '), errs[0][1].message)
                assert.ok(!`${errs[0][1].message}${errs[0][1].stack}`.includes('pw-example-1'), '不含憑證')
            }
        })

        it('UV-026 使用端函數收到原本之接收者與引數', async function() {
            let { default: callUserFun } = await import('../src/js/callUserFun.mjs')
            let ctx = { a: 1 }
            let got = []
            callUserFun('x', function(...args) {
                got.push([this === ctx, args])
            }, ctx, ['內容', 2])
            callUserFun('x', function(...args) {
                got.push([this === ctx, args])
            }, ctx)
            assert.deepEqual(got, [[true, ['內容', 2]], [true, []]])
        })

        it('UV-027 載入完成通知失敗時編輯器仍就緒', async function() {
            for (let f of [() => {
                throw new Error('e')
            }, () => Promise.reject(new Error('e'))]) {
                errs = []
                let vm = mk({ value: '內容' })
                let options = { a: 1 }
                let ed = mkEditor({ options })
                let got = []
                vm.contentEditor = ed
                vm.stage = 'creating'
                vm.removeExportPdf = () => {}
                let un = await collect(() => {
                    vm.onEditorReady(ed, function(...args) {
                        got.push([this === options, args.length, vm.stage])
                        return f()
                    })
                })
                assert.deepEqual(got, [[true, 0, 'ready']])
                assert.equal(vm.stage, 'ready')
                assert.deepEqual(ed.sets, [{ v: '內容', clearStack: true }])
                assert.equal(errs.length, 1)
                assert.equal(errs[0][0], '[w-vditor-vue] settings.after執行失敗')
                assert.equal(un.length, 0)
            }
        })

        it('UV-028 聚焦與失焦通知失敗時不往外拋錯，接收者與引數不變', async function() {
            for (let k of ['focus', 'blur']) {
                errs = []
                let got = []
                let st = mk({
                    settings: {
                        [k]: function(...args) {
                            got.push([this === st, args])
                            throw new Error('e')
                        },
                    },
                }).useSettings
                let un = await collect(() => {
                    st[k]('內容')
                })
                assert.deepEqual(got, [[true, ['內容']]])
                assert.equal(errs.length, 1)
                assert.equal(errs[0][0], `[w-vditor-vue] settings.${k}執行失敗`)
                assert.equal(un.length, 0)
            }
            let st = mk().useSettings
            assert.equal('focus' in st || 'blur' in st, false)
        })

        it('UV-033 唯讀時聚焦通知失敗，仍通知完成並釋放非鍵盤取得之焦點', async function() {
            for (let [fail, visible, want] of [[true, false, 1], [false, false, 1], [true, true, 0]]) {
                errs = []
                let calls = 0
                let vm = mk({
                    editable: false,
                    settings: {
                        focus: () => {
                            calls++
                            if (fail) {
                                throw new Error('e')
                            }
                        },
                    },
                })
                let ele = new FakeEle()
                let blurs = 0
                ele.blur = () => {
                    blurs++
                }
                ele.matches = (sel) => {
                    assert.equal(sel, ':focus-visible')
                    return visible
                }
                let stopped = 0
                vm.contentEditor = mkEditor({ ele, options: vm.useSettings })
                vm.stage = 'ready'
                vm.$el = new FakeEle({ children: [ele] })
                vm.lockObserver = { disconnect: () => {} } //唯讀已套用
                globalThis.document = { activeElement: ele }
                try {
                    vm.guardLock({
                        type: 'focus',
                        target: ele,
                        stopPropagation: () => {
                            stopped++
                        },
                    })
                    await new Promise((resolve) => setTimeout(resolve, 0)) //釋放焦點以setTimeout(0)延後
                    await new Promise((resolve) => setTimeout(resolve, 0))
                }
                finally {
                    delete globalThis.document
                }
                assert.equal(calls, 1)
                assert.equal(stopped, 1)
                assert.equal(blurs, want, `fail=${fail}, visible=${visible}`)
                assert.equal(errs.length, fail ? 1 : 0)
            }
        })

        it('UV-029 內容轉為文字，無法轉換者視為空白', function() {
            let thrower = {
                toString: () => {
                    throw new Error('e')
                }
            }
            let cases = [
                ['', ''], ['# 標題', '# 標題'], [null, ''], [undefined, ''],
                [12345, '12345'], [0, '0'], [true, 'true'], [false, 'false'], [NaN, 'NaN'], [['a', 'b'], 'a,b'], [{}, '[object Object]'],
                [noProto(), ''], [Symbol('s'), ''], [thrower, ''],
            ]
            for (let [value, want] of cases) {
                let vm = mk({ value })
                vm.contentEditor = mkEditor()
                vm.stage = 'ready'
                vm.loadValue(true)
                assert.deepEqual(vm.contentEditor.sets, [{ v: want, clearStack: true }], show(value))
            }
        })

        it('UV-030 就緒後內容改為無法轉換者時清空編輯器且不拋錯', async function() {
            let { vm } = mkReady({ value: '內容' })
            vm.loadValue(true)
            vm._props.value = noProto()
            await Vue.nextTick()
            assert.equal(vm.contentEditor.value, '')
            assert.deepEqual(errs, [])
        })

    })

    describe('唯讀時點擊圖片', function() {

        //click, 建立已就緒之實例並送出點擊, 回傳處置
        let click = ({ editable = false, mode = 'wysiwyg', build }) => {
            let { root, ele, target, link } = build()
            let vm = mk({ editable })
            vm.contentEditor = mkEditor({ ele })
            vm.contentEditor.mode = mode
            vm.stage = 'ready'
            vm.$el = root
            let r = { prevented: 0, stopped: 0 }
            vm.guardLock({
                type: 'click',
                target,
                preventDefault: () => {
                    r.prevented++
                },
                stopPropagation: () => {
                    r.stopped++
                },
            })
            r.clicked = link ? link.clicked : 0
            return r
        }

        //mkTree, 由外而內之元素: 組件根 > 編輯區或預覽區 > 連結(可無) > 圖片
        let mkTree = ({ linkOpt, inPreview = false, linkOutside = false }) => () => {
            let target = new FakeEle({ tagName: 'IMG' })
            let link = null
            let node = target
            if (linkOpt && !linkOutside) {
                link = new FakeEle({ ...linkOpt, children: [target] })
                node = link
            }
            let box = new FakeEle({ children: [node], classes: inPreview ? ['vditor-preview'] : [] })
            let ele = inPreview ? new FakeEle() : box
            let root = new FakeEle({ children: inPreview ? [box, ele] : [box] })
            if (linkOutside) {
                link = new FakeEle({ ...linkOpt, children: [root] })
            }
            return { root, ele, target, link }
        }
        let A = { tagName: 'A', attrs: { href: '/x' } }
        let IR = { tagName: 'SPAN', attrs: { 'data-type': 'a' } }

        it('UV-031 圖片位於連結內時改為點擊該連結', function() {
            let handled = { prevented: 1, stopped: 1, clicked: 1 }
            assert.deepEqual(click({ build: mkTree({ linkOpt: A }) }), handled)
            assert.deepEqual(click({ mode: 'ir', build: mkTree({ linkOpt: IR }) }), handled)
            assert.deepEqual(click({ mode: 'sv', build: mkTree({ linkOpt: A, inPreview: true }) }), handled)
        })

        it('UV-032 不在連結內之圖片維持原處置，可編輯時不介入', function() {
            assert.deepEqual(click({ build: mkTree({}) }), { prevented: 1, stopped: 1, clicked: 0 })
            assert.deepEqual(click({ mode: 'sv', build: mkTree({ inPreview: true }) }), { prevented: 0, stopped: 0, clicked: 0 }) //預覽區由vditor放大顯示
            assert.deepEqual(click({ build: mkTree({ linkOpt: A, linkOutside: true }) }), { prevented: 1, stopped: 1, clicked: 0 }) //組件外之連結不屬文件內容
            assert.deepEqual(click({ build: mkTree({ linkOpt: { tagName: 'A' } }) }), { prevented: 1, stopped: 1, clicked: 0 }) //無href者非連結
            assert.deepEqual(click({ editable: true, build: mkTree({ linkOpt: A }) }), { prevented: 0, stopped: 0, clicked: 0 })
            assert.deepEqual(click({ editable: true, mode: 'sv', build: mkTree({ linkOpt: A, inPreview: true }) }), { prevented: 0, stopped: 0, clicked: 0 })
            //對照: 同為唯讀而圖片位於組件內之連結者, 改為點擊該連結
            assert.deepEqual(click({ build: mkTree({ linkOpt: A }) }), { prevented: 1, stopped: 1, clicked: 1 })
            assert.deepEqual(click({ mode: 'sv', build: mkTree({ linkOpt: A, inPreview: true }) }), { prevented: 1, stopped: 1, clicked: 1 })
        })

    })

})
