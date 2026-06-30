"use client";

import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { LogOut, User as UserIcon } from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import type { User } from "@/lib/db/schema";

interface UserMenuProps {
  user: Pick<User, "id" | "name" | "image">;
}

export function UserMenu({ user }: UserMenuProps) {
  const router = useRouter();

  async function signOut() {
    const res = await fetch("/api/auth/sign-out", { method: "POST" });
    if (res.ok) {
      toast.success("已退出登录");
      router.push("/login");
      router.refresh();
    } else {
      toast.error("退出失败");
    }
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon" className="rounded-full">
          <Avatar className="h-8 w-8">
            {user.image ? <AvatarImage src={user.image} /> : null}
            <AvatarFallback>{user.name?.slice(0, 1) ?? "?"}</AvatarFallback>
          </Avatar>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-48">
        <DropdownMenuLabel className="flex items-center gap-2">
          <UserIcon className="h-4 w-4" />
          <span className="truncate">{user.name}</span>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem onClick={signOut} className="text-destructive">
          <LogOut className="h-4 w-4" />
          退出登录
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
