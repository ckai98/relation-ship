"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Loader2, Search, UserPlus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import type { GraphNodeData } from "@/lib/validators/graph";
import type { VisibilityLevel } from "@/lib/validators/requests";

interface NewRequestDialogProps {
  trigger?: React.ReactNode;
}

export function NewRequestDialog({ trigger }: NewRequestDialogProps) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<GraphNodeData[]>([]);
  const [searching, setSearching] = useState(false);
  const [selected, setSelected] = useState<GraphNodeData | null>(null);
  const [relationshipLabel, setRelationshipLabel] = useState("朋友");
  const [visibility, setVisibility] = useState<VisibilityLevel>("immediate");
  const [submitting, setSubmitting] = useState(false);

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

  async function submit() {
    if (!selected) {
      toast.error("请先选择目标用户");
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch("/api/requests", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          toUserId: selected.id,
          relationshipLabel,
          visibilityLevel: visibility,
        }),
      });
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data?.message ?? "发起失败");
      }
      toast.success(`已向 ${selected.label} 发起关联请求`);
      reset();
      setOpen(false);
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "发起失败");
    } finally {
      setSubmitting(false);
    }
  }

  function reset() {
    setQuery("");
    setResults([]);
    setSelected(null);
    setRelationshipLabel("朋友");
    setVisibility("immediate");
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(v) => {
        setOpen(v);
        if (!v) reset();
      }}
    >
      <DialogTrigger asChild>
        {trigger ?? (
          <Button size="sm" variant="outline">
            <UserPlus className="h-4 w-4" />
            发起关联
          </Button>
        )}
      </DialogTrigger>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>发起新关联</DialogTitle>
          <DialogDescription>
            搜索平台用户并向对方发送关联确认请求，确认后双方图谱互可见。
          </DialogDescription>
        </DialogHeader>

        {!selected ? (
          <div className="space-y-3 py-2">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                placeholder="按昵称或邮箱搜索"
                className="pl-9"
                value={query}
                onChange={(e) => doSearch(e.target.value)}
              />
            </div>
            {searching && (
              <p className="text-sm text-muted-foreground">搜索中...</p>
            )}
            <div className="max-h-64 space-y-1 overflow-auto">
              {results.map((u) => (
                <button
                  type="button"
                  key={u.id}
                  onClick={() => setSelected(u)}
                  className="flex w-full items-center gap-3 rounded-md p-2 text-left hover:bg-accent"
                >
                  <Avatar className="h-8 w-8">
                    {u.avatarUrl ? <AvatarImage src={u.avatarUrl} /> : null}
                    <AvatarFallback>{u.label.slice(0, 1)}</AvatarFallback>
                  </Avatar>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">{u.label}</p>
                    {u.bio && (
                      <p className="truncate text-xs text-muted-foreground">
                        {u.bio}
                      </p>
                    )}
                  </div>
                </button>
              ))}
              {!searching && results.length === 0 && query.length > 0 && (
                <p className="py-4 text-center text-sm text-muted-foreground">
                  未找到用户
                </p>
              )}
            </div>
          </div>
        ) : (
          <div className="space-y-4 py-2">
            <div className="flex items-center gap-3 rounded-md bg-muted p-3">
              <Avatar className="h-10 w-10">
                {selected.avatarUrl ? (
                  <AvatarImage src={selected.avatarUrl} />
                ) : null}
                <AvatarFallback>{selected.label.slice(0, 1)}</AvatarFallback>
              </Avatar>
              <div className="min-w-0 flex-1">
                <p className="font-medium">{selected.label}</p>
                {selected.bio && (
                  <p className="truncate text-xs text-muted-foreground">
                    {selected.bio}
                  </p>
                )}
              </div>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setSelected(null)}
              >
                重选
              </Button>
            </div>

            <div className="space-y-2">
              <Label htmlFor="rel-label">关系标签</Label>
              <Input
                id="rel-label"
                value={relationshipLabel}
                onChange={(e) => setRelationshipLabel(e.target.value)}
                placeholder="朋友 / 同事 / 家人"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="vis">授权对方可见层级</Label>
              <Select
                id="vis"
                value={visibility}
                onChange={(e) =>
                  setVisibility(e.target.value as VisibilityLevel)
                }
              >
                <option value="immediate">仅直接关系（1 跳）</option>
                <option value="2-hop">2 跳内可见</option>
                <option value="3-hop">3 跳内可见</option>
              </Select>
              <p className="text-xs text-muted-foreground">
                对方将能看到你关系网络的 N 跳范围。
              </p>
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setOpen(false)}
              >
                取消
              </Button>
              <Button type="button" onClick={submit} disabled={submitting}>
                {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
                发送请求
              </Button>
            </DialogFooter>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
