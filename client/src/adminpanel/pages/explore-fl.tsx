import { useState, useEffect, useCallback, useRef, useMemo } from "react";
import { useInfiniteQuery, useMutation, useQueryClient, useQuery } from "@tanstack/react-query";
import { AdminLayout } from "@/adminpanel/components/admin-layout";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Avatar, AvatarImage, AvatarFallback } from "@/components/ui/avatar";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { Clock, MapPin, DollarSign, User, Bookmark, BookmarkCheck, Star } from "lucide-react";
import type { FlClient, Project } from "@shared/schema";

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
    employer_reputation?: {
      entire_site?: {
        overall?: {
          score?: number;
          count?: number;
        };
      };
      entire_history?: {
        reviews?: number;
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
  company?: string;
  reputation?: {
    entire_site?: {
      overall?: {
        score?: number;
        count?: number;
      };
    };
  };
  employer_reputation?: {
    entire_site?: {
      overall?: {
        score?: number;
        count?: number;
      };
    };
    entire_history?: {
      reviews?: number;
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
  const [savingProjectId, setSavingProjectId] = useState<number | null>(null);
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const loadMoreRef = useRef<HTMLDivElement>(null);

  // Fetch FL clients for client recognition
  const { data: flClients = [] } = useQuery<FlClient[]>({
    queryKey: ["/api/fl-clients"],
  });

  // Fetch saved projects for efficient lookup
  const { data: savedProjectsData = [] } = useQuery<Project[]>({
    queryKey: ["/api/projects"],
  });

  // Create a Set of saved freelancer IDs for fast lookup
  const savedProjectIds = useMemo(() => {
    const ids = new Set<number>();
    savedProjectsData.forEach(project => {
      if (project.freelancerId) {
        ids.add(project.freelancerId);
      }
    });
    return ids;
  }, [savedProjectsData]);

  // Check if a username is a known client
  const isKnownClient = useCallback((username: string) => {
    return flClients.some(client => 
      client.username.toLowerCase() === username?.toLowerCase()
    );
  }, [flClients]);

  // Fetch projects from Freelancer API with infinite scrolling
  const {
    data,
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
    isLoading,
    error,
    refetch
  } = useInfiniteQuery({
    queryKey: ["/api/freelancer/projects", { limit }],
    queryFn: async ({ pageParam = 0 }) => {
      const response = await apiRequest(
        "GET",
        `/api/freelancer/projects?limit=${limit}&offset=${pageParam}`,
        undefined
      );
      return response.json();
    },
    getNextPageParam: (lastPage, allPages) => {
      const lastPageData = lastPage as FreelancerApiResponse;
      if (!lastPageData?.result?.projects || lastPageData.result.projects.length === 0) {
        return undefined; // No more pages
      }
      // Calculate next offset
      const currentOffset = allPages.length * parseInt(limit);
      return lastPageData.result.projects.length === parseInt(limit) ? currentOffset : undefined;
    },
    initialPageParam: 0,
    retry: 1,
  });

  // Flatten all projects from all pages
  const allProjects = data?.pages?.flatMap((page: FreelancerApiResponse) => page?.result?.projects || []) || [];
  
  // Combine all users from all pages
  const allUsers = data?.pages?.reduce((acc: Record<string, FreelancerUser>, page: FreelancerApiResponse) => {
    return { ...acc, ...(page?.result?.users || {}) };
  }, {}) || {};

  const projects = allProjects;
  const users = allUsers;

  // Helper function to get full user data
  const getFullUserData = (ownerId: number): FreelancerUser | null => {
    if (!ownerId || !users) return null;
    return users[ownerId.toString()] || null;
  };

  // Intersection Observer for infinite scroll
  const handleObserver = useCallback((entries: IntersectionObserverEntry[]) => {
    const [target] = entries;
    if (target.isIntersecting && hasNextPage && !isFetchingNextPage) {
      fetchNextPage();
    }
  }, [fetchNextPage, hasNextPage, isFetchingNextPage]);

  useEffect(() => {
    const element = loadMoreRef.current;
    if (!element) return;

    const observer = new IntersectionObserver(handleObserver, {
      threshold: 0.1,
    });
    observer.observe(element);

    return () => {
      if (element) {
        observer.unobserve(element);
      }
    };
  }, [handleObserver]);

  // Reset data when limit changes
  useEffect(() => {
    refetch();
  }, [limit, refetch]);


  // Update savedProjects state when savedProjectIds changes
  useEffect(() => {
    setSavedProjects(savedProjectIds);
  }, [savedProjectIds]);

  // Save project mutation - includes user data for local storage
  const saveProjectMutation = useMutation({
    mutationFn: async (project: FreelancerProject) => {
      setSavingProjectId(project.id);
      // Get full user data for this project owner
      const fullUser = getFullUserData(project.owner_id);
      
      const projectData = {
        freelancerId: project.id,
        ownerId: project.owner_id,
        title: project.title,
        description: project.description || project.preview_description || "",
        type: project.type,
        currency: {
          code: project.currency?.code || "",
          sign: project.currency?.sign || "$"
        },
        budget: {
          minimum: project.budget?.minimum || 0,
          maximum: project.budget?.maximum || 0
        },
        bid_stats: {
          bid_count: project.bid_stats?.bid_count || 0,
          bid_avg: project.bid_stats?.bid_avg || 0
        },
        submitdate: new Date(project.submitdate * 1000).toISOString(),
        featured: project.featured || false,
        urgent: project.urgent || false,
        // Save user data for Project Leads page
        ownerData: {
          id: project.owner?.id || project.owner_id,
          username: fullUser?.username || project.owner?.username || "Anonymous",
          display_name: fullUser?.display_name || fullUser?.public_name || project.owner?.public_name || project.owner?.display_name,
          avatar: fullUser?.avatar_large_cdn || fullUser?.avatar_cdn || (fullUser?.avatar_large ? `https:${fullUser.avatar_large}` : null) || (fullUser?.avatar ? `https:${fullUser.avatar}` : null) || project.owner?.avatar_32_url || project.owner?.avatar_large_url,
          location: {
            city: fullUser?.location?.city || project.owner?.country?.name,
            country: fullUser?.location?.country?.name || project.owner?.country?.name
          },
          registration_date: fullUser?.registration_date || project.owner?.registration_date,
          reputation: fullUser?.reputation || project.owner?.reputation,
          employer_reputation: fullUser?.employer_reputation || project.owner?.employer_reputation,
          reviews: fullUser?.employer_reputation?.entire_history?.reviews || project.owner?.employer_reputation?.entire_history?.reviews || 0,
          role: fullUser?.role || fullUser?.chosen_role,
          hourly_rate: fullUser?.hourly_rate,
          company: fullUser?.company
        },
        // Save jobs/skills data
        jobs: project.jobs || [],
        // Set lead source to Freelance for API projects
        leadSource: "Freelance"
      };

      const response = await apiRequest("POST", "/api/projects", projectData);
      return response.json();
    },
    onSuccess: (_, project) => {
      setSavingProjectId(null);
      // Invalidate queries to refresh data
      queryClient.invalidateQueries({ queryKey: ["/api/projects"] });
      queryClient.invalidateQueries({ queryKey: ["/api/fl-clients"] });
      toast({
        title: "Project saved",
        description: "Project has been saved to your leads",
      });
    },
    onError: (error: any) => {
      setSavingProjectId(null);
      toast({
        title: "Failed to save project",
        description: error.message || "Unable to save project",
        variant: "destructive",
      });
    },
  });

  const formatBudget = (currency: any, budget: any, projectType: string) => {
    if (!budget || !currency) return "Budget not specified";
    const min = budget.minimum || 0;
    const max = budget.maximum || 0;
    const hourlyText = projectType === "HOURLY" ? "/hour" : "";
    if (min === max) return `${currency.sign}${min}${hourlyText}`;
    return `${currency.sign}${min} - ${currency.sign}${max}${hourlyText}`;
  };

  const formatAverageBid = (bidAvg: number, currency: any) => {
    if (!bidAvg || !currency) return "No bids yet";
    return `${currency.sign}${bidAvg.toFixed(2)}`;
  };

  const formatRegistrationDate = (timestamp: number) => {
    if (!timestamp) return "Not available";
    
    const registrationDate = new Date(timestamp * 1000);
    const now = new Date();
    const diffTime = now.getTime() - registrationDate.getTime();
    const diffDays = Math.floor(diffTime / (1000 * 60 * 60 * 24));
    
    if (diffDays === 0) return "today";
    if (diffDays === 1) return "yesterday";
    if (diffDays < 30) return `${diffDays} days ago`;
    
    const diffYears = Math.floor(diffDays / 365);
    const remainingAfterYears = diffDays % 365;
    const diffMonths = Math.floor(remainingAfterYears / 30);
    const remainingDays = remainingAfterYears % 30;
    
    // Handle years
    if (diffYears > 0) {
      if (diffMonths === 0) return `${diffYears} year${diffYears > 1 ? 's' : ''} ago`;
      return `${diffYears} year${diffYears > 1 ? 's' : ''} ${diffMonths} month${diffMonths > 1 ? 's' : ''} ago`;
    }
    
    // Handle months only
    const totalMonths = Math.floor(diffDays / 30);
    const daysAfterMonths = diffDays % 30;
    
    if (totalMonths === 1 && daysAfterMonths === 0) return "1 month ago";
    if (totalMonths === 1) return `1 month ${daysAfterMonths} days ago`;
    if (daysAfterMonths === 0) return `${totalMonths} months ago`;
    return `${totalMonths} months ${daysAfterMonths} days ago`;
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
      <div className="-mx-6 -my-6">
        <div className="px-6 py-6 space-y-6">
          {/* Header with limit selector */}
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-2xl font-bold">Explore Freelancer Projects</h1>
              <p className="text-muted-foreground">
                Discover new project opportunities ({projects.length} projects loaded)
              </p>
            </div>
            <div className="flex items-center space-x-2">
              <span className="text-sm text-muted-foreground">Per Page:</span>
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
        </div>

        {/* Project listings - full width */}
        <div className="px-6 space-y-4">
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
                const isSaving = savingProjectId === project.id;

                return (
                  <Card key={project.id} className="group hover:shadow-xl transition-all duration-300 border-l-4 border-gradient-to-r from-blue-500 to-purple-600 bg-gradient-to-br from-white to-blue-50/30 dark:from-gray-900 dark:to-blue-950/30">
                    <CardContent className="p-6">
                      <div className="flex justify-between items-start mb-4">
                        <div className="flex-1">
                          <h3 className="text-lg font-semibold mb-2 bg-gradient-to-r from-blue-600 to-purple-600 bg-clip-text text-transparent group-hover:from-purple-600 group-hover:to-blue-600 transition-all duration-300" data-testid={`project-title-${project.id}`}>
                            {project.title}
                          </h3>
                          
                          {/* Project badges */}
                          <div className="flex space-x-2 mb-3">
                            {project.featured && (
                              <Badge className="bg-gradient-to-r from-yellow-400 to-orange-500 text-white text-xs shadow-lg">
                                Featured
                              </Badge>
                            )}
                            {project.urgent && (
                              <Badge className="bg-gradient-to-r from-red-500 to-pink-500 text-white text-xs shadow-lg">Urgent</Badge>
                            )}
                            {(() => {
                              const fullUser = getFullUserData(project.owner_id);
                              const username = fullUser?.username || project.owner?.username;
                              return username && isKnownClient(username) && (
                                <Badge className="bg-gradient-to-r from-green-500 to-emerald-500 text-white text-xs shadow-lg" data-testid={`badge-previous-client-${project.id}`}>
                                  <Star className="w-3 h-3 mr-1" />
                                  Previous Client
                                </Badge>
                              );
                            })()}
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
                              <div className="mb-4 p-3 bg-gradient-to-r from-indigo-50 to-purple-50 dark:from-indigo-950/50 dark:to-purple-950/50 rounded-lg border border-indigo-200 dark:border-indigo-800">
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
                                    <span className="text-muted-foreground">Reviews:</span> {fullUser?.employer_reputation?.entire_history?.reviews || userToShow?.employer_reputation?.entire_history?.reviews || project.owner?.employer_reputation?.entire_history?.reviews || 0} reviews
                                  </div>
                                  <div>
                                    <span className="text-muted-foreground">Registered:</span> {formatRegistrationDate(fullUser?.registration_date || userToShow?.registration_date || project.owner?.registration_date || 0)}
                                  </div>
                                  <div>
                                    <span className="text-muted-foreground">Role:</span> {fullUser?.role || fullUser?.chosen_role || "Not specified"}
                                  </div>
                                  {fullUser?.company && (
                                    <div>
                                      <span className="text-muted-foreground">Company:</span> {fullUser.company}
                                    </div>
                                  )}
                                </div>
                              </div>
                            );
                          })()}

                          {/* Project Description */}
                          <div className="mb-4">
                            <h4 className="font-medium mb-2">Description:</h4>
                            <div className="text-muted-foreground text-sm bg-gradient-to-br from-slate-50 to-gray-100 dark:from-slate-900 dark:to-gray-800 border border-slate-200 dark:border-slate-700 rounded-md p-3 shadow-sm" data-testid={`project-description-${project.id}`}>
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
                                        className="mt-2 bg-gradient-to-r from-blue-600 to-purple-600 bg-clip-text text-transparent hover:from-purple-600 hover:to-blue-600 font-medium text-xs transition-all duration-300"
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
                            <div className="flex items-center p-2 rounded-lg bg-gradient-to-r from-green-50 to-emerald-50 dark:from-green-950/30 dark:to-emerald-950/30 border border-green-200 dark:border-green-800">
                              <DollarSign className="w-4 h-4 mr-2 text-green-600 dark:text-green-400" />
                              <span className="text-green-700 dark:text-green-300 font-medium">{formatBudget(project.currency, project.budget, project.type)}</span>
                            </div>
                            <div className="flex items-center p-2 rounded-lg bg-gradient-to-r from-blue-50 to-indigo-50 dark:from-blue-950/30 dark:to-indigo-950/30 border border-blue-200 dark:border-blue-800">
                              <User className="w-4 h-4 mr-2 text-blue-600 dark:text-blue-400" />
                              <span className="text-blue-700 dark:text-blue-300 font-medium">Avg Bid: {formatAverageBid(project.bid_stats?.bid_avg, project.currency)}</span>
                            </div>
                            <div className="flex items-center p-2 rounded-lg bg-gradient-to-r from-purple-50 to-pink-50 dark:from-purple-950/30 dark:to-pink-950/30 border border-purple-200 dark:border-purple-800">
                              <User className="w-4 h-4 mr-2 text-purple-600 dark:text-purple-400" />
                              <span className="text-purple-700 dark:text-purple-300 font-medium">Total Bids: {project.bid_stats?.bid_count || 0}</span>
                            </div>
                            <div className="flex items-center p-2 rounded-lg bg-gradient-to-r from-orange-50 to-red-50 dark:from-orange-950/30 dark:to-red-950/30 border border-orange-200 dark:border-orange-800">
                              <Clock className="w-4 h-4 mr-2 text-orange-600 dark:text-orange-400" />
                              <span className="text-orange-700 dark:text-orange-300 font-medium">{formatTimeAgo(project.submitdate)}</span>
                            </div>
                          </div>

                          {/* Skills/Jobs */}
                          {project.jobs && project.jobs.length > 0 && (
                            <div className="mt-3 flex flex-wrap gap-1">
                              {project.jobs.slice(0, 5).map((job, index) => (
                                <Badge key={job.id} className={`text-xs text-white shadow-sm ${
                                  ['bg-gradient-to-r from-cyan-500 to-blue-500',
                                   'bg-gradient-to-r from-violet-500 to-purple-500',
                                   'bg-gradient-to-r from-pink-500 to-rose-500',
                                   'bg-gradient-to-r from-amber-500 to-orange-500',
                                   'bg-gradient-to-r from-teal-500 to-green-500'][index % 5]
                                }`}>
                                  {job.name}
                                </Badge>
                              ))}
                              {project.jobs.length > 5 && (
                                <Badge className="text-xs bg-gradient-to-r from-gray-500 to-slate-600 text-white shadow-sm">
                                  +{project.jobs.length - 5} more
                                </Badge>
                              )}
                            </div>
                          )}

                        </div>

                        {/* Save button */}
                        <Button
                          onClick={() => !isSaved && saveProjectMutation.mutate(project)}
                          disabled={isSaved || isSaving}
                          className={`ml-4 transition-all duration-300 transform hover:scale-105 shadow-lg ${
                            isSaved 
                              ? 'bg-gradient-to-r from-green-500 to-emerald-600 hover:from-green-600 hover:to-emerald-700 text-white shadow-green-200' 
                              : 'bg-gradient-to-r from-blue-500 to-purple-600 hover:from-purple-600 hover:to-blue-700 text-white shadow-blue-200'
                          }`}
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

        {/* Load more trigger element */}
        <div ref={loadMoreRef} className="flex justify-center py-8 px-6">
          {isFetchingNextPage && (
            <div className="flex items-center space-x-2">
              <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-primary"></div>
              <span className="text-muted-foreground">Loading more projects...</span>
            </div>
          )}
          {!hasNextPage && projects.length > 0 && (
            <div className="text-center">
              <p className="text-muted-foreground mb-2">🎉 You've reached the end!</p>
              <p className="text-sm text-muted-foreground">No more projects to load</p>
            </div>
          )}
        </div>

        {projects.length === 0 && !isLoading && (
          <div className="text-center py-12 px-6">
            <div className="mx-auto w-24 h-24 bg-muted rounded-full flex items-center justify-center mb-4">
              <User className="w-12 h-12 text-muted-foreground" />
            </div>
            <h3 className="text-lg font-semibold mb-2">No projects found</h3>
            <p className="text-muted-foreground mb-4">
              Try adjusting the per-page limit or refresh to see new projects
            </p>
            <Button onClick={() => window.location.reload()}>Refresh</Button>
          </div>
        )}
      </div>
    </AdminLayout>
  );
}