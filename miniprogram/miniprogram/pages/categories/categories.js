Page({
  data: {
    isLoading: false,
    categories: [],
    rows: [],
    canManage: false,
    dialogVisible: false,
    draft: { id: null, name: "", path: "" },
    parentOptions: [{ id: null, path: "设为一级分类" }],
    parentIndex: 0,
  },

  onShow() {
    getApp().globalData.authToken = wx.getStorageSync("flowhub_token") || "";
    this.loadCategories();
  },

  noop() {},

  async loadCategories() {
    this.setData({ isLoading: true });
    try {
      const result = await this.request("/api/mobile/inventory", "GET");
      const categories = result.categories || [];
      const rows = this.prepareRows(categories);
      this.setData({
        categories,
        rows,
        canManage: Boolean(result.permissions?.canManageCategories),
        parentOptions: [{ id: null, path: "设为一级分类" }].concat(rows.map((row) => ({ id: row.id, path: row.path }))),
      });
    } catch (error) {
      wx.showToast({ title: error.message || "分类加载失败", icon: "none" });
    } finally {
      this.setData({ isLoading: false });
    }
  },

  prepareRows(categories) {
    const byId = new Map(categories.map((category) => [category.id, category]));
    return categories.map((category) => {
      const names = [category.name];
      let parent = category.parentId ? byId.get(category.parentId) : null;
      while (parent) {
        names.unshift(parent.name);
        parent = parent.parentId ? byId.get(parent.parentId) : null;
      }
      return { ...category, path: names.join(" / "), depth: names.length - 1 };
    });
  },

  openCreate() {
    this.setData({ dialogVisible: true, parentIndex: 0, draft: { id: null, name: "", path: "" } });
  },

  openEdit(event) {
    const current = this.data.rows.find((item) => item.id === Number(event.currentTarget.dataset.id));
    if (!current) return;
    this.setData({ dialogVisible: true, draft: { id: current.id, name: current.name, path: current.path } });
  },

  closeDialog() {
    this.setData({ dialogVisible: false });
  },

  updateName(event) {
    this.setData({ "draft.name": event.detail.value });
  },

  chooseParent(event) {
    this.setData({ parentIndex: Number(event.detail.value) });
  },

  async saveCategory() {
    const name = this.data.draft.name.trim();
    if (!name) return wx.showToast({ title: "请输入分类名称", icon: "none" });
    this.setData({ isLoading: true });
    try {
      if (this.data.draft.id) {
        await this.request(`/api/mobile/inventory/categories/${this.data.draft.id}`, "PATCH", { name });
      } else {
        await this.request("/api/mobile/inventory/categories", "POST", { name, parentId: this.data.parentOptions[this.data.parentIndex]?.id || null });
      }
      this.closeDialog();
      await this.loadCategories();
      wx.showToast({ title: "分类已保存", icon: "success" });
    } catch (error) {
      wx.showToast({ title: error.message || "保存失败", icon: "none" });
    } finally {
      this.setData({ isLoading: false });
    }
  },

  deleteCategory() {
    const current = this.data.draft;
    wx.showModal({
      title: "删除分类？",
      content: `确定删除《${current.name}》吗？该分类下的商品会变为未分类。`,
      confirmText: "删除",
      confirmColor: "#dc2626",
      success: async (result) => {
        if (!result.confirm) return;
        this.setData({ isLoading: true });
        try {
          await this.request(`/api/mobile/inventory/categories/${current.id}`, "DELETE");
          this.closeDialog();
          await this.loadCategories();
          wx.showToast({ title: "分类已删除", icon: "success" });
        } catch (error) {
          wx.showToast({ title: error.message || "删除失败", icon: "none" });
        } finally {
          this.setData({ isLoading: false });
        }
      },
    });
  },

  request(path, method, data) {
    const app = getApp();
    return new Promise((resolve, reject) => {
      wx.request({
        url: `${app.globalData.apiBaseUrl}${path}`,
        method,
        data,
        timeout: 15000,
        header: { Authorization: `Bearer ${app.globalData.authToken}` },
        success: (response) => {
          if (response.statusCode >= 200 && response.statusCode < 300) return resolve(response.data);
          reject({ message: response.data?.error || "服务暂时不可用" });
        },
        fail: () => reject({ message: "无法连接服务" }),
      });
    });
  },
});
