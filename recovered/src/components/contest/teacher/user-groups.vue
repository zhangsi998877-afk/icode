<template>
  <div class="std-index"  :style="bgImg()">
    <div class="Title">
      <h2 style="font-size: 45px;">请选择您要参赛的组别</h2>
      <!-- <img :src="bg" width="808px" /> -->
    </div>


    <div class="btn">
      <button 
        v-for="item in userGameList"
        class="prebtn" 
        @click="toGame(item.id)">
          {{item.name}}
        </button>
    </div>
  </div>
</template>

<script>
import { eventInfo } from "./eventConfig";
import { stdBg } from "../../../assets/js/commonMethods";

export default {
  data() {
    return {
      channel: eventInfo().channel,
      eventCode: eventInfo().eventCode,
      bgIndex: eventInfo().bgIndex,
      bgFileUrl: eventInfo().bgFileUrl == undefined ? "" : eventInfo().bgFileUrl,

      userInfo:{
        grade: "",
        schoolCnName: "",
        md5Password: "",
        userName: "",
        userId: "",
        userAccount: "",
        mobile: ""
      },
      eventGame:[],
    };
  },

  methods: {
    bgImg() {
      if (this.bgFileUrl == "") {
        return { background: "url('https://static.icode.org.cn/assets/template/" + stdBg(this.bgIndex) + "') center / cover no-repeat" };
      }
      return { background: "url('" + this.bgFileUrl + "') center / cover no-repeat" };
    },
    async getExistInfo() {
      try {
        let res = await this.$http.getAxios("/user/queryUserInfo");
        // code=0 -> 用户登录成功
        if (res.data.code == "0") {
          this.userInfo.grade = res.data.data.grade;
          this.userInfo.schoolCnName = res.data.data.schoolName;
          this.userInfo.md5Password = res.data.data.password;
          this.userInfo.userName = res.data.data.firstName;
          this.userInfo.userId = res.data.data.userId;
          this.userInfo.userAccount = res.data.data.userAccount;
          this.userInfo.mobile = res.data.data.mobile;
        }
        // code=5 -> 获取用户信息缺失
        else if (res.data.code == "5") {
          this.$notify.error({
            title: "无用户信息",
            message: "未找到用户信息，请先报名。" ,
          });
        }
        // code=others -> 获取到未知code值将会直接返回登录首页
        else {

        }
      } catch (err) {
        console.log(err);
      }
    },
    toGame(gameId) {
      sessionStorage.setItem(this.channel + "Login", gameId);
      this.$router.push({
        path: "/"+ this.channel + "/userIndex",
      });
    },
    getBtnImg(val) {
      if (val == 0) {
        return require("../assets/btn_blockly_2.png");
      }
      return require("../assets/btn_python_3.png");
    }
  },
  computed: {
    // 计算属性：根据年级获取可选组别
    userGameList: {
      get() {
        let games = [];
        let grade = this.userInfo.grade;
        this.eventGame.forEach(function(element) {
          if (grade >= element.minGrade && grade <= element.maxGrade) {
            games.push(element);
          }
        });
        return games;
      }
    }
  },

  created() {
    this.eventGame = JSON.parse(sessionStorage.getItem("eventGameList"));
    this.getExistInfo()
  },

  mounted() {
    if (this.userGameList.length == 1) {
      this.toGame(this.userGameList[0].id);
    }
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

  .btn {
    margin-top: 3rem;

    .prebtn {
      padding: 15px 25px;
      border-radius: 30px;
      font-size: 20px;
      font-weight: bold;
      margin: 2rem 1rem;
      margin-bottom: 5rem;
      text-align: center;
      background-color: #eaa747;
      color: white;
      text-shadow: 0px 0px 2px #333;
      border: #fff 3px solid;
      box-shadow: 0px 0px 5px #333;
      cursor: pointer;

      img {
        margin: 1rem 3rem;
        transform: scale(1.2);
      }

      a {
        display: inline-block;
      }
    }
    .prebtn:hover {
      scale: 1.1;
      background-color: #1212aa;
    }
  }

  .prebtn {
    padding: 15px 25px;
    border-radius: 30px;
    font-size: 20px;
    font-weight: bold;
    margin: 2rem 1rem;
    margin-bottom: 5rem;
    text-align: center;

    img {
      margin: 1rem 3rem;
      transform: scale(1.2);
    }

    a {
      display: inline-block;
    }
  }

  .list {
    padding-top: 5rem;
    box-sizing: border-box;
    color: #fff;
    line-height: 2rem;
  }
}
</style>



// WEBPACK FOOTER //
// src/components/contest/teacher/user-groups.vue