import neo4j, { type Driver, type Session } from "neo4j-driver";

/**
 * Neo4j driver 单例
 * 在 dev 热重载下复用全局实例，避免连接泄漏
 */
const globalForNeo4j = globalThis as unknown as {
  neo4jDriver?: Driver;
};

function createDriver(): Driver {
  const uri = process.env.NEO4J_URI;
  const user = process.env.NEO4J_USER;
  const password = process.env.NEO4J_PASSWORD;
  if (!uri || !user || !password) {
    throw new Error(
      "缺少 Neo4j 环境变量（NEO4J_URI / NEO4J_USER / NEO4J_PASSWORD）"
    );
  }
  return neo4j.driver(uri, neo4j.auth.basic(user, password));
}

export const driver: Driver =
  globalForNeo4j.neo4jDriver ?? createDriver();

if (process.env.NODE_ENV !== "production") {
  globalForNeo4j.neo4jDriver = driver;
}

/** 执行只读查询并自动关闭 session */
export async function readQuery<T = unknown>(
  cypher: string,
  params: Record<string, unknown> = {}
): Promise<T[]> {
  const session = driver.session({ defaultAccessMode: neo4j.session.READ });
  try {
    const result = await session.run(cypher, params);
    return result.records.map((r) => r.toObject()) as T[];
  } finally {
    await session.close();
  }
}

/** 执行写操作并自动关闭 session */
export async function writeQuery<T = unknown>(
  cypher: string,
  params: Record<string, unknown> = {}
): Promise<T[]> {
  const session = driver.session({ defaultAccessMode: neo4j.session.WRITE });
  try {
    const result = await session.run(cypher, params);
    return result.records.map((r) => r.toObject()) as T[];
  } finally {
    await session.close();
  }
}

/** 在事务中执行多个写操作 */
export async function withWriteSession<T>(
  fn: (session: Session) => Promise<T>
): Promise<T> {
  const session = driver.session({ defaultAccessMode: neo4j.session.WRITE });
  try {
    return await fn(session);
  } finally {
    await session.close();
  }
}

export { neo4j };
