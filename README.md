# Relation Ship · 关系船

> 将你的社会关系像图数据库一样可视化，与朋友互相确认关联，探索「六度分隔理论」如何把世界连成一张网。

## 技术栈

- **框架**：Next.js 15 App Router + TypeScript
- **关系型数据库**：PostgreSQL + Drizzle ORM（账号 / 会话 / 关联请求）
- **图数据库**：Neo4j + neo4j-driver（关系图谱拓扑 + 最短路径查询）
- **鉴权**：Better Auth（邮箱密码 + Drizzle adapter）
- **可视化**：Cytoscape.js
- **UI**：Tailwind CSS + Shadcn/UI + Radix UI + Framer Motion
- **状态**：Zustand + TanStack Query + React Hook Form
- **校验**：Zod
- **Lint**：Biome

## 前置准备

1. PostgreSQL 实例（本地或云端，如 Neon / Supabase）
2. Neo4j 实例（本地或 [Neo4j Aura Free](https://neo4j.com/cloud/aura-free/)）
3. Node.js ≥ 20，推荐使用 pnpm

## 本地启动

```bash
# 1. 安装依赖
pnpm install

# 2. 复制环境变量模板并填入真实值
cp .env.example .env.local
#   编辑 .env.local：
#   DATABASE_URL=postgresql://...
#   BETTER_AUTH_SECRET=<运行 `openssl rand -hex 32` 生成>
#   NEO4J_URI=neo4j+s://...
#   NEO4J_USER=neo4j
#   NEO4J_PASSWORD=...
#   NEXT_PUBLIC_APP_URL=http://localhost:3000

# 3. 同步 PostgreSQL 表结构
pnpm db:push

# 4. 启动开发服务器
pnpm dev
```

打开 http://localhost:3000 即可。

## 环境变量说明

| 变量 | 说明 |
|------|------|
| `DATABASE_URL` | PostgreSQL 连接串 |
| `BETTER_AUTH_SECRET` | Better Auth 会话签名密钥（32 字符随机串） |
| `NEO4J_URI` | Neo4j 连接 URI（本地 `neo4j://localhost:7687`，Aura `neo4j+s://...`） |
| `NEO4J_USER` | Neo4j 用户名（通常 `neo4j`） |
| `NEO4J_PASSWORD` | Neo4j 密码 |
| `NEXT_PUBLIC_APP_URL` | 应用对外地址，用于 Better Auth 回调 |

## 核心功能

- **注册登录**：邮箱密码注册，自动在 Neo4j 创建 `:User` 节点
- **个人关系图**：添加外部联系人（`Contact` 节点），Cytoscape 可视化
- **关联确认**：向其他用户发起关联请求，对方接受后建立双向 `KNOWS` 边
- **受限查看**：按 `visibilityLevel`（1/2/3 跳）控制对方可见的关系范围
- **六度分隔**：输入目标用户，Cypher `shortestPath` 返回最短关联路径并高亮

## 项目结构

```
app/
  (auth)/          登录 / 注册
  (app)/           受保护的应用页面（dashboard / explore / requests / graph/[userId]）
  api/             API 路由（auth / graph / requests / paths / users）
lib/
  db/              Drizzle schema + client
  neo4j/           Neo4j driver + nodes/edges/paths
  services/        跨库一致性 service（关联确认等）
  validators/      Zod schemas
  cytoscape/       图谱样式
components/
  ui/              Shadcn/UI 组件
  graph/           RelationGraph / NodePanel / 对话框
  layout/          导航 / 用户菜单
stores/            Zustand
```

## 常用脚本

| 命令 | 说明 |
|------|------|
| `pnpm dev` | 启动开发服务器 |
| `pnpm build` | 生产构建 |
| `pnpm lint` | Biome 检查 |
| `pnpm format` | Biome 格式化 |
| `pnpm db:push` | 推送 schema 到 PostgreSQL |
| `pnpm db:studio` | Drizzle Studio 可视化数据库 |

## 数据库说明

### PostgreSQL（结构化业务数据）
- `user` / `session` / `account` / `verification`：Better Auth 管理
- `friend_request`：关联确认请求工单
- `visibility_rule`：可见性层级缓存

### Neo4j（关系图谱拓扑）
- `(:User {userId, name, avatarUrl, bio})`
- `(:Contact {contactId, ownerId, name, note})`：外部联系人占位节点
- `(:User)-[:KNOWS {relationshipLabel, visibilityLevel, confirmedAt}]->(:User)`：双向确认关系
- `(:User)-[:OWNS]->(:Contact)`：用户拥有该联系人

## 验证六度分隔

1. 注册用户 A、B、C
2. A↔C 关联，B↔C 关联
3. A 在 `/explore` 搜索 B 并查询路径
4. 应显示 `A → C → B`，2 度分隔
