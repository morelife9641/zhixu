const { request, syncTabBar } = require("../../utils/mobile");

Page({
  data: {
    loading: true,
    team: {},
    currentUser: {},
    currentRoleLabel: "",
    modules: [],
    inventoryEnabled: false,
    members: [],
    permissions: {},
    roleOptions: ["普通成员", "仓库管理员"],
    inviteRoleIndex: 0,
    inviteRoleLabel: "普通成员",
    inviteDialogVisible: false,
    inviteResult: null,
  },
  onShow() { syncTabBar(this, "settings"); this.load(); },
  async load() {
    if (!wx.getStorageSync("flowhub_token")) return wx.reLaunch({ url: "/pages/index/index" });
    this.setData({ loading: true });
    try {
      const result = await request("/api/mobile/settings");
      const enabledModuleIds = (result.modules || []).filter((item) => item.enabled).map((item) => item.id);
      const app = getApp();
      app.globalData.enabledModuleIds = enabledModuleIds;
      wx.setStorageSync("flowhub_modules", enabledModuleIds);
      this.setData({
        ...result,
        modules: (result.modules || []).map((item) => ({ ...item, icon: item.id === "inventory" ? "shop" : item.id === "crm" ? "usergroup" : "user-search" })),
        inventoryEnabled: (result.modules || []).some((item) => item.id === "inventory" && item.enabled),
        currentRoleLabel: roleLabel(result.currentRole),
        teamAvatar: (result.team.name || "企").slice(0, 1),
        userAvatar: (result.currentUser.name || result.currentUser.phone || "我").slice(0, 1),
        members: (result.members || []).map((item) => ({
          ...item,
          displayName: item.name || item.phone || item.email || "未命名成员",
          avatar: (item.name || item.phone || "成").slice(0, 1),
          roleLabel: roleLabel(item.role),
          roleIndex: item.role === "warehouse_manager" ? 1 : 0,
          canEdit: result.permissions.canManageMembers && item.role !== "owner" && item.userId !== result.currentUser.id,
        })),
      }, () => syncTabBar(this, "settings"));
    } catch (error) {
      if (error.statusCode === 401) return wx.reLaunch({ url: "/pages/index/index" });
      wx.showToast({ title: error.message || "设置加载失败", icon: "none" });
    } finally { this.setData({ loading: false }); }
  },
  openCategories() { wx.navigateTo({ url: "/pages/categories/categories" }); },
  openWebHint() { wx.showToast({ title: "请在 Web 端模块中心调整", icon: "none" }); },
  openInviteDialog() {
    if (!this.data.permissions.canManageMembers) return;
    this.setData({ inviteDialogVisible: true, inviteRoleIndex: 0, inviteResult: null });
  },
  closeInviteDialog() { this.setData({ inviteDialogVisible: false }); },
  chooseInviteRole(event) {
    const inviteRoleIndex = Number(event.detail.value);
    this.setData({ inviteRoleIndex, inviteRoleLabel: this.data.roleOptions[inviteRoleIndex], inviteResult: null });
  },
  async createMemberInvitation() {
    const role = this.data.inviteRoleIndex === 1 ? "warehouse_manager" : "member";
    this.setData({ loading: true });
    try {
      const result = await request("/api/mobile/team/invitations", "POST", { role });
      this.setData({ inviteResult: result.invitation });
    } catch (error) {
      wx.showToast({ title: error.message || "邀请生成失败", icon: "none" });
    } finally { this.setData({ loading: false }); }
  },
  copyInviteCode() {
    if (!this.data.inviteResult?.inviteCode) return;
    wx.setClipboardData({ data: this.data.inviteResult.inviteCode });
  },
  noop() {},
  changeMemberRole(event) {
    const member = this.data.members.find((item) => item.id === Number(event.currentTarget.dataset.id));
    const role = Number(event.detail.value) === 1 ? "warehouse_manager" : "member";
    if (!member || !member.canEdit || member.role === role) return;
    wx.showModal({
      title: "调整成员权限？",
      content: `将《${member.displayName}》设置为${roleLabel(role)}。`,
      confirmText: "确认调整",
      confirmColor: "#1764F4",
      success: async (result) => {
        if (!result.confirm) return;
        this.setData({ loading: true });
        try {
          await request(`/api/mobile/team/members/${member.id}`, "PATCH", { role });
          await this.load();
          wx.showToast({ title: "权限已更新", icon: "success" });
        } catch (error) {
          wx.showToast({ title: error.message || "权限更新失败", icon: "none" });
        } finally { this.setData({ loading: false }); }
      },
    });
  },
  logout() {
    wx.showModal({ title: "退出登录？", content: "退出后需要重新验证手机号。", success: (result) => {
      if (!result.confirm) return;
      wx.removeStorageSync("flowhub_token"); wx.removeStorageSync("flowhub_modules");
      const app = getApp(); app.globalData.authToken = ""; app.globalData.workspace = null; app.globalData.enabledModuleIds = [];
      wx.reLaunch({ url: "/pages/index/index" });
    } });
  },
});

function roleLabel(role) { return role === "owner" ? "企业所有者" : role === "warehouse_manager" ? "仓库管理员" : "普通成员"; }
