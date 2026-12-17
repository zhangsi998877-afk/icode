export function downloadFileFromBlob(path, name) {
    const xhr = new XMLHttpRequest();
    xhr.open("get", path);
    xhr.responseType = "blob";
    xhr.send();
    xhr.onload = function() {
      if (this.status === 200 || this.status === 304) {
        // 如果是IE10及以上，不支持download属性，采用msSaveOrOpenBlob方法，但是IE10以下也不支持msSaveOrOpenBlob
        if ("msSaveOrOpenBlob" in navigator) {
          navigator.msSaveOrOpenBlob(this.response, name);
          return;
        }
        // const blob = new Blob([this.response], { type: xhr.getResponseHeader('Content-Type') });
        // const url = URL.createObjectURL(blob);
        const url = URL.createObjectURL(this.response);
        const a = document.createElement("a");
        a.style.display = "none";
        a.href = url;
        a.download = name;
        document.body.appendChild(a); // 不插入到dom，在火狐浏览器直接触发a.click是不会触发下载的，需要插入到dom里
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
      }
    };
}

/**
 * 
 * @param {*} certificationDesc 
 * certificationDesc
 * width:  2000 // 使用图片的大小
 * height: 1000
 * templateUrl: ""
 * downloadName: ""
 * [{ 
 *    text: "显示的内容"
 *    font: "Bold 56px SimSun"
 *    textAlign: "center"
 *    x: 100
 *    y: 200
 * }
 * ]
 */


function drawPhoto(imgMsg, gameId, type, gameType, prize) {
    //创建canvas
    let canvas = document.createElement("canvas");
    //创建画布
    let context = canvas.getContext("2d");
    // cdnUrl的值是https://static.icode.org.cn/
    let cdnUrl = "https://static.icode.org.cn/";

    //因为拿不到图片静态资源，所以创建图片标签
    let img = new Image();
    //解决图片跨域问题,也要放到赋值前，否贼大部分浏览器会报错
    img.setAttribute("crossOrigin", "anonymous");


    // 单独的证书在这里处理 -----------------------------------------------------------------------
    // 详细配置参见 ../utils/certificationCfg.js
    let template = getTemplate(gameType, gameId, prize, type);

    if (template){
        img.src = cdnUrl + "assets/template/" + template;

        img.onload = () => {
            let width = img.width;
            let height = img.height;

            canvas.width = width;
            canvas.height = height;

            context.drawImage(img, 0, 0, width, height);

            fillTextOnTemplate(template, context, imgMsg);

            let base64 = canvas.toDataURL("image/png");
    
            // 下载证书
            downLoadAs(base64, `${imgMsg.signDate}_${imgMsg.gameName}_${imgMsg.name}`);
            return;
        }
    }
    // 单独证书处理结束 -------------------------------------------------------------
}

    // 将文字绘制在图上
function fillTextOnTemplate(template, ctx, imgMsg){
    let textsCfg = getTemplateConfig(template);
    let texts = Object.keys(textsCfg);  // ['name', 'certificateNo', ... ]

    for(let i=0; i<texts.length; i++){
        let text = texts[i];       // 'name' or 'certificateNo' or ... 
        let cfg = textsCfg[text];  // {font: "微软雅黑", fontSize: 100, fillStyle: "#333", textAlign: "center", x: 1605, y:1330},
        
        ctx.font = cfg.font;
        ctx.textAlign = cfg.textAlign;
        ctx.fillStyle = cfg.fillStyle;

        ctx.fillText(imgMsg[text], cfg.x, cfg.y);
    }
}

function downLoadAs(base64, fileName) {
    const xhr = new XMLHttpRequest();
    xhr.open("get", base64);
    xhr.responseType = "blob";
    xhr.send();
    xhr.onload = function() {
        const url = URL.createObjectURL(this.response);
        const a = document.createElement("a");
        a.style.display = "none";
        a.href = url;
        a.download = fileName;
        document.body.appendChild(a); // 不插入到dom，在火狐浏览器直接触发a.click是不会触发下载的，需要插入到dom里
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
    }
}



// WEBPACK FOOTER //
// ./src/utils/file.js