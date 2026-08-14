const { loadWorkbench, syncTabBar } = require("../../utils/mobile");

Page({
  data: { loading: true, workspace: null, moduleCards: [] },
  onShow() { this.load(); },
  async load() {
    if (!wx.getStorageSync("flowhub_token")) return wx.reLaunch({ url: "/pages/index/index" });
    this.setData({ loading: true });
    try {
      const workspace = await loadWorkbench(true);
      const summaries = workspace.summaries || {};
      const moduleCards = (workspace.enabledModuleIds || []).map((id) => {
        if (id === "inventory") return { id, title: "库存管理", description: "商品、出入库与销售", icon: "shop", path: "/pages/inventory/inventory", primary: summaries.inventory?.lowStockCount || 0, primaryLabel: "低库存", secondary: summaries.inventory?.productCount || 0, secondaryLabel: "商品" };
        if (id === "crm") return { id, title: "客户管理", description: "客户、跟进与销售单", icon: "usergroup", path: "/pages/crm/crm", primary: summaries.crm?.dueFollowUpCount || 0, primaryLabel: "待跟进", secondary: summaries.crm?.customerCount || 0, secondaryLabel: "客户" };
        if (id === "recruiting") return { id, title: "招聘管理", description: "职位、简历与面试", icon: "user-search", path: "/pages/recruiting/recruiting", primary: summaries.recruiting?.todayInterviewCount || 0, primaryLabel: "今日面试", secondary: summaries.recruiting?.candidateCount || 0, secondaryLabel: "候选人" };
        return null;
      }).filter(Boolean);
      this.setData({
        workspace: {
          ...workspace,
          userAvatar: (workspace.currentUser.name || workspace.currentUser.phone || "我").slice(0, 1),
          todayInterviews: (workspace.todayInterviews || []).map((item) => ({ ...item, displayTime: formatTime(item.scheduledAt) })),
        },
        moduleCards,
      });
      syncTabBar(this, "home");
    } catch (error) {
      if (error.statusCode === 401) return wx.reLaunch({ url: "/pages/index/index" });
      wx.showToast({ title: error.message || "控制台加载失败", icon: "none" });
    } finally { this.setData({ loading: false }); }
  },
  openModule(event) { wx.switchTab({ url: event.currentTarget.dataset.path }); },
});

function formatTime(value) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "待定";
  return `${String(date.getHours()).padStart(2, "0")}:${String(date.getMinutes()).padStart(2, "0")}`;
}
