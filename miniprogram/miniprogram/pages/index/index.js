const { request, loadWorkbench } = require("../../utils/mobile");

Page({
  data: {
    loggedIn: false,
    isLoading: false,
    needsOnboarding: false,
    onboardingMode: "choice",
    pendingInvitations: [],
    login: { phone: "", code: "" },
    onboarding: { companyName: "", industryPreset: "retail", inviteCode: "" },
  },

  onLoad(options) {
    const app = getApp();
    const token = wx.getStorageSync("flowhub_token");
    app.globalData.authToken = token || "";
    this.setData({ loggedIn: Boolean(token) });
    if (options?.invite) this.setData({ onboardingMode: "join", "onboarding.inviteCode": options.invite });
    if (token) this.resolveWorkspace();
  },

  noop() {},
  updateLogin(event) { this.setData({ [`login.${event.currentTarget.dataset.field}`]: event.detail.value }); },
  updateOnboarding(event) { this.setData({ [`onboarding.${event.currentTarget.dataset.field}`]: event.detail.value }); },
  selectOnboarding(event) { this.setData({ onboardingMode: event.currentTarget.dataset.mode }); },
  selectIndustryPreset(event) { this.setData({ "onboarding.industryPreset": event.currentTarget.dataset.preset }); },

  sendLoginCode() {
    if (!/^1[3-9]\d{9}$/.test(this.data.login.phone.trim())) return wx.showToast({ title: "请先输入正确的手机号", icon: "none" });
    wx.showToast({ title: "验证码已发送，当前为 123456", icon: "none" });
  },

  async signIn() {
    const { phone, code } = this.data.login;
    if (!/^1[3-9]\d{9}$/.test(phone)) return wx.showToast({ title: "请输入正确的手机号", icon: "none" });
    if (!/^\d{6}$/.test(code)) return wx.showToast({ title: "请输入 6 位验证码", icon: "none" });
    this.setData({ isLoading: true });
    try {
      const result = await request("/api/mobile/auth/phone", "POST", { phone, code }, false);
      getApp().globalData.authToken = result.token;
      wx.setStorageSync("flowhub_token", result.token);
      this.setData({ loggedIn: true });
      await this.resolveWorkspace();
    } catch (error) {
      wx.showToast({ title: error.message || "登录失败", icon: "none" });
    } finally { this.setData({ isLoading: false }); }
  },

  async resolveWorkspace() {
    this.setData({ isLoading: true });
    try {
      const result = await request("/api/mobile/onboarding");
      if (result.memberships.length) {
        await loadWorkbench(true);
        wx.switchTab({ url: "/pages/home/home" });
        return;
      }
      this.setData({
        needsOnboarding: true,
        onboardingMode: result.pendingInvitations.length ? "pending" : this.data.onboardingMode,
        pendingInvitations: result.pendingInvitations,
      });
    } catch (error) {
      wx.showToast({ title: error.message || "无法读取企业信息", icon: "none" });
      this.logout(false);
    } finally { this.setData({ isLoading: false }); }
  },

  async createWorkspace() {
    const name = this.data.onboarding.companyName.trim();
    if (name.length < 2) return wx.showToast({ title: "请输入企业或门店名称", icon: "none" });
    this.setData({ isLoading: true });
    try {
      await request("/api/mobile/onboarding/workspace", "POST", { name, industryPreset: this.data.onboarding.industryPreset });
      await loadWorkbench(true);
      wx.switchTab({ url: "/pages/home/home" });
    } catch (error) { wx.showToast({ title: error.message || "创建失败", icon: "none" }); }
    finally { this.setData({ isLoading: false }); }
  },

  async joinWorkspace(event) {
    const inviteCode = (event?.currentTarget?.dataset?.code || this.data.onboarding.inviteCode).trim();
    if (!inviteCode) return wx.showToast({ title: "请输入邀请码", icon: "none" });
    this.setData({ isLoading: true });
    try {
      await request("/api/mobile/onboarding/join", "POST", { inviteCode });
      await loadWorkbench(true);
      wx.switchTab({ url: "/pages/home/home" });
    } catch (error) { wx.showToast({ title: error.message || "加入失败", icon: "none" }); }
    finally { this.setData({ isLoading: false }); }
  },

  scanInviteCode() {
    wx.scanCode({ onlyFromCamera: false, success: (result) => this.setData({ "onboarding.inviteCode": result.result || "" }) });
  },

  logout(showToast = true) {
    wx.removeStorageSync("flowhub_token");
    wx.removeStorageSync("flowhub_modules");
    const app = getApp();
    app.globalData.authToken = "";
    app.globalData.workspace = null;
    app.globalData.enabledModuleIds = [];
    this.setData({ loggedIn: false, needsOnboarding: false, onboardingMode: "choice" });
    if (showToast) wx.showToast({ title: "已退出登录", icon: "success" });
  },
});
