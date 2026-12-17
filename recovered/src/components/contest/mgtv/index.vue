<template>
  <div class="mgtv-index" style="align-items: flex-start;">
    <video autoplay muted loop>
        <source src="https://c.icode.org.cn/contests/mgtv/mgtv_video.mp4"/>
    </video>

    <div class="template-title" style="margin-left: 5rem;">
      <!-- 比赛主数据 -->
      <div>
        <img v-if="eventInfo.keyView" class="logo" :src="eventInfo.keyView" style="width: 900px; height: 250px; margin-left: -5rem" />
      </div>

      <!-- 主标题 - 渐变 -->
      <h1 style="
       font-size: 45px;
       font-weight: bold;
       font-family: 'Montserrat', sans-serif;
       background: linear-gradient(45deg, #ff8a00, #e52e71);
       -webkit-background-clip: text;
       background-clip: text;
       color: transparent;
       display: inline-block;
     ">
       {{ eventInfo.eventTitle }}
      </h1>

      <!-- 副标题 - 淡橙色 -->
      <h2 style="
       font-size: 28px;
       font-weight: 500;
       font-family: 'Montserrat', sans-serif;
       font-style: italic;
       color: #FFA07A;
       opacity: 0.8;
       " v-html="eventInfo.subTitle">
      </h2>
    </div>


    <!-- <div class="btn prebtn">

      <el-tooltip :content=link.tips placement="top" v-for="link in eventInfo.mainLinks" :key="link.id">
        <button :class=link.class @click='toLogin(link.channel)'>
          {{link.name}}
        </button>
      </el-tooltip>

    </div> -->

    <div class="btn prebtn">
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

      <!-- 联系人二维码 -->
      <div v-if="eventInfo.qrcode" class="qrcode">
        <img :src="getQrcodeUrl(eventInfo.qrcode)" />
        <p>扫码添加赛事联系人</p>
      </div>
    </div>

  </div>
</template>

<script>

import { getQrcodeUrl } from '@/components/contest/template/event';

export default {
  props:['eventInfo'],
  data() {
    return {
      getQrcodeUrl: getQrcodeUrl,
      // QRList: EventInfo.QRList,
    };
    
  },
  created() {
    this.checkServerTime();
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

<style lang="scss">
.mgtv-index {
  position: relative;

  video {
    width: 100%;
    height: 100%;
    position: absolute;
    object-fit: cover;
    z-index: -999;
  }

  box-sizing: border-box;
  min-height: calc(100vh - 65px);
  background-size: 100%;

  display: flex;
  flex-direction: column;
  align-items: flex-start;
  justify-content: center;

  color: #fff;

  .template-title {
    z-index: 1;
    position: relative;
    text-align: center;
    padding: 10px;

    margin-top: 1rem;
    text-align: left;
    user-select: none;
    touch-action: none;

    h1 {
      letter-spacing: 2px;
      color: #fff;
      margin-bottom: 0;
    }
    h2 {
      color: #fff;
      margin-top: 1rem;
      font-weight:lighter;
    }
  }

  .prebtn {
    margin-top: 1rem;
    margin-left: 5rem;
    text-align: left;

    button {
      margin: 1rem;
      width: 200px;
      height: 64px;
      cursor: pointer;
      font-size: 32px;
      font-style: italic;
      color: white;
      background-color: rgba(128, 255, 255, 0.5);
      border: none;
      border-radius: 5px;
      letter-spacing: 8px;

      &:hover {
        scale: 1.03;
				transition: 0.1s;
      }
    }

    a {
      display: inline-block;
    }
  }

  .list {
    margin-top: 3.5rem;
    margin-left: 5rem;
    padding: 18px 0;
    margin-bottom: 7rem;
    width: 394px;
    // box-sizing: border-box;
    color: #fff;
    background-color: #ffffff22;
    border-radius: 5px;
    // padding:20px;
    text-align: left;
    // text-shadow: 0px 2px 5px #333; 
    ul {
      list-style-type: none;
      padding-inline-start: 0;
      li {
        margin-left: -10px;
        font-size:1rem;
        font-weight: lighter;
        line-height: 0.5rem;
        white-space: pre;
      }
    }
    
  }
}
</style>


// WEBPACK FOOTER //
// src/components/contest/mgtv/index.vue