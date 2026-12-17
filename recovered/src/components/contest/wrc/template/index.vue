<template>
  <div class="wrc-index" :style="getBgImg()">
    <div class="wrc-title">
      <!-- 比赛主标题 -->
      <img class="logo" src="https://c.icode.org.cn/contests/wrc/wrc_2026_bg.png" />
      <!-- <h1>2024世界机器人大赛</h1> -->

      <!-- 活动主标题 -->
      <h1 v-html="eventInfo.eventTitle"></h1>
      <!-- 活动副标题 -->
      <!-- <h2 v-html="eventInfo.subTitle"></h2> -->
    </div>

    <div class="btn btnlist">
      <el-tooltip v-if="eventInfo.signUpBtn" content="点击注册" placement="top">
        <button class="raise2" @click="toSignup">注册活动</button>
      </el-tooltip>
      <el-tooltip content="点击开始ICode之旅" placement="top">
        <button class="raise" @click="toLogin">参加活动</button>
      </el-tooltip>
    </div>

    <!-- 支持单位 -->
    <div class="support">
      <div class="center">
        <div v-for="(item, index) in eventInfo.orgList" :key="index" class="left">
          <div v-for="(v, k) in item" :key="k" class="left">
            <span><b>{{ k }}</b>：</span>
            <div class="column">
              <span v-for="(j, i) in v" :key="i">{{ j }}</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  
  </div>
</template>

<script>

import '@/components/contest/assets/css/wrc.scss';

export default {
  props:['eventInfo'],

  data() {
    return {
    };
  },

  created() {
    this.checkServerTime();
  },

  methods: {
    getBgImg() {
      let url;
      if(!this.eventInfo.bgImg) {
        url = `https://c.icode.org.cn/statics/assets/backgrounds/std_bg_wrc.jpg`;
      } else if(this.eventInfo.bgImg.startsWith("http")) {
        url = this.eventInfo.bgImg;
      } else {
        url = `https://c.icode.org.cn/statics/assets/backgrounds/std_bg_${this.eventInfo.bgImg}.jpg`;
      }
      
      return { background: `url("${url}") center / cover no-repeat` }
    },
    toLogin() {
      this.$router.push({
        path: "/"+ this.eventInfo.channel + "/login",
      });
    },
    toSignup() {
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
                  title: this.$t("时间差异过大"),
                  message: "你的本地时间和服务器时间差距较大，请检查一下您的电脑本地时间。"
                });      
              }

            } else {
              this.$notify.error({
                title: this.$t("无法连接到服务器"),
                message: "无法连接到服务器，请确认您的网络正常",
              });
            }
          });
      } catch (e) {
        console.log(e);
      }
    },
  }
};
</script>


// WEBPACK FOOTER //
// src/components/contest/wrc/template/index.vue