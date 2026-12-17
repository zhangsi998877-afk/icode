<template>
  <div class="template-main">
    <header>
      <!-- 左侧LOGO -->
      <img class="logo" src="@/assets/images/logo.png" @click="toICode"/>

      <!-- 导航栏按钮 -->
      <nav>
        <div v-for="item in eventInfo.filterToprightLinks" 
            :key="item.name" class="btn navlink">
          <a v-if="item.type == 'button'" :href="item.link" target="_blank">{{item.name}}</a>
          <el-dropdown v-if="item.type == 'dropdown'">
            <a >{{ item.name }}</a>
            <el-dropdown-menu slot="dropdown">
              <el-dropdown-item style="padding: 0; margin:0 ;">
                <img style="width:320px" :src="'https://c.icode.org.cn/contests/meeting/' + item.img"/>
              </el-dropdown-item>
            </el-dropdown-menu>
          </el-dropdown>
        </div>

        <div v-if="eventInfo.testBtn && userInfo.userId" class="btn navlink">
          <a href="#" @click="userInfo.toTestDialogShow = true">设备测试</a>
        </div>

        <div v-if="eventInfo.personalRankMaxPage || eventInfo.schoolRankMaxPage" class="btn navlink">
          <a :href="'https://ix.icode.org.cn/rankBoard?eventCode=' + eventInfo.eventCode" target="_blank">排行榜</a>
        </div>
      </nav>
    </header>

    <main>
      <router-view :eventInfo="eventInfo" :userInfo="userInfo" v-if="eventInfo.id"></router-view>
    </main>

  </div>
</template>

<script>
import '@/components/contest/assets/css/template.scss';
import { initWechatShare } from "@/utils/wechat"

export default {
  data() {
    return {
      eventInfo: {
        filterToprightLinks: [],
        channel: "demo",
      },
      userInfo: {
        userId: undefined,
        toTestDialogShow: false,  // 设备测试
        grade:"",
        schoolName:"",
        confirmed: false,
        md5Password: "",

        userName:"",
        userScore: 0,

        mobile:"",
        userAccount:"",

        gameId:"",
        isVip: 0,
        orgId: 0  
      },
    };

  },

  methods: {
    toICode() {
      window.location.href = "/mgtv";
      // this.$router.push({ path: "/" + this.eventInfo.channel });
    },

    afterEventInfoReady(){
      // after eventInfo ready
      document.title = this.eventInfo.eventTitle;
      initWechatShare(this.eventInfo.eventTitle, this.eventInfo.subTitle);
      this.updateOrgList();
      this.updateMainLinks();
      this.updateToprightLinks();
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
              this.afterEventInfoReady();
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

    updateOrgList(){
      try {
        this.eventInfo.orgList = JSON.parse(this.eventInfo.supportOrganization);
        this.eventInfo.orgList.forEach((item, index) => {
          Object.keys(item).forEach((k, i) => {
            if(typeof item[k] == 'string'){
              item[k] = [item[k]];
            }
          })
        });
      } catch(e) {
        this.eventInfo.orgList = [];
      }
    },

    updateMainLinks() {
      if(!this.eventInfo.mainLinks) return;
      try {
        this.eventInfo.mainLinks = JSON.parse(this.eventInfo.mainLinks)
      } catch (e) {
        this.eventInfo.mainLinks = [];
      }
    },

    updateToprightLinks() {
      this.eventInfo.filterToprightLinks = [];

      this.userInfo.gameId = sessionStorage.getItem(`GameId_${this.eventInfo.eventCode}`);
      if(!this.eventInfo.toprightLinks) {
        return;
      };

      try {
        this.eventInfo.toprightLinks = JSON.parse(this.eventInfo.toprightLinks);
        this.eventInfo.filterToprightLinks = this.eventInfo.toprightLinks.filter(link => link.gameId == null || link.gameId == this.userInfo.gameId)
      } catch (e) {
      }

    },
  },

  created() {
    let channel = this.$route.path.replace("/", "");

    if(channel != this.eventInfo.channel) {
      this.getEventInfo({channel: channel});
    }
  },
  
};
</script>


// WEBPACK FOOTER //
// src/components/contest/mgtv/main.vue