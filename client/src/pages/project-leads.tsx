import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { AdminLayout } from "@/components/admin-layout";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Avatar, AvatarImage, AvatarFallback } from "@/components/ui/avatar";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { Clock, MapPin, DollarSign, User, Trash2, ExternalLink } from "lucide-react";
import { type Project } from "@shared/schema";
import { useState, useEffect } from "react";

export default function ProjectLeadsPage() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [expandedDescriptions, setExpandedDescriptions] = useState<Set<number>>(new Set());
  const [fullProjectsData, setFullProjectsData] = useState<any>(null);

  // Fetch saved projects
  const { data: projects = [], isLoading, error } = useQuery<Project[]>({
    queryKey: ["/api/projects"],
    retry: 1,
  });

  // Fetch full project data from Freelancer API
  const { data: freelancerData, isLoading: isLoadingFreelancer } = useQuery({
    queryKey: ["/api/freelancer/projects", "100"], // Fetch more projects to ensure we get all saved ones
    enabled: projects.length > 0,
    retry: 1,
  });

  // Delete project mutation
  const deleteProjectMutation = useMutation({
    mutationFn: async (projectId: string) => {
      const response = await apiRequest("DELETE", `/api/projects/${projectId}`, undefined);
      return response.json();
    },
    onSuccess: () => {
      toast({
        title: "Project removed",
        description: "Project has been removed from your leads",
      });
      queryClient.invalidateQueries({ queryKey: ["/api/projects"] });
    },
    onError: (error: any) => {
      toast({
        title: "Failed to remove project",
        description: error.message || "Unable to remove project",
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

  const formatTimeAgo = (date: string | Date) => {
    const now = Date.now();
    const projectDate = new Date(date);
    const diff = now - projectDate.getTime();
    const days = Math.floor(diff / (1000 * 60 * 60 * 24));
    const hours = Math.floor(diff / (1000 * 60 * 60));
    const minutes = Math.floor(diff / (1000 * 60));

    if (days > 0) return `${days} day${days > 1 ? 's' : ''} ago`;
    if (hours > 0) return `${hours} hour${hours > 1 ? 's' : ''} ago`;
    if (minutes > 0) return `${minutes} minute${minutes > 1 ? 's' : ''} ago`;
    return "Just now";
  };

  const formatAverageBid = (bidAvg: number | undefined, currency: any) => {
    if (!bidAvg || !currency) return "N/A";
    return `${currency.sign}${bidAvg}`;
  };

  const formatDescription = (text: string) => {
    return text.replace(/\\n/g, '\n').replace(/\\r/g, '');
  };

  const truncateDescription = (text: string, limit: number = 200) => {
    if (text.length <= limit) return text;
    return text.substring(0, limit);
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

  const formatRegistrationDate = (timestamp: number) => {
    if (!timestamp) return "Not available";
    const date = new Date(timestamp * 1000);
    return date.toLocaleDateString();
  };

  // Process freelancer data when it loads
  useEffect(() => {
    if (freelancerData && typeof freelancerData === 'object') {
      const data = freelancerData as any;
      if (data.result) {
        setFullProjectsData({
          projects: data.result.projects || [],
          users: data.result.users || {}
        });
      }
    }
  }, [freelancerData]);

  // Helper function to get full project data
  const getFullProjectData = (freelancerId: number) => {
    if (!fullProjectsData?.projects) return null;
    return fullProjectsData.projects.find((p: any) => p.id === freelancerId);
  };

  // Helper function to get user data
  const getFullUserData = (ownerId: number) => {
    if (!ownerId || !fullProjectsData?.users) return null;
    return fullProjectsData.users[ownerId.toString()] || null;
  };

  const handleDeleteProject = async (project: Project) => {
    if (confirm(`Are you sure you want to remove "${project.title}" from your project leads?`)) {
      deleteProjectMutation.mutate(project.id);
    }
  };

  if (error) {
    return (
      <AdminLayout>
        <div className="flex items-center justify-center h-96">
          <div className="text-center">
            <p className="text-destructive mb-4">Failed to load your saved projects</p>
            <Button onClick={() => window.location.reload()}>Try Again</Button>
          </div>
        </div>
      </AdminLayout>
    );
  }

  return (
    <AdminLayout>
      <div className="space-y-6">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold">Project Leads</h1>
            <p className="text-muted-foreground">
              Your saved projects ({(projects as Project[]).length} total)
            </p>
          </div>
        </div>

        {/* Project listings */}
        <div className="space-y-4">
          {isLoading
            ? Array.from({ length: 5 }).map((_, index) => (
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
            : (projects as Project[]).map((project: Project) => {
                const currency = project.currency as any;
                const budget = project.budget as any;
                const bidStats = project.bid_stats as any;
                
                // Get full project data from Freelancer API
                const fullProject = getFullProjectData(project.freelancerId);
                const fullUser = getFullUserData(project.ownerId);
                const userToShow = fullUser || fullProject?.owner;

                const avatarUrl = fullUser?.avatar_large_cdn || 
                                fullUser?.avatar_cdn || 
                                (fullUser?.avatar_large ? `https:${fullUser.avatar_large}` : null) ||
                                (fullUser?.avatar ? `https:${fullUser.avatar}` : null) ||
                                fullProject?.owner?.avatar_32_url ||
                                fullProject?.owner?.avatar_large_url;

                return (
                  <Card key={project.id} className="group hover:shadow-xl transition-all duration-300 border-l-4 border-gradient-to-r from-blue-500 to-purple-600 bg-gradient-to-br from-white to-blue-50/30 dark:from-gray-900 dark:to-blue-950/30">
                    <CardContent className="p-6">
                      <div className="flex justify-between items-start mb-4">
                        <div className="flex-1">
                          <div className="flex items-center gap-2 mb-2">
                            <h3 className="text-lg font-semibold bg-gradient-to-r from-blue-600 to-purple-600 bg-clip-text text-transparent group-hover:from-purple-600 group-hover:to-blue-600 transition-all duration-300" data-testid={`project-title-${project.id}`}>
                              {project.title}
                            </h3>
                            <div className="text-xs text-muted-foreground ml-auto">
                              Saved {project.createdAt ? formatTimeAgo(project.createdAt) : ''}
                            </div>
                          </div>
                          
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
                            {project.type && <Badge className="bg-gradient-to-r from-emerald-500 to-teal-600 text-white text-xs shadow-lg">{project.type}</Badge>}
                          </div>

                          {/* User Information - Always show like in Explore FL */}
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
                                  <span className="text-muted-foreground">Project ID:</span> {project.freelancerId}
                                </div>
                                <div>
                                  <span className="text-muted-foreground">Owner ID:</span> {userToShow?.id || project.ownerId || "N/A"}
                                </div>
                                <div>
                                  <span className="text-muted-foreground">Username:</span> @{userToShow?.username || fullProject?.owner?.username || "Anonymous"}
                                </div>
                                <div>
                                  <span className="text-muted-foreground">Public Name:</span> {fullUser?.public_name || fullUser?.display_name || userToShow?.username || fullProject?.owner?.username || "Not available"}
                                </div>
                                <div>
                                  <span className="text-muted-foreground">Location:</span> {
                                    [fullUser?.location?.city, fullUser?.location?.country?.name || fullProject?.owner?.country?.name]
                                      .filter(Boolean)
                                      .join(", ") || "Not specified"
                                  }
                                </div>
                                <div>
                                  <span className="text-muted-foreground">Reviews:</span> {fullUser?.reputation?.entire_site?.overall?.count || userToShow?.reputation?.entire_site?.overall?.count || fullProject?.owner?.reputation?.entire_site?.overall?.count || 0} reviews
                                </div>
                                <div>
                                  <span className="text-muted-foreground">Registered:</span> {formatRegistrationDate(fullUser?.registration_date || userToShow?.registration_date || fullProject?.owner?.registration_date || 0)}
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

                          {/* Project Description */}
                          <div className="mb-4">
                            <h4 className="font-medium mb-2">Description:</h4>
                            <div className="text-muted-foreground text-sm bg-gradient-to-br from-slate-50 to-gray-100 dark:from-slate-900 dark:to-gray-800 border border-slate-200 dark:border-slate-700 rounded-md p-3 shadow-sm" data-testid={`project-description-${project.id}`}>
                              {(() => {
                                const description = fullProject?.description || project.description || "No description available";
                                const isExpanded = expandedDescriptions.has(project.freelancerId);
                                const shouldShowToggle = description.length > 200;
                                
                                return (
                                  <>
                                    <div className="whitespace-pre-wrap break-words">
                                      {isExpanded ? formatDescription(description) : formatDescription(truncateDescription(description))}
                                    </div>
                                    {shouldShowToggle && (
                                      <button
                                        onClick={() => toggleDescription(project.freelancerId)}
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
                              <span className="text-green-700 dark:text-green-300 font-medium">{formatBudget(currency, budget)}</span>
                            </div>
                            <div className="flex items-center p-2 rounded-lg bg-gradient-to-r from-blue-50 to-indigo-50 dark:from-blue-950/30 dark:to-indigo-950/30 border border-blue-200 dark:border-blue-800">
                              <User className="w-4 h-4 mr-2 text-blue-600 dark:text-blue-400" />
                              <span className="text-blue-700 dark:text-blue-300 font-medium">Avg Bid: {formatAverageBid(bidStats?.bid_avg, currency)}</span>
                            </div>
                            <div className="flex items-center p-2 rounded-lg bg-gradient-to-r from-purple-50 to-pink-50 dark:from-purple-950/30 dark:to-pink-950/30 border border-purple-200 dark:border-purple-800">
                              <User className="w-4 h-4 mr-2 text-purple-600 dark:text-purple-400" />
                              <span className="text-purple-700 dark:text-purple-300 font-medium">Total Bids: {bidStats?.bid_count || 0}</span>
                            </div>
                            <div className="flex items-center p-2 rounded-lg bg-gradient-to-r from-orange-50 to-red-50 dark:from-orange-950/30 dark:to-red-950/30 border border-orange-200 dark:border-orange-800">
                              <Clock className="w-4 h-4 mr-2 text-orange-600 dark:text-orange-400" />
                              <span className="text-orange-700 dark:text-orange-300 font-medium">
                                {project.submitdate ? formatTimeAgo(project.submitdate) : "Unknown"}
                              </span>
                            </div>
                          </div>

                          {/* Skills/Jobs */}
                          {fullProject?.jobs && fullProject.jobs.length > 0 && (
                            <div className="mt-3 flex flex-wrap gap-1">
                              {fullProject.jobs.slice(0, 5).map((job: any, index: number) => (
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
                              {fullProject.jobs.length > 5 && (
                                <Badge className="text-xs bg-gradient-to-r from-gray-500 to-slate-600 text-white shadow-sm">
                                  +{fullProject.jobs.length - 5} more
                                </Badge>
                              )}
                            </div>
                          </div>

                        </div>

                        {/* Action buttons */}
                        <div className="flex space-x-2 ml-4">
                          <Button
                            size="sm"
                            onClick={() => window.open(`https://www.freelancer.com/projects/${project.freelancerId}`, '_blank')}
                            className="bg-gradient-to-r from-blue-500 to-indigo-600 hover:from-indigo-600 hover:to-blue-700 text-white shadow-lg transform hover:scale-105 transition-all duration-300"
                            data-testid={`button-view-${project.id}`}
                          >
                            <ExternalLink className="w-4 h-4 mr-2" />
                            View
                          </Button>
                          <Button
                            size="sm"
                            onClick={() => handleDeleteProject(project)}
                            disabled={deleteProjectMutation.isPending}
                            className="bg-gradient-to-r from-red-500 to-pink-600 hover:from-pink-600 hover:to-red-700 text-white shadow-lg transform hover:scale-105 transition-all duration-300"
                            data-testid={`button-delete-${project.id}`}
                          >
                            <Trash2 className="w-4 h-4 mr-2" />
                            {deleteProjectMutation.isPending ? "Removing..." : "Remove"}
                          </Button>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                );
              })}
        </div>

        {(projects as Project[]).length === 0 && !isLoading && (
          <div className="text-center py-12">
            <div className="mx-auto w-24 h-24 bg-muted rounded-full flex items-center justify-center mb-4">
              <User className="w-12 h-12 text-muted-foreground" />
            </div>
            <h3 className="text-lg font-semibold mb-2">No saved projects yet</h3>
            <p className="text-muted-foreground mb-4">
              Go to Explore FL to find and save interesting projects
            </p>
            <Button asChild>
              <a href="/explore-fl">Explore Projects</a>
            </Button>
          </div>
        )}
      </div>
    </AdminLayout>
  );
}