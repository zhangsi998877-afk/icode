<template>
  <div class="contest-index" :style="getBgImg()">
    <div class="title">
      <!-- 活动主标题 -->
      <h1 v-html="eventInfo.eventTitle"></h1>
      <!-- 活动副标题 -->
      <h2 v-html="eventInfo.subTitle"></h2>
    </div>

    <!-- 报名和活动按钮 -->
    <!-- 图片模式 -->
    <!-- <div class="btn prebtn">
      <img v-if="eventInfo.signUpBtn" src="@/components/contest/assets/std_register.png"
        width="160px"
        @click="toSignup"/>
      <img src="@/components/contest/assets/std_login.png"
        width="160px"
        @click="toLogin"/>
    </div> -->
    <!-- 文字模式 -->
    <div class="btn btnlist">
      <el-tooltip v-if="eventInfo.signUpBtn" content="点击注册" placement="top">
        <button class="raise2" @click="toSignup">注册活动</button>
      </el-tooltip>
      <el-tooltip content="点击开始ICode之旅" placement="top">
        <button class="raise" @click="toLogin">参加活动</button>
      </el-tooltip>
    </div>



    <!-- 支持单位信息 -->
    <div class="bottomInfo">
      <div class="list">
        <ul>
          <li v-for="item in orgList" :key="item.id">
            {{ item }}
          </li>
        </ul>
      </div>
      <!-- 联系人二维码 -->
      <!--       
      <div class="qrmode">
        <img src = "../assets/dev.png" />
        <p>扫码添加赛事联系人</p>
      </div> -->

    </div>
  </div>
</template>

<script>
import {EventInfo} from "./eventConfig";


export default {
  data() {
    return {
      eventCode: EventInfo.eventCode,
      eventInfo: {},
      orgList: EventInfo.orgList,
      QRList: EventInfo.QRList,
    };
    

  },
  created() {
    this.checkServerTime();
    this.getEventInfo();
  },
  methods: {
    getBgImg() {
      if(this.eventInfo.bgImg == undefined) return {};
      return (this.eventInfo.bgImg && this.eventInfo.bgImg.startsWith("http")) ?
        { background: `url("${this.eventInfo.bgImg}") center / cover no-repeat` } :
        { background: `url("https://c.icode.org.cn/statics/assets/backgrounds/std_bg_${this.eventInfo.bgImg}.jpg") center / cover no-repeat` }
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
// src/components/contest/wrc_learn/compete-Pre.vue