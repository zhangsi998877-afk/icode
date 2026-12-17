<template>
  <div class="www-main">
    <header>
      <div id="navbar">
          <img id="logo" src="@/assets/images/logo3.png" alt="Logo">
          <div class="nav-links">
              <a href="https://icode.org.cn" target="_blank">ICode官网</a>
              <a href="https://www.icode.org.cn/raceCenter" target="_blank">赛事说明</a>
              <a href="#" class="active">全年赛事</a>
              <a href="https://home.icode.org.cn" target="_blank">学习平台</a>
          </div>
        </div> 
    </header>

    <footer class="site-footer">
        <div class="container">
            <p>支持单位：立乐教育科技（上海）有限公司</p>
        </div>
    </footer>

    
  </div>
</template>

<script>
import '@/components/contest/assets/css/index.scss';

import { parseEventInfo } from '@/components/contest/template/event';
import I18nUtils from '@/utils/i18nUtils';
export default {
  data() {
    return {
      contestData: null,
      eventInfo: {
        channel: null,
      },

      userInfo: {
        userId: undefined,
        toTestDialogShow: false,  // 设备测试

        grade: "",
        schoolName: "",
        confirmed: false,

        userName:"",
        userScore: 0,

        mobile:"",
        userAccount:"",

        game: undefined,
        gameId: undefined,
        isVip: 0,
        orgId: 0,
      },

      langList: I18nUtils.langList,
      changeLangBox: false,
    };

  },

  methods: {
    toICode() {
      if(this.$route.name == "contest_index") {
        return;
      } 
      this.$router.push({ path: "/" + this.eventInfo.channel });
    },

    afterEventInfoReady(){
      if(this.eventInfo.i18nBtn) {
        I18nUtils.initLanguage(this);
      } else {
        I18nUtils.initLanguage(this);
        I18nUtils.setLanguage(this, 'zh'); // 默认为中文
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
              parseEventInfo(this.eventInfo);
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

    moreLang() {
      this.changeLangBox = !this.changeLangBox;
    },

    setLanguage(lang) {
      I18nUtils.setLanguage(this, lang);
    },
  },

  created() {
    let channel = this.$route.name; // index
    console.log(channel);
    if(channel != this.eventInfo.channel) {
      this.getEventInfo({channel: channel});
    }
  },

};
</script>



// WEBPACK FOOTER //
// src/components/contest/www/index.vue