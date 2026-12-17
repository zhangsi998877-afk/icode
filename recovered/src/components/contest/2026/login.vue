<template>
  <div class="login2025">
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
        
        <!-- 活动主标题 -->
        <h1 v-for="title in eventInfo.eventTitle.split('\n')" :key="title">{{ $t(title) }}</h1>
        <!-- 活动副标题 -->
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
			* 若您没有ICode账号，请先
			<span @click="toSignup" style="text-decoration: underline; cursor:pointer; ">创建账号</span></span>
		  <span style="display:block; margin-top: 10px; ">
			* 若您忘记了ICode账号密码，可以
			<a href="https://home.icode.org.cn/forgotPwd" target="_blank" style="color:white; text-decoration: underline;" >点击重置</a></span>
        </div>
        <!-- 登录和报名按钮 -->
        <div class="btn prebtn">
          <img src="../assets/std_enter.png"
            width="200px"
            @click="login('userForm')"/>
        </div>
      </div>
    </div>

	<el-dialog :visible.sync = "confirmInfo">
		<h1 class="dialogTitle">请确认您的活动信息和组别</h1>
		<div class="confirmInfoDialog">
			<el-form :model="userInfo">

				<el-form-item label="姓名" v-if="loginstep == 1">
				<el-input
					placeholder="请输入您的真实姓名"
					v-model.trim="userInfo.firstName"
					style="width: 340px;"
				>
				</el-input>
				</el-form-item>

				<el-form-item v-if="loginstep == 1"
				class="container-form__grade"
				label="年级"
				>
				<el-select
					id = "gradeSelector"
					v-model="userInfo.grade"
					placeholder="请选择您当前的年级"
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

				<el-form-item label="组别" v-if="loginstep == 2">
				<el-select 
					v-model="userInfo.gameId"
					placeholder="请选择您要参加的组别"
					clearable
					style="width: 340px;"
				>
					<el-option
					v-for="game in userGameList"
					:key="game.gameId"
					:label="$t(game.aliasName) + ' ' + $t('年级列表', {start: game.minGrade, end: game.maxGrade})"
					:value="game.gameId"
					></el-option>
				</el-select>
				</el-form-item>

				<el-form-item v-if="loginstep == 2">
					<el-radio-group v-model="userInfo.gameId" class="gameGroup">
						<el-radio-button
						v-for="game in userGameList.filter(g => g.minGrade <= userInfo.grade && g.maxGrade >= userInfo.grade)"
							:key="game.gameId"
							:label="game.gameId"
							:value="game.gameId"
						>
						<div class="groupOption">
						
						<img v-if="game.gameId % 100 == 1" src="@/components/contest/assets/blockly_mode_01.png" style="width: 120px;"/>
						<img v-else-if="game.gameId % 100 < 10" src="@/components/contest/assets/blockly_mode_02.png" style="width: 120px;"/>
						<img v-else-if="game.gameId % 100 == 11" src="@/components/contest/assets/python_mode_11.png" style="width: 120px;"/>
						<img v-else-if="game.gameId % 100 < 20" src="@/components/contest/assets/python_mode_12.png" style="width: 120px;"/>
						<img v-else-if="game.gameId % 100 < 30" src="@/components/contest/assets/cpp_mode_21.jpg" style="width: 120px;"/>
						
						<label>{{ game.aliasName }}</label>
						</div>
						</el-radio-button>
					</el-radio-group>
				</el-form-item>

				<el-form-item label="地区（输入关键字快速搜索）" prop="areaId" v-if="loginstep == 1">
					<el-cascader
						:options="regionData"
						style="width: 340px;"
						v-model="userInfo.areaList"
						filterable
						@change="updateUserAreaId"
					>
					</el-cascader>
				</el-form-item>

				<el-form-item v-if="loginstep == 1"
				class="container-form__schoolName"
				label="学校/机构名"
				>
					<el-autocomplete
						v-model="userInfo.schoolName"
						:fetch-suggestions="querySearchAsync"
						placeholder="请输入学校关键字搜索"
						value-key="schoolCnName"
						@select="changeSchool"
						clearable
						style="width: 340px;">
					</el-autocomplete>
				</el-form-item>

				<el-form-item label="指导教师（可选）" v-if="loginstep == 2">
					<el-input
						placeholder="填写指导教师的姓名"
						v-model.trim="userInfo.teacherName"
						style="width: 340px;"
					>
					</el-input>
				</el-form-item>

				<el-form-item label="指导教师手机（可选）" v-if="loginstep == 2">
				<el-input
					placeholder="填写指导教师的手机号"
					v-model.trim="userInfo.teacherMobile"
					style="width: 340px;"
				>
				</el-input>
				</el-form-item>
			</el-form>

			<el-button v-if="loginstep > 1" type="primary" @click="loginstep -= 1" plain>上一步</el-button>
			<el-button v-if="loginstep < 2" type="primary" @click="nextLoginStep()" plain>下一步</el-button>
			<el-button v-if="loginstep == 2" type="primary" @click="submitMethod()">信息已确认，立即报名</el-button>
		</div>
	</el-dialog>

	<el-dialog
		title=""
		:visible.sync="noUserVisible"
		width="30%">
		<h1 class="dialogTitle">您输入的ICode账号或者密码不正确</h1>
		<h3 style="font-size:20px; line-height:28px; color:white; font-weight: normal;">请核对您输入的账号或手机号和密码是否正确。<br />若您还没有ICode账号，请先创建。</h3>
		<el-button type="primary" @click="toSignup">创建账号</el-button>
	</el-dialog>
  </div>
    
</template>
<script>
import md5 from "js-md5";
import Common from "../../../utils/common";

import {
  regionData,
} from "element-china-area-data";

export default {
	props: {
		eventInfo: Object,
	},
	data() {
		return {
			// 活动设置
			autoReg: this.eventInfo.registerOpen,
			// 活动列表
			eventGames: this.eventInfo.eventGames,
			channel: this.eventInfo.channel,
			eventCode: this.eventInfo.eventCode,

			// 账号限制
			needVip: this.eventInfo.config.needVip,
			orgIds: this.eventInfo.config.orgIds || [],
			confirmInfo: false,
			gradeList: Common.gradeList(),
			userInfo: {
				grade: "",
				schoolName: "",
				password: "",
				firstName: "",
				userId: "",
				mobile: "",
				userAccount: "",
				gameId: "",
				isVip: 0,
				orgId: 0,
				areaList: ["11", "1101", "110101"],
				areaId: Number,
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
			regionData,
			selectedOptions: [

			],
			loginstep: 1,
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
		updateUserAreaId() {
			let areaList = this.userInfo.areaList;
			if(areaList.length > 0){
				this.userInfo.areaId = areaList[areaList.length - 1];
			}
		},

		// 按输入的关键词搜索学校
		querySearchAsync(schoolName, cb) {

			this.$http.getAxios("/mobile/querySchoolMsg", {
				method: "get",
				params: {
					areaId: this.userInfo.areaId,
					schoolName: schoolName,
				}
			}).then((res) => {
				var data = res.data;
				if(data.code == "0") {
					var schools = data.data;
					if(schools == null) {
						cb([]);
						return;
					}
					cb(schools);
				} else {
					cb([]);
				}
			});
		},
		// 学校名字替换
		changeSchool(e) {
			this.userInfo.schoolName = e.schoolCnName;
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
				if(res.data.code == "0") {
					Object.assign(this.userInfo, res.data.data);

					this.userInfo.firstName = res.data.data.firstName;
					this.userInfo.areaId = res.data.data.areaId || res.data.data.schoolAreaId;
					let areaId = this.userInfo.areaId;

					this.userInfo.areaList = [
						Math.floor(areaId/10000).toString(), 
						Math.floor(areaId/100).toString(), 
						areaId.toString()
					];

					let game =  this.eventGames.filter(g => 
						g.mode == this.userInfo.gameMode && (g.minGrade <= this.userInfo.grade && g.maxGrade >= this.userInfo.grade)
					);

					if(game.length > 0) {
						this.userInfo.gameId = game[0].gameId;
					}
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
		// 登录方法
		loginBehavior(userForm) {
			this.$refs[userForm].validate((valid) => {
				if(valid) {
					this.loading = true;
					try {
						this.$http.getAxios("/user/channel/userLogin", {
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
									title: this.$t("Login_Successfuly"),
									message: "即将进入活动页面",
								});
								this.getUserInfo()
							} else if(_res.code == "120") {
								this.loading = false;
								this.$notify({
									type: "success",
									title: this.$t("Login_Successfuly"),
									message: "请确认您的活动信息",
								});
								if(this.autoReg) {
									this.getExistInfo();
									setTimeout(() => {
										if(this.orgIds.length > 0 && this.orgIds.indexOf(this.userInfo.orgId) == -1) {
											this.$notify({
												type: "error",
												title: "您不能参加活动",
												message: "您所在的机构不能参加该活动，请联系机构管理员或活动组织方。",
											});
											return;
										}
										if(this.needVip) {
											if(this.userInfo.isVip == 0) {
												this.$notify({
													type: "error",
													title: "VIP专场限定",
													message: "本场活动为VIP专场，VIP会员可以参加，你可以参加后续的场次",
												});
												return;
											}
										}
										this.confirmInfo = true;
										this.loginstep = 1;
									}, 500);
								}
								// 用户名错误 = 用户未注册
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
									message: "本场活动为会员专场，仅限会员报名参加。",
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
		nextLoginStep() {
			if(this.userInfo.firstName == "" || this.userInfo.grade.toString() == "" || this.userInfo.schoolName == "") 
			{
				this.$message.error("请完整输入报名信息");
				return;
			}
			this.loginstep += 1;
		},

		submitMethod(type) {
			if(this.userInfo.firstName == "" || this.userInfo.grade.toString() == "" || this.userInfo.schoolName == "" || this.userInfo.gameId == "") 
			{
				this.$message.error("请完整输入报名信息");
				return;
			}
			if(this.userInfo.areaList.length > 0) {
				this.userInfo.areaId = this.userInfo.areaList[this.userInfo.areaList.length - 1]
			}
			this.$http.getAxios("/event/userSignUp", { 
					method: "post",
					data: {
						firstName: this.userInfo.firstName,
						grade: this.userInfo.grade,
						gameId: this.userInfo.gameId,
						schoolCnName: this.userInfo.schoolName,
						eventCode: this.eventInfo.eventCode,

            			// extraInfo: extraInfoMsg, 
						areaId: this.userInfo.areaId,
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
						message: "该账号已报过名了，请直接登录账号，进入活动页面。",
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
						eventCode: this.eventCode, // 预选活动
						competeType: 0, 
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
						this.loginstep = 1;
					} else if(res.code == "0") {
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
.login2025 {
	* {
		margin: 0px;
		padding: 0px;
	}

	.el-dialog {
		margin: auto;
		width: 50%;
		@media (max-width: 800px) {
			width: 400px;
		}
		background-color: rgb(45, 59, 136);
		display: flex;
		justify-content: center;
		border-radius: 25px;
		border:3px solid white;
		box-shadow: 0px 0px 4px 4px rgba(59, 232, 255,0.3);
		
		.dialogTitle {
			margin-top:25px;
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

			.gameGroup {
				display: flex;
				flex-wrap: wrap;
				flex-direction: row;
				justify-content: center;
				align-items: center;

				.el-radio-button {
					margin-right: 5px;
					margin-bottom: 5px;
					filter: grayscale(100%);
					zoom: 0.8;
				}

				.is-active {
					filter: grayscale(0%);
					zoom: 1;
				}

				.groupOption {
					display: flex;
					flex-direction: column;
					align-items: center;
				}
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
// src/components/contest/2026/login.vue