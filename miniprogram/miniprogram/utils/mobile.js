const MODULE_META = {
  inventory: { id: "inventory", text: "库存", icon: "shop", path: "/pages/inventory/inventory" },
  crm: { id: "crm", text: "客户", icon: "usergroup", path: "/pages/crm/crm" },
  recruiting: { id: "recruiting", text: "招聘", icon: "user-search", path: "/pages/recruiting/recruiting" },
};

const FIXED_TABS = {
  home: { id: "home", text: "首页", icon: "home", path: "/pages/home/home" },
  settings: { id: "settings", text: "设置", icon: "setting", path: "/pages/settings/settings" },
};

function request(path, method = "GET", data, needToken = true) {
  const app = getApp();
  if (needToken && !app.globalData.authToken) {
    app.globalData.authToken = wx.getStorageSync("flowhub_token") || "";
  }
  return new Promise((resolve, reject) => {
    wx.request({
      url: `${app.globalData.apiBaseUrl}${path}`,
      method,
      data,
      timeout: 15000,
      header: needToken ? { Authorization: `Bearer ${app.globalData.authToken}` } : {},
      success: (response) => {
        if (response.statusCode >= 200 && response.statusCode < 300) return resolve(response.data);
        reject({ message: response.data?.error || "服务暂时不可用", statusCode: response.statusCode, errors: response.data?.errors || [] });
      },
      fail: (error) => reject({
        message: error.errMsg?.includes("timeout") ? "连接服务超时，请稍后重试" : "无法连接服务，请检查网络",
      }),
    });
  });
}

function buildTabs(moduleIds = []) {
  const dynamic = moduleIds.map((id) => MODULE_META[id]).filter(Boolean);
  return [FIXED_TABS.home, ...dynamic, FIXED_TABS.settings];
}

function setWorkspace(result) {
  const app = getApp();
  const moduleIds = result.enabledModuleIds || [];
  app.globalData.enabledModuleIds = moduleIds;
  app.globalData.workspace = result;
  wx.setStorageSync("flowhub_modules", moduleIds);
  return result;
}

async function loadWorkbench(force = false) {
  const app = getApp();
  if (!force && app.globalData.workspace) return app.globalData.workspace;
  return setWorkspace(await request("/api/mobile/workbench"));
}

function syncTabBar(page, activeId) {
  if (!page || typeof page.getTabBar !== "function") return;
  const tabBar = page.getTabBar();
  if (!tabBar) return;
  const moduleIds = getApp().globalData.enabledModuleIds || wx.getStorageSync("flowhub_modules") || [];
  tabBar.setData({ tabs: buildTabs(moduleIds), activeId });
}

function guardModule(moduleId) {
  const moduleIds = getApp().globalData.enabledModuleIds || wx.getStorageSync("flowhub_modules") || [];
  if (moduleIds.includes(moduleId)) return true;
  wx.showToast({ title: "该企业未启用此模块", icon: "none" });
  wx.switchTab({ url: FIXED_TABS.home.path });
  return false;
}

module.exports = { MODULE_META, FIXED_TABS, request, buildTabs, loadWorkbench, setWorkspace, syncTabBar, guardModule };
