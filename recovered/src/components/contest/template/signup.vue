<template>
  <div class="template-signUp" :style="getBgImg(eventInfo)">
    
    <h1>{{$t("Sign up")}}</h1>

    <el-form class="container-form" :model="temp" label-width="auto">
      <el-form-item :label='$t("Name")'>
        <el-input :placeholder='$t("Please input your full name.")' v-model="temp.name" :label='$t("Name")'>
        </el-input>
      </el-form-item>

      <el-form-item :label='$t("Grade")' v-if="eventInfo.config.useAge != true">
        <el-select v-model="temp.grade" :placeholder='$t("Please select your current grade.")' clearable>
          <el-option
            v-for="item in gradeList"
            :key="item.id"
            :label="item.name"
            :value="item.id"
          >
          </el-option>
        </el-select>
      </el-form-item>

      <el-form-item :label='$t("Age")' v-else>
        <el-select v-model="temp.age" :placeholder='$t("Please select your current age.")' clearable>
          <el-option
            v-for="item in ageList"
            :key="item.id"
            :label="item.name"
            :value="item.id"
          >
          </el-option>
        </el-select>
      </el-form-item>

      <el-form-item :label='$t("School")'>
        <el-autocomplete
          v-model="temp.schoolName"
          :fetch-suggestions="querySearchAsync"
          :trigger-on-focus="false"
          :placeholder='$t("Please enter a school keyword to search.")'
          value-key="schoolName"
          @select="changeSchool"
          clearable
        >
        </el-autocomplete>
      </el-form-item>

      <el-form-item :label='$t("Phone")' v-if="$i18n.locale == 'zh'">
        <el-input
          :placeholder='$t("Please enter your phone number.")'
          v-model.trim="temp.phone"
          clearable
        >
        </el-input>
      </el-form-item>

      <el-form-item :label='$t("Email")' v-else>
        <el-input
          :placeholder='$t("Input Your Email")'
          v-model.trim="temp.email"
          clearable
        >
        </el-input>
      </el-form-item>

      <el-form-item  :label='$t("Verify Code")'  class="sendsms">
        <el-input
          :placeholder='$t("Input verify code.")'
          v-model.trim="temp.verifyCode"
          clearable
        >
          <template slot="append">
            <span id="buttonMsg" @click="authCodeGet">
              {{ $t(getAuthCode) }}
            </span>
          </template>
        </el-input>
      </el-form-item>

      <el-form-item class="container-form__password" :label='$t("Password")'>
        <el-input
          v-model.trim="temp.password"
          :type="switchPassword === false ? 'password' : 'text'"
          :placeholder='$t("The password must be a combination of 8~16 letters and numbers.")'
        >
          <template slot="suffix">
            <i class="el-icon-view eyeShow" @click="switchPassword = !switchPassword"/>
          </template>
        </el-input>
      </el-form-item>

    </el-form>

    <div class="btnlist">
        <button class="up fill" @click="signup">{{$t("ICode Account Register")}}</button>
    </div>

  </div>
</template>

<script>
import md5 from "js-md5";
import '@/components/contest/assets/css/template.scss';
import {getBgImg} from '@/components/contest/template/event';
import Common from "@/utils/common";

export default {
  props:['eventInfo'],
  data() {
    return {
      getBgImg: getBgImg,
      switchPassword: false,
      getAuthCode: this.$t("Send Code"),
      sendVerifyCodeCD: 0, // 60 秒验证码倒计时
      temp: {
        name: "",
        grade: "",
        age: "",
        schoolName: "",
        phone: "",
        email: "",
        verifyCode: "",
        // idCard: "",
        password: "",
      },
      gradeList: Common.gradeList(),
      ageList: Common.ageList(),
      schoolList: [],
    };
  },
  created() {
    this.authCodeGet = this.$lodash.throttle(this.getAuthCodeMethod, 1000);
    this.signup = this.$lodash.throttle(this.submitMethod, 1000);
  },
  methods: {

    getAuthCodeMethod() {
      if (this.sendVerifyCodeCD > 0) {
        this.$message.fail(this.$i18n.t("Resend in {cd} seconds.", {cd: this.sendVerifyCodeCD}));
        return;
      }

      if (this.temp.phone == "" && this.temp.email == "") {
        this.$message.fail(this.$i18n.t("Please fulfill your email first."));
        return;
      }

      try {
        this.$http
          .getAxios("/sms/sendMsg", {
            method: "post",
            data: {
              account: this.temp.phone || this.temp.email,
              type: this.temp.phone ? undefined : 1, // 1 - 邮箱， defaul - 手机
            },
          })
          .then((res) => {
            if (res.data.code == "0") {
              this.$message.success("A verification code has been sent");
              this.start_sms();
            } else if (res.data.code == "41") {
              this.$message.error({
                message: this.$i18n.t("The email registerd"),
              });
            } else if (res.data.code == "10" || res.data.code == "9") {
              this.$message.error({
                message: this.$i18n.t("The verification code is incorrect"),
              });
            } else {
              this.$message.error({
                message: this.$i18n.t(res.data.data.msg)
              });
            }
          });
      } catch (error) {
        console.log("getAuthCodeMethod error", error);
      }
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
    // 学校名字过滤并替换
    createStateFilter(queryString) {
      return (state) => {
        return (
          state.schoolName.toLowerCase().indexOf(queryString.toLowerCase()) >=
          0
        );
      };
    },
    // 学校名字替换
    changeSchool(e) {
      this.temp.schoolName = e.schoolName;
    },

    // 发送验证码后倒计时读秒
    start_sms() {
      var count = 1;
      var sum = 60;
      var that = this;
      /**
       * 发送验证码成功后，
       * 开始将文字变为60s，
       * 然后进行倒计时至1.
       */
      var i = setInterval(() => {
        if (count > 60) {
          document.getElementById("buttonMsg").removeAttribute("disabled");
          document.getElementById("buttonMsg").style.cursor = "pointer";
          this.getAuthCode = this.$t("Send Code");
          clearInterval(i);
        } else {
          document.getElementById("buttonMsg").setAttribute("disabled", true);
          document.getElementById("buttonMsg").style.cursor = "not-allowed";
          this.getAuthCode = parseInt(sum - count) + "s";
        }
        count++;
      }, 1000);

      /**
       * 路由跳转后，立即销毁计时器
       * 否则会不停地在控制台报错计时器问题
       */
      this.$once("hook:beforeDestroy", () => {
        clearInterval(i);
        console.log("clear!");
      });
    },

    // 点击注册按钮事件
    submitMethod() {
      
      if(this.eventInfo.status != 1) {
        this.$notify.error({
          title: this.$t("Event_Ended"),
          message: this.$t("Event_Ended_Message")
        });
        return;
      }

      if (
        this.temp.name == "" ||
        (this.temp.grade == "" && this.temp.age == "") ||
        this.temp.schoolName == "" ||
        (this.temp.phone == "" && this.temp.email == "") ||
        this.temp.verifyCode == "" ||
        // this.temp.idCard == "" ||
        this.temp.password == ""
      ) {
        this.$message.error(this.$t("Please complete the registration information."));
        return;
      }

      // let idCardReg = /^[1-9]\d{5}(18|19|([23]\d))\d{2}((0[1-9])|(10|11|12))(([0-2][1-9])|10|20|30|31)\d{3}[0-9Xx]$/;
      // if (!idCardReg.test(this.temp.idCard)) {
      //   this.$message.error("请输入合法的身份证号码");
      //   return;
      // }

      let passwordReg = /^(?![0-9]+$)(?![a-zA-Z]+$)[A-Za-z0-9]{8,16}$/;
      if (!passwordReg.test(this.temp.password)) {
        this.$message.error(this.$t("The password must be a combination of 8~16 letters and numbers."));
        return;
      }

      if(this.temp.email) {
        this.$http
            .getAxios("/sms/userRegister", {
              method: "post",
              data: {
                firstName: this.temp.name,
                grade: this.temp.grade || this.temp.age - 6, // 如果使用age，则grade 为 age - 6
                schoolCnName: this.temp.schoolName,
                password: md5(this.temp.password),
                email: this.temp.email,
                verifyCode: this.temp.verifyCode,
                userArea: 1, // 
              },
            })
            .then((res) => {
              var res = res.data;
              /**
               * 41: 用户已存在 USER_EXIST = 41;
               * 9： 验证码错误 VERIFYCODE_ERR = 9;
               * 10 验证码超时 VERIFYCODE_OVER_TIME = 10;
               */
              if (res.code == "0") {
                this.$message.success({
                  message: this.$i18n.t("Registered_successfully"),
                });
                this.$router.push({ path: `/${this.eventInfo.channel}/login`});
              } else if (res.code == "41") {
                this.$message.error({
                  message: this.$i18n.t("The email registerd"),
                });
              } else if (res.code == "10" || res.code == "9") {
                this.$message.error({
                  message: this.$i18n.t("The verification code is incorrect"),
                });
              } else {
                this.$message.error({
                  message: this.$i18n.t(res.msg),
                });
              }
            });
            return;
      }

      this.$http
        .getAxios("/mobile/studentSignUp", {
          method: "post",
          data: {
            firstName: this.temp.name,
            grade: this.temp.grade,
            schoolName: this.temp.schoolName,
            mobile: this.temp.phone,
            verifyCode: this.temp.verifyCode,
            password: md5(this.temp.password),
          },
        })
        .then((res) => {
          var res = res.data;
          if (res.code == "0") {
            this.$notify.success({
              title: this.$t("Success"),
              message: this.$t("Registration successful."),
            });

            setTimeout(() => {
              this.$router.push({ path: "/" + this.eventInfo.channel + "/login" });
            }, 1000);
          } else if (res.code == 41) {
            this.$notify.error({
              title: this.$t("The phone number is already registered."),
              message: this.$t("This phone number is already registered. Please log in directly."),
            });
            setTimeout(() => {
              this.$router.push({ path: "/" + this.eventInfo.channel + "/login" });
            }, 1000);
          } else {
            this.$notify.error({
              title: this.$t("Sorry"),
              message: this.$t("Registration failed! Error: {msg}, Code: {code}", {
                message: this.$i18n.t(res.msg),
                code: res.code,
              }),
          });
        }
       });
    },
  },

  mounted() {
    //
  },
};
</script>



// WEBPACK FOOTER //
// src/components/contest/template/signup.vue