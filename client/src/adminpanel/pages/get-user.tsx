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
  result: {
    users: {
      [key: string]: FreelancerUser;
    };
  };
}

export default function GetUserPage() {
  const [userId, setUserId] = useState("34399089");
  const [shouldFetch, setShouldFetch] = useState(false);

  // Fetch user data from Freelancer API
  const { data, isLoading, error, refetch } = useQuery<ApiResponse>({
    queryKey: ["/api/freelancer-user", userId],
    queryFn: async () => {
      const response = await fetch(
        `https://www.freelancer.com/api/users/0.1/users?avatar=true&marketing_mobile_number=true&secure_phone=true&country_details=true&display_info=true&location_details=true&users%5B%5D=${userId}&webapp=1&compact=true&new_errors=true&new_pools=true`
      );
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
          <CardContent>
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

        {/* User Data Display */}
        {user && (
          <div className="space-y-6">
            {/* Basic Info Card */}
            <Card>
              <CardHeader>
                <CardTitle>User Profile</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="flex items-start gap-6">
                  <Avatar className="h-20 w-20">
                    <AvatarImage src={user.avatar_large} alt={user.display_name} />
                    <AvatarFallback>{user.display_name?.charAt(0) || 'U'}</AvatarFallback>
                  </Avatar>
                  
                  <div className="flex-1 space-y-3">
                    <div>
                      <h3 className="text-xl font-semibold" data-testid="text-display-name">
                        {user.display_name}
                      </h3>
                      <p className="text-muted-foreground">@{user.username}</p>
                      {user.tagline && (
                        <p className="text-sm mt-1 italic">{user.tagline}</p>
                      )}
                    </div>

                    <div className="flex flex-wrap gap-2">
                      <Badge variant="secondary" data-testid="badge-user-id">
                        ID: {user.id}
                      </Badge>
                      <Badge variant="outline">
                        <Star className="h-3 w-3 mr-1" />
                        {user.reputation?.entire_site || 0}
                      </Badge>
                      {user.status?.freelancer_verified && (
                        <Badge variant="default" className="bg-blue-500">
                          <Shield className="h-3 w-3 mr-1" />
                          Verified
                        </Badge>
                      )}
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Location & Contact Info */}
            <Card>
              <CardHeader>
                <CardTitle>Location & Contact</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                {user.location && (
                  <div className="flex items-center gap-2">
                    <MapPin className="h-4 w-4 text-muted-foreground" />
                    <span data-testid="text-location">
                      {user.location.city}, {user.location.country?.name}
                      {user.location.country?.flag_url && (
                        <img 
                          src={user.location.country.flag_url} 
                          alt={user.location.country.name}
                          className="inline-block ml-2 h-4 w-6"
                        />
                      )}
                    </span>
                  </div>
                )}

                {user.marketing_mobile_number && (
                  <div className="flex items-center gap-2">
                    <Phone className="h-4 w-4 text-muted-foreground" />
                    <span data-testid="text-phone">{user.marketing_mobile_number}</span>
                  </div>
                )}

                {user.primary_language && (
                  <div className="flex items-center gap-2">
                    <Globe className="h-4 w-4 text-muted-foreground" />
                    <span data-testid="text-language">Primary Language: {user.primary_language}</span>
                  </div>
                )}

                {user.timezone && (
                  <div className="flex items-center gap-2">
                    <Calendar className="h-4 w-4 text-muted-foreground" />
                    <span data-testid="text-timezone">
                      Timezone: {user.timezone.name} (GMT{user.timezone.offset >= 0 ? '+' : ''}{user.timezone.offset})
                    </span>
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Verification Status */}
            <Card>
              <CardHeader>
                <CardTitle>Verification Status</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
                  <div className="flex items-center gap-2">
                    <Badge variant={user.status?.email_verified ? "default" : "secondary"}>
                      Email {user.status?.email_verified ? "Verified" : "Not Verified"}
                    </Badge>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge variant={user.status?.phone_verified ? "default" : "secondary"}>
                      Phone {user.status?.phone_verified ? "Verified" : "Not Verified"}
                    </Badge>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge variant={user.status?.identity_verified ? "default" : "secondary"}>
                      Identity {user.status?.identity_verified ? "Verified" : "Not Verified"}
                    </Badge>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge variant={user.status?.facebook_connected ? "default" : "secondary"}>
                      Facebook {user.status?.facebook_connected ? "Connected" : "Not Connected"}
                    </Badge>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge variant={user.status?.freelancer_verified ? "default" : "secondary"}>
                      Freelancer {user.status?.freelancer_verified ? "Verified" : "Not Verified"}
                    </Badge>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Profile Description */}
            {user.profile_description && (
              <Card>
                <CardHeader>
                  <CardTitle>Profile Description</CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="text-sm leading-relaxed" data-testid="text-description">
                    {user.profile_description}
                  </p>
                </CardContent>
              </Card>
            )}

            {/* Registration Info */}
            <Card>
              <CardHeader>
                <CardTitle>Registration Information</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="flex items-center gap-2">
                  <Calendar className="h-4 w-4 text-muted-foreground" />
                  <span data-testid="text-registration-date">
                    Member since: {new Date(user.registration_date * 1000).toLocaleDateString()}
                  </span>
                </div>
              </CardContent>
            </Card>
          </div>
        )}
      </div>
    </AdminLayout>
  );
}