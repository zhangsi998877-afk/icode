<template>
  <div class="userIndex2026">
    <!-- <div style="z-index: 99;" class="btns navlink" v-if="cameraTest">
      <a @click="getCert">证书查询</a>
    </div> -->
    <div style="z-index: 99;" class="btns navlink" v-if="cameraTest">

      <a @click="toTestDialogShow = true">设备测试</a>
    </div>
    <!-- <div style="z-index: 99;" class="btns navlink2">
      <a @click="goTest()">模拟测试</a>
    </div> -->

    <div v-if="new Date() > entryTicketTime" style="z-index: 99; left: 230px" class="btns navlink">
      <a @click="downloadEntryCard()">下载参赛证</a>
    </div>

    <div v-if="new Date() > entryTicketTime" style="z-index: 99; left: 360px;" class="btns navlink">
      <a @click="downloadCNS()">
        下载承诺书
      </a>
    </div>

    <el-row class="userBox">
      <el-col :md="2"><div class="space"></div></el-col>

      <el-col :md="14" class="userIndex2026-left">
        <div class="slogan">
          <h2 style="font-size: 40px;">{{rank_title}}</h2>
        </div>
          <!-- <section class="rankType">
            <span
              v-if="showSchoolRank"
              :class="{ active: rank_type == 1 }"
              @click="personalRankSearch(1, pageSize2, eventGame[0].id)"
              >个人榜
            </span>
            <span
              v-if="showSchoolRank"
              :class="{ active: rank_type == 2 }"
              @click="schoolRankSearch(1, 10, eventCode)"
              >学校榜
            </span>
          </section> -->

        <div class="rankRangeTwo">
          <div v-for="item in eventGame" :key="item.gameId"><el-button
            :class="{active: (gameId == item.gameId && rank_type == 1)}"
            type="text"
            @click="personalRankSearch(1, pageSize2, item.gameId)"
            >{{ $t(item.aliasName) }}
          </el-button>
          </div>
          <div> 
            <el-button
              :class="{ active: rank_type == 2 }"
              type="text"
              @click="schoolRankSearch(1, 10, eventCode)"
              >学校榜
            </el-button>
          </div>
          
        </div>

        <div
          class="board"
          v-loading="loading"
          element-loading-text="读取数据中..."
          element-loading-spinner="el-icon-loading"
          element-loading-background="rgba(0, 0, 0, 0.7)"
          style="width:100%;"
        >
          <!-- 个人榜 -->
          <el-table v-if="rank_type == 1" class="tableCss" :data="personalTable" :row-class-name="tableRowClassName">
            <el-table-column
              prop="ranking"
              label="排名"
              width="100"
              align="center"
            ></el-table-column>
            <el-table-column
              prop="userName"
              label="姓名"
              width="180"
              align="center"
            ></el-table-column>
            <el-table-column
              prop="schoolName"
              label="学校"
              align="center"
            ></el-table-column>
            <el-table-column
              prop="totalScore"
              label="总成绩"
              width="100"
              align="center"
            >
            </el-table-column>
          </el-table>

          <!-- 学校榜 -->
          <el-table v-if="rank_type == 2" class="tableCss" :data="schoolRankData" :row-class-name="tableRowClassName">
            <el-table-column
              prop="rank"
              label="排名"
              width="70"
              align="center"
            ></el-table-column>
            <el-table-column
              prop="schoolCnName"
              label="学校"
              align="center"
            ></el-table-column>
            <el-table-column
              prop="totalScore"
              label="总成绩"
              width="80"
              align="center"
            >
            </el-table-column>
          </el-table>
        </div>

        <div
          class="pagination-container"
          v-loading="loading"
          element-loading-spinner="el-icon-loading"
          element-loading-background="rgba(0, 0, 0, 0.7)"
        >
          <!-- 个人榜 细分分组分页 -->
          <el-pagination
          v-if="rank_type == 1"
            layout="prev, pager, next"
            @current-change="handleCurrentChangePersonal"
            :current-page.sync="pageStart2"
            :page-size="pageSize2"
            :total="totalNum2"
          ></el-pagination>

          <el-pagination
          v-if="rank_type == 2"
            layout="prev, pager, next"
            @current-change="handleCurrentChangeSchool"
            :current-page.sync="pageStart"
            :page-size="pageSize"
            :total="totalNum"
          ></el-pagination>
        </div>
      </el-col>

      <el-col :md="1"><div class="space"></div></el-col>

      <el-col :md="5" class="userIndex2026-right">
        <div class="personalInfo">
          <div style="width:90%;">
            <section>
              <span>
                <el-tooltip content="账号名称" placement="left">
                  <img src="../../../assets/images/userNameLogo.png"/>
                </el-tooltip>
              </span>
              <span class="spanText">{{ userName ? userName : "/" }}</span>
            </section>
            <section>
              <span>
                <el-tooltip content="参赛组别" placement="left">
                  <img src="../../../assets/images/groupLogo.png"/>
                </el-tooltip>
              </span>
              <span class="spanText"> {{ groupName ? $t(groupName) : "/" }}</span>
            </section>
            <section>
              <span>
                <el-tooltip content="学校" placement="left">
                  <img src="../../../assets/images/school-icon.png"/>
                </el-tooltip>
              </span>
              <span class="spanText" style="font-size: 18px;"> {{ schoolName ? schoolName : "/" }}</span>
            </section>

            <section>
              <span>
                <el-tooltip content="赛场" placement="left">
                  <img src="../../../assets/images/groupLogo.png" width="32px"/>
                </el-tooltip>
              </span>
              <span class="spanText" style="font-size: 18px;"> {{ areaName ? areaName : "/" }}</span>
            </section>

          </div>
          <div style="width:10%; align-items:flex-end; margin-right: 10px;">
            <el-tooltip content="登出账号" placement="bottom">
              <img src="../../../assets/images/exitBtn.png" width="100%" @click="logOut" style="cursor: pointer;"/>
            </el-tooltip>
          </div>
          
          
        </div>
        <div class="announcement">
          <div class="announcementTitle">
            比赛公告
          </div>
          <div class="announcement-Carousel">
            <span style="font-size:12px;"
              v-html="notice"
            ></span>
          </div>
        </div>

        <div class="myPoints">
          <span class="scoreTitle">当前得分</span>
          <span class="scoreNum">{{ stars ? stars : "/" }}</span>
        </div>

        <div class="controlbtn">
          <div class="btn startbtn-non" v-show="startBtnState == 0 || startBtnState == 2">
            <el-tooltip :content="startGameHint" placement="top">
              <span>{{timeTip}}</span>
            </el-tooltip>
          </div>
          <div class="btn startbtn" v-show="startBtnState == 1"  
            @click="showRacePwdHandle()">
            <el-tooltip :content="startGameHint" placement="top">
              <span>输入比赛密码</span>
            </el-tooltip>
          </div>
          <div class="btn startbtn" v-show="startBtnState == 3"  
            @click="goGameHandle()">
            <el-tooltip :content="startGameHint" placement="top">
              <span>进入比赛</span>
            </el-tooltip>
          </div>
          <div class="btn startbtn-non" v-show="startBtnState == 4">
            <el-tooltip :content="startGameHint" placement="top">
              <span>比赛已结束</span>
            </el-tooltip>
          </div>
          <div class="startbtn-non" v-show="startBtnState == 5" @click="logOut()">
            <el-tooltip :content="startGameHint" placement="top">
              <span>重新登录</span>
            </el-tooltip>
          </div>
        </div>
      </el-col>

      <el-col :md="2"><div class="space"></div></el-col>
    </el-row>

    <LeapPopup
      v-show="maskBox"
      @onOK="logOut"
      :title="$t(`obj.timeout01`)"
      :content="$t(`obj.timeout02`)"
      :cancelButtonTxt="$t(`obj.timeout04`)"
      :okButtonTxt="$t(`obj.timeout03`)"
      :isConfirm="false"
    ></LeapPopup>
    <div class="container">
      <el-dialog
      :visible = "toTestDialogShow"
      title="注意事项"
      center
        width="600px"
        height="500px"
        style="font-size:3em"
      >
        <div class="toTestDialog">
          <!-- <p>
            您即将进行摄像头测试，该活动仅用于测试摄像头设备，请保证您在答题时摄像头处于开启状态。活动中的题目与正式题目无关。
          </p> -->
          <p>
            您即将进行设备测试，该活动仅用于测试设备能够正常运行代码，请在比赛前完成代码运行测试，活动中的题目与正式题目无关。
          </p>
          <el-button type="primary" @click="sendEnterCameraTest()"
          >我知道了</el-button
          >
        </div>
      </el-dialog>

      <el-dialog
      :visible.sync = "TimeLimitNoticeShow"
      title="重要提示"
      center
        width="600px"
        height="500px"
        style="font-size:3em"
      >
        <div class="toTestDialog">
          <p>
            该比赛为限时赛，从第一次进入比赛时开始计时，60分钟后比赛自动结束，将不能再进入比赛。比赛进行期间，你可以多次进入或离开比赛。离开比赛时，计时仍将继续。是否确认现在开始比赛？
          </p>
          <p style="font-weight: bold;">
            若您已进入过比赛，请忽略此提示。
          </p>
          <el-button type="info" @click="TimeLimitNoticeShow=false" style="margin-bottom: 0; font-size:20px;"><b>暂不开始</b></el-button>
          <el-button type="primary" @click="goGame()" style="font-size:20px;"><b>立即开始</b></el-button>
        </div>
      </el-dialog>
    </div>
    
    <RacePassword
      ref="rp"
      v-show="RacePasswordShow"
      @onConfirm="rp_confirm_early"
      @onReInput="rp_reInput"
      @onCancel="rp_cancel"
    />

  </div>
</template>

<script>
import LeapPopup from "../../common/LeapPopup.vue";
import RacePassword from "../../common/racePassword.vue";

export default {
  components: { 
    LeapPopup,
    RacePassword
  },

  props: {
    eventInfo: Object,
  },

  data() {
    return {
      channel: this.eventInfo.channel,
      rank_title: this.eventInfo.rankTitle || this.eventInfo.eventTitle,
      eventCode: this.eventInfo.eventCode,
      showSchoolRank: this.eventInfo.config.showSchoolRank,
      eventGame: [],
      notice:  this.$t(this.eventInfo.eventExplain),
      cameraTest: this.eventInfo.config.cameraTest,
      loading: false,
      toTestDialogShow: false,
      NeedRacePassword: this.eventInfo.config.needPsw,
      timeLimit: this.eventInfo.config.timeLimit,

      RacePasswordShow:false,
      TimeLimitNoticeShow: false,
      pswWindowShow:false,
      isPswRight: false,
      
      
      // 登录过期弹窗
      maskBox: false,

      rank_type: 1,
      gameId: 0,
      // 初始化表格
      personalTable: [],
      schoolRankData: [],

      // 学校榜数据
      pageStart: 1,
      pageSize: 10,
      totalNum: 0,

      // 选手榜数据
      pageStart2: 1,
      pageSize2: 10,
      totalNum2: 0,

      // myPoints
      userName: "",
      userGrade: null,
      userMobile: null,
      userAccount: null,

      groupName: "",
      stars: "",
      room: "",

      schoolName: "",
      areaName: "", // 参赛场地

      // startGameShow: false,
      // logOutShow: true,
      startGameHint: "",
      logOutHint: "",

      /**
       * 这个值分渠道和用户，具体参考API返回值，用于排行榜搜索
       */
      gameId: "",

      // 固定值，从gameId中脱离出，防止被污染
      gameUserId: "",

      /**
       * mode为 0 积木模式
       * mode为 1 python模式
       * 用于区分进入比赛按钮的url链接
       */
      mode: "",

      entryTicketTime: new Date(2026, 6, 24),

      gameStartTime: null, // 倒计时,秒
      gameEndTime: null,

      timeTip: "",
      now: new Date(),

      cd_time: 0,
      days: 0,
      hours: 0,
      minutes: 0,
      seconds: 0,

      startBtnState: 0 // 0：比赛开始10分钟前；1：比赛开始前10分钟内及开始后，没有输入密码；2：比赛开始前10分钟内，已输入密码；3：比赛已开始，已输入密码。
    };
  },

  methods: {

    // 用接口（getEventUser）获取选手信息
    getUserInfo() {
      try {
        this.$http
          .getAxios("event/getEventUser", {
            method: "get",
            params: {
              eventCode: this.eventCode,
            },
          })
          .then((res) => {
            let c = res.data;
            this.userName = c.data.userFirstName;
            this.groupName = this.getGroup(c.data.gameId);
            this.schoolName = c.data.schoolName;
            this.areaName = c.data.areaName || c.data.channel || "/"; // 用channel记录场地
            this.userGrade = c.data.userGrade;
          });
      } catch (error) {
        this.$notify.error({
          title: "ERROR",
          message: "错误信息：" + error,
        });
      }
    },
    tableRowClassName({row, rowIndex}) {
        if (row.ranking == 1 || row.rank == 1) {
          return 'gold-row';
        } else if (row.ranking == 2 || row.rank == 2) {
          return 'silver-row';
        }
        else if (row.ranking == 3 || row.rank == 3) {
          return 'bronze-row';
        }
        else if (rowIndex % 2 == 0) {
          return 'even-row';
        }
        else if (rowIndex % 2 == 1) {
          return 'odd-row';
        }
        return '';
      },

    // 提前输入密码  
    rp_confirm_early(val) {
      try {
        this.$http
          .getAxios("user/checkGamePassword", {
            method: "get",
            params: {
              gameId: this.gameUserId,
              password: val,
            },
          })
          .then((res) => {
            const _res = res.data;
            if (_res.code == 0) {
              // 存入session
              sessionStorage.setItem("gamePsw", val);
              // GOGAME
              this.RacePasswordShow = false;
              this.isPswRight = true;
              this.$notify.success({
                title: "密码正确",
                message: "密码输入正确，请耐心等待比赛开始。",
              });
            } else {
              this.$refs.rp.setReInput(true);
            }
          });
      } catch (e) {
        console.log("rp_error", e);
      }
    },


    // 开始比赛后才能输入密码
    rp_confirm(val) {
      try {
        this.$http
          .getAxios("user/checkGamePassword", {
            method: "get",
            params: {
              gameId: this.gameUserId,
              password: val,
            },
          })
          .then((res) => {
            const _res = res.data;
            if (_res.code == 0) {
              // 存入session
              sessionStorage.setItem("gamePsw", val);
              // GOGAME
              this.goGameHandle();
            } else {
              this.$refs.rp.setReInput(true);
            }
          });
      } catch (e) {
        console.log("rp_error", e);
      }
    },
    rp_cancel() {
      this.$refs.rp.setCancel();
    },
    rp_reInput() {
      this.$refs.rp.setReInput(false);
    },
    showRacePwdHandle() {
      let temp = sessionStorage.getItem("gamePsw");
      if (!!temp) {
        this.$refs.rp.setPassword(temp);
      }
      this.RacePasswordShow = true;
    },
    goGameHandle() {
      if (this.timeLimit) {
        this.RacePasswordShow = false;
        this.TimeLimitNoticeShow = true;
      } 
      else {
        this.goGame();
      }
      
    },

    handleCurrentChangePersonal(val) {
      this.personalRankSearch(val, this.pageSize2, this.gameId);
    },

    handleCurrentChangeSchool(val) {
      this.schoolRankSearch(val, this.pageSize, this.eventCode);
    },

    goTest() {
      window.open('https://c.icode.org.cn/2024_test/', '_blank')      
    },

    getCert() {
      window.open('https://home.icode.org.cn/myPage', '_blank')
    },

    downloadCNS(){
      window.open("https://c.icode.org.cn/contests/2026/LetterofCommitment.pdf", "_blank");
    },

    downloadEntryCard(){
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
      myImage.src = "https://static.icode.org.cn/" + "assets/2026/ChinaFinalEntryCard.png";

      myImage.onload = () => {
        context.drawImage(myImage, 0, 0);
        
        context.fillText(this.userName, 1333, 990);
        context.fillText(this.groupName, 1333, 1145);
        context.fillText(this.userGrade, 1333, 1460);
        context.fillText(this.areaName, 1333, 1620);
        
        const timeTabe = {
          1: "8月1日 10:30-11:30",
          2: "8月1日 08:30-09:30",
          11:  "8月1日 14:00-15:00",
          12:  "8月1日 14:00-15:00",
          21:  "8月1日 10:30-11:30",
          22:  "8月1日 08:30-09:30",
        }

        context.fillText(timeTabe[this.gameUserId%100], 1333, 1780);

        if(this.schoolName.length > 10){
          context.font = (90 - this.schoolName.length*2) + "px 微软雅黑";
        }
        context.fillText(this.schoolName, 1333, 1300);

        context.font = "60px 微软雅黑";
        context.textAlign = "left";
        
        let userAccount = sessionStorage.getItem("userAccount");
        if(userAccount){
          context.fillText(userAccount, 530, 2925);
        }

        var base64 = canvas.toDataURL("image/png");
        this.$nextTick(() => {
          this.$forceUpdate();
          this.downloadFileHandle(base64, "ICode参赛证_" + this.userName + ".png");
        });
      };
    },

    downloadFileHandle(path, name) {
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
    },

    // 退出登录
    logOut() {
      this.$http.getAxios.post("user/logout").then((res) => {
        var d = res.data;

        if (d.code == "0") {
          // this.startGameShow = false;
          // this.logOutShow = false;
          this.$router.push({ path: "/"+this.$data.channel });

          this.$notify.success({
            title: "成功",
            message: "退出登录成功",
          });
        } else {
          this.$notify.error({
            title: this.$t("Error"),
            message: "错误信息：" + res.msg,
          });
        }
      });
    },

    // 计算倒计时
    setTime() {
      this.now = new Date();
      const minute = 60;
      const hour = minute * 60;
      const day = hour * 24;
      const pswTime = 10; // 密码输入时间：10分钟
      // Game Not Start
      if (this.gameStartTime != null) {
        if((this.gameStartTime - this.now)/1000 > pswTime*60){
          this.cd_time = (this.gameStartTime - this.now) / 1000;
          this.days = Math.floor( this.cd_time / day);
          this.hours = Math.floor( this.cd_time % day / hour);
          this.minutes = Math.floor( this.cd_time % hour / minute);
          this.seconds = Math.floor( this.cd_time % minute);
          if (this.days >= 1) {
            this.timeTip = "倒计时:" + this.days + "天后";
          }
          else if (this.hours >= 1){
            this.timeTip = "倒计时:" + this.hours + "时" + this.minutes + "分";
          }
          else if (this.minutes >= 1){
            this.timeTip = "倒计时:" + this.minutes + "分" + this.seconds + "秒";
          }
          else {
            this.timeTip = "倒计时:" + this.seconds + "秒";
          }
          this.startBtnState = 0;
          this.startGameHint = "赛前" + pswTime + "分钟可输入比赛密码，敬请等待";
          // this.timeTip = this.$t("Starts at") + this.gameStartTime.toString();
        // In game
        } else if (this.isPswRight == false) {
          this.pswWindowShow = true;
          this.startBtnState = 1;
          this.startGameHint = "点击输入比赛密码，密码将由现场监考老师公布";
        } else {
          if(this.now< this.gameStartTime){
            this.cd_time = (this.gameStartTime - this.now) / 1000;
            this.days = Math.floor( this.cd_time / day);
            this.hours = Math.floor( this.cd_time % day / hour);
            this.minutes = Math.floor( this.cd_time % hour / minute);
            this.seconds = Math.floor( this.cd_time % minute);
            if (this.days >= 1) {
              this.timeTip = "倒计时:" + this.days + "天后";
            }
            else if (this.hours >= 1){
              this.timeTip = "倒计时:" + this.hours + "时" + this.minutes + "分";
            }
            else if (this.minutes >= 1){
              this.timeTip = "倒计时:" + this.minutes + "分" + this.seconds + "秒";
            }
            else {
              this.timeTip = "倒计时:" + this.seconds + "秒";
            }
            this.startBtnState = 2;
            this.startGameHint = "您已输入正确的比赛密码，请静待比赛开始";
          } 
          else if (this.now < this.gameEndTime ){
            this.startBtnState = 3;
            this.startGameHint = "点击进入比赛页面";
          } else if(this.now > this.gameEndTime){
            this.startBtnState = 4;
            this.startGameHint = "比赛已结束，不能再进入";
          } else {
            this.startBtnState = 5;
            this.startGameHint = "用户或比赛信息有误，请重新登录";
          }
        }
      }
      else{
        this.startBtnState = 5;
        this.startGameHint = "用户或比赛信息有误，请重新登录";
      }
      
    },

    // 开始游戏
    sendEnterGame() {
      this.$http
        .getAxios(`/user/enterGame`, {
          method: "post",
          data: {
            mode: this.mode,
            gameId: this.gameUserId,
            channel: this.channel, // 决赛
          },
        })
        .then((res) => {
          var res = res.data;
          if (res.code == "0") {
            let urls =
              process.env.GO_IDE +
              "?highLevel=1&mode=" +
              this.mode +
              "&game=" +
              this.gameUserId +
              "&channel=" +
              this.channel;

            window.location.href = urls;
          } else if (res.code == "119") {
            this.$notify.error({
              title: this.$t("Error"),
              message: "您不可以参加该比赛",
            });
          } else if (res.code == "49") {
            this.$notify.error({
              title: this.$t("Error"),
              message: "比赛未开始",
            });
          } else if (res.code == "50") {
            this.$notify.error({
              title: this.$t("Error"),
              message: "比赛已结束",
            });
          } else if (res.code == "122") {
            this.$notify.error({
              title: this.$t("Error"),
              message: "比赛不存在，请联系ICode管理员",
            });
          } else if (res.code == "123") {
            this.$notify.error({
              title: this.$t("Error"),
              message: "比赛未配置完成，有疑问请联系ICode管理员",
            });
          } else {
            this.$notify.error({
              title: this.$t("Error"),
              message: "错误信息：" + res.msg,
            });
          }
        });
    },
    getGroup(gameId) {
      let gameName = "";
      this.eventGame.forEach(function(element) {
          if (element.gameId == gameId) {
            gameName = element.aliasName;
          }
        });
      return gameName;
    },

     // 获取学校榜信息
    async schoolRankSearch(pageStart, size, eventCode) {
      this.schoolRankData = [];
      this.rank_type = 2;
      this.loading = true;

      setTimeout(() => {
        try {
          this.$http.getAxios
            .get("rank/querySchoolLeaderboard", {
              params: {
                pageStart: pageStart,
                pageSize: size,
                eventCode: eventCode,
              },
            })
            .then((res) => {
              var res = res.data;

              if (res.code == "0") {
                this.schoolRankData = res.data;
                this.pageStart = pageStart;
                this.totalNum = res.total > 1000 ? 1000 : res.total;
              } else {
                this.$notify.error({
                  title: this.$t("Error"),
                  message: "出错信息：" + res.msg,
                });
              }
            });
        } catch (error) {
          this.$notify.error({
            title: this.$t("Error"),
            message: "出错信息" + " ： " + error,
          });
        }

        this.loading = false;
      }, 1000);
    },

    sendEnterCameraTest() {
      this.toTestDialogShow = false
      let gameId
      if(this.mode == '0'){
        gameId = 123008
      }else if(this.mode == '1'){
        gameId = 123007
      } else if (this.mode == '2') {
        gameId = 123010
      }
      this.$http
          .getAxios(`/user/enterGame`, {
            method: "post",
            data: {
              mode: this.mode,
              gameId: gameId,
              channel: this.channel, // 决赛
            },
          })
          .then((res) => {
            var res = res.data;
            if (res.code == "0") {
              let urls =
                  process.env.GO_IDE +
                  "?highLevel=1&mode=" +
                  this.mode +
                  "&game=" +
                  gameId +
                  "&channel=" +
                  this.channel;

              window.location.href = urls;
            } else if (res.code == "119") {
              this.$notify.error({
                title: this.$t("Error"),
                message: "您不可以参加该活动",
              });
            } else if (res.code == "49") {
              this.$notify.error({
                title: this.$t("Error"),
                message: "活动未开始",
              });
            } else if (res.code == "50") {
              this.$notify.error({
                title: this.$t("Error"),
                message: "活动已结束",
              });
            } else if (res.code == "122") {
              this.$notify.error({
                title: this.$t("Error"),
                message: "活动不存在，请联系活动管理员",
              });
            } else if (res.code == "123") {
              this.$notify.error({
                title: this.$t("Error"),
                message: "活动未配置完成，有疑问请联系活动管理员",
              });
            } else {
              this.$notify.error({
                title: this.$t("Error"),
                message: "错误信息：" + res.msg,
              });
            }
          });
    },

    // 获取用户成绩
    async getScoreANDRoom(val) {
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
              this.stars = c.data.userScore;
            } else {
              this.startBtnState = 5;
              this.startGameHint = "登录出错！请重新登录";
              // this.logOutShow = false;
              this.$notify.error({
                title: this.$t("Error"),
                message: this.$t("Login_Failed_Message"),
              });
            }
          });
      } catch (error) {
        this.$notify.error({
          title: "ERROR",
          message: "错误信息：" + error,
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
              gameId: this.gameUserId,
            },
          })
          .then((res) => {
            const _res = res.data;

            if (_res.code == 0) {
              this.gameStartTime = new Date(_res.data.startTimestamp * 1000);
              this.gameEndTime = new Date(_res.data.endTimestamp * 1000);

              console.log("gameStartTime", this.gameStartTime);
              console.log("gameEndTime", this.gameEndTime)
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

    async personalRankSearch(pageStart, pageSize, gameId) {
      this.loading = true;

    try {
        this.personalTable = [];
        this.totalNum2 = 0;
        

        this.$http.getAxios
            .get("game/queryRankData", {
                params: {
                    pageStart: pageStart,
                    pageSize: pageSize,
                    gameId: gameId,
                },
            })
            .then((res) => {
                var res = res.data;
                this.gameId = gameId;
                this.rank_type = 1;
                setTimeout(() => {
                    if (res.code == "0") {
                        this.personalTable = res.data;
                        this.pageStart2 = pageStart;
                        this.totalNum2 = res.total > 1000 ? 1000 : res.total;
                        this.gameId = gameId;

                    } else {
                        this.$notify.error({
                            title: this.$t("Error"),
                            message: "出错信息：" + res.msg,
                        });
                    }

                    this.loading = false;
                }, 1000);
            });
      } catch (error) {
          this.$notify.error({
              title: this.$t("Error"),
              message: "出错信息" + " ： " + error,
          });
      }
    },
  },

  created(){
    this.goGame = this.$lodash.throttle(this.sendEnterGame, 2000);
  },

  mounted() {
    var i = 0;
    this.getUserInfo();
    this.gameUserId = sessionStorage.getItem(this.channel+"Login");
    this.mode = sessionStorage.getItem("mode");
    this.eventGame = JSON.parse(sessionStorage.getItem("eventGames"));

    if (this.gameUserId === null) {
      this.maskBox = true;
      this.startBtnState = 5;
      this.startGameHint = "用户信息缺失，请重新登录";
    } else {
      this.getScoreANDRoom(this.gameUserId);
      this.gameStateCheck();
      this.personalRankSearch(1, 10, this.gameUserId);
    }
    setInterval(() => this.setTime(), 1000);
  },
};
</script>

<style lang="scss">
.userIndex2026 {
  background: url("../../../assets/images/rankBg.png") center / cover no-repeat;
  width: 100%;
  min-height: calc(100vh - 80px);
  padding-top: 5em;
  .container {
    .toTestDialog {
      p {
        margin: 0 25px;
        padding-bottom: 20px;
        display: block;
        font-size: 18px;
        text-indent: 40px;
      }

      .el-button {
        width: 50%;
        border-radius: 30px;
        margin: 20px 25%;
      }
    }
    
  }
  .userBox {
    margin-top: 2rem;
  }

  .space {
    background: unset;
    min-height: 36px;
  }
  .btn {
    cursor: pointer;
  }

  .navlink {
    position:fixed;
    top: 12px;
    left: 120px;
    padding: 5px 10px;
    font-size: 18px;
    color: rgb(59, 232, 255);
    margin-right: 20px;
    border: 2px solid rgb(59, 232, 255);
    border-radius: 5px;
    box-shadow: 0px 0px 2px 2px rgba(59, 232, 255,0.3);
    transition: 0.4s ease;
    cursor: pointer;
    &:hover {
      background: #333;
      a {
        text-decoration: none;
        color: #fff;
      }
    }
  }

  .navlink2 {
    position:fixed;
    top: 12px;
    left: 235px;
    padding: 5px 10px;
    font-size: 18px;
    color: rgb(59, 232, 255);
    margin-right: 20px;
    border: 2px solid rgb(59, 232, 255);
    border-radius: 5px;
    box-shadow: 0px 0px 2px 2px rgba(59, 232, 255,0.3);
    transition: 0.4s ease;
    cursor: pointer;
    &:hover {
      background: #333;
      a {
        color: #fff;
      }
    }
  }

  &-left {
    position: relative;
    margin-bottom: 2em;
    transition: 0.7s ease all;

    .slogan {

      text-align: left;
      color: #f2f2f2;
      font-size: 36px;
      line-height: 3rem;
      margin-bottom: 20px;
      text-shadow: 0px 2px 5px #333;
    }



    .rankType {
      width: 50%;
      cursor: pointer;
      margin: 0 25%;
      display: flex;
      align-items: center;
      justify-content: space-between;
      font-size: 25px;
      font-weight: bold;
      margin-bottom: 1em;
      color: #fded439a;
      .active {
        color: #fded43;
      }
    }
    .rankRangeTwo {
      margin-bottom: 1em;
      display: flex;
      flex-direction: row;
      flex-wrap: wrap;
      justify-content: start;
      align-items: left;
      

      button {
        color: #fff;
        font-weight: bold;
        font-size: 22px;
        transition: 0.4s ease;
        margin-right: 30px;
        text-shadow: 0px 2px 5px #333;

        &:hover {
          color: #fdec43;
          text-shadow: 0px 2px 5px rgb(23, 189, 255);
        }
      }

      .active {
        color: #fdec43;
        text-shadow: 0px 2px 5px rgb(23, 189, 255);
      }
    }

    .board {
      border: none;
      // border: 1px solid rgba(40, 186, 208, 0.9);
      // border-radius: 5px;
      width: 100%;
      margin: 0 0;

      .tableCss {
        border: 2px solid rgba(255,255,255, 1);
        border-radius: 10px;
      }

      // 修改board标签中的el-table元素属性
      .el-table {
        background-color: rgba(30,30,30,0.5);
        .gold-row {
          background: #ebb133;
          font-weight: bold;
          text-shadow: 0px 0px 2px #333;
        }
        .silver-row {
          background: #c1bfbf;
          font-weight: bold;
          text-shadow: 0px 0px 2px #333;
        }
        .bronze-row {
          background: #a8714d;
          font-weight: bold;
          text-shadow: 0px 0px 2px #333;
        }
        .even-row {
          background: #3764a3;
        }

        .odd-row {
          background: #37448b;
        }

        td {
          border: none;
          background-color: rgba(0,0,0,0);
          color: #fff;
          font-size: 18px;
        }
        
        // 背景色
        // tr {
        //   background-color: rgba(85, 136, 255, 0.25);
        //   padding: 10px;
        //   border-radius: 10px;
        //   border:none;
          
        // }
        th {
          background-color: rgb(15, 41, 70);
          font-size: 18px;
          color: #fff;
          border:none;
        }

        


        

        // 暂无数据 表现
        &__empty-block {
          background-color: rgba(36, 84, 150, 0.737);

          span {
            color: #fff;
            font-size: 18px;
            border: none;
          }
        }

        // // 去除hover白底颜色
        // &__body tr:hover > td {
        //   background-color: unset;
        // }
      }
    }

    .pagination-container {
      text-align: center;
      padding: 1.5em 0 1.5em 0;
      width: 100%;
      margin: 0 0;

      button {
        background: transparent;
        color: white;

        i.el-icon {
          font-size: 20px;
        }
      }

      ul {
        border: none;

        li {
          background: transparent !important;
          color: white;
          font-size: 14px;
          border-bottom: none;

          &.active {
            color: #fdec43;
          }
        }
      }

      .el-pagination {
        button:disabled {
          background-color: unset;
        }
      }
    }
  }

  &-right {
    min-height: calc(90vh);
    .personalInfo {
      display:flex;
      justify-content: start;
      margin-top:25px;
      width: 100%;
      border: 2px solid rgba(255,255,255, 1);
      border-radius: 10px;
      padding: 10px 0;
      background: #1e71b7;
      section {
        margin: 0 10px;
        width: 100%;
        height: 30px;
        display:flex;
        justify-content: start;
        img {
          height: 100%;
        }
        span {
          // display: block;
          font-size: 20px;
          color: white;
          font-weight: bold;
          line-height: 30px;
          overflow:hidden;
          text-overflow:ellipsis;
          white-space:nowrap;
        }
      }
      .exitButton {
        
        right: 10px;
        bottom: 10px;
        width:30px;
      }

      // &-zone {
      //   width: 330px;
      //   height: 100%;
      //   margin: 0 auto;
      //   padding: 70px 0;

        
      // }

      &-left {
        float: left;
        color: #0ff;
      }

      &-right {
        float: right;
        color: #fff;
      }
    }
    .announcement {
      margin-top:30px;
      // height: 300px;
      padding-bottom: 20px;
      width: 100%;
      border: 2px solid rgba(255,255,255, 1);
      border-radius: 10px;
      // padding: 10px 0;
      // padding-top: -10px;
      background: #1e71b7;
      .announcementTitle {
        margin-left:20%;
        width: 60%;
        border: 2px solid rgba(255,255,255, 1);
        border-radius: 10px;
        background: #08253c;
        margin-top:-10px;
        font-size:20px;
        font-weight:bold;
        line-height: 30px;
        color:#fff;
        text-align: center;
      }


      &-Carousel {
        margin-left:5%;
        width: 90%;
        min-height: 150px;
        border: 2px solid rgba(255,255,255, 1);
        border-radius: 10px;
        background: #bee7ff;
        font-size:16px;
        // font-weight:bold;
        padding-bottom: 10px;
        margin-top:5px;
        line-height: 22px;
        color:rgb(0, 0, 0);
        // text-align: center;
        // margin-top: 100px;
        // width: 400px;
        // padding-top: 110px;
       

        span,
        p {
          display:block;
          margin-left:10px;
          margin-top:5px;
          width: calc(100% - 20px);
          font-size: 16px;
          color: #252525;
          text-indent: 2em;
        }

        .announcement-Carousel {
          min-height: 360px;
          padding: 10px 20px;
          overflow-y: auto;
        }
      }
    }

    .myPoints {
      margin-top:20px;
      padding-bottom: 10px;
      width: 100%;

      span {
        display: block;
        width: 100%;
        text-align:center;
      }
      .scoreTitle {
        color: #fff;
        font-size: 24px;
        font-weight:bold;
      }
      .scoreNum {
        margin-top: 10px;
        color: #fff;
        font-size: 72px;
        font-weight:bolder;
      }
    }

    .controlbtn {
      position: relative;
      text-align: center;
      margin-bottom: 4rem;

      .startbtn,
      .startbtn-non {
        margin-top:20px;
        width: 70%;
        margin-left: 15%;
        border-radius: 10px;
        // vertical-align: middle;
        span {
          font-size: 22px;
          font-weight: bold;
          line-height: 60px;
          transition: 0.25s ease;
        }
      }
      .startbtn {
        border: 2px solid #00ffff;
        background: linear-gradient(to bottom, #31aff9, #2779e5);
        box-shadow: 0px 0px 5px #333;
        
        span {
          color: #fff;
          
        }
        &:hover {
          scale: 1.05;
          border: 2px solid #ffffff;
          background: linear-gradient(to bottom, #eff931, #e5bc27);
          span {
            cursor: pointer;
            color: #353535;
            
          }
        }
      }
      .startbtn-non {
        border: 2px solid rgb(168, 168, 168);
        background: linear-gradient(to bottom, #898989, #3e3e3e);
        box-shadow: none;
        cursor: not-allowed;
        span {
          
          color: rgb(168, 168, 168);
        }
      }
    }
  }
}
</style>



// WEBPACK FOOTER //
// src/components/contest/2026_final/userIndex.vue