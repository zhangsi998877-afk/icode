<template>
  <div class="userIndex2026">
    <!-- <div style="z-index: 99;" class="btns navlink" v-if="cameraTest">
      <a @click="getCert">证书查询</a>
    </div> -->
    <div style="z-index: 99;" class="btns navlink" v-if="cameraTest">
      <a @click="toTestDialogShow = true">设备测试</a>
    </div>
    <el-row class="userBox">
      <el-col :md="1"><div class="space"></div></el-col>

      <el-col :md="14" class="userIndex2026-left">
        <div class="slogan">
          <h2>{{rank_title}}</h2>
        </div>
        <div class="rankRangeTwo">
          <div>
            <el-button v-for="item in eventGame" :key="item.gameId"
              :class="{active: (selectGameId == item.gameId && rankType == RankType.Personal)}"
              type="text"
              @click="personalRankSearch(1, pageSize2, item.gameId, RankType.Personal)"
              >{{ $t(item.aliasName) }}
            </el-button>
          </div>

          <div>
          
            <el-button
              :class="{ active: rankType == RankType.PersonalInSchool }"
              type="text"
              @click="personalRankSearch(1, pageSize2, eventUser.gameId, RankType.PersonalInSchool)"
              >校内榜
            </el-button>

            <el-button
              v-if="Area.getCityId(eventUser.areaId) > 0"
              :class="{ active: rankType == RankType.PersonalInCity }"
              type="text"
              @click="personalRankSearch(1, pageSize2, eventUser.gameId, RankType.PersonalInCity)"
              >{{ `${Area.getCityName(eventUser.areaId)}` }}
            </el-button>

            <el-button
              v-if="Area.getProvinceId(eventUser.areaId) > 0 && !Area.isMunicipalities(eventUser.areaId)"
              :class="{ active: rankType == RankType.PersonalInProvince }"
              type="text"
              @click="personalRankSearch(1, pageSize2, eventUser.gameId, RankType.PersonalInProvince)"
              >{{ `${Area.getProvinceName(eventUser.areaId)}` }}
            </el-button>

            <el-button
              v-if="Area.getCityId(eventUser.areaId) > 0"
              :class="{ active: rankType == RankType.SchoolInCity }"
              type="text"
              @click="schoolRankSearch(1, pageSize, eventCode, RankType.SchoolInCity)"
              >{{ `学校榜(${Area.getCityName(eventUser.areaId)})`  }}
            </el-button>
           

            <el-button
              :class="{ active: rankType == RankType.School }"
              type="text"
              @click="schoolRankSearch(1, pageSize, eventCode, RankType.School)"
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
          <el-table v-if="rankType >= 10" 
            class="tableCss" :data="personalTable" :row-class-name="tableRowClassName">
            <el-table-column
              prop="rank"
              label="排名"
              width="100"
              align="center"
            ></el-table-column>
            <el-table-column
              prop="firstName"
              label="姓名"
              width="180"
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
              width="100"
              align="center"
            >
            </el-table-column>
          </el-table>

          <!-- 学校榜 -->
          <el-table v-if="rankType == 2 || rankType == 3" class="tableCss" :data="schoolRankData" :row-class-name="tableRowClassName">
            <el-table-column
              prop="rank"
              label="排名"
              width="70"
              align="center"
            ></el-table-column>
            <el-table-column
              prop="cityName"
              label="城市"
              width="160"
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
          v-if="rankType >= 10"
            layout="prev, pager, next"
            @current-change="handleCurrentChangePersonal"
            :current-page.sync="pageStart2"
            :page-size="pageSize2"
            :total="totalNum2"
          ></el-pagination>

          <el-pagination
          v-if="rankType == RankType.School || rankType == RankType.SchoolInCity"
            layout="prev, pager, next"
            @current-change="handleCurrentChangeSchool"
            :current-page.sync="pageStart"
            :page-size="pageSize"
            :total="totalNum"
          ></el-pagination>
        </div>
      </el-col>

      <el-col :md="1"><div class="space"></div></el-col>

      <el-col :md="7" class="userIndex2026-right">
        <div class="personalInfo">
          <div style="width:90%;">

            <section>
              <span>
                <el-tooltip content="账号名称" placement="left">
                  <img src="../../../assets/images/userNameLogo.png"/>
                </el-tooltip>
              </span>
              <span class="spanText">{{ eventUser.userName }}</span>
            </section>

            <section>
              <span>
                <el-tooltip content="活动组别" placement="left">
                  <img src="../../../assets/images/groupLogo.png"/>
                </el-tooltip>
              </span>
              <span class="spanText"> {{ level ? $t(level) : "/" }}</span>
            </section>

            <section>
              <span>
                <el-tooltip content="学校" placement="left">
                  <img src="../../../assets/images/school-icon.png"/>
                </el-tooltip>
              </span>
              <span class="spanText" style="font-size: 18px;"> {{ userSchoolName ? userSchoolName : "/" }}</span>
            </section>

          </div>

          <div class="shortBtns">
            <el-tooltip content="修改信息" placement="bottom" v-if="eventUser.status == 1">
              <img src="../../../assets/images/edit.png" width="100%" @click="eventUser.editVisible = true" style="cursor: pointer;"/>
            </el-tooltip>

            <el-tooltip content="查看信息" placement="bottom" v-if="eventUser.status == 2">
              <img src="../../../assets/images/details.png" width="100%" @click="eventUser.editVisible = true" style="cursor: pointer;"/>
            </el-tooltip>

            <el-tooltip content="登出账号" placement="bottom">
              <img src="../../../assets/images/exitBtn.png" width="100%" @click="logOut" style="cursor: pointer;"/>
            </el-tooltip>
          </div>
          
          
        </div>
        <div class="announcement">
          <div class="announcementTitle">
            活动公告
          </div>
          <div class="announcement-Carousel">
            <span
              v-html="notice"
            ></span>
          </div>
        </div>

        <div class="myPoints">
          <span class="scoreTitle">当前得分</span>
          <span class="scoreNum">{{ stars ? stars : "/" }}</span>
        </div>

        <div class="controlbtn">
          <div class="btn startbtn" v-show="startGameShow === true"  
          @click="NeedRacePassword === true ? showRacePwdHandle() : goGameHandle()">
            <span>开始活动</span>
          </div>

          <div class="btn startbtn-non" v-show="startGameShow === false">
            <el-tooltip :content="startGameHint" placement="top">
              <span>开始活动</span>
            </el-tooltip>
          </div>


          <div v-if="cd_time > 0" class="cd_time">
              <div v-if="cd_time>3600*24">
                <label>{{ days }}</label>
                <label> 天 </label>
              </div>
              <div v-if="cd_time > 3600">
                <label>{{ hours }}</label>
                <label> 时 </label>
              </div>
              <div v-if="cd_time > 60">
                <label>{{ minutes }}</label>
                <label> 分 </label>
              </div>
              <div v-if="cd_time > 0">
                <label>{{ seconds }}</label>
                <label> 秒 </label>
              </div>                
            </div>

        </div>
      </el-col>

      <el-col :md="1"><div class="space"></div></el-col>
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
            您即将进行设备测试，该活动仅用于测试设备能够正常运行代码，请在活动前完成代码运行测试，活动中的题目与正式题目无关。
          </p>
          <el-button type="primary" @click="sendEnterCameraTest()"
          >我知道了</el-button
          >
        </div>
      </el-dialog>

      <!-- el-dialog
      :visible.sync = "TimeLimitNoticeShow"
      title="重要提示"
      center
        width="600px"
        height="500px"
        style="font-size:3em"
      >
        <div class="toTestDialog">
          <p>
            该活动为限时活动，从第一次进入活动时开始计时，60分钟后活动自动结束，将不能再进入活动。活动进行期间，你可以多次进入或离开活动。离开活动时，计时仍将继续。是否确认现在开始活动？
          </p>
          <p style="font-weight: bold;">
            若您已进入过活动，请忽略此提示。
          </p>
          <el-button type="info" @click="TimeLimitNoticeShow=false" style="margin-bottom: 0; font-size:20px;"><b>暂不开始</b></el-button>
          <el-button type="primary" @click="goGame()" style="font-size:20px;"><b>立即开始</b></el-button>
        </div>
      </el-dialog -->

      <ConfirmInfomation
        :eventUser="eventUser"
        :eventInfo="eventInfo"
        :visible.sync="eventUser.editVisible"
      />
  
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
import RacePassword from "../../common/racePassword.vue";
import { errorInfo } from "@/utils/error";
import * as Area from "@/utils/area";

import ConfirmInfomation from "./confirmInfomation.vue";

const RankType = {
  School: 2,
  SchoolInCity: 3,

  Personal: 10,
  PersonalInProvince: 11,
  PersonalInCity: 12,
  PersonalInCounty: 13,
  PersonalInSchool: 14,
}

export default {
  components: { 
    LeapPopup,
    RacePassword,
    ConfirmInfomation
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
      timeLimit: false,

      RacePasswordShow: false,
      TimeLimitNoticeShow: false,
      
      // 登录过期弹窗
      maskBox: false,

      rankType: RankType.Personal,
      RankType: RankType,
      Area: Area,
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
      stars: "",
      room: "",
      userSchoolName: "",

      eventUser: {
        id: undefined,
        eventId: undefined,
        gameId: undefined,
        mode: undefined,
        schoolId: undefined,
        userName: "",
        userGrade: undefined,
        userId: undefined,
        schoolName: "",
        teacherName: "",
        teacherMobile: "",
        editVisible: false,
      },

      startGameShow: false,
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
       * 用于区分进入活动按钮的url链接
       */
      mode: "",

      gameStartTime: null, // 倒计时,秒
      gameEndTime: null,

      timeTip: "",
      now: new Date(),

      cd_time: 0,
      days: 0,
      hours: 0,
      minutes: 0,
      seconds: 0,

      gameInfo: {
        aliasName: "",
        camera: false,
        endTimestamp: 0,
        gameId: 0,
        gameLevel: 0,
        gameMode: 0,
        gamename: "",
        gameType: 1,
        id: 0,
        maxLevel: 30,
        needPassword: false,
        signType: false,
        startTimestamp: 0,
      },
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
            this.name = c.data.userName;
            this.level = this.getGroup(c.data.gameId);
            this.userSchoolName = c.data.schoolName;

            Object.assign(this.eventUser, res.data.data);

            let areaId = this.eventUser.areaId;

            this.eventUser.areaList = [
                String(Math.floor(areaId / 10000)),
                String(Math.floor(areaId / 100)),
                String(areaId)
            ]
          });
      } catch (error) {
        this.$notify.error({
          title: "ERROR",
          message: "错误信息：" + error,
        });
      }
    },
    tableRowClassName({row, rowIndex}) {
        if (row.rank == 1) {
          return 'gold-row';
        } else if (row.rank == 2) {
          return 'silver-row';
        }
        else if (row.rank == 3) {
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


    eventUserCancel() {
      this.$refs.eventUserView.setCancel();
      this.eventUser.editVisible = false;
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

    setTime() {
      this.now = new Date();
      // Game Not Start
      if(this.now < this.gameStartTime){
        this.cd_time = (this.gameStartTime - this.now) / 1000;
        this.timeTip = this.$t("Starts at") + this.gameStartTime.toString();
        this.startGameShow = false;
        this.startGameHint = "活动尚未开始";

      // In game
      } else if (this.now < this.gameEndTime ){
        this.cd_time = (this.gameEndTime - this.now) / 1000;
        this.startGameShow = true;
        this.startGameHint = "活动进行中";

      } else if(this.now > this.gameEndTime){
        this.cd_time = 0;
        this.startGameShow = false;
        this.startGameHint = "活动已结束";

      } else {
        this.cd_time = 0;
      }
      
      const minute = 60;
      const hour = minute * 60;
      const day = hour * 24;

      this.days = Math.floor( this.cd_time / day);
      this.hours = Math.floor( this.cd_time % day / hour);
      this.minutes = Math.floor( this.cd_time % hour / minute);
      this.seconds = Math.floor( this.cd_time % minute);
    },

    handleCurrentChangePersonal(val) {
      this.personalRankSearch(val, this.pageSize2, this.gameId);
    },

    handleCurrentChangeSchool(val) {
      this.schoolRankSearch(val, this.pageSize, this.eventCode, this.rankType);
    },

    getCert() {
      window.open('https://home.icode.org.cn/myPage', '_blank')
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

    updateEventUser() {

    },

    // 开始游戏
    sendEnterGame() {
      this.$http
        .getAxios(`/user/enterGame`, {
          method: "post",
          data: {
            mode: this.mode,
            gameId: this.gameUserId,
            channel: this.channel, // 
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
          } else {
            this.$notify.error({
              title: this.$t("Error"),
              message: errorInfo(res),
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
    async schoolRankSearch(pageStart, size, eventCode, rankType) {
      this.schoolRankData = [];
      this.rankType = rankType;
      this.loading = true;

      let areaId = null;

      if(this.rankType == RankType.SchoolInCity) {
        areaId = Area.getCityId(this.eventUser.areaId);
      }

      setTimeout(() => {
        try {
          this.$http.getAxios
            .get("rank/querySchoolLeaderboard", {
              params: {
                pageStart: pageStart,
                pageSize: size,
                eventCode: eventCode,
                areaId: areaId,
              },
            })
            .then((res) => {
              var res = res.data;

              if (res.code == "0") {
                this.schoolRankData = res.data;
                this.schoolRankData.forEach(school => {
                  school.cityName = Area.getCityName(school.areaId);
                })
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
              channel: this.channel, 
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
            } else {
              this.$notify.error({
                title: this.$t("Error"),
                message: errorInfo(res),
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
    async gameStateCheck(gameId) {
      try {
        await this.$http
          .getAxios(`game/queryGameInfo`, {
            method: "get",
            params: {
              gameId: this.gameUserId,
            },
          }).then((res) => {
            const _res = res.data;

              if (_res.code == 0) {

                Object.assign(_res.data, this.gameInfo);

                this.gameStartTime = new Date(_res.data.startTimestamp * 1000);
                this.gameEndTime = new Date(_res.data.endTimestamp * 1000);
                this.timeLimit = _res.data.gameType == 11 ? true : false;

                } else {
                    this.$notify.error({
                        title: this.$t("Error"),
                        message: "出错信息：" + res.msg,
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
    async personalRankSearch(pageStart, pageSize, gameId, rankType) {
      this.loading = true;
      if(rankType) { this.rankType = rankType };
      this.selectGameId = gameId;

      let areaId = null;
      let schoolId = null;

      if(this.rankType == RankType.PersonalInCity) {
        areaId = Area.getCityId(this.eventUser.areaId);
      } else if (this.rankType == RankType.PersonalInProvince) {
        areaId = Area.getProvinceId(this.eventUser.areaId);
      }

      if(this.rankType == RankType.PersonalInSchool) {
        schoolId = this.eventUser.schoolId;
      }

      try {
        this.personalTable = [];
        this.totalNum2 = 0;
        

        this.$http.getAxios
            .get("rank/queryUserLeaderboard", {
                params: {
                    pageStart: pageStart,
                    pageSize: pageSize,
                    gameId: gameId,
                    areaId: areaId,
                    schoolId: schoolId,
                },
            })
            .then((res) => {
                var res = res.data;
                this.selectGameId = gameId;
                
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
    this.getUserInfo();
    this.gameUserId = sessionStorage.getItem(this.channel+"Login");
    this.mode = sessionStorage.getItem("mode");
    this.eventGame = JSON.parse(sessionStorage.getItem("eventGames"));

    if (this.gameUserId === null) {
      this.maskBox = true;
      this.startGameShow = false;
      this.logOutShow = false;
    } else {
      this.getScoreANDRoom(this.gameUserId);
      this.gameStateCheck(this.gameUserId);
      // if(this.eventInfo.personalRankMaxPage > 0){
      this.personalRankSearch(1, 10, this.gameUserId);
      // }

      // 倒计时
      setInterval(() => this.setTime(), 1000);
    }
    
  },
};
</script>

<style lang="scss">
.userIndex2026 {
  background: url("../../../assets/images/rankBg2023.png") center / cover no-repeat;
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
      justify-content: start;
      align-items: left;
      flex-wrap: wrap;
      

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
        margin: 5px;
        width: 100%;

        display:flex;
        justify-content: start;
        align-items: center;

        img {
          height: 100%;
        }

        span {
          padding-left: 10px;
          font-size: 20px;
          color: white;
          font-weight: bold;
          line-height: 30px;
          overflow:hidden;
          text-overflow:ellipsis;
          white-space:nowrap;
        }
      }

      .shortBtns {
        max-width: 30px;
        width:10%; 
        display: flex;
        flex-direction: column;
        justify-content: space-between;
        align-items:flex-end; 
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
        min-height: 200px;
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
          min-height: 240px;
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
          font-size: 32px;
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
      
      .timeTip {
        color: red;
      }

      .cd_time {
        width: 100%;
        display: flex;
        flex-direction: row;
        justify-content: space-evenly;
        margin: 1vw 1vh;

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
}
</style>



// WEBPACK FOOTER //
// src/components/contest/2026/userIndex.vue