const { guardModule, loadWorkbench, syncTabBar } = require("../../utils/mobile");

const STAGE_LABELS = { lead: "潜在线索", qualified: "已确认需求", cooperating: "合作中", inactive: "暂不跟进" };

Page({
  data: { loading: true, customers: [], customerCount: 0, dueCount: 0 },
  onShow() {
    if (!guardModule("crm")) return;
    syncTabBar(this, "crm");
    this.load();
  },
  async load() {
    this.setData({ loading: true });
    try {
      const workspace = await loadWorkbench(true);
      this.setData({
        customerCount: workspace.summaries.crm.customerCount || 0,
        dueCount: workspace.summaries.crm.dueFollowUpCount || 0,
        customers: (workspace.recentCustomers || []).map((item) => ({ ...item, avatar: item.name.slice(0, 1), stageLabel: STAGE_LABELS[item.stage] || item.stage, followUpLabel: formatDate(item.nextFollowUpAt) })),
      });
    } catch (error) {
      if (error.statusCode === 401) return wx.reLaunch({ url: "/pages/index/index" });
      wx.showToast({ title: error.message || "客户数据加载失败", icon: "none" });
    } finally { this.setData({ loading: false }); }
  },
});

function formatDate(value) {
  if (!value) return "未安排";
  const date = new Date(value);
  return `${date.getMonth() + 1}月${date.getDate()}日`;
}
