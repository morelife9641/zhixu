const { buildTabs } = require("../utils/mobile");

Component({
  data: { activeId: "home", tabs: buildTabs(wx.getStorageSync("flowhub_modules") || []) },
  methods: {
    switchTab(event) {
      const tab = this.data.tabs.find((item) => item.id === event.currentTarget.dataset.id);
      if (!tab || tab.id === this.data.activeId) return;
      wx.switchTab({ url: tab.path });
    },
  },
});
