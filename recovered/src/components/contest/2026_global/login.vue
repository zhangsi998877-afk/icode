<template>
  <div class="login2026-global">
    <img class="Title" src="./assets/title2026.png" />
    <!-- <div class="Title">
      <h1 style="font-size: 3em">{{ $t("2026 ICODE GLOBAL FINAL") }}</h1>
    </div>
    <h2 style="font-size: 2em">{{ $t("login") }}</h2> -->

    <div
      class="loginArea"
      v-loading="loading"
      element-loading-text="Login..."
    >
      <div class="userInput">
        <el-form
          ref="userForm"
          :rules="loginRules"
          :model="userForm"
          label-width="120px"
        >
          <el-form-item :label="$t('Account')" prop="account">
            <el-input
              v-model="userForm.account"
              :placeholder="$t('Please input your account.')"
              clearable
            ></el-input>
          </el-form-item>

          <el-form-item :label='$t("Password")' prop="password">
            <el-input
              v-model="userForm.password"
              :placeholder='$t("Please input your password.")'
              show-password
            ></el-input>
          </el-form-item>
        </el-form>
      </div>
    </div>

    <a class="btn" @click="login('userForm')">
      {{ $t("login") }}
    </a>
  </div>
</template>

<script>
import md5 from "js-md5";

export default {
  props: {
    logined: Boolean,
    updateLoginState: Function,
    eventInfo: Object,
  },
  data() {
    return {
      gameId:"",
      loading: false,

      // 登录表单
      userForm: {
        account: "",
        password: "",
      },

      userInfo: {
        grade:"",
        schoolCnName:"",
        md5Password: "",
        userName:"",
        userId:"",
        mobile:"",
        userAccount:"",
        gameId:""
        
      },
      loginRules: {
        account: [
          { required: true, message: this.$t("Please input your account."), trigger: "blur" },
        ],
        password: [
          { required: true, message: this.$t("Please input your password."), trigger: "blur" },
        ],
      },

      eventCode: this.eventInfo ? this.eventInfo.eventCode : 251014, // from API prop
      // eventCodeSignUp: 240819,
    };
  },

  methods: {

    login(userForm) {
      this.$refs[userForm].validate((valid) => {
        if (valid) {
          this.loading = true;

          this.$http
            .getAxios("/user/channel/userLogin", {
              method: "post",
              data: {
                email: this.userForm.account,
                password: md5(this.userForm.password),
                eventCode: this.eventCode, // EventCode
              },
            })
            .then((res) => {
              var res = res.data;

              if (res.code == "0") {
                this.$notify({
                  type: "success",
                  title: this.$t("Success"),
                  message: this.$t("Logined Successfully."),
                });
                sessionStorage.setItem("userAccount", this.userForm.account);
                this.$router.push({ path: "/2026_global/userIndex" });
              } else if (res.code == "120") {
                this.loading = false;
                this.$notify({
                  type: "error",
                  title: this.$t("Error"),
                  message: this.$t("You haven't registered for this event"),
                });
              } else if (res.code == "47") {
                this.loading = false;
                this.$notify({
                  type: "error",
                  title: this.$t("Error"),
                  message: this.$t("Wrong Account/password"),
                });
              } else {
                this.loading = false;
                this.$notify({
                  type: "error",
                  title: this.$t("Error"),
                  message: "Unknown Error:" + res.msg,
                });
              }
            });
        }
      });
    },

    /** 判断是否登录过 */
    checkLoginStatus(){

      this.$http.getAxios("/user/queryUserInfo")
        .catch(e => console.log(e))
        .then(res => {
          if (res && res.data && res.data.code == "0") {
            this.$nextTick(() => {
              this.$router.push({ path: "/2026_global/userIndex" });
            });
          }
        })
    }

  },

  mounted() {
    // this.checkLoginStatus();
  },
};
</script>

<style lang="scss">
.login2026-global {
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  min-height: calc(100vh - 165px);
  background: url("../assets/h4-background-img-1.png") center / cover no-repeat;
  color: #fff;
  
  .Title {
    width: 70%;
    margin: 5vh;
  }

  .btn {
    background-color: #17b7fe;
    vertical-align: middle;
    width: auto;
    font-weight: 700;

    transition-duration: 0.15s;
    padding: 16px 72px;
    font-size: 32px;
    cursor: pointer;

    &:hover {
      background-color: #40c4ff;
    }
  }

  h1, h2 {
    text-align: center;
    // color: #fff;
  }

  .loginArea {
    margin: 0 auto;
    padding: 2rem 0;

    .userInput {
      margin: 0 auto;
      padding: 1rem;
      display: flex;
      flex-direction: column;
      justify-content: center;
      align-items: center;

      .el-form {
        width: 450px;
        margin-left: -3em;
      }

      .el-input__inner {
        text-align: center;
      }
    }
  }
}
</style>



// WEBPACK FOOTER //
// src/components/contest/2026_global/login.vue