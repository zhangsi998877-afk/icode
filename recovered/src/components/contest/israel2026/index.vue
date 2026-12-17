<template>
  <div class="template-index" :style="getBgImg(eventInfo)" :dir="$i18n.locale == 'he' || $i18n.locale == 'ar' ? 'rtl' : 'ltr'">
    <div class="template-title">
      <!-- 比赛主数据 -->
      <img v-if="eventInfo.keyView" class="logo" :src="eventInfo.keyView" />

      <!-- 活动主标题 -->
      <h1 v-for="title in eventInfo.eventTitle.split('\n')" :key="title">{{ $t(title) }}</h1>

      <!-- 活动副标题 -->
      <h2 v-for="title in eventInfo.subTitle.split('\n')" :key="title">{{ $t(title) }}</h2>
      
    </div>

    <div class="btn btnlist mainbtn" v-if="logined">
      <el-tooltip :content='$t(link.tips)' placement="top" v-for="link in eventInfo.mainLinks" :key="link.id">
        <button v-if="link.channel" :class=link.class @click='toLogin(link.channel)'>
          {{ $t(link.name) }}
        </button>
        <button v-else-if="link.path" :class=link.class @click='toPath(link.path)'>
          {{ $t(link.name) }}
        </button>
        <button v-else-if="link.href" :class=link.class @click='toHref(link.href)'>
          {{ $t(link.name) }}
        </button>
        <button v-else :class=link.class>
          {{ $t(link.name) }}
        </button>
      </el-tooltip>

      <el-tooltip v-if="eventInfo.signUpBtn" :content='$t("Account_Register_Tip")' placement="top">
        <button class="raise2" @click="toSignup">{{$t("Account_Register")}}</button>
      </el-tooltip>

      <el-tooltip v-if="eventInfo.startBtn" :content='$t("Start_Event_Tip")' placement="top">
        <button class="raise" @click="toLogin(eventInfo.channel)">{{ $t("Start_Event") }}</button>
      </el-tooltip>
    </div>
    <div class="btn btnlist mainbtn">
      <!-- Avaiable for Guest User -->
      <el-tooltip v-if="eventInfo.config && eventInfo.config.guest" :content='$t("Start_Event_Tip")' placement="top">
        <button class="raise" @click="nicknameDialogVisible = true;">{{ $t("Start_Event") }}</button>
      </el-tooltip>
    </div>


    <div class="support">
      <div class="center">
        <div v-for="(item, index) in eventInfo.orgList" :key="index" class="left">
          <div v-for="(v, k) in item" :key="k" class="left">
            <span><b>{{ $t(k) }}</b>：</span>
            <div class="column">
              <span v-for="(j, i) in v" :key="i">{{ $t(j) }}</span>
            </div>
          </div>
        </div>
      </div>

      <!-- 联系人二维码 -->
      <div v-if="eventInfo.qrcode" class="qrcode">
        <img :src="getQrcodeUrl(eventInfo.qrcode)" />
        <p>{{ $t("Event_Contact") }}</p>
      </div>
    </div>

    <el-dialog :visible.sync="nicknameDialogVisible"
      width="400px"
      align-center
      >

        <p style="white-space: pre-line;">{{ $t("Guest_Information") }}</p>
      	<el-input
					:placeholder="$t('input your grade')"
					v-model="nickname"
					style="width: 340px;"
				>
				</el-input>
        <el-button @click="toGuestLogin()" style="margin-top: 1rem;">{{$t("Confirm")}}</el-button>
    </el-dialog>
  </div>
</template>

<script>

import '@/components/contest/assets/css/template.scss';
import { getBgImg, getQrcodeUrl, parseEventInfo } from '@/components/contest/template/event';

export default {
  props:['eventInfo'],
  data() {
    return {
      nicknameDialogVisible: false,
      nickname: "",
      getBgImg: getBgImg,
      getQrcodeUrl: getQrcodeUrl,
      logined: false,
      // QRList: EventInfo.QRList,
    };
    
  },
  async created() {
    this.checkServerTime();
    let channel = "israel2026" + (this.$route.params['channel'] || "");
    
    if(channel != this.eventInfo.channel) {
      await this.getEventInfo({channel: channel});
    }

    await this.checkJWT();
  },

  methods: {
    toHref(href) {
      window.location.href = href;
    },
    toPath(path) {
      window.location.href = window.location.origin + path;
    },

    toLogin(channel) {
      if(channel == this.eventInfo.channel && this.eventInfo.status != 1) {
        this.$notify.error({
          title: this.$t("Event_Ended"),
          message: this.$t("Event_Ended_Message")
        });
        return;
      }

      if(!channel) return;

      this.$router.push({path: "/"+ (channel || this.eventInfo.channel) + "/login"});
    },

    async toGuestLogin() {
      if(!this.nickname) {
        this.$notify.error({
          title: this.$t("Error"),
          message: this.$t("input your grade")
        });
        return;
      }

      const res = await this.$http.getAxios(`israel/user/guest`, {
        method: "post",
        data: {
          eventCode: this.eventInfo.eventCode,
          nickname: this.nickname,
        }
      })

      console.log(res);
      this.handleLoginResponse(res);
    },

    inputGuestName() {
      this.nicknameDialogVisible = true;
    },

    toSignup() {
      if(this.eventInfo.status != 1) {
        this.$notify.error({
          title: this.$t("Event_Ended"),
          message: this.$t("Event_Ended_Message")
        });
        return;
      }

      this.$router.push({
        path: "/"+ this.eventInfo.channel + "/signup",
      });
    },

    async checkServerTime() {
      try {
        await this.$http
          .getAxios(`foo/getTime`, {
            method: "get",
          })
          .then((res) => {

            if (res.status == 200) {
              let timeGap = Math.abs(new Date().getTime() / 1000 - res.data);
              if(timeGap > 300){ // 5分钟以上提示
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

    /** 判断是否登录过 */
    async checkLoginStatus(){
      await this.$http.getAxios("/user/queryUserInfo")
        .catch(e => console.log(e))
        .then(res => {
          if (res && res.data && res.data.code == "0") {
            if(this.eventInfo.channel == "israel2026_0") {
              this.logined = true;
              return;
            }
            this.$nextTick(() => {
              this.$router.push({path: "/"+ this.eventInfo.channel + "/userIndex"});
            });
          }
        })
    },

    async getEventInfo(params) {
      try {
        await this.$http
          .getAxios(`event/getEvent`, {
            method: "get",
            params: params,
          })
          .then((res) => {
            const _res = res.data;

            if (_res.code == 0) {

              Object.assign(this.eventInfo, _res.data);
              parseEventInfo(this.eventInfo);

            } else {
              this.$notify.error({
                title: this.$t("Event_Not_Ready"),
                message: this.$t("Event_Not_Ready_Message"),
              });
            }

          });
      } catch (e) {
        console.log(e);
      }
    },

    async checkJWT() {
      const queryString = window.location.search;
      const urlParams = new URLSearchParams(queryString);

      const id_token = urlParams.get('id_token');
      const lang = urlParams.get('lang');
      const classGrade = urlParams.get('class');
      const gender = urlParams.get('gender');

      if(id_token == null) {
        // await this.checkLoginStatus();
        return;
      };

      await this.loginWithJWT({
        id_token: id_token,
        lang: lang,
        class: classGrade,
        gender: gender,
        eventCode: this.eventInfo.eventCode,
      });
    },

    handleLoginResponse(res) {
      if(!res) {
        this.$notify.success({
          title: this.$t("Failed"),
          message: this.$t("Something wrong, please retry."),
        });
        return;
      }

      if(res.data && (res.data.code == 93 || res.data.code == 1)) {
        this.$notify.success({
          title: this.$t("Failed"),
          message: this.$t("Token is invalid"),
        });
        console.log(res.data.msg);
        return;
      }

      if(res.data && res.data.code != 0) {
        this.$notify.success({
          title: this.$t("Failed"),
          message: this.$t(res.data.msg),
        });
        return;
      }

      this.$notify.success({
        title: this.$t("Success."),
        message: this.$t("Logined Successfully."),
      });

      this.logined = true;

      // 特殊处理，首页项目
      if(this.eventInfo.channel == "israel2026_0") {
        return;
      }

      const gameId = res.data.data.gameId;
      setTimeout(() => {
        sessionStorage.setItem(`GameId_${this.eventInfo.eventCode}`, gameId);
        this.$router.push({
          path: "/" + this.eventInfo.channel + "/userIndex"
        });
      }, 500);
    },

    async loginWithJWT(data) {
      const res = await this.$http.getAxios("/israel/user/access", {
        method: "POST",
        data: data
      });

      this.handleLoginResponse(res);
    },
  }
};
</script>

<style lang="scss">

.el-dialog {

  font-size: 4em;
  color: white;
  border-radius: 10px;
  border: 1px solid white;
  background-color: #0d6bf1;

  .el-dialog__body {
    p {
      color: white;
    }
  }

  .el-input__inner {
      background-color: transparent;
      color: white;
  }


}
</style>


// WEBPACK FOOTER //
// src/components/contest/israel2026/index.vue