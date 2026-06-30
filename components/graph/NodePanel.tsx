"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Loader2, Pencil, Trash2, X, User as UserIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import type { GraphNodeData } from "@/lib/validators/graph";

interface NodePanelProps {
  node: GraphNodeData | null;
  canEdit?: boolean;
  onClose?: () => void;
  onChanged?: () => void;
}

/** 选中节点的详情面板 + Contact 编辑/删除 */
export function NodePanel({ node, canEdit, onClose, onChanged }: NodePanelProps) {
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState("");
  const [note, setNote] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  function startEdit() {
    if (!node) return;
    setName(node.label);
    setNote(node.note ?? "");
    setEditing(true);
  }

  async function saveEdit() {
    if (!node) return;
    setSubmitting(true);
    try {
      const res = await fetch(`/api/graph/nodes/${node.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, note }),
      });
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data?.message ?? "保存失败");
      }
      toast.success("已更新");
      setEditing(false);
      onChanged?.();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "保存失败");
    } finally {
      setSubmitting(false);
    }
  }

  async function doDelete() {
    if (!node) return;
    setSubmitting(true);
    try {
      const res = await fetch(`/api/graph/nodes/${node.id}`, {
        method: "DELETE",
      });
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data?.message ?? "删除失败");
      }
      toast.success("已删除");
      setConfirmDelete(false);
      onClose?.();
      onChanged?.();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "删除失败");
    } finally {
      setSubmitting(false);
    }
  }

  if (!node) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-2 p-6 text-center text-sm text-muted-foreground">
        <UserIcon className="h-8 w-8 opacity-40" />
        <p>点击图上的节点查看详情</p>
      </div>
    );
  }

  return (
    <div className="flex h-full flex-col gap-4 p-4">
      <div className="flex items-start justify-between">
        <div className="flex items-center gap-3">
          <Avatar className="h-12 w-12">
            {node.avatarUrl ? <AvatarImage src={node.avatarUrl} /> : null}
            <AvatarFallback>{node.label.slice(0, 1)}</AvatarFallback>
          </Avatar>
          <div>
            <p className="font-medium">{node.label}</p>
            <p className="text-xs text-muted-foreground">
              {node.kind === "user" ? "平台用户" : "外部联系人"}
            </p>
          </div>
        </div>
        {onClose && (
          <Button variant="ghost" size="icon" onClick={onClose}>
            <X className="h-4 w-4" />
          </Button>
        )}
      </div>

      {node.bio && (
        <div className="rounded-md bg-muted p-3 text-sm">
          <p className="mb-1 text-xs text-muted-foreground">简介</p>
          <p>{node.bio}</p>
        </div>
      )}
      {node.note && (
        <div className="rounded-md bg-muted p-3 text-sm">
          <p className="mb-1 text-xs text-muted-foreground">备注</p>
          <p>{node.note}</p>
        </div>
      )}

      {canEdit && node.kind === "contact" && (
        <div className="mt-auto flex gap-2">
          <Button variant="outline" size="sm" className="flex-1" onClick={startEdit}>
            <Pencil className="h-4 w-4" />
            编辑
          </Button>
          <Button
            variant="outline"
            size="sm"
            className="text-destructive"
            onClick={() => setConfirmDelete(true)}
          >
            <Trash2 className="h-4 w-4" />
            删除
          </Button>
        </div>
      )}

      {/* 编辑对话框 */}
      <Dialog open={editing} onOpenChange={setEditing}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>编辑联系人</DialogTitle>
            <DialogDescription>修改联系人的名称和备注</DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-2">
              <Label htmlFor="edit-name">名称</Label>
              <Input
                id="edit-name"
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="edit-note">备注</Label>
              <Textarea
                id="edit-note"
                value={note}
                rows={3}
                onChange={(e) => setNote(e.target.value)}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditing(false)}>
              取消
            </Button>
            <Button onClick={saveEdit} disabled={submitting}>
              {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
              保存
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* 删除确认 */}
      <Dialog open={confirmDelete} onOpenChange={setConfirmDelete}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>确认删除</DialogTitle>
            <DialogDescription>
              删除后该联系人及其上的关系将一并移除，此操作不可撤销。
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setConfirmDelete(false)}>
              取消
            </Button>
            <Button variant="destructive" onClick={doDelete} disabled={submitting}>
              {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
              确认删除
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
