<template>
  <div class="wrc-rootIndex">
    <header>
      <!-- 左侧LOGO -->
      <div class="nav-left">
        <img
          class="logo"
          style="margin-left: 0;"
          src="../../../assets/images/logo.png"
          @click="toICode"
        />
      </div>
      
      
      <!-- 导航栏按钮 -->
      <nav>
        <div v-for="item in eventInfo.toprightLinks" :key="item.name" class="btn navlink">
          <a v-if="item.link" :href="item.link" target="_blank">{{ $t(item.name) }}</a>
        </div>
      </nav>
      
    </header>

    <main>
      <router-view :eventInfo="eventInfo"></router-view>
    </main>


  </div>
</template>

<script>
import '@/components/contest/assets/css/wrc.scss';
import { initWechatShare } from "@/utils/wechat";
import { parseEventInfo } from '@/components/contest/template/event';

export default {
  data() {

    return {
      eventInfo: {},
    };

  },

  methods: {
    toICode() {
      if(this.$route.name == "wrc_list") return;
      this.$router.push({ path: "/wrc" });
    },

    async getEventInfo(params) {
      this.$http
        .getAxios(`event/getEvent`, {
          method: "get",
          params: params,
        })
        .then((res) => {
          const _res = res.data;

          if (_res.code == 0) {
            this.eventInfo = _res.data;

            parseEventInfo(this.eventInfo);
            console.log("eventInfo", this.eventInfo);

            initWechatShare(this.eventInfo.eventTitle, this.eventInfo.subTitle);

          } else {
            this.$notify.error({
              title: this.$t("Event_Not_Ready"),
              message: this.$t("Event_Not_Ready_Message"),
            });
          }

        });
    },
  },

  created() {
    this.getEventInfo({channel: "wrc"});
  }
  
};
</script>



// WEBPACK FOOTER //
// src/components/contest/wrc/index.vue