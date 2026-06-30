# Relation Ship —— MVP 实施计划

> 项目名取自 relationship 的拆词「关系船」：让每个用户的社会关系像图数据库一样在「船」上可视化了，并通过用户之间的关联确认，最终验证「六度分隔理论」——世界上任意两人最多通过 6 步即可连接。

---

## 一、Summary 摘要

构建一个 Next.js App Router 全栈 Web 应用，用户登录后能以图数据库（Neo4j）的方式管理自己的社会关系，并能向其他用户发起关联确认请求；关联建立后，双方可在受限权限下浏览对方的关系网络；最终提供「六度分隔」路径查询与可视化，展示任意两个用户之间的最短关联链路。

第一版 MVP 聚焦**最小闭环**：注册登录 → 个人关系图 CRUD → 关联确认 → 受限查看对方图谱 → 六度路径查询展示。

---

## 二、Current State Analysis 当前状态分析

- 项目根目录 `d:\dev\relation-ship` **完全为空**，无任何已有代码、配置或依赖。
- 属于从零搭建，无遗留代码约束，可自由选择最佳实践目录结构与技术栈。
- 用户已确认技术菜单（按需选用，非全部启用）。

### 技术选型确认表

| 领域 | 选型 | 用途 |
|------|------|------|
| 框架 | Next.js 15 App Router + TypeScript | 全栈、RSC、Server Actions |
| 关系型 DB | PostgreSQL + Drizzle ORM | 用户、会话、关联请求等结构化数据 |
| 图 DB | Neo4j + neo4j-driver | 关系图谱拓扑、最短路径查询 |
| 鉴权 | Better Auth (Drizzle adapter) | 注册/登录/会话 |
| 可视化 | Cytoscape.js | 关系图谱渲染与路径高亮 |
| UI | Tailwind CSS + Shadcn/UI + Radix UI + Framer Motion | 界面与动效 |
| 状态 | Zustand + TanStack Query + React Hook Form | 客户端状态、服务端缓存、表单 |
| 校验 | Zod | 全链路类型校验 |
| Lint | Biome | 代码风格与格式化 |
| 暗色主题 | Next-themes | 后续接入 |
| 国际化 | Next-intl | 后续接入（MVP 默认中文） |

### 双数据库职责划分（关键决策）

- **PostgreSQL (Drizzle)**：账号、Better Auth 会话、关联请求工单、可见性权限规则等「行级业务数据」。
- **Neo4j**：关系图谱拓扑——节点 `(:User)` / `(:Contact)` 与关系 `[:KNOWS]`，承载六度分隔的 `shortestPath` 查询。
- 两库通过 `userId` 强关联：注册时在 PG 建账号，同步在 Neo4j 创建对应 `:User` 节点。

---

## 三、Proposed Changes 提议变更

### 3.1 项目骨架

```
relation-ship/
├── app/
│   ├── (auth)/
│   │   ├── login/page.tsx
│   │   └── register/page.tsx
│   ├── (app)/
│   │   ├── layout.tsx              # 已登录布局 + 导航
│   │   ├── dashboard/page.tsx       # 个人关系图主页
│   │   ├── graph/[userId]/page.tsx  # 查看他人受限图谱
│   │   ├── explore/page.tsx         # 六度分隔探索
│   │   └── requests/page.tsx        # 关联请求管理
│   ├── api/
│   │   ├── auth/[...all]/route.ts   # Better Auth handler
│   │   ├── graph/route.ts           # 个人图谱 CRUD
│   │   ├── graph/edges/route.ts
│   │   ├── requests/route.ts        # 关联请求
│   │   ├── requests/[id]/route.ts
│   │   └── paths/route.ts           # 六度路径查询
│   ├── layout.tsx
│   └── globals.css
├── lib/
│   ├── auth.ts                      # Better Auth 配置
│   ├── db/
│   │   ├── index.ts                 # Drizzle client
│   │   └── schema.ts                # PG schema
│   ├── neo4j/
│   │   ├── index.ts                 # driver 单例
│   │   ├── nodes.ts                 # 节点操作
│   │   ├── edges.ts                 # 关系操作
│   │   └── paths.ts                 # shortestPath 查询
│   └── validators/
│       ├── graph.ts                 # Zod schemas
│       └── requests.ts
├── components/
│   ├── ui/                          # Shadcn/UI 组件
│   ├── graph/
│   │   ├── RelationGraph.tsx        # Cytoscape 封装
│   │   ├── NodePanel.tsx            # 节点详情/编辑
│   │   └── PathHighlight.tsx        # 路径高亮插件
│   ├── auth/
│   └── layout/
├── stores/
│   └── graph-store.ts               # Zustand: 选中节点/编辑状态
├── messages/                        # i18n (后续)
├── drizzle.config.ts
├── biome.json
├── .env.example
├── package.json
└── README.md
```

### 3.2 数据模型设计

#### PostgreSQL (Drizzle schema)

```ts
// users 由 Better Auth 管理，此处仅示意
users: { id, email, name, avatarUrl, bio, createdAt }

friendRequests: {
  id, fromUserId, toUserId,
  status: 'pending' | 'accepted' | 'rejected',
  visibilityLevel: 'immediate' | '2-hop' | '3-hop',  // 授权对方可见的层级
  relationshipLabel: string,  // '朋友' / '同事' / '家人'...
  createdAt, decidedAt
}

visibilityRules: {
  id, ownerId, viewerId, maxHop, expiresAt  // 缓存可见性策略
}
```

#### Neo4j (Cypher schema)

```cypher
// 节点
(:User {userId, name, avatarUrl, bio})
(:Contact {contactId, ownerId, name, note})  // 用户自建的外部联系人占位节点

// 关系
(:User)-[:KNOWS {confirmedAt, relationshipLabel, visibilityLevel, direction}]->(:User)
(:User)-[:OWNS]->(:Contact)                    // 用户拥有该外部联系人
(:User)-[:KNOWS {manual: true}]->(:Contact)    // 用户与外部联系人的关系
```

### 3.3 核心功能流

#### 流程 1：注册 → 同步图谱
1. Better Auth 在 PG 创建 `users` 记录
2. 触发 hook（`auth.tables.users.onInsert` 或 Server Action 后置）调用 `neo4j.nodes.createUserNode(userId)`
3. Neo4j 执行 `CREATE (:User {userId, name, ...})`

#### 流程 2：个人关系图 CRUD
- 添加关系：用户可在自己图上创建 `Contact` 节点（非平台用户）或直接发起对平台用户的关联请求
- 删除/编辑：API 校验 `ownerId === session.user.id` 后修改 Neo4j
- API：`POST/DELETE/PATCH /api/graph/*`

#### 流程 3：关联确认
1. A 调用 `POST /api/requests` { toUserId, relationshipLabel, visibilityLevel }
2. PG 写 `friendRequests(status='pending')`
3. B 在 `/requests` 接受 → `PATCH /api/requests/[id]` { status:'accepted' }
4. 服务端在 Neo4j 创建**双向**边：
   ```cypher
   MATCH (a:User {userId:$a}), (b:User {userId:$b})
   CREATE (a)-[:KNOWS {confirmedAt:$ts, relationshipLabel:$label, visibilityLevel:$level}]->(b)
   CREATE (b)-[:KNOWS {confirmedAt:$ts, relationshipLabel:$label, visibilityLevel:$level}]->(a)
   ```

#### 流程 4：受限查看对方图谱
- A 访问 `/graph/[B]`：API 查询 B 的图谱，但根据 `friendRequests.visibilityLevel` 截断跳数
- Cypher：
  ```cypher
  MATCH (b:User {userId:$b})-[r:KNOWS*1..$maxHop]-(n)
  WHERE all(rel IN r WHERE rel.visibilityLevel >= $hop)
  RETURN n, r
  ```

#### 流程 5：六度分隔路径查询
- A 在 `/explore` 输入目标用户 B
- API `POST /api/paths` { targetUserId }
- Cypher 最短路径：
  ```cypher
  MATCH p = shortestPath((a:User {userId:$a})-[:KNOWS*..6]-(b:User {userId:$b}))
  RETURN p
  ```
- 返回节点 + 关系列表，前端 Cytoscape 高亮渲染，Framer Motion 做逐跳动画

### 3.4 Cytoscape.js 可视化设计

- `RelationGraph.tsx`：封装 Cytoscape 实例，props 接收 elements、layout、highlightPath
- 布局：`concentric`（个人图中心）或 `breadthfirst`（六度路径）
- 交互：节点点击 → Zustand `graph-store` 记录 → `NodePanel` 显示详情/编辑
- 路径高亮：`PathHighlight` 通过 `cy.elements().addClass('highlighted')` + CSS 动画
- 样式：节点圆形 + 头像（`background-image`），边按 `relationshipLabel` 着色

### 3.5 鉴权与权限

- Better Auth 配置 `emailAndPassword` + `session`
- 中间件 `middleware.ts` 保护 `(app)` 路由组
- API 路由统一通过 `auth.api.getSession()` 校验
- 资源所有权校验：所有图谱操作前 `assertOwner(userId, resourceId)`

---

## 四、Assumptions & Decisions 假设与决策

### 关键决策
1. **双数据库**：PG 存业务/鉴权数据，Neo4j 存图谱拓扑。Neo4j 不用 Drizzle（Drizzle 仅支持 SQL），改用官方 `neo4j-driver`。
2. **关联是双向的**：六度分隔理论本质是无向图，`KNOWS` 边成对创建以简化查询。
3. **外部联系人占位节点**：用户可添加非平台用户作为 `Contact` 节点，使图谱更丰富，但 `Contact` 不参与跨用户连接。
4. **可见性以跳数控制**：`visibilityLevel: immediate | 2-hop | 3-hop` 决定对方能看到几层关系。
5. **MVP 不做支付/邮件/博客/文档/i18n/分析**：这些属于后续阶段，先保证核心闭环。
6. **Next.js App Router + Server Actions**：优先用 Server Actions 简化 API 路由，必要时仍保留 REST 端点（如 Better Auth handler）。
7. **默认中文 UI**：i18n 后续接入 Next-intl。

### 假设
- 本地或云端已有 PostgreSQL 与 Neo4j 实例（用户自备连接串）。
- 部署目标为 Vercel + Neo4j Aura + PG（Neon/Supabase）。
- 单用户关系规模 MVP 阶段 < 1000 节点，无需分页。

---

## 五、Verification 验证步骤

### 单元/集成
- Zod schema 校验：API 入参全部通过 Zod 解析
- Drizzle schema 通过 `drizzle-kit push` 同步 PG
- Neo4j Cypher 通过 `neo4j-driver` 单元测试验证 `shortestPath` 返回结构

### 手动验证（端到端）
1. 注册两个用户 A、B，确认 PG 与 Neo4j 均创建对应节点
2. A 添加 3 个外部 `Contact` 节点，图谱正确渲染
3. A 向 B 发起关联请求，B 在 `/requests` 接受
4. A 访问 `/graph/[B]`，能看到 B 的 1 跳关系；B 同样可看 A
5. 注册第三个用户 C，A 与 C 关联，B 与 C 关联
6. A 在 `/explore` 查询到 B 的路径：A → C → B，高亮动画正确
7. 调整 visibilityLevel 为 `immediate`，A 只能看 B 的直接关系，看不到 C
8. 删除关联：边在 Neo4j 消失，对方图谱访问返回 403

### 完成标准
- 所有 7 项手动验证通过
- Biome lint 无错误
- `pnpm build` 通过
- README 含本地启动说明（PG/Neo4j 环境变量）

---

## 六、任务清单

### 阶段 1：项目初始化
- [ ] **任务 1.1**：`pnpm create next-app@latest relation-ship --typescript --app --tailwind --biome`（在 d:\dev\relation-ship 内初始化）
  - 输入：空目录
  - 输出：可运行的 Next.js 空壳
- [ ] **任务 1.2**：安装核心依赖：`drizzle-orm` `pg` `better-auth` `neo4j-driver` `zod` `cytoscape` `@tanstack/react-query` `zustand` `react-hook-form` `framer-motion` `next-themes`
- [ ] **任务 1.3**：初始化 Shadcn/UI：`pnpm dlx shadcn@latest init`，添加组件 `button` `input` `card` `dialog` `avatar` `form` `toast` `tabs`
- [ ] **任务 1.4**：配置 `biome.json`、`.env.example`（含 `DATABASE_URL`、`BETTER_AUTH_SECRET`、`NEO4J_URI`、`NEO4J_USER`、`NEO4J_PASSWORD`）
- [ ] **任务 1.5**：建立目录结构骨架（见 3.1）

### 阶段 2：鉴权与数据层
- [ ] **任务 2.1**：编写 `lib/db/schema.ts`（users / friendRequests / visibilityRules）
- [ ] **任务 2.2**：配置 `drizzle.config.ts`，`pnpm drizzle-kit push` 同步 PG
- [ ] **任务 2.3**：配置 `lib/auth.ts` Better Auth（emailAndPassword + Drizzle adapter）
- [ ] **任务 2.4**：`app/api/auth/[...all]/route.ts` 暴露 Better Auth handler
- [ ] **任务 2.5**：`app/(auth)/login` 与 `register` 页面（React Hook Form + Zod）
- [ ] **任务 2.6**：`middleware.ts` 保护 `(app)` 路由
- [ ] **任务 2.7**：注册成功后 hook 同步创建 Neo4j `:User` 节点

### 阶段 3：Neo4j 图谱层
- [ ] **任务 3.1**：`lib/neo4j/index.ts` driver 单例 + session helper
- [ ] **任务 3.2**：`lib/neo4j/nodes.ts`：createUserNode / createContactNode / deleteNode / updateNode
- [ ] **任务 3.3**：`lib/neo4j/edges.ts`：createKnowsEdge / deleteEdge / listNeighbors(userId, maxHop)
- [ ] **任务 3.4**：`lib/neo4j/paths.ts`：shortestPath(a, b, maxHop=6) 返回节点和边列表
- [ ] **任务 3.5**：编写 Zod validators `lib/validators/graph.ts` `requests.ts`

### 阶段 4：图谱 CRUD API
- [ ] **任务 4.1**：`POST /api/graph/nodes` 添加 Contact 节点
- [ ] **任务 4.2**：`PATCH/DELETE /api/graph/nodes/[id]`
- [ ] **任务 4.3**：`POST /api/graph/edges`（仅 Contact 节点；User-User 关联走请求流）
- [ ] **任务 4.4**：`GET /api/graph` 返回当前用户完整个人图

### 阶段 5：关联请求系统
- [ ] **任务 5.1**：`POST /api/requests` 创建请求（status=pending）
- [ ] **任务 5.2**：`GET /api/requests` 列出收发请求
- [ ] **任务 5.3**：`PATCH /api/requests/[id]` 接受/拒绝
- [ ] **任务 5.4**：接受时在 Neo4j 创建双向 `KNOWS` 边并写 `visibilityRules`
- [ ] **任务 5.5**：`app/(app)/requests/page.tsx` 请求管理 UI

### 阶段 6：可视化组件
- [ ] **任务 6.1**：`components/graph/RelationGraph.tsx`：Cytoscape 封装，接收 elements + layout，暴露 onSelect
- [ ] **任务 6.2**：Cytoscape stylesheet（节点头像、边颜色、高亮 class）
- [ ] **任务 6.3**：`components/graph/NodePanel.tsx`：选中节点详情 + 编辑表单
- [ ] **任务 6.4**：`components/graph/PathHighlight.tsx`：路径高亮 + Framer Motion 逐跳动画
- [ ] **任务 6.5**：`stores/graph-store.ts` Zustand：selectedNodeId、editing、path

### 阶段 7：页面整合
- [ ] **任务 7.1**：`app/(app)/dashboard/page.tsx`：个人关系图 + 添加节点按钮
- [ ] **任务 7.2**：`app/(app)/graph/[userId]/page.tsx`：查看他人受限图谱（按 visibilityLevel 截断）
- [ ] **任务 7.3**：`app/(app)/explore/page.tsx`：选择目标用户 → 调 `/api/paths` → 渲染高亮路径
- [ ] **任务 7.4**：`app/(app)/layout.tsx`：导航 + 用户菜单 + 暗色主题切换

### 阶段 8：收尾
- [ ] **任务 8.1**：TanStack Query 客户端配置 + 数据获取 hooks
- [ ] **任务 8.2**：错误处理与 toast 通知
- [ ] **任务 8.3**：README 含本地启动步骤与环境变量说明
- [ ] **任务 8.4**：Biome 全量检查通过 + `pnpm build` 通过
- [ ] **任务 8.5**：执行第五节 7 项手动端到端验证

---

## 七、思考过程

### 第一性原理分析
六度分隔理论的本质是「无向图最短路径」问题。Neo4j 原生支持 Cypher `shortestPath`，是最自然的存储引擎。但用户账号、会话、请求工单这类「行级业务数据」用关系型数据库更顺手（且 Better Auth 强依赖 SQL adapter）。因此**双库并存**是必然——不要试图用一个数据库解决所有问题。

关联确认机制是六度分隔能成立的前提：边必须是双方共识，否则会出现虚假连接污染路径。因此 MVP 必须强制 `friendRequests` 双向确认流程。

可见性层级是「让用户敢于建图」的关键：如果一旦关联对方就能看到自己全部关系，会严重抑制分享意愿。`visibilityLevel` 让用户掌控数据暴露范围。

### 备选方案对比

| 决策点 | 方案 A | 方案 B | 选择 | 理由 |
|--------|--------|--------|------|------|
| 图存储 | Neo4j | PG 递归 CTE | A | 用户已选；六度路径查询性能与表达力更佳 |
| ORM | Drizzle | Prisma | A | 用户指定；更轻量、类型推导好 |
| 鉴权 | Better Auth | NextAuth | A | 用户指定；更现代、对 Drizzle 友好 |
| 可视化 | Cytoscape | React Flow | A | 用户指定；专业图算法布局更适合关系网络 |
| 关联边方向 | 单向 | 双向 | B | 六度分隔无向图语义，双向边简化查询 |
| 外部联系人 | 不支持 | Contact 占位节点 | B | 让图谱更丰富，提升真实感 |

### 风险评估

1. **Neo4j Aura 免费版资源有限**：MVP 阶段够用，但生产规模需评估。缓解：监控查询性能，必要时升级。
2. **Cytoscape.js 与 React 集成**：Cytoscape 是命令式 API，需小心在 React 中通过 `useRef` + `useEffect` 管理生命周期，避免重复初始化。缓解：在 `RelationGraph.tsx` 中严格管理 `cy` 实例，卸载时 `cy.destroy()`。
3. **Server Actions vs REST 边界**：Better Auth 必须 REST handler，图谱操作可走 Server Actions 简化代码。缓解：统一原则——「外部 SDK 强制 REST 的用 REST，其余用 Server Actions」。
4. **可见性规则一致性**：PG 的 `visibilityRules` 与 Neo4j 边的 `visibilityLevel` 必须同步，否则会出现权限漂移。缓解：所有变更走单一 service 函数，事务式同步双库。
5. **路径查询的性能**：当全平台用户规模变大时，`shortestPath` 可能变慢。缓解：MVP 阶段限制 `maxHop=6` 并加 `userId` 索引；后续可加缓存或预计算。

### 非目标（明确排除）
- 支付、邮件、博客、文档、i18n、Analytics（后续阶段）
- 推荐算法、关系强度评分
- 移动端原生 App
- 实时协作编辑图谱
