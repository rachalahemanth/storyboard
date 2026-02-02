"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect } from "react";
import { UserButton } from "@daveyplate/better-auth-ui";
import { useSession } from "@/lib/auth-client";
import {
  Building2,
  Package,
  CreditCard,
  Users,
  LayoutDashboard,
  Settings,
  Shield,
  Loader2,
} from "lucide-react";
import { cn } from "@repo/ui/lib/utils";
import { ScrollArea } from "@repo/ui/components/ui/scroll-area";

interface NavItem {
  href: string;
  icon: React.ComponentType<{ className?: string }>;
  label: string;
}

const navItems: NavItem[] = [
  { href: "/dashboard", icon: LayoutDashboard, label: "Overview" },
  { href: "/organizations", icon: Building2, label: "Organizations" },
  { href: "/apps", icon: Package, label: "Apps" },
  { href: "/subscriptions", icon: CreditCard, label: "Subscriptions" },
  { href: "/users", icon: Users, label: "Users" },
];

function TopBar() {
  return (
    <header className="h-14 border-b flex items-center justify-between px-6 shrink-0 bg-card">
      <div className="flex items-center gap-3">
        <div className="h-8 w-8 rounded-lg bg-primary flex items-center justify-center">
          <Shield className="h-4 w-4 text-primary-foreground" />
        </div>
        <div>
          <h1 className="text-sm font-semibold">Platform Admin</h1>
          <p className="text-xs text-muted-foreground">Manage your SaaS platform</p>
        </div>
      </div>
      <UserButton />
    </header>
  );
}

function Sidebar() {
  const pathname = usePathname();

  return (
    <aside className="w-56 border-r flex flex-col shrink-0 bg-card">
      <ScrollArea className="flex-1 py-4">
        <nav className="px-3 space-y-1">
          {navItems.map((item) => {
            const isActive = pathname === `/admin${item.href}` || pathname.startsWith(`/admin${item.href}/`);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "flex items-center gap-3 px-3 py-2 rounded-lg text-sm transition-colors",
                  isActive
                    ? "bg-primary text-primary-foreground font-medium"
                    : "hover:bg-muted text-muted-foreground hover:text-foreground"
                )}
              >
                <item.icon className="h-4 w-4" />
                {item.label}
              </Link>
            );
          })}
        </nav>
      </ScrollArea>

      <div className="p-3 border-t">
        <Link
          href="/settings"
          className="flex items-center gap-3 px-3 py-2 rounded-lg text-sm text-muted-foreground hover:bg-muted hover:text-foreground transition-colors"
        >
          <Settings className="h-4 w-4" />
          Settings
        </Link>
      </div>
    </aside>
  );
}

function AccessDenied() {
  return (
    <div className="h-screen flex items-center justify-center bg-background">
      <div className="text-center">
        <Shield className="h-12 w-12 mx-auto text-destructive mb-4" />
        <h1 className="text-xl font-bold mb-2">Access Denied</h1>
        <p className="text-muted-foreground mb-4">
          You need platform admin privileges to access this area.
        </p>
        {/* Use anchor tag to bypass basePath */}
        <a
          href="/auth/sign-in"
          className="text-sm text-primary hover:underline"
        >
          Sign in with a different account
        </a>
      </div>
    </div>
  );
}

function Loading() {
  return (
    <div className="h-screen flex items-center justify-center bg-background">
      <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
    </div>
  );
}

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { data: session, isPending } = useSession();
  const router = useRouter();

  // Check if user is platform admin
  const isAdmin = session?.user?.role === "admin";

  useEffect(() => {
    if (!isPending && !session) {
      // Redirect to web app's auth (outside basePath)
      window.location.href = "/auth/sign-in";
    }
  }, [session, isPending]);

  if (isPending) {
    return <Loading />;
  }

  if (!session) {
    return <Loading />;
  }

  if (!isAdmin) {
    return <AccessDenied />;
  }

  return (
    <div className="h-screen flex flex-col">
      <TopBar />
      <div className="flex-1 flex overflow-hidden">
        <Sidebar />
        <main className="flex-1 overflow-auto p-6">{children}</main>
      </div>
    </div>
  );
}
