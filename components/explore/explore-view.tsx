"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Compass, Loader2, Route, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { RelationGraph } from "@/components/graph/RelationGraph";
import { Card, CardContent } from "@/components/ui/card";
import { motion } from "framer-motion";
import type { GraphElements, GraphNodeData } from "@/lib/validators/graph";

export function ExploreView() {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<GraphNodeData[]>([]);
  const [searching, setSearching] = useState(false);
  const [target, setTarget] = useState<GraphNodeData | null>(null);
  const [querying, setQuerying] = useState(false);
  const [pathElements, setPathElements] = useState<GraphElements | null>(null);
  const [hops, setHops] = useState<number | null>(null);
  const [notFound, setNotFound] = useState(false);

  async function doSearch(q: string) {
    setQuery(q);
    if (q.trim().length === 0) {
      setResults([]);
      return;
    }
    setSearching(true);
    try {
      const res = await fetch(`/api/users/search?q=${encodeURIComponent(q)}`);
      if (res.ok) {
        const data = await res.json();
        setResults(data.users ?? []);
      }
    } finally {
      setSearching(false);
    }
  }

  async function findPath() {
    if (!target) {
      toast.error("请先选择目标用户");
      return;
    }
    setQuerying(true);
    setPathElements(null);
    setHops(null);
    setNotFound(false);
    try {
      const res = await fetch("/api/paths", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ targetUserId: target.id }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.message ?? "查询失败");
      }
      if (data.found === false) {
        setNotFound(true);
        toast.error("6 跳内未找到关联路径");
      } else {
        setPathElements(data.elements);
        setHops(data.hops);
        toast.success(`找到路径，共 ${data.hops} 跳`);
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "查询失败");
    } finally {
      setQuerying(false);
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <div>
        <h1 className="flex items-center gap-2 text-2xl font-bold">
          <Compass className="h-6 w-6 text-primary" />
          六度分隔探索
        </h1>
        <p className="text-sm text-muted-foreground">
          选择一个目标用户，查看你们之间的最短关联路径。
        </p>
      </div>

      <Card>
        <CardContent className="flex flex-col gap-3 p-4 md:flex-row md:items-center">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              placeholder="搜索目标用户"
              className="pl-9"
              value={query}
              onChange={(e) => doSearch(e.target.value)}
            />
          </div>
          <Button onClick={findPath} disabled={querying || !target}>
            {querying ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Route className="h-4 w-4" />
            )}
            查询路径
          </Button>
        </CardContent>

        {(searching || results.length > 0) && (
          <div className="flex flex-wrap gap-2 px-4 pb-3">
            {results.map((u) => (
              <button
                type="button"
                key={u.id}
                onClick={() => {
                  setTarget(u);
                  setQuery(u.label);
                  setResults([]);
                }}
                className={`flex items-center gap-2 rounded-full border p-1 pr-3 text-sm transition-colors ${
                  target?.id === u.id
                    ? "border-primary bg-primary/10"
                    : "hover:bg-accent"
                }`}
              >
                <Avatar className="h-6 w-6">
                  {u.avatarUrl ? <AvatarImage src={u.avatarUrl} /> : null}
                  <AvatarFallback className="text-xs">
                    {u.label.slice(0, 1)}
                  </AvatarFallback>
                </Avatar>
                {u.label}
              </button>
            ))}
          </div>
        )}

        {target && (
          <div className="border-t px-4 py-2 text-sm text-muted-foreground">
            目标用户：<span className="font-medium text-foreground">{target.label}</span>
          </div>
        )}
      </Card>

      {notFound && (
        <Card>
          <CardContent className="p-8 text-center text-muted-foreground">
            <p>在 6 跳内未找到关联路径。</p>
            <p className="mt-1 text-xs">
              你们之间可能尚未通过共同好友连接。
            </p>
          </CardContent>
        </Card>
      )}

      {pathElements && hops !== null && (
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4 }}
          className="flex flex-col gap-3"
        >
          <div className="flex items-center gap-3">
            <div className="rounded-full bg-primary/10 px-3 py-1 text-sm font-medium text-primary">
              {hops} 度分隔
            </div>
            <p className="text-sm text-muted-foreground">
              路径包含 {pathElements.nodes.length} 个节点，{pathElements.edges.length} 条关系
            </p>
          </div>
          <div className="h-[500px] rounded-lg border bg-card">
            <RelationGraph
              elements={pathElements}
              layout="breadthfirst"
              highlightPath={pathElements}
            />
          </div>

          {/* 路径节点序列 */}
          <Card>
            <CardContent className="p-4">
              <p className="mb-2 text-xs text-muted-foreground">关联链路</p>
              <div className="flex flex-wrap items-center gap-2 text-sm">
                {pathElements.nodes.map((n, i) => (
                  <div key={n.data.id} className="flex items-center gap-2">
                    <span
                      className={`rounded-md px-2 py-1 ${
                        i === 0 || i === pathElements.nodes.length - 1
                          ? "bg-primary/10 font-medium text-primary"
                          : "bg-muted"
                      }`}
                    >
                      {n.data.label}
                    </span>
                    {i < pathElements.nodes.length - 1 && (
                      <span className="text-muted-foreground">→</span>
                    )}
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </motion.div>
      )}
    </div>
  );
}
