<template>
  <div class="login2026">
    <div class="area" >  
        <ul class="circles">
          <li></li>
          <li></li>
          <li></li>
          <li></li>
          <li></li>
          <li></li>
          <li></li>
          <li></li>
          <li></li>
          <li></li>
        </ul>
        <img src="../../../assets/images/DevBg.svg" height="80%" style="position:absolute; right:50px; bottom:70px;"/>
    </div >
    
    <div class="context">
      <div class="title">
        <div class="title-logo">
			<img src="../../../assets/images/ICodeChina.png"/>
        </div>
        
        <!-- 比赛主标题 -->
        <h1 v-for="title in eventInfo.eventTitle.split('\n')" :key="title">{{ $t(title) }}</h1>
        <!-- 比赛副标题 -->
        <h2 v-for="title in eventInfo.subTitle.split('\n')" :key="title">{{ $t(title) }}</h2>
      </div>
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
		  <span style="display:block; margin-top: 10px; ">
			* 若您忘记了ICode账号密码，可以
			<a href="https://home.icode.org.cn/forgotPwd" target="_blank" style="color:white; text-decoration: underline;" >点击重置</a></span>
        </div>
        <!-- 登录和报名按钮 -->
        <div class="btn prebtn">
          <!-- <img v-if="signUpBtn" src="../assets/std_register.png"
            width="180px"
            @click="toSignup"/> -->
          <img src="../assets/std_enter.png"
            width="200px"
            @click="login('userForm')"/>
        </div>
      </div>
    </div>
	<el-dialog :visible.sync = "confirmInfo">
		<h1 class="dialogTitle">请确认您的参赛信息和组别</h1>
		<p style="color: lightsalmon">请注意：确认参赛信息后将无法修改，请仔细检查您的参赛信息</p>
		<div class="confirmInfoDialog">
			<el-form :model="userInfo">
				<el-form-item label="姓名（姓名将会显示在您的证书上）">
				<el-input
					placeholder="请输入您的真实姓名"
					v-model.trim="userInfo.userName"
					style="width: 340px;"
				>
				</el-input>
				</el-form-item>
				<el-form-item
				class="container-form__grade"
				label="年级（您暑假之前的年级）"
				>
				<el-select
					id = "gradeSelector"
					v-model="userInfo.grade"
					placeholder="请选择您当前的年级"
					clearable
					style="width: 340px;"
				>
					<el-option
					v-for="item in gradeList"
					:key="item.id"
					:label="item.name"
					:value="item.id"
					></el-option>
				</el-select>
				</el-form-item>

				<el-form-item label="组别 (和初赛组别一致，无法修改)">
				<el-select 
					id = "groupSelector"
					v-model="userInfo.gameId"
					placeholder="请选择您要参赛的组别"
					clearable
					style="width: 340px;"
				>
					<el-option
					v-for="item in userGameList"
					:key="item.gameId"
					:label="$t(item.aliasName)"
					:value="item.gameId"
					:disabled="item.gameId != userInfo.gameId"
					></el-option>
				</el-select>
				</el-form-item>

				<el-form-item
				class="container-form__schoolName"
				label="学校/机构名"
				>
					<el-autocomplete
						v-model="userInfo.schoolCnName"
						:fetch-suggestions="querySearchAsync"
						:trigger-on-focus="false"
						placeholder="请输入学校关键字搜索"
						value-key="schoolCnName"
						@select="changeSchool"
						clearable
						style="width: 340px;">
					</el-autocomplete>
				</el-form-item>

				<el-form-item  label="指导教师（可选）">
					<el-input
						placeholder="指导教师姓名（可选）"
						v-model.trim="userInfo.teacherName"
						style="width: 340px;"
					>
					</el-input>
				</el-form-item>
				<el-form-item>
					<el-input
						placeholder="指导教师手机（可选）"
						v-model.trim="userInfo.teacherMobile"
						style="width: 340px;"
					>
					</el-input>
				</el-form-item>

				<el-form-item label="赛场 (决赛为线下进行，自选赛场)">
				<el-select 
					id = "groupSelector"
					v-model="userInfo.place"
					placeholder="请确认可以到现场后再选择对应的地区"
					clearable
					style="width: 340px;"
				>
					<el-option
						v-for="place in places"
						:key="place.id"
						:label="place.name"
						:value="place.name"
					></el-option>
				</el-select>
				</el-form-item>

			</el-form>
			<el-button type="primary" @click="registerFinalEvent()">信息已确认，立即报名</el-button>
		</div>
	</el-dialog>
	<el-dialog
		title=""
		:visible.sync="noUserVisible"
		width="30%">
		<h1 class="dialogTitle">您输入的ICode账号或者密码不正确</h1>
		<h3 style="font-size:20px; line-height:28px; color:white; font-weight: normal;">请核对您输入的账号或手机号和密码是否正确。<br />若您还没有ICode账号，请先创建。</h3>
		<el-button type="primary" @click="noUserVisible = false">确认</el-button>
	</el-dialog>
	<el-dialog
		title=""
		:visible.sync="notFinalUsers"
		width="30%">
		<h1 class="dialogTitle">未获得参赛资格</h1>
		<p style="font-size:20px; line-height:28px; color:white; font-weight: normal;">
			你未获得第八届ICode中国区决赛资格，<br/>
			如有疑问请咨询您的指导教师。<br/>
		</p>
		<el-button type="primary" @click="notFinalUsers = false">确认</el-button>
	</el-dialog>
	<el-dialog
		title=""
		:visible.sync="signUpFinished"
		width="30%">
		<h1 class="dialogTitle">报名时间已截止</h1>
		<p style="font-size:20px; line-height:28px; color:white; font-weight: normal;">
			第八届ICode中国区决赛报名时间已经截止了，<br/>
			如有疑问请咨询您的指导教师。<br/>
		</p>
		<el-button type="primary" @click="signUpFinished = false">确认</el-button>
	</el-dialog>
  </div>
    
</template>
<script>
import md5 from "js-md5";
import Common from "../../../utils/common";

export default {
	props: {
		eventInfo: Object,
	},
	data() {
			return {
				// 页面显示配置
				signUpBtn: this.eventInfo.config.showSignUpBtn, // 是否显示注册按钮
				// 比赛设置
				autoReg: this.eventInfo.registerOpen, // 自动报名开关
				// 比赛列表
				eventGames: this.eventInfo.eventGames,

				channel: this.eventInfo.channel,
				eventCode: this.eventInfo.eventCode,

				bgIndex: this.eventInfo.bgIndex,
				bgFileUrl: this.eventInfo.bgFileUrl == undefined ? "" : this.eventInfo.bgFileUrl,
				// 账号限制
				needVip: this.eventInfo.config.needVip,
				orgIds: this.eventInfo.config.orgIds || [],
				confirmInfo: false,
				gradeList: Common.gradeList(),
				places: this.eventInfo.config.places,
				userInfo: {
					grade: "",
					schoolCnName: "",
					md5Password: "",
					userName: "",
					userId: "",
					mobile: "",
					userAccount: "",
					gameId: "",
					isVip: 0,
					orgId: 0,
					place: "",
					teacherName: "",
					teacherMobile: "",
				},
				loading: false,
				// 登录表单
				userForm: {
					name: "",
					password: "",
				},
				loginRules: {
					name: [{
						required: true,
						message: "帐号不能为空",
						trigger: "blur"
					}, ],
					password: [{
						required: true,
						message: "密码不能为空",
						trigger: "blur"
					}, ],
				},
				noUserVisible: false,
				notFinalUsers: false,
				signUpFinished: false,
			};
		},
		computed: {
			// 计算属性：根据年级获取可选组别
			userGameList: {
				get() {
					let games = [];
					let grade = this.userInfo.grade;
					this.eventGames.forEach(function(element) {
						if(grade >= element.minGrade && grade <= element.maxGrade) {
							games.push(element);
						}
					});
					return games;
				}
			}
		},
		methods: {
			// 按输入的关键词搜索学校
			querySearchAsync(queryString, cb) {
				if(queryString == null || queryString == "") {
					cb([]);
					return;
				}
				this.$http.getAxios("/mobile/querySchoolMsg?schoolName=" + queryString, {
					method: "post",
				}).then((res) => {
					var res = res.data;
					if(res.code == "0") {
						var schools = res.data;
						if(schools == null) {
							cb([]);
							return;
						}
						var results = queryString ? schools.filter(this.createStateFilter(queryString)) : schools;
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
					path: "/" + this.channel + "/signup",
				});
			},

			toGroupPage() {
				this.$router.push({
					path: "/" + this.channel + "/userGroups",
				});
			},
			async getExistInfo() {
				try {
					let res = await this.$http.getAxios("/user/queryUserInfo");
					// code=0 -> 用户登录成功
					con
					if(res.data.code == "0") {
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
					else if(res.data.code == "5") {
						this.$notify.error({
							title: "无用户信息",
							message: "未找到用户信息，请先报名。",
						});
					}
					// code=others -> 获取到未知code值将会直接返回登录首页
					else {}
				} catch(err) {
					console.log(err);
				}
			},

			// 查找报名信息
			  comfirmFinalEvent(){
				if(new Date() < new Date(2026, 4, 15)){ // 6 - 24
					this.loading = false;
					this.$notify({
						type: "error",
						title: "报名未开始",
						message: "ICode中国区决赛报名暂未开启",
					});
					return;
				}

				// 手动报名结束
				//  if(new Date() > new Date(2026, 6, 19)){ // 7-18 24:00
					this.loading = false;
					this.$notify({
						type: "error",
						title: "决赛报名已结束",
						message: "ICode中国区决赛报名已结束，如有疑问请咨询您的指导教师。",
					});
					this.signUpFinished = true;
					return;
				// }
				
				
				this.$http.getAxios("/event/userLogin", {
					// 初赛API
					method: "post",
					data: {
						email: this.userForm.name,
						password: md5(this.userForm.password),
						eventCode: this.eventInfo.config.eventCodeSignUp, // 2026决赛可报名列表
					},
				}).then((res) => {
					const _res = res.data;

					this.loading = false;


					if(_res.code == "0") {
						this.$notify({
							type: "success",
							title: "请确认您的参赛信息",
							message: "请注意：确认参赛信息后将无法修改，请仔细检查您的参赛信息",
						});

						let data = _res.data;

						Object.assign(this.userInfo, data);

						// 特殊处理，报名领
						this.userInfo.gameId = parseInt(data.gameId) + 100 * (this.eventInfo.eventCode - this.eventInfo.config.eventCodeSignUp); 
						this.userInfo.schoolCnName = data.schoolName;
						this.userInfo.userName = data.userFirstName;
						this.userInfo.grade = parseInt(data.userGrade);

						console.log(this.userInfo);
						
						this.confirmInfo = true;
						
					} else {
						this.loading = false;
						this.$notify({
							type: "error",
							title: "未获得报名资格",
							message: "参加ICode中国区决赛，需要在预选赛中获得金奖，你可以咨询您的指导教师了解更多参赛通道。",
						});
						this.notFinalUsers = true;
					}
				});
			},

			// 登录方法
			loginBehavior(userForm) {
				this.$refs[userForm].validate((valid) => {
					if(valid) {
						this.loading = true;
						try {
							this.$http.getAxios("/event/userLogin", {
								// 初赛API
								method: "post",
								data: {
									email: this.userForm.name,
									password: md5(this.userForm.password),
									eventCode: this.eventCode,
								},
							}).then((res) => {
								const _res = res.data;
								if(_res.code == "0") {
									this.loading = false;
									this.$notify({
										type: "success",
										title: "进入比赛成功",
										message: "即将进入比赛页面",
									});
									sessionStorage.setItem("userAccount", this.userForm.name);
									this.getUserInfo()
								} else if(_res.code == "120") { // 登录成功未找到信息
									this.comfirmFinalEvent();
								} else if(_res.code == "46") {
									this.loading = false;
									this.$notify({
										type: "error",
										title: this.$t("Error"),
										message: "用户名或者密码错误，请重试",
									});
									this.noUserVisible = true;
									// 密码错误
								} else if(_res.code == "47") {
									this.loading = false;
									this.$notify({
										type: "error",
										title: this.$t("Error"),
										message: _res.msg,
									});
								} else if(_res.code == "30001") {
									this.loading = false;
									this.$notify({
										type: "error",
										title: "Error",
										message: "未知错误, 错误码:30001",
									});
								} else if(_res.code == "105") {
									this.loading = false;
									this.$notify({
										type: "error",
										title: "会员专场",
										message: "本场比赛为会员专场，仅限会员报名参加。",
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
						} catch(e) {
							this.loading = false;
							// console.log(e);
						}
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
				return(state) => {
					return(state.schoolCnName.toLowerCase().indexOf(queryString.toLowerCase()) >= 0);
				};
			},

			registerFinalEvent() {
				if(	this.userInfo.userName == "" 
					|| this.userInfo.grade.toString() == "" 
					|| this.userInfo.schoolCnName == "" 
					|| this.userInfo.gameId == ""
					|| this.userInfo.place == ""
					) 
				{
					this.$message.error("请完整输入报名信息");
					return;
				}

				if(this.userInfo.place == "南京（7月12-13日）" && this.userInfo.gameId == 25087012) {
					this.$message.error("南京赛场Python中学组已报满，请选择其他赛场");
					return;
				}
				this.$http.getAxios("/event/userSignUp", { 
					method: "post",
					data: {
						firstName: this.userInfo.userName,
						grade: this.userInfo.grade,
						gameId: this.userInfo.gameId,
						schoolCnName: this.userInfo.schoolCnName, // 单位名称
						eventCode: this.eventCode,
						channel: this.userInfo.place, // 这里专门用channel来代表赛场
						teacherName: this.userInfo.teacherName,
						teacherMobile: this.userInfo.teacherMobile,
					},
				}).then((res) => {
					const _res = res.data;
					if(_res.code == "0") {
						sessionStorage.setItem(this.channel + "Login", this.userInfo.gameId);
						sessionStorage.setItem("mode", parseInt(this.userInfo.gameId / 10) % 10);
						sessionStorage.setItem("eventGames", JSON.stringify(this.eventGames));

						this.$notify.success({
							title: "成功",
							message: "报名成功！",
						});
						setTimeout(() => {
							this.$router.push({
								path: "/" + this.channel + "/userIndex"
							});
						}, 500);
					} else if(_res.code == 1) {
						this.$notify.error({
							title: "您已经报过名啦！",
							message: "该账号已报过名了，请直接登录账号，进入比赛页面。",
						});
						setTimeout(() => {
							this.$router.push({
								path: "/login"
							});
						}, 1000);
					} else if(_res.code == 134) {
						this.$notify.error({
							title: this.$t("Error"),
							message: "身份证号错误",
						});
					} else if(_res.code == 135) {
						this.$notify.error({
							title: this.$t("Error"),
							message: "身份证号重复",
						});
					} else {
						this.$notify.error({
							title: this.$t("Error"),
							message: "报名失败!" + "错误信息：" + _res.msg + "错误码:" + _res.code,
						});
					}
				});
			},
			async getUserInfo() {
				let result = false;
				try {
					await this.$http.getAxios(`event/getEventUser`, {
						method: "get",
						params: {
							eventCode: this.eventCode,
							competeType: 0, // 此值决定是否决赛，值为0或其他则表示非决赛，1则为决赛
							// mode: 1
						},
					}).then((res) => {
						var res = res.data;
						// 用户登录信息缺失
						if(res.code == "5") {
							this.startGameShow = false;
							this.logOutShow = false;
							this.maskBox = true;
							// 如果用户未注册此活动
						} else if(res.code == "120") {
							this.$notify({
								type: "error",
								title: "未找到用户",
								message: "未找到活动用户",
							});
							// 读取用户信息并展示
							this.getExistInfo();
							this.confirmInfo = true;
						} else if(res.code == "0") { 
							console.log(res.data);
							sessionStorage.setItem(this.channel + "Login", res.data.gameId);
							sessionStorage.setItem("mode", res.data.mode);
							sessionStorage.setItem("eventGames", JSON.stringify(this.eventGames));
							this.$router.push({
								path: "/" + this.channel + "/userIndex",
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
				} catch(e) {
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
.login2026 {
	* {
		margin: 0px;
		padding: 0px;
	}
	.el-dialog {
		padding: 3rem;
		margin-left: 25%;
		width: 50%;
		background-color: rgb(45, 59, 136);
		display: flex;
		justify-content: center;
		border-radius: 25px;
		border:3px solid white;
		box-shadow: 0px 0px 4px 4px rgba(59, 232, 255,0.3);
		.dialogTitle {
			margin-top:15px;
			font-size: 24px;
			color: white;
			text-align: center;
			margin-bottom: 20px;

		}
		.el-button {
			width: 100%;
			height: 50px;
			border-radius: 25px;
			margin: 20px 0;
			font-size: 24px;
			box-shadow: 0px 0px 4px 4px rgba(255, 255, 255, 0.2);
		}
		.el-form {
			.el-form-item {
				margin:15px 0;
				.el-input__inner{
					padding: 10px;
					font-size: 20px;
					color: #252525;
					font-weight: bold;
					&::placeholder {
						color: rgb(53, 53, 53);
						font-size: 18px;
						font-weight: normal;
					}
				}
			}
			.el-form-item__label {
				font-size: 20px;
				color: white;
			}
		}
		
	}
	
	.context {
		width: 100%;
		position: absolute;
		box-sizing: border-box;
		.loginArea {
			width: 100%;
		}
	
		.title {
			margin-top: 2rem;
			text-align: left;
			font-size: 5rem;
			text-shadow: 0px 2px 5px #333;
			user-select: none;
			touch-action: none;
			.title-logo {
				text-align: left;
				margin-left: 70px;
				color: #fff;
				font-size: 2.2rem;
				height: 60px;
				display: flex;
				justify-content: start;
				img {
					height: 90%;
				}
				.typing-slider {
					margin-left: 20px;
				}
			}
			h1 {
				text-align: left;
				margin-left: 70px;
				// letter-spacing: 2px;
				color: #fff;
				font-size: 3.6rem;
			}
			h2 {
				margin-top: 2rem;
				margin-left: 70px;
				color: rgb(105, 200, 255);
				font-size: 2rem;
			}
		}
		
		.prebtn {
			margin-left: 160px;
			margin-top: 2rem;
			text-align: left;
			img {
				margin-right: 2rem;
				// transform: scale(1.2);
				cursor: pointer;
				&:hover {
					scale:1.02;
					transition: 0.1s;
				}
			}
			a {
				display: inline-block;
			}
		}
		.userInput {
			margin-left: 70px;
			margin-top: 40px;

			.el-form-item__label {
				color: #fdfdfe;
				font-size: 26px;
				text-align:left;
			}

			.el-form-item {
				margin-top: 20px;
				.el-input {
					width: 300px;
				}
				.el-input__inner {
					padding: 10px;
					font-size: 20px;
					color: #252525;
					font-weight: bold;
					&::placeholder {
						color: rgb(53, 53, 53);
						font-size: 18px;
						font-weight: normal;
					}
					
				}
			}
			
		}
	}
	.context h1 {
		text-align: center;
		color: #fff;
		font-size: 50px;
	}
	.area {
		background: #4e54c8;
		width: 100%;
		height: 100vh;
	}
	.circles {
		position: absolute;
		top: 0;
		left: 0;
		width: 100%;
		height: 100%;
		overflow: hidden;
	}
	.circles li {
		position: absolute;
		display: block;
		list-style: none;
		width: 20px;
		height: 20px;
		background: rgba(255, 255, 255, 0.2);
		animation: animate 25s linear infinite;
		bottom: -150px;
	}
	.circles li:nth-child(1) {
		left: 25%;
		width: 80px;
		height: 80px;
		animation-delay: 0s;
	}
	.circles li:nth-child(2) {
		left: 10%;
		width: 20px;
		height: 20px;
		animation-delay: 2s;
		animation-duration: 12s;
	}
	.circles li:nth-child(3) {
		left: 70%;
		width: 20px;
		height: 20px;
		animation-delay: 4s;
	}
	.circles li:nth-child(4) {
		left: 40%;
		width: 60px;
		height: 60px;
		animation-delay: 0s;
		animation-duration: 18s;
	}
	.circles li:nth-child(5) {
		left: 65%;
		width: 20px;
		height: 20px;
		animation-delay: 0s;
	}
	.circles li:nth-child(6) {
		left: 75%;
		width: 110px;
		height: 110px;
		animation-delay: 3s;
	}
	.circles li:nth-child(7) {
		left: 35%;
		width: 150px;
		height: 150px;
		animation-delay: 7s;
	}
	.circles li:nth-child(8) {
		left: 50%;
		width: 25px;
		height: 25px;
		animation-delay: 15s;
		animation-duration: 45s;
	}
	.circles li:nth-child(9) {
		left: 20%;
		width: 15px;
		height: 15px;
		animation-delay: 2s;
		animation-duration: 35s;
	}
	.circles li:nth-child(10) {
		left: 85%;
		width: 150px;
		height: 150px;
		animation-delay: 0s;
		animation-duration: 11s;
	}
	@keyframes animate {
		0% {
			transform: translateY(0) rotate(0deg);
			opacity: 1;
			border-radius: 0;
		}
		100% {
			transform: translateY(-1000px) rotate(720deg);
			opacity: 0;
			border-radius: 50%;
		}
	}
	box-sizing: border-box;
	display: flex;
	flex-direction: column;
	align-items: center;
	justify-content: center;
	min-height: calc(100vh - 80px);
	color: #fff;
}
</style>


// WEBPACK FOOTER //
// src/components/contest/2026_final/login.vue