<template>
  <div class="contest-signUp" :style="getBgImg()">
    <div class="signUp">
      <div class="signUp-title">
        <span>用户注册</span>
      </div>

      <div class="container">
        <el-form class="container-form" :model="temp">
          <el-form-item>
            <el-input placeholder="请输入" v-model.trim="temp.name">
              <template slot="prepend">姓名</template>
            </el-input>
          </el-form-item>

          <el-form-item
            class="container-form__grade"
            label="年级"
            label-width="140px"
          >
            <el-select v-model="temp.grade" placeholder="请选择" clearable>
              <el-option
                v-for="item in gradeList"
                :key="item.id"
                :label="item.name"
                :value="item.id"
              ></el-option>
            </el-select>
          </el-form-item>

          <el-form-item
            class="container-form__schoolName"
            label="学校/机构名"
            label-width="140px"
          >
            <el-autocomplete
              v-model="temp.schoolCnName"
              :fetch-suggestions="querySearchAsync"
              :trigger-on-focus="false"
              placeholder="请输入关键字进行搜索"
              value-key="schoolCnName"
              @select="changeSchool"
              clearable
            ></el-autocomplete>
          </el-form-item>

          <el-form-item>
            <el-input
              placeholder="请输入手机号"
              v-model.trim="temp.phone"
              clearable
            >
              <template slot="prepend">手机号</template>
            </el-input>
          </el-form-item>

          <el-form-item class="container-form__phoneCode">
            <el-input
              placeholder="请输入短信验证码"
              v-model.trim="temp.phoneCode"
              clearable
            >
              <template slot="prepend">手机验证码</template>
              <template slot="append">
                <span id="buttonMsg" @click="authCodeGet">
                  {{ getAuthCode }}
                </span>
              </template>
            </el-input>
          </el-form-item>
          <!-- 
          <el-form-item>
            <el-input
              v-model.trim="temp.idCard"
              placeholder="请输入个人身份证号"
              clearable
            >
              <template slot="prepend">身份证号码</template>
            </el-input>
          </el-form-item> -->

          <el-form-item class="container-form__password">
            <el-input
              v-model.trim="temp.password"
              :type="switchPassword === false ? 'password' : 'text'"
              placeholder="密码为8~16位英文字母和数字的组合"
            >
              <template slot="prepend">设置密码</template>
              <template slot="suffix">
                <i
                  class="el-icon-view eyeShow"
                  @click="switchPassword = !switchPassword"
                />
              </template>
            </el-input>
          </el-form-item>
        </el-form>

        <div class="btn prebtn">
          <img src="@/components/contest/assets/std_register.png"
            width="160px"
            @click="sub"/>
        </div>
      </div>
    </div>
  </div>
</template>

<script>
import md5 from "js-md5";
import { EventInfo } from "./eventConfig";


export default {
  data() {
    return {
      eventCode: EventInfo.eventCode,
      eventInfo: {},
      bgIndex: EventInfo.bgIndex,
      bgFileUrl: EventInfo.bgFileUrl == undefined ? "" : EventInfo.bgFileUrl,
      switchPassword: false,
      getAuthCode: "发送验证码",
      temp: {
        name: "",
        grade: "",
        schoolCnName: "",
        phone: "",
        phoneCode: "",
        // idCard: "",
        password: "",
      },
      gradeList: [
        { id: 0, name: "学前年级" },
        { id: 1, name: "一年级" },
        { id: 2, name: "二年级" },
        { id: 3, name: "三年级" },
        { id: 4, name: "四年级" },
        { id: 5, name: "五年级" },
        { id: 6, name: "六年级" },
        { id: 7, name: "七年级" },
        { id: 8, name: "八年级" },
        { id: 9, name: "九年级" },
        { id: 10, name: "十年级" },
        { id: 11, name: "十一年级" },
        { id: 12, name: "十二年级" },
        { id: 13, name: "高中以上" },
      ],
      schoolList: [],
    };
  },
  created() {
    this.getEventInfo();
    this.authCodeGet = this.$lodash.throttle(this.getAuthCodeMethod, 2000);
    this.sub = this.$lodash.throttle(this.submitMethod, 3000);
  },
  methods: {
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
    getBgImg() {
      if(this.eventInfo.bgImg == undefined) return {};
      return (this.eventInfo.bgImg && this.eventInfo.bgImg.startsWith("http")) ?
        { background: `url("${this.eventInfo.bgImg}") center / cover no-repeat` } :
        { background: `url("https://c.icode.org.cn/statics/assets/backgrounds/std_bg_${this.eventInfo.bgImg}.jpg") center / cover no-repeat` }
    },
    getAuthCodeMethod() {
      if (this.temp.phone == "" || this.getAuthCode != "发送验证码") {
        return;
      }
      try {
        this.$http
          .getAxios("/mobile/sendMsg", {
            method: "post",
            data: {
              account: this.temp.phone,
            },
          })
          .then((res) => {
            if (res.data.code == "0") {
              this.$message.success("验证码发送成功！");
              this.start_sms();
            } else {
              this.$message.error({
                message: "原因:" + res.data.msg + "错误码：" + res.data.code,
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
          state.schoolCnName.toLowerCase().indexOf(queryString.toLowerCase()) >=
          0
        );
      };
    },
    // 学校名字替换
    changeSchool(e) {
      this.temp.schoolCnName = e.schoolCnName;
    },

    // 发送验证码后倒计时读秒
    start_sms() {
      console.log("start_AuthCode");
      var count = 1;
      var sum = 60;
      var that = this;
      /**
       * 发送验证码成功后，
       * 开始将文字变为60s，
       * 然后进行倒计时至1.
       */
      var i = setInterval(function() {
        if (count > 60) {
          document.getElementById("buttonMsg").removeAttribute("disabled");
          document.getElementById("buttonMsg").style.cursor = "pointer";
          that.getAuthCode = "发送验证码";
          clearInterval(i);
        } else {
          document.getElementById("buttonMsg").setAttribute("disabled", true);
          document.getElementById("buttonMsg").style.cursor = "not-allowed";
          that.getAuthCode = parseInt(sum - count) + "s";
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
      if (
        this.temp.name == "" ||
        this.temp.grade == "" ||
        this.temp.schoolCnName == "" ||
        this.temp.phone == "" ||
        this.temp.phoneCode == "" ||
        // this.temp.idCard == "" ||
        this.temp.password == ""
      ) {
        this.$message.error("请完整输入注册信息");
        return;
      }

      // let idCardReg = /^[1-9]\d{5}(18|19|([23]\d))\d{2}((0[1-9])|(10|11|12))(([0-2][1-9])|10|20|30|31)\d{3}[0-9Xx]$/;
      // if (!idCardReg.test(this.temp.idCard)) {
      //   this.$message.error("请输入合法的身份证号码");
      //   return;
      // }

      let passwordReg = /^(?![0-9]+$)(?![a-zA-Z]+$)[A-Za-z0-9]{8,16}$/;
      if (!passwordReg.test(this.temp.password)) {
        this.$message.error("密码须为英文字母和阿拉伯数字组成的8-16位字符");
        return;
      }

      this.$http
        .getAxios("/mobile/studentSignUp", {
          method: "post",
          data: {
            firstName: this.temp.name,
            grade: this.temp.grade,
            schoolCnName: this.temp.schoolCnName,
            mobile: this.temp.phone,
            verifyCode: this.temp.phoneCode,
            password: md5(this.temp.password),
            // idCardNo: this.temp.idCard,
          },
        })
        .then((res) => {
          var res = res.data;
          if (res.code == "0") {
            this.$notify.success({
              title: "成功",
              message: "注册成功!",
            });

            setTimeout(() => {
              this.$router.push({ path: "/" + this.eventInfo.channel + "/login" });
            }, 1000);
          } else if (res.code == 41) {
            this.$notify.error({
              title: "手机号已注册",
              message: "该手机号已注册，请直接登录。",
            });
            setTimeout(() => {
              this.$router.push({ path: "/" + this.eventInfo.channel + "/login" });
            }, 1000);
          } else if (res.code == 134) {
            this.$notify.error({
              title: this.$t("Sorry"),
              message: "身份证号错误",
            });
          } else if (res.code == 135) {
            this.$notify.error({
              title: this.$t("Sorry"),
              message: "身份证号重复",
            });
          } else {
            this.$notify.error({
              title: this.$t("Sorry"),
              message:
                "注册失败!" + "错误信息：" + res.msg + "错误码:" + res.code,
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
// src/components/contest/wrc_learn/signup.vue