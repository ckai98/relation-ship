import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Ship } from "lucide-react";

export default function Home() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-8 p-8">
      <div className="flex flex-col items-center gap-4 text-center">
        <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-primary text-primary-foreground">
          <Ship className="h-8 w-8" />
        </div>
        <h1 className="text-4xl font-bold tracking-tight">Relation Ship</h1>
        <p className="max-w-md text-muted-foreground">
          关系船 —— 将你的社会关系像图数据库一样可视化，与朋友互相确认关联，
          探索「六度分隔理论」如何把世界连成一张网。
        </p>
      </div>
      <div className="flex gap-3">
        <Button asChild>
          <Link href="/login">登录</Link>
        </Button>
        <Button asChild variant="outline">
          <Link href="/register">注册</Link>
        </Button>
      </div>
    </main>
  );
}
