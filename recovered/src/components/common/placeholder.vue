<template>
  <div class="placeholder-left">
    <div class="placeholder-index" style="min-height: auto;">

    <div class="placeholder-title">
      <!-- 比赛主数据 -->
      <img v-if="eventInfo.keyView" class="logo" :src="eventInfo.keyView"/>

      <!-- 活动主标题 -->
      <h1 v-for="title in eventInfo.eventTitle.split('\n')" :key="title">{{ $t(title) }}</h1>

      <!-- 活动副标题 -->
      <h2 v-for="title in eventInfo.subTitle.split('\n')" :key="title">{{ $t(title) }}</h2>
      
    </div>

    <div class="support">
      <div class="center">
        <div v-for="(item, index) in eventInfo.orgList" :key="index" class="left">
          <div v-for="(v, k) in item" :key="k" class="left">
            <span><b>{{ $t(k) }}</b>：</span>
            <div class="column">
              <span v-for="(j, i) in v" :key="i">{{ $t(j) }}</span>
            </div>
          </div>
        </div>
      </div>

      <!-- 联系人二维码 -->
      <div v-if="eventInfo.qrcode" class="qrcode">
        <img :src="getQrcodeUrl(eventInfo.qrcode)" />
        <p>{{ $t("Event_Contact") }}</p>
      </div>
    </div>
  </div>
  </div>
</template>

<script>
import { getQrcodeUrl } from '@/components/contest/template/event';

export default {
  props: ["eventInfo"],
  data() {
    return {
      getQrcodeUrl: getQrcodeUrl,
    }
  }
}
</script>

<style lang="scss">
.placeholder-left {
  display: flex;
}
.placeholder-index {
    width: 100%;
    box-sizing: border-box;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    min-height: calc(100vh - 65px);

    color: #fff;

    .placeholder-title {
        text-align: center;

        .logo {
          max-width: 80%;
          max-height: 40vh;
        }

        h1 {
            color: #fff;
            font-size: 2em;
            letter-spacing: 0.2rem;
            text-shadow: none;
            text-wrap: pretty;
        }

        h2 {
            color: #fff;
            font-size: 1.6em;
            letter-spacing: 0.1rem;
            font-weight: lighter;
            text-shadow: none;
            text-wrap: pretty;
        }

    }

    .mainbtn {
        margin-top: 1rem;
        margin-bottom: 1rem;
    }

    .btn-underline {
        button {
            border: none;
            border-bottom: 1px solid;
            margin: 0.5em 0.6em;
            padding: 1em 1.2em;
        }
    }

    .orgList {
        padding-top: 2rem;
        padding-bottom: 3rem;
        padding-right: 2rem;
        box-sizing: border-box;
        color: #fff;
        text-shadow: 0px 2px 5px #333;

        ul {
            list-style-type: none;

            li {
                font-size: 1em;
                letter-spacing: 0.1em;
                line-height: 2em;
                text-shadow: none;
            }
        }
    }

    .support {
        margin-top: 1em;
        display: flex;
        flex-direction: row;
        justify-content: center;

        .center {
            display: flex;
            flex-direction: column;
            justify-content: center;

            .left {
                display: flex;
                flex-direction: row;
                justify-self: start;

                span {
                    font-size: 1em;
                    text-align: left;
                    line-height: 2em;
                    color: white;
                    letter-spacing: 0.1em;
                    margin: 0;
                }

                .column {
                    display: flex;
                    flex-direction: column;
                }
            }
        }

        .qrcode {
            margin-top: 2.5rem;
            margin-left: 80px;
            width: 120px;
            text-align: center;

            img {
                width: 100%;
                border-radius: 6px;
            }

            p {
                color: #fff;
                margin-top: 0.2rem;
                font-size: 0.8rem;
            }
        }
    }


    @media (max-width: 500px) {

        .placeholder-title {
            .logo {
                max-width: 100%;
            }

            h1 {
                font-size: 5vw;
            }

            h2 {
                font-size: 4.5vw;
            }

        }

        .btnlist {
            margin: 1em 1em;
        }

        .orgList {
            padding-top: 0.5rem;
            padding-bottom: 3rem;
            padding-right: 2rem;
            box-sizing: border-box;
            color: #fff;
            text-shadow: 0px 2px 5px #333;

            ul {
                list-style-type: none;

                li {
                    font-size: 0.8em;
                    letter-spacing: 0.2em;
                    line-height: 1.5em;
                    text-shadow: none;
                    // white-space: pre;
                }
            }
        }

        .support {
            margin-top: 2vw;
            display: flex;
            flex-direction: row;
            justify-content: center;

            .center {

                .left {

                    span {
                        font-size: 3vw;
                        line-height: 5vw;
                        letter-spacing: 0.3vw;
                    }

                }
            }
        }

        // button {
        //     border: 1px solid;
        //     font-size: 0.8em;
        //     line-height: 1;
        //     margin: 0.4em;
        //     padding: 0.8em 1.2em;
        // }
    }
}
</style>


// WEBPACK FOOTER //
// src/components/common/placeholder.vue