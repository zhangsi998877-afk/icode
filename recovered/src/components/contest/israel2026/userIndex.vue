<template>
  <div class="template-userIndex" :style="getBgImg(eventInfo)">

    <div class="userBox">
      <div class="userIndex-right">
        <div class="announcement i18n">
          <div class="announcementText">
            <span v-html="$t(eventInfo.eventExplain)"></span>
          </div>
        </div>

        <div class="myPoints i18n">
          <div class="myPoints-zone">
            <!-- <section>
              <span class="myPoints-left">{{$t("School")}}</span>
              <span class="myPoints-right"> {{ userInfo.schoolName }}</span>
            </section> -->

            <section>
              <span class="myPoints-left">{{$t("Name")}}</span>
              <span class="myPoints-right"> {{ userInfo.userName }}</span>
            </section>

            <section>
              <span class="myPoints-left">{{$t("Group")}}</span>
              <span class="myPoints-right"> {{ $t(userInfo.gameName) }}</span>
            </section>
            <section>
              <span class="myPoints-left">{{$t("Score")}}</span>

              <span class="myPoints-right">
                <i class="el-icon-star-on" style="color: rgb(253, 228, 24)"></i>
                {{ userInfo.userScore }}</span
              >
            </section>
          </div>
        </div>

        <div class="controlbtn">
          <div class="btn startbtn-non" v-show="startBtnState == 0 || startBtnState == 2 || startBtnState == 6">
            <el-tooltip :content="startGameHint" placement="top">
              <span style="font-size:">{{$t('To be start')}}</span>
            </el-tooltip>
          </div>
          <div class="btn startbtn" v-show="startBtnState == 1"  
            @click="showRacePwdHandle()">
            <el-tooltip :content="startGameHint" placement="top">
              <span>{{ $t("Enter the event password") }}</span>
            </el-tooltip>
          </div>
          <div class="btn startbtn" v-show="startBtnState == 3"  
            @click="goGameHandle()">
            <el-tooltip :content="startGameHint" placement="top">
              <span>{{$t('Start')}}</span>
            </el-tooltip>
          </div>
          <div class="btn startbtn-non" v-show="startBtnState == 4">
            <el-tooltip :content="startGameHint" placement="top">
              <span>{{$t('Event_Ended')}}</span>
            </el-tooltip>
          </div>

          <!-- <div class="startbtn" v-show="startBtnState == 5" @click="logOut()">
            <el-tooltip :content="$t('Click to log in again')" placement="top">
              <span>{{ $t('Re-login') }}</span>
            </el-tooltip>
          </div>

          <div class="btn logoutbtn" v-show="startBtnState != 5"  @click="logOut()"> 
            <el-tooltip :content='$t("Click to log out")' placement="top">
              <span>{{$t('LOG OUT')}}</span>
            </el-tooltip>
          </div> -->

          <div v-if="cd_seconds > 0" class="cd_time">
              <div v-show="cdTime.days > 0">
                <label>{{ cdTime.days }}</label>
                <label> {{$t('Days')}} </label>
              </div>
              <div v-show="cdTime.hours > 0">
                <label>{{ cdTime.hours }}</label>
                <label> {{$t('Hours')}} </label>
              </div>
              <div v-show="cdTime.minutes > 0">
                <label>{{ cdTime.minutes }}</label>
                <label> {{$t('Minutes')}} </label>
              </div>
              <div v-show="cdTime.seconds > 0">
                <label>{{ cdTime.seconds }}</label>
                <label> {{$t('Seconds')}} </label>
              </div>                
            </div>
        </div>
      </div>

      <div class="userIndex-left" v-if="eventInfo.personalRankMaxPage || eventInfo.schoolRankMaxPage">
        <div class="slogan">
          <!-- 活动主标题 -->
          <h2 v-for="title in eventInfo.eventTitle.split('\n')" :key="title">{{ $t(title) }}</h2>
        </div>

        <section class="rankType">
          <span
            :class="{ active: rank_type == RankType.PersonalLeadboard }"
            @click="rank_type = RankType.PersonalLeadboard; personalRankSearch(1, pageSize2, userGameId)"
            >{{ $t("Leaderboard")}}
          </span>

          <span v-if="eventInfo.config.personalRankboardDomestic"
            :class="{ active: rank_type == RankType.PersonalLeadboardDomestic }"
            @click="rank_type = RankType.PersonalLeadboardDomestic; personalRankSearch(1, pageSize2, userGameId)"
            >{{ $t("Leaderboard(Domestic)")}}
          </span>

          <span
            :class="{ active: rank_type == RankType.SchoolRanking }"
            @click="schoolRankSearch(1, 10, eventInfo.eventCode)"
            >{{ $t("School Ranking")}}
          </span>

        </section>

        <div class="rankRangeTwo" 
          v-if="showPersonalTable"
          style="text-align: left;">
          <div v-for="game in eventInfo.eventGames" :key="game.gameId">
            <el-button
              :class="{active: selectGameId == game.gameId}"
              type="text"
              @click="personalRankSearch(1, pageSize2, game.gameId)"
              >
              {{ $t(game.aliasName) }}
            </el-button>
          </div>
        </div>

        <div
          class="board"
          v-loading="loading"
          element-loading-text="loading..."
          element-loading-spinner="el-icon-loading"
          element-loading-background="rgba(0, 0, 0, 0.5)"
        >
          <!-- 个人榜 -->
          <el-table v-if="showPersonalTable" class="tableCss" :data="personalTable">
            <template slot="empty">
              <el-empty :image-size="50" :description='$t("No data avaiable")'></el-empty>
            </template>


            <el-table-column
              prop="rank"
              :label='$t("Rank")'
              min-width="60"
              align="center"
            ></el-table-column>
            <el-table-column
              prop="firstName"
              :label='$t("Name")'
              min-width="80"
              align="center"
            ></el-table-column>
            <el-table-column
              prop="schoolCnName"
              :label='$t("School")'
              min-width="120"
              align="center"
            ></el-table-column>
            <el-table-column
              prop="totalScore"
              :label='$t("Total Score")'
              min-width="80"
              align="center"
            >
            </el-table-column>

            <!-- 个人排行榜，显示国家，国旗 -->
            <el-table-column v-if="eventInfo.config.personalRankboardNationColumn" 
              prop="areaId" :label='$t("Nation")' min-width="60" align="center"
              >
              <template slot-scope="scope">
                <el-tooltip :content="$t(Area.getNationName(scope.row.areaId))" placement="top">
                  <span :class="Area.getNationClassName(scope.row.areaId)"></span>
                </el-tooltip>
              </template>
            </el-table-column>


          </el-table>

          <!-- 学校榜 -->
          <el-table v-else-if="rank_type == 2" class="tableCss" :data="schoolRankData">
            <template slot="empty">
              <el-empty :image-size="50" :description='$t("No data avaiable")'></el-empty>
            </template>
            <el-table-column
              prop="rank"
              :label='$t("Rank")'
              min-width="40"
              align="center"
            ></el-table-column>
            <el-table-column
              prop="schoolCnName"
              :label='$t("School")'
              min-width="200"
              align="center"
            ></el-table-column>
            <el-table-column
              prop="totalScore"
              :label='$t("Total Score")'
              min-width="80"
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
          v-if="showPersonalTable"
            layout="prev, pager, next"
            @current-change="handleCurrentChangePersonal"
            :current-page.sync="pageStart2"
            :page-size="pageSize2"
            :total="totalNum2"
          ></el-pagination>

          <el-pagination
          v-if="rank_type == RankType.SchoolRanking"
            layout="prev, pager, next"
            @current-change="handleCurrentChangeSchool"
            :current-page.sync="pageStart"
            :page-size="pageSize"
            :total="totalNum"
          ></el-pagination>
        </div>
      </div>

      <!-- <knowledge v-if="eventInfo.personalRankMaxPage==0 && eventInfo.schoolRankMaxPage==0 && gameInfo.gameId"
        :eventInfo="eventInfo" :gameInfo="gameInfo">
      </knowledge> -->
      <placeholder v-if="eventInfo.personalRankMaxPage==0 && eventInfo.schoolRankMaxPage==0"
        :eventInfo="eventInfo">
      </placeholder>
    </div>

    <LeapPopup
      v-show="maskBox"
      @onOK="logOut"
      :title='$t("Session_Expired")'
      :content='$t("Session_Expired_Message")'
      :okButtonTxt='$t("Confirm")'
      :isConfirm="false"
    ></LeapPopup>

    <div class="container">
      <el-dialog
      :visible = "userInfo.toTestDialogShow"
      :title="$t('Important Notes')"
      center
      >
        <div>
          <p v-if="gameInfo.camera">
            {{ $t("You are about to take a camera test.") }}
          </p>
          <p v-else>
            {{ $t("You are about to take a training") }}
          </p>
          <div class="btnlist">
            <button class="up" @click="sendEnterCameraTest()"><b>{{ this.$t('Start now') }}</b></button>
            <button class="raise" @click="userInfo.toTestDialogShow=false">{{ this.$t('Cancel') }}</button>
          </div>
        </div>
      </el-dialog>

      <el-dialog
        :visible.sync = "TimeLimitNoticeShow"
        :title='$t("Important Notes")'
        center
      >
        <div>
          <p>
            {{ this.$t('limited-time event notes') }}
          </p>
          <p>
            {{ this.$t('If you have already entered the event, please ignore this message.') }}
          </p>
        </div>
        <div class="btnlist">
          <button class="up" @click="goGame(userGameId)"><b>{{ this.$t('Start now') }}</b></button>
          <button class="raise" @click="TimeLimitNoticeShow=false">{{ this.$t('Cancel') }}</button>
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
import knowledge from "@/components/common/knowledge.vue";
import placeholder from "@/components/common/placeholder.vue";

import { convertToDate } from "@/utils/time";
import { errorInfo } from "@/utils/error";
import { getBgImg } from '@/components/contest/template/event';

// import '@/style/contest.scss';
import '@/components/contest/assets/css/template.scss';
import "flag-icons/css/flag-icons.min.css";

import I18nUtils from '@/utils/i18nUtils';
import * as Domain from '@/utils/domain.js'; 
import * as Area from "@/utils/area";


export default {
  props:['eventInfo', 'userInfo'],
  components: { 
    LeapPopup,
    RacePassword,
    knowledge,
    placeholder,
  },

  data() {
    return {
      getBgImg: getBgImg,
      loading: false,
      timeLimit: false,

      RacePasswordShow: false,
      TimeLimitNoticeShow: false,
      
      
      // 登录过期弹窗
      maskBox: false,

      showPersonalTable: true,
      rank_type: 1,
      RankType: {
        PersonalLeadboard: 1,
        SchoolRanking: 2,
        PersonalLeadboardDomestic: 3
      },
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

      startGameShow: true,
      startGameHint: "",

      startBtnState: 0,
      startGameHint: "",

      /**
       * 这个值分渠道和用户，具体参考API返回值，用于排行榜搜索
       */
      gameId: "",

      // 固定值，从gameId中脱离出，防止被污染
      userGameId: "",

      isPswRight: false,

      // finalTime: new Date(Date.UTC(2023, 11, 10, 12, 30, 0)),

      gameStartTime: null, // 倒计时
      gameEndTime: null,

      timeTip: "",
      now: new Date(),
      timeoutId: null,

      cd_seconds: 0, // 秒
      cdTime : {
        days: 0,
        hours: 0,
        minutes: 0,
        seconds: 0,
      },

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

      Area: Area,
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
              gameId: this.userGameId,
              password: val,
            },
          })
          .then((res) => {
            const _res = res.data;
            if (_res.code == 0) {
              // 存入session
              sessionStorage.setItem("gamePsw", val);
              this.RacePasswordShow = false;
              this.isPswRight = true;
              this.$notify.success({
                title: this.$t("Correct Password"),
                message: this.$t("Password entered correctly"),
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
              gameId: this.userGameId,
              password: val,
            },
          })
          .then((res) => {
            const _res = res.data;
            if (_res.code == 0) {
              // 存入session
              sessionStorage.setItem("gamePsw", val);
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
        this.goGame(this.userGameId);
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

      if(this.gameInfo.gameId == 26124211) {
        this.cd_seconds = null; // 26124211特殊处理，不展示倒计时
      }

      this.cdTime = convertToDate(this.cd_seconds);

      if (this.now < this.gameStartTime){
        // this.timeTip = "倒计时:" + convertToDateString(this.cd_seconds);
        this.startBtnState = 6;
        this.startGameHint = this.$t("Event not start yet, be patient");
      } else if (this.now <= this.gameEndTime ){
          this.startBtnState = 3;
          this.startGameHint = this.$t("Click to start the event");
      } else if(this.now > this.gameEndTime){
          this.startBtnState = 4;
          this.startGameHint = this.$t("Event_Ended_Message");
          return;
      } else {
        this.startBtnState = 5;
        this.startGameHint = this.$t("User or event information is incorrect");
      }

      // Game Not Start
      if (this.gameInfo.needPassword && this.isPswRight == false) {
        if((this.gameStartTime - this.now)/1000 > pswTime*60){
          // this.timeTip = "倒计时 " + convertToDateString(this.cd_seconds);
          this.startBtnState = 0;
          this.startGameHint = this.$t("You can enter the event password {pswTime} minutes before the event. Please wait.", { pswTime: pswTime });
        } else {
          this.pswWindowShow = true;
          this.startBtnState = 1;
          this.startGameHint = this.$t("Enter the event password");
        }

        return;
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
            title: this.$t("LOG OUT"),
          });
        } else {
          this.$notify.error({
            title: this.$t("Sorry"),
            message: this.$t("Error message: {msg}", { msg: res.msg }),
          });
        }
      });
    },

    // 开始游戏
    sendEnterGame(gameId) {
      this.$http
        .getAxios(`/user/enterGame`, {
          method: "post",
          data: {
            mode: this.gameInfo.gameMode,
            gameId: gameId, 
            channel: this.eventInfo.channel, // 决赛
          },
        })
        .then((res) => {
          var res = res.data;
          if (res.code == "0") {
            let urls = `${ Domain.getOriginUrl("c", "ide") }?`
              + `&mode=${this.gameInfo.gameMode}`
              + `&game=${gameId}`
              + `&channel=${this.eventInfo.channel}`
              + `&language=${this.$i18n.locale}`;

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
      this.eventInfo.eventGames.forEach((game) => {
          if (game.gameId == gameId) {
            gameName = game.aliasName;
          }
        });
      return gameName;
    },

     // 获取学校榜信息
    async schoolRankSearch(pageStart, size, eventCode) {
      this.schoolRankData = [];

      this.rank_type = this.RankType.SchoolRanking;
      this.showPersonalTable = false;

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
                  message: "信息1：" + res.msg,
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

      this.goGame(gameId);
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
              this.userInfo.userName = c.data.userName || "/";
              this.userInfo.userScore = c.data.score || 0;
              this.userInfo.schoolName = c.data.schoolName || "/";
              this.userInfo.gameName = this.getGroup(this.userGameId);
              this.userInfo.userId = c.data.userId;
              this.userInfo.areaId = c.data.areaId;
            } else {
              this.maskBox = true;
              this.startGameShow = false;

              this.$notify.error({
                title: this.$t("Sorry"),
                message: this.$t("Login_Failed_Message")
              });

            }
          });
      } catch (error) {
        this.maskBox = true;
        this.$notify.error({
          title: this.$t("Sorry"),
          message: "信息2：" + error,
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
              gameId: this.userGameId,
            },
          })
          .then((res) => {
            const _res = res.data;
            
            if (_res.code == 0) {
              this.gameInfo = _res.data;

              this.gameStartTime = new Date(_res.data.startTimestamp * 1000);
              this.gameEndTime = new Date(_res.data.endTimestamp * 1000);
              this.timeLimit = _res.data.gameType == 11 ? true : false;

            } else {
              this.$notify.error({
                title: this.$t("ERROR"),
                message: this.$t("Unable to retrieve event information"),
              });
            }
          });
      } catch (e) {
        console.log(e);
      }
    },

    // 获取用户榜信息
    async personalRankSearch(pageStart, pageSize, gameId) {
      this.showPersonalTable = true;
      this.loading = true;

      try {
        this.personalTable = [];
        this.totalNum2 = 0;
        
        let areaId = this.rank_type == this.RankType.PersonalLeadboardDomestic ? this.userInfo.areaId : undefined;

        this.$http.getAxios
            .get("rank/queryUserLeaderboard", {
                params: {
                    pageStart: pageStart,
                    pageSize: pageSize,
                    gameId: gameId,
                    areaId: areaId,
                },
            })
            .then((res) => {
                var res = res.data;
                this.selectGameId = gameId;
                setTimeout(() => {
                    if (res.code == "0") {
                        this.personalTable = res.data;
                        this.pageStart2 = pageStart;
                        this.totalNum2 = res.total > (this.eventInfo.personalRankMaxPage*10) ? this.eventInfo.personalRankMaxPage*10 : res.total;
                        this.gameId = gameId;

                    } else if (res.code == '132') {
                      console.log("排行榜关闭");

                    } else {
                        this.$notify.error({
                            title: this.$t("Sorry"),
                            message: "信息3：" + res.msg,
                        });
                    }

                    this.loading = false;
                }, 500);
            });
      } catch (error) {
          this.$notify.error({
              title: this.$t("An error occurred"),
              message: "信息" + " ： " + error,
          });
      }
    },
    
    getUserIndex() {
      this.userGameId = sessionStorage.getItem(`GameId_${this.eventInfo.eventCode}`);
      this.selectGameId = this.userGameId; // 初始默认为用户组别

      if (this.userGameId === null) {
        this.maskBox = true;
        this.startGameShow = false;
      } else {
        this.gameStateCheck();
        this.queryUserGameScore(this.userGameId);
        this.personalRankSearch(1, 10, this.userGameId);
      }
      setInterval(() => this.setTime(), 1000);
    },

    async getServerTime() {
      this.$http.getAxios(`foo/getTime`).then((res) => this.now = new Date(res.data ? res.data * 1000 : null));

      // 每60秒访问一次服务器
      clearTimeout(this.timeoutId);
      this.timeoutId =  setTimeout(() => {
        this.getServerTime()
      }, 60000);
    },

    initEvent(){
      document.addEventListener("visibilitychange", () => {
        if (document.visibilityState == 'visible') {
          this.getServerTime();
        }
      });
      
      if(this.eventInfo.eventExplain.startsWith("<div>")) {
        document.getElementById("announcement").innerHTML =  this.eventInfo.eventExplain;
      }
    },
  },


  async created(){
    this.getUserIndex();
    this.getServerTime();
    this.goGame = this.$lodash.throttle(this.sendEnterGame, 1000);
    this.initEvent();
  },
  

  mounted() {
    I18nUtils.initLanguage(this);
  },
};
</script>



// WEBPACK FOOTER //
// src/components/contest/israel2026/userIndex.vue