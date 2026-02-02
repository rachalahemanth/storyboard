"use client";

import { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { CommandPalette } from "@/components/command-palette";
import { useSession, signOut } from "@/lib/auth-client";
import {
  getNotifications,
  getUnreadCount,
  markAsRead,
  markAllAsRead,
} from "@/actions/notifications";
import type { NotificationItem } from "@repo/core/notifications/actions";
import {
  Search,
  Users,
  Briefcase,
  Building2,
  Settings,
  LogOut,
  Sparkles,
  LayoutDashboard,
  Check,
  ChevronsUpDown,
} from "lucide-react";
import { cn } from "@repo/ui/lib/utils";
import { Button } from "@repo/ui/components/ui/button";
import { ScrollArea } from "@repo/ui/components/ui/scroll-area";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@repo/ui/components/ui/dropdown-menu";
import { Avatar, AvatarFallback, AvatarImage } from "@repo/ui/components/ui/avatar";
import { NotificationInbox } from "@repo/ui/components/notifications";
import { useNotifications } from "@repo/ui/hooks/use-notifications";
import { ImpersonationBanner } from "@/components/impersonation-banner";
import {
  getUserOrganizations,
  setActiveOrganization,
} from "@repo/core/auth/actions";

interface NavItem {
  href: string;
  icon: React.ComponentType<{ className?: string }>;
  label: string;
}

interface NavSection {
  label: string;
  items: NavItem[];
}

const topNavItems: NavItem[] = [
  { href: "/", icon: LayoutDashboard, label: "Dashboard" },
  { href: "/ask", icon: Sparkles, label: "Ask AI" },
];

const navSections: NavSection[] = [
  {
    label: "Recruit",
    items: [
      { href: "/candidates", icon: Users, label: "Candidates" },
      { href: "/jobs", icon: Building2, label: "Jobs" },
      { href: "/pipeline", icon: Briefcase, label: "Pipeline" },
    ],
  },
];

function TopBar({
  onOpenCommandPalette,
  user,
  notifications,
  unreadCount,
  onMarkAsRead,
  onMarkAllAsRead,
  onNotificationClick,
  onSettingsClick,
  isLoadingNotifications,
}: {
  onOpenCommandPalette: () => void;
  user: { name: string; email: string; image?: string | null } | null;
  notifications: NotificationItem[];
  unreadCount: number;
  onMarkAsRead: (id: string) => void;
  onMarkAllAsRead: () => void;
  onNotificationClick: (id: string) => void;
  onSettingsClick: () => void;
  isLoadingNotifications: boolean;
}) {
  const [mounted, setMounted] = useState(false);
  const [modKey, setModKey] = useState("⌘");

  useEffect(() => {
    setMounted(true);
    const isMac = navigator.platform.toLowerCase().includes("mac");
    setModKey(isMac ? "⌘" : "Ctrl+");
  }, []);

  const getInitials = (name: string) => {
    return name
      .split(" ")
      .map((n) => n[0])
      .join("")
      .toUpperCase()
      .slice(0, 2);
  };

  const handleSignOut = async () => {
    await signOut();
    window.location.href = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";
  };

  return (
    <header className="h-12 border-b flex items-center px-4 shrink-0 bg-background">
      {/* Logo */}
      <div className="flex items-center gap-2 w-48">
        <img src="/logo.svg" alt="AzntAI" className="h-6" />
        <div className="flex flex-col">
          <span className="text-sm font-semibold leading-tight">AzntAI</span>
          <span className="text-xs text-muted-foreground leading-tight">Talent Acquisition</span>
        </div>
      </div>

      {/* Centered Command Palette */}
      <div className="flex-1 flex justify-center">
        <button
          onClick={onOpenCommandPalette}
          className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-muted/50 hover:bg-muted transition-colors"
        >
          <Search className="h-4 w-4 text-muted-foreground" />
          <span className="text-sm text-muted-foreground">
            Search or ask AI...
          </span>
          <kbd className="ml-4 text-xs text-muted-foreground bg-background px-1.5 py-0.5 rounded border">
            {modKey}K
          </kbd>
        </button>
      </div>

      {/* Right side actions */}
      <div className="flex items-center gap-3 justify-end">
        <NotificationInbox
          notifications={notifications}
          unreadCount={unreadCount}
          isLoading={isLoadingNotifications}
          onMarkAsRead={onMarkAsRead}
          onMarkAllAsRead={onMarkAllAsRead}
          onNotificationClick={onNotificationClick}
          onSettingsClick={onSettingsClick}
          categories={[
            { value: "all", label: "All" },
            { value: "mention", label: "Mentions" },
            { value: "system", label: "System" },
          ]}
        />

        {/* User Menu */}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" className="h-8 w-8 rounded-full p-0 ml-1">
              <Avatar className="h-7 w-7">
                {mounted && user?.image && <AvatarImage src={user.image} alt={user?.name || ""} />}
                <AvatarFallback className="gradient-teal-blue text-white text-xs">
                  {mounted && user?.name ? getInitials(user.name) : ""}
                </AvatarFallback>
              </Avatar>
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-56">
            <DropdownMenuLabel>
              <div className="flex flex-col space-y-1">
                <p className="text-sm font-medium">{user?.name || "User"}</p>
                <p className="text-xs text-muted-foreground">{user?.email || ""}</p>
              </div>
            </DropdownMenuLabel>
            <DropdownMenuSeparator />
            <DropdownMenuItem onClick={handleSignOut} className="text-red-600 cursor-pointer">
              <LogOut className="mr-2 h-4 w-4" />
              Sign out
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </header>
  );
}

interface Organization {
  id: string;
  name: string;
  slug?: string | null;
  logo?: string | null;
}

function Sidebar({
  organizations,
  activeOrganizationId,
  onSwitchOrganization,
}: {
  organizations: Organization[];
  activeOrganizationId: string | null;
  onSwitchOrganization: (orgId: string) => void;
}) {
  const pathname = usePathname();
  const [orgDropdownOpen, setOrgDropdownOpen] = useState(false);

  const activeOrg = organizations.find((org) => org.id === activeOrganizationId) || organizations[0];

  const getOrgInitial = (name: string) => {
    return name.charAt(0).toUpperCase();
  };

  return (
    <aside className="w-52 border-r flex flex-col shrink-0 bg-background">
      {/* Organization Switcher */}
      <div className="p-3 border-b">
        <DropdownMenu open={orgDropdownOpen} onOpenChange={setOrgDropdownOpen}>
          <DropdownMenuTrigger asChild>
            <button className="w-full flex items-center gap-2 px-2 py-1.5 rounded-lg hover:bg-muted transition-colors">
              <div className="h-6 w-6 rounded gradient-teal-blue flex items-center justify-center text-white text-xs font-bold">
                {activeOrg ? getOrgInitial(activeOrg.name) : "?"}
              </div>
              <span className="flex-1 text-sm font-medium text-left truncate">
                {activeOrg?.name || "Select Organization"}
              </span>
              <ChevronsUpDown className="h-4 w-4 text-muted-foreground" />
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start" className="w-48">
            <DropdownMenuLabel>Organizations</DropdownMenuLabel>
            <DropdownMenuSeparator />
            {organizations.map((org) => (
              <DropdownMenuItem
                key={org.id}
                onClick={() => {
                  if (org.id !== activeOrganizationId) {
                    onSwitchOrganization(org.id);
                  }
                  setOrgDropdownOpen(false);
                }}
                className="cursor-pointer"
              >
                <div className="flex items-center gap-2 w-full">
                  <div className="h-5 w-5 rounded gradient-teal-blue flex items-center justify-center text-white text-[10px] font-bold shrink-0">
                    {getOrgInitial(org.name)}
                  </div>
                  <span className="flex-1 truncate">{org.name}</span>
                  {org.id === activeOrganizationId && (
                    <Check className="h-4 w-4 text-brand-teal shrink-0" />
                  )}
                </div>
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      <ScrollArea className="flex-1">
        <div className="p-1.5 space-y-4">
          {/* Top nav items without section label */}
          <div className="space-y-0.5">
            {topNavItems.map((item) => {
              const isActive = pathname === item.href;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={cn(
                    "w-full flex items-center gap-2.5 px-2.5 py-1.5 rounded-md text-sm transition-all",
                    isActive
                      ? "bg-brand-teal/10 text-foreground font-medium"
                      : "hover:bg-muted text-muted-foreground hover:text-foreground"
                  )}
                >
                  <item.icon className="h-4 w-4" />
                  {item.label}
                </Link>
              );
            })}
          </div>

          {/* Sections with labels */}
          {navSections.map((section) => (
            <div key={section.label}>
              <p className="px-2.5 py-1 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                {section.label}
              </p>
              <div className="space-y-0.5">
                {section.items.map((item) => {
                  const isActive = pathname === item.href;
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      className={cn(
                        "w-full flex items-center gap-2.5 px-2.5 py-1.5 rounded-md text-sm transition-all",
                        isActive
                          ? "bg-brand-teal/10 text-foreground font-medium"
                          : "hover:bg-muted text-muted-foreground hover:text-foreground"
                      )}
                    >
                      <item.icon className="h-4 w-4" />
                      {item.label}
                    </Link>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      </ScrollArea>

      {/* Settings at bottom */}
      <div className="p-1.5 border-t">
        <Link
          href="/settings"
          className={cn(
            "w-full flex items-center gap-2.5 px-2.5 py-1.5 rounded-md text-sm transition-all",
            pathname === "/settings"
              ? "bg-brand-teal/10 text-foreground font-medium"
              : "hover:bg-muted text-muted-foreground hover:text-foreground"
          )}
        >
          <Settings className="h-4 w-4" />
          Settings
        </Link>
      </div>
    </aside>
  );
}

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { data: session } = useSession();
  const router = useRouter();
  const [commandPaletteOpen, setCommandPaletteOpen] = useState(false);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [isLoadingNotifications, setIsLoadingNotifications] = useState(true);
  const [organizations, setOrganizations] = useState<Organization[]>([]);
  const [activeOrganizationId, setActiveOrganizationId] = useState<string | null>(null);

  // Real-time notifications hook
  const {
    unreadCount,
    setUnreadCount,
    decrementUnread,
    resetUnread,
    lastEvent,
  } = useNotifications({
    onNotification: (event) => {
      // Add new notification to the list
      if (event.type === "notification.created" && event.payload.notification) {
        const newNotification: NotificationItem = {
          id: event.payload.notification.id,
          title: event.payload.notification.title,
          body: event.payload.notification.body || null,
          category: event.payload.notification.category,
          actionUrl: event.payload.notification.actionUrl || null,
          channel: event.payload.notification.channel,
          readAt: null,
          createdAt: event.timestamp,
        };
        setNotifications((prev) => [newNotification, ...prev]);
      }
    },
  });

  // Fetch initial notifications
  useEffect(() => {
    async function fetchNotifications() {
      try {
        const [notifResult, count] = await Promise.all([
          getNotifications({ limit: 20 }),
          getUnreadCount(),
        ]);
        setNotifications(notifResult.notifications);
        setUnreadCount(count);
      } catch (error) {
        console.error("Failed to fetch notifications:", error);
      } finally {
        setIsLoadingNotifications(false);
      }
    }

    if (session?.user) {
      fetchNotifications();
    }
  }, [session?.user, setUnreadCount]);

  // Fetch user organizations
  useEffect(() => {
    async function fetchOrganizations() {
      try {
        const result = await getUserOrganizations();
        setOrganizations(result.organizations);
        setActiveOrganizationId(result.activeOrganizationId);
      } catch (error) {
        console.error("Failed to fetch organizations:", error);
      }
    }

    if (session?.user) {
      fetchOrganizations();
    }
  }, [session?.user]);

  // Keyboard shortcut for command palette
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === "k") {
        e.preventDefault();
        setCommandPaletteOpen((prev) => !prev);
      }
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, []);

  const handleMarkAsRead = useCallback(async (id: string) => {
    await markAsRead(id);
    setNotifications((prev) =>
      prev.map((n) =>
        n.id === id ? { ...n, readAt: new Date().toISOString() } : n
      )
    );
    decrementUnread();
  }, [decrementUnread]);

  const handleMarkAllAsRead = useCallback(async () => {
    await markAllAsRead();
    setNotifications((prev) =>
      prev.map((n) => ({ ...n, readAt: n.readAt || new Date().toISOString() }))
    );
    resetUnread();
  }, [resetUnread]);

  const handleNotificationClick = useCallback((id: string) => {
    const notification = notifications.find((n) => n.id === id);
    if (notification?.actionUrl) {
      router.push(notification.actionUrl);
    }
  }, [notifications, router]);

  const handleSettingsClick = useCallback(() => {
    router.push("/settings/notifications");
  }, [router]);

  const handleSwitchOrganization = useCallback(async (orgId: string) => {
    try {
      const result = await setActiveOrganization(orgId);
      if (result.success) {
        setActiveOrganizationId(orgId);
        // Refresh the page to load data for the new organization
        router.refresh();
      } else {
        console.error("Failed to switch organization:", result.message);
      }
    } catch (error) {
      console.error("Failed to switch organization:", error);
    }
  }, [router]);

  const user = session?.user
    ? {
        name: session.user.name,
        email: session.user.email,
        image: session.user.image,
      }
    : null;

  // Check if user is being impersonated
  const isImpersonating = !!(session?.session as any)?.impersonatedBy;
  const impersonatedBy = (session?.session as any)?.impersonatedBy;

  return (
    <div className="h-screen flex flex-col bg-background">
      {isImpersonating && (
        <ImpersonationBanner
          impersonatedBy={impersonatedBy}
          userName={session?.user?.name || "User"}
        />
      )}
      <TopBar
        onOpenCommandPalette={() => setCommandPaletteOpen(true)}
        user={user}
        notifications={notifications}
        unreadCount={unreadCount}
        onMarkAsRead={handleMarkAsRead}
        onMarkAllAsRead={handleMarkAllAsRead}
        onNotificationClick={handleNotificationClick}
        onSettingsClick={handleSettingsClick}
        isLoadingNotifications={isLoadingNotifications}
      />
      <div className="flex-1 flex overflow-hidden">
        <Sidebar
          organizations={organizations}
          activeOrganizationId={activeOrganizationId}
          onSwitchOrganization={handleSwitchOrganization}
        />
        <main className="flex-1 overflow-auto">{children}</main>
      </div>
      <CommandPalette
        open={commandPaletteOpen}
        onClose={() => setCommandPaletteOpen(false)}
      />
    </div>
  );
}
