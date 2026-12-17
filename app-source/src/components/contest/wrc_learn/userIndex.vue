<template>
  <div class="userIndex">
    <div class="btns navlink" v-if="eventInfo.testBtn != 0">
      <a @click="toTestDialogShow = true">设备测试</a>
    </div>
    <!-- 
    <div class="btns navlink" style="left:240px">
      <el-dropdown>
        <a>
          网络监考
        </a>
        <el-dropdown-menu slot="dropdown">
          <el-dropdown-item style="padding: 0; margin:0 ;">
            <img style="width:320px" :src="''"/>
          </el-dropdown-item>
        </el-dropdown-menu>
      </el-dropdown>
    </div>
     -->
    <el-row class="userBox">
      <el-col :md="2"><div class="space"></div></el-col>

      <el-col :md="10" class="userIndex-left">
        <div class="slogan">
          <h2>2024世界机器人大赛ICode专属训练平台</h2>
        </div>
        <section class="rankType">
            <span
              :class="{ active: rank_type == 1 }"
              @click="rank_type = 1"
              >图形化小学组
            </span>
            <span
              :class="{ active: rank_type == 2 }"
              @click="rank_type = 2"
              >图形化初中组
            </span>
            <span
              :class="{ active: rank_type == 3 }"
              @click="rank_type = 3"
              >Python小学组
            </span>
            <span
              :class="{ active: rank_type == 4 }"
              @click="rank_type = 4"
              >Python中学组
            </span>
          </section>
        <div>
          <el-table :data="knowledge_data[rank_type-1]" border style="width: 100%;">
            <el-table-column
              prop="knowledge"
              label="知识点"
              >
            </el-table-column>
            <el-table-column 
              prop="level_1"
              label="一级"
              >
            </el-table-column>
            <el-table-column
              prop="level_2"
              label="二级"
              >
            </el-table-column>
            <el-table-column
              prop="level_3"
              label="三级"
              >
            </el-table-column>
            <el-table-column
              prop="level_4"
              label="四级"
              >
            </el-table-column>
            <el-table-column
              v-if="rank_type==3 || rank_type==2 || rank_type==4" 
              prop="level_5"
              label="五级"
              >
              <!-- <el-table-column
              prop="level_5"
              label="五级"
              > -->
            </el-table-column>
          </el-table>
        </div>
      </el-col>

      <el-col :md="1"><div class="space"></div></el-col>

      <el-col :md="9" class="userIndex-right">
        <div class="announcement">
          <el-carousel
            class="announcement-Carousel"
            trigger="click"
            :interval="5000"
            arrow="never"
          >
            <el-carousel-item>
              <span
                v-html="eventInfo.eventExplain"
              ></span>
            </el-carousel-item>
          </el-carousel>
        </div>

        <div class="myPoints">
          <div class="myPoints-zone">
            <section style="margin: 10px 0;">
              <span class="myPoints-left">学校</span>
              <span class="myPoints-right"> {{ schoolName ? schoolName : "/" }}</span>
            </section>

            <section style="margin: 10px 0;">
              <span class="myPoints-left">我的姓名</span>
              <span class="myPoints-right"> {{ name ? name : "/" }}</span>
            </section>

            <section style="margin: 10px 0;">
              <span class="myPoints-left">参赛组别</span>
              <span class="myPoints-right"> {{ level ? level : "/" }}</span>
            </section>
            <section style="margin: 10px 0;">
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
        </div>
      </el-col>

      <el-col :md="2"><div class="space"></div></el-col>
    </el-row>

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
      :visible = "toTestDialogShow"
      title="注意事项"
      center
        width="600px"
        height="500px"
        style="font-size:3em"
      >
        <div class="toTestDialog">
          <p v-if="eventInfo.testBtn == 1">
            您即将进行摄像头测试，该活动仅用于测试摄像头设备，请保证您在答题时摄像头处于开启状态。活动中的题目与正式题目无关。
          </p>
          <p v-else-if="eventInfo.testBtn == 2">
            您即将进行设备测试，该活动仅用于测试设备是否可正常使用，活动中的题目与正式题目无关。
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
            该活动为限时赛，从第一次进入活动时开始计时，60分钟后活动自动结束，将不能再进入活动。活动进行期间，你可以多次进入或离开活动。离开活动时，计时仍将继续。是否确认现在开始活动？
          </p>
          <p style="font-weight: bold;">
            若您已进入过活动，请忽略此提示。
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
import LeapPopup from "@/components/common/LeapPopup.vue";
import { EventInfo } from "./eventConfig";
import RacePassword from "@/components/common/racePassword.vue";
import { convertToDateString, convertToDate } from "@/utils/time";

import { errorInfo } from "@/utils/error";



export default {
  components: { 
    LeapPopup,
    RacePassword
  },

  data() {
    return {
      eventCode: EventInfo.eventCode,
      eventInfo: {},
      showSchoolRank: EventInfo.showSchoolRank,
      eventGame: [],

      loading: false,
      toTestDialogShow: false,
      NeedRacePassword: false,
      timeLimit: false,

      RacePasswordShow:false,
      TimeLimitNoticeShow: false,
      //知识点范围
      knowledge_data: [
        [{
          knowledge: "基本操作",
          level_1:"基本运动指令",
          level_2:"基本运动指令",
        }, {
          knowledge: "重复执行",
          level_1:"简单重复执行\n简单路线规划",
          level_2:"复杂重复规划",
          level_3:"重复执行应用\n简单嵌套重复",
          level_4:"简单嵌套重复\n复杂嵌套重复",
          level_5:"嵌套重复\n嵌套综合应用",
        }, {
          knowledge: "变量",
          level_1:"变量基础\n重复与变量",
          level_2:"重复与变量\n多变量的应用\n变量的计算",
          level_3:"重复与变量\n变量的计算",
          level_4:"重复与变量\n变量的计算",
          level_5:"重复与变量\n变量的计算",
        }, {
          knowledge: "条件语句",
          level_3:"如果积木入门\n双分支条件入门\n逻辑运算积木",
          level_4:"复杂条件应用\n逻辑运算积木",
          level_5:"条件语句综合应用",
        }],
        [{
          knowledge: "基本操作",
          level_1:"基本运动指令",
          level_2:"基本运动指令",
        }, {
          knowledge: "重复执行",
          level_1:"简单重复执行\n简单路线规划",
          level_2:"复杂重复规划",
          level_3:"重复执行应用\n简单嵌套重复",
          level_4:"简单嵌套重复\n复杂嵌套重复",
          level_5:"嵌套重复\n嵌套综合应用",
        }, {
          knowledge: "变量",
          level_1:"变量基础\n重复与变量",
          level_2:"重复与变量\n多变量的应用\n变量的计算",
          level_3:"重复与变量\n变量的计算",
          level_4:"重复与变量\n变量的计算",
          level_5:"重复与变量\n变量的计算",
        }, {
          knowledge: "条件语句",
          level_3:"如果积木入门\n双分支条件入门\n逻辑运算积木",
          level_4:"复杂条件应用\n逻辑运算积木",
          level_5:"条件语句综合应用",
        }, {
          knowledge: "函数",
          level_5:"简单函数\n带参数的函数",
        }],
        [{
          knowledge: "基本操作",
          level_1:"基本运动指令",
          level_2:"基本运动指令",
        }, {
          knowledge: "for循环",
          level_1:"for循环基础\n简单循环规划",
          level_2:"复杂循环规划\n循环中的变量\nrange函数",
          level_3:"复杂循环规划\n循环中的变量",
          level_4:"循环中的变量\n简单嵌套循环\n复杂嵌套循环",
          level_5:"循环中的变量\n简单嵌套循环\n复杂嵌套循环",
        }, {
          knowledge: "变量",
          level_1:"变量基础\n循环与变量\n多变量的应用",
          level_2:"坐标的应用\n坐标的计算",
          level_3:"坐标的计算",
          level_4:"坐标的应用",
          level_5:"坐标的应用",
        }, {
          knowledge: "列表",
          level_2:"飞板的应用\n列表的遍历",
          level_3:"坐标与列表遍历的综合应用",
          level_4:"列表的遍历\n列表综合应用",
          level_5:"列表的遍历\n列表综合应用",
        }, {
          knowledge: "条件语句",
          level_3:"if语句入门\n双分支条件\n逻辑运算符",
          level_4:"if语句综合应用",
          level_5:"if语句综合应用",
        }, {
          knowledge: "while语句",
          level_4:"while入门\n太阳能板/绿色飞板/绿色能量",
          level_5:"while应用\nwhile语句综合应用",
        }, {
          knowledge: "函数",
          level_5:"简单函数\n带参数的函数",
        }],
        [{
          knowledge: "基本操作",
          level_1:"基本运动指令",
          level_2:"基本运动指令",
        }, {
          knowledge: "for循环",
          level_1:"for循环基础\n简单循环规划",
          level_2:"复杂循环规划\n循环中的变量\nrange函数",
          level_3:"复杂循环规划\n循环中的变量",
          level_4:"循环中的变量\n简单嵌套循环\n复杂嵌套循环",
          level_5:"循环中的变量\n简单嵌套循环\n复杂嵌套循环",
        }, {
          knowledge: "变量",
          level_1:"变量基础\n循环与变量\n多变量的应用",
          level_2:"坐标的应用\n坐标的计算",
          level_3:"坐标的计算",
          level_4:"坐标的应用",
          level_5:"坐标的应用",
        }, {
          knowledge: "列表",
          level_2:"飞板的应用\n列表的遍历",
          level_3:"坐标与列表遍历的综合应用",
          level_4:"列表的遍历\n列表综合应用",
          level_5:"列表的遍历\n列表综合应用",
        }, {
          knowledge: "条件语句",
          level_3:"if语句入门\n双分支条件\n逻辑运算符",
          level_4:"if语句综合应用",
          level_5:"if语句综合应用",
        }, {
          knowledge: "while语句",
          level_4:"while入门\n太阳能板/绿色飞板/绿色能量\nwhile语句综合应用",
          level_5:"while应用\nwhile语句综合应用",
        }, {
          knowledge: "函数",
          level_5:"简单函数\n带参数的函数\n递归函数",
        }],
      ],
      
      
      // 登录过期弹窗
      maskBox: false,

      rank_type: 1,
      rankTwo_index: 0,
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
      this.schoolRankSearch(val, this.pageSize, this.eventCode);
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
      this.eventGame.forEach(function(element) {
          if (element.id == gameId) {
            gameName = element.name;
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
      this.toTestDialogShow = false;
      let gameId;
      if(this.mode == '1'){
        gameId = this.eventInfo.testBtn == 1 ? 123003 : 123007;
      }else if(this.mode == '0'){
        gameId = this.eventInfo.testBtn == 1 ? 123004 : 123008;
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
                this.rankTwo_index = gameId;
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
    // 获取活动信息
    async getEventInfo() {
      try {
        await this.$http
          .getAxios(`event/getEvent`, {
            method: "get",
            params: {
              eventCode: this.eventCode,
            },
          })
          .then((res) => {
            const _res = res.data;
            if (_res.code == 0) {
              this.eventInfo = _res.data;
              this.getUserIndex();
            } else {
              this.$notify.error({
                title: this.$t("活动读取失败"),
                message: "找不到对应的活动信息",
              });
            }
          });
      } catch (e) {
        console.log(e);
      }
    },
    
    getUserIndex() {
      this.gameUserId = sessionStorage.getItem(this.eventInfo.channel+"Login");
      this.mode = sessionStorage.getItem("mode");
      this.eventGame = JSON.parse(sessionStorage.getItem("eventGameList"));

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
  },

  

  created(){
    this.getEventInfo();
    this.getServerTime();
    this.goGame = this.$lodash.throttle(this.sendEnterGame, 2000);
  },
  

  mounted() {
  },
};
</script>
<style lang="scss">
  .userIndex {
  background: url("../../../assets/images/back.jpg") center / cover no-repeat;
  width: 100%;
  min-height: 100vh;
  padding-top: 5em;
  .el-table {
    background-color: #002e48;
    border: 1px solid rgba(255,255,255, 0.9);
    border-radius: 5px;
    th {
      background-color: #014d79;
      color: #0ff;
    }
    tr{
      border: 1px solid rgba(40, 186, 208, 0.9);
      background-color: #002e48;
      color: #fff;
      font-size: 13px;
      line-height: 0%;
    }
    &__body tr:hover > td {
      color:#002e48;
    }
    .cell {
      white-space: pre-line;
      line-height: 18px;
    }
  }  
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

  .space {
    background: unset;
    min-height: 36px;
  }
  .btn {
    cursor: pointer;
  }
  .navlink {
    position:absolute;
    left: 120px;
    top: 17px;
    font-size: 15px;
    font-weight: bold;
    margin-right: 15px;
    padding: 5px 10px;
    border: 1px solid #333;
    border-radius: 5px;
    transition: 0.4s ease;
    cursor: pointer;
    &:hover {
      background: #333;
      a {
        color: #fff;
      }
    }
  }
  .rankType {
      width: 70%;
      cursor: pointer;
      margin: 0 15%;
      display: flex;
      align-items: center;
      justify-content: space-between;
      font-size: 20px;
      font-weight: bold;
      margin-bottom: 1em;
      color: #fded439a;
      .active {
        color: #fded43;
      }
    }
}
</style>



// WEBPACK FOOTER //
// src/components/contest/wrc_learn/userIndex.vue