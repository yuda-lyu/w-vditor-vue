import isfun from 'wsemi/src/isfun.mjs'
import isbol from 'wsemi/src/isbol.mjs'
import isstr from 'wsemi/src/isstr.mjs'
import isestr from 'wsemi/src/isestr.mjs'
import isarr from 'wsemi/src/isarr.mjs'
import isobj from 'wsemi/src/isobj.mjs'


//settingKinds, settings第一層各鍵之有效型別, 依vditor 4.0.1之型別定義(vditor/dist/types/index.d.ts之IOptions)逐鍵列出, 不符者視為未給:
//vditor合併設定時null與錯誤型別會蓋掉其預設, 之後讀取時拋錯(停留於載入圖示或於使用者操作時拋錯)或成為畫面上之文字(例如placeholder給null);
//定義內另有height、undoDelay由元件之useHeight、useUndoDelay判定, input由元件接管, 故不列; 定義以外之鍵原樣交給vditor
//- type為型別代號(供元件分辨處置, 並供單元測試逐鍵產生案例), valid為判定函數, keys為鍵名
let settingKinds = [
    {
        type: 'obj', //物件
        valid: isobj,
        keys: ['cache', 'classes', 'comment', 'counter', 'fullscreen', 'hint', 'i18n', 'image', 'link', 'outline', 'preview', 'resize', 'toolbarConfig', 'upload'],
    },
    {
        type: 'arr', //陣列
        valid: isarr,
        keys: ['customRenders', 'toolbar'],
    },
    {
        type: 'estr', //非空字串
        valid: isestr,
        keys: ['cdn', 'lang', 'mode', 'theme'],
    },
    {
        type: 'str', //字串, 可為空字串(tab給空字串代表不以Tab鍵插入文字)
        valid: isstr,
        keys: ['_lutePath', 'placeholder', 'tab', 'value'],
    },
    {
        type: 'bol', //布林值
        valid: isbol,
        keys: ['debugger', 'rtl', 'typewriterMode'],
    },
    {
        type: 'num', //有限數字(vditor以typeof判定, 數字字串不生效)
        valid: Number.isFinite,
        keys: ['minHeight'],
    },
    {
        type: 'size', //有限數字或CSS長度字串
        valid: (v) => Number.isFinite(v) || isstr(v),
        keys: ['width'],
    },
    {
        type: 'fun', //函數
        valid: isfun,
        keys: ['after', 'blur', 'ctrlEnter', 'customWysiwygMobileToolbar', 'customWysiwygToolbar', 'esc', 'focus', 'keydown', 'select', 'unSelect'],
    },
    {
        type: 'icon', //字串; 給null、undefined等空值於vditor代表不載入圖示, 不視為未給
        valid: (v) => !v || isstr(v),
        keys: ['icon'],
    },
]


export default settingKinds
