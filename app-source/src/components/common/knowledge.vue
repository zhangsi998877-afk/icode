<template>
  <div class="userIndex-left">
    <div class="slogan">
      <h2 v-html="eventInfo.eventTitle"></h2>
    </div>
    <div class="rankRangeTwo">
      <div
        v-for="game in eventInfo.eventGames"
        :key="game.gameId"
      >
        <el-button
          :class="{ active: selectGameId == game.gameId }"
          type="text"
          @click="showKnowledge(game)"
          >{{ game.aliasName }}
        </el-button>
      </div>
    </div>
    <div class="board">
      <el-table :data="knowledgeData[knowledgeIndex]" class="tableCss">
        <el-table-column prop="knowledge" label="知识点"></el-table-column>
        <el-table-column prop="level_1" label="一级"> </el-table-column>
        <el-table-column prop="level_2" label="二级"> </el-table-column>
        <el-table-column prop="level_3" label="三级"> </el-table-column>
        <el-table-column prop="level_4" label="四级"> </el-table-column>
        <el-table-column prop="level_5" label="五级"> </el-table-column>
      </el-table>
    </div>
  </div>
</template>

<script>
import "@/components/contest/assets/css/template.scss";

export default {
  props: ["eventInfo", "gameInfo"],
  data() {
    return {
      selectGameId: 0,
      knowledgeIndex: 0,
      knowledgeData: [
        [
          {
            knowledge: "基本操作",
            level_1: "基本运动指令",
            level_2: "基本运动指令",
          },
          {
            knowledge: "重复执行",
            level_1: "简单重复执行\n简单路线规划",
            level_2: "复杂重复规划",
            level_3: "重复执行应用\n简单嵌套重复",
            level_4: "简单嵌套重复\n复杂嵌套重复",
            level_5: "嵌套重复\n嵌套综合应用",
          },
          {
            knowledge: "变量",
            level_1: "变量基础\n重复与变量",
            level_2: "重复与变量\n多变量的应用\n变量的计算",
            level_3: "重复与变量\n变量的计算",
            level_4: "重复与变量\n变量的计算",
            level_5: "重复与变量\n变量的计算",
          },
          {
            knowledge: "条件语句",
            level_3: "如果积木入门\n双分支条件入门\n逻辑运算积木",
            level_4: "复杂条件应用\n逻辑运算积木",
            level_5: "条件语句综合应用",
          },
        ],
        [
          {
            knowledge: "基本操作",
            level_1: "基本运动指令",
            level_2: "基本运动指令",
          },
          {
            knowledge: "重复执行",
            level_1: "简单重复执行\n简单路线规划",
            level_2: "复杂重复规划",
            level_3: "重复执行应用\n简单嵌套重复",
            level_4: "简单嵌套重复\n复杂嵌套重复",
            level_5: "嵌套重复\n嵌套综合应用",
          },
          {
            knowledge: "变量",
            level_1: "变量基础\n重复与变量",
            level_2: "重复与变量\n多变量的应用\n变量的计算",
            level_3: "重复与变量\n变量的计算",
            level_4: "重复与变量\n变量的计算",
            level_5: "重复与变量\n变量的计算",
          },
          {
            knowledge: "条件语句",
            level_3: "如果积木入门\n双分支条件入门\n逻辑运算积木",
            level_4: "复杂条件应用\n逻辑运算积木",
            level_5: "条件语句综合应用",
          },
          {
            knowledge: "函数",
            level_5: "简单函数\n带参数的函数",
          },
        ],
        [
          {
            knowledge: "基本操作",
            level_1: "基本运动指令",
            level_2: "基本运动指令",
          },
          {
            knowledge: "for循环",
            level_1: "for循环基础\n简单循环规划",
            level_2: "复杂循环规划\n循环中的变量\nrange函数",
            level_3: "复杂循环规划\n循环中的变量",
            level_4: "循环中的变量\n简单嵌套循环\n复杂嵌套循环",
            level_5: "循环中的变量\n简单嵌套循环\n复杂嵌套循环",
          },
          {
            knowledge: "变量",
            level_1: "变量基础\n循环与变量\n多变量的应用",
            level_2: "坐标的应用\n坐标的计算",
            level_3: "坐标的计算",
            level_4: "坐标的应用",
            level_5: "坐标的应用",
          },
          {
            knowledge: "列表",
            level_2: "飞板的应用\n列表的遍历",
            level_3: "坐标与列表遍历的综合应用",
            level_4: "列表的遍历\n列表综合应用",
            level_5: "列表的遍历\n列表综合应用",
          },
          {
            knowledge: "条件语句",
            level_3: "if语句入门\n双分支条件\n逻辑运算符",
            level_4: "if语句综合应用",
            level_5: "if语句综合应用",
          },
          {
            knowledge: "while语句",
            level_4: "while入门\n太阳能板/绿色飞板/绿色能量",
            level_5: "while应用\nwhile语句综合应用",
          },
          {
            knowledge: "函数",
            level_5: "简单函数\n带参数的函数",
          },
        ],
        [
          {
            knowledge: "基本操作",
            level_1: "基本运动指令",
            level_2: "基本运动指令",
          },
          {
            knowledge: "for循环",
            level_1: "for循环基础\n简单循环规划",
            level_2: "复杂循环规划\n循环中的变量\nrange函数",
            level_3: "复杂循环规划\n循环中的变量",
            level_4: "循环中的变量\n简单嵌套循环\n复杂嵌套循环",
            level_5: "循环中的变量\n简单嵌套循环\n复杂嵌套循环",
          },
          {
            knowledge: "变量",
            level_1: "变量基础\n循环与变量\n多变量的应用",
            level_2: "坐标的应用\n坐标的计算",
            level_3: "坐标的计算",
            level_4: "坐标的应用",
            level_5: "坐标的应用",
          },
          {
            knowledge: "列表",
            level_2: "飞板的应用\n列表的遍历",
            level_3: "坐标与列表遍历的综合应用",
            level_4: "列表的遍历\n列表综合应用",
            level_5: "列表的遍历\n列表综合应用",
          },
          {
            knowledge: "条件语句",
            level_3: "if语句入门\n双分支条件\n逻辑运算符",
            level_4: "if语句综合应用",
            level_5: "if语句综合应用",
          },
          {
            knowledge: "while语句",
            level_4: "while入门\n太阳能板/绿色飞板/绿色能量\nwhile语句综合应用",
            level_5: "while应用\nwhile语句综合应用",
          },
          {
            knowledge: "函数",
            level_5: "简单函数\n带参数的函数\n递归函数",
          },
        ],
      ],

      indexMap: {
        图形化初级组: 0,
        图形化高级组: 1,
        Python初级组: 2,
        Python高级组: 3,

        图形化小学组: 1,
        图形化初中组: 1,
        Python小学组: 2,
        Python中学组: 3,
        Python初中组: 3,
        Python高中组: 3,
      },
    };
  },
  methods: {
    showKnowledge(game) {
      this.selectGameId = game.gameId;
      if (this.indexMap[game.aliasName] == undefined) {
        this.knowledgeIndex = game.gameMode == 0 ? 1 : 3;
      } else {
        this.knowledgeIndex = this.indexMap[game.aliasName];
      }
    },
  },
  mounted() {
    this.selectGameId = this.gameInfo.gameId;
  },
};
</script>


// WEBPACK FOOTER //
// src/components/common/knowledge.vue