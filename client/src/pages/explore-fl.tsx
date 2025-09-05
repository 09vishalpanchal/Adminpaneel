import { useState, useEffect } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { AdminLayout } from "@/components/admin-layout";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Avatar, AvatarImage, AvatarFallback } from "@/components/ui/avatar";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { Clock, MapPin, DollarSign, User, Bookmark, BookmarkCheck } from "lucide-react";

interface FreelancerProject {
  id: number;
  title: string;
  preview_description: string;
  description: string;
  type: string;
  owner_id: number;
  currency: {
    code: string;
    sign: string;
  };
  budget: {
    minimum: number;
    maximum: number;
  };
  owner: {
    id: number;
    username: string;
    public_name?: string;
    display_name?: string;
    avatar_32_url?: string;
    avatar_large_url?: string;
    country: {
      name: string;
    };
    registration_date?: number;
    role?: string;
    chosen_role?: string;
    reputation?: {
      entire_site?: {
        overall?: {
          score?: number;
          count?: number;
        };
      };
    };
  };
  jobs: Array<{
    id: number;
    name: string;
  }>;
  submitdate: number;
  featured: boolean;
  urgent: boolean;
  hidebids: boolean;
  bid_stats: {
    bid_count: number;
    bid_avg: number;
  };
  location: {
    country: {
      name: string;
    };
    city: string;
  };
  local: boolean;
  language: string;
}

interface FreelancerUser {
  id: number;
  username: string;
  closed: boolean;
  hourly_rate?: number;
  registration_date: number;
  limited_account: boolean;
  display_name: string;
  public_name?: string;
  avatar?: string;
  avatar_cdn?: string;
  avatar_large?: string;
  avatar_large_cdn?: string;
  profile_image?: string;
  location?: {
    country?: {
      name: string;
      code: string;
    };
    city?: string;
  };
  role?: string;
  chosen_role?: string;
  reputation?: {
    entire_site?: {
      overall?: {
        score?: number;
        count?: number;
      };
    };
  };
}

interface FreelancerApiResponse {
  status: string;
  result: {
    projects: FreelancerProject[];
    users: Record<string, FreelancerUser>;
  };
}

export default function ExploreFlPage() {
  const [limit, setLimit] = useState("20");
  const [savedProjects, setSavedProjects] = useState<Set<number>>(new Set());
  const [expandedDescriptions, setExpandedDescriptions] = useState<Set<number>>(new Set());
  const queryClient = useQueryClient();
  const { toast } = useToast();

  // Fetch projects from Freelancer API
  const { data: projectsResponse, isLoading, error } = useQuery({
    queryKey: ["/api/freelancer/projects", { limit }],
    queryFn: async () => {
      const response = await apiRequest("GET", `/api/freelancer/projects?limit=${limit}`, undefined);
      return response.json();
    },
    retry: 1,
  });

  const projects = (projectsResponse as FreelancerApiResponse)?.result?.projects || [];
  const users = (projectsResponse as FreelancerApiResponse)?.result?.users || {};

  // Helper function to get full user data
  const getFullUserData = (ownerId: number): FreelancerUser | null => {
    if (!ownerId || !users) return null;
    return users[ownerId.toString()] || null;
  };


  // Check which projects are already saved
  useEffect(() => {
    if (projects.length > 0) {
      Promise.all(
        projects.map(async (project) => {
          try {
            const response = await apiRequest("GET", `/api/projects/check/${project.id}`, undefined);
            const data = await response.json();
            return { id: project.id, saved: data.saved };
          } catch {
            return { id: project.id, saved: false };
          }
        })
      ).then((results) => {
        const saved = new Set<number>();
        results.forEach((result) => {
          if (result.saved) saved.add(result.id);
        });
        setSavedProjects(saved);
      });
    }
  }, [projects]);

  // Save project mutation
  const saveProjectMutation = useMutation({
    mutationFn: async (project: FreelancerProject) => {
      const projectData = {
        freelancerId: project.id,
        title: project.title,
        description: project.description,
        preview_description: project.preview_description,
        type: project.type,
        currency: project.currency,
        budget: project.budget,
        owner: project.owner,
        jobs: project.jobs,
        submitdate: new Date(project.submitdate * 1000).toISOString(),
        featured: project.featured,
        urgent: project.urgent,
        hidebids: project.hidebids,
        nonpublic: false,
        bid_stats: project.bid_stats,
        location: project.location,
        local: project.local,
        language: project.language,
        upgrades: null,
      };

      const response = await apiRequest("POST", "/api/projects", projectData);
      return response.json();
    },
    onSuccess: (_, project) => {
      setSavedProjects(prev => new Set([...Array.from(prev), project.id]));
      toast({
        title: "Project saved",
        description: "Project has been saved to your leads",
      });
      queryClient.invalidateQueries({ queryKey: ["/api/projects"] });
    },
    onError: (error: any) => {
      toast({
        title: "Failed to save project",
        description: error.message || "Unable to save project",
        variant: "destructive",
      });
    },
  });

  const formatBudget = (currency: any, budget: any) => {
    if (!budget || !currency) return "Budget not specified";
    const min = budget.minimum || 0;
    const max = budget.maximum || 0;
    if (min === max) return `${currency.sign}${min}`;
    return `${currency.sign}${min} - ${currency.sign}${max}`;
  };

  const formatAverageBid = (bidAvg: number, currency: any) => {
    if (!bidAvg || !currency) return "No bids yet";
    return `${currency.sign}${bidAvg.toFixed(2)}`;
  };

  const formatRegistrationDate = (timestamp: number) => {
    if (!timestamp) return "Not available";
    return new Date(timestamp * 1000).toLocaleDateString();
  };

  const formatTimeAgo = (timestamp: number) => {
    const now = Date.now();
    const diff = now - (timestamp * 1000);
    const days = Math.floor(diff / (1000 * 60 * 60 * 24));
    const hours = Math.floor(diff / (1000 * 60 * 60));
    const minutes = Math.floor(diff / (1000 * 60));

    if (days > 0) return `${days} day${days > 1 ? 's' : ''} ago`;
    if (hours > 0) return `${hours} hour${hours > 1 ? 's' : ''} ago`;
    if (minutes > 0) return `${minutes} minute${minutes > 1 ? 's' : ''} ago`;
    return "Just now";
  };

  const truncateDescription = (text: string, maxLength: number = 200) => {
    if (text.length <= maxLength) return text;
    return text.substring(0, maxLength).trim() + "...";
  };

  const formatDescription = (text: string) => {
    return text
      .split('\n')
      .map((line, index) => (
        <span key={index}>
          {line}
          {index < text.split('\n').length - 1 && <br />}
        </span>
      ));
  };

  const toggleDescription = (projectId: number) => {
    setExpandedDescriptions(prev => {
      const newSet = new Set(prev);
      if (newSet.has(projectId)) {
        newSet.delete(projectId);
      } else {
        newSet.add(projectId);
      }
      return newSet;
    });
  };

  if (error) {
    return (
      <AdminLayout>
        <div className="flex items-center justify-center h-96">
          <div className="text-center">
            <p className="text-destructive mb-4">Failed to load projects from Freelancer</p>
            <Button onClick={() => window.location.reload()}>Try Again</Button>
          </div>
        </div>
      </AdminLayout>
    );
  }

  return (
    <AdminLayout>
      <div className="space-y-6">
        {/* Header with limit selector */}
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold">Explore Freelancer Projects</h1>
            <p className="text-muted-foreground">Discover new project opportunities</p>
          </div>
          <div className="flex items-center space-x-2">
            <span className="text-sm text-muted-foreground">Limit:</span>
            <Select value={limit} onValueChange={setLimit}>
              <SelectTrigger className="w-24">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="10">10</SelectItem>
                <SelectItem value="20">20</SelectItem>
                <SelectItem value="50">50</SelectItem>
                <SelectItem value="100">100</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>

        {/* Project listings */}
        <div className="space-y-4">
          {isLoading
            ? Array.from({ length: parseInt(limit) }).map((_, index) => (
                <Card key={index}>
                  <CardContent className="p-6">
                    <div className="space-y-3">
                      <Skeleton className="h-6 w-3/4" />
                      <Skeleton className="h-4 w-full" />
                      <Skeleton className="h-4 w-full" />
                      <div className="flex space-x-2">
                        <Skeleton className="h-6 w-20" />
                        <Skeleton className="h-6 w-16" />
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ))
            : projects.map((project) => {
                const isSaved = savedProjects.has(project.id);
                const isSaving = saveProjectMutation.isPending;

                return (
                  <Card key={project.id} className="hover:shadow-md transition-shadow">
                    <CardContent className="p-6">
                      <div className="flex justify-between items-start mb-4">
                        <div className="flex-1">
                          <h3 className="text-lg font-semibold mb-2" data-testid={`project-title-${project.id}`}>
                            {project.title}
                          </h3>
                          
                          {/* Project badges */}
                          <div className="flex space-x-2 mb-3">
                            {project.featured && (
                              <Badge variant="secondary" className="bg-yellow-100 text-yellow-800">
                                Featured
                              </Badge>
                            )}
                            {project.urgent && (
                              <Badge variant="destructive">Urgent</Badge>
                            )}
                            <Badge variant="outline">{project.type}</Badge>
                          </div>

                          {/* User Information */}
                          {(() => {
                            const fullUser = getFullUserData(project.owner_id);
                            const userToShow = fullUser || project.owner;
                            
                            const avatarUrl = fullUser?.avatar_large_cdn || 
                                            fullUser?.avatar_cdn || 
                                            (fullUser?.avatar_large ? `https:${fullUser.avatar_large}` : null) ||
                                            (fullUser?.avatar ? `https:${fullUser.avatar}` : null) ||
                                            project.owner?.avatar_32_url ||
                                            project.owner?.avatar_large_url;
                            
                            
                            return (
                              <div className="mb-4 p-3 bg-muted/50 rounded-lg border">
                                <div className="flex items-center mb-3">
                                  <Avatar className="w-8 h-8 mr-3">
                                    <AvatarImage 
                                      src={avatarUrl} 
                                      alt={fullUser?.display_name || userToShow?.username || "User"}
                                    />
                                    <AvatarFallback>
                                      <User className="w-4 h-4" />
                                    </AvatarFallback>
                                  </Avatar>
                                  <span className="font-medium text-sm">Project Owner</span>
                                </div>
                                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2 text-sm">
                                  <div>
                                    <span className="text-muted-foreground">Project ID:</span> {project.id}
                                  </div>
                                  <div>
                                    <span className="text-muted-foreground">Owner ID:</span> {userToShow?.id || project.owner?.id || "N/A"}
                                  </div>
                                  <div>
                                    <span className="text-muted-foreground">Username:</span> @{userToShow?.username || project.owner?.username || "Anonymous"}
                                  </div>
                                  <div>
                                    <span className="text-muted-foreground">Public Name:</span> {fullUser?.public_name || fullUser?.display_name || userToShow?.username || project.owner?.username || "Not available"}
                                  </div>
                                  <div>
                                    <span className="text-muted-foreground">Location:</span> {
                                      [fullUser?.location?.city, fullUser?.location?.country?.name || project.owner?.country?.name]
                                        .filter(Boolean)
                                        .join(", ") || "Not specified"
                                    }
                                  </div>
                                  <div>
                                    <span className="text-muted-foreground">Reviews:</span> {fullUser?.reputation?.entire_site?.overall?.count || userToShow?.reputation?.entire_site?.overall?.count || project.owner?.reputation?.entire_site?.overall?.count || 0} reviews
                                  </div>
                                  <div>
                                    <span className="text-muted-foreground">Registered:</span> {formatRegistrationDate(fullUser?.registration_date || userToShow?.registration_date || project.owner?.registration_date || 0)}
                                  </div>
                                  <div>
                                    <span className="text-muted-foreground">Role:</span> {fullUser?.role || fullUser?.chosen_role || "Not specified"}
                                  </div>
                                  {fullUser?.hourly_rate && (
                                    <div>
                                      <span className="text-muted-foreground">Hourly Rate:</span> ${fullUser.hourly_rate}/hr
                                    </div>
                                  )}
                                </div>
                              </div>
                            );
                          })()}

                          {/* Project Description */}
                          <div className="mb-4">
                            <h4 className="font-medium mb-2">Description:</h4>
                            <div className="text-muted-foreground text-sm bg-background border rounded-md p-3" data-testid={`project-description-${project.id}`}>
                              {(() => {
                                const description = project.description || project.preview_description || "No description available";
                                const isExpanded = expandedDescriptions.has(project.id);
                                const shouldShowToggle = description.length > 200;
                                
                                return (
                                  <>
                                    <div className="whitespace-pre-wrap break-words">
                                      {isExpanded ? formatDescription(description) : formatDescription(truncateDescription(description))}
                                    </div>
                                    {shouldShowToggle && (
                                      <button
                                        onClick={() => toggleDescription(project.id)}
                                        className="mt-2 text-blue-600 hover:text-blue-800 dark:text-blue-400 dark:hover:text-blue-300 font-medium text-xs"
                                        data-testid={`button-${isExpanded ? 'less' : 'more'}-${project.id}`}
                                      >
                                        {isExpanded ? "Show Less" : "Show More"}
                                      </button>
                                    )}
                                  </>
                                );
                              })()}
                            </div>
                          </div>

                          {/* Project details */}
                          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 text-sm">
                            <div className="flex items-center text-muted-foreground">
                              <DollarSign className="w-4 h-4 mr-2" />
                              <span>{project.type === 'FIXED' ? 'Fixed' : 'Hourly'}: {formatBudget(project.currency, project.budget)}</span>
                            </div>
                            <div className="flex items-center text-muted-foreground">
                              <User className="w-4 h-4 mr-2" />
                              <span>Avg Bid: {formatAverageBid(project.bid_stats?.bid_avg, project.currency)}</span>
                            </div>
                            <div className="flex items-center text-muted-foreground">
                              <User className="w-4 h-4 mr-2" />
                              <span>Total Bids: {project.bid_stats?.bid_count || 0}</span>
                            </div>
                            <div className="flex items-center text-muted-foreground">
                              <Clock className="w-4 h-4 mr-2" />
                              <span>{formatTimeAgo(project.submitdate)}</span>
                            </div>
                          </div>

                          {/* Skills/Jobs */}
                          {project.jobs && project.jobs.length > 0 && (
                            <div className="mt-3 flex flex-wrap gap-1">
                              {project.jobs.slice(0, 5).map((job) => (
                                <Badge key={job.id} variant="secondary" className="text-xs">
                                  {job.name}
                                </Badge>
                              ))}
                              {project.jobs.length > 5 && (
                                <Badge variant="secondary" className="text-xs">
                                  +{project.jobs.length - 5} more
                                </Badge>
                              )}
                            </div>
                          )}

                          {/* Bid stats */}
                          {project.bid_stats && (
                            <div className="mt-3 text-sm text-muted-foreground">
                              {project.bid_stats.bid_count} bid{project.bid_stats.bid_count !== 1 ? 's' : ''}
                              {project.bid_stats.bid_avg && (
                                <span> • Avg bid: {formatAverageBid(project.bid_stats.bid_avg, project.currency)}</span>
                              )}
                            </div>
                          )}
                        </div>

                        {/* Save button */}
                        <Button
                          onClick={() => !isSaved && saveProjectMutation.mutate(project)}
                          disabled={isSaved || isSaving}
                          variant={isSaved ? "secondary" : "default"}
                          className="ml-4"
                          data-testid={`button-save-${project.id}`}
                        >
                          {isSaved ? (
                            <>
                              <BookmarkCheck className="w-4 h-4 mr-2" />
                              Saved
                            </>
                          ) : (
                            <>
                              <Bookmark className="w-4 h-4 mr-2" />
                              {isSaving ? "Saving..." : "Save"}
                            </>
                          )}
                        </Button>
                      </div>
                    </CardContent>
                  </Card>
                );
              })}
        </div>

        {projects.length === 0 && !isLoading && (
          <div className="text-center py-12">
            <p className="text-muted-foreground mb-4">No projects found</p>
            <Button onClick={() => window.location.reload()}>Refresh</Button>
          </div>
        )}
      </div>
    </AdminLayout>
  );
}