const path = require("node:path");

module.exports = {
  publicPath: "/",
  outputDir: "dist",
  productionSourceMap: true,
  devServer: {
    // The recovered client derives its API origin from window.location.origin
    // (src/utils/domain.js: getOriginUrl("c","service")), so serving the app on
    // 127.0.0.1 makes it call the local backend on the same origin.
    host: "127.0.0.1",
    port: 8081,
    proxy: {},
  },
  configureWebpack: {
    resolve: { alias: { "@": path.resolve(__dirname, "src") } },
    devtool: "source-map",
  },
  css: { loaderOptions: { scss: { sassOptions: { silenceDeprecations: ["legacy-js-api"] } } } },
};
