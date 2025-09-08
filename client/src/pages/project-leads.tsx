import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { AdminLayout } from "@/components/admin-layout";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { User, Trash2, Filter, Clock, MapPin, DollarSign, Star, Bookmark } from "lucide-react";
import { type Project } from "@shared/schema";
import { useState } from "react";
import { Avatar, AvatarImage, AvatarFallback } from "@/components/ui/avatar";

export default function ProjectLeadsPage() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [statusFilter, setStatusFilter] = useState<string>("");
  const [sourceFilter, setSourceFilter] = useState<string>("");
  const [searchFilter, setSearchFilter] = useState<string>("");

  // Fetch saved projects from local database
  const { data: allProjects = [], isLoading, error } = useQuery<Project[]>({
    queryKey: ["/api/projects"],
    retry: 1,
  });

  // Filter projects based on status, source, and search
  const projects = allProjects.filter((project: Project) => {
    const statusMatch = !statusFilter || project.leadStatus === statusFilter;
    const sourceMatch = !sourceFilter || project.leadSource === sourceFilter;
    
    // Search filter - search across multiple fields
    const searchMatch = !searchFilter || (
      project.clientName?.toLowerCase().includes(searchFilter.toLowerCase()) ||
      project.clientEmail?.toLowerCase().includes(searchFilter.toLowerCase()) ||
      project.clientPhone?.toLowerCase().includes(searchFilter.toLowerCase()) ||
      (project.ownerData as any)?.username?.toLowerCase().includes(searchFilter.toLowerCase()) ||
      (project.ownerData as any)?.display_name?.toLowerCase().includes(searchFilter.toLowerCase()) ||
      project.facebookUrl?.toLowerCase().includes(searchFilter.toLowerCase()) ||
      project.linkedinUrl?.toLowerCase().includes(searchFilter.toLowerCase()) ||
      project.otherUrl?.toLowerCase().includes(searchFilter.toLowerCase())
    );
    
    return statusMatch && sourceMatch && searchMatch;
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

  const formatTimeAgo = (dateString: string) => {
    const date = new Date(dateString);
    const now = Date.now();
    const diff = now - date.getTime();
    const days = Math.floor(diff / (1000 * 60 * 60 * 24));
    const hours = Math.floor(diff / (1000 * 60 * 60));
    const minutes = Math.floor(diff / (1000 * 60));

    if (days > 0) return `${days} day${days > 1 ? 's' : ''} ago`;
    if (hours > 0) return `${hours} hour${hours > 1 ? 's' : ''} ago`;
    if (minutes > 0) return `${minutes} minute${minutes > 1 ? 's' : ''} ago`;
    return "Just now";
  };

  const formatBudget = (currency: any, budget: any, projectType: string) => {
    if (!budget || !currency) return "Budget not specified";
    const min = budget.minimum || 0;
    const max = budget.maximum || 0;
    const hourlyText = projectType === "HOURLY" ? "/hour" : "";
    if (min === max) return `${currency.sign}${min}${hourlyText}`;
    return `${currency.sign}${min} - ${currency.sign}${max}${hourlyText}`;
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
    
    if (diffYears > 0) {
      if (diffMonths === 0) return `${diffYears} year${diffYears > 1 ? 's' : ''} ago`;
      return `${diffYears} year${diffYears > 1 ? 's' : ''} ${diffMonths} month${diffMonths > 1 ? 's' : ''} ago`;
    }
    
    const totalMonths = Math.floor(diffDays / 30);
    const daysAfterMonths = diffDays % 30;
    
    if (totalMonths === 1 && daysAfterMonths === 0) return "1 month ago";
    if (totalMonths === 1) return `1 month ${daysAfterMonths} days ago`;
    if (daysAfterMonths === 0) return `${totalMonths} months ago`;
    return `${totalMonths} months ${daysAfterMonths} days ago`;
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
      <div className="-mx-6 -my-6">
        <div className="px-6 py-6 space-y-6">
          {/* Header */}
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-2xl font-bold">Project Leads</h1>
              <p className="text-muted-foreground">
                Your saved projects ({(allProjects as Project[]).length} total, {projects.length} shown)
              </p>
            </div>
          </div>
        </div>

        {/* Filters */}
        <div className="px-6">
          <div className="flex gap-4 items-center p-4 bg-gray-50 dark:bg-gray-900 rounded-lg border">
            <div className="flex items-center gap-2">
              <Filter className="w-4 h-4 text-gray-500" />
              <span className="text-sm font-medium">Filters:</span>
            </div>
            <div className="flex gap-4 flex-wrap">
              <div>
                <label className="text-xs text-gray-600 dark:text-gray-400 mb-1 block">Search</label>
                <input
                  type="text"
                  placeholder="Search by name, email, phone, username..."
                  value={searchFilter}
                  onChange={(e) => setSearchFilter(e.target.value)}
                  className="px-3 py-1 text-sm border rounded-md bg-white dark:bg-gray-800 border-gray-300 dark:border-gray-600 w-64"
                  data-testid="filter-search"
                />
              </div>
              <div>
                <label className="text-xs text-gray-600 dark:text-gray-400 mb-1 block">Status</label>
                <select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                  className="px-3 py-1 text-sm border rounded-md bg-white dark:bg-gray-800 border-gray-300 dark:border-gray-600"
                  data-testid="filter-status"
                >
                  <option value="">All Statuses</option>
                  <option value="New">New</option>
                  <option value="Reached">Reached</option>
                  <option value="Not Reached">Not Reached</option>
                  <option value="Connected">Connected</option>
                  <option value="Cancelled">Cancelled</option>
                  <option value="Converted">Converted</option>
                  <option value="Callback">Callback</option>
                </select>
              </div>
              <div>
                <label className="text-xs text-gray-600 dark:text-gray-400 mb-1 block">Source</label>
                <select
                  value={sourceFilter}
                  onChange={(e) => setSourceFilter(e.target.value)}
                  className="px-3 py-1 text-sm border rounded-md bg-white dark:bg-gray-800 border-gray-300 dark:border-gray-600"
                  data-testid="filter-source"
                >
                  <option value="">All Sources</option>
                  <option value="Manual">Manual</option>
                  <option value="Freelance">Freelance</option>
                  <option value="Referral">Referral</option>
                  <option value="Website">Website</option>
                  <option value="Social Media">Social Media</option>
                  <option value="Other">Other</option>
                </select>
              </div>
            </div>
          </div>
        </div>

        {/* Project listings - full width */}
        <div className="px-6 space-y-4">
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
                            {project.leadStatus && (
                              <Badge className={`text-xs shadow-lg ${
                                project.leadStatus === "New" ? "bg-gradient-to-r from-blue-400 to-blue-600 text-white" :
                                project.leadStatus === "Reached" ? "bg-gradient-to-r from-yellow-400 to-yellow-600 text-white" :
                                project.leadStatus === "Not Reached" ? "bg-gradient-to-r from-red-400 to-red-600 text-white" :
                                project.leadStatus === "Connected" ? "bg-gradient-to-r from-green-400 to-green-600 text-white" :
                                project.leadStatus === "Cancelled" ? "bg-gradient-to-r from-gray-400 to-gray-600 text-white" :
                                project.leadStatus === "Converted" ? "bg-gradient-to-r from-purple-400 to-purple-600 text-white" :
                                project.leadStatus === "Callback" ? "bg-gradient-to-r from-orange-400 to-orange-600 text-white" :
                                "bg-gradient-to-r from-gray-400 to-gray-600 text-white"
                              }`}>
                                {project.leadStatus}
                              </Badge>
                            )}
                            {project.leadSource && (
                              <Badge className={`text-xs shadow-lg ${
                                project.leadSource === "Freelance" ? "bg-gradient-to-r from-orange-400 to-orange-600 text-white" :
                                project.leadSource === "Manual" ? "bg-gradient-to-r from-teal-400 to-teal-600 text-white" :
                                project.leadSource === "Referral" ? "bg-gradient-to-r from-pink-400 to-pink-600 text-white" :
                                "bg-gradient-to-r from-gray-400 to-gray-600 text-white"
                              }`}>
                                {project.leadSource}
                              </Badge>
                            )}
                          </div>

                          {/* Project Owner Information */}
                          {project.ownerData && (
                            <div className="mb-4 p-3 bg-gradient-to-r from-indigo-50 to-purple-50 dark:from-indigo-950/50 dark:to-purple-950/50 rounded-lg border border-indigo-200 dark:border-indigo-800">
                              <div className="flex items-center mb-3">
                                <Avatar className="w-8 h-8 mr-3">
                                  <AvatarImage 
                                    src={(project.ownerData as any)?.avatar} 
                                    alt={(project.ownerData as any)?.display_name || "User"}
                                  />
                                  <AvatarFallback>
                                    <User className="w-4 h-4" />
                                  </AvatarFallback>
                                </Avatar>
                                <span className="font-medium text-sm">Project Owner</span>
                              </div>
                              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2 text-sm">
                                {project.freelancerId && (
                                  <div>
                                    <span className="text-muted-foreground">Project ID:</span> {project.freelancerId}
                                  </div>
                                )}
                                {project.ownerId && (
                                  <div>
                                    <span className="text-muted-foreground">Owner ID:</span> {project.ownerId}
                                  </div>
                                )}
                                {(project.ownerData as any)?.username && (
                                  <div>
                                    <span className="text-muted-foreground">Username:</span> @{(project.ownerData as any).username}
                                  </div>
                                )}
                                {(project.ownerData as any)?.display_name && (
                                  <div>
                                    <span className="text-muted-foreground">Public Name:</span> {(project.ownerData as any).display_name}
                                  </div>
                                )}
                                {(project.ownerData as any)?.location?.country && (
                                  <div>
                                    <span className="text-muted-foreground">Location:</span> {
                                      [(project.ownerData as any).location?.city, (project.ownerData as any).location?.country]
                                        .filter(Boolean)
                                        .join(", ")
                                    }
                                  </div>
                                )}
                                {(project.ownerData as any)?.reviews !== undefined && (
                                  <div>
                                    <span className="text-muted-foreground">Reviews:</span> {(project.ownerData as any).reviews} reviews
                                  </div>
                                )}
                                {(project.ownerData as any)?.registration_date && (
                                  <div>
                                    <span className="text-muted-foreground">Registered:</span> {formatRegistrationDate((project.ownerData as any).registration_date)}
                                  </div>
                                )}
                                {(project.ownerData as any)?.role && (
                                  <div>
                                    <span className="text-muted-foreground">Role:</span> {(project.ownerData as any).role}
                                  </div>
                                )}
                                {(project.ownerData as any)?.company && (
                                  <div>
                                    <span className="text-muted-foreground">Company:</span> {(project.ownerData as any).company}
                                  </div>
                                )}
                              </div>
                            </div>
                          )}

                          {/* Client Contact Information */}
                          {(project.clientName || project.clientEmail || project.clientPhone || project.facebookUrl || project.linkedinUrl || project.otherUrl) && (
                            <div className="mb-4 p-3 bg-gradient-to-r from-blue-50 to-cyan-50 dark:from-blue-950/50 dark:to-cyan-950/50 rounded-lg border border-blue-200 dark:border-blue-800">
                              <div className="flex items-center mb-3">
                                <User className="w-4 h-4 mr-2" />
                                <span className="font-medium text-sm">Client Contact</span>
                              </div>
                              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2 text-sm">
                                {project.clientName && (
                                  <div>
                                    <span className="text-muted-foreground">Name:</span> {project.clientName}
                                  </div>
                                )}
                                {project.clientEmail && (
                                  <div>
                                    <span className="text-muted-foreground">Email:</span> <a href={`mailto:${project.clientEmail}`} className="text-blue-600 dark:text-blue-400 hover:underline">{project.clientEmail}</a>
                                  </div>
                                )}
                                {project.clientPhone && (
                                  <div>
                                    <span className="text-muted-foreground">Phone:</span> <a href={`tel:${project.clientPhone}`} className="text-blue-600 dark:text-blue-400 hover:underline">{project.clientPhone}</a>
                                  </div>
                                )}
                                {project.facebookUrl && (
                                  <div>
                                    <span className="text-muted-foreground">Facebook:</span> <a href={project.facebookUrl} target="_blank" rel="noopener noreferrer" className="text-blue-600 dark:text-blue-400 hover:underline">Profile</a>
                                  </div>
                                )}
                                {project.linkedinUrl && (
                                  <div>
                                    <span className="text-muted-foreground">LinkedIn:</span> <a href={project.linkedinUrl} target="_blank" rel="noopener noreferrer" className="text-blue-600 dark:text-blue-400 hover:underline">Profile</a>
                                  </div>
                                )}
                                {project.otherUrl && (
                                  <div>
                                    <span className="text-muted-foreground">Website:</span> <a href={project.otherUrl} target="_blank" rel="noopener noreferrer" className="text-blue-600 dark:text-blue-400 hover:underline">Link</a>
                                  </div>
                                )}
                              </div>
                            </div>
                          )}

                          {/* Project Description */}
                          {project.description && (
                            <div className="mb-4">
                              <h4 className="font-medium mb-2">Description:</h4>
                              <div className="bg-gradient-to-r from-slate-50 to-gray-50 dark:from-slate-950/50 dark:to-gray-950/50 p-3 rounded-lg border border-slate-200 dark:border-slate-800 text-sm text-slate-700 dark:text-slate-300">
                                {formatDescription(project.description)}
                              </div>
                            </div>
                          )}

                          {/* Budget Information */}
                          {project.currency && project.budget && (
                            <div className="mb-4">
                              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                                <div className="bg-gradient-to-r from-emerald-50 to-green-50 dark:from-emerald-950/50 dark:to-green-950/50 p-3 rounded-lg border border-emerald-200 dark:border-emerald-800">
                                  <div className="flex items-center text-emerald-700 dark:text-emerald-300 mb-1">
                                    <DollarSign className="w-4 h-4 mr-1" />
                                    <span className="text-xs font-medium">Budget</span>
                                  </div>
                                  <p className="text-sm font-semibold text-emerald-900 dark:text-emerald-100">
                                    {formatBudget(project.currency, project.budget, project.type || "")}
                                  </p>
                                </div>
                                
                                {project.bid_stats && (
                                  <>
                                    <div className="bg-gradient-to-r from-blue-50 to-indigo-50 dark:from-blue-950/50 dark:to-indigo-950/50 p-3 rounded-lg border border-blue-200 dark:border-blue-800">
                                      <div className="flex items-center text-blue-700 dark:text-blue-300 mb-1">
                                        <User className="w-4 h-4 mr-1" />
                                        <span className="text-xs font-medium">Bids</span>
                                      </div>
                                      <p className="text-sm font-semibold text-blue-900 dark:text-blue-100">
                                        {(project.bid_stats as any)?.bid_count || 0} bids
                                      </p>
                                    </div>
                                    
                                    <div className="bg-gradient-to-r from-purple-50 to-pink-50 dark:from-purple-950/50 dark:to-pink-950/50 p-3 rounded-lg border border-purple-200 dark:border-purple-800">
                                      <div className="flex items-center text-purple-700 dark:text-purple-300 mb-1">
                                        <DollarSign className="w-4 h-4 mr-1" />
                                        <span className="text-xs font-medium">Avg Bid</span>
                                      </div>
                                      <p className="text-sm font-semibold text-purple-900 dark:text-purple-100">
                                        {(project.bid_stats as any)?.bid_avg ? `${(project.currency as any)?.sign || '$'}${((project.bid_stats as any).bid_avg).toFixed(2)}` : 'No bids yet'}
                                      </p>
                                    </div>
                                  </>
                                )}
                              </div>
                            </div>
                          )}

                          {/* Time Information */}
                          {project.submitdate && (
                            <div className="mb-4">
                              <div className="bg-gradient-to-r from-amber-50 to-yellow-50 dark:from-amber-950/50 dark:to-yellow-950/50 p-3 rounded-lg border border-amber-200 dark:border-amber-800">
                                <div className="flex items-center text-amber-700 dark:text-amber-300 mb-1">
                                  <Clock className="w-4 h-4 mr-1" />
                                  <span className="text-xs font-medium">Project Posted</span>
                                </div>
                                <p className="text-sm font-semibold text-amber-900 dark:text-amber-100">
                                  {formatTimeAgo(project.submitdate || new Date().toISOString())}
                                </p>
                              </div>
                            </div>
                          )}
                        </div>

                        {/* Action button - only remove */}
                        <div className="ml-6">
                          <Button
                            size="sm"
                            onClick={() => handleDeleteProject(project)}
                            disabled={deleteProjectMutation.isPending}
                            className="bg-gradient-to-r from-red-500 to-red-600 hover:from-red-600 hover:to-red-700 text-white shadow-lg hover:shadow-xl transition-all duration-200"
                            variant="destructive"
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