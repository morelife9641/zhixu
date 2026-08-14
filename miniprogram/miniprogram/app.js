App({
  globalData: {
    apiBaseUrl: "http://82.157.81.176",
    authToken: "",
    enabledModuleIds: wx.getStorageSync("flowhub_modules") || [],
    workspace: null,
  },
});
