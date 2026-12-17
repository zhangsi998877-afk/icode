<template>
  <div class="contest-login" :style="getBgImg()">
    <div class="title">
      <!-- 活动主标题 -->
      <h1 v-html="eventInfo.eventTitle"></h1>
      <!-- 活动副标题 -->
      <h2 v-html="eventInfo.subTitle"></h2>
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
        <div style="text-align: left;">
            <a @click="tofogot()" style="text-decoration: underline;">你还可以点击这里找回或修改密码</a>
        </div>
      </div>
      <!-- 登录和报名按钮 -->
      <div class="btn prebtn">
        <img v-if="eventInfo.signUpBtn" src="@/components/contest/assets/std_register.png"
          width="160px"
          @click="toSignup"/>
        <img src="@/components/contest/assets/std_enter.png"
          width="160px"
          @click="login('userForm')"/>
      </div>
    </div>
    <el-dialog
      title="请确认您的活动信息和组别"
      :visible.sync = "confirmInfo"
      center
      width="650px"
      height="400px"
      style="font-size:5em"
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
        >参加活动</el-button
        >
      </div>
    </el-dialog>
  </div>
</template>

<script>
import md5 from "js-md5";
import Common from "@/utils/common";
import { EventInfo } from "./eventConfig";

import { errorInfo } from "@/utils/error";

export default {
  data() {
    return {

      eventCode: EventInfo.eventCode,
      eventInfo: {},
      // 页面显示配置
      orgList: EventInfo.orgList,

      // 活动列表
      eventGameList: EventInfo.eventGameList,
      
      bgIndex: EventInfo.bgIndex,
      bgFileUrl: EventInfo.bgFileUrl == undefined ? "" : EventInfo.bgFileUrl,

      // 账号限制
      // needVip: EventInfo.needVip,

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
    getBgImg() {
      if(this.eventInfo.bgImg == undefined) return {};
      return (this.eventInfo.bgImg && this.eventInfo.bgImg.startsWith("http")) ?
        { background: `url("${this.eventInfo.bgImg}") center / cover no-repeat` } :
        { background: `url("https://c.icode.org.cn/statics/assets/backgrounds/std_bg_${this.eventInfo.bgImg}.jpg") center / cover no-repeat` }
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
        path: "/"+ this.eventInfo.channel + "/signup",
      });
    },
    toGroupPage() {
      this.$router.push({
        path: "/"+ this.eventInfo.channel + "/userGroups",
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
          this.userInfo.userName = res.data.data.lastName + res.data.data.firstName;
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
   
            this.$http.getAxios("/user/channel/userLogin", {
                // 初赛API
                method: "post",
                data: {
                  email: this.userForm.name,
                  password: md5(this.userForm.password),
                  eventCode: this.eventCode,
                },
              }).then((res) => {
                const _res = res.data;
                this.loading = false;

                if (_res.code == "0") {
                  this.$notify({
                    type: "success",
                    title: this.$t("Login_Successfuly"),
                    message: this.$t("Login_Successfuly")
                  });
                  this.getUserInfo()

                // 如果开放报名，则读取用户信息
                } else if (_res.code == "120" && this.eventInfo.registerOpen) {
                    this.getExistInfo();
                    setTimeout(() => {
                      // 活动限制：特定机构才能进入活动
                      if (this.eventInfo.orgIds != null && this.eventInfo.orgIds.length > 0) {
                        this.orgIds = this.eventInfo.orgIds.split(",");
                        if (this.orgIds.indexOf(this.userInfo.orgId.toString()) == -1) {
                          this.$notify({
                            type: "error",
                            title: "您不能参加活动",
                            message: "您所在的机构不能参加该活动，请联系机构管理员或活动组织方。",
                          });
                          return;
                        }
                      }
                      this.confirmInfo = true;
                    }, 500);

                } else {
                  this.$notify({
                    type: "error",
                    title: this.$t("Sorry"),
                    message: errorInfo(_res),
                  });
                }
              });

        } else {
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
    tofogot(){
      window.open('https://home.icode.org.cn/forgotPwd', '_blank')
    },
    submitMethod(type) {
      if (
        this.userInfo.userName == "" ||
        this.userInfo.grade === "" ||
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
            loginParam: true, // 活动登录专用，不校验手机验证码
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
            sessionStorage.setItem(this.eventInfo.channel + "Login", this.userInfo.gameId);
            sessionStorage.setItem("mode", parseInt(this.userInfo.gameId/10)%10);
            sessionStorage.setItem("eventGameList", JSON.stringify(this.eventGameList));
            this.$notify.success({
              title: "成功",
              message: "报名成功！",
            });

            setTimeout(() => {
              this.$router.push({ path: "/" + this.eventInfo.channel + "/userIndex"});
            }, 500);
          } else if (_res.code == 1) {
            this.$notify.error({
              title: "您已经报过名啦！",
              message: "该账号已报过名了，请直接登录账号，进入活动页面。",
            });
            setTimeout(() => {
              this.$router.push({ path: "/login" });
            }, 1000);
          } else {
            this.$notify.error({
              title: this.$t("Sorry"),
              message: errorInfo(_res),
            });
          }
        });
    },

    // 获取活动信息
    async getEventInfo() {
      try {
        await this.$http
          .getAxios(`event/getEvent`, {
            method: "get",
            params: {
              eventCode: this.eventCode,
            },
          })
          .then((res) => {
            const _res = res.data;

            if (_res.code == 0) {
              this.eventInfo = _res.data;
            } else {
              this.$notify.error({
                title: this.$t("活动读取失败"),
                message: "找不到对应的活动信息",
              });
            }
          });
      } catch (e) {
        console.log(e);
      }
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
              sessionStorage.setItem(this.eventInfo.channel + "Login", res.data.gameId);
              sessionStorage.setItem("mode", res.data.mode);
              sessionStorage.setItem("eventGameList", JSON.stringify(this.eventGameList));
              this.$router.push({
                path: "/"+ this.eventInfo.channel + "/userIndex",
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
          title: this.$t("Sorry"),
          message: "信息：" + e,
        });
      }
      return result;
  },
  },

  created() {
    this.getEventInfo();
    this.login = this.$lodash.throttle(this.loginBehavior, 2000);
  },
};
</script>



// WEBPACK FOOTER //
// src/components/contest/wrc_learn/login.vue