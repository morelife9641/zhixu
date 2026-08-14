Page({
  data: {
    isLoading: false,
    inviteCode: "",
    invitation: null,
    error: "",
    loggedIn: false,
    login: { phone: "", code: "" },
  },

  noop() {},

  onLoad(options) {
    const rawCode = options.scene || options.code || "";
    const inviteCode = decodeURIComponent(rawCode).trim().toUpperCase();
    const token = wx.getStorageSync("flowhub_token") || "";
    getApp().globalData.authToken = token;
    this.setData({ inviteCode, loggedIn: Boolean(token) });
    if (!inviteCode) {
      this.setData({ error: "邀请参数缺失" });
      return;
    }
    this.loadInvitation();
  },

  async loadInvitation() {
    this.setData({ isLoading: true, error: "" });
    try {
      const result = await this.request(`/api/mobile/invitations/${encodeURIComponent(this.data.inviteCode)}`, "GET", null, false);
      this.setData({ invitation: result.invitation });
    } catch (error) {
      this.setData({ error: error.message || "邀请不存在或已失效" });
    } finally {
      this.setData({ isLoading: false });
    }
  },

  updateLogin(event) {
    this.setData({ [`login.${event.currentTarget.dataset.field}`]: event.detail.value });
  },

  sendLoginCode() {
    if (!/^1[3-9]\d{9}$/.test(this.data.login.phone.trim())) return wx.showToast({ title: "请先输入正确的手机号", icon: "none" });
    wx.showToast({ title: "开发验证码为 123456", icon: "none" });
  },

  async signIn() {
    const phone = this.data.login.phone.trim();
    const code = this.data.login.code.trim();
    if (!/^1[3-9]\d{9}$/.test(phone)) return wx.showToast({ title: "请输入正确的手机号", icon: "none" });
    if (!/^\d{6}$/.test(code)) return wx.showToast({ title: "请输入 6 位验证码", icon: "none" });
    this.setData({ isLoading: true });
    try {
      const result = await this.request("/api/mobile/auth/phone", "POST", { phone, code }, false);
      wx.setStorageSync("flowhub_token", result.token);
      getApp().globalData.authToken = result.token;
      this.setData({ loggedIn: true });
      wx.showToast({ title: "验证成功，请确认加入", icon: "none" });
    } catch (error) {
      wx.showToast({ title: error.message || "登录失败", icon: "none" });
    } finally {
      this.setData({ isLoading: false });
    }
  },

  async acceptInvitation() {
    this.setData({ isLoading: true });
    try {
      await this.request("/api/mobile/onboarding/join", "POST", { inviteCode: this.data.inviteCode });
      wx.showToast({ title: "已加入企业", icon: "success" });
      setTimeout(() => wx.reLaunch({ url: "/pages/index/index" }), 500);
    } catch (error) {
      wx.showToast({ title: error.message || "加入失败", icon: "none" });
    } finally {
      this.setData({ isLoading: false });
    }
  },

  leavePage() {
    if (getCurrentPages().length > 1) wx.navigateBack();
    else wx.reLaunch({ url: "/pages/index/index" });
  },

  request(path, method, data, needToken = true) {
    const app = getApp();
    return new Promise((resolve, reject) => {
      wx.request({
        url: `${app.globalData.apiBaseUrl}${path}`,
        method,
        data,
        timeout: 15000,
        header: needToken ? { Authorization: `Bearer ${app.globalData.authToken}` } : {},
        success: (response) => {
          if (response.statusCode >= 200 && response.statusCode < 300) return resolve(response.data);
          reject({ message: response.data?.error || "服务暂时不可用" });
        },
        fail: () => reject({ message: "无法连接服务" }),
      });
    });
  },
});
