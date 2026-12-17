<template>
  <div id="israel_wrapper">
    <header>
      <div id="logo" class="logo">
        <a href="/2026_global">
          <img alt="ICode" src="../../../assets/images/logo.png"/>
        </a>
      </div>

      <nav>
        <div class="changeLangBtn" @click.stop="moreLang()">
          <img class="naviIcon" src="../../../assets/images/language.png"/>
          <span class="language">{{ $t("language") }}</span>
          
          <ul v-show="changeLangBox" class="chooseLangUl">
            <li
              v-for="(item, index) in langList"
              :key="index"
              @click="setLanguage(item.id)"
            >
              {{ item.name }}
            </li>
          </ul>
        </div>

        <!-- <div class="changeLangBtn" v-if="$i18n.locale == 'zh'">
          <a href="/2026_test" target="_blank">{{ $t("模拟赛") }}</a>
        </div> -->
        <div class="changeLangBtn">
          <a href="/2026_global/rank" target="_blank">{{ $t("Rank") }}</a>
        </div>
        <div class="changeLangBtn" v-if="$route.path.includes('userIndex')">
          <a href="#" @click="logOut">{{ $t("Log out") }}</a>
        </div>
        <div class="network-status" :title="networkLatency > 0 ? networkLatency + 'ms' : 'N/A'" @click="measureNetworkLatency">
          <span class="network-dot" :style="{ backgroundColor: networkColor }"></span>
        </div>
      </nav>
    </header>

    <main>
      <router-view :eventInfo="eventInfo" v-if="eventInfo.id" />
    </main>

    <footer>
      <span>Copyright © 2019-2026 ICODE.ORG</span>
      <span>All Rights Reserved</span>
    </footer>
  </div>
</template>

<script>
import I18nUtils from '../../../utils/i18nUtils';
import { parseEventInfo } from '@/components/contest/template/event';

export default {
  data() {
    return {
      changeLangBox: false,
      langList: I18nUtils.langList,
      eventInfo: {
        channel: null,
        config: {},
      },
      networkLatency: -1, // -1 means not yet measured, 0 means unreachable
      networkTimer: null,
    };
  },

  computed: {
    networkColor() {
      if (this.networkLatency < 0) return 'gray';       // not yet measured / unreachable
      if (this.networkLatency === 0) return 'gray';      // unreachable
      if (this.networkLatency < 100) return '#67C23A';   // green
      if (this.networkLatency < 1000) return '#E6A23C';  // orange
      return '#F56C6C';                                   // red
    },
  },

  methods: {
    setLanguage(lang) {
      I18nUtils.updateDivLanguage(lang);
      I18nUtils.setLanguage(this, lang);
    },

    moreLang() {
      this.changeLangBox = !this.changeLangBox;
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
              this.eventInfo = _res.data;
              parseEventInfo(this.eventInfo);
              I18nUtils.initLanguage(this);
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
    
    // 退出登录
    logOut() {
      this.$http.getAxios.post("user/logout").then((res) => {
        var d = res.data;

        if (d.code == "0") {
          this.startGameShow = false;
          this.logOutShow = false;
          this.$router.push({ path: "/2026_global/login" });

          this.$notify.success({
            title: "SUCCESS",
            message: "LOG OUT SUCCEED",
          });
        } else {
          this.$notify.error({
            title: "ERROR",
            message: "ERROR MSG: " + res.msg,
          });
        }
      });
    },

    async measureNetworkLatency() {
      const start = Date.now();
      try {
        await this.$http.getAxios(`foo/getTime`);
        this.networkLatency = Date.now() - start;
      } catch (e) {
        this.networkLatency = 0; // unreachable
      }
    },

    startNetworkMonitoring() {
      this.measureNetworkLatency();
      this.networkTimer = setInterval(() => {
        this.measureNetworkLatency();
      }, 30000);
    },
  },

  created() {
    this.getEventInfo({ channel: "2026_global" });
    this.startNetworkMonitoring();
  },

  beforeDestroy() {
    if (this.networkTimer) {
      clearInterval(this.networkTimer);
    }
  },

  mounted() {
    var os = (() => {
      var ua = navigator.userAgent,
        isWindowsPhone = /(?:Windows Phone)/.test(ua),
        isSymbian = /(?:SymbianOS)/.test(ua) || isWindowsPhone,
        isAndroid = /(?:Android)/.test(ua),
        isFireFox = /(?:Firefox)/.test(ua),
        isChrome = /(?:Chrome|CriOS)/.test(ua),
        isTablet =
          /(?:iPad|PlayBook)/.test(ua) ||
          (isAndroid && !/(?:Mobile)/.test(ua)) ||
          (isFireFox && /(?:Tablet)/.test(ua)),
        isPhone = /(?:iPhone)/.test(ua) && !isTablet,
        isPc = !isPhone && !isAndroid && !isSymbian;
      return {
        isTablet: isTablet,
        isPhone: isPhone,
        isAndroid: isAndroid,
        isPc: isPc,
      };
    })();

    // 使用方法
    if (os.isAndroid || os.isPhone || os.isTablet) {
      alert("Please visit the webpage on PC");
    }

    I18nUtils.initLanguage(this);
  },
};
</script>

<style lang="scss">
// @import url("../../../style/index.scss");

header {
  box-sizing: border-box;
  display: flex;
  align-items: center;
  justify-content: space-between;
  height: 65px;
  background-color: #fff;
  border-bottom: 1px solid #eee;

  nav {
    height: 100%;
    display: flex;
    align-items: center;
    justify-content: flex-start;
    flex-direction: row;
  }

  .logo {
    margin: 0 20px;
    transform: scale(0.7);
    cursor: pointer;
  }

  .changeLangBtn {
    cursor: pointer;
    float: right;
    font-size: 18px;
    padding-right: 30px;

    .naviIcon {
      width: 20px;
      height:20px;
      vertical-align: middle;
    }
  }

  .network-status {
    display: flex;
    align-items: center;
    justify-content: center;
    margin-right: 20px;
    cursor: pointer;

    .network-dot {
      display: inline-block;
      width: 12px;
      height: 12px;
      border-radius: 50%;
      transition: background-color 0.3s ease;
    }
  }
  .chooseLangUl {
    position: absolute;
    background: white;
    margin-top: 20px;
    border-radius: 5px;
    border: 1px solid black;
    overflow: hidden;
    z-index: 201;

    li {
      // height: 40px;
      padding: 5px 10px;
      line-height: 40px;
      cursor: pointer;
      transition: 0.2s ease all;

      &:hover {
        color: #fffc51;
        background: lightblue;
      }
    }
  }
}

main {
  min-height: calc(100vh - 135px);
}

footer {
  height: 70px;
  line-height: 70px;
  color: #fff;
  font-size: 14px;
  text-align: center;
  background-color: #435061;

  span {
    margin: 0 10px;

    a {
      color: #fff !important;
    }
  }
}
</style>



// WEBPACK FOOTER //
// src/components/contest/2026_global/index.vue