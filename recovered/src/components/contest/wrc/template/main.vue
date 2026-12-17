<template>
  <div class="wrc-navbar">
    <header>
      <!-- 左侧LOGO -->
      <img
        class="logo"
        src="@/assets/images/logo.png"
        @click="toICode"
      />

      <!-- 导航栏按钮 -->
      <nav>
        <div v-if="userInfo.examSeat" class="btn navlink">
          <a href="#" @click="downloadEntryCard(userInfo)">下载参赛证</a>
        </div>

        <div v-if="eventInfo.testBtn && ($route.name == 'wrc_userIndex')" class="btn navlink">
          <a href="#" @click="userInfo.toTestDialogShow = true">设备测试</a>
        </div>

        <div v-for="item in eventInfo.toprightLinks" :key="item.name" class="btn navlink">
          <a v-if="item.link" :href="item.link" target="_blank">{{ $t(item.name) }}</a>
          <el-dropdown v-if="item.type == 'dropdown'">
            <a >{{ $t(item.name) }}</a>
            <el-dropdown-menu slot="dropdown">
              <el-dropdown-item style="padding: 0; margin:0 ;">
                <img style="width:320px" :src="'https://c.icode.org.cn/contests/meeting/' + item.img"/>
              </el-dropdown-item>
            </el-dropdown-menu>
          </el-dropdown>
        </div>

        <div class="network-status" :title="networkLatency > 0 ? networkLatency + 'ms' : 'N/A'" @click="measureNetworkLatency">
          <span class="network-dot" :style="{ backgroundColor: networkColor }"></span>
        </div>
      </nav>
    </header>

    <main>
      <router-view :eventInfo="eventInfo" :userInfo="userInfo" v-if="eventInfo.id"></router-view>
    </main>

  </div>
</template>

<script>
import { initWechatShare } from "@/utils/wechat"
import '@/components/contest/assets/css/wrc.scss';
import '@/style/contest.scss';
import { parseEventInfo } from '@/components/contest/template/event';

export default {
  data() {
    return {
      eventInfo: {
        channel: "wrc",
      },
      userInfo: {
        toTestDialogShow: false,  // 设备测试
        examSeat: undefined,
      },
      bannerLinks:  [{
          name: "排行榜",
          link: "https://ix.icode.org.cn/rankBoard?eventCode=",
          show: true,
      }],

      networkLatency: -1, // -1 means not yet measured, 0 means unreachable
      networkTimer: null,
    };

  },

  methods: {
    toICode() {
      if(this.$route.name == "wrc_index") {
        this.$router.push({ path: "/wrc"});
      } else {
        this.$router.push({ path: "/" + this.eventInfo.channel });
      }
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
              this.eventInfo.ready = true;
              this.updateBanner();
              this.updateOrgList();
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

    updateOrgList(){
      initWechatShare(this.eventInfo.eventTitle, this.eventInfo.subTitle);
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

    updateBanner() {
      if(this.eventInfo.personalRankMaxPage == 0 && this.eventInfo.schoolRankMaxPage == 0){
        this.bannerLinks.find(item => item.name == "排行榜").show = false;
      } else {
        this.bannerLinks.find(item => item.name == "排行榜")
            .link =  "https://ix.icode.org.cn/rankBoard?eventCode=" + this.eventInfo.eventCode;
      }

      document.title = this.eventInfo.eventTitle;
    },
  
    downloadEntryCard(userInfo){
      let canvas = document.createElement("canvas");
      canvas.width = 2482;
      canvas.height = 3509;
      
      let context = canvas.getContext("2d");

      context.fillStyle = "#1c097f";
      context.font = "72px 微软雅黑";
      context.textAlign = "center";
      context.fill();

      var myImage = new Image();

      myImage.setAttribute("crossOrigin", "anonymous"); //解决图片跨域问题,也要放到赋值前，否贼大部分浏览器会报错

      if(this.eventInfo.channel == "wrc_beijing") {
        myImage.src = "https://static.icode.org.cn/" + "assets/2026/wrc_final.png";
      } else {
        myImage.src = "https://static.icode.org.cn/" + "assets/2026/entrace_wrc.png";
      }

      myImage.onload = () => {
        context.drawImage(myImage, 0, 0);
        context.font = "Bold 105px Arial";
        context.fillStyle = "#073656";
        context.fillText("参赛证", 1800, 1020);

        context.font = "80px 微软雅黑";
        context.fillText(this.eventInfo.eventTitle, 2482/2, 1200);

        context.font = "Bold 90px Arial";
        context.fillStyle = "#ff0000";
        context.fillText(userInfo.wrcId, 1389, 1450);

        context.font = "60px 微软雅黑";
        context.fillStyle = "#1c097f";
        context.fillText(userInfo.userName, 1389, 1569);
        context.fillText(userInfo.gameName, 1389, 1690);
        context.fillText(userInfo.examSeat, 1389, 1934);
        context.fillText(userInfo.examTime, 1389, 2056);
        context.fillText(userInfo.userClothingSize, 1389, 2162);

        if(userInfo.schoolName.length > 10){
          context.font = (80 - userInfo.schoolName.length*2) + "px 微软雅黑";
        }
        context.fillText(userInfo.schoolName, 1389, 1810);


        context.font = "70px 微软雅黑";
        context.textAlign = "left";
        
        let userAccount = sessionStorage.getItem("userAccount");
        if(userAccount){
          context.fillText(userAccount, 475, 3025);
        }

        var base64 = canvas.toDataURL("image/png");
        this.$nextTick(() => {
          this.$forceUpdate();
          this.downloadFileHandle(base64, "ICode参赛证_" + userInfo.userName + ".png");
        });
      };
    },

    downloadFileHandle(path, name) {
      const xhr = new XMLHttpRequest();
      xhr.open("get", path);
      xhr.responseType = "blob";
      xhr.send();
      xhr.onload = function() {
        if (this.status === 200 || this.status === 304) {
          // 如果是IE10及以上，不支持download属性，采用msSaveOrOpenBlob方法，但是IE10以下也不支持msSaveOrOpenBlob
          if ("msSaveOrOpenBlob" in navigator) {
            navigator.msSaveOrOpenBlob(this.response, name);
            return;
          }
          // const blob = new Blob([this.response], { type: xhr.getResponseHeader('Content-Type') });
          // const url = URL.createObjectURL(blob);
          const url = URL.createObjectURL(this.response);
          const a = document.createElement("a");
          a.style.display = "none";
          a.href = url;
          a.download = name;
          document.body.appendChild(a); // 不插入到dom，在火狐浏览器直接触发a.click是不会触发下载的，需要插入到dom里
          a.click();
          document.body.removeChild(a);
          URL.revokeObjectURL(url);
        }
      };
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
    let channel = "wrc_" + this.$route.params['channel'];
    this.getEventInfo({channel: channel});
    this.startNetworkMonitoring();
  },

  beforeDestroy() {
    if (this.networkTimer) {
      clearInterval(this.networkTimer);
    }
  },

  computed: {
    bannerLinksFilter() {
      return this.bannerLinks.filter(item => item.show);
    },

    networkColor() {
      if (this.networkLatency < 0) return 'gray';       // not yet measured / unreachable
      if (this.networkLatency === 0) return 'gray';      // unreachable
      if (this.networkLatency < 100) return '#67C23A';   // green
      if (this.networkLatency < 1000) return '#E6A23C';  // orange
      return '#F56C6C';                                   // red
    },
  },
};
</script>



// WEBPACK FOOTER //
// src/components/contest/wrc/template/main.vue