const { guardModule, syncTabBar } = require("../../utils/mobile");

Page({
  data: {
    inventoryView: "overview",
    movementFilter: "all",
    movementFilters: [
      { id: "all", label: "全部" },
      { id: "receipt", label: "入库" },
      { id: "issue", label: "出库" },
      { id: "sale", label: "销售" },
      { id: "adjustment", label: "调整" },
    ],
    filteredMovements: [],
    isLoading: false,
    products: [],
    categories: [],
    categoryRows: [],
    categoryParentOptions: [],
    categoryColumns: [[], [], []],
    categoryIndexes: [0, 0, 0],
    selectedCategoryPath: "",
    categoryDialogVisible: false,
    categoryParentIndex: 0,
    categoryDraft: { id: null, name: "" },
    lowStockCount: 0,
    movements: [],
    orders: [],
    auditLogs: [],
    recordView: "movements",
    movementStats: { inCount: 0, outCount: 0 },
    permissions: { canOperateInventory: false, canManageCategories: false, canManageMembers: false },
    inventoryMethodVisible: false,
    formVisible: false,
    formMode: "in",
    pendingInventoryMode: null,
    editingProductId: null,
    editingInternalSku: "",
    productDetailVisible: false,
    selectedProduct: null,
    swipeProductId: null,
    importVisible: false,
    importResult: null,
    importRows: [],
    importFileName: "",
    importErrors: [],
    ocrVisible: false,
    ocrFileName: "",
    ocrImageUrl: "",
    ocrPendingImagePath: "",
    ocrPendingFileName: "",
    ocrRows: [],
    ocrDraft: null,
    ocrResult: null,
    ocrRequestId: "",
    ocrErrors: [],
    ocrScrollVisible: false,
    ocrScrollProgress: 0,
    ocrScrollThumbStyle: "top:0%;transform:translateY(0%);",
    ocrSummaryExpanded: false,
    unitOptions: ["件", "个", "包", "盒", "箱", "瓶", "套", "条", "双", "公斤", "米"],
    formUnitIndex: 0,
    productIndex: 0,
    productGroups: [],
    productGroupIndex: 0,
    selectedProductGroupLabel: "",
    variantProducts: [],
    selectedVariantProductId: null,
    selectedVariantLabel: "",
    formErrors: {},
    outboundTypes: ["销售", "活动", "其他"],
    form: { name: "", sku: "", variant: "", unit: "件", lowStockThreshold: "0", description: "", imageUrls: [], quantity: "", referenceNo: "", note: "", customerName: "", amount: "" },
  },

  onLoad() {
    const app = getApp();
    const token = wx.getStorageSync("flowhub_token");
    app.globalData.authToken = token || "";
    if (!token) return wx.reLaunch({ url: "/pages/index/index" });
    if (!guardModule("inventory")) return;
    this.setNavigationTheme(true);
    this.loadDashboard();
  },

  onShow() {
    syncTabBar(this, "inventory");
  },

  noop() {},

  switchRecordView(event) {
    this.setData({ recordView: event.currentTarget.dataset.view });
  },

  switchInventoryView(event) {
    this.setData({ inventoryView: event.currentTarget.dataset.view });
  },

  filterMovements(event) {
    const movementFilter = event.currentTarget.dataset.filter;
    this.setData({ movementFilter, filteredMovements: this.applyMovementFilter(this.data.movements, movementFilter) });
  },

  applyMovementFilter(movements, filter = this.data.movementFilter) {
    if (filter === "all") return movements;
    if (filter === "sale") return movements.filter((item) => item.businessType === "sale");
    if (filter === "adjustment") return movements.filter((item) => item.documentType === "adjustment" || item.businessType === "reversal");
    if (filter === "receipt") return movements.filter((item) => item.direction === "in" && item.businessType !== "reversal");
    if (filter === "issue") return movements.filter((item) => item.direction === "out" && item.businessType !== "sale" && item.businessType !== "reversal");
    return movements;
  },

  toggleInventoryMethods() {
    this.setData({ inventoryMethodVisible: !this.data.inventoryMethodVisible });
  },

  selectInventoryMethod(event) {
    const method = event.currentTarget.dataset.method;
    this.setData({ inventoryMethodVisible: false });
    if (method === "ocr") return this.openOcr();
    if (method === "import") return this.openImport();
    this.openForm({ currentTarget: { dataset: { mode: "in" } } });
  },

  openImport() {
    this.setData({ importVisible: true, importResult: null, importRows: [], importFileName: "", importErrors: [] });
  },

  closeImport() {
    this.setData({ importVisible: false });
  },

  openOcr() {
    this.setData({ ocrVisible: true, ocrFileName: "", ocrImageUrl: "", ocrPendingImagePath: "", ocrPendingFileName: "", ocrRows: [], ocrDraft: null, ocrResult: null, ocrRequestId: "", ocrErrors: [], ocrScrollVisible: false, ocrScrollProgress: 0, ocrScrollThumbStyle: "top:0%;transform:translateY(0%);", ocrSummaryExpanded: false });
  },

  closeOcr() {
    this.setData({ ocrVisible: false });
  },

  clearOcrImage() {
    this.setData({ ocrFileName: "", ocrImageUrl: "", ocrPendingImagePath: "", ocrPendingFileName: "", ocrRows: [], ocrDraft: null, ocrResult: null, ocrRequestId: "", ocrErrors: [], ocrScrollVisible: false, ocrScrollProgress: 0, ocrScrollThumbStyle: "top:0%;transform:translateY(0%);", ocrSummaryExpanded: false });
  },

  removeOcrImage() {
    wx.showModal({
      title: "删除图片？",
      content: "删除后会清空当前识别结果。",
      confirmText: "删除",
      confirmColor: "#b3402b",
      success: (result) => { if (result.confirm) this.clearOcrImage(); },
    });
  },

  previewOcrImage() {
    if (!this.data.ocrImageUrl) return;
    wx.previewImage({ current: this.data.ocrImageUrl, urls: [this.data.ocrImageUrl] });
  },

  previewPendingOcrImage() {
    if (!this.data.ocrPendingImagePath) return;
    wx.previewImage({ current: this.data.ocrPendingImagePath, urls: [this.data.ocrPendingImagePath] });
  },

  chooseOcrImage() {
    wx.chooseMedia({
      count: 1,
      mediaType: ["image"],
      sizeType: ["compressed"],
      success: (result) => {
        const file = result.tempFiles?.[0];
        if (!file) return;
        if (file.size > 3 * 1024 * 1024) return wx.showToast({ title: "图片不能超过 3MB", icon: "none" });
        this.setData({
          ocrPendingImagePath: file.tempFilePath,
          ocrPendingFileName: file.name || "进货单图片",
          ocrFileName: file.name || "进货单图片",
          ocrImageUrl: "",
          ocrRows: [],
          ocrDraft: null,
          ocrResult: null,
          ocrErrors: [],
          ocrScrollVisible: false,
          ocrScrollProgress: 0,
          ocrScrollThumbStyle: "top:0%;transform:translateY(0%);",
          ocrSummaryExpanded: false,
        });
      },
      fail: () => wx.showToast({ title: "没有选择图片", icon: "none" }),
    });
  },

  confirmOcrImage() {
    if (this.data.isLoading || !this.data.ocrPendingImagePath) return;
    this.recognizePurchaseImage(this.data.ocrPendingImagePath, this.data.ocrPendingFileName || "进货单图片");
  },

  recognizePurchaseImage(filePath, fileName) {
    const app = getApp();
    this.setData({ isLoading: true, ocrFileName: fileName, ocrRows: [], ocrDraft: null, ocrResult: null, ocrErrors: [], ocrScrollVisible: false, ocrScrollProgress: 0, ocrScrollThumbStyle: "top:0%;transform:translateY(0%);", ocrSummaryExpanded: false });
    wx.uploadFile({
      url: `${app.globalData.apiBaseUrl}/api/mobile/inventory/ocr`,
      filePath,
      name: "file",
      header: { Authorization: `Bearer ${app.globalData.authToken}` },
      success: (response) => {
        let body = {};
        try { body = JSON.parse(response.data || "{}"); } catch { body = {}; }
        if (response.statusCode >= 200 && response.statusCode < 300) {
          this.setData({ ocrImageUrl: body.imageUrl || filePath, ocrPendingImagePath: "", ocrPendingFileName: "", ocrRows: body.rows || [], ocrDraft: this.prepareOcrDraft(body.draft), ocrRequestId: body.requestId || "", ocrScrollProgress: 0, ocrScrollThumbStyle: "top:0%;transform:translateY(0%);", ocrSummaryExpanded: false }, () => this.measureOcrTable());
        } else {
          this.setData({ ocrErrors: [body.error || "表格识别失败"].concat(body.details ? [`调试信息：${body.details}`] : []) });
        }
      },
      fail: (error) => {
        this.setData({ ocrErrors: [error.errMsg?.includes("timeout") ? "识别请求超时，请稍后重试" : "无法连接识别服务"] });
      },
      complete: () => this.setData({ isLoading: false }),
    });
  },

  updateOcrCell(event) {
    const rowIndex = Number(event.currentTarget.dataset.row);
    const cellIndex = Number(event.currentTarget.dataset.cell);
    const ocrRows = this.data.ocrRows.map((row, currentRow) => {
      if (currentRow !== rowIndex) return row;
      return { ...row, cells: row.cells.map((cell, currentCell) => currentCell === cellIndex ? { ...cell, text: event.detail.value } : cell) };
    });
    this.setData({ ocrRows });
  },

  measureOcrTable() {
    const query = this.createSelectorQuery();
    query.select(".ocr-table").boundingClientRect();
    query.select(".ocr-table-content").boundingClientRect();
    query.exec((rects) => {
      const viewportHeight = Number(rects?.[0]?.height) || 0;
      const contentHeight = Number(rects?.[1]?.height) || 0;
      this.ocrTableViewportHeight = viewportHeight;
      this.ocrTableContentHeight = contentHeight;
      this.setData({ ocrScrollVisible: contentHeight > viewportHeight + 1 });
    });
  },

  handleOcrScroll(event) {
    const viewportHeight = this.ocrTableViewportHeight || 0;
    const contentHeight = Number(event.detail.scrollHeight) || this.ocrTableContentHeight || 0;
    const maxScrollTop = Math.max(0, contentHeight - viewportHeight);
    const progress = maxScrollTop ? Math.min(100, Math.max(0, (Number(event.detail.scrollTop) / maxScrollTop) * 100)) : 0;
    if (Math.abs(progress - this.data.ocrScrollProgress) >= 0.5) {
      this.setData({ ocrScrollProgress: progress, ocrScrollThumbStyle: `top:${progress}%;transform:translateY(-${progress}%);` });
    }
  },

  toggleOcrSummary() {
    this.setData({ ocrSummaryExpanded: !this.data.ocrSummaryExpanded }, () => this.measureOcrTable());
  },

  prepareOcrDraft(draft) {
    if (!draft) return null;
    return {
      supplierName: draft.supplierName || "",
      receiptNo: draft.receiptNo || "",
      receiptDate: draft.receiptDate || "",
      totalAmountYuan: ((Number(draft.totalAmountCents) || 0) / 100).toFixed(2),
      shippingFeeYuan: ((Number(draft.shippingFeeCents) || 0) / 100).toFixed(2),
      lines: (draft.lines || []).map((line) => {
        const prepared = {
          ...line,
          name: line.name || "",
          sku: line.sku || "",
          quantity: String(line.quantity || ""),
          unit: line.unit || "件",
          unitPriceYuan: ((Number(line.unitPriceCents) || 0) / 100).toFixed(2),
          amountYuan: ((Number(line.amountCents) || 0) / 100).toFixed(2),
          calculationUnitPriceYuan: Number(line.unitPriceCents) > 0
            ? Number(line.unitPriceCents) / 100
            : Number(line.quantity) > 0 ? (Number(line.amountCents) || 0) / 100 / Number(line.quantity) : 0,
          variant: line.variant || "",
        };
        return { ...prepared, fieldErrors: this.ocrLineErrors(prepared) };
      }),
    };
  },

  updateOcrDraft(event) {
    const field = event.currentTarget.dataset.field;
    const value = event.detail.value;
    if (field === "shippingFeeYuan") {
      this.setData({
        [`ocrDraft.${field}`]: value,
        "ocrDraft.totalAmountYuan": this.calculateOcrTotal(this.data.ocrDraft.lines, value),
      });
      return;
    }
    this.setData({ [`ocrDraft.${field}`]: value });
  },

  calculateOcrTotal(lines, shippingFeeYuan = this.data.ocrDraft?.shippingFeeYuan) {
    const lineTotal = lines.reduce((sum, line) => sum + (Number(line.amountYuan) || 0), 0);
    return (lineTotal + (Number(shippingFeeYuan) || 0)).toFixed(2);
  },

  updateOcrLine(event) {
    const index = Number(event.currentTarget.dataset.index);
    const field = event.currentTarget.dataset.field;
    const lines = this.data.ocrDraft.lines.map((line, current) => {
      if (current !== index) return line;
      const updated = { ...line, [field]: event.detail.value };
      if (field === "quantity") {
        updated.amountYuan = ((Number(updated.quantity) || 0) * (Number(line.calculationUnitPriceYuan) || 0)).toFixed(2);
      }
      if (field === "unitPriceYuan") {
        updated.calculationUnitPriceYuan = Number(updated.unitPriceYuan) || 0;
        updated.amountYuan = ((Number(updated.quantity) || 0) * updated.calculationUnitPriceYuan).toFixed(2);
      }
      if (field === "amountYuan" && Number(updated.quantity) > 0) {
        updated.calculationUnitPriceYuan = (Number(updated.amountYuan) || 0) / Number(updated.quantity);
      }
      return { ...updated, fieldErrors: this.ocrLineErrors(updated) };
    });
    const updates = { "ocrDraft.lines": lines };
    if (["quantity", "unitPriceYuan", "amountYuan"].includes(field)) updates["ocrDraft.totalAmountYuan"] = this.calculateOcrTotal(lines);
    this.setData(updates);
  },

  chooseOcrUnit(event) {
    const index = Number(event.currentTarget.dataset.index);
    const unit = this.data.unitOptions[Number(event.detail.value)];
    if (!unit) return;
    const lines = this.data.ocrDraft.lines.map((line, current) => {
      if (current !== index) return line;
      const updated = { ...line, unit };
      return { ...updated, fieldErrors: this.ocrLineErrors(updated) };
    });
    this.setData({ "ocrDraft.lines": lines });
  },

  chooseFormUnit(event) {
    const formUnitIndex = Number(event.detail.value);
    const unit = this.data.unitOptions[formUnitIndex];
    if (!unit) return;
    this.setData({
      formUnitIndex,
      "form.unit": unit,
      "formErrors.unit": "",
    });
  },

  chooseOcrDate(event) {
    this.setData({ "ocrDraft.receiptDate": event.detail.value });
  },

  ocrLineErrors(line) {
    const moneyPattern = /^(?:0|[1-9]\d*)(?:\.\d{1,2})?$/;
    const optionalMoneyError = (value, message) => {
      const normalized = String(value ?? "").trim();
      return !normalized || moneyPattern.test(normalized) ? "" : message;
    };
    return {
      name: line.name?.trim() ? "" : "请填写商品名称",
      sku: "",
      quantity: /^[1-9]\d*$/.test(String(line.quantity).trim()) ? "" : "数量需为大于 0 的整数",
      unitPriceYuan: optionalMoneyError(line.unitPriceYuan, "单价最多保留两位小数"),
      amountYuan: optionalMoneyError(line.amountYuan, "金额最多保留两位小数"),
    };
  },

  removeOcrLine(event) {
    const index = Number(event.currentTarget.dataset.index);
    const line = this.data.ocrDraft.lines[index];
    if (!line) return;
    wx.showModal({
      title: "删除识别项？",
      content: `确定要删除《${line.name || line.sku || "未命名商品"}》吗？`,
      confirmText: "删除",
      confirmColor: "#b3402b",
      success: (result) => {
        if (!result.confirm) return;
        const lines = this.data.ocrDraft.lines.filter((_, current) => current !== index);
        this.setData({ "ocrDraft.lines": lines, "ocrDraft.totalAmountYuan": this.calculateOcrTotal(lines) }, () => this.measureOcrTable());
      },
    });
  },

  confirmOcrPurchase() {
    const draft = this.data.ocrDraft;
    if (!draft?.lines?.length) return wx.showToast({ title: "没有可导入的商品行", icon: "none" });
    const lines = draft.lines.map((line) => ({ ...line, fieldErrors: this.ocrLineErrors(line) }));
    if (lines.some((line) => Object.values(line.fieldErrors).some(Boolean))) {
      this.setData({ "ocrDraft.lines": lines });
      return wx.showToast({ title: "请修正标红的商品信息", icon: "none" });
    }

    wx.showModal({
      title: "确认入库？",
      content: `将导入《${draft.receiptNo || "未命名进货单"}》的 ${draft.lines.length} 项商品，并更新库存。`,
      confirmText: "确认入库",
      confirmColor: "#287247",
      success: (result) => { if (result.confirm) this.submitOcrPurchase(draft); },
    });
  },

  async submitOcrPurchase(draft) {
    this.setData({ isLoading: true, ocrErrors: [] });
    try {
      const result = await this.request("/api/mobile/inventory/purchase/import", "POST", {
        receiptNo: draft.receiptNo.trim(),
        supplierName: draft.supplierName.trim(),
        receiptDate: draft.receiptDate.trim(),
        totalAmountCents: Math.round((Number(draft.totalAmountYuan) || 0) * 100),
        shippingFeeCents: Math.round((Number(draft.shippingFeeYuan) || 0) * 100),
        lines: draft.lines.map((line) => ({
          name: line.name.trim(),
          sku: (line.sku || "").trim(),
          variant: (line.variant || "").trim(),
          quantity: Number(line.quantity),
          unit: line.unit || "件",
          amountCents: Math.round((Number(line.amountYuan) || 0) * 100),
          sizeBreakdown: line.variant ? { [line.variant]: Number(line.quantity) } : {},
        })),
      });
      this.setData({ ocrDraft: null, ocrResult: result });
      await this.loadDashboard();
    } catch (error) {
      this.setData({ ocrErrors: error.errors || [error.message || "进货单导入失败"] });
    } finally {
      this.setData({ isLoading: false });
    }
  },

  chooseCsvImport() {
    wx.chooseMessageFile({
      count: 1,
      type: "file",
      extension: ["csv"],
      success: (result) => {
        const file = result.tempFiles?.[0];
        if (!file) return;
        if (file.size > 1024 * 1024) return wx.showToast({ title: "CSV 文件不能超过 1MB", icon: "none" });
        this.readCsvForPreview(file.path, file.name);
      },
      fail: () => wx.showToast({ title: "没有选择 CSV 文件", icon: "none" }),
    });
  },

  parseCsv(content) {
    const rows = [];
    let row = [];
    let cell = "";
    let quoted = false;
    for (let index = 0; index < content.length; index += 1) {
      const character = content[index];
      if (character === '"') {
        if (quoted && content[index + 1] === '"') { cell += '"'; index += 1; } else quoted = !quoted;
      } else if (character === ',' && !quoted) { row.push(cell.trim()); cell = ""; }
      else if ((character === "\n" || character === "\r") && !quoted) {
        if (character === "\r" && content[index + 1] === "\n") index += 1;
        row.push(cell.trim());
        if (row.some(Boolean)) rows.push(row);
        row = []; cell = "";
      } else cell += character;
    }
    row.push(cell.trim());
    if (row.some(Boolean)) rows.push(row);
    return rows;
  },

  importCell(headers, row, names) {
    const index = headers.findIndex((header) => names.includes(header));
    return index >= 0 ? row[index] || "" : "";
  },

  readCsvForPreview(filePath, fileName) {
    this.setData({ isLoading: true, importResult: null, importErrors: [] });
    wx.getFileSystemManager().readFile({
      filePath,
      encoding: "utf8",
      success: (result) => {
        const rows = this.parseCsv(String(result.data || "").replace(/^\uFEFF/, ""));
        if (rows.length < 2) {
          this.setData({ importErrors: ["CSV 至少需要表头和一行商品数据"], isLoading: false });
          return;
        }
        const headers = rows[0].map((header) => header.trim());
        const importRows = rows.slice(1).filter((row) => row.some(Boolean)).map((row, index) => ({
          id: `${Date.now()}-${index}`,
          name: this.importCell(headers, row, ["商品名称", "name"]),
          sku: this.importCell(headers, row, ["商品编码", "SKU", "sku"]),
          unit: this.importCell(headers, row, ["单位", "unit"]) || "件",
          stock: this.importCell(headers, row, ["初始库存", "库存", "stock"]) || "0",
          lowStockThreshold: this.importCell(headers, row, ["预警库存", "低库存预警", "lowStockThreshold"]) || "0",
          categoryPath: this.importCell(headers, row, ["商品分类", "分类", "category"]),
          status: "unverified",
          statusMessage: "正在核对差异",
        }));
        this.setData({ importRows, importFileName: fileName, isLoading: false });
        this.previewImportRows(importRows);
      },
      fail: () => this.setData({ importErrors: ["无法读取 CSV 文件"], isLoading: false }),
    });
  },

  async previewImportRows(rows = this.data.importRows) {
    if (!rows.length) return;
    this.setData({ isLoading: true, importErrors: [] });
    try {
      const result = await this.request("/api/mobile/inventory/import/preview", "POST", { items: rows });
      const importRows = this.data.importRows.map((row, index) => {
        const preview = result.rows[index];
        return preview ? { ...row, status: preview.status, statusMessage: preview.message } : row;
      });
      this.setData({ importRows });
    } catch (error) {
      this.setData({ importErrors: error.errors || [error.message || "无法核对导入差异"] });
    } finally {
      this.setData({ isLoading: false });
    }
  },

  updateImportRow(event) {
    const index = Number(event.currentTarget.dataset.index);
    const field = event.currentTarget.dataset.field;
    const importRows = this.data.importRows.map((row, current) => current === index ? { ...row, [field]: event.detail.value, status: "unverified", statusMessage: "已修改，待重新校验" } : row);
    this.setData({ importRows });
  },

  chooseImportUnit(event) {
    const index = Number(event.currentTarget.dataset.index);
    const unitIndex = Number(event.detail.value);
    const unit = this.data.unitOptions[unitIndex];
    if (!unit) return;
    const importRows = this.data.importRows.map((row, current) => current === index
      ? { ...row, unit, unitIndex, status: "unverified", statusMessage: "已修改，待重新校验" }
      : row);
    this.setData({ importRows });
  },

  removeImportRow(event) {
    const index = Number(event.currentTarget.dataset.index);
    this.setData({ importRows: this.data.importRows.filter((_, current) => current !== index) });
  },

  async confirmCsvImport() {
    if (!this.data.importRows.length) return;
    this.setData({ isLoading: true, importErrors: [] });
    try {
      const result = await this.request("/api/mobile/inventory/import", "POST", { items: this.data.importRows });
      this.setData({ importRows: [], importResult: result });
      await this.loadDashboard();
    } catch (error) {
      this.setData({ importErrors: error.errors || [error.message || "导入失败"] });
    } finally {
      this.setData({ isLoading: false });
    }
  },

  setNavigationTheme() {
    wx.setNavigationBarColor({
      frontColor: "#000000",
      backgroundColor: "#F5F6F8",
      animation: { duration: 180, timingFunc: "easeIn" },
    });
  },

  updateForm(event) {
    const field = event.currentTarget.dataset.field;
    this.setData({ [`form.${field}`]: event.detail.value, [`formErrors.${field}`]: "" });
  },

  async loadDashboard() {
    this.setData({ isLoading: true });
    try {
      const result = await this.request("/api/mobile/inventory", "GET");
      const products = this.prepareProducts(result.products, result.categories || []);
      const movements = (result.movements || []).map((movement) => ({
        ...movement,
        actorLabel: movement.actorName || movement.actorPhone || "系统",
        createdAtLabel: this.formatDateTime(movement.createdAt),
        variantLabel: movement.itemVariant ? ` · ${movement.itemVariant}` : "",
      }));
      const auditLogs = (result.auditLogs || []).map((log) => ({
        ...log,
        detail: this.sanitizeInventoryDetail(log.detail),
        actionLabel: this.auditActionLabel(log.action),
        actorLabel: log.actorName || log.actorPhone || "系统",
        sourceLabel: log.source === "mini_program" ? "小程序" : "Web",
        timestampLabel: this.formatDateTime(log.timestamp),
      }));
      this.setData({
        products,
        categories: result.categories || [],
        categoryRows: this.prepareCategoryRows(result.categories || []),
        categoryParentOptions: [{ id: null, name: "设为一级分类" }].concat(this.prepareCategoryRows(result.categories || [])),
        lowStockCount: result.products.filter((item) => item.stock <= item.lowStockThreshold).length,
        movements,
        filteredMovements: this.applyMovementFilter(movements),
        auditLogs,
        movementStats: { inCount: movements.filter((item) => item.direction === "in").length, outCount: movements.filter((item) => item.direction === "out").length },
        orders: result.orders,
        permissions: result.permissions || { canOperateInventory: false, canManageCategories: false, canManageMembers: false },
      });
      this.resetCategoryPicker(result.categories || []);
    } catch (error) {
      if (error.statusCode === 401) return wx.reLaunch({ url: "/pages/index/index" });
      wx.showToast({ title: error.message || "同步失败", icon: "none" });
    } finally {
      this.setData({ isLoading: false });
    }
  },

  formatDateTime(value) {
    if (!value) return "时间未知";
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return String(value);
    const pad = (number) => String(number).padStart(2, "0");
    return `${date.getMonth() + 1}月${date.getDate()}日 ${pad(date.getHours())}:${pad(date.getMinutes())}`;
  },

  auditActionLabel(action) {
    const labels = {
      CREATE_INVENTORY_ITEM: "新增商品",
      UPDATE_INVENTORY_ITEM: "编辑商品",
      DELETE_INVENTORY_ITEM: "删除商品",
      INVENTORY_IN: "登记入库",
      INVENTORY_OUT: "登记出库",
      RECORD_SALE: "登记销售",
      IMPORT_INVENTORY: "批量导入库存",
      OCR_IMPORT_INVENTORY: "OCR 导入进货单",
      CREATE_INVENTORY_CATEGORY: "新增商品分类",
      UPDATE_INVENTORY_CATEGORY: "编辑商品分类",
      DELETE_INVENTORY_CATEGORY: "删除商品分类",
      UPDATE_MEMBER_ROLE: "调整成员权限",
      SIGN_IN: "登录系统",
      SIGN_UP: "注册账号",
      CREATE_TEAM: "创建企业",
      UPDATE_TEAM_PROFILE: "完成企业初始化",
      ACCEPT_INVITATION: "加入企业",
    };
    return labels[action] || action;
  },

  sanitizeInventoryDetail(detail) {
    return String(detail || "")
      .replace(/；SKU OCR-\d+-\d+-[^；\s]+/gi, "")
      .replace(/\bOCR-\d+-\d+-[^；\s]+/gi, "")
      .trim();
  },

  openForm(event) {
    let mode = event.currentTarget.dataset.mode;
    if (mode !== "product" && !this.data.products.length) {
      if (mode !== "in") {
        wx.showToast({ title: "暂无库存商品，请先完成入库", icon: "none" });
        return;
      }
      mode = "product";
      this.setData({ pendingInventoryMode: "in" });
      wx.showToast({ title: "先创建首个商品，保存后继续入库", icon: "none" });
    } else {
      this.setData({ pendingInventoryMode: null });
    }
    this.setData({
      inventoryMethodVisible: false,
      formVisible: true,
      formMode: mode,
      editingProductId: null,
      editingInternalSku: "",
      formUnitIndex: 0,
      productIndex: 0,
      productGroups: this.buildProductGroups(this.data.products),
      productGroupIndex: -1,
      selectedProductGroupLabel: "",
      variantProducts: [],
      selectedVariantProductId: null,
      selectedVariantLabel: "",
      formErrors: {},
      form: { name: "", sku: "", variant: "", unit: "件", lowStockThreshold: "0", description: "", imageUrls: [], quantity: "", referenceNo: "", note: "", customerName: "", amount: "", outboundType: "" },
    });
    if (mode === "product") this.resetCategoryPicker(this.data.categories);
  },

  closeForm() {
    this.setData({ formVisible: false, editingProductId: null, editingInternalSku: "", pendingInventoryMode: null });
  },

  buildProductGroups(products) {
    const groups = new Map();
    for (const product of products) {
      const key = `${product.name}\u0000${product.sku}`;
      const visibleSku = this.visibleProductSku(product.sku);
      if (!groups.has(key)) groups.set(key, { id: key, name: product.name, sku: product.sku, pickerName: visibleSku ? `${product.name} · ${visibleSku}` : product.name });
    }
    return [...groups.values()];
  },

  productsForGroup(groupIndex) {
    const group = this.data.productGroups[groupIndex];
    if (!group) return [];
    return this.data.products
      .filter((product) => product.name === group.name && product.sku === group.sku)
      .map((product) => ({ ...product, variantPickerName: product.variant ? `${product.variant} · 库存 ${product.stock}${product.unit}` : `默认规格 · 库存 ${product.stock}${product.unit}` }));
  },

  chooseProductGroup(event) {
    const productGroupIndex = Number(event.detail.value);
    const variantProducts = this.productsForGroup(productGroupIndex);
    this.setData({ productGroupIndex, selectedProductGroupLabel: this.data.productGroups[productGroupIndex]?.pickerName || "", variantProducts, selectedVariantProductId: null, selectedVariantLabel: "", "formErrors.product": "", "formErrors.variant": "" });
  },

  chooseProductVariant(event) {
    const product = this.data.variantProducts[Number(event.detail.value)];
    if (!product) return;
    this.setData({ selectedVariantProductId: product.id, selectedVariantLabel: product.variantPickerName, productIndex: this.data.products.findIndex((item) => item.id === product.id), "formErrors.variant": "" });
  },

  buildCategoryColumns(categories, indexes = [0, 0, 0]) {
    const roots = categories.filter((category) => !category.parentId);
    const second = roots[indexes[0]] ? categories.filter((category) => category.parentId === roots[indexes[0]].id) : [];
    const third = second[indexes[1]] ? categories.filter((category) => category.parentId === second[indexes[1]].id) : [];
    return [roots, second, third];
  },

  categoryPath(columns, indexes) {
    return columns.map((column, index) => column[indexes[index]]?.name).filter(Boolean).join(" / ");
  },

  getCategoryIndexes(categories, categoryId) {
    if (!categoryId) return [0, 0, 0];
    const byId = new Map(categories.map((category) => [category.id, category]));
    const lineage = [];
    let current = byId.get(categoryId);
    while (current) {
      lineage.unshift(current);
      current = current.parentId ? byId.get(current.parentId) : null;
    }
    const roots = categories.filter((category) => !category.parentId);
    const first = Math.max(0, roots.findIndex((category) => category.id === lineage[0]?.id));
    const seconds = lineage[0] ? categories.filter((category) => category.parentId === lineage[0].id) : [];
    const second = Math.max(0, seconds.findIndex((category) => category.id === lineage[1]?.id));
    const thirds = lineage[1] ? categories.filter((category) => category.parentId === lineage[1].id) : [];
    const third = Math.max(0, thirds.findIndex((category) => category.id === lineage[2]?.id));
    return [first, second, third];
  },

  resetCategoryPicker(categories, categoryId) {
    const indexes = this.getCategoryIndexes(categories, categoryId);
    const columns = this.buildCategoryColumns(categories, indexes);
    this.setData({ categoryColumns: columns, categoryIndexes: indexes, selectedCategoryPath: this.categoryPath(columns, indexes) });
  },

  handleProductTouchStart(event) {
    this.productTouchStartX = event.touches?.[0]?.clientX || 0;
    this.didSwipeProduct = false;
  },

  handleProductTouchEnd(event) {
    if (!this.data.permissions.canOperateInventory) return;
    const endX = event.changedTouches?.[0]?.clientX || this.productTouchStartX;
    const distance = endX - this.productTouchStartX;
    if (distance < -45) {
      this.didSwipeProduct = true;
      this.setData({ swipeProductId: Number(event.currentTarget.dataset.id) });
    } else if (distance > 45) {
      this.didSwipeProduct = true;
      this.setData({ swipeProductId: null });
    }
  },

  openProductDetail(event) {
    if (this.didSwipeProduct) {
      this.didSwipeProduct = false;
      return;
    }
    const product = this.data.products.find((item) => item.id === Number(event.currentTarget.dataset.id));
    if (product) this.setData({ selectedProduct: product, productDetailVisible: true, swipeProductId: null });
  },

  openQuickOut(event) {
    const product = this.data.products.find((item) => item.id === Number(event.currentTarget.dataset.id));
    if (!product) return;
    if (product.stock <= 0) return wx.showToast({ title: "该商品当前无可用库存", icon: "none" });
    const productGroups = this.buildProductGroups(this.data.products);
    const productGroupIndex = productGroups.findIndex((group) => group.name === product.name && group.sku === product.sku);
    const variantProducts = this.data.products
      .filter((item) => item.name === product.name && item.sku === product.sku)
      .map((item) => ({ ...item, variantPickerName: item.variant ? `${item.variant} · 库存 ${item.stock}${item.unit}` : `默认规格 · 库存 ${item.stock}${item.unit}` }));
    this.closeProductDetail();
    this.setData({
      swipeProductId: null,
      formVisible: true,
      formMode: "out",
      productGroups,
      productGroupIndex,
      selectedProductGroupLabel: productGroups[productGroupIndex]?.pickerName || product.name,
      variantProducts,
      selectedVariantProductId: product.id,
      selectedVariantLabel: variantProducts.find((item) => item.id === product.id)?.variantPickerName || product.variant || "默认规格",
      productIndex: this.data.products.findIndex((item) => item.id === product.id),
      formErrors: {},
      form: { name: "", sku: "", variant: "", unit: product.unit, lowStockThreshold: "0", description: "", imageUrls: [], quantity: "1", referenceNo: "", note: "", customerName: "", amount: "", outboundType: "" },
    });
  },

  closeProductDetail() {
    this.setData({ productDetailVisible: false, selectedProduct: null });
  },

  openProductEditor(event) {
    const id = Number(event?.currentTarget?.dataset?.id || this.data.selectedProduct?.id);
    const product = this.data.products.find((item) => item.id === id);
    if (!product) return;
    const editingInternalSku = this.isGeneratedOcrSku(product.sku) ? product.sku : "";
    this.closeProductDetail();
    this.setData({
      formVisible: true,
      formMode: "edit",
      editingProductId: product.id,
      editingInternalSku,
      formUnitIndex: Math.max(0, this.data.unitOptions.indexOf(product.unit)),
      swipeProductId: null,
      form: {
        name: product.name,
        sku: editingInternalSku ? "" : product.sku,
        variant: product.variant || "",
        unit: product.unit,
        lowStockThreshold: String(product.lowStockThreshold),
        description: product.description || "",
        imageUrls: product.imageUrls || [],
        quantity: "", referenceNo: "", note: "", customerName: "", amount: "",
      },
    });
    this.resetCategoryPicker(this.data.categories, product.categoryId);
  },

  confirmDeleteProduct(event) {
    const id = Number(event?.currentTarget?.dataset?.id || this.data.selectedProduct?.id);
    const product = this.data.products.find((item) => item.id === id);
    if (!product) return;
    wx.showModal({
      title: "删除商品？",
      content: `“${product.name}”会从库存列表隐藏，历史出入库和销售记录会保留。`,
      confirmText: "删除",
      confirmColor: "#b3402b",
      success: async (result) => {
        if (!result.confirm) return;
        this.setData({ isLoading: true });
        try {
          await this.request(`/api/mobile/inventory/${id}`, "DELETE");
          await this.loadDashboard();
          this.closeProductDetail();
          wx.showToast({ title: "商品已删除", icon: "success" });
        } catch (error) {
          wx.showToast({ title: error.message || "删除失败", icon: "none" });
        } finally {
          this.setData({ isLoading: false });
        }
      },
    });
  },

  chooseProductImages() {
    const available = 5 - this.data.form.imageUrls.length;
    if (available <= 0) return wx.showToast({ title: "最多添加 5 张图片", icon: "none" });
    wx.chooseMedia({
      count: available,
      mediaType: ["image"],
      sizeType: ["compressed"],
      success: async (result) => {
        this.setData({ isLoading: true });
        try {
          const urls = [];
          for (const file of result.tempFiles) urls.push(await this.uploadProductImage(file.tempFilePath));
          this.setData({ "form.imageUrls": this.data.form.imageUrls.concat(urls) });
        } catch (error) {
          wx.showToast({ title: error.message || "图片上传失败", icon: "none" });
        } finally {
          this.setData({ isLoading: false });
        }
      },
    });
  },

  uploadProductImage(filePath) {
    const app = getApp();
    return new Promise((resolve, reject) => {
      wx.uploadFile({
        url: `${app.globalData.apiBaseUrl}/api/mobile/inventory/images`,
        filePath,
        name: "file",
        header: { Authorization: `Bearer ${app.globalData.authToken}` },
        success: (response) => {
          const body = JSON.parse(response.data || "{}");
          if (response.statusCode >= 200 && response.statusCode < 300 && body.url) return resolve(body.url);
          reject({ message: body.error || "图片上传失败" });
        },
        fail: () => reject({ message: "无法连接图片上传服务" }),
      });
    });
  },

  removeProductImage(event) {
    const index = Number(event.currentTarget.dataset.index);
    this.setData({ "form.imageUrls": this.data.form.imageUrls.filter((_, current) => current !== index) });
  },

  chooseCategoryColumn(event) {
    const column = Number(event.detail.column);
    const value = Number(event.detail.value);
    const indexes = this.data.categoryIndexes.slice();
    indexes[column] = value;
    if (column < 2) {
      indexes[column + 1] = 0;
      if (column === 0) indexes[2] = 0;
    }
    const columns = this.buildCategoryColumns(this.data.categories, indexes);
    this.setData({ categoryColumns: columns, categoryIndexes: indexes, selectedCategoryPath: this.categoryPath(columns, indexes) });
  },

  prepareCategoryRows(categories) {
    const byId = new Map(categories.map((category) => [category.id, category]));
    return categories.map((category) => {
      const names = [category.name];
      let parent = category.parentId ? byId.get(category.parentId) : null;
      while (parent) {
        names.unshift(parent.name);
        parent = parent.parentId ? byId.get(parent.parentId) : null;
      }
      return { ...category, path: names.join(" / "), depth: names.length };
    });
  },

  openCategoryDialog(event) {
    if (!this.data.permissions.canManageCategories) {
      wx.showToast({ title: "你没有管理分类的权限", icon: "none" });
      return;
    }
    const id = event?.currentTarget?.dataset?.id;
    const current = id ? this.data.categories.find((category) => category.id === Number(id)) : null;
    this.setData({
      categoryDialogVisible: true,
      categoryParentIndex: 0,
      categoryDraft: { id: current?.id || null, name: current?.name || "" },
    });
  },

  closeCategoryDialog() {
    this.setData({ categoryDialogVisible: false });
  },

  updateCategoryDraft(event) {
    this.setData({ "categoryDraft.name": event.detail.value });
  },

  chooseCategoryParent(event) {
    this.setData({ categoryParentIndex: Number(event.detail.value) });
  },

  async saveCategory() {
    const { categoryDraft, categoryParentOptions, categoryParentIndex } = this.data;
    const name = categoryDraft.name.trim();
    if (!name) return wx.showToast({ title: "请输入分类名称", icon: "none" });
    this.setData({ isLoading: true });
    try {
      if (categoryDraft.id) {
        await this.request(`/api/mobile/inventory/categories/${categoryDraft.id}`, "PATCH", { name });
      } else {
        await this.request("/api/mobile/inventory/categories", "POST", {
          name,
          parentId: categoryParentOptions[categoryParentIndex]?.id || null,
        });
      }
      this.closeCategoryDialog();
      await this.loadDashboard();
      wx.showToast({ title: "分类已保存", icon: "success" });
    } catch (error) {
      wx.showToast({ title: error.message || "保存失败", icon: "none" });
    } finally {
      this.setData({ isLoading: false });
    }
  },

  chooseOutboundType(event) {
    const outboundType = this.data.outboundTypes[Number(event.detail.value)];
    if (outboundType) this.setData({ "form.outboundType": outboundType, "formErrors.outboundType": "" });
  },

  async submitForm() {
    const { formMode, form, products } = this.data;
    const quantity = Number(form.quantity);
    const productIndex = products.findIndex((item) => item.id === this.data.selectedVariantProductId);
    const product = productIndex >= 0 ? products[productIndex] : null;

    if (formMode === "product" || formMode === "edit") {
      const formErrors = {
        name: form.name.trim() ? "" : "请填写商品名称",
        sku: form.sku.trim() || (formMode === "edit" && this.data.editingInternalSku) ? "" : "请填写商品编码",
        unit: form.unit.trim() ? "" : "请填写单位",
      };
      if (Object.values(formErrors).some(Boolean)) {
        this.setData({ formErrors });
        return wx.showToast({ title: "请填写必填项", icon: "none" });
      }
      return formMode === "edit" ? this.updateProduct(form) : this.createProduct(form);
    }
    const formErrors = {
      product: this.data.productGroupIndex >= 0 && this.data.productGroups[this.data.productGroupIndex] ? "" : "请选择商品",
      variant: product ? "" : "请选择规格 / 尺码",
      quantity: Number.isInteger(quantity) && quantity > 0 ? "" : "数量需为大于 0 的整数",
      outboundType: formMode === "out" && form.outboundType ? "" : formMode === "out" ? "请选择出库类型" : "",
      amount: formMode === "sale" && (!form.amount || Number(form.amount) < 0) ? "请填写销售金额" : "",
    };
    if (Object.values(formErrors).some(Boolean)) {
      this.setData({ formErrors });
      return wx.showToast({ title: "请填写必填项", icon: "none" });
    }
    this.setData({ isLoading: true });
    try {
      if (formMode === "sale") {
        await this.request("/api/mobile/inventory/sales", "POST", {
          itemId: product.id,
          quantity,
          orderNo: form.referenceNo,
          customerName: form.customerName,
          totalAmountCents: Math.round(Number(form.amount) * 100),
          note: form.note,
        });
        await this.loadDashboard();
      } else {
        await this.request("/api/mobile/inventory/movements", "POST", {
          itemId: product.id,
          direction: formMode,
          quantity,
          referenceNo: form.referenceNo,
          note: formMode === "out" ? [form.note, `出库类型：${form.outboundType}`].filter(Boolean).join("；") : form.note,
        });
        await this.loadDashboard();
      }
      this.closeForm();
      wx.showToast({ title: "已同步库存", icon: "success" });
    } catch (error) {
      wx.showToast({ title: error.message || "提交失败", icon: "none" });
    } finally {
      this.setData({ isLoading: false });
    }
  },

  async createProduct(form) {
    this.setData({ isLoading: true });
    try {
      const result = await this.request("/api/mobile/inventory", "POST", this.productPayload(form));
      await this.loadDashboard();
      if (this.data.pendingInventoryMode === "in") {
        const loadedProduct = this.data.products.find((item) => item.id === result.item.id);
        const createdProduct = loadedProduct || this.prepareProducts([result.item], this.data.categories)[0];
        const products = loadedProduct ? this.data.products : [createdProduct].concat(this.data.products);
        const productGroups = this.buildProductGroups(products);
        const productGroupIndex = productGroups.findIndex((group) => group.name === createdProduct.name && group.sku === createdProduct.sku);
        const variantProducts = products
          .filter((product) => product.name === createdProduct.name && product.sku === createdProduct.sku)
          .map((product) => ({ ...product, variantPickerName: product.variant ? `${product.variant} · 库存 ${product.stock}${product.unit}` : `默认规格 · 库存 ${product.stock}${product.unit}` }));
        this.setData({
          formVisible: true,
          formMode: "in",
          products,
          pendingInventoryMode: null,
          editingProductId: null,
          editingInternalSku: "",
          productGroups,
          productGroupIndex,
          selectedProductGroupLabel: productGroups[productGroupIndex]?.pickerName || "",
          variantProducts,
          selectedVariantProductId: createdProduct.id,
          selectedVariantLabel: variantProducts.find((item) => item.id === createdProduct.id)?.variantPickerName || "",
          formErrors: {},
          formUnitIndex: Math.max(0, this.data.unitOptions.indexOf(createdProduct.unit)),
          form: { name: "", sku: "", variant: "", unit: createdProduct.unit, lowStockThreshold: "0", description: "", imageUrls: [], quantity: "", referenceNo: "", note: "", customerName: "", amount: "", outboundType: "" },
        });
        wx.showToast({ title: "商品已创建，请填写入库数量", icon: "none" });
      } else {
        this.closeForm();
        wx.showToast({ title: "商品已添加", icon: "success" });
      }
    } catch (error) {
      wx.showToast({ title: error.message || "添加失败", icon: "none" });
    } finally {
      this.setData({ isLoading: false });
    }
  },

  productPayload(form) {
    const columns = this.data.categoryColumns;
    const indexes = this.data.categoryIndexes;
    return {
      name: form.name,
      sku: form.sku.trim() || this.data.editingInternalSku,
      variant: (form.variant || "").trim(),
      unit: form.unit || "件",
      lowStockThreshold: Math.max(0, Number(form.lowStockThreshold) || 0),
      categoryId: columns[2][indexes[2]]?.id || columns[1][indexes[1]]?.id || columns[0][indexes[0]]?.id || null,
      description: form.description || "",
      imageUrls: form.imageUrls || [],
    };
  },

  async updateProduct(form) {
    const id = this.data.editingProductId;
    if (!id) return;
    this.setData({ isLoading: true });
    try {
      await this.request(`/api/mobile/inventory/${id}`, "PATCH", this.productPayload(form));
      await this.loadDashboard();
      this.closeForm();
      wx.showToast({ title: "商品已更新", icon: "success" });
    } catch (error) {
      wx.showToast({ title: error.message || "更新失败", icon: "none" });
    } finally {
      this.setData({ isLoading: false });
    }
  },

  prepareProducts(products, categories = this.data.categories) {
    const byId = new Map(categories.map((category) => [category.id, category]));
    return products.map((product) => {
      let imageUrls = product.imageUrls || [];
      if (typeof imageUrls === "string") {
        try { imageUrls = JSON.parse(imageUrls); } catch { imageUrls = []; }
      }
      const names = [];
      let category = product.categoryId ? byId.get(product.categoryId) : null;
      while (category) {
        names.unshift(category.name);
        category = category.parentId ? byId.get(category.parentId) : null;
      }
      const variant = product.variant || "";
      const visibleSku = this.visibleProductSku(product.sku);
      const categoryPath = names.join(" / ");
      return {
        ...product,
        variant,
        imageUrls,
        categoryPath,
        visibleSku,
        productMeta: [categoryPath || (visibleSku ? `货号 ${visibleSku}` : ""), variant ? `规格 ${variant}` : ""].filter(Boolean).join(" · "),
        detailMeta: [visibleSku ? `货号：${visibleSku}` : "", variant ? `规格 / 尺码：${variant}` : ""].filter(Boolean).join(" · "),
        pickerName: variant ? `${product.name} · ${variant}` : product.name,
        shortName: product.name.slice(0, 1),
      };
    });
  },

  isGeneratedOcrSku(sku) {
    return /^OCR-\d+-\d+-/i.test(String(sku || ""));
  },

  visibleProductSku(sku) {
    return this.isGeneratedOcrSku(sku) ? "" : String(sku || "");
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
          reject({ message: response.data?.error || "服务暂时不可用", statusCode: response.statusCode, errors: response.data?.errors || [] });
        },
        fail: (error) => reject({
          message: error.errMsg?.includes("timeout")
            ? "连接本机服务超时，请确认 pnpm dev 正在 3000 端口运行"
            : "无法连接服务，请检查网络或 API 地址",
        }),
      });
    });
  },
});
