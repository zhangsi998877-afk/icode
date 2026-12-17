<template>
  <div class="www-main">
    <header>
      <div id="navbar">
          <img id="logo" src="@/assets/images/logo3.png" alt="Logo" @click="toICode">
          <div class="nav-links">
              <a href="https://icode.org.cn" target="_blank">ICode官网</a>
              <!-- <a href="https://www.icode.org.cn/raceCenter" target="_blank">赛事说明</a> -->
              <a href="#" class="active">全年赛事</a>
              <a href="https://home.icode.org.cn" target="_blank">学习平台</a>
          </div>
        </div> 
    </header>
    <div class="header-modules">
        <div class="status-selector">
            <label for="status" class="selector_title">活动状态</label>
            <input type="radio" id="all" name="status" value="0" v-model="selectStatus" checked @change="filterEvents">
            <label for="all">全部</label>
            <input type="radio" id="ongoing" name="status" value="1" v-model="selectStatus" @change="filterEvents">
            <label for="ongoing">进行中</label>
            <input type="radio" id="upcoming" name="status" value="2" v-model="selectStatus" @change="filterEvents">
            <label for="upcoming">即将开始</label>
            <input type="radio" id="ended" name="status" value="3" v-model="selectStatus" @change="filterEvents">
            <label for="ended">已结束</label>
        </div>
        <div class="region-selector">
            <label for="region" class="selector_title">地区</label>
            <select class="custom-select" id="provinceSelect" v-model="selectAreaId" @change="handleProvinceChange">
                <option v-for="province in provinces" :key="province.areaId" :value="province.areaId"> {{ province.name }} </option>
            </select>
        </div>
    </div>

    <div class="event-container" v-for="stage in filterStages" :key="stage.id">
        <div class="container-title">
            <h1>{{stage.title}}</h1>
        </div>
        <div class="events-container">
            <a  v-for="event in stage.events" class="card" :key="event.id" :href="event.url" target="_blank">
                <div class="tag">{{event.tag}}</div>
                <div class="image-container">
                    <img :src='getBgImg(event.bgImg)' alt="示意图">
                    <div class="title-container">
                        <div class="imgtitle">{{event.title}}</div>
                        <div class="imgSubTitle">{{event.subTitle}}</div>
                    </div>
                </div>
                <h3 class="title">开始时间：{{event.startTime}}</h3>
                <h3 class="title">结束时间：{{event.endTime}}</h3>
            </a>
            
        </div>
    </div>

    <footer class="site-footer">
        <div class="container">
            <p>支持单位：立乐教育科技（上海）有限公司</p>
        </div>
    </footer>

    
  </div>
</template>

<script>

import '@/components/contest/assets/css/index.scss';
import { StageList } from "./indexConfig";
import { parseEventInfo } from '@/components/contest/template/event';
import I18nUtils from '@/utils/i18nUtils';
import { getProvinceList } from '@/utils/area';

// 比赛状态：0-所有，1-进行中，2-即将开始，3-已结束
const EventStatus = {
  all: 0,
  ongoing: 1, 
  upcoming: 2,
  ended: 3,
}

export default {
  data() {
    return {
      contestData: null,
      provinces: getProvinceList(),

      selectAreaId: Number,
      selectStatus: EventStatus.all,

      filterStages: [],

      eventInfo: {
        channel: null,
      },

      langList: I18nUtils.langList,
      changeLangBox: false,
    };

  },

  methods: {
    handleProvinceChange() {
      this.filterEvents();
    },

    filterEvents() {
      // clear
      this.filterStages.length = 0;
      let now = new Date();

      StageList.forEach(stage => {
        let filterStage = {
          "id": stage.id,
          "title": stage.title,
        };

        filterStage.events = stage.events.filter(event => {

          if(Math.floor(event.areaId / 10000) != Math.floor(this.selectAreaId / 10000)) return false;

          return (this.selectStatus == EventStatus.all) 
            ||  (this.selectStatus == EventStatus.ongoing && now >= new Date(event.startTime) && now <= new Date(event.endTime))
            ||  (this.selectStatus == EventStatus.upcoming && now <= new Date(event.startTime))
            || (this.selectStatus == EventStatus.ended && now >= new Date(event.endTime));
        })

        if(filterStage.events.length>0) {
          this.filterStages.push(filterStage);
        }
      })
    },
    
    toICode() {
      // if(this.$route.name == "contest_index") {
      //   return;
      // } 
      // this.$router.push({ path: "/" + this.eventInfo.channel });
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

    getBgImg(bgImg) {
      let url;

      if (bgImg && bgImg.startsWith("http")) {
        url = bgImg + "?x-oss-process=image/auto-orient,1/resize,p_25/quality,q_50/blur,r_2,s_2"
      } else {
        url = `https://c.icode.org.cn/statics/assets/backgrounds/std_bg_${bgImg}.jpg?x-oss-process=image/auto-orient,1/resize,p_25/quality,q_50/blur,r_2,s_2` 
      }
      return url
    }
  },

  created() {
    this.selectStatus = EventStatus.all;
    this.selectAreaId = 86;
    this.filterEvents();

    this.$router.push({
      path: "/2026",
    });
    // let channel = this.$route.name; // index
    // if(channel != this.eventInfo.channel) {
    //   this.getEventInfo({channel: channel});
    // }
  },

};
</script>



// WEBPACK FOOTER //
// src/components/contest/www/main.vue