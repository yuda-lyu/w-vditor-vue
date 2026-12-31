//e2e-key-hint: 提示區插入(spec/流程_提示區插入.md)
//每個it為一個E2E-NNN×一種編輯模式, 每案全新瀏覽器; 操作只經編輯器之真鍵盤滑鼠、提示區項目與示範宿主頁(test/host/index.html)之Ctrl+S儲存
//提示區開啟中之頁面動作一律以鍵盤(Ctrl+S)觸發: 提示區以點擊外部關閉, 以點擊觸發將無法分辨關閉原因
//斷言註解之①②…對應spec該案「驗證／語意」之編號
import assert from 'assert'
import {
    MODES, MODE_NAMES, DOCS, visText, launchBrowser, createFlow,
    waitEditable, waitInputs, waitMdoutSynced, waitStatus, states, hostInfo,
    editor, hostButton, hintItem, clickEnd, typeAtEnd, focusInEditor,
    hintPopperInfo, startHintStateRecorder, stopHintStateRecorder, waitHintState
} from './tools/e2e-setup.mjs'
import { waitUntilExist } from './tools/e2eLib.mjs'


let flow = createFlow('key-hint')


//ownHintItem, 頁面自備之提示(宿主頁hintExtend)於vditor提示清單中之項目
let ownHintItem = (page) => page.locator('.WVditorFix .vditor-hint').getByText('自備項目', { exact: true })


//MODES_HINT, 支援提示區之編輯模式(vditor 4起分割預覽停用提示: vditor/src/ts/hint/index.ts:26-29, 分割預覽之不顯示由E2E-009涵蓋)
let MODES_HINT = MODES.filter((m) => m !== 'sv')


describe('e2e-key-hint：提示區插入', function() {

    let browser = null

    before(async function() {
        this.timeout(300000) //含rollup編譯元件
        await flow.setup()
    })

    after(async function() {
        await flow.teardown()
    })

    beforeEach(async function() {
        browser = await launchBrowser()
    })

    afterEach(async function() {
        if (browser) {
            await browser.close()
            browser = null
        }
    })

    for (let mode of MODES_HINT) {

        //E2E-001 點選提示項目插入內容(以「/ht」為例)
        //①起點: 示範宿主頁, 觸發字串「/ht」 ②點擊: 編輯區、提示區之「插入XYZ」 ③看到: 提示區出現後插入XYZ ④輸入: 「 /ht」、QQ ⑤之後: QQ接於XYZ之後 ⑥副作用: 頁面只收到一次插入後之內容
        it(`E2E-001 [${MODE_NAMES[mode]}] 點選提示項目插入內容（以「/ht」為例）`, async function() {
            let { page, logs } = await flow.openReady(browser, { mode, keyHint: '/ht' })
            await typeAtEnd(page, ' /ht')
            await waitInputs(page, '回傳結尾為觸發字串', { lastEndsWith: '/ht' })
            await hintItem(page).waitFor({ state: 'visible', timeout: 5000 })
            let n0 = (await hostInfo(page)).inputs.length
            await hintItem(page).click()
            await waitInputs(page, '插入後回傳含XYZ', { count: n0 + 1, lastIncludes: 'XYZ' })
            await page.waitForTimeout(1500) //負向觀察窗: 涵蓋提示偵測輪詢(50ms)與回傳防抖, 確認不再有第二次回傳且提示區不重現
            let [s] = await states(page)
            let info = await hostInfo(page)
            let added = info.inputs.slice(n0)
            assert.ok(s.text.includes('XYZ'), s.text) //①
            assert.ok(!s.text.includes('/ht'), s.text) //①
            assert.strictEqual(added.length, 1, JSON.stringify(added)) //②
            assert.ok(!added[0].includes('/ht'), added[0]) //②
            assert.strictEqual(info.mdout, added[0]) //③
            assert.strictEqual(await hintItem(page).isVisible(), false) //④
            assert.strictEqual(s.undoDisabled, false) //⑤
            await page.keyboard.type('QQ', { delay: 150 })
            await waitInputs(page, '回傳含XYZQQ', { lastIncludes: 'XYZQQ' })
            let [s2] = await states(page)
            assert.ok(s2.text.includes('XYZQQ'), s2.text) //⑥
            assert.ok(s2.text.startsWith('標題') || s2.text.startsWith('# 標題'), s2.text) //⑦
            assert.deepStrictEqual(logs, []) //⑧
        })

    }

    for (let mode of MODES_HINT) {

        //E2E-002 中段觸發時只移除本次觸發字串(以「@」為例)
        //①起點: 示範宿主頁, 文件MAIL, 觸發字串「@」 ②點擊: 「第一段內容」、提示區之「插入XYZ」 ③看到: 提示區出現 ④輸入: End、「 @」、QQ ⑤之後: 後文a@b.com不變 ⑥副作用: 頁面持有之內容與最後回傳一致
        it(`E2E-002 [${MODE_NAMES[mode]}] 中段觸發時只移除本次觸發字串（以「@」為例）`, async function() {
            let { page, logs } = await flow.openReady(browser, { mode, keyHint: '@', doc: 'MAIL' })
            await editor(page).getByText('第一段內容', { exact: true }).click()
            await page.keyboard.press('End')
            await page.keyboard.type(' @', { delay: 150 })
            await waitInputs(page, '回傳含觸發字串', { lastMatches: '第一段內容\\s@' })
            await hintItem(page).waitFor({ state: 'visible', timeout: 5000 })
            await hintItem(page).click()
            await waitInputs(page, '插入後回傳含XYZ', { lastIncludes: 'XYZ' })
            await page.keyboard.type('QQ', { delay: 150 })
            await waitInputs(page, '回傳含XYZQQ', { lastIncludes: 'XYZQQ' })
            await waitMdoutSynced(page)
            let [s] = await states(page)
            let info = await hostInfo(page)
            assert.ok(s.text.includes('第一段內容 XYZQQ'), s.text) //①
            assert.ok(s.text.includes('a@b.com'), s.text) //②
            assert.ok(info.mdout.includes('a@b.com') && !info.mdout.includes(' @XYZ'), info.mdout) //③
            assert.strictEqual(info.mdout.trimEnd(), info.inputs[info.inputs.length - 1].trimEnd()) //④
            assert.deepStrictEqual(logs, []) //⑤
        })

    }

    for (let mode of MODES_HINT) {

        //E2E-003 提示區開啟中伺服器回傳新內容時提示區關閉
        //①起點: 示範宿主頁, 觸發字串「/ht」, 伺服器0.3秒後回傳SERVER ②點擊: 編輯區 ③看到: 提示區出現 ④輸入: 「 /ht」、Ctrl+S ⑤之後: 提示區關閉、顯示伺服器內容 ⑥副作用: 載入不回傳
        it(`E2E-003 [${MODE_NAMES[mode]}] 提示區開啟中伺服器回傳新內容時提示區關閉`, async function() {
            let { page, logs } = await flow.openReady(browser, { mode, keyHint: '/ht', saveReply: 'server', saveReplyAt: '300' })
            await typeAtEnd(page, ' /ht', { delay: 150 })
            await waitInputs(page, '回傳結尾為觸發字串', { lastEndsWith: '/ht' })
            await hintItem(page).waitFor({ state: 'visible', timeout: 5000 })
            let n0 = (await hostInfo(page)).inputs.length
            await page.keyboard.press('Control+s')
            await waitStatus(page, '已儲存')
            await page.waitForTimeout(600) //負向觀察窗: 提示區不得重現、載入不得回傳
            let [s1] = await states(page)
            let info = await hostInfo(page)
            assert.strictEqual(await hintItem(page).isVisible(), false) //①
            assert.strictEqual((await hintPopperInfo(page)).state, 'hidden') //①(提示區於opening或opened時被取代內容而關閉, state須直接成為hidden)
            assert.strictEqual(s1.text, visText(mode, DOCS.SERVER)) //②
            assert.strictEqual(info.inputs.length, n0) //③
            assert.deepStrictEqual(logs, []) //④
        })

    }

    for (let mode of MODES_HINT) {

        //E2E-004 提示區開啟中儲存鎖定時提示區關閉
        //①起點: 示範宿主頁, 觸發字串「/ht」, 上傳期間唯讀3秒 ②點擊: 編輯區 ③看到: 提示區出現 ④輸入: 「 /ht」、Ctrl+S ⑤之後: 提示區關閉、內容不變 ⑥副作用: 無回傳
        it(`E2E-004 [${MODE_NAMES[mode]}] 提示區開啟中儲存鎖定時提示區關閉`, async function() {
            let { page, logs } = await flow.openReady(browser, { mode, keyHint: '/ht', saveLock: '3000' })
            await typeAtEnd(page, ' /ht', { delay: 150 })
            await waitInputs(page, '回傳結尾為觸發字串', { lastEndsWith: '/ht' })
            await hintItem(page).waitFor({ state: 'visible', timeout: 5000 })
            let n0 = (await hostInfo(page)).inputs.length
            await page.keyboard.press('Control+s')
            await waitEditable(page, false)
            await page.waitForTimeout(600) //負向觀察窗: 提示區不得重現、不得回傳
            let [s1] = await states(page)
            let info = await hostInfo(page)
            assert.strictEqual(await hintItem(page).isVisible(), false) //①
            assert.strictEqual((await hintPopperInfo(page)).state, 'hidden') //①(提示區於opening或opened時因鎖定而關閉, state須直接成為hidden)
            assert.ok(s1.text.endsWith('/ht'), s1.text) //②
            assert.strictEqual(info.inputs.length, n0) //③
            assert.strictEqual(s1.undoDisabled, true) //④
            assert.deepStrictEqual(logs, []) //⑤
        })

    }

    //E2E-005 註冊多組觸發字串時依輸入者顯示提示區
    //①起點: 示範宿主頁, 觸發字串「/ht」與「/kw」 ②點擊: 編輯區、提示區之「插入XYZ」 ③看到: 提示區標示「/kw」 ④輸入: 「 /kw」 ⑤之後: 「/kw」被移除並插入XYZ ⑥副作用: 頁面收到插入後之內容
    it(`E2E-005 [${MODE_NAMES.wysiwyg}] 註冊多組觸發字串時依輸入者顯示提示區`, async function() {
        let { page, logs } = await flow.openReady(browser, { keyHint: '/ht,/kw' })
        await typeAtEnd(page, ' /kw')
        await waitInputs(page, '回傳結尾為/kw', { lastEndsWith: '/kw' })
        await hintItem(page).waitFor({ state: 'visible', timeout: 5000 })
        let key = (await page.locator('.hintKey').innerText()).trim()
        assert.strictEqual(key, '/kw') //①
        await hintItem(page).click()
        await waitInputs(page, '插入後回傳含XYZ', { lastIncludes: 'XYZ' })
        let [s] = await states(page)
        assert.ok(s.text.includes('XYZ'), s.text) //②
        assert.ok(!s.text.includes('/kw'), s.text) //②
        assert.deepStrictEqual(logs, []) //③
    })

    //E2E-006 觸發字串前非空白時不出現提示區
    //①起點: 示範宿主頁, 觸發字串「/ht」 ②點擊: 編輯區 ③看到: 提示區不出現 ④輸入: 「a/ht」 ⑤之後: 文字照常保留 ⑥副作用: 頁面收到含a/ht之內容
    it(`E2E-006 [${MODE_NAMES.wysiwyg}] 觸發字串前非空白時不出現提示區`, async function() {
        let { page, logs } = await flow.openReady(browser, { keyHint: '/ht' })
        await typeAtEnd(page, 'a/ht')
        await waitInputs(page, '回傳結尾為a/ht', { lastEndsWith: 'a/ht' })
        await page.waitForTimeout(1500) //負向觀察窗: 涵蓋提示偵測輪詢, 提示區不得出現
        let [s] = await states(page)
        assert.strictEqual(await hintItem(page).isVisible(), false) //①
        assert.ok(s.text.endsWith('a/ht'), s.text) //②
        assert.deepStrictEqual(logs, []) //③
    })

    for (let mode of MODES_HINT) {

        //E2E-007 提示區開啟與關閉時狀態依序轉換(以「/ht」為例)
        //①起點: 示範宿主頁, 觸發字串「/ht」 ②點擊: 編輯區、提示區之「插入XYZ」 ③看到: 提示區外層state依序為opening、opened、hidden ④輸入: 「 /ht」 ⑤之後: 提示區關閉、已插入XYZ ⑥副作用: 無(插入與回傳同E2E-001)
        it(`E2E-007 [${MODE_NAMES[mode]}] 提示區開啟與關閉時狀態依序轉換（以「/ht」為例）`, async function() {
            let { page, logs } = await flow.openReady(browser, { mode, keyHint: '/ht' })
            let p0 = await hintPopperInfo(page)
            assert.strictEqual(p0.state, 'hidden', JSON.stringify(p0)) //①
            assert.strictEqual(p0.visible, false, JSON.stringify(p0)) //①
            assert.strictEqual(p0.bpBuilt, true, JSON.stringify(p0)) //①
            await startHintStateRecorder(page)
            await typeAtEnd(page, ' /ht')
            await waitInputs(page, '回傳結尾為觸發字串', { lastEndsWith: '/ht' })
            await waitHintState(page, 'opened')
            let p1 = await hintPopperInfo(page)
            assert.strictEqual(p1.visible, true, JSON.stringify(p1)) //③
            assert.strictEqual(await hintItem(page).isVisible(), true) //③
            assert.strictEqual(await focusInEditor(page), false) //③
            await hintItem(page).click()
            await waitInputs(page, '插入後回傳含XYZ', { lastIncludes: 'XYZ' })
            await waitHintState(page, 'hidden')
            await page.waitForTimeout(600) //負向觀察窗: 涵蓋過場追蹤器之後備訊號(過場時長200ms加300ms)與其50ms重查, 關閉後state不得再變動
            let seq = await stopHintStateRecorder(page)
            let p2 = await hintPopperInfo(page)
            let [s] = await states(page)
            assert.deepStrictEqual(seq, ['opening', 'opened', 'hidden']) //②
            assert.strictEqual(p2.state, 'hidden', JSON.stringify(p2)) //④
            assert.strictEqual(p2.visible, false, JSON.stringify(p2)) //④
            assert.strictEqual(await hintItem(page).isVisible(), false) //④
            assert.ok(s.text.includes('XYZ'), s.text) //④
            assert.ok(!s.text.includes('/ht'), s.text) //④
            assert.deepStrictEqual(logs, []) //⑤
        })

    }

    //E2E-008 未設定觸發字串時不出現提示區
    //①起點: 示範宿主頁, 未設觸發字串 ②點擊: 編輯區 ③看到: 提示區不出現、state維持hidden ④輸入: 「 /ht」 ⑤之後: 文字照常保留 ⑥副作用: 頁面收到含/ht之內容
    it(`E2E-008 [${MODE_NAMES.wysiwyg}] 未設定觸發字串時不出現提示區`, async function() {
        let { page, logs } = await flow.openReady(browser, {})
        await startHintStateRecorder(page)
        await typeAtEnd(page, ' /ht')
        await waitInputs(page, '回傳結尾為/ht', { lastEndsWith: '/ht' })
        await page.waitForTimeout(1500) //負向觀察窗: 涵蓋提示偵測輪詢(50ms)與回傳防抖, 提示區不得出現、state不得變動
        let seq = await stopHintStateRecorder(page)
        let p = await hintPopperInfo(page)
        let [s] = await states(page)
        assert.strictEqual(await hintItem(page).isVisible(), false) //①
        assert.strictEqual(p.state, 'hidden', JSON.stringify(p)) //②
        assert.deepStrictEqual(seq, []) //②
        assert.ok(s.text.endsWith('/ht'), s.text) //③
        assert.deepStrictEqual(logs, []) //④
    })

    //E2E-009 分割預覽下輸入觸發字串不出現提示區
    //①起點: 示範宿主頁, 分割預覽, 觸發字串「/ht」 ②點擊: 編輯區 ③看到: 提示區不出現、state維持hidden ④輸入: 「 /ht」 ⑤之後: 文字照常保留 ⑥副作用: 頁面收到含/ht之內容
    it(`E2E-009 [${MODE_NAMES.sv}] 分割預覽下輸入觸發字串不出現提示區`, async function() {
        let { page, logs } = await flow.openReady(browser, { mode: 'sv', keyHint: '/ht' })
        let p0 = await hintPopperInfo(page)
        await startHintStateRecorder(page)
        await typeAtEnd(page, ' /ht')
        await waitInputs(page, '回傳結尾為/ht', { lastEndsWith: '/ht' })
        await page.waitForTimeout(1500) //負向觀察窗: 涵蓋提示偵測輪詢(50ms)與回傳, 提示區不得出現、state不得變動
        let seq = await stopHintStateRecorder(page)
        let p = await hintPopperInfo(page)
        let [s] = await states(page)
        assert.strictEqual(p0.state, 'hidden', JSON.stringify(p0)) //前提
        assert.strictEqual(await hintItem(page).isVisible(), false) //①
        assert.strictEqual(p.state, 'hidden', JSON.stringify(p)) //②
        assert.deepStrictEqual(seq, []) //②
        assert.ok(s.text.endsWith('/ht'), s.text) //③
        assert.deepStrictEqual(logs, []) //④
    })

    for (let mode of MODES_HINT) {

        //E2E-010 頁面自備的提示與提示區並存
        //①起點: 示範宿主頁, 觸發字串「/ht」, 頁面自備關鍵字「#」之提示 ②點擊: 編輯區 ③看到: 「自備項目」、其後為提示區 ④輸入: 「 #」、Enter、「 /ht」 ⑤之後: 插入UXV、出現提示區 ⑥副作用: 頁面收到含UXV之內容
        it(`E2E-010 [${MODE_NAMES[mode]}] 頁面自備的提示與提示區並存`, async function() {
            let { page, logs } = await flow.openReady(browser, { mode, keyHint: '/ht', hintExtend: '1' })
            await typeAtEnd(page, ' #')
            await ownHintItem(page).waitFor({ state: 'visible', timeout: 5000 })
            await waitInputs(page, '回傳結尾為#', { lastEndsWith: '#' })
            await page.waitForTimeout(600) //負向觀察窗: 涵蓋提示偵測輪詢(50ms), 提示區不得出現、焦點不得離開編輯區
            assert.strictEqual(await ownHintItem(page).isVisible(), true) //①
            assert.strictEqual((await hintPopperInfo(page)).state, 'hidden') //②
            assert.strictEqual(await hintItem(page).isVisible(), false) //②
            assert.strictEqual(await focusInEditor(page), true) //②
            await page.keyboard.press('Enter')
            await waitInputs(page, '插入後回傳含UXV', { lastIncludes: 'UXV' })
            let [s] = await states(page)
            assert.ok(s.text.includes('UXV'), s.text) //③
            await page.keyboard.type(' /ht')
            await hintItem(page).waitFor({ state: 'visible', timeout: 5000 })
            assert.strictEqual(await page.locator('.hintKey').innerText(), '/ht') //④
            assert.strictEqual(await page.evaluate(() => window.__userExtend.length), 1) //⑤
            assert.deepStrictEqual(logs, []) //⑥
        })

    }

    for (let mode of MODES_HINT) {

        //E2E-011 內建表情提示不開啟提示區(以「:smile」為例)
        //①起點: 示範宿主頁, 觸發字串「/ht」 ②點擊: 編輯區 ③看到: 表情清單, 提示區不出現 ④輸入: 「 :smile」、Enter ⑤之後: 插入一個表情 ⑥副作用: 頁面收到插入後之內容
        it(`E2E-011 [${MODE_NAMES[mode]}] 內建表情提示不開啟提示區（以「:smile」為例）`, async function() {
            let { page, logs, base } = await flow.openReady(browser, { mode, keyHint: '/ht' })
            await startHintStateRecorder(page)
            await typeAtEnd(page, ' :smile', { delay: 200 }) //長於回傳防抖(100ms), 使每次輸入都進入提示區偵測
            await waitInputs(page, '回傳結尾為:smile', { lastEndsWith: ':smile' })
            await page.waitForTimeout(600) //負向觀察窗: 涵蓋提示偵測輪詢(50ms), 提示區不得出現、焦點不得離開編輯區
            let [s1] = await states(page)
            assert.ok(s1.text.endsWith(' :smile'), s1.text) //①
            assert.strictEqual(await focusInEditor(page), true) //②
            assert.ok(await page.locator('.WVditorFix .vditor-hint button:visible').count() >= 1) //②(工具列選單與提示清單同為vditor-hint, 前者此時皆收合)
            await page.keyboard.press('Enter')
            await waitUntilExist(page, '回傳不以:smile結尾', () => !window.__inputs[window.__inputs.length - 1].trimEnd().endsWith(':smile'))
            let seq = await stopHintStateRecorder(page)
            let [s2] = await states(page)
            assert.deepStrictEqual(seq, []) //③
            assert.ok(!s2.text.includes(':smile'), s2.text) //④
            assert.match(s2.text.slice(base.length), /^\s\p{Extended_Pictographic}/u) //④
            assert.deepStrictEqual(logs, []) //⑤
        })

    }

    for (let mode of MODES_HINT) {

        //E2E-012 觸發字串含符號時仍原樣使用
        //①起點: 示範宿主頁, 五組含符號之觸發字串 ②點擊: 編輯區、提示區之「插入XYZ」(每組一次) ③看到: 提示區標示該觸發字串 ④輸入: 空白與各觸發字串 ⑤之後: 該觸發字串被移除並插入XYZ ⑥副作用: 頁面收到插入後之內容
        it(`E2E-012 [${MODE_NAMES[mode]}] 觸發字串含符號時仍原樣使用`, async function() {
            let keys = ['/a"b', '/"x="1', '/a\'b', '/a>b', '/a&b']
            let { page, logs } = await flow.openReady(browser, { mode, keyHint: JSON.stringify(keys) })
            await clickEnd(page)
            for (let i = 0; i < keys.length; i++) {
                await page.keyboard.type(` ${keys[i]}`)
                await hintItem(page).waitFor({ state: 'visible', timeout: 5000 })
                assert.strictEqual(await page.locator('.hintKey').textContent(), keys[i]) //①
                let mark = await page.evaluate(() => {
                    let e = document.querySelector('.WVditorFix .vditor-hint [name="tar"]')
                    return { attrs: e.getAttributeNames().sort(), children: e.children.length }
                })
                assert.deepStrictEqual(mark, { attrs: ['name', 'style', 'tpht'], children: 0 }) //③
                let n0 = (await hostInfo(page)).inputs.length
                await hintItem(page).click()
                await waitInputs(page, '插入後回傳含XYZ', { count: n0 + 1, lastIncludes: 'XYZ' })
                let [s] = await states(page)
                assert.ok(!s.text.includes(keys[i]), s.text) //②
                assert.strictEqual(s.text.split('XYZ').length - 1, i + 1, s.text) //②
            }
            assert.deepStrictEqual(logs, []) //④
        })

    }

    for (let [name, query] of [['延遲0秒', { hintDelay: '0' }], ['延遲0.5秒', { hintDelay: '500' }], ['只關閉渲染', { hintParse: '0' }]]) {

        //E2E-013 只設定部分提示選項時提示區照常出現
        //①起點: 示範宿主頁, 觸發字串「/ht」, 只給提示之延遲或渲染設定 ②點擊: 編輯區、提示區之「插入XYZ」 ③看到: 提示區標示「/ht」 ④輸入: 「 /ht」 ⑤之後: 插入XYZ ⑥副作用: 頁面收到插入後之內容
        it(`E2E-013 [${MODE_NAMES.wysiwyg}] 只設定部分提示選項時提示區照常出現（${name}）`, async function() {
            let { page, logs } = await flow.openReady(browser, { keyHint: '/ht', ...query })
            await typeAtEnd(page, ' /ht')
            await waitInputs(page, '回傳結尾為/ht', { lastEndsWith: '/ht' })
            await hintItem(page).waitFor({ state: 'visible', timeout: 5000 })
            assert.strictEqual(await page.locator('.hintKey').innerText(), '/ht') //①
            await hintItem(page).click()
            await waitInputs(page, '插入後回傳含XYZ', { lastIncludes: 'XYZ' })
            let [s] = await states(page)
            assert.ok(s.text.includes('XYZ'), s.text) //②
            assert.ok(!s.text.includes('/ht'), s.text) //②
            assert.deepStrictEqual(logs, []) //③
        })

    }

    //E2E-014 輸入一般文字時不偵測提示區
    //①起點: 示範宿主頁, 觸發字串「/ht」, 記錄計時器 ②點擊: 編輯區、提示區之「插入XYZ」、「關閉編輯器」 ③看到: 只有「/ht」出現提示區 ④輸入: 50個字、「 /htx」、Backspace ⑤之後: 編輯器移除 ⑥副作用: 無殘留計時器
    it(`E2E-014 [${MODE_NAMES.wysiwyg}] 輸入一般文字時不偵測提示區`, async function() {
        let { page, logs } = await flow.openReady(browser, { keyHint: '/ht', timerLog: '1' })
        let timers = () => page.evaluate(() => ({ alive: window.__timers.size, made: window.__timersMade }))
        await waitUntilExist(page, '載入所用之計時器已結束', () => window.__timers.size === 0)
        let t0 = await timers()
        let n0 = (await hostInfo(page)).inputs.length
        let txt = 'abcdefghij'.repeat(5)
        await typeAtEnd(page, txt, { delay: 130 }) //長於回傳防抖(100ms), 使輸入期間多次回傳
        let info = await waitInputs(page, '回傳結尾為所輸入之文字', { lastEndsWith: txt })
        assert.ok(info.inputs.length - n0 >= 10, String(info.inputs.length - n0)) //①前提
        assert.deepStrictEqual(await timers(), { alive: 0, made: t0.made }) //①
        await page.keyboard.type(' /htx')
        await waitInputs(page, '回傳結尾為/htx', { lastEndsWith: '/htx' })
        await page.waitForTimeout(1000) //負向觀察窗: 涵蓋提示偵測輪詢(50ms), 提示區不得出現
        assert.strictEqual(await hintItem(page).isVisible(), false) //②
        assert.deepStrictEqual(await timers(), { alive: 0, made: t0.made }) //②
        await page.keyboard.press('Backspace')
        await hintItem(page).waitFor({ state: 'visible', timeout: 5000 }) //③
        await hintItem(page).click()
        await waitInputs(page, '插入後回傳含XYZ', { lastIncludes: 'XYZ' })
        assert.ok((await timers()).made > t0.made) //③(偵測確以計時器進行, 前述之未增加即為未偵測)
        await hostButton(page, '關閉編輯器').click()
        await waitUntilExist(page, '編輯器移除', () => document.querySelectorAll('.WVditorFix').length === 0)
        assert.strictEqual((await timers()).alive, 0) //④
        assert.deepStrictEqual(logs, []) //⑤
    })

    //E2E-015 自備提示與觸發字串相同時顯示提示區
    //①起點: 示範宿主頁, 觸發字串「/ht」, 頁面自備「#」與「/ht」兩組提示 ②點擊: 編輯區 ③看到: 「自備項目」、其後為提示區標示「/ht」 ④輸入: 「 #」、Enter、「 /ht」 ⑤之後: 「/ht」不出現「自備項目」 ⑥副作用: 頁面收到含UXV與/ht之內容
    it(`E2E-015 [${MODE_NAMES.wysiwyg}] 自備提示與觸發字串相同時顯示提示區`, async function() {
        let { page, logs } = await flow.openReady(browser, { keyHint: '/ht', hintExtend: 'same' })
        assert.deepStrictEqual(await page.evaluate(() => window.__userExtend.map((v) => v.key)), ['#', '/ht']) //前提
        await typeAtEnd(page, ' #')
        await ownHintItem(page).waitFor({ state: 'visible', timeout: 5000 }) //①(頁面自備之提示確已註冊)
        await waitInputs(page, '回傳結尾為#', { lastEndsWith: '#' })
        await page.keyboard.press('Enter')
        await waitInputs(page, '插入後回傳含UXV', { lastIncludes: 'UXV' })
        await page.keyboard.type(' /ht')
        await waitInputs(page, '回傳結尾為/ht', { lastEndsWith: '/ht' })
        await hintItem(page).waitFor({ state: 'visible', timeout: 5000 })
        assert.strictEqual(await page.locator('.hintKey').innerText(), '/ht') //②
        assert.strictEqual(await ownHintItem(page).isVisible(), false) //③
        assert.deepStrictEqual(logs, []) //④
    })

})
