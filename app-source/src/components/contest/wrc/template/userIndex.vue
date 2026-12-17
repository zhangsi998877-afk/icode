<template>
  <div class="wrc-userIndex" :style="getBgImg()">

    <!-- 
    <div class="btns navlink" style="left:240px">
      <el-dropdown>
        <a>
          网络监考
        </a>
        <el-dropdown-menu slot="dropdown">
          <el-dropdown-item style="padding: 0; margin:0 ;">
            <img style="width:320px" :src="'https://static.icode.org.cn/data/test.jpg'"/>
          </el-dropdown-item>
        </el-dropdown-menu>
      </el-dropdown>
    </div>
     -->
    <div class="userBox">
      <div class="userIndex-right">

        <!-- 公告 -->
        <div class="announcement">
          <div class="announcementText">
            <span v-html="eventInfo.eventExplain"></span>
          </div>
        </div>

        <!-- 分数 -->
        <div class="myPoints">
          <div class="myPoints-zone">
            <section>
              <span class="myPoints-left">学校</span>
              <span class="myPoints-right"> {{ schoolName ? schoolName : "/" }}</span>
            </section>

            <section>
              <span class="myPoints-left">我的姓名</span>
              <span class="myPoints-right"> {{ name ? name : "/" }}</span>
            </section>

            <section>
              <span class="myPoints-left">参赛组别</span>
              <span class="myPoints-right"> {{ level ? level : "/" }}</span>
            </section>
            <section>
              <span class="myPoints-left">我的分数</span>

              <span class="myPoints-right">
                <i class="el-icon-star-on" style="color: rgb(253, 228, 24)"></i>
                {{ score ? score : "/" }}</span
              >
            </section>
          </div>
        </div>

        <div class="controlbtn">
          <div class="btn startbtn-non" v-show="startBtnState == 0 || startBtnState == 2 || startBtnState == 6">
            <el-tooltip :content="startGameHint" placement="top">
              <span style="font-size:">即将开始</span>
            </el-tooltip>
          </div>
          <div class="btn startbtn" v-show="startBtnState == 1"  
            @click="showRacePwdHandle()">
            <el-tooltip :content="startGameHint" placement="top">
              <span>输入活动密码</span>
            </el-tooltip>
          </div>
          <div class="btn startbtn" v-show="startBtnState == 3"  
            @click="goGameHandle()">
            <el-tooltip :content="startGameHint" placement="top">
              <span>进入活动</span>
            </el-tooltip>
          </div>
          <div class="btn startbtn-non" v-show="startBtnState == 4">
            <el-tooltip :content="startGameHint" placement="top">
              <span>活动已结束</span>
            </el-tooltip>
          </div>
          <div class="startbtn" v-show="startBtnState == 5" @click="logOut()">
            <el-tooltip content="点击重新登录账号" placement="top">
              <span>重新登录</span>
            </el-tooltip>
          </div>

          <div class="btn logoutbtn" v-show="startBtnState != 5"  @click="logOut()"> 
            <el-tooltip content="点击登出账号" placement="top">
              <span>退出登录</span>
            </el-tooltip>
          </div>

          <div v-if="cd_seconds > 0" class="cd_time">
            <div v-show="cdTime.days > 0">
              <label>{{ cdTime.days }}</label>
              <label> 天 </label>
            </div>
            <div v-show="cdTime.hours > 0">
              <label>{{ cdTime.hours }}</label>
              <label> 时 </label>
            </div>
            <div v-show="cdTime.minutes > 0">
              <label>{{ cdTime.minutes }}</label>
              <label> 分 </label>
            </div>
            <div v-show="cdTime.seconds > 0">
              <label>{{ cdTime.seconds }}</label>
              <label> 秒 </label>
            </div>             
          </div>
          <div v-if="userInfo.examTime" class="game_time">
              <label>您的活动时间为：{{ userInfo.examTime }}</label>
          </div>
        </div>
      </div>
      <div class="userIndex-left">
        <div class="slogan">
          <h2 v-html="eventInfo.eventTitle"></h2>
        </div>
        <section class="rankType">
          <span
            v-if="eventInfo.schoolRankMaxPage > 0"
            :class="{ active: rank_type == 1 }"
            @click="personalRankSearch(1, pageSize2, eventInfo.eventGames[0].gameId)"
            >个人榜
          </span>
          <span
            v-if="eventInfo.schoolRankMaxPage > 0"
            :class="{ active: rank_type == 2 }"
            @click="schoolRankSearch(1, 10, eventInfo.eventCode)"
            >学校榜
          </span>
        </section>

        <div class="rankRangeTwo" v-if="rank_type == 1" style="text-align: left;">
          <div v-for="game in eventInfo.eventGames" :key="game.gameId"><el-button
            :class="{active: selectGameId == game.gameId}"
            type="text"
            @click="personalRankSearch(1, pageSize2, game.gameId)"
            >{{game.aliasName}}
          </el-button></div>
        </div>

        <div
          class="board"
          v-loading="loading"
          element-loading-text="读取数据中..."
          element-loading-spinner="el-icon-loading"
          element-loading-background="rgba(0, 0, 0, 0.7)"
        >
          <!-- 个人榜 -->
          <el-table v-if="rank_type == 1 && eventInfo.personalRankMaxPage > 0" class="tableCss" :data="personalTable" border>
            <el-table-column
              prop="rank"
              label="排名"
              width="70"
              align="center"
            ></el-table-column>
            <el-table-column
              prop="firstName"
              label="姓名"
              width="110"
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
          <el-table v-else-if="rank_type == 1 && eventInfo.personalRankMaxPage <= 0" class="tableCss" :data="null" border>
            <el-table-column
              prop="rank"
              label="排名"
              width="70"
              align="center"
            ></el-table-column>
            <el-table-column
              prop="firstName"
              label="姓名"
              width="110"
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
              width="80"
              align="center"
            >
            </el-table-column>
          </el-table>

          <!-- 学校榜 -->
          <el-table v-if="rank_type == 2" class="tableCss" :data="schoolRankData" border>
            <el-table-column
              prop="rank"
              label="排名"
              width="70"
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
      </div>
    </div>

    <LeapPopup
      v-show="maskBox"
      @onOK="logOut"
      title="登录过期"
      content="用户或比赛信息有误，请重新登录，如果多次出现该提示，请清理浏览器缓存后重试。"
      okButtonTxt="确认"
      :isConfirm="false"
    ></LeapPopup>

    <div class="container">
      <el-dialog
      :visible = "userInfo.toTestDialogShow"
      title="注意事项"
      center
      >
        <div>
          <p v-if="this.gameInfo.camera == 1">
            您即将进行摄像头测试，该活动仅用于测试摄像头设备，请保证您在答题时摄像头处于开启状态。活动中的题目与正式题目无关。
          </p>
          <p v-else>
            您即将进行设备测试，该活动仅用于测试设备是否可正常使用，活动中的题目与正式题目无关。
          </p>
          <div class="btnlist">
            <button class="up" @click="sendEnterCameraTest()"><b>立即开始</b></button>
            <button class="raise" @click="userInfo.toTestDialogShow=false">取消</button>
          </div>
        </div>
      </el-dialog>

      <el-dialog
        :visible.sync = "TimeLimitNoticeShow"
        title="重要提示"
        center
      >
        <div>
          <p>
            该活动为限时赛，从第一次进入活动时开始计时，60分钟后活动自动结束，将不能再进入活动。活动进行期间，你可以多次进入或离开活动。离开活动时，计时仍将继续。是否确认现在开始活动？
          </p>
          <p>
            若您已进入过活动，请忽略此提示。
          </p>
        </div>
        <div class="btnlist">
          <button class="up" @click="goGame()"><b>立即开始</b></button>
          <button class="raise" @click="TimeLimitNoticeShow=false">取消</button>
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
import LeapPopup from "@/components/common/LeapPopup.vue";
import RacePassword from "@/components/common/racePassword.vue";
import { convertToDate } from "@/utils/time";
import { errorInfo } from "@/utils/error";
import '@/components/contest/assets/css/wrc.scss';


export default {
  props:['eventInfo', 'userInfo'],

  components: { 
    LeapPopup,
    RacePassword
  },

  data() {
    return {
      gameInfo: {},
      loading: false,
      NeedRacePassword: false,
      timeLimit: false,

      RacePasswordShow: false,
      TimeLimitNoticeShow: false,
      
      
      // 登录过期弹窗
      maskBox: false,

      rank_type: 1,
      selectGameId: 0,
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
      name: "",
      level: "",
      score: "",
      schoolName: "",
      room: "",

      startGameShow: true,
      startGameHint: "",

      startBtnState: 0,
      startGameHint: "",

      /**
       * 这个值分渠道和用户，具体参考API返回值，用于排行榜搜索
       */
      gameId: "",

      // 固定值，从gameId中脱离出，防止被污染
      gameUserId: "",

      /**
       * mode为 0 积木模式
       * mode为 1 python模式
       * 用于区分进入活动按钮的url链接
       */
      mode: "",
      isPswRight: false,

      // finalTime: new Date(Date.UTC(2023, 11, 10, 12, 30, 0)),

      gameStartTime: null, // 倒计时
      gameEndTime: null,

      timeTip: "",
      now: new Date(),

      cd_seconds: 0, // 秒
      cdTime : {
        days: 0,
        hours: 0,
        minutes: 0,
        seconds: 0,
      }
    };
  },

  methods: {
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
                message: "密码输入正确，请耐心等待活动开始。",
              });
            } else {
              this.$refs.rp.setReInput(true);
            }
          });
      } catch (e) {
        console.log("rp_error", e);
      }
    },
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
      this.schoolRankSearch(val, this.pageSize, this.eventInfo.eventCode);
    },

    setTime() {
      this.now.setTime(this.now.getTime() + 1000); // 加1秒

      const pswTime = 10; // 密码输入时间：10分钟
      this.cd_seconds = this.now < this.gameStartTime ? (this.gameStartTime - this.now)/1000 :
                      this.now < this.gameEndTime ? (this.gameEndTime - this.now)/1000 : null;

      this.cdTime = convertToDate(this.cd_seconds);

      // Game Not Start
      if (this.NeedRacePassword && this.isPswRight == false) {
        if((this.gameStartTime - this.now)/1000 > pswTime*60){
          // this.timeTip = "倒计时 " + convertToDateString(this.cd_seconds);
          this.startBtnState = 0;
          this.startGameHint = "赛前" + pswTime + "分钟可输入活动密码，敬请等待";
        } else {
          this.pswWindowShow = true;
          this.startBtnState = 1;
          this.startGameHint = "点击输入活动密码";
        }

        return;
      }


      if (this.now < this.gameStartTime){
        // this.timeTip = "倒计时:" + convertToDateString(this.cd_seconds);
        this.startBtnState = 6;
        this.startGameHint = "请耐心等待活动开始";
      } else if (this.now <= this.gameEndTime ){
          this.startBtnState = 3;
          this.startGameHint = "点击进入活动页面";
      } else if(this.now > this.gameEndTime){
          this.startBtnState = 4;
          this.startGameHint = "活动已结束，不能再进入";
      } else {
        this.startBtnState = 5;
        this.startGameHint = "用户或活动信息有误，请重新登录";
      }

    },


    // 退出登录
    logOut() {
      this.$http.getAxios.post("user/logout").then((res) => {
        var d = res.data;

        if (d.code == "0") {
          this.startGameShow = false;
          this.$router.push({ path: "/"+this.eventInfo.channel });

          this.$notify.success({
            title: "成功",
            message: "退出登录成功",
          });
        } else {
          this.$notify.error({
            title: this.$t("Sorry"),
            message: "错误信息：" + res.msg,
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
            mode: this.mode,
            gameId: this.gameUserId,
            channel: this.eventInfo.channel, // 决赛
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
              this.eventInfo.channel;

            window.location.href = urls;
          } else {
            console.log(res);
            this.$notify.error({
              title: this.$t("Sorry"),
              message: errorInfo(res),
            });
          }
        });
    },

    getGroup(gameId) {
      let gameName = "";
      this.eventInfo.eventGames.forEach(function(game) {
          if (game.gameId == gameId) {
            gameName = game.aliasName;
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
                this.totalNum = res.total > (this.eventInfo.schoolRankMaxPage*10) ? this.eventInfo.schoolRankMaxPage*10 : res.total;
              } else {
                this.$notify.error({
                  title: this.$t("Sorry"),
                  message: "信息：" + res.msg,
                });
              }
            });
        } catch (error) {
          this.$notify.error({
            title: this.$t("Sorry"),
            message: "信息" + " ： " + error,
          });
        }

        this.loading = false;
      }, 1000);
    },

    sendEnterCameraTest() {
      this.userInfo.toTestDialogShow = false;
      let gameId;

      if(this.gameInfo.gameMode == '1'){
        gameId = this.gameInfo.camera ? 123003 : 123007;
      } else if(this.gameInfo.gameMode == '2'){
        gameId = this.gameInfo.camera ? 123009 : 123010;
      } else {
        gameId = this.gameInfo.camera ? 123004 : 123008;
      }

      this.$http
          .getAxios(`/user/enterGame`, {
            method: "post",
            data: {
              mode: this.mode,
              gameId: gameId,
              channel: this.eventInfo.channel, // 决赛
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
                  this.eventInfo.channel;

              window.location.href = urls;
            } else {
              this.$notify.error({
                title: this.$t("Sorry"),
                message: errorInfo(res),
              });
            }
          });
    },

    // 获取用户成绩
    async queryUserGameScore(val) {
      try {
        await this.$http
          .getAxios(`game/queryUserGameScore`, {
            method: "get",
            params: {
              gameId: val,
            },
          }).then((res) => {
            var c = res.data;
            if (c.code == "0" && c.data) {
              this.name = c.data.userName;
              this.score = c.data.score;
              this.schoolName = c.data.schoolName
              this.level = this.getGroup(this.gameUserId);
              this.userInfo.userId = c.data.userId;

              this.getWrcUserInfo();
            } else {
              this.maskBox = true;
              this.startGameShow = false;
              this.$notify.error({
                title: this.$t("Sorry"),
                message: this.$t("Login_Failed_Message"),
              });
            }
          });
      } catch (error) {
        this.maskBox = true;
        this.$notify.error({
          title: this.$t("Sorry"),
          message: "信息：" + error,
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
              this.NeedRacePassword = _res.data.needPassword;
              this.timeLimit = _res.data.gameType == 11 ? true : false;

              Object.assign(this.gameInfo, _res.data);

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

    // 获取用户榜信息
    async personalRankSearch(pageStart, pageSize, gameId) {
      this.loading = true;

    try {
        this.personalTable = [];
        this.totalNum2 = 0;
        

        this.$http.getAxios
            .get("rank/queryUserLeaderboard", {
                params: {
                    pageStart: pageStart,
                    pageSize: pageSize,
                    gameId: gameId,
                },
            })
            .then((res) => {
                var res = res.data;
                this.selectGameId = gameId;
                this.rank_type = 1;
                setTimeout(() => {
                    if (res.code == "0") {
                        this.personalTable = res.data;
                        this.pageStart2 = pageStart;
                        this.totalNum2 = res.total > (this.eventInfo.personalRankMaxPage*10) ? this.eventInfo.personalRankMaxPage*10 : res.total;
                        this.gameId = gameId;

                    } else {
                        this.$notify.error({
                            title: this.$t("Sorry"),
                            message: "信息：" + res.msg,
                        });
                    }

                    this.loading = false;
                }, 1000);
            });
      } catch (error) {
          this.$notify.error({
              title: "出错了",
              message: "信息" + " ： " + error,
          });
      }
    },

    getUserIndex() {
      this.gameUserId = sessionStorage.getItem(this.eventInfo.channel + "Login");
      this.mode = sessionStorage.getItem("mode");

      if (this.gameUserId === null) {
        this.maskBox = true;
        this.startGameShow = false;
      } else {
        this.queryUserGameScore(this.gameUserId);
        this.gameStateCheck();
        if(this.eventInfo.personalRankMaxPage > 0){
          this.personalRankSearch(1, 10, this.gameUserId);
        }
      }
      setInterval(() => this.setTime(), 1000);
    },

    async getServerTime() {
      this.$http.getAxios(`foo/getTime`).then((res) => this.now = new Date(res.data ? res.data * 1000 : null));
    },

    async getWrcUserInfo() {
      this.$http.getAxios("/user/getWrcUserInfo", {
        method: "get",
        params: {
          eventId: this.eventInfo.id,
          userId: this.userInfo.userId,
        },
      }).then((res) => {
        this.loading = false;
        if(res.data && res.data.code == "0") {
          let data = res.data.data;


          this.userInfo.schoolName = data.registerSchoolName; // 特殊，使用registerSchoolName作为标准
          this.userInfo.teamName = data.teamName;
          this.userInfo.userName = data.userName;
          this.userInfo.grade = data.userGrade;


          let gameName = "";

          if(data.gameProgram.indexOf("图形化") != -1) {
            gameName = "图形化" + data.gameGroup;
          } else if(data.gameProgram.indexOf("Python") != -1) {
            gameName = "Python" + data.gameGroup;
          } else if(data.gameProgram.indexOf("C") != -1 || data.gameProgram.indexOf("C") != -1) {
            gameName = "C++" + data.gameGroup;
          }
          
          let game = this.eventInfo.eventGames.find(g => gameName.indexOf(g.aliasName) != -1);
          this.userInfo.gameId = game.gameId;
          this.userInfo.gameName = game.aliasName;
          this.userInfo.wrcId = data.wrcId;

          this.userInfo.examSeat = data.examSeat;
          this.userInfo.examTime = data.examTime;

          this.userInfo.userClothingSize = data.userClothingSize;
        }
      })
    },


    getBgImg() {
      let url;
      if(!this.eventInfo.bgImg) {
        url = "https://c.icode.org.cn/statics/assets/backgrounds/std_bg_wrc.jpg"
      } else if(this.eventInfo.bgImg.startsWith("http")) {
        url = this.eventInfo.bgImg;
      } else {
        url = `https://c.icode.org.cn/statics/assets/backgrounds/std_bg_${this.eventInfo.bgImg}.jpg`
      }
      
      return { background: `url("${url}") center / cover no-repeat` }
    },

    initEvent(){
      document.addEventListener("visibilitychange", () => {
        if (document.visibilityState == 'visible') {
          this.getServerTime();
        }
      })
    },
  },  

  mounted() {
    this.getUserIndex();
    this.getServerTime();
    this.goGame = this.$lodash.throttle(this.sendEnterGame, 2000);
    this.initEvent();
  },
};
</script>



// WEBPACK FOOTER //
// src/components/contest/wrc/template/userIndex.vue