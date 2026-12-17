<template>
  <div class="rootIndex2026">
    <header style="border-bottom:none;">
      <!-- 左侧LOGO -->
      <img
        class="logo"
        src="../../../assets/images/ICodeLogo2.png"
        @click="toICode"
      />
      
      <!-- 导航栏按钮 -->
      <nav>
        <div v-for="item in bannerLinks" class="navlink">
          <a :href="item.link" target="_blank">{{item.name}}</a>
        </div>
        <div class="network-status" :title="networkLatency > 0 ? networkLatency + 'ms' : 'N/A'" @click="measureNetworkLatency">
          <span class="network-dot" :style="{ backgroundColor: networkColor }"></span>
        </div>
      </nav>
    </header>

    <main>
      <router-view :eventInfo="eventInfo" v-if="eventInfo.id" />
    </main>


  </div>
</template>

<script>
import MediaUtils from "@/utils/MediaUtils";
import { parseEventInfo } from '@/components/contest/template/event';
import I18nUtils from "@/utils/i18nUtils";

export default {
  data() {
    return {
      eventInfo: {
        channel: null,
        config: {},
      },
      networkLatency: -1, // -1 means not yet measured, 0 means unreachable
      networkTimer: null,
    };
  },

  computed: {
    bannerLinks() {
      return this.eventInfo.toprightLinks || [];
    },
    channel() {
      return this.eventInfo.channel;
    },
    networkColor() {
      if (this.networkLatency < 0) return 'gray';       // not yet measured / unreachable
      if (this.networkLatency === 0) return 'gray';      // unreachable
      if (this.networkLatency < 100) return '#67C23A';   // green
      if (this.networkLatency < 1000) return '#E6A23C';  // orange
      return '#F56C6C';                                   // red
    },
  },

  methods: {
    toICode() {
      this.$router.push({ path: "/" + this.channel });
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
    this.getEventInfo({ channel: "2026_final" });
    this.startNetworkMonitoring();
  },

  beforeDestroy() {
    if (this.networkTimer) {
      clearInterval(this.networkTimer);
    }
  },

  mounted() {
    MediaUtils.checkDevice();
    I18nUtils.initLanguage(this);
  },
};
</script>

<style lang="scss">
.rootIndex2026{
  header {
    // box-sizing: border-box;
    position:fixed;
    display: flex;
    align-items: center;
    justify-content: space-between;
    height: 60px;
    background-color: #4e54c8;
    width: 100%;
    z-index: 10;

    nav {
      height: 100%;
      display: flex;
      align-items: center;
      justify-content: flex-start;
      flex-direction: row;
    }
    .logo {
      margin: 0 20px 0 20px;
      transform: scale(0.8);
      height: 100%;
      cursor: pointer;
    }
    .btn {
      cursor: pointer;
    }
    .navlink {
      display: flex;
      justify-content: flex-end;
      font-size: 18px;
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

    a {
      display: block;
      text-decoration: none;
      color: rgb(59, 232, 255);
      padding: 5px 10px;
      // font-weight: bold;
      &.router-link-exact-active {
        color: #42b983;
      }
    }
  }

  main {
    min-height: calc(80vh - 300px);
  }

  footer {
    height: 50px;
    line-height: 50px;
    color: #fff;
    font-size: 14px;
    text-align: center;
    background-color: #435061;
    position: fixed;
    bottom: 0px;
    width: 100%;

    span {
      margin: 0 10px;

      a {
        color: #fff !important;
      }
    }
  }
}

</style>



// WEBPACK FOOTER //
// src/components/contest/2026_final/index.vue