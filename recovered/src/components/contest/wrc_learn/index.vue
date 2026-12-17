<template>
  <div class="contest-navbar">
    <header>
      <!-- 左侧LOGO -->
      <img
        class="logo"
        src="../../../assets/images/logo.png"
        @click="toICode"
      />
      
      <!-- 导航栏按钮 -->
      <nav>
        <div v-for="item in bannerLinksFilter" :key="item.name" class="btn navlink">
          <a :href="item.link" target="_blank">{{item.name}}</a>
        </div>
      </nav>
    </header>

    <main>
      <router-view />
    </main>

  </div>
</template>

<script>
import I18nUtils from "@/utils/i18nUtils";
import MediaUtils from "@/utils/MediaUtils";


import {EventInfo} from "./eventConfig";

export default {
  data() {

    return {
      eventCode: EventInfo.eventCode,
      eventInfo: {},
      bannerLinks: EventInfo.bannerLinks,
    };

  },

  methods: {
    toICode() {
      this.$router.push({ path: "/" + this.eventInfo.channel });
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
              this.updateBanner();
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

    updateBanner() {
      if(this.eventInfo.personalRankMaxPage == 0 && this.eventInfo.schoolRankMaxPage == 0){
        this.bannerLinks.find(item => item.name == "排行榜").show = false;
      }
    }
  },
  created() {
    this.getEventInfo();
  },

  mounted() {
    MediaUtils.checkDevice();

    // 初始化平台语言版本
    I18nUtils.initLanguage(this);
  },

  computed: {
    bannerLinksFilter() {
      return this.bannerLinks.filter(item => item.show);
    },
  },
};
</script>



// WEBPACK FOOTER //
// src/components/contest/wrc_learn/index.vue