import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { AdminLayout } from "@/adminpanel/components/admin-layout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Avatar, AvatarImage, AvatarFallback } from "@/components/ui/avatar";
import { User, MapPin, Phone, Mail, Globe, Star, Calendar, Shield } from "lucide-react";

interface FreelancerUser {
  id: number;
  username: string;
  public_name: string;
  display_name: string;
  avatar_large: string;
  avatar_cdn: string;
  location: {
    country: {
      name: string;
      flag_url: string;
      code: string;
    };
    city: string;
    vicinity: string;
  };
  registration_date: number;
  status: {
    email_verified: boolean;
    phone_verified: boolean;
    identity_verified: boolean;
    facebook_connected: boolean;
    freelancer_verified: boolean;
  };
  reputation: {
    entire_site: number;
    role: number;
  };
  primary_language: string;
  marketing_mobile_number: string;
  timezone: {
    id: number;
    name: string;
    offset: number;
  };
  profile_description: string;
  tagline: string;
}

interface ApiResponse {
  status: string;
  request_id?: string;
  result: {
    users: {
      [key: string]: FreelancerUser;
    };
  };
  _debug?: {
    cookiesUsed: boolean;
    cookieLength: number;
    cookiePreview: string | null;
    responseStatus: number;
    requestTimestamp: string;
  };
}

export default function GetUserPage() {
  const [userId, setUserId] = useState("34399089");
  const [shouldFetch, setShouldFetch] = useState(false);
  const [freelancerCookies, setFreelancerCookies] = useState("");

  // Fetch user data from Freelancer API via our backend proxy with session cookies
  const { data, isLoading, error, refetch } = useQuery<ApiResponse>({
    queryKey: ["/api/freelancer-user", userId],
    queryFn: async () => {
      const response = await fetch(`/api/freelancer-user/${userId}`, {
        headers: {
          'Authorization': `Bearer ${localStorage.getItem('token')}`,
          'X-Freelancer-Cookies': freelancerCookies || document.cookie // Use provided cookies or fallback to browser cookies
        }
      });
      
      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }
      
      return response.json();
    },
    enabled: shouldFetch,
  });

  const handleFetchUser = () => {
    setShouldFetch(true);
    refetch();
  };

  const user = data?.result?.users?.[userId];

  return (
    <AdminLayout>
      <div className="space-y-6">
        <div>
          <h2 className="text-2xl font-semibold mb-2">Get Freelancer User</h2>
          <p className="text-muted-foreground">
            Fetch detailed user information from Freelancer API
          </p>
        </div>

        {/* User ID Input */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <User className="h-5 w-5" />
              User Lookup
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex gap-4 items-end">
              <div className="flex-1">
                <label htmlFor="userId" className="text-sm font-medium mb-2 block">
                  Freelancer User ID
                </label>
                <Input
                  id="userId"
                  value={userId}
                  onChange={(e) => setUserId(e.target.value)}
                  placeholder="Enter user ID (e.g., 34399089)"
                  data-testid="input-user-id"
                />
              </div>
              <Button 
                onClick={handleFetchUser} 
                disabled={!userId || isLoading}
                data-testid="button-fetch-user"
              >
                {isLoading ? "Loading..." : "Fetch User"}
              </Button>
            </div>
            
            <div className="border-t pt-4">
              <label htmlFor="cookies" className="text-sm font-medium mb-2 block">
                Freelancer.com Cookies (Optional - for authenticated data like email)
              </label>
              <textarea
                id="cookies"
                value={freelancerCookies}
                onChange={(e) => setFreelancerCookies(e.target.value)}
                placeholder="Paste your freelancer.com cookies here to get authenticated data..."
                className="w-full h-24 text-xs font-mono p-2 border rounded resize-none"
                data-testid="input-cookies"
              />
              <p className="text-xs text-muted-foreground mt-1">
                To get authenticated data: Go to freelancer.com → F12 → Console → type "document.cookie" → copy the result here
              </p>
            </div>
          </CardContent>
        </Card>

        {/* Loading State */}
        {isLoading && (
          <Card>
            <CardContent className="p-6">
              <div className="flex items-center space-x-4">
                <Skeleton className="h-16 w-16 rounded-full" />
                <div className="space-y-2">
                  <Skeleton className="h-4 w-[250px]" />
                  <Skeleton className="h-4 w-[200px]" />
                </div>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Error State */}
        {error && (
          <Card className="border-red-200 bg-red-50">
            <CardContent className="p-6">
              <div className="text-red-800">
                <h3 className="font-semibold mb-2">Error fetching user data</h3>
                <p className="text-sm">{error instanceof Error ? error.message : "Unknown error occurred"}</p>
              </div>
            </CardContent>
          </Card>
        )}

        {/* API Response Display */}
        {data && (
          <Card>
            <CardHeader>
              <CardTitle>API Response Data</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                <div className="text-sm text-muted-foreground">
                  Raw API Response from: https://www.freelancer.com/api/users/0.1/users
                </div>
                <pre className="bg-slate-50 dark:bg-slate-900 p-4 rounded-lg overflow-auto max-h-[800px] text-xs font-mono border">
                  <code data-testid="text-api-response">
                    {JSON.stringify(data, null, 2)}
                  </code>
                </pre>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Debug Information */}
        {data?._debug && (
          <Card>
            <CardHeader>
              <CardTitle>Debug Information</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
                <div>
                  <strong>Cookies Used:</strong> {data._debug.cookiesUsed ? 'Yes' : 'No'}
                </div>
                <div>
                  <strong>Cookie Length:</strong> {data._debug.cookieLength} characters
                </div>
                <div>
                  <strong>Response Status:</strong> {data._debug.responseStatus}
                </div>
                <div>
                  <strong>Request Time:</strong> {new Date(data._debug.requestTimestamp).toLocaleTimeString()}
                </div>
              </div>
              {data._debug.cookiePreview && (
                <div className="mt-3">
                  <strong>Cookie Preview:</strong>
                  <pre className="bg-muted p-2 rounded text-xs font-mono mt-1 overflow-auto">
                    {data._debug.cookiePreview}
                  </pre>
                </div>
              )}
            </CardContent>
          </Card>
        )}

        {/* Quick Data Summary */}
        {data && (
          <Card>
            <CardHeader>
              <CardTitle>Quick Data Overview</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
                <div>
                  <strong>Status:</strong> {data.status || 'N/A'}
                </div>
                <div>
                  <strong>Request ID:</strong> {data.request_id || 'N/A'}
                </div>
                <div>
                  <strong>Users Count:</strong> {Object.keys(data.result?.users || {}).length}
                </div>
                <div>
                  <strong>Response Size:</strong> {JSON.stringify(data).length} characters
                </div>
              </div>
            </CardContent>
          </Card>
        )}
      </div>
    </AdminLayout>
  );
}