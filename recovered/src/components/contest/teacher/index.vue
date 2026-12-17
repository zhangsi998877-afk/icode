<template>
  <div class="rootIndex">
    <header>
      <img
        class="logo"
        src="../assets/logo.png"
        @click="toICode"
      />
      <nav>
        <!-- <el-dropdown @command="toLogin">
          <span class="el-dropdown-link">
            参加考核<i class="el-icon-arrow-down el-icon--right"></i>
          </span>
          
          <el-dropdown-menu slot="dropdown">
            <el-dropdown-item command="9101">积木一级A</el-dropdown-item>
            <el-dropdown-item command="9104">积木一级B</el-dropdown-item>
            <el-dropdown-item command="9103">Python一级</el-dropdown-item>
            <el-dropdown-item command="9102">Python二级A</el-dropdown-item>
            <el-dropdown-item command="9105">Python二级B</el-dropdown-item>
          </el-dropdown-menu>
        </el-dropdown> -->
        <div v-for="item in bannerLinks" class="btn navlink">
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
import { eventInfo } from "./eventConfig";
import I18nUtils from "@/utils/i18nUtils";
export default {
  data() {
    return {
      eventCode: eventInfo().eventCode,
      channel: eventInfo().channel,
      bannerLinks: eventInfo().bannerLinks,
    };
  },

  methods: {
    toICode() {
      this.$router.push({ path: "/teacher" });
    },
    // toLogin(command) {
    //   sessionStorage.setItem("teacherLogin", command);
    //   sessionStorage.setItem("isExam", true);

    //   this.$router.push({
    //     path: "/teacher/login",
    //   });
    // },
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
      alert("移动端网站体验不佳，请在电脑端打开该网站");
    }

    // 初始化平台语言版本
    I18nUtils.initLanguage(this);
  },
};
</script>

<style lang="scss">
@import url("../../../style/index.scss");

header {
  box-sizing: border-box;
  display: flex;
  align-items: center;
  justify-content: space-between;
  height: 65px;
  background-color: #fff;
  border-bottom: 2px solid #ccc;

  nav {
    height: 100%;
    display: flex;
    align-items: center;
    justify-content: flex-start;
    flex-direction: row;
  }
  .logo {
    margin: 0 30px 0 20px;
    transform: scale(0.8);
    cursor: pointer;
  }
  .btn {
    cursor: pointer;
  }
  .navlink {
    font-size: 15px;
    margin: 0 10px;
    border: 1px solid #333;
    border-radius: 5px;
    transition: 0.4s ease;
    cursor: pointer;
    &:hover {
      background: #333;
      a {
        color: #fff;
      }
    }
    .el-dropdown-link {
      font-size: 15px;
      margin: 0 10px;
      border: 1px solid #333;
      border-radius: 5px;
      transition: 0.4s ease;
      cursor: pointer;
      &:hover {
        background: #333;
        a {
          color: #fff;
        }
      }
      cursor: pointer;
    }
    .el-icon-arrow-down {
      font-size: 15px;
      margin: 0 10px;
      border: 1px solid #333;
      border-radius: 5px;
      transition: 0.4s ease;
      &:hover {
        background: #333;
        a {
          color: #fff;
        }
      }
    }
  }

  a {
    display: block;
    padding: 5px 10px;
    font-weight: bold;
    &.router-link-exact-active {
      color: #42b983;
    }
  }
}

main {
  min-height: calc(100vh - 165px);
}

footer {
  height: 50px;
  line-height: 50px;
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
// src/components/contest/teacher/index.vue