import { Switch, Route, Redirect } from "wouter";
import { queryClient } from "./lib/queryClient";
import { QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { AuthProvider, useAuth } from "@/hooks/use-auth";
import { ThemeProvider } from "@/contexts/ThemeContext";
import LoginPage from "@/pages/login";
import DashboardPage from "@/pages/dashboard";
import ExploreFlPage from "@/pages/explore-fl";
import ProjectLeadsPage from "@/pages/project-leads";
import MyLeadsPage from "@/pages/my-leads";
import SettingsPage from "@/pages/settings";
import FlClientsPage from "@/pages/fl-clients";
import VisitorChatPage from "@/pages/visitor-chat";
import VisitorsPage from "@/pages/visitors";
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
    return <Redirect to="/login" />;
  }

  return <>{children}</>;
}

function Router() {
  const { user } = useAuth();

  return (
    <Switch>
      <Route path="/chat">
        <VisitorChatPage />
      </Route>
      <Route path="/login">
        {user ? <Redirect to="/dashboard" /> : <LoginPage />}
      </Route>
      <Route path="/dashboard">
        <ProtectedRoute>
          <DashboardPage />
        </ProtectedRoute>
      </Route>
      <Route path="/explore-fl">
        <ProtectedRoute>
          <ExploreFlPage />
        </ProtectedRoute>
      </Route>
      <Route path="/project-leads">
        <ProtectedRoute>
          <ProjectLeadsPage />
        </ProtectedRoute>
      </Route>
      <Route path="/my-leads">
        <ProtectedRoute>
          <MyLeadsPage />
        </ProtectedRoute>
      </Route>
      <Route path="/settings">
        <ProtectedRoute>
          <SettingsPage />
        </ProtectedRoute>
      </Route>
      <Route path="/settings/fl-clients">
        <ProtectedRoute>
          <FlClientsPage />
        </ProtectedRoute>
      </Route>
      <Route path="/visitors">
        <ProtectedRoute>
          <VisitorsPage />
        </ProtectedRoute>
      </Route>
      <Route path="/">
        {user ? <Redirect to="/dashboard" /> : <Redirect to="/login" />}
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
