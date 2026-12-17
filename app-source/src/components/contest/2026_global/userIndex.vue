<template>
    <div class="userinfo2026">
        <div class="left">
            <div class="title">
                <img src="./assets/title2026.png" style="width:100%" />
            </div>
            <div class="infobox">
                <span class="tag">{{$t("Name")}}</span>
                <span class="value"> {{ userInfo.userFirstName }}</span>

                <span class="tag">{{$t("School")}}</span>
                <span class="value"> {{ userInfo.schoolName }}</span>

                <span class="tag">{{$t("Group")}}</span>
                <span class="value"> {{ getGroupName(userInfo.gameId) }}</span>

                <span class="tag">{{$t("LEVEL")}}</span>
                <span class="value"> {{ level }} / 30</span>
            </div>

        </div>
        <div class="right">
            <div class="circle">
              <div class="col">
                <span class="scoreTitle">{{$t("Score")}}</span>
                <span class="score">{{ stars }}</span>         
                <span class="scoreTitle"></span>  
              </div>
            </div>

            <!-- <div class="zoomBtn">
              <a href="https://us06web.zoom.us/j/81135760167?pwd=bU5YR2t1ZFBOanpWcHJUYlpvMUhKUT09" target="_blank">
                
                <button>
                  {{ $t("Join Zoom Meeting") }}
                </button>
              </a>
            </div> -->
            <div class="startBtn" v-if="showDownload">
              <button @click="downloadEntryPass()">{{ $t("Entry Pass") }}</button>
            </div>

            <div class="startBtn" v-if="showDownload">
              <button @click="downloadCNS()">{{ $t("Undertaking") }}</button>
            </div>

            <div class="startBtn">
              <button @click="startGameTest">
                {{ $t("Device_Test")}}
              </button>
            </div>

            <div class="startBtn">
              <button @click="sendEnterGame" 
                :disabled="now < gameStartTime || now > gameEndTime"
                :title="timeTip"
                >
                {{ $t("START GAME")}}
              </button>
            </div>

            <div v-if="cd_time > 0" class="cd_time">
              <div v-if="cd_time>3600*24">
                <label>{{ days }}</label>
                <label> {{$t("Days")}} </label>
              </div>
              <div v-if="cd_time > 3600">
                <label>{{ hours }}</label>
                <label> {{$t("Hours")}} </label>
              </div>
              <div v-if="cd_time > 60">
                <label>{{ minutes }}</label>
                <label> {{$t("Minutes")}} </label>
              </div>
              <div v-if="cd_time > 0">
                <label>{{ seconds }}</label>
                <label> {{$t("Seconds")}} </label>
              </div>                
            </div>
            <label class="timeTip">{{ timeTip }}</label>

        </div>
  
      <LeapPopup
        v-show="maskBox"
        @onOK="logOut"
        :title="this.$t('Session expired!')"
        :content='this.$t("Session timeout, please login again")'
        :cancelButtonTxt='this.$t("Cancel")'
        :okButtonTxt='this.$t("Re login")'
        :isConfirm="false"
      ></LeapPopup>
    </div>
  </template>
  
  <script>
  import LeapPopup from "../../common/LeapPopup.vue";
  import {downloadFileFromBlob} from "@/utils/file";

  export default {
    components: {
      LeapPopup,
    },
  
    props: {
      eventInfo: Object,
    },
  
    data() {
      return {
        loading: false,
        // 登录过期弹窗
        maskBox: false,
  
        rankTwo_index: 0,
        // 初始化表格
        personalTable: [],
  
        // pagination2
        pageStart2: 1,
        pageSize2: 10,
        totalNum2: 0,
  
        // myPoints
        userName: "",
        level: "",
        stars: "",
        schoolName: "",
        userGrade: "",
        userId: "",

        userInfo: {
          channel: "",
        },
  
        startGameShow: true,
        logOutShow: true,
        startGameHint: "",
        logOutHint: "",
  
        /**
         * 这个值分渠道和用户,具体参考API返回值,用于排行榜搜索
         */
        gameId: "",
  
        // 固定值,从gameId中脱离出,防止被污染
        gameUserId: "",
  
        /**
         * mode为 0 blockly mode
         * mode为 1 python mode
         * 用于区分进入比赛按钮的url链接
         */
        mode: "",
  
        eventCode: this.eventInfo ? this.eventInfo.eventCode : 251014,
  
        channel: this.eventInfo ? this.eventInfo.channel : "2026",

        // 9月24日之后才显示下载按钮
        downloadStartTime: new Date("2026-09-23T00:00:00"),
        gameStartTime: null, // 倒计时,秒
        gameEndTime: null,

        timeTip: "",
        now: new Date(),

        cd_time: 0,
        days: 0,
        hours: 0,
        minutes: 0,
        seconds: 0,
      };
    },

    computed: {
      // 当前时间是否已到达下载开放时间
      showDownload() {
        return this.now >= this.downloadStartTime;
      },
    },
    
    methods: {
      // 退出登录
      logOut() {
        this.$http.getAxios.post("user/logout").then((res) => {
          var d = res.data;
  
          if (d.code == "0") {
            this.startGameShow = false;
            this.logOutShow = false;
            this.$router.push({ path: "/2026_global/login" });
  
            this.$notify.success({
              title: this.$t("SUCCESS"),
              message: this.$t("Log out succeed"),
            });
          } else {
            this.$notify.error({
              title: this.$t("ERROR"),
              message: "ERROR MSG: " + res.msg,
            });
          }
        });
      },
  
      // 开始游戏
      sendEnterGame() {
        this.$http
          .getAxios(`/user/enterGame`, {
            method: "post",
            data: {
              mode: this.userInfo.mode,
              gameId: this.userInfo.gameId,
              channel: this.channel, // 决赛
            },
          })
          .then((res) => {
            var res = res.data;
            if (res.code == "0") {
              let urls = process.env.GO_IDE 
                + "?highLevel=1&mode=" + this.userInfo.mode 
                + "&game=" + this.userInfo.gameId 
                + "&channel=" + this.channel;
  
              window.location.href = urls;
            } else if (res.code == "119") {
              this.$notify.error({
                title: this.$t("ERROR"),
                message: "CAN'T JOIN RACE",
              });
            } else if (res.code == "49") {
              this.$notify.error({
                title: "ERROR",
                message: "RACE HAVEN'T START",
              });
            } else if (res.code == "50") {
              this.$notify.error({
                title: "ERROR",
                message: "RACE IS OVER",
              });
            } else if (res.code == "122") {
              this.$notify.error({
                title: "ERROR",
                message: "RACE DOESN'T EXIST",
              });
            } else if (res.code == "123") {
              this.$notify.error({
                title: "ERROR",
                message: "RACE IS UNDONE",
              });
            } else {
              this.$notify.error({
                title: "ERROR",
                message: "ERROR MSG: " + res.msg,
              });
            }
          });
      },

      getGroupName(gameId){
          if (!this.eventInfo || !this.eventInfo.eventGames) return "";
          const game = this.eventInfo.eventGames.find(g => g.gameId === gameId);
          return game ? this.$t(game.aliasName) : "";
      },

      // 获取用户成绩
      async getScoreANDlevel(val) {
        try {
          this.$http
            .getAxios("user/queryUserSchoolRanks", {
              method: "get",
              params: {
                gameId: val,
              },
            })
            .then((res) => {
              var c = res.data;
  
              if (c.code == "0") {
                // this.userName = c.data.lastName + c.data.firstName;
                this.userName = c.data.firstName;
                this.stars = c.data.userScore;
                this.level = c.data.totalLevel;
              } else {
                this.startGameShow = false;
                this.logOutShow = false;
                this.$notify.error({
                  title: "ERROR",
                  message: "LOGIN ERROR, PLEASE RELOGIN",
                });
              }
            });
        } catch (e) {
          this.$notify.error({
            title: "ERROR",
            message: "ERROR MSG: " + e,
          });
        }
      },
  
      // 检查进入游戏状态
      async gameStateCheck() {
        try {
          await this.$http
            .getAxios(`game/queryGameInfo`, {
              method: "get",
              params: {
                gameId: this.userInfo.gameId,
              },
            })
            .then((res) => {
              const _res = res.data;
  
              if (_res.code == 0) {
                this.gameStartTime = new Date(_res.data.startTimestamp * 1000);
                this.gameEndTime = new Date(_res.data.endTimestamp * 1000);
              } else {
                this.$notify.error({
                  title: this.$t("ERROR"),
                  message: "ERROR CODE: Getting Event Info Error",
                });
              }
            });
        } catch (e) {
          console.log(e);
        }
      },

      /**
       * 异步获取用户比赛信息
       */
      async getEventUser() {
          try {
          await this.$http
              .getAxios(`event/getEventUser`, {
              method: "get",
              params: {
                  eventCode: this.eventCode, // 预选赛
                  competeType: 0, // 全为0
              },
              })
              .then((res) => {
              var res = res.data;
  
              // 用户登录信息缺失
              if (res.code == "5") {
                  this.startGameShow = false;
                  this.logOutShow = false;
                  this.maskBox = true;
  
                  // 如果用户未注册此活动
              } else if (res.code == "120") {
                  // 调整[开始比赛]按钮样式
                  this.startGameShow = false;
                  this.logOutShow = true;
  
                  // 同步 code=120 的提示
                  this.startGameHint = this.$t("You haven't registered for this event.");
                  this.$notify.warning({
                  title: this.$t("Error"),
                  message: this.$t("You haven't registered for this event."),
                  });
                  this.$router.push({ path: "/2026_global" });
              } else if (res.code == "0") {
                  this.startGameShow = true;
                  this.logOutShow = true;
  
                  Object.assign(this.userInfo, res.data);
              
                  // 调用方法获取用户分数
                  this.getScoreANDlevel(this.userInfo.gameId);
                  // 检查是否可进入游戏
                  this.gameStateCheck();
              } else {
                  // 只要出错就报对应的错误信息
                  this.startGameShow = false;
                  this.logOutShow = false;
  
                  this.$notify.warning({
                  title: this.$t("Error"),
                  message: "Unknown Error: " + res.msg,
                  });
              }
              });
          } catch (e) {
          // 若未获取到登录ID信息,弹窗跳转
          this.$notify.error({
              title: this.$t("Error"),
              message: "Unknown Error: " + e,
          });
  
          this.maskBox = true;
          }
      },

      setTime() {
        this.now = new Date();
        // Game Not Start
        if(this.now < this.gameStartTime){
          this.cd_time = (this.gameStartTime - this.now) / 1000;
          this.timeTip = this.gameStartTime.toLocaleString();
        // In game
        } else if (this.now < this.gameEndTime ){
          this.cd_time = (this.gameEndTime - this.now) / 1000;
          this.timeTip =this.gameEndTime.toLocaleString();
        } else if(this.now > this.gameEndTime){
          this.cd_time = 0;
          this.timeTip = this.$t("The Global Finale of ICode Global Hackathon has ended");
        } else {
          this.cd_time = 0;
          this.timeTip = ""; 
        }
        
        const minute = 60;
        const hour = minute * 60;
        const day = hour * 24;

        this.days = Math.floor( this.cd_time / day);
        this.hours = Math.floor( this.cd_time % day / hour);
        this.minutes = Math.floor( this.cd_time % hour / minute);
        this.seconds = Math.floor( this.cd_time % minute);
      },

      startGameTest() {
        let gameId;
        if (this.userInfo.mode == '1') {
          gameId = 123007; // Python
        } else if (this.userInfo.mode == '2') {
          gameId = 123010; // C++
        } else {
          gameId = 123008; // Blockly
        }
        this.$http
            .getAxios(`/user/enterGame`, {
              method: "post",
              data: {
                mode: this.userInfo.mode,
                gameId: gameId,
                channel: this.channel, // 决赛
              },
            })
            .then((res) => {
              var res = res.data;
              if (res.code == "0") {
                let urls =
                    process.env.GO_IDE
                     + "?highLevel=1&mode=" + this.userInfo.mode 
                     + "&game=" + gameId
                     + "&channel=" + this.channel;

                window.location.href = urls;
              }
            });
      },
      downloadCNS(){
        if(this.$i18n.locale == "zh") {
          window.open("https://static.icode.org.cn/assets/2026/ICode_Global_Final_Commitment_Letter.pdf", "_blank");
          return;
        }
        window.open("https://static.icode.org.cn/assets/2026/ICode_Global_Final_Commitment_Letter_en.pdf", "_blank");
      },
      
      downloadEntryPass(){
        let canvas = document.createElement("canvas");
        canvas.width = 2482;
        canvas.height = 3509;
        
        let context = canvas.getContext("2d");

        context.fillStyle = "#15307d";
        context.font = "80px 微软雅黑";
        context.textAlign = "center";
        context.fill();

        var myImage = new Image();

        myImage.setAttribute("crossOrigin", "anonymous"); //解决图片跨域问题,也要放到赋值前，否贼大部分浏览器会报错
        
        if(this.$i18n.locale == "zh") {
          myImage.src = "https://static.icode.org.cn/assets/2026/ICode_2026_Global_Final_Invitation.png";
        } else {
          myImage.src = "https://static.icode.org.cn/assets/2026/ICode_2026_Global_Final_Invitation_en.png";
        }

        myImage.onload = () => {
          context.drawImage(myImage, 0, 0);
          
          context.fillText(this.userInfo.userFirstName, 1333, 1100);
          context.fillText(this.getGroupName(this.userInfo.gameId), 1333, 1255);
          
          
          let cloSize = "";
          if(this.userInfo.extraInfo) {
            cloSize = this.userInfo.extraInfo;
          }
          context.fillText(cloSize, 1333, 1565); // 衣服尺码
          
          let areaList = {
            310000: "上海 Shanghai",
            120000: "天津 Tianjing",
            810000: "香港 Hongkong"
          }
          let areaName = this.userInfo.areaId ? areaList[this.userInfo.areaId] : "";
          context.fillText(areaName, 1333, 1720); // 

          if(this.userInfo.schoolName.length > 10){
            context.font = (90 - this.userInfo.schoolName.length*2) + "px 微软雅黑";
          }
          context.fillText(this.userInfo.schoolName, 1333, 1410);

          context.font = "60px 微软雅黑";
          context.textAlign = "left";
          
          let userAccount = sessionStorage.getItem("userAccount");
          if(userAccount){
            context.fillText(userAccount, 650, 2950);
          }

          var base64 = canvas.toDataURL("image/png");
          this.$nextTick(() => {
            this.$forceUpdate();
            downloadFileFromBlob(base64, "EntryPass_" + this.userInfo.userFirstName + ".png");
          });
        };
      },

      async checkServerTime() {
        try {
          await this.$http.getAxios("foo/getTime", { method: "get" }).then((res) => {
            if (res.status == 200) {
              let timeGap = Math.abs(new Date().getTime() / 1000 - res.data);
              if (timeGap > 300) {
                this.$notify.error({
                  title: this.$t("Time_Not_Sync"),
                  message: this.$t("Time_Not_Sync_Message")
                });
              }
            } else {
              this.$notify.error({
                title: this.$t("Unable to connect to the server"),
                message: this.$t("Unable to connect to the server. Please check if your network is working properly."),
              });
            }
          });
        } catch (e) {
          console.log(e);
        }
      },
    },
  
    mounted() {
        this.checkServerTime();
        this.getEventUser();
        setInterval(() => this.setTime(), 1000)
    },

};
</script>
  
<style lang="scss">
.userinfo2026 {
    box-sizing: border-box;
    display: flex;
    flex-direction: row;
    align-items: center;
    justify-content: center;
    min-height: calc(100vh - 200px);
    background: url("../assets/h4-background-img-1.png") center / cover no-repeat;

    .left{
        flex: left;
        width: 55%;

        .title {
            margin-top: 5vh;
            margin-bottom: 5vh;
        }

        .infobox {
            background: white;
            border-radius: 10px;
            padding: 20px;

            display: flex;
            flex-direction: column;
            
            span {
                inline-size: 100%;
            }

            .tag {
                color: gray;
                font-size: 16px;
            }

            .value {
                color: #0d2c8e;
                font-size: 30px;
                margin-bottom: 20px;
            }
        }

    }

    .right {
        width: 40%;
        display: flex;
        flex-direction: column;
        align-items: center;
    
        .circle {
            margin: 3vh;
            width: 18vw;
            height: 18vw;
            background: white;
            border-radius: 50%;
            border: 2vw solid orange;

            display: flex;
            flex-direction: column;
            align-items: center;
            justify-content: center;

            .col {
              display: flex;
              flex-direction: column;
            
              .countdown {
                  font-size: 5vw;
                  font-weight: bold;
              }

              .scoreTitle {
                height: 1vw;
                font-size: 0.8vw;
                text-align: center;
                color: grey;
              }

              .score {
                  font-size: 6vw;
                  font-weight: bold;
                  text-align: center;
              }
            }
        }

        .startBtn {
          display: flex;
          flex-direction: column;
          align-items: center;
          margin: 1vh;

            button {
                width: 20vw;
                height: 3vw;
                min-height: 50px;
                min-width: 160px;
                border-radius: 5px;
                border: none;
                background: #007aff;

                font-size: large;
                font-weight: bold;
                color: white;
            }

            button:hover {
                background: blue;
            }

            button:disabled,
            button[disabled]{
              background-color: #cccccc;
              color: #666666;
            }
        }

        .zoomBtn {

          button {
                margin: 2vh;
                width: 20vw;
                height: 3vw;
                min-height: 50px;
                min-width: 160px;
                border-radius: 5px;
                border: none;
                background: #007aff;

                font-size: large;
                font-weight: bold;
                color: white;
            }

            button:hover {
                background: blue;
            }
        }
        .timeTip {
          margin: 1rem;
          color: #40c4ff;
        }

        .cd_time {
          width: 80%;
          display: flex;
          flex-direction: row;
          justify-content: space-evenly;

          div {
            display: flex;
            flex-direction: column;
            align-items: center;

            label {
              font-family: sans-serif;
              font-size: 1vw;
              color: #40c4ff;
            }

            label:first-child {
              font-size: 3vw;
            }
          }
        }
    }

}
</style>
  


// WEBPACK FOOTER //
// src/components/contest/2026_global/userIndex.vue