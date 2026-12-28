import maskDiagErr from 'wsemi/src/maskDiagErr.mjs'


//callUserFun, 呼叫使用端給予之函數並接住其失敗: 同步拋錯與所回傳thenable之拒絕皆以console.error輸出一則, 不往外拋, 使呼叫端之後續步驟照常執行;
//錯誤輸出前遮罩憑證(不含憑證者為原物件); wsemi之同類函數為內部檔且採重新拋出之作法, 不合此處之需求, 故於此自寫
//name為輸出訊息所用之設定項名稱(例如settings.after), fun為使用端函數, ctx為呼叫時之接收者, args為引數陣列
function callUserFun(name, fun, ctx, args = []) {
    let onErr = (err) => {
        console.error(`[w-vditor-vue] ${name}執行失敗`, maskDiagErr(err))
    }
    try {
        //以Promise.resolve統一處理: 回傳值非thenable時為已完成, thenable之拒絕(含讀取then時拋錯)皆由catch接住
        Promise.resolve(fun.apply(ctx, args)).catch(onErr)
    }
    catch (err) {
        onErr(err)
    }
}


export default callUserFun
