<template>
  <div class="pre2026">
    <img class="Title" src="./assets/title2026.png" />

    <a class="btn" @click="toLogin()">
      {{ $t("login") }}
    </a>
  </div>
</template>

<script>
export default {
  data() {
    return {
      // TODO
    };
  },
  methods: {
    toLogin(val) {
      this.$router.push({
        path: "/2026_global/login",
      });
    },
  },
};
</script>

<style lang="scss">
.pre2026 {
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  min-height: calc(100vh - 200px);
  background: url("../assets/h4-background-img-1.png") center / cover no-repeat;
  color: #fff;

  .Title {
    width: 70%;
    margin: 10vh;
  }

  .btn {
    background-color: #17b7fe;
    vertical-align: middle;
    width: auto;
    font-weight: 100;

    transition-duration: 0.15s;
    padding: 16px 72px;
    font-size: 32px;
    cursor: pointer;

    &:hover {
      background-color: #40c4ff;
    }
  }

}
</style>



// WEBPACK FOOTER //
// src/components/contest/2026_global/compete-Pre.vue