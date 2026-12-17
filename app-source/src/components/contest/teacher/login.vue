<template>
  <div class="login" :style="bgImg()">
    <div class="title">
      <!-- 比赛主标题 -->
      <h1 v-html="pageText.title"></h1>
      <!-- 比赛副标题 -->
      <h2>{{pageText.subTitle}}</h2>
    </div>
    <!-- 登录提示 -->
    <h1 class="loginTitle">登录账号</h1>
    <!-- 登录表单区域 -->
    <div
      class="loginArea"
      v-loading="loading"
      element-loading-text="登录中，请稍候..."
    >
      <div class="userInput">
        <el-form
          ref="userForm"
          :rules="loginRules"
          :model="userForm"
          label-width="80px"
        >
          <el-form-item label="账号：" prop="name">
            <el-input
              v-model="userForm.name"
              placeholder="请输入账号或手机号"
              clearable
            ></el-input>
          </el-form-item>

          <el-form-item label="密码：" prop="password">
            <el-input
              v-model="userForm.password"
              placeholder="请输入密码"
              show-password
            ></el-input>
          </el-form-item>
        </el-form>
      </div>
      <!-- 登录和报名按钮 -->
      <div class="btn prebtn">
        <img v-if="signUpBtn" src="../assets/std_register.png"
          width="160px"
          @click="toSignup"/>
        <img src="../assets/std_enter.png"
          width="160px"
          @click="login('userForm')"/>
      </div>
    </div>
    <el-dialog
    title="请确认您的参赛信息和组别"
    :visible.sync = "confirmInfo"
    center
      width="650px"
      height="400px"
      style="font-size:3em"
    >
      <div class="confirmInfoDialog">
        <el-form :model="userInfo">
          <el-form-item label="姓名" label-width="160px">
            <el-input
              placeholder="请输入"
              v-model.trim="userInfo.userName"
              style="width: 340px;"
            >
            </el-input>
          </el-form-item>
          <el-form-item
            class="container-form__grade"
            label="年级"
            label-width="160px"
          >
            <el-select
              id = "gradeSelector"
              v-model="userInfo.grade"
              placeholder="请选择"
              clearable
              style="width: 340px;"
              @change="userInfo.gameId = ''"
            >
              <el-option
                v-for="item in gradeList"
                :key="item.id"
                :label="item.name"
                :value="item.id"
              ></el-option>
            </el-select>
          </el-form-item>

          <el-form-item label="组别" label-width="160px">
            <el-select 
              id = "groupSelector"
              v-model="userInfo.gameId"
              placeholder="请选择"
              clearable
              style="width: 340px;"
            >
              <el-option
                v-for="item in userGameList"
                :key="item.id"
                :label="item.name"
                :value="item.id"
              ></el-option>
            </el-select>
          </el-form-item>

          <el-form-item
            class="container-form__schoolName"
            label="学校/机构名"
            label-width="160px"
          >
          
            <el-autocomplete
              v-model="userInfo.schoolCnName"
              :fetch-suggestions="querySearchAsync"
              :trigger-on-focus="false"
              placeholder="请输入关键字进行搜索"
              value-key="schoolCnName"
              @select="changeSchool"
              clearable
              style="width: 340px;">
            </el-autocomplete>
          </el-form-item>
        </el-form>
        <el-button type="primary" @click="submitMethod()"
        >参加比赛</el-button
        >
      </div>
    </el-dialog>
  </div>
</template>

<script>
import md5 from "js-md5";
import Common from "../../../utils/common";
import { eventInfo } from "./eventConfig";
import { stdBg } from "../../../assets/js/commonMethods";

export default {
  data() {
    return {

      // 页面显示配置
      pageText: eventInfo().pageText,
      signUpBtn: eventInfo().showSignUpBtn, // 是否显示注册按钮
      // 比赛设置
      autoReg: eventInfo().autoReg, // 自动报名开关：true-登录后，若未报名，可选择组别报名；false-必须由后台导入报名
      // 比赛列表
      eventGameList: eventInfo().eventGameList,
      channel: eventInfo().channel,
      eventCode: eventInfo().eventCode,
      bgIndex: eventInfo().bgIndex,
      bgFileUrl: eventInfo().bgFileUrl == undefined ? "" : eventInfo().bgFileUrl,

      // 账号限制
      needVip: eventInfo().needVip,
      orgIds: eventInfo().orgIds,

      confirmInfo:false,
      gradeList: Common.gradeList(),
      userInfo: {
        grade:"",
        schoolCnName:"",
        md5Password: "",
        userName:"",
        userId:"",
        mobile:"",
        userAccount:"",
        gameId:"",
        isVip: 0,
        orgId: 0  
      },
      loading: false,
      // 登录表单
      userForm: {
        name: "",
        password: "",
      },
      loginRules: {
        name: [
          { required: true, message: "帐号不能为空", trigger: "blur" },
        ],
        password: [
          { required: true, message: "密码不能为空", trigger: "blur" },
        ],
      },
    };
  },
  computed: {
    // 计算属性：根据年级获取可选组别
    userGameList: {
      get() {
        let games = [];
        let grade = this.userInfo.grade;
        this.eventGameList.forEach(function(element) {
          if (grade >= element.minGrade && grade <= element.maxGrade) {
            games.push(element);
          }
        });
        return games;
      }
    }
  },

  methods: {
    bgImg() {
      if (this.bgFileUrl == "") {
        return { background: "url('https://static.icode.org.cn/assets/template/" + stdBg(this.bgIndex) + "') center / cover no-repeat" };
      }
      return { background: "url('" + this.bgFileUrl + "') center / cover no-repeat" };
    },
    // 按输入的关键词搜索学校
    querySearchAsync(queryString, cb) {
      if (queryString == null || queryString == "") {
        cb([]);
        return;
      }
      this.$http
        .getAxios("/mobile/querySchoolMsg?schoolName=" + queryString, {
          method: "post",
        })
        .then((res) => {
          var res = res.data;
          if (res.code == "0") {
            var schools = res.data;
            if (schools == null) {
              cb([]);
              return;
            }
            var results = queryString
              ? schools.filter(this.createStateFilter(queryString))
              : schools;
            // console.log("results", results);
            cb(results);
          } else {
            cb([]);
          }
        });
    },
    // 学校名字替换
    changeSchool(e) {
      this.userInfo.schoolCnName = e.schoolCnName;
    },
    toSignup() {
      this.$router.push({
        path: "/"+ this.channel + "/signup",
      });
    },
    toGroupPage() {
      this.$router.push({
        path: "/"+ this.channel + "/userGroups",
      });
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
          this.userInfo.isVip = res.data.data.isVip;
          this.userInfo.orgId = res.data.data.orgId;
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

    // 登录方法
    loginBehavior(userForm) {
      this.$refs[userForm].validate((valid) => {
        if (valid) {
          this.loading = true;
          try {
            this.$http.getAxios("/user/channel/userLogin", {
                // 初赛API
                method: "post",
                data: {
                  email: this.userForm.name,
                  password: md5(this.userForm.password),
                  eventCode: this.eventCode,
                },
              })
              .then((res) => {
                const _res = res.data;
                if (_res.code == "0") {
                  this.loading = false;
                  this.$notify({
                    type: "success",
                    title: this.$t("Login_Successfuly"),
                    message: this.$t("Login_Successfuly"),
                  });
                  this.getUserInfo()
                  
                } else if (_res.code == "120") {
                  this.loading = false;
                  this.$notify({
                    type: "error",
                    title: "该账号未报名比赛",
                    message: "账号已存在但未报名比赛",
                  });
                  if (this.autoReg) {
                    this.getExistInfo();
                    setTimeout(() => {
                      if (this.orgIds.length > 0 && this.orgIds.indexOf(this.userInfo.orgId) == -1) {
                        this.$notify({
                          type: "error",
                          title: "您不能参加活动",
                          message: "您所在的机构不能参加该活动，请联系机构管理员或活动组织方。",
                        });
                        return;
                      }

                      if (this.needVip) {
                        if (this.userInfo.isVip == 0) {
                          this.$notify({
                            type: "error",
                            title: "您不能参加活动",
                            message: "该活动仅向VIP用户开放，您暂时不能参加该活动。",
                          });
                          return;
                        }
                      }
                      this.confirmInfo = true;
                    }, 500);
                  }
                  // 用户名错误 = 用户未注册
                } else if (_res.code == "46") {
                  this.loading = false;
                  this.$notify({
                    type: "error",
                    title: this.$t("Error"),
                    message: "用户名或密码错误，请确认后重新输入。",
                  });
                } else if (_res.code == "30001") {
                  this.loading = false;
                  this.$notify({
                    type: "error",
                    title: "Error",
                    message: "未知错误, 错误码:30001",
                  });
                } else {
                  this.loading = false;
                  this.$notify({
                    type: "error",
                    title: "Error",
                    message: "Undefined error",
                  });
                }
              });
          } catch (e) {
            this.loading = false;
            // console.log(e);
          }
        }
        else {
          this.$notify({
            type: "error",
            title: "账号或密码未填写",
            message: "请填写完整的账号登录信息",
          });
        }
      });
    },

    // 学校名字过滤并替换
    createStateFilter(queryString) {
      return (state) => {
        return (
          state.schoolCnName.toLowerCase().indexOf(queryString.toLowerCase()) >=
          0
        );
      };
    },

    submitMethod(type) {
      if (
        this.userInfo.userName == "" ||
        this.userInfo.grade == "" ||
        this.userInfo.schoolCnName == "" ||
        this.userInfo.gameId == ""
      ) {
        this.$message.error("请完整输入报名信息");
        return;
      }
              
      this.$http
        .getAxios("/mobile/studentSignUp", {
          method: "post",
          data: {
            loginParam: true, // 比赛登录专用，不校验手机验证码
            firstName: this.userInfo.userName,
            grade: this.userInfo.grade,
            gameId: this.userInfo.gameId, 
            schoolCnName: this.userInfo.schoolCnName, // 单位名称
            mobile: this.userInfo.mobile,
            userAccount: this.userInfo.userAccount,
            userId: this.userInfo.userId,
            verifyCode: "",
            password: this.userInfo.md5Password,
            eventCode: this.eventCode,
          },
        })
        .then((res) => {
          const _res = res.data;
          if (_res.code == "0") {
            sessionStorage.setItem(this.channel + "Login", this.userInfo.gameId);
            sessionStorage.setItem("mode", parseInt(this.userInfo.gameId/10)%10);
            sessionStorage.setItem("eventGameList", JSON.stringify(this.eventGameList));
            this.$notify.success({
              title: "成功",
              message: "报名成功！",
            });

            setTimeout(() => {
              this.$router.push({ path: "/" + this.channel + "/userGroups"});
            }, 500);
          } else if (_res.code == 1) {
            this.$notify.error({
              title: "您已经报过名啦！",
              message: "该账号已报过名了，请直接登录账号，进入比赛页面。",
            });
            setTimeout(() => {
              this.$router.push({ path: "/login" });
            }, 1000);
          } else if (_res.code == 134) {
            this.$notify.error({
              title: this.$t("Error"),
              message: "身份证号错误",
            });
          } else if (_res.code == 135) {
            this.$notify.error({
              title: this.$t("Error"),
              message: "身份证号重复",
            });
          } else {
            this.$notify.error({
              title: this.$t("Error"),
              message:
                "报名失败!" + "错误信息：" + _res.msg + "错误码:" + _res.code,
            });
          }
        });
    },

    async getUserInfo() {
      let result = false;
      try {
        await this.$http
          .getAxios(`event/getEventUser`, {
            method: "get",
            params: {
              eventCode: this.eventCode, // 预选赛
              competeType: 0, // 此值决定是否决赛，值为0或其他则表示非决赛，1则为决赛
              // mode: 1
            },
          })
          .then((res) => {
            var res = res.data;

            // 用户登录信息缺失
            if (res.code == "5") {
              this.startGameShow = false;
              this.logOutShow = false;
              this.maskBox = true;

              // 如果用户未注册此活动
            } else if (res.code == "120") {
              this.$notify({
                type: "error",
                title: "未找到用户",
                message: "未找到活动用户",
              });
              // 读取用户信息并展示
              this.getExistInfo();
              this.confirmInfo = true;
            } else if (res.code == "0") {
              sessionStorage.setItem(this.channel + "Login", res.data.gameId);
              sessionStorage.setItem("mode", res.data.mode);
              sessionStorage.setItem("eventGameList", JSON.stringify(this.eventGameList));
              this.$router.push({
                path: "/"+ this.channel + "/userGroups",
              });
            } else {
              // 只要出错就报对应的错误信息
              this.startGameShow = false;
              this.logOutShow = false;

              this.$notify.warning({
                title: "警告",
                message: res.msg,
              });
            }
          });
      } catch (e) {
        // 若未获取到登录ID信息，弹窗跳转
        this.$notify.error({
          title: "ERROR",
          message: "错误信息：" + e,
        });
      }
      return result;
  },
  },

  created() {
    this.login = this.$lodash.throttle(this.loginBehavior, 2000);
  },
};
</script>

<style lang="scss">
.login {
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  min-height: calc(100vh - 65px);
  color: #fff;

  .confirmInfoDialog {
    p{
      margin: 0 25px;
      padding-bottom: 20px;
      display: block;
      font-size: 18px;
      text-indent: 40px;
      line-height: 1.4rem;
    }

    .el-button {
      width: 50%;
      border-radius: 30px;
      margin: 20px 25%;
    }
  }

  .loginTitle {
    padding-top: 1rem;
    text-align: center;
    color: #333;
    text-shadow: 0px 0px 3px #fff;
  }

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

  .loginArea {
    width: 700px;
    margin: 0 auto;
    padding-bottom: 1rem;

    .userInput {
      width: 400px;
      margin: 0 auto;
      padding: 1em;

      .el-form {
        margin-left: -3em;
      }

      .el-form-item__label {
        color: #fff;
        text-shadow: 0px 0px 5px #333;
      }

      .el-input__inner {
        text-align: center;
      }
    }

    .prebtn {
      margin-bottom: 5rem;
      text-align: center;

      img {
        margin: 0 1rem;
        transform: scale(1);
        cursor: pointer;
      }

      a {
        display: inline-block;
      }
    }

    .btn {
      display: flex;
      align-items: center;
      justify-content: center;
    }
  }
}
</style>



// WEBPACK FOOTER //
// src/components/contest/teacher/login.vue