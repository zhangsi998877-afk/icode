<template>
  <div class="userIndex">
    <div class="btns navlink" v-if="cameraTest">
      <a @click="toTestDialogShow = true">设备测试</a>
    </div>
    <el-row class="userBox">
      <el-col :md="2"><div class="space"></div></el-col>

      <el-col :md="10" class="userIndex-left">
        <div class="slogan">
          <h2>{{rank_title}}</h2>
        </div>

        <div class="rankRangeTwo">
          <div v-for="item in eventGame"><el-button
            :class="{active: rankTwo_index == item.id}"
            type="text"
            @click="personalRankSearch(1, pageSize, item.id)"
            >{{item.name}}
          </el-button></div>
        </div>

        <div
          class="board"
          v-loading="loading"
          element-loading-text="读取数据中..."
          element-loading-spinner="el-icon-loading"
          element-loading-background="rgba(0, 0, 0, 0.7)"
          style="width:80%; margin-left:10%;"
        >
          <!-- 个人榜 -->
          <el-table class="tableCss" :data="personalTable" border>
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
        </div>

        <div
          class="pagination-container"
          v-loading="loading"
          element-loading-spinner="el-icon-loading"
          element-loading-background="rgba(0, 0, 0, 0.7)"
        >
          <!-- 个人榜 细分分组分页 -->
          <el-pagination
            layout="prev, pager, next"
            @current-change="handleCurrentChangePersonal"
            :current-page.sync="pageStart"
            :page-size="pageSize"
            :total="totalNum2"
          ></el-pagination>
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
                v-html="notice"
              ></span>
            </el-carousel-item>
          </el-carousel>
        </div>

        <div class="myPoints">
          <div class="myPoints-zone">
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
                {{ stars ? stars : "/" }}</span
              >
            </section>
            <section style="margin: 10px 0;">
              <span class="myPoints-left">
                当前关卡
              </span>
              <span class="myPoints-right"> {{ room ? room : "/" }}</span>
            </section>
          </div>
        </div>

        <div class="controlbtn">
          <div class="btn startbtn" v-show="startGameShow === true">
            <span @click="NeedRacePassword === true ? showRacePwdHandle() : goGameHandle()">开始练习</span>
          </div>

          <div class="btn startbtn-non" v-show="startGameShow === false">
            <el-tooltip :content="startGameHint" placement="top">
              <span>开始练习</span>
            </el-tooltip>
          </div>

          <div class="btn logoutbtn" v-show="logOutShow === true">
            <span @click="logOut">退出登录</span>
          </div>

          <div class="btn logoutbtn-non" v-show="logOutShow === false">
            <el-tooltip :content="logOutHint" placement="top">
              <span>退出登录</span>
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
          <p>
            您即将进行摄像头测试，该活动仅用于测试摄像头设备，请保证您在答题时摄像头处于开启状态。活动中的题目与正式题目无关。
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
      @onConfirm="rp_confirm"
      @onReInput="rp_reInput"
      @onCancel="rp_cancel"
    />
  </div>
</template>

<script>
import LeapPopup from "../../common/LeapPopup.vue";
import { eventInfo } from "./eventConfig";
import RacePassword from "../../common/racePassword.vue";

export default {
  components: {
    LeapPopup,
    RacePassword
  },

  data() {
    return {
      channel: eventInfo().channel,
      rank_title: eventInfo().rankTitle,
      eventCode: eventInfo().eventCode,
      eventGame: [],
      notice:  eventInfo().notice,
      cameraTest: eventInfo().cameraTest,
      NeedRacePassword: eventInfo().needPsw,
      timeLimit: eventInfo().timeLimit,

      loading: false,
      toTestDialogShow: false,
      RacePasswordShow:false,
      TimeLimitNoticeShow: false,
      // 登录过期弹窗
      maskBox: false,

      rankTwo_index: 0,
      // 初始化表格
      personalTable: [],

      // pagination2
      pageStart: 1,
      pageSize: 10,
      totalNum2: 0,

      // myPoints
      name: "",
      level: "",
      stars: "",
      room: "",

      startGameShow: true,
      logOutShow: true,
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
    };
  },

  methods: {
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
      this.personalRankSearch(val, this.pageSize, this.gameId);
    },

    handleCurrentChangeSchool(val) {
      this.schoolRankSearch(val, this.pageSize2, this.eventCode);
    },

    // 退出登录
    logOut() {
      this.$http.getAxios.post("user/logout").then((res) => {
        var d = res.data;

        if (d.code == "0") {
          this.startGameShow = false;
          this.logOutShow = false;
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
              this.name = c.data.firstName;
              this.stars = c.data.userScore;
              this.room = c.data.totalLevel;
              
            } else {
              this.startGameShow = false;
              this.logOutShow = false;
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
    async gameStateCheck(val) {
      try {
        await this.$http
          .getAxios(`user/queryUserGameMsg`, {
            method: "post",
            data: {
              gameId: val,
              competeType: 0,
            },
          })
          .then((res) => {
            const _res = res.data;

            if (_res.code == 0) {
              // 替换API内的gameId
              // this.gameUserId = _res.data.gameId;

              switch (_res.data.isStartOrEnd) {
                // 比赛开始
                case 40001: {
                  this.startGameShow = this.logOutShow = true;
                  break;
                }
                // 比赛尚未开始
                case 40002: {
                  this.startGameShow = false;
                  this.logOutShow = true;
                  this.startGameHint = "比赛尚未开始";
                  break;
                }
                // 比赛已结束
                case 40003: {
                  this.startGameShow = false;
                  this.logOutShow = true;
                  this.startGameHint = "比赛已结束";
                  break;
                }
                default: {
                  this.startGameShow = this.logOutShow = false;
                  this.logOutHint = this.startGameHint =
                    "错误代码：lg-0000，请联系ICode管理员";
                  break;
                }
              }
            } else {
              this.$notify.error({
                title: this.$t("Error"),
                message: "出错信息：code-gsc-01 && " + res.msg,
              });
            }
          });
      } catch (e) {
        this.$notify.error({
          title: "警告",
          message: "用户信息出错，请重新登录",
        });
      }
    },
    // 获取用户榜信息
    async personalRankSearch(pageStart, pageSize, gameId) {
      this.loading = true;
      console.log("gameID："+gameId);
      console.log(this.eventGame[0].id);

      try {
        this.personalTable = [];
        this.totalNum2 = 0;

        this.$http.getAxios
          .get("rank/queryUserLeaderboard", {
            params: {
              pageStart: pageStart,
              pageSize: pageSize,
              gameId: gameId,
              // type: 0,
              // rankType: 0,
              // eventCode: this.eventCode,
            },
          })
          .then((res) => {
            var res = res.data;
            this.rankTwo_index = gameId;
            setTimeout(() => {
              if (res.code == "0") {
                this.personalTable = res.data;
                this.pageStart = pageStart;
                this.totalNum2 = res.total;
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

  created() {
    this.goGame = this.$lodash.throttle(this.sendEnterGame, 2000);
  },

  mounted() {
    var i = 0;
    this.gameUserId = sessionStorage.getItem(this.channel+"Login");
    this.eventGame = JSON.parse(sessionStorage.getItem("eventGameList"));
    for (i=0;i<this.eventGame.length;i++) {
      if (this.eventGame[i].id == this.gameUserId) {
        this.mode = this.eventGame[i].mode;
        this.level = this.eventGame[i].name;
        break;
      }
    }

    if (this.gameUserId === null) {
      this.maskBox = true;
      this.startGameShow = false;
      this.logOutShow = false;
    } else {
      this.getScoreANDRoom(this.gameUserId);
      this.gameStateCheck(this.gameUserId);
      if(this.eventInfo.personalRankMaxPage > 0){
        this.personalRankSearch(1, 10, this.gameUserId);
      }
    }
  },
};
</script>

<style lang="scss">
.userIndex {
  background: url("../../../assets/images/back.jpg") center / cover no-repeat;
  width: 100%;
  min-height: 100vh;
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

  .space {
    background: unset;
    min-height: 36px;
  }

  &-left {
    position: relative;
    margin-bottom: 2em;
    transition: 0.7s ease all;

    .slogan {
      background: url(https://static.icode.org.cn/assets/zone/static/img/tips.60ed0de.png)
        no-repeat 50%;
      background-size: contain;
      text-align: center;
      color: #0ff;
      font-size: 26px;
      line-height: 58px;
      margin-bottom: 20px;
    }

    .rankRangeTwo {
      margin: 2em 0;
      display: flex;
      flex-direction: row;
      justify-content: space-evenly;
      align-items: center;

      button {
        color: #fff;
        font-weight: bold;
        font-size: 20px;
        transition: 0.4s ease;

        &:hover {
          color: #fdec43;
        }
      }

      .active {
        color: #fdec43;
      }
    }

    .board {
      border: none;
      // border: 1px solid rgba(40, 186, 208, 0.9);
      // border-radius: 5px;
      width: 90%;
      margin: 0 5%;

      .tableCss {
        color: #fff;
        border: 1px solid rgba(40, 186, 208, 0.9);
        border-radius: 5px;
      }

      // 修改board标签中的el-table元素属性
      .el-table {
        thead {
          color: #fff;
        }

        // 分割线条变色
        td,
        th.is-leaf {
          border-bottom: 1px solid rgb(0, 126, 128);
        }

        &--border th,
        &--border td {
          border-right: 1px solid rgb(0, 126, 128);
        }

        // 边框线条去除颜色
        &--border::after,
        &::before {
          background-color: unset;
        }

        // 背景色
        th {
          background-color: rgba(27, 123, 155, 1);
        }

        tr {
          background-color: rgba(0, 46, 72, 1);
        }

        // 暂无数据 表现
        &__empty-block {
          background-color: #002e48;

          span {
            color: #fff;
          }
        }

        // 去除hover白底颜色
        &__body tr:hover > td {
          background-color: unset;
        }
      }
    }

    .pagination-container {
      text-align: center;
      padding: 1.5em 0 1.5em 0;
      width: 90%;
      margin: 0 5%;

      button {
        background: transparent;
        color: white;

        i.el-icon {
          font-size: 18px;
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
    .announcement {
      background: url(https://static.icode.org.cn/assets/zone/static/img/steZh.301cde3.png)
        no-repeat 50%;
      background-size: contain;
      height: 310px;
      position: relative;
      margin: 1em 0 4em;

      &-Carousel {
        margin: 0 auto;
        width: 400px;
        padding-top: 110px;

        span,
        p {
          font-size: 15px;
          color: #fff;
          text-indent: 2em;
        }

        .el-carousel__container {
          height: 160px;
        }
      }
    }

    .myPoints {
      background: url("../../../assets/images/myPoints-modified.png") no-repeat
        50%;
      background-size: contain;
      height: 290px;
      position: relative;
      margin-bottom: 30px;

      &-zone {
        width: 330px;
        height: 100%;
        margin: 0 auto;
        padding: 70px 0;

        section {
          float: left;
          width: 100%;
          margin: 10px 0 10px;
          font-size: 20px;
          font-weight: bold;
        }
      }

      &-left {
        float: left;
        color: #0ff;
      }

      &-right {
        float: right;
        color: #fff;
      }
    }

    .controlbtn {
      position: relative;
      text-align: center;
      margin-bottom: 4rem;

      .startbtn,
      .startbtn-non,
      .logoutbtn,
      .logoutbtn-non {
        display: inline-block;
        height: 58px;

        span {
          cursor: pointer;
          font-size: 24px;
          font-weight: bold;
          line-height: 58px;
          padding: 10px 58px;
          color: #555;
          transition: 0.25s ease;
        }
      }

      .startbtn {
        background: url("../../../assets/images/startCode.png") no-repeat 50%;
        margin-right: 5px;

        span {
          &:hover {
            color: #00cc88;
          }
        }

        &-non {
          background: url("../../../assets/images/logoutbtn-non.png") no-repeat
            50%;
          margin-right: 5px;

          span {
            cursor: not-allowed;
          }
        }
      }

      .logoutbtn {
        background: url("../../../assets/images/logoutbtn.png") no-repeat 50%;

        span {
          &:hover {
            color: #00cc88;
          }
        }

        &-non {
          background: url("../../../assets/images/logoutbtn-non.png") no-repeat
            50%;

          span {
            cursor: not-allowed;
          }
        }
      }
    }
  }
}
</style>



// WEBPACK FOOTER //
// src/components/contest/teacher/userIndex.vue