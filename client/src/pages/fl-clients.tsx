import { useState, useEffect } from "react";
import { Link } from "wouter";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { ArrowLeft, Users, Save, Loader2 } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";
import type { FlClient } from "@shared/schema";

export default function FlClientsPage() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [clientUsernames, setClientUsernames] = useState("");

  // Fetch existing FL clients
  const { data: clients = [], isLoading } = useQuery<FlClient[]>({
    queryKey: ["/api/fl-clients"],
  });

  // Set textarea content when clients data loads
  useEffect(() => {
    if (clients.length > 0) {
      setClientUsernames(clients.map(client => client.username).join("\n"));
    }
  }, [clients]);

  // Save FL clients mutation
  const saveClientsMutation = useMutation({
    mutationFn: async (usernames: string[]) => {
      return apiRequest("POST", "/api/fl-clients", { usernames });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/fl-clients"] });
      toast({
        title: "Success",
        description: "FL client usernames saved successfully!",
      });
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to save FL client usernames. Please try again.",
        variant: "destructive",
      });
    },
  });

  const handleSave = () => {
    const usernames = clientUsernames
      .split("\n")
      .map(line => line.trim())
      .filter(line => line.length > 0);
    
    saveClientsMutation.mutate(usernames);
  };

  return (
    <div className="min-h-screen bg-background">
      <div className="container mx-auto px-4 py-8">
        {/* Header */}
        <div className="flex items-center gap-4 mb-8">
          <Link href="/settings">
            <Button variant="ghost" size="sm" data-testid="button-back">
              <ArrowLeft className="h-4 w-4 mr-2" />
              Back to Settings
            </Button>
          </Link>
          <div>
            <h1 className="text-3xl font-bold" data-testid="text-page-title">FL Clients</h1>
            <p className="text-muted-foreground" data-testid="text-page-description">
              Manage your known Freelancer client usernames
            </p>
          </div>
        </div>

        {/* FL Clients Management Card */}
        <Card className="max-w-2xl" data-testid="card-fl-clients-form">
          <CardHeader>
            <div className="flex items-center gap-3">
              <div className="p-2 bg-primary/10 rounded-lg">
                <Users className="h-6 w-6 text-primary" />
              </div>
              <div>
                <CardTitle data-testid="text-form-title">Client Usernames</CardTitle>
                <CardDescription data-testid="text-form-description">
                  Add Freelancer client usernames you've worked with before. One username per line.
                </CardDescription>
              </div>
            </div>
          </CardHeader>
          <CardContent className="space-y-6">
            {/* Textarea for usernames */}
            <div className="space-y-2">
              <Label htmlFor="clientUsernames" data-testid="label-usernames">
                Client Usernames
              </Label>
              <Textarea
                id="clientUsernames"
                data-testid="textarea-usernames"
                placeholder={`Enter client usernames, one per line:\n\nexample_client1\nanother_client\ntest_username`}
                value={clientUsernames}
                onChange={(e) => setClientUsernames(e.target.value)}
                rows={12}
                className="font-mono text-sm"
              />
              <p className="text-sm text-muted-foreground" data-testid="text-username-hint">
                These usernames will be used to identify repeat clients when browsing Freelancer projects.
                Enter one username per line.
              </p>
            </div>

            {/* Save Button */}
            <div className="flex justify-end">
              <Button 
                onClick={handleSave}
                disabled={saveClientsMutation.isPending || isLoading}
                data-testid="button-save"
              >
                {saveClientsMutation.isPending ? (
                  <>
                    <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                    Saving...
                  </>
                ) : (
                  <>
                    <Save className="h-4 w-4 mr-2" />
                    Save Usernames
                  </>
                )}
              </Button>
            </div>

            {/* Current count display */}
            {clients.length > 0 && (
              <div className="text-sm text-muted-foreground border-t pt-4" data-testid="text-current-count">
                Currently tracking {clients.length} client{clients.length !== 1 ? 's' : ''}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}