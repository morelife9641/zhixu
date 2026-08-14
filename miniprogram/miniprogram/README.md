# 织序微信小程序

这是织序可自定义工作流系统的微信小程序前端。它不使用微信云开发数据库，也不直接连接 PostgreSQL；所有数据通过 Next.js 主工程的 `/api/mobile/*` 接口读写。

## 依赖的主工程

```text
/Users/chengtingwei/Desktop/saas-starter-main
```

先启动主工程：

```bash
cd /Users/chengtingwei/Desktop/saas-starter-main
pnpm dev
```

然后使用微信开发者工具打开：

```text
/Users/chengtingwei/WeChatProjects/miniprogram-4
```

## 当前功能

- 开发手机号验证码登录、微信手机号授权登录
- 新用户创建企业/门店或通过邀请码加入
- 创建企业后按行业自动启用默认库存模块
- 服装鞋包、食品饮料、通用零售分类初始化
- 商品新增、详情、编辑、删除、图片上传
- 同 SKU 多规格/尺码独立库存
- 入库、出库、销售和库存校验
- CSV 批量导入，先预览编辑再确认
- 图片 OCR 识别进货单，拆分尺码并人工校对
- 库存流水和企业操作记录
- 企业、当前账号、成员角色和分类设置
- 所有者、仓库管理员、普通成员三级权限

## 页面结构

目前只有一个主页面 `pages/index/index`：

| Tab | 内容 |
| --- | --- |
| 库存 | 数据概览、业务入口、商品列表 |
| 流水 | 库存流水、操作日志 |
| 设置 | 企业信息、当前账号、成员权限、分类管理 |

弹窗承载商品表单、商品详情、CSV 导入和 OCR 进货单确认。后续业务变多时应拆成独立页面和组件。

## 接口地址

接口基础地址在 `app.js`：

```js
globalData: {
  apiBaseUrl: "http://127.0.0.1:3000",
  authToken: "",
}
```

### 本地模拟器

微信开发者工具与 Next.js 在同一台 Mac 上时，可以使用 `http://127.0.0.1:3000`。开发阶段需要在开发者工具中关闭合法域名校验。

### 真机

真机中的 `127.0.0.1` 是手机本身，因此无法连接电脑。真机测试需要：

- 手机与 Mac 在同一局域网，临时使用 Mac 的局域网 IP；或
- 使用稳定的公网 HTTPS 地址；正式发布时配置微信合法域名。

## 登录

### 开发手机号登录

本地开发验证码固定为：

```text
123456
```

该接口只在 Next.js 开发环境开放。Token 保存到微信本地存储的 `flowhub_token`，请求时放在：

```http
Authorization: Bearer <token>
```

### 微信手机号授权

`getPhoneNumber` 得到的是一次性 code，小程序把它发给后端；后端使用 `.env` 中的 AppID/AppSecret 换取手机号。小程序代码里不保存 AppSecret。

当前要求微信手机号已经绑定系统账号和企业，否则不能直接登录。服务端配置：

```dotenv
WECHAT_MINI_APP_ID=
WECHAT_MINI_APP_SECRET=
```

## 角色权限

| 角色 | 库存操作 | 商品/图片 | 分类 | 成员权限 |
| --- | --- | --- | --- | --- |
| 企业所有者 | 可操作 | 可管理 | 可管理 | 可调整 |
| 仓库管理员 | 可操作 | 可管理 | 可管理 | 不可调整 |
| 普通成员 | 只读 | 只读 | 只读 | 不可调整 |

前端会隐藏无权限入口，Next.js API 还会再次校验角色。

## OCR 与图片

OCR 流程：

1. `wx.chooseMedia` 选择 JPG/PNG/BMP 图片。
2. `wx.uploadFile` 上传到 `/api/mobile/inventory/ocr`。
3. 后端存入 COS，并调用腾讯云表格 OCR。
4. 后端规则将表格整理成进货单草稿。
5. 小程序允许编辑商品、尺码、数量、单价、金额、日期和单位。
6. 用户二次确认后调用 `/api/mobile/inventory/purchase/import` 入库。

识别成功不等于已经入库。只有最后确认才会在数据库事务中修改库存和写入流水。

## CSV 导入

支持字段：

```text
商品名称, 商品编码, 单位, 初始库存, 预警库存, 商品分类
```

选择文件后先在弹窗编辑/删除，再由服务端检查新建、恢复、跳过和错误行。确认前不会写数据库。

## 核心文件

| 文件 | 作用 |
| --- | --- |
| `app.js` | API 地址和全局 Token |
| `app.json` | 页面注册和导航栏配置 |
| `pages/index/index.js` | 状态、接口请求、校验和交互逻辑 |
| `pages/index/index.wxml` | 登录、工作台、Tab 和弹窗结构 |
| `pages/index/index.wxss` | 全部小程序样式 |

## 联调排查

| 现象 | 常见原因 |
| --- | --- |
| `ERR_CONNECTION_CLOSED` | Next.js 未启动、地址失效或隧道已关闭 |
| `401` | Token 缺失/过期，退出后重新登录 |
| `403` | 当前企业角色没有操作权限 |
| OCR `502` | 腾讯云权限、地域、密钥或图片格式问题 |
| 模拟器能用、真机不能用 | 真机无法访问 Mac 的 `127.0.0.1` |
| 修改 `.env` 未生效 | Next.js 没有重启 |

不要在小程序里写入 `POSTGRES_URL`、腾讯云 SecretKey 或微信 AppSecret。

## 更完整的项目文档

查看 Web 主工程中的：

```text
/Users/chengtingwei/Desktop/saas-starter-main/框架说明.md
```

最后更新：2026-08-10
