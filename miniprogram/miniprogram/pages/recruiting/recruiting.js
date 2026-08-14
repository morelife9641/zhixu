const { guardModule, loadWorkbench, syncTabBar } = require("../../utils/mobile");
const STAGE_LABELS = { new: "新简历", screening: "筛选中", interview: "面试中", offer: "Offer", hired: "已入职", rejected: "不合适" };

Page({
  data: { loading: true, summary: {}, interviews: [], candidates: [] },
  onShow() {
    if (!guardModule("recruiting")) return;
    syncTabBar(this, "recruiting");
    this.load();
  },
  async load() {
    this.setData({ loading: true });
    try {
      const workspace = await loadWorkbench(true);
      this.setData({
        summary: workspace.summaries.recruiting || {},
        interviews: (workspace.todayInterviews || []).map((item) => ({ ...item, timeLabel: formatTime(item.scheduledAt) })),
        candidates: (workspace.recentCandidates || []).map((item) => ({ ...item, avatar: item.name.slice(0, 1), stageLabel: STAGE_LABELS[item.stage] || item.stage })),
      });
    } catch (error) {
      if (error.statusCode === 401) return wx.reLaunch({ url: "/pages/index/index" });
      wx.showToast({ title: error.message || "招聘数据加载失败", icon: "none" });
    } finally { this.setData({ loading: false }); }
  },
});

function formatTime(value) {
  const date = new Date(value);
  return `${String(date.getHours()).padStart(2, "0")}:${String(date.getMinutes()).padStart(2, "0")}`;
}
