# ERPNext 源码调研与织序应用报告

> 调研日期：2026-08-12  
> ERPNext 源码目录：`/Users/chengtingwei/Desktop/erpnext-develop`  
> 织序 Web 工程：`/Users/chengtingwei/Desktop/saas-starter-main`  
> 织序小程序：`/Users/chengtingwei/WeChatProjects/miniprogram-4/miniprogram`  
> 调研目标：理解 ERPNext 的架构和进销存核心设计，判断哪些思想适合织序、哪些能力应该后置、哪些代码不能直接搬用。

## 1. 结论先行

ERPNext 不是一个适合直接套皮修改的 Next.js 模板，而是一套成熟的、覆盖完整企业经营链路的 ERP 产品。它建立在 Frappe 全栈框架上，采用 Python 业务控制器、JSON `DocType` 元数据、JavaScript 表单逻辑和数据库单据模型共同驱动。

它对织序最大的价值，不是 UI，也不是直接复制代码，而是以下五套经过长期验证的业务设计：

1. **主数据、业务单据、库存事实、当前余额分层**。
2. **采购订单不等于入库，销售订单不等于出库**。
3. **提交后的业务事实通过反向记录修正，而不是静默覆盖**。
4. **商品规格、单位、仓库、批次和来源单据都是一等数据**。
5. **权限不只控制页面入口，还控制创建、提交、取消、修订等业务动作**。

织序当前方向是正确的：Next.js 负责 Web 和 API，小程序负责现场执行，PostgreSQL 是统一数据源，所有库存数据按 `teamId` 隔离。当前不应该迁移到 Frappe，也不应该把 ERPNext 整体二次开发成织序。正确做法是保留现有技术栈，提炼 ERPNext 的领域模型和业务不变量，在 TypeScript/PostgreSQL 中独立实现一套更轻、更适合中国小微企业的版本。

## 2. 本次阅读范围

本次不是只读 README，而是顺着一条真实业务链检查了源码：

```text
商品与规格
  -> 仓库
  -> 采购订单 / 销售订单
  -> 采购收货 / 销售交货 / 独立库存操作
  -> 库存台账
  -> 当前库存与预计库存
  -> 状态、权限、审计和报表
```

重点阅读位置包括：

| 主题 | ERPNext 源码位置 |
| --- | --- |
| 应用元信息与扩展点 | `erpnext/hooks.py` |
| 模块列表 | `erpnext/modules.txt` |
| Python 与依赖 | `pyproject.toml` |
| 商品 | `erpnext/stock/doctype/item/` |
| 商品规格 | `erpnext/controllers/item_variant.py` |
| 仓库 | `erpnext/stock/doctype/warehouse/` |
| 当前库存快照 | `erpnext/stock/doctype/bin/` |
| 通用库存操作 | `erpnext/stock/doctype/stock_entry/` |
| 库存台账 | `erpnext/stock/doctype/stock_ledger_entry/`、`erpnext/stock/stock_ledger.py` |
| 采购订单 | `erpnext/buying/doctype/purchase_order/` |
| 采购收货 | `erpnext/stock/doctype/purchase_receipt/` |
| 销售订单 | `erpnext/selling/doctype/sales_order/` |
| 销售交货 | `erpnext/stock/doctype/delivery_note/` |
| 单据状态联动 | `erpnext/controllers/status_updater.py` |
| 权限和业务事件 | `erpnext/hooks.py` 及各 DocType JSON 的 `permissions` |
| 初始化向导 | `erpnext/setup/setup_wizard/` |
| 库存工作台与报表 | `erpnext/stock/workspace/stock/`、`erpnext/stock/report/` |

源码包约 146 MB，包含约 2,929 个 Python 文件、640 个 DocType JSON、516 个 Python 测试文件和大量业务报表。当前目录没有 `.git`，因此它应该是下载后解压的源码包，无法从本地确认具体提交号，只能确认代码声明为 `17.x.x-develop`。

## 3. ERPNext 到底是什么

### 3.1 产品层

ERPNext 是覆盖企业资源管理的综合系统，源码中包括：

- 会计与付款
- 客户与销售
- 供应商与采购
- 商品、仓库与库存
- 制造、BOM 和工单
- 项目、资产、质量、支持工单
- 门户、通信、区域化、EDI 和第三方集成

这和织序第一阶段的定位不同。ERPNext 追求“企业经营全链条”，织序追求“个人经营者和小微企业能快速使用的模块化业务管理与工作流平台”。

### 3.2 技术层

ERPNext 不是独立运行的普通 Python 项目，它依赖 Frappe Framework。可以把关系理解为：

```text
Frappe Framework
  = Web 框架 + ORM + 元数据系统 + 权限 + 工作流 + 后台 UI + API + 任务调度

ERPNext
  = 建立在 Frappe 上的会计、采购、销售、库存、制造等业务应用
```

当前源码的主要技术信息：

| 项目 | 内容 |
| --- | --- |
| ERPNext 分支声明 | `17.x.x-develop` |
| Frappe 依赖 | `>=17.0.0-dev,<18.0.0` |
| Python 要求 | `>=3.14` |
| 后端业务 | Python |
| 模型定义 | JSON DocType + Python Controller |
| 传统表单交互 | JavaScript |
| 部分新界面 | Vue / Frappe UI |
| 许可证 | GNU GPL v3 |

### 3.3 DocType 是它的核心

ERPNext 中一个业务对象通常不是只有一张数据库表。以 `Item` 为例：

```text
item.json          字段、类型、必填、权限、命名、是否可提交
item.py            服务端校验、生命周期和业务规则
item.js            表单交互、按钮和联动
item_list.js       列表展示
item_dashboard.py  关联单据和业务入口
test_item.py       行为测试
```

Frappe 根据这些元数据提供通用表单、列表、权限、API、时间线和关联记录。它很强，但也把应用深度绑定在 Frappe 运行时中。

织序不适合现在就做一套通用 DocType 引擎。我们的业务模型还在形成期，先把商品、库存、采购、销售做正确，比先造低代码平台更重要。

## 4. ERPNext 的核心数据分层

ERPNext 最值得借鉴的是它没有用一张“商品表”同时承担所有职责。

### 4.1 主数据 Master Data

主数据表示长期存在、会被多个流程引用的对象：

- Item：库存管理的 SKU
- Item Group：商品分类
- Item Attribute：颜色、尺码等规格维度
- UOM：件、箱、千克等单位
- Warehouse：实体或虚拟仓库
- Customer：客户
- Supplier：供应商
- Price List / Item Price：价格体系

### 4.2 业务单据 Transaction Documents

业务单据表达“发生了什么业务约定或业务动作”：

- Purchase Order：向供应商确认采购
- Purchase Receipt：实际收到供应商货物
- Sales Order：确认客户需求
- Delivery Note：实际向客户交货
- Stock Entry：不依赖采购/销售的入库、出库、调拨等动作
- Stock Reconciliation：盘点和库存校准

### 4.3 库存事实 Ledger

`Stock Ledger Entry` 是库存事实台账。它记录：

- 商品、仓库
- 发生日期和时间
- 来源单据类型、单号、明细行 ID
- 本次数量变化
- 变化后的数量
- 入库/出库成本、估值单价
- 变化后的库存价值
- 批次和序列号
- 是否取消、是否调整

库存报表最终依赖这张台账，而不是依赖页面上的某个统计数字。

### 4.4 当前快照 Projection

`Bin` 表示唯一的“商品 + 仓库”组合，维护：

- `actual_qty`：实际在库
- `reserved_qty`：已预留
- `ordered_qty`：已采购未收货
- `planned_qty`：计划数量
- `projected_qty`：预计可用库存
- 当前估值和库存价值

它是为了快速读取而维护的快照，不是库存变化的唯一证据。需要追溯时仍然回到 `Stock Ledger Entry`。

## 5. 采购、销售和库存的真实关系

### 5.1 采购链路

```mermaid
flowchart LR
  MR["采购需求"] --> PO["采购订单"]
  PO --> PR1["部分收货"]
  PO --> PR2["继续收货"]
  PR1 --> SLE1["入库台账"]
  PR2 --> SLE2["入库台账"]
  PR1 --> PI["采购发票"]
  PR2 --> PI
```

关键规则：

- 采购订单提交后增加“在途/已订购数量”，不直接增加实际库存。
- 采购收货提交后才写入库存台账。
- 一张采购订单可以分多次收货。
- 订单明细保存 `received_qty`，订单保存 `per_received`。
- 采购收货可以独立创建，也可以引用采购订单。
- 退货通过负数量和 `return_against` 关联原收货单。

### 5.2 销售链路

```mermaid
flowchart LR
  Q["报价"] --> SO["销售订单"]
  SO --> DN1["部分交货"]
  SO --> DN2["继续交货"]
  DN1 --> SLE1["出库台账"]
  DN2 --> SLE2["出库台账"]
  DN1 --> SI["销售发票"]
  DN2 --> SI
```

关键规则：

- 销售订单默认不减少实际库存，可以按配置预留库存。
- 交货单提交后才写出库台账。
- 一张订单可以分批交付。
- 订单明细保存 `delivered_qty`，订单保存 `per_delivered`。
- 交货单允许不关联销售订单，源码 README 明确写的是 “optionally against a Sales Order”。
- 因此，小商家没有销售单时仍然可以直接出库；系统只需要把它记录为“独立出库”或“快速销售”。

### 5.3 非买卖库存操作

ERPNext 的 `Stock Entry` 支持多种用途，包括：

- Material Receipt：其他入库
- Material Issue：其他出库
- Material Transfer：仓库调拨
- Manufacture / Repack：制造和重包
- Receive from Customer：从客户收回
- Send to Subcontractor：发给分包商

织序第一阶段只需要抽取前三种，加上盘点调整：

```text
其他入库
其他出库
仓库调拨
盘点调整
```

销售、领用、损耗、活动赠品都可以造成出库，但业务原因不同。数据库中应该统一写库存台账，同时保留 `businessType` 或 `reasonCode`，不能只保存 `direction = out`。

## 6. 单据生命周期为什么重要

ERPNext 把单据分为两套状态：

### 6.1 文档状态

```text
Draft      草稿，可编辑
Submitted  已提交，已经产生正式业务影响
Cancelled  已取消，影响已被反向处理
```

可提交单据的 JSON 中声明 `is_submittable = 1`。采购订单、销售订单、采购收货、交货单和库存操作都是可提交单据。

### 6.2 业务状态

销售订单还会有：

```text
To Deliver and Bill
To Deliver
To Bill
Completed
On Hold
Closed
Cancelled
```

采购订单则有：

```text
To Receive and Bill
To Receive
To Bill
Completed
On Hold
Closed
Cancelled
```

文档状态回答“这份单据是否已经正式生效”，业务状态回答“这件业务完成到哪一步”。这两个概念不能合并成一个 `status` 字段。

### 6.3 取消不是删除

ERPNext 在采购收货、交货和库存操作取消时重新处理库存台账，并重算受影响的后续记录。它还处理负库存校验、倒填历史日期后的未来余额重算和并发重算锁。

织序第一阶段不必复制完整估值重算，但必须遵守：

- 已确认单据不能物理删除。
- 已确认的数量不能直接改写成另一个数。
- 撤销通过反向流水完成，并关联原单据。
- 每一次确认接口必须幂等，避免双击或网络重试造成重复库存。

## 7. 商品、规格和单位的设计

### 7.1 ERPNext 的商品实际是 SKU

ERPNext 的 `Item` README 直接说明：Item master 也叫 SKU。它支持模板商品和变体商品：

```text
模板商品：基础款 T 恤
属性：颜色、尺码
变体 SKU：基础款 T 恤 / 白色 / L
```

每个变体拥有独立 `item_code`，属性组合不能重复。模板和变体的关系通过 `variant_of` 表达。

### 7.2 单位不是字符串装饰

ERPNext 区分：

- 库存基本单位 `stock_uom`
- 采购单位 `purchase_uom`
- 销售单位 `sales_uom`
- 单位换算 `conversion_factor`

例如库存按“件”管理，采购按“箱”下单，`1 箱 = 24 件`。订单行同时保存用户操作单位、换算系数和库存单位数量。

织序当前的 `unit` 只是 `inventory_items` 上的字符串，足够支撑第一版，但当出现箱/件换算时会失真。建议先做企业级单位字典，后续再做商品单位换算，不要直接上 ERPNext 那么重的全局单位体系。

### 7.3 织序当前模型的问题

当前 `inventory_items` 同时保存：

- 商品名称
- SKU
- 规格字符串
- 分类
- 图片
- 单位
- 当前库存 `stock`

这在 MVP 中很快，但有三个限制：

1. “商品”和“SKU”无法分别管理，公共图片、描述、分类会重复。
2. 一个 SKU 只能有一个总库存，无法支持多个仓库/门店。
3. 当前库存和主数据耦合，难以校验台账与余额是否一致。

建议后续拆为：

```text
products             商品基础信息
product_variants     SKU 与规格组合
warehouses           仓库/门店
stock_balances       SKU + 仓库当前余额
stock_ledger_entries 库存变化事实
```

没有规格的商品仍创建一个默认 SKU，这样业务代码不需要到处判断“它到底有没有规格”。

## 8. 权限、工作流和审计

### 8.1 ERPNext 权限粒度

每个 DocType 可以按角色声明：

- read / write / create
- submit / cancel / amend
- report
- export / import
- print / email / share

例如销售经理可以创建、提交、取消和修订销售订单，库存用户通常只能读取订单但可以操作交货单。接口中还会再次调用权限检查，页面不可见不代表安全。

### 8.2 织序当前权限的优点和不足

当前已有：

- `owner`
- `warehouse_manager`
- `member`
- 小程序 API 对库存操作再次执行角色校验
- 数据读取和写入按当前 `teamId` 过滤

不足是权限仍是硬编码角色判断，例如 `canOperateInventory()`。模块增多以后会出现大量 `role === ...`。

建议逐步转成动作权限：

```text
inventory.item.read
inventory.item.manage
inventory.receipt.create
inventory.receipt.confirm
inventory.issue.create
inventory.issue.confirm
inventory.adjust.confirm
sales.order.manage
team.member.manage
```

预设角色只是这些权限的集合。第一版仍然给用户简单角色，不需要让每家企业逐项配置；底层先按动作判断，未来才能扩展自定义角色。

### 8.3 工作流不要过早通用化

ERPNext 的通用 Workflow 主要由 Frappe 提供，ERPNext 业务单据通过它增加审批。这个能力对织序有价值，但现在不应该直接做自由拖拽工作流。

更合适的顺序是：

1. 先把采购、销售、出入库的固定状态机做对。
2. 再加入可选的“确认前需要负责人审批”。
3. 等多个模块形成共同模式后，再抽象触发器、条件和动作。

### 8.4 审计要分两层

ERPNext 的核心 DocType 普遍开启 `track_changes`，状态改变还会加入时间线评论。织序当前有 `inventory_movements` 和 `activity_logs`，方向基本正确，但两者用途需要更明确：

- 库存台账：证明数量怎样变化，可用于重建余额。
- 操作日志：告诉人“谁在什么端做了什么”，适合阅读和安全审计。

操作日志可以保存自然语言摘要，但库存台账不能只靠自然语言 `note` 表达来源。

## 9. 报表和工作台值得学什么

ERPNext 库存模块不仅有一个总库存数字，还提供：

- Stock Balance：指定时间点库存余额
- Stock Ledger：逐笔库存台账
- Stock Ageing：库龄
- Projected Qty：预计库存
- Warehouse Wise Stock Balance：分仓库存
- Serial/Batch Traceability：批次和序列号追溯
- Reorder Level：补货建议
- Incorrect Balance / Invariant Check：数据一致性检查

织序第一阶段最应该先做的不是更多首页大卡片，而是三张可靠报表：

1. **库存余额表**：按 SKU、仓库显示当前库存和预警。
2. **库存台账表**：能按日期、商品、仓库、类型、单号、操作人筛选。
3. **收发汇总表**：某段时间入库、出库、销售出库、其他出库分别是多少。

ERPNext 的工作台采用“核心指标 + 主数据入口 + 业务单据入口 + 报表 + 设置”的结构。可以借鉴信息架构，但不建议照搬它密集的桌面 UI。织序面对的用户更轻量，小程序首页仍应以动作优先，Web 端以管理和追溯优先。

## 10. ERPNext 对织序最有帮助的部分

### 10.1 应立即采用的设计

| 设计 | 织序当前状态 | 建议 |
| --- | --- | --- |
| 订单与库存事实分离 | 销售接口直接扣库存并写订单行 | 引入销售单/出库单；快速销售在一次事务中生成两者 |
| 收货/交货允许独立发生 | 已有手动出入库 | 保留快速入口，但统一生成正式库存单据 |
| 商品与 SKU 分离 | 混在 `inventory_items` | 新模型中拆分，默认 SKU 兼容无规格商品 |
| 按仓库保存余额 | 只有商品总库存 | 加 `warehouses` 和 `stock_balances` |
| 台账是事实、余额是快照 | movement 与 item.stock 同时写 | 明确台账为事实源，余额在同一事务中更新并提供校验任务 |
| 单据头 + 明细行 | `inventory_orders` 一行一个商品 | 拆成 document + lines，支持一单多商品 |
| 草稿/确认/取消 | 当前接口直接生效 | 所有批量业务先保存草稿，确认后影响库存，取消生成反向台账 |
| 来源单据关联 | 只有 `referenceNo` 文本 | 增加 `sourceType/sourceId/sourceLineId` |
| 幂等提交 | OCR 按单号做部分防重 | 每次确认使用企业内唯一 `idempotencyKey`，所有入口统一防重 |
| 部分收货/部分交货 | 尚无 | 单据行保存 ordered/fulfilled/returned 数量 |
| 动作级权限 | 角色硬编码 | API 统一调用权限服务 |

### 10.2 第二阶段采用

- 多仓库调拨和在途状态
- 库存盘点单与差异调整
- 客户、供应商主数据
- 销售退货、采购退货
- 批次、保质期和临期提醒（食品行业优先）
- 预留库存、可用库存和预计库存
- 商品多单位及换算
- 自动补货规则
- 单据审批和待办
- 按业务对象展示关联单据和时间线

### 10.3 暂时不要做

- 完整总账、会计科目、税务和财务结账
- 制造、BOM、工序、产能和成本核算
- ERPNext 级别的库存估值和历史重算
- 完整的序列号/批次包体系
- 通用 DocType/低代码建模引擎
- 为所有行业一次性准备几百种配置
- 直接复制 ERPNext 的页面和代码

## 11. 推荐的织序目标模型

下面是适合织序第一阶段的轻量模型，不是 ERPNext 表结构的照搬。

```mermaid
erDiagram
  TEAMS ||--o{ PRODUCTS : owns
  PRODUCTS ||--o{ PRODUCT_VARIANTS : has
  TEAMS ||--o{ WAREHOUSES : owns
  PRODUCT_VARIANTS ||--o{ STOCK_BALANCES : has
  WAREHOUSES ||--o{ STOCK_BALANCES : contains

  TEAMS ||--o{ INVENTORY_DOCUMENTS : owns
  INVENTORY_DOCUMENTS ||--o{ INVENTORY_DOCUMENT_LINES : contains
  PRODUCT_VARIANTS ||--o{ INVENTORY_DOCUMENT_LINES : references
  WAREHOUSES ||--o{ INVENTORY_DOCUMENT_LINES : affects
  INVENTORY_DOCUMENT_LINES ||--o{ STOCK_LEDGER_ENTRIES : posts

  TEAMS ||--o{ PURCHASE_ORDERS : owns
  PURCHASE_ORDERS ||--o{ PURCHASE_ORDER_LINES : contains
  PURCHASE_ORDER_LINES ||--o{ INVENTORY_DOCUMENT_LINES : received_as

  TEAMS ||--o{ SALES_ORDERS : owns
  SALES_ORDERS ||--o{ SALES_ORDER_LINES : contains
  SALES_ORDER_LINES ||--o{ INVENTORY_DOCUMENT_LINES : delivered_as
```

### 11.1 库存单据建议

`inventory_documents`：

```text
id, teamId, documentNo
type: receipt | issue | transfer | adjustment
businessType: purchase | sale | return | loss | internal_use | gift | other
docStatus: draft | confirmed | cancelled
businessDate
sourceType, sourceId
counterpartyType, counterpartyId
createdBy, confirmedBy, cancelledBy
createdAt, confirmedAt, cancelledAt
remark, idempotencyKey
```

`inventory_document_lines`：

```text
documentId, variantId
fromWarehouseId, toWarehouseId
quantity, uomId, baseQuantity
unitPriceCents, amountCents
sourceLineId
```

`stock_ledger_entries`：

```text
teamId, variantId, warehouseId
documentId, documentLineId
quantityDelta, balanceAfter
occurredAt, createdAt
reversalOfEntryId
```

### 11.2 快速操作如何兼容规范单据

普通小店不应该被迫先学采购订单和销售订单。

```text
快速入库
  -> 自动创建已确认的“其他/采购入库单”
  -> 写入库台账

快速销售
  -> 自动创建已完成销售单
  -> 自动创建已确认销售出库单
  -> 写出库台账

普通出库
  -> 选择销售/领用/损耗/活动/其他
  -> 创建已确认出库单
  -> 写出库台账
```

以后启用“采购管理”或“销售管理”时，用户只是多了先建订单、分批履约和查看未完成量的能力，不需要迁移已有快速操作数据。

## 12. 对现有代码的具体判断

### 12.1 已经做对的部分

1. 所有核心库存数据都带 `teamId`，查询普遍同时校验资源与企业。
2. Web 和小程序通过同一套 Next.js API 和 PostgreSQL 协作，没有两套业务数据库。
3. 库存修改使用数据库事务和 `FOR UPDATE` 行锁，能避免常见并发超卖。
4. 出库前校验库存不足。
5. OCR 只生成可编辑草稿，用户确认后才写库存。
6. OCR/CSV 已有重复单号或差异预览意识。
7. 业务操作同时写库存流水和可读审计日志。
8. 模块开关属于企业，不属于个人用户。
9. 商品已经用 `sku + variant` 区分服装尺码库存。

### 12.2 当前最重要的技术债

1. `inventory_items.stock` 是单一总库存，无法自然扩展多仓库。
2. `inventory_movements` 缺少仓库、单据 ID、单据行 ID、变动后余额和反向记录。
3. `inventory_orders` 把一张订单拆成多条重复头信息，缺少订单头/明细行结构。
4. 手动销售接口在一次请求里直接“扣商品库存 + 写流水 + 写销售行”，无法支持草稿、分批发货或取消。
5. OCR 采购导入没有保存真正的采购收货单，只把单头信息拼进每一条流水的 `note`。
6. OCR 内部生成的临时 SKU 虽然在展示层隐藏，但仍混入正式商品身份。
7. 角色权限通过少量硬编码函数判断，扩展模块后会失控。
8. 小程序当前工作台仍集中在约 1,350 行的 `pages/index/index.js`，业务继续增长前必须按页面和服务拆分。
9. 小程序默认取用户第一条企业成员关系，还没有显式的当前企业上下文和切换能力。
10. Web 库存页仍是摘要页，没有商品、单据、仓库、台账的完整管理闭环。

## 13. 建议实施路线

### 阶段 0：先冻结业务规则

目标：在迁移数据库前统一术语和行为。

- 确定商品、SKU、仓库、库存单据、订单、台账的定义。
- 确定快速入库、快速出库、快速销售各自生成什么单据。
- 确定草稿、确认、取消的规则。
- 确定企业内唯一编号规则，例如 `RK-202608-0001`。
- 把上述规则写成可执行验收用例。

### 阶段 1：库存内核重构

目标：不新增复杂 UI，先保证数据结构可持续。

- 新建 `products`、`product_variants`、`warehouses`。
- 新建 `inventory_documents`、`inventory_document_lines`。
- 新建 `stock_ledger_entries`、`stock_balances`。
- 提供默认仓库，平滑迁移当前 `inventory_items.stock`。
- 所有确认操作统一走一个 `postInventoryDocument()` 领域服务。
- 加唯一幂等键、行锁和库存不足校验。
- 加“台账求和 == 当前余额”的一致性测试。

### 阶段 2：把现有入口接到新内核

目标：用户界面基本不变，底层改为正式单据。

- 手动入库/出库生成库存单据。
- OCR 进货单先保存草稿收货单，再确认入库。
- CSV 初始库存生成初始化/盘点单，不直接重置 `stock`。
- 快速销售生成销售记录和销售出库单。
- 流水页面改从台账读取，操作日志继续从审计表读取。

### 阶段 3：Web 端补齐管理能力

目标：Web 成为管理和追溯中心。

- 商品与 SKU 列表/详情。
- 仓库与分仓余额。
- 入库单、出库单列表/详情和取消。
- 库存台账筛选和导出。
- 客户、供应商基础资料。
- 成员动作权限和操作时间线。

### 阶段 4：采购和销售履约

目标：在快速操作之上增加规范流程。

- 采购订单、部分收货、完成和关闭。
- 销售订单、部分交货、完成和关闭。
- 采购退货、销售退货。
- 待收货、待发货工作台。
- 开关决定是否要求先有订单，不影响快速操作默认可用。

### 阶段 5：行业增强与工作流

目标：形成模块化差异，而不是复制多套系统。

- 服装：颜色/尺码矩阵。
- 食品：批次、生产日期、保质期、临期提醒。
- 零售：条码、快速盘点。
- 批发：客户价、整箱/散件换算、欠款记录。
- 需要时加入审批、通知、自动补货和自动化规则。

## 14. 两端职责建议

### Web 管理端

- 主数据批量维护
- 单据列表、详情、关联和追溯
- 仓库、分类、单位和模块配置
- 成员、角色和审批规则
- 报表、导出和异常检查
- 大批量导入和历史修正

### 微信小程序

- 快速入库、出库、销售
- 扫码、拍照 OCR、现场盘点
- 待收货、待发货、待审批
- 单据草稿校对和确认
- 查看 SKU 即时库存和最近流水

业务规则必须在服务端领域服务中实现，不能分别在 Web 和小程序写两套扣库存逻辑。两端只是不同交互入口。

## 15. 许可证和二次开发边界

ERPNext 当前源码声明为 GNU GPL v3。这不是“随便复制后闭源”的宽松许可证。

对织序最稳妥的方式是：

- 可以研究它的产品结构、业务概念和公开行为。
- 可以独立设计相同领域问题的解决方案。
- 不直接复制 ERPNext/Frappe 的受保护源码到织序。
- 不把 ERPNext 代码换名后作为织序私有产品发布。
- 如果未来决定真正 fork ERPNext 并对外分发，应在发布前做专门的许可证合规审查。

本文是工程层面的风险提示，不替代正式法律意见。

## 16. 最终建议

ERPNext 证明了一件对织序很重要的事：库存、采购、销售并不是三个割裂模块，而是通过“主数据 + 单据 + 履约 + 台账”关联起来的一套系统。

但 ERPNext 也展示了另一面：如果一开始就把会计、制造、税务、估值、全球区域化全部装进来，产品会迅速变得非常重。织序的机会不是做一个更小的 ERPNext，而是把其中最可靠的业务骨架做成小微企业能在十分钟内开始使用的产品。

建议接下来的开发主线固定为：

```text
先重构库存内核
  -> 再让现有小程序入口全部走正式单据
  -> 补齐 Web 管理和追溯
  -> 加采购/销售的分批履约
  -> 最后再做行业增强和可配置工作流
```

其中最先应该落地的任务是：**确定新库存数据模型和兼容迁移方案，在不破坏现有真实数据的前提下，把“直接修改商品 stock”改为“确认库存单据并写台账”。**
