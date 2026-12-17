<template>
    <div class="Rankboard2026">

        <section class="title">
            <img src="./assets/title2026.png" alt="ICode Gloabl Hackthon" style="width:50%"/>
        </section>
        
        <div class="contentBox">
            <section class="group">
                <span v-for="(item, index) in personalListTable"
                    :key="index"
                    :class="{active: groupIndex==index+1}"
                    @click="getGroupData(item.gameId, item.gameId), (groupIndex = index + 1)"
                    >{{ $t(item.aliasName) }}
                </span>
            </section>

            <div
                class="tableLoadingWrapper"
                v-loading="loading"
                element-loading-text="Loading..."
                element-loading-spinner="el-icon-loading"
                element-loading-background="rgba(0, 0, 0, 0.4)"
            >

            <el-table class="tableCss desktop-table" :data="dataTable">
                <template slot="empty">
                    <el-empty :image-size="100" description="No data avaiable..."></el-empty>
                </template>

                <el-table-column align="center" prop="rank"         min-width="48"  :label='this.$t("Rank")'></el-table-column>
                <el-table-column align="center" prop="firstName"    min-width="120" :label='this.$t("Name")'></el-table-column>
                <el-table-column align="center" prop="schoolCnName" min-width="180" :label='this.$t("School")'></el-table-column>
                <el-table-column align="center" prop="totalScore"   min-width="64"  :label='this.$t("Score")'></el-table-column>
            </el-table>

            <el-pagination class="pagination-container" layout="prev, pager, next"
                @current-change="handleCurrentChange"
                :current-page.sync="pageStart"
                :page-size="pageSize"
                :total="totalNum"
                :hide-on-single-page = 'true'
            ></el-pagination>
        </div>
        </div>
    </div>
</template>
  
<script>

  
// GameId_Page
let gameIdPage = {}; 
  
export default {
    props: {
      eventInfo: Object,
    },
    data() {
      return {
 
        /////// 排行榜 ////////
        loading: false,
        dataTable: [],
        personalListTable: [],
        /**
         * 排行榜索引
         * 学校榜为 “1”，从左至右递增
         * 点击按钮触发对应的func，并切换 rank_index 值
         * 可用于对应的细分组别按钮的取值
         */
        rank_index: 2,
        /**
         * 细分组别
         * 初级组、中级组、高级组
         * 下面数值为edition值
         * 定义的默认值-【0】
         * 初级组-【1】
         * 中级组-【3】
         * 高级组-【2】
         * 这个值等同于 edition 的值
         */
        groupIndex: 1,
  
        // gameId区分渠道用户； edition区分组别
        // 若排行榜和进入比赛功能在同一页面，需新增gameuserId来进行区分此两个功能
        edition: "",
        gameId: "",
  
        // pagination
        pageStart: 1,
        pageSize: 10,
        totalNum: 100,
  
        schoolPageStart: 1,
        schoolMaxPages: 10,
  
        personalPageStart: 1,
        personalMaxPages: 10,
  
        eventCode: this.eventInfo ? this.eventInfo.eventCode : "251014",
      };
    },
  
    methods: {
  
        /**
         * 排行榜配置放在这里
         * schoolRankboard：true    显示学校排行榜
         * personalRankboard：true  显示个人排行榜
         * schoolMaxPages：10       显示学校排行榜页数，总数 = 页数 * 10
         * personalMaxPages：10     显示个人排行榜页数，总数 = 页数 * 10
         */
        getEventCodeConfig(){
            return {schoolRankboard:false, personalRankboard:true, schoolMaxPages:10, personalMaxPages: 100};
        },
  
  
      // 处理分页页码上的链接
      handleCurrentChange(page) {
        switch (this.rank_index) {
          case 1: {
            this.pageStart = 1;
            this.schoolRankSearch(page, this.pageSize, this.eventCode);
            break;
          }
  
          case 2: {
            this.pageStart = 1;
            gameIdPage[this.gameId] = page; // 记录页面
  
            this.personalRankSearch(
              page,
              this.pageSize,
              this.edition,
              this.gameId
            );
            break;
          }
        }
        
      },
  
      /**
       * 细分按钮功能
       * 根据排行榜的rank_index值的切换来选择对应的细分按钮
       */
      getGroupData(edition, gameId) {
  
        switch (this.rank_index) {
          case 1: {
            // rank_index = 1, 代表是学校榜 ，不显示细分按钮
            break;
          }
  
          // 若要添加更多其他名称的个人榜细分按钮，
          // 请在这里添加修改case，并且在getGameListHandler()函数的switch中同步添加case
          case 2: {
            switch (this.groupIndex) {
              case 1:
              case 2:
              case 3:
              case 4:
              {
                this.personalRankSearch(gameIdPage[gameId] || 1, this.pageSize, edition, gameId);
                break;
              }
            }
            break;
          }
  
          default: {
            this.$notify.error({
              title: "Error",
              message: "Error：xf-2"
            });
            break;
          }
        }
      },
  
      /**
       * @param pageStart
       * @param pageSize
       * @param edition
       * @param gameId
       */
      personalRankSearch(pageStart, pageSize, edition, gameId) {
        this.rank_index = 2;
        this.loading = true;
  
        let maxRecord = this.personalMaxPages * this.pageSize;
  
        setTimeout(() => {
          try {
            this.$http
                .getAxios("/rank/queryUserLeaderboard", {
                    method: "get",
                    params: {
                        pageStart: pageStart,
                        pageSize: pageSize,
                        gameId: gameId,
                        edition: edition,
                    },
            }).then(res => {
                const _res = res.data;
  
                if (_res.code == "0") {
                    this.dataTable = _res.data;
                    this.pageStart = pageStart;
    
                    this.totalNum = _res.total >= maxRecord ? maxRecord : _res.total;
    
                    this.gameId = gameId;
                    this.edition = edition;
                } else {
                    this.$notify.error({
                    title: "Error",
                    message: "Error Info:" + _res.msg
                    });
                }
  
            });
          } catch (e) {
            this.$notify.error({
              title: "Error",
              message: "Error Info" + res.msg
            });
          }
  
          this.loading = false;
        }, 500);
      },
  
      getGameListHandler(refreshPersonData) {
        try {
            const games = this.eventInfo.eventGames;
            if (games && games.length > 0) {
              this.edition = games[0].gameId;
              this.gameId = games[0].gameId;
              this.personalListTable = games;

              if(refreshPersonData){
                this.personalRankSearch(this.pageStart, this.pageSize, this.edition, this.gameId);
              }
            } else {
              this.$notify.error({
                title: "Error",
                message:
                  "Error Info: Couldn't fetch game list."
              });
            }
        } catch (e) {
          this.$notify.error({
            title: "Error",
            message: "Error Info: Fetch data error."
          });
        }
      },
    },
  
    mounted() {
 
        // 比赛配置
        let config = this.getEventCodeConfig();
        this.schoolMaxPages = config.schoolMaxPages;
        this.personalMaxPages = config.personalMaxPages;
    

        // 仅显示个人排行榜
        this.rank_index = 2;
        this.getGameListHandler(true); // 同时更新个人排行榜
        return;
    }
  };
  </script>
  
<style lang="scss">
.Rankboard2026 {
    width: 90vw;
    height: 89vh;
    background: url("./assets/background.png") center / cover no-repeat;
    padding: 0% 5%;
  
    .title {
        padding: 6vh 2vw 3vh;
        max-width: 1100px;
    }

    .contentBox {
        background: white;
        padding: 25px 10px;
        border-radius: 1vw;
        max-width: 1200px;

        .group {
            display: flex;
            align-items: center;
            justify-content: space-around;
            font-size: 20px;
            margin-bottom: 3vh;  
    
            span {
                color: #1899bb;
                transition: 0.1s ease;
                cursor: pointer;
        
                &:hover {
                    color: #0d2c8e;
                    font-weight: bold;
                }
            }
  
            .active {
                color: blue;
                font-weight: bold;
                text-decoration-line: underline;
            }
        }

  
      .tableLoadingWrapper {
        margin: 0 2vw;
        
        .tableCss {
          color: black;
          border: 1px solid whitesmoke;
          border-radius: 10px;
        }
  
        // 修改board标签中的el-table元素属性
        .el-table {
          thead {
            color: black;
          }
  
          // 分割线条变色
          th.is-leaf {
            border-bottom: 2px solid lightblue;
          }

          td {
            border-bottom: 1px solid lightblue;
          }

          // 边框线条去除颜色
          &--border::after,
          &::before {
            background-color: unset;
          }
  
          // 暂无数据 表现
          &__empty-block {
            background-color: unset;
  
            span {
              color: #0d2c8e;
            }
          }
  
          // 去除hover白底颜色
          &__body tr:hover > td {
            background-color: unset;
          }
        }
  
        .pagination-container {
            text-align: center;
            padding: 10px;

            button {
                background: transparent;

                i.el-icon {
                    font-size: 20px;
    
                    &:hover {
                        color: cyan;
                    }
                }
            }
  
          ul {
            border: none;
  
            li {
              background: transparent !important;
              font-size: 20px;
              border-bottom: none;
              padding: 0 10px;
  
              &:hover {
                color: cyan;
              }
  
              &.active {
                text-decoration: underline;
              }
            }
          }
  
          .el-pagination {
            button:disabled {
              background-color: unset;
            }
          }
        }
      }
    }
  }
  </style>
  


// WEBPACK FOOTER //
// src/components/contest/2026_global/rank.vue