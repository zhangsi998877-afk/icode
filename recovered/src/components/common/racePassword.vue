<template>
  <div class="racePassword">
    <div class="container">
      <h1 class="title"> {{ this.$t('Input Event Code') }}</h1>

      <div class="inputZone" v-show="!isInputPassError">
        <h4> {{ this.$t('To join the event, you need to get the event code from the organizer.') }}</h4>

        <div class="part">
          <el-input
            v-model.trim="password"
            :placeholder="$t('6-digit event code')"
            style="width:70%; margin: 0 15%;"
            clearable
          />
        </div>
      </div>

      <div class="errorZone" v-show="isInputPassError">
        <h4>{{ this.$t('Incorrect event code, Please try again') }}</h4>
      </div>

      <div class="part btnZone">
        <el-button @click="cancelHandler()">{{ this.$t('Cancel') }}</el-button>
        <el-button v-show="!isInputPassError" @click="confirmHandler()" type="success">{{ this.$t('Confirm') }}</el-button>
        <el-button v-show="isInputPassError" @click="reInputHandler()" type="warning">{{ this.$t('Confirm') }}</el-button>
      </div>
    </div>
  </div>
</template>

<script>
export default {
  data() {
    return {
      password: "",
      isInputPassError: false,
    };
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
    setReInput(val) {
      this.isInputPassError = val;
    },
    setCancel() {
      this.password = "";
      this.$parent.RacePasswordShow = false;
      this.isInputPassError = false;
    },
    setPassword(val) {
      this.password = val;
    }
  },
};
</script>

<style lang="scss">
.racePassword {
  position: fixed;
  width: 100%;
  height: 100%;
  z-index: 2333;
  top: 0;
  left: 0;
  background: rgba(0, 0, 0, 0.5);

  .container {
    position: absolute;
    top: 50%;
    left: 50%;
    width: 650px;
    height: 339px;
    background: url("../../assets/images/racePassword_bg.png") center / contain
      no-repeat;
    color: #0ff;
    text-align: center;
    transform: translate(-50%, -50%);

    .title {
      margin: 40px 0 10px 0;
    }

    > .part {
      width: 100%;
    }

    .el-input {
      .el-input__inner {
        background-color: transparent;
        border: 2px solid #0ff;
        color: #fff;
        font-size: 18px;
        font-weight: bold;

        &::placeholder {
          color: #0ff;
          font-size: 16px;
          font-weight: bold;
        }
      }
    }

    .inputZone {
      h4 {
        padding: 10px 0 15px;
      }
    }
    .errorZone {
      h4 {
        padding: 50px 0 40px;
      }
    }

    .btnZone {
      display: flex;
      flex-direction: row;
      align-items: center;
      justify-content: space-evenly;
      margin-top: 30px;

      i {
        width: 165px;
        height: 52px;
        cursor: pointer;
      }
    }

    .btnCancel {
      background: url("../../assets/images/racePassword_cancel.png") center /
        contain no-repeat;
    }
    .btnConfirm {
      background: url("../../assets/images/racePassword_confirm.png") center /
        contain no-repeat;
    }
    .btnReInput {
      background: url("../../assets/images/racePassword_reInput.png") center /
        contain no-repeat;
    }
  }
}
</style>



// WEBPACK FOOTER //
// src/components/common/racePassword.vue