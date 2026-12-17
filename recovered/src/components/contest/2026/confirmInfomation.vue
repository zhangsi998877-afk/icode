<template>
    <div class="confirmInfoDialog">
        <el-dialog :visible.sync="eventUser.editVisible">
            <h1 class="dialogTitle" v-if="eventUser.status == 1">请确认您的活动信息和组别</h1>
            <h1 class="dialogTitle" v-if="eventUser.status != 1">您的活动信息</h1>
            <el-form :model="eventUser">

                <el-form-item label="姓名">
                <el-input
                    placeholder="请输入您的真实姓名"
                    v-model.trim="eventUser.userName"
                    style="width: 340px;"
                    :readonly ="eventUser.status != 1"
                >
                </el-input>
                </el-form-item>

                <el-form-item
                class="container-form__grade"
                label="年级"
                >
                <el-select
                    id = "gradeSelector"
                    v-model="eventUser.userGrade"
                    placeholder="请选择您当前的年级"
                    clearable
                    style="width: 340px;"
                    @change="eventUser.gameId = ''"
                    :disabled ="eventUser.status != 1"
                >
                    <el-option
                    v-for="item in gradeList"
                    :key="item.id"
                    :label="item.name"
                    :value="item.id"
                    ></el-option>
                </el-select>
                </el-form-item>

                <el-form-item label="组别">
                <el-select 
                    v-model="eventUser.gameId"
                    placeholder="请选择您要参加的组别"
                    clearable
                    style="width: 340px;"
                    :disabled ="eventUser.status != 1"
                >
                    <el-option
                    v-for="game in userGameList"
                    :key="game.gameId"
                    :label="$t(game.aliasName) + ' ' + $t('年级列表', {start: game.minGrade, end: game.maxGrade})"
                    :value="game.gameId"
                    ></el-option>
                </el-select>
                </el-form-item>

                <el-form-item>
                    <el-radio-group v-model="eventUser.gameId" class="gameGroup">
                        <el-radio-button
                            v-for="game in userGameList.filter(g => g.minGrade <= eventUser.userGrade && g.maxGrade >= eventUser.userGrade)"
                                :key="game.gameId"
                                :label="game.gameId"
                                :value="game.gameId"
                                :disabled ="eventUser.status != 1"
                            >
                        <div class="groupOption">
                            <img v-if="game.gameId % 100 == 1" src="@/components/contest/assets/blockly_mode_01.png" style="width: 120px;"/>
                            <img v-else-if="game.gameId % 100 < 10" src="@/components/contest/assets/blockly_mode_02.png" style="width: 120px;"/>
                            <img v-else-if="game.gameId % 100 == 11" src="@/components/contest/assets/python_mode_11.png" style="width: 120px;"/>
                            <img v-else-if="game.gameId % 100 < 20"  src="@/components/contest/assets/python_mode_12.png" style="width: 120px;"/>
                            <img v-else-if="game.gameId % 100 < 30"  src="@/components/contest/assets/cpp_mode_21.jpg" style="width: 120px;"/>
                            
                            <label>{{ game.aliasName }}</label>
                        </div>
                        </el-radio-button>
                    </el-radio-group>
                </el-form-item>

                <el-form-item label="地区（输入关键字快速搜索）" prop="areaId">
                    <el-cascader
                        :options="regionData"
                        style="width: 340px;"
                        v-model="eventUser.areaList"
                        filterable
                        @change="updateUserAreaId"
                        :disabled="eventUser.status != 1"
                    >
                    </el-cascader>
                </el-form-item>

                <el-form-item
                class="container-form__schoolName"
                label="学校/机构名"
                >
                    <el-autocomplete
                        v-model="eventUser.schoolName"
                        :fetch-suggestions="querySearchAsync"
                        placeholder="请输入学校关键字搜索"
                        value-key="schoolCnName"
                        @select="changeSchool"
                        clearable
                        :disabled="eventUser.status != 1"
                        style="width: 340px;">
                    </el-autocomplete>
                </el-form-item>

                <el-form-item label="指导教师（可选）">
                    <el-input
                        placeholder="填写指导教师的姓名"
                        v-model.trim="eventUser.teacherName"
                        style="width: 340px;"
                        :readonly="eventUser.status != 1"
                    >
                    </el-input>
                </el-form-item>

                <el-form-item label="指导教师手机（可选）">
                <el-input
                    placeholder="填写指导教师的手机号"
                    v-model.trim="eventUser.teacherMobile"
                    style="width: 340px;"
                    :readonly="eventUser.status != 1"
                >
                </el-input>
                </el-form-item>
            </el-form>

            <p v-if="eventUser.editVisible && eventUser.status == 1" style="color: red; font-size: large;">注意：再次确认后信息将锁定无法修改。</p>
            <el-button v-if="eventUser.status != 2" type="primary" @click="submitMethod()">我已确认所有信息</el-button>
        </el-dialog>
    </div>
        
</template>

<script>
import Common from "@/utils/common";

import {
  regionData,
} from "element-china-area-data";


export default {
    props: ["eventUser", "eventInfo"],
    data() {
        return {
            loginstep: 1,

			// 活动列表
			eventGames: this.eventInfo.eventGames,
			channel: this.eventInfo.channel,
			eventCode: this.eventInfo.eventCode,

			gradeList: Common.gradeList(),
			regionData,
        };
    },
	computed: {
		// 计算属性：根据年级获取可选组别
		userGameList: {
			get() {
				let games = [];
				let userGrade = this.eventUser.userGrade;
				this.eventGames.forEach(function(element) {
					if(userGrade >= element.minGrade && userGrade <= element.maxGrade) {
						games.push(element);
					}
				});
				return games;
			}
		}
	},
    methods: {

        cancelHandler() {
        this.$emit("onCancel");
        },
        confirmHandler() {
        this.$emit("onConfirm", this.password);
        },
        reInputHandler() {
        this.$emit("onReInput");
        },

        setCancel() {
            this.$parent.ConfirmInfomationShow = false;
        },

        nextLoginStep() {
            if(this.eventUser.userName == "" || String(this.eventUser.userGrade) == "" || this.eventUser.schoolName == "") 
            {
                this.$message.error("请完整输入报名信息");
                return;
            }
            this.loginstep += 1;
        },
        updateUserAreaId() {
            let areaList = this.eventUser.areaList;
            if(areaList.length > 0){
                this.eventUser.areaId = areaList[areaList.length - 1];
            }
        },
        // 按输入的关键词搜索学校
        querySearchAsync(schoolName, cb) {

            this.$http.getAxios("/mobile/querySchoolMsg", {
                method: "get",
                params: {
                    areaId: this.eventUser.areaId,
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
            this.eventUser.schoolName = e.schoolCnName;
        },

        submitMethod(type) {
            if(this.eventUser.userName == "" || this.eventUser.userGrade.toString() == "" || this.eventUser.schoolName == "" || this.eventUser.gameId == "") 
            {
                this.$message.error("请完整输入报名信息");
                return;
            }
            if(this.eventUser.areaList.length > 0) {
                this.eventUser.areaId = this.eventUser.areaList[this.eventUser.areaList.length - 1]
            }
            this.$http.getAxios("/event/updateEventUser", { 
                    method: "post",
                    data: {
                        id: this.eventUser.id,
                        eventId: this.eventUser.eventId,
                        userName: this.eventUser.userName,
                        userGrade: this.eventUser.userGrade,
                        gameId: this.eventUser.gameId,
                        schoolName: this.eventUser.schoolName,

                        // extraInfo: extraInfoMsg, 
                        areaId: this.eventUser.areaId,
                        teacherName: this.eventUser.teacherName,
                        teacherMobile: this.eventUser.teacherMobile, 
                    },
                    
            }).then((res) => {
                const _res = res.data;
                if(_res.code == "0") {
                    this.$notify.success({
                        title: "成功",
                        message: "修改成功，请重新登录！",
                    });
                    setTimeout(() => {
                        this.$router.push({
                            path: "/" + this.channel + "/login"
                        });
                    }, 500);
                } else {
                    this.$notify.error({
                        title: this.$t("Error"),
                        message: "修改失败!" + "错误信息：" + _res.msg,
                    });
                }
            });
        },
    },

    mounted() {
    }
};
</script>

<style lang="scss">
.confirmInfoDialog {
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
}
</style>


// WEBPACK FOOTER //
// src/components/contest/2026/confirmInfomation.vue