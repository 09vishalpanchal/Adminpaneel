import { useState } from "react";
import { useAuth } from "@/hooks/use-auth";
import { useLocation, Link } from "wouter";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { ChangePasswordModal } from "./change-password-modal";
import { ThemeToggle } from "./ThemeToggle";
import { Shield, Home, Users, Settings, FileText, ChevronLeft, User, Key, LogOut, Search, Bookmark, UserCheck, Sparkles, UserSearch } from "lucide-react";
import { cn } from "@/lib/utils";

interface AdminLayoutProps {
  children: React.ReactNode;
}

export function AdminLayout({ children }: AdminLayoutProps) {
  const { user, logout } = useAuth();
  const [location] = useLocation();
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [showChangePassword, setShowChangePassword] = useState(false);

  const toggleSidebar = () => {
    setSidebarCollapsed(!sidebarCollapsed);
  };

  const handleLogout = async () => {
    if (confirm("Are you sure you want to logout?")) {
      await logout();
    }
  };

  const navigationItems = [
    { icon: Home, label: "Dashboard", href: "/admin/dashboard", active: location === "/admin/dashboard" },
    { icon: Search, label: "Explore FL", href: "/admin/explore-fl", active: location === "/admin/explore-fl" },
    { icon: Bookmark, label: "Project Leads", href: "/admin/project-leads", active: location === "/admin/project-leads" },
    { icon: UserCheck, label: "My Leads", href: "/admin/my-leads", active: location === "/admin/my-leads" },
    { icon: UserSearch, label: "Get User", href: "/admin/get-user", active: location === "/admin/get-user" },
    { icon: Settings, label: "Settings", href: "/admin/settings", active: location === "/admin/settings" },
  ];

  return (
    <div className="min-h-screen bg-gradient-to-br from-[hsl(var(--admin-bg))] to-blue-50/50 dark:from-[hsl(var(--admin-bg))] dark:to-slate-900">
      {/* Sidebar */}
      <div
        className={cn(
          "fixed left-0 top-0 h-full backdrop-blur-md bg-white/90 dark:bg-slate-900/90 border-r border-white/20 dark:border-slate-700/50 shadow-xl transition-all duration-300 z-40",
          sidebarCollapsed ? "w-16" : "w-72"
        )}
      >
        {/* Sidebar Header */}
        <div className="h-16 flex items-center justify-between px-6 border-b border-white/10 dark:border-slate-700/50">
          <div className={cn("flex items-center space-x-3", sidebarCollapsed && "justify-center")}>
            <div className="w-10 h-10 bg-gradient-to-br from-blue-500 to-purple-600 rounded-xl flex items-center justify-center shadow-lg hover:shadow-xl transition-all duration-200 hover:scale-110">
              <Sparkles className="text-white text-lg" />
            </div>
            {!sidebarCollapsed && (
              <div>
                <h2 className="font-bold text-lg bg-gradient-to-r from-blue-600 to-purple-600 bg-clip-text text-transparent">LeadFlow</h2>
                <p className="text-xs text-muted-foreground">Admin Dashboard</p>
              </div>
            )}
          </div>
          {!sidebarCollapsed && (
            <Button
              variant="ghost"
              size="sm"
              onClick={toggleSidebar}
              className="p-2 hover:bg-white/10 dark:hover:bg-slate-800/50 rounded-lg"
              data-testid="button-toggle-sidebar"
            >
              <ChevronLeft className="h-4 w-4 transition-transform" />
            </Button>
          )}
          {sidebarCollapsed && (
            <Button
              variant="ghost"
              size="sm"
              onClick={toggleSidebar}
              className="absolute -right-3 top-1/2 -translate-y-1/2 p-1.5 bg-white dark:bg-slate-800 border border-white/20 dark:border-slate-700 rounded-full shadow-lg hover:shadow-xl transition-all duration-200"
              data-testid="button-toggle-sidebar"
            >
              <ChevronLeft className="h-3 w-3 transition-transform rotate-180" />
            </Button>
          )}
        </div>

        {/* Navigation Menu */}
        <nav className="p-4 space-y-1">
          {navigationItems.map((item) => (
            <Link
              key={item.label}
              href={item.href}
              className={cn(
                "group flex items-center space-x-3 px-4 py-3 rounded-xl transition-all duration-200 relative overflow-hidden",
                item.active
                  ? "bg-gradient-to-r from-blue-500 to-purple-600 text-white shadow-lg shadow-blue-500/25 transform scale-[1.02]"
                  : "text-slate-600 dark:text-slate-300 hover:bg-white/60 dark:hover:bg-slate-800/60 hover:text-slate-900 dark:hover:text-white hover:shadow-md hover:scale-[1.01]",
                sidebarCollapsed && "justify-center px-3"
              )}
              data-testid={`nav-${item.label.toLowerCase().replace(' ', '-')}`}
            >
              {item.active && (
                <div className="absolute inset-0 bg-gradient-to-r from-blue-400/20 to-purple-600/20 animate-pulse" />
              )}
              <item.icon className={cn(
                "w-5 h-5 transition-all duration-200",
                item.active ? "text-white" : "group-hover:scale-110"
              )} />
              {!sidebarCollapsed && (
                <span className={cn(
                  "font-medium transition-all duration-200",
                  item.active ? "text-white" : ""
                )}>
                  {item.label}
                </span>
              )}
              {item.active && !sidebarCollapsed && (
                <div className="ml-auto w-2 h-2 bg-white rounded-full shadow-lg animate-pulse" />
              )}
            </Link>
          ))}
        </nav>
      </div>

      {/* Main Content */}
      <div
        className={cn(
          "transition-all duration-300",
          sidebarCollapsed ? "ml-16" : "ml-70"
        )}
      >
        {/* Header */}
        <header className="h-16 backdrop-blur-md bg-white/70 dark:bg-slate-900/70 border-b border-white/20 dark:border-slate-700/50 px-6 flex items-center justify-between shadow-sm">
          <div className="flex items-center space-x-4">
            <div className="flex items-center space-x-3">
              <div className="w-2 h-8 bg-gradient-to-b from-blue-500 to-purple-600 rounded-full" />
              <h1 className="text-2xl font-bold bg-gradient-to-r from-slate-800 to-slate-600 dark:from-white dark:to-slate-300 bg-clip-text text-transparent">
                {location === "/admin/dashboard" && "Dashboard"}
                {location === "/admin/explore-fl" && "Explore FL"}
                {location === "/admin/project-leads" && "Project Leads"}
                {location === "/admin/my-leads" && "My Leads"}
                {location === "/admin/settings" && "Settings"}
              </h1>
            </div>
          </div>

          <div className="flex items-center space-x-3">
            <ThemeToggle />
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" className="relative h-12 rounded-xl px-4 hover:bg-white/10 dark:hover:bg-slate-800/50 transition-all duration-200 hover:shadow-lg" data-testid="button-user-menu">
                  <div className="flex items-center space-x-3">
                    <Avatar className="h-9 w-9 ring-2 ring-blue-500/20 shadow-lg">
                      <AvatarFallback className="bg-gradient-to-br from-blue-500 to-purple-600 text-white font-semibold">
                        <User className="h-5 w-5" />
                      </AvatarFallback>
                    </Avatar>
                    <div className="text-left">
                      <p className="text-sm font-semibold text-slate-800 dark:text-white" data-testid="text-username">
                        {user?.username || "Admin User"}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400">Administrator</p>
                    </div>
                  </div>
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent className="w-56 p-2 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-white/20 dark:border-slate-700/50 shadow-xl" align="end">
                <DropdownMenuItem
                  onClick={() => setShowChangePassword(true)}
                  className="rounded-lg px-3 py-2.5 hover:bg-blue-50 dark:hover:bg-slate-800 transition-colors"
                  data-testid="button-change-password"
                >
                  <Key className="mr-3 h-4 w-4 text-blue-600" />
                  <span className="font-medium">Change Password</span>
                </DropdownMenuItem>
                <DropdownMenuSeparator className="my-2 bg-slate-200 dark:bg-slate-700" />
                <DropdownMenuItem
                  onClick={handleLogout}
                  className="rounded-lg px-3 py-2.5 text-red-600 hover:bg-red-50 dark:hover:bg-red-900/20 transition-colors focus:text-red-600"
                  data-testid="button-logout"
                >
                  <LogOut className="mr-3 h-4 w-4" />
                  <span className="font-medium">Logout</span>
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </header>

        {/* Main Content */}
        <main className="p-6 min-h-[calc(100vh-4rem)]">
          <div className="max-w-7xl mx-auto">
            {children}
          </div>
        </main>
      </div>

      <ChangePasswordModal
        open={showChangePassword}
        onOpenChange={setShowChangePassword}
      />
    </div>
  );
}
