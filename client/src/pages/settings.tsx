import { Link } from "wouter";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { ArrowLeft, Users } from "lucide-react";

export default function SettingsPage() {
  return (
    <div className="min-h-screen bg-background">
      <div className="container mx-auto px-4 py-8">
        {/* Header */}
        <div className="flex items-center gap-4 mb-8">
          <Link href="/dashboard">
            <Button variant="ghost" size="sm" data-testid="button-back">
              <ArrowLeft className="h-4 w-4 mr-2" />
              Back to Dashboard
            </Button>
          </Link>
          <div>
            <h1 className="text-3xl font-bold" data-testid="text-page-title">Settings</h1>
            <p className="text-muted-foreground" data-testid="text-page-description">
              Manage your application preferences and configurations
            </p>
          </div>
        </div>

        {/* Settings Menu */}
        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {/* FL Clients Card */}
          <Card className="hover:shadow-lg transition-shadow cursor-pointer" data-testid="card-fl-clients">
            <Link href="/settings/fl-clients">
              <CardHeader>
                <div className="flex items-center gap-3">
                  <div className="p-2 bg-primary/10 rounded-lg">
                    <Users className="h-6 w-6 text-primary" />
                  </div>
                  <div>
                    <CardTitle data-testid="text-fl-clients-title">FL Clients</CardTitle>
                    <CardDescription data-testid="text-fl-clients-description">
                      Manage your known Freelancer client usernames
                    </CardDescription>
                  </div>
                </div>
              </CardHeader>
              <CardContent>
                <p className="text-sm text-muted-foreground" data-testid="text-fl-clients-details">
                  Add client usernames to track previous working relationships and identify repeat clients when exploring new projects.
                </p>
              </CardContent>
            </Link>
          </Card>
        </div>
      </div>
    </div>
  );
}