"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Check, Clock, Loader2, Link2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Card, CardContent } from "@/components/ui/card";

export interface RequestItem {
  id: string;
  fromUserId: string;
  toUserId: string;
  status: "pending" | "accepted" | "rejected";
  relationshipLabel: string;
  visibilityLevel: string;
  createdAt: string;
  decidedAt: string | null;
  fromUser?: { id: string; name: string; image: string | null } | null;
  toUser?: { id: string; name: string; image: string | null } | null;
}

interface RequestsViewProps {
  initialRequests: RequestItem[];
  currentUserId: string;
}

const visibilityLabel: Record<string, string> = {
  immediate: "1 跳",
  "2-hop": "2 跳",
  "3-hop": "3 跳",
};

export function RequestsView({
  initialRequests,
  currentUserId,
}: RequestsViewProps) {
  const router = useRouter();
  const [requests, setRequests] = useState(initialRequests);
  const [acting, setActing] = useState<string | null>(null);

  async function act(id: string, status: "accepted" | "rejected") {
    setActing(id);
    try {
      const res = await fetch(`/api/requests/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      });
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data?.message ?? "操作失败");
      }
      toast.success(status === "accepted" ? "已接受关联" : "已拒绝");
      setRequests((prev) =>
        prev.map((r) =>
          r.id === id
            ? { ...r, status, decidedAt: new Date().toISOString() }
            : r
        )
      );
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "操作失败");
    } finally {
      setActing(null);
    }
  }

  const incoming = requests.filter((r) => r.toUserId === currentUserId);
  const outgoing = requests.filter((r) => r.fromUserId === currentUserId);

  function renderRow(r: RequestItem, isIncoming: boolean) {
    const other = isIncoming ? r.fromUser : r.toUser;
    const otherId = isIncoming ? r.fromUserId : r.toUserId;
    return (
      <Card key={r.id}>
        <CardContent className="flex items-center gap-3 p-4">
          <Avatar className="h-10 w-10">
            {other?.image ? <AvatarImage src={other.image} /> : null}
            <AvatarFallback>{other?.name?.slice(0, 1) ?? "?"}</AvatarFallback>
          </Avatar>

          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <p className="truncate font-medium">{other?.name ?? "未知用户"}</p>
              <StatusBadge status={r.status} />
            </div>
            <p className="text-xs text-muted-foreground">
              {isIncoming ? "向你发起" : "你向对方发起"} · {r.relationshipLabel} ·
              可见 {visibilityLabel[r.visibilityLevel] ?? r.visibilityLevel}
            </p>
          </div>

          <div className="flex shrink-0 gap-2">
            {r.status === "accepted" && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => router.push(`/graph/${otherId}`)}
              >
                <Link2 className="h-4 w-4" />
                查看图谱
              </Button>
            )}
            {isIncoming && r.status === "pending" && (
              <>
                <Button
                  size="sm"
                  onClick={() => act(r.id, "accepted")}
                  disabled={acting === r.id}
                >
                  {acting === r.id ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Check className="h-4 w-4" />
                  )}
                  接受
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => act(r.id, "rejected")}
                  disabled={acting === r.id}
                >
                  <X className="h-4 w-4" />
                  拒绝
                </Button>
              </>
            )}
            {!isIncoming && r.status === "pending" && (
              <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
                <Clock className="h-3 w-3" />
                等待对方确认
              </span>
            )}
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">关联请求</h1>
          <p className="text-sm text-muted-foreground">
            管理你与他人之间的关联确认
          </p>
        </div>
      </div>

      <Tabs defaultValue="incoming">
        <TabsList>
          <TabsTrigger value="incoming">收到的（{incoming.length}）</TabsTrigger>
          <TabsTrigger value="outgoing">发出的（{outgoing.length}）</TabsTrigger>
        </TabsList>
        <TabsContent value="incoming" className="space-y-2">
          {incoming.length === 0 ? (
            <EmptyHint text="暂无收到的请求" />
          ) : (
            incoming.map((r) => renderRow(r, true))
          )}
        </TabsContent>
        <TabsContent value="outgoing" className="space-y-2">
          {outgoing.length === 0 ? (
            <EmptyHint text="暂无发出的请求" />
          ) : (
            outgoing.map((r) => renderRow(r, false))
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
}

function StatusBadge({ status }: { status: RequestItem["status"] }) {
  const map = {
    pending: { text: "待处理", cls: "bg-yellow-100 text-yellow-700" },
    accepted: { text: "已确认", cls: "bg-green-100 text-green-700" },
    rejected: { text: "已拒绝", cls: "bg-gray-100 text-gray-500" },
  } as const;
  const s = map[status];
  return (
    <span className={`rounded-full px-2 py-0.5 text-[10px] font-medium ${s.cls}`}>
      {s.text}
    </span>
  );
}

function EmptyHint({ text }: { text: string }) {
  return (
    <div className="rounded-lg border border-dashed p-8 text-center text-sm text-muted-foreground">
      {text}
    </div>
  );
}
