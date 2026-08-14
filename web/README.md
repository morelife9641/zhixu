# FlowHub SaaS 业务管理平台

FlowHub 基于 [Next.js SaaS Starter](https://github.com/nextjs/saas-starter) 二次开发，目前由 **Web 管理后台、微信小程序和一套共享的 Next.js API** 组成。第一条已经跑通的业务线是库存管理。

```text
Web 管理后台 ─┐
              ├─ Next.js API ─ PostgreSQL / Neon
微信小程序 ───┘        ├─ 腾讯云 COS（图片）
                       └─ 腾讯云表格 OCR（进货单识别）
```

## 当前能力

- 手机号开发验证码登录，Web 与小程序复用同一用户身份
- 企业/门店工作区、多租户数据隔离、成员和角色权限
- Web 首次企业初始化，按行业自动创建分类并启用默认模块
- 商品、三级分类、规格/尺码、图片、低库存预警
- 入库、出库、销售、库存流水
- CSV 差异预览、编辑确认和批量导入
- 销售单/进货单图片 OCR，人工校对后确认入库
- 小程序与 Web 共用 PostgreSQL 数据
- 企业级操作日志，记录操作人、来源和业务详情
- 业务记录与系统记录分栏展示
- 团队级模块开关；库存已实现，CRM 与招聘目前为预留模块

## 项目位置

| 部分 | 本机目录 |
| --- | --- |
| Web、API、数据库 | `/Users/chengtingwei/Desktop/saas-starter-main` |
| 微信小程序 | `/Users/chengtingwei/WeChatProjects/miniprogram-4/miniprogram` |

## 文档

- [框架说明.md](./框架说明.md)：整个 Web + 小程序项目的完整说明
- [SaaS-能力覆盖地图.md](./SaaS-能力覆盖地图.md)：框架定位和未来可覆盖的业务场景
- [小程序 README](../../WeChatProjects/miniprogram-4/miniprogram/README.md)：小程序开发与联调说明

## 本地启动

项目使用 `pnpm`。如果终端提示找不到命令，先执行：

```bash
corepack enable
corepack prepare pnpm@latest --activate
```

安装依赖、迁移数据库并启动：

```bash
cd /Users/chengtingwei/Desktop/saas-starter-main
pnpm install
pnpm db:migrate
pnpm dev
```

默认打开 [http://localhost:3000](http://localhost:3000)。如果 3000 端口已被另一个 Next.js 进程占用，应先停止旧进程，不要同时启动两个实例。

小程序开发者工具打开：

```text
/Users/chengtingwei/WeChatProjects/miniprogram-4
```

小程序当前接口地址位于 `miniprogram/app.js`，本机模拟器联调使用 `http://127.0.0.1:3000`。

## 常用命令

```bash
pnpm dev          # 启动开发服务器
pnpm build        # TypeScript 与生产构建检查
pnpm db:generate  # 根据 schema.ts 生成迁移
pnpm db:migrate   # 将迁移应用到 PostgreSQL
pnpm db:studio    # 打开 Drizzle 数据库管理界面
```

## 环境变量

私密配置放在 Web 项目的 `.env`，不要提交 Git，也不要放进小程序代码。

```dotenv
POSTGRES_URL=
AUTH_SECRET=
BASE_URL=http://localhost:3000

# Stripe（暂未正式启用时可留空）
STRIPE_SECRET_KEY=
STRIPE_WEBHOOK_SECRET=

# 微信手机号授权
WECHAT_MINI_APP_ID=
WECHAT_MINI_APP_SECRET=

# 腾讯云 COS + OCR
TENCENT_SECRET_ID=
TENCENT_SECRET_KEY=
TENCENT_COS_BUCKET=
TENCENT_COS_REGION=ap-guangzhou
TENCENT_OCR_REGION=ap-guangzhou
```

修改 `.env` 后需要停止并重新执行 `pnpm dev`。

## 当前开发说明

- 本地手机号验证码固定为 `123456`，只在 `NODE_ENV=development` 生效，不是正式短信服务。
- 微信手机号授权需要真实小程序 AppID、AppSecret，并要求手机号已绑定现有账号。
- 小程序真机不能访问电脑自身的 `127.0.0.1`；真机联调需要同局域网地址或公网 HTTPS 域名。
- 所有业务查询必须按 `teamId` 过滤。这是当前多租户隔离的核心约束。
- `.env`、数据库连接串和云服务密钥属于敏感信息，泄露后应立即在对应控制台轮换。

最后更新：2026-08-10
