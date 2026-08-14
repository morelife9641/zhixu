# 织序 Zhixu

织序是一个面向个体经营者与小微企业的模块化业务管理与工作流平台。企业可以按需启用库存、客户、招聘等业务模块，并在 Web 管理端与微信小程序之间共享同一套企业、成员、权限和业务数据。

## 仓库结构

```text
zhixu/
├── web/            # Next.js SaaS 管理端与移动端 API
└── miniprogram/    # 微信小程序项目
```

## 当前能力

- 手机号开发登录与企业初始化
- 企业级数据隔离、成员和基础角色权限
- 动态业务模块及小程序动态 tabBar
- 库存商品、分类、入库、出库、销售和业务流水
- CSV 批量导入与进货单 OCR 识别
- 客户管理与招聘管理基础模块
- Web 与小程序共用 PostgreSQL 数据和操作记录

## Web 开发

```bash
cd web
cp .env.example .env.local
pnpm install
pnpm db:migrate
pnpm dev
```

请在 `.env.local` 中配置数据库、认证、微信小程序和腾讯云服务参数。生产环境如需暂时保留固定验证码登录，可使用逗号分隔的 `DEV_PHONE_ALLOWLIST`，不要把真实手机号或密钥写进仓库。

## 小程序开发

1. 使用微信开发者工具打开 `miniprogram/` 目录。
2. 仓库中的 `project.config.json` 使用 `touristappid`，请在本机微信开发者工具中选择自己的小程序 AppID；不要提交 AppSecret。
3. 在 `miniprogram/miniprogram/app.js` 中配置可访问的 API 地址。
4. 执行 `npm install` 后，在开发者工具中选择“工具 -> 构建 npm”。
5. 本地调试时可在开发者工具中关闭合法域名校验；真机和正式环境必须使用已备案的 HTTPS 域名。

## 技术栈

- Next.js 15、React、TypeScript、Tailwind CSS
- PostgreSQL、Drizzle ORM
- 微信小程序原生框架、TDesign Miniprogram
- 腾讯云 COS 与表格 OCR

## 状态

项目仍处于产品开发阶段。当前重点是完成库存业务闭环，并逐步完善 CRM、招聘、模块配置和平台管理能力。
