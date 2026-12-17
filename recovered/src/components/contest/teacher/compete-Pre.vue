<template>
  <div class="std-index" :style="bgImg()">
    <div class="title">
      <!-- 比赛主标题 -->
      <h1 v-html="pageText.title"></h1>
      <!-- 比赛副标题 -->
      <h2>{{pageText.subTitle}}</h2>
    </div>


    <!-- 报名和参赛按钮 -->
    <div class="btn prebtn">
      <el-tooltip v-if="showSignUpBtn" content="点击注册新的ICode账号" placement="top">
        <button class="blue" @click="toSignup">注册新账号</button>
      </el-tooltip>
      <el-tooltip content="点击开始学习" placement="top">
        <button class="orange" @click="toLogin">培训入口</button>
      </el-tooltip>
      <el-tooltip content="点击开始考核" placement="top">
        <button class="green" @click="toExam">考核入口</button>
      </el-tooltip>
    </div>

    <!-- 支持单位信息 -->
    <div class="list">
      <ul>
        <li v-for="item in pageText.orgList">
          {{item}}
        </li>
      </ul>
    </div>
  </div>
</template>

<script>
import { eventInfo } from "./eventConfig";
import { stdBg } from "../../../assets/js/commonMethods";

export default {
  data() {
    return {
      // 不同比赛只需修改以下内容
      pageText: eventInfo().pageText,
      signUpBtn: eventInfo().showSignUpBtn, // 是否显示注册按钮
      channel: eventInfo().channel,
      eventCode: eventInfo().eventCode,
      bgIndex: eventInfo().bgIndex,
      bgFileUrl: eventInfo().bgFileUrl == undefined ? "" : eventInfo().bgFileUrl,
      // 不同比赛只需修改以上内容
    };
  },

  methods: {
    bgImg() {
      if (this.bgFileUrl == "") {
        return { background: "url('https://static.icode.org.cn/assets/template/" + stdBg(this.bgIndex) + "') center / cover no-repeat" };
      }
      return { background: "url('" + this.bgFileUrl + "') center / cover no-repeat" };
    },
    toLogin() {
      this.$router.push({
        path: "/"+ this.channel + "/login",
      });
    },
    toExam() {
      this.$router.push({
        path: "/teacherExam/login",
      });
    },
    toSignup() {
      this.$router.push({
        path: "/"+ this.channel + "/signup",
      });
    },
    getBtnImg(val) {
      if (val == 0) {
        return require("../assets/btn_blockly_2.png");
      }
      return require("../assets/btn_python_3.png");
    }
  },

  mounted() {
  },
};
</script>

<style lang="scss">
.std-index {
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  min-height: calc(100vh - 65px);
  color: #fff;

  .title {
    margin-top: 2rem;
    text-align: center;
    font-size: 5rem;
    text-shadow: 0px 2px 5px #333;
    user-select: none;
    touch-action: none;
    h1 {
      letter-spacing: 2px;
      color: #fff;
      font-size: 3.6rem;
    }
    h2 {
      color: #fff;
      font-size: 2.4rem;
    }
  }

  .prebtn {
    margin: 2rem 0;
    text-align: center;

    button {
      padding: 10px 15px;
      margin: 0 20px;
      font-size: 24px;
      font-weight: bold;
      min-width: 140px;
      color: #454545;
      background: #777;
      border-radius: 10px;
      border-width: 3px;
      border-style: outset;
      border-color: #eeeeee;
    }

    .blue {
      color:#fff;
      background: #1296db;
      &:hover {
        transform: scale(1.05);
        color: rgb(65, 65, 255);
        background: #f4ea2a;
        transition-duration: 0.3s;
        cursor: pointer;
      }
    }
    .orange {
      color:rgb(255, 255, 255);
      background: rgb(255, 175, 27);
      &:hover {
        transform: scale(1.05);
        color: #f4ea2a;
        background: rgb(65, 65, 255);
        transition-duration: 0.3s;
        cursor: pointer;
      }
    }
    .green {
      color:#fff;
      background: #44af01;
      &:hover {
        transform: scale(1.05);
        color: rgb(236, 255, 168);
        background: #d078ff;
        transition-duration: 0.3s;
        cursor: pointer;
      }
    }

    img {
      height: 22px;
      margin-right:2px;
    }

    // img {
    //   margin: 0 5rem;
    //   transform: scale(1.2);
    //   cursor: pointer;
    // }

    a {
      display: inline-block;
    }
  }

  .list {
    padding-top: 1rem;
    padding-bottom: 5.5rem;
    box-sizing: border-box;
    color: #fff;
    text-shadow: 0px 2px 5px #333; 
    ul {
      list-style-type: none;
      li {
        line-height: 2rem;
      }
    }
    
  }
}
</style>



// WEBPACK FOOTER //
// src/components/contest/teacher/compete-Pre.vue