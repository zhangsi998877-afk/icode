<template>
  <div class="wrc-index" :style="getBgImg()">
    <div class="wrc-title">
      <!-- 比赛主标题 -->
      <img class="logo" src="https://c.icode.org.cn/contests/wrc/wrc_2026_bg.png" />
      <!-- <h1>2024世界机器人大赛</h1> -->

      <!-- 比赛副标题 -->
      <!-- <h2>ICode太空探险挑战赛</h2> -->
    </div>

    <div class="btnlist btn-underline" v-for="buttonLine in eventInfo.mainLinks" :key="buttonLine.id">
      <el-tooltip :content=button.tips placement="top" v-for="button in buttonLine" :key="button.id">
        <button :class=button.class @click='toLogin(button.channel)'>
          {{button.name}}
        </button>
      </el-tooltip>
    </div>

    <!-- 支持单位信息 -->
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
      channel: "wrc",  // 创建一个虚拟活动 wrc
      buttonList: [],
    };
  },
  methods: {
    getBgImg() {
      let url;
      if(!this.eventInfo.bgImg) {
        url = "https://c.icode.org.cn/statics/assets/backgrounds/std_bg_wrc.jpg"
      } else if(this.eventInfo.bgImg.startsWith("http")) {
        url = this.eventInfo.bgImg;
      } else {
        url = `https://c.icode.org.cn/statics/assets/backgrounds/std_bg_${this.eventInfo.bgImg}.jpg`
      }
      
      return { background: `url("${url}") center / cover no-repeat` }
    },

    toLogin(channel) {
      if(!channel) return;
      this.$router.push({path: "/"+ (channel || this.channel) + "/login"});
    },
    toSignup() {
      this.$router.push({path: "/"+ this.channel + "/signup"});
    },
  },

};
</script>



// WEBPACK FOOTER //
// src/components/contest/wrc/compete-Pre.vue