import Link from "next/link";
import { Ship, Compass, LayoutDashboard, Bell } from "lucide-react";
import { ThemeToggle } from "@/components/theme-toggle";
import { UserMenu } from "./user-menu";
import type { User } from "@/lib/db/schema";

interface AppNavProps {
  user: Pick<User, "id" | "name" | "image">;
  pendingCount?: number;
}

const navItems = [
  { href: "/dashboard", label: "我的图谱", icon: LayoutDashboard },
  { href: "/explore", label: "六度探索", icon: Compass },
  { href: "/requests", label: "关联请求", icon: Bell },
];

export function AppNav({ user, pendingCount = 0 }: AppNavProps) {
  return (
    <header className="sticky top-0 z-40 border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
      <div className="flex h-14 items-center gap-4 px-4 md:px-6">
        <Link href="/dashboard" className="flex items-center gap-2 font-semibold">
          <Ship className="h-5 w-5 text-primary" />
          <span className="hidden sm:inline">Relation Ship</span>
        </Link>

        <nav className="flex flex-1 items-center gap-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                className="relative inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-medium text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
              >
                <Icon className="h-4 w-4" />
                <span className="hidden sm:inline">{item.label}</span>
                {item.href === "/requests" && pendingCount > 0 && (
                  <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-destructive px-1 text-[10px] font-bold text-destructive-foreground">
                    {pendingCount}
                  </span>
                )}
              </Link>
            );
          })}
        </nav>

        <ThemeToggle />
        <UserMenu user={user} />
      </div>
    </header>
  );
}
