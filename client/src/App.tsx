import { Switch, Route, Redirect } from "wouter";
import { queryClient } from "./lib/queryClient";
import { QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { AuthProvider, useAuth } from "@/hooks/use-auth";
import { ThemeProvider } from "@/contexts/ThemeContext";

// Landing page
import LandingPage from "@/pages/landing";

// Admin pages
import LoginPage from "@/adminpanel/pages/login";
import DashboardPage from "@/adminpanel/pages/dashboard";
import ExploreFlPage from "@/adminpanel/pages/explore-fl";
import ProjectLeadsPage from "@/adminpanel/pages/project-leads";
import MyLeadsPage from "@/adminpanel/pages/my-leads";
import SettingsPage from "@/adminpanel/pages/settings";
import FlClientsPage from "@/adminpanel/pages/fl-clients";
import GetUserPage from "@/adminpanel/pages/get-user";
import NotFound from "@/pages/not-found";

function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const { user, isLoading } = useAuth();

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
      </div>
    );
  }

  if (!user) {
    return <Redirect to="/admin/login" />;
  }

  return <>{children}</>;
}

function Router() {
  const { user } = useAuth();

  return (
    <Switch>
      {/* Landing page */}
      <Route path="/">
        <LandingPage />
      </Route>
      
      {/* Admin routes */}
      <Route path="/admin/login">
        {user ? <Redirect to="/admin/dashboard" /> : <LoginPage />}
      </Route>
      <Route path="/admin/dashboard">
        <ProtectedRoute>
          <DashboardPage />
        </ProtectedRoute>
      </Route>
      <Route path="/admin/explore-fl">
        <ProtectedRoute>
          <ExploreFlPage />
        </ProtectedRoute>
      </Route>
      <Route path="/admin/project-leads">
        <ProtectedRoute>
          <ProjectLeadsPage />
        </ProtectedRoute>
      </Route>
      <Route path="/admin/my-leads">
        <ProtectedRoute>
          <MyLeadsPage />
        </ProtectedRoute>
      </Route>
      <Route path="/admin/settings">
        <ProtectedRoute>
          <SettingsPage />
        </ProtectedRoute>
      </Route>
      <Route path="/admin/settings/fl-clients">
        <ProtectedRoute>
          <FlClientsPage />
        </ProtectedRoute>
      </Route>
      <Route path="/admin/get-user">
        <ProtectedRoute>
          <GetUserPage />
        </ProtectedRoute>
      </Route>
      
      {/* Legacy redirects for old admin routes */}
      <Route path="/login">
        <Redirect to="/admin/login" />
      </Route>
      <Route path="/dashboard">
        <Redirect to="/admin/dashboard" />
      </Route>
      <Route path="/explore-fl">
        <Redirect to="/admin/explore-fl" />
      </Route>
      <Route path="/project-leads">
        <Redirect to="/admin/project-leads" />
      </Route>
      <Route path="/my-leads">
        <Redirect to="/admin/my-leads" />
      </Route>
      <Route path="/settings">
        <Redirect to="/admin/settings" />
      </Route>
      <Route path="/settings/fl-clients">
        <Redirect to="/admin/settings/fl-clients" />
      </Route>
      
      <Route component={NotFound} />
    </Switch>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <ThemeProvider>
        <AuthProvider>
          <TooltipProvider>
            <Toaster />
            <Router />
          </TooltipProvider>
        </AuthProvider>
      </ThemeProvider>
    </QueryClientProvider>
  );
}

export default App;