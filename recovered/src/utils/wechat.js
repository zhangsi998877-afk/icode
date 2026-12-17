import wx from "weixin-js-sdk";

export function initWechatShare(title, desc, link, imgUrl){
    // 微信分享链接支持
    // 微信开发者文档：https://developers.weixin.qq.com/doc/offiaccount/OA_Web_Apps/JS-SDK.html#0
    imgUrl = imgUrl || "https://static.icode.org.cn/assets/ICODE_IX_ICODE.jpg";
    link = link || window.location.href;

    
    let userAgent = window.navigator.userAgent.toLowerCase(); 
    if (userAgent.indexOf('micromessenger') == -1){ // 非微信浏览器，无需注册
        return;
    }

    let wxOption = {
        title: title,
        desc: desc,
        link: link,
        imgUrl: imgUrl,
    };

    // wx.ready接口处理成功验证
    wx.ready(function() {
        // share to friends
        wx.updateAppMessageShareData(wxOption);
        wx.updateTimelineShareData(wxOption);
        wx.onMenuShareQQ(wxOption);
        wx.onMenuShareQZone(wxOption);
    });
}


// WEBPACK FOOTER //
// ./src/utils/wechat.js