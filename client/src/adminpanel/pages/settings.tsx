import { Link } from "wouter";
import { AdminLayout } from "@/adminpanel/components/admin-layout";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Users } from "lucide-react";

export default function SettingsPage() {
  return (
    <AdminLayout>
      <div className="space-y-6">
        <div>
          <h2 className="text-2xl font-semibold mb-2">Settings</h2>
          <p className="text-muted-foreground">
            Manage your application preferences and configurations
          </p>
        </div>

        {/* Settings Menu */}
        <div className="grid gap-4 md:grid-cols-2">
          {/* FL Clients Card */}
          <Link href="/admin/settings/fl-clients">
            <Card className="cursor-pointer hover:bg-muted/50 transition-colors" data-testid="card-fl-clients">
              <CardHeader>
                <div className="flex items-center gap-3">
                  <Users className="h-5 w-5 text-muted-foreground" />
                  <div>
                    <CardTitle className="text-base" data-testid="text-fl-clients-title">FL Clients</CardTitle>
                    <CardDescription data-testid="text-fl-clients-description">
                      Manage your known Freelancer client usernames
                    </CardDescription>
                  </div>
                </div>
              </CardHeader>
            </Card>
          </Link>
        </div>
      </div>
    </AdminLayout>
  );
}