import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { AdminLayout } from "@/components/admin-layout";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Avatar, AvatarImage, AvatarFallback } from "@/components/ui/avatar";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { Clock, MapPin, DollarSign, User, Trash2, ExternalLink, Edit, Plus } from "lucide-react";
import { type Project } from "@shared/schema";
import { useState, useEffect } from "react";
import { ProjectEditPopup } from "@/components/project-edit-popup";

export default function ProjectLeadsPage() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [expandedDescriptions, setExpandedDescriptions] = useState<Set<number>>(new Set());
  const [editingProject, setEditingProject] = useState<Project | null>(null);
  const [showAddLead, setShowAddLead] = useState(false);

  // Fetch saved projects from local database
  const { data: projects = [], isLoading, error } = useQuery<Project[]>({
    queryKey: ["/api/projects"],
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

  const formatBudget = (currency: any, budget: any, projectType: string) => {
    if (!budget || !currency) return "Budget not specified";
    const min = budget.minimum || 0;
    const max = budget.maximum || 0;
    const hourlyText = projectType === "HOURLY" ? "/hour" : "";
    if (min === max) return `${currency.sign}${min}${hourlyText}`;
    return `${currency.sign}${min} - ${currency.sign}${max}${hourlyText}`;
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
          <Button
            onClick={() => setShowAddLead(true)}
            className="bg-green-600 hover:bg-green-700 text-white"
            data-testid="button-add-new-lead"
          >
            <Plus className="w-4 h-4 mr-2" />
            Add New Lead
          </Button>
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

                return (
                  <Card key={project.id} className="group hover:shadow-xl transition-all duration-300 border-l-4 border-gradient-to-r from-blue-500 to-purple-600 bg-gradient-to-br from-white to-blue-50/30 dark:from-gray-900 dark:to-blue-950/30">
                    <CardContent className="p-6">
                      {/* Project Title */}
                      <h3 className="text-xl font-bold text-purple-600 mb-4" data-testid={`project-title-${project.id}`}>
                        {project.title}
                      </h3>
                          
                      {/* Project Owner Section */}
                      <div className="mb-6 p-4 bg-gradient-to-r from-gray-50 to-gray-100 dark:from-gray-800 dark:to-gray-900 rounded-lg border">
                        <div className="flex items-center mb-3">
                          <Avatar className="w-10 h-10 mr-3">
                            <AvatarImage 
                              src={(project.ownerData as any)?.avatar} 
                              alt={(project.ownerData as any)?.display_name || (project.ownerData as any)?.username || "User"}
                            />
                            <AvatarFallback className="bg-gray-300">
                              <User className="w-5 h-5" />
                            </AvatarFallback>
                          </Avatar>
                          <span className="font-medium text-base">Project Owner</span>
                        </div>
                        <div className="grid grid-cols-3 gap-x-6 gap-y-2 text-sm">
                          <div>
                            <span className="font-medium text-gray-600 dark:text-gray-400">Project ID:</span> {project.freelancerId}
                          </div>
                          <div>
                            <span className="font-medium text-gray-600 dark:text-gray-400">Owner ID:</span> {project.ownerId}
                          </div>
                          <div>
                            <span className="font-medium text-gray-600 dark:text-gray-400">Username:</span> @{(project.ownerData as any)?.username || "Anonymous"}
                          </div>
                          <div>
                            <span className="font-medium text-gray-600 dark:text-gray-400">Public Name:</span> {(project.ownerData as any)?.display_name || "Not available"}
                          </div>
                          <div>
                            <span className="font-medium text-gray-600 dark:text-gray-400">Location:</span> {
                              [(project.ownerData as any)?.location?.city, (project.ownerData as any)?.location?.country]
                                .filter(Boolean)
                                .join(", ") || "Not specified"
                            }
                          </div>
                          <div>
                            <span className="font-medium text-gray-600 dark:text-gray-400">Reviews:</span> {(project.ownerData as any)?.reputation?.entire_site?.overall?.count || 0} reviews
                          </div>
                          <div>
                            <span className="font-medium text-gray-600 dark:text-gray-400">Registered:</span> {formatRegistrationDate((project.ownerData as any)?.registration_date || 0)}
                          </div>
                          <div>
                            <span className="font-medium text-gray-600 dark:text-gray-400">Role:</span> {(project.ownerData as any)?.role || "Not specified"}
                          </div>
                          {(project.ownerData as any)?.hourly_rate && (
                            <div>
                              <span className="font-medium text-gray-600 dark:text-gray-400">Hourly Rate:</span> ${(project.ownerData as any)?.hourly_rate}/hr
                            </div>
                          )}
                        </div>
                      </div>

                      {/* Description Section */}
                      <div className="mb-6">
                        <h4 className="font-medium mb-2 text-base">Description:</h4>
                        <div className="text-gray-700 dark:text-gray-300 text-sm bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-md p-3" data-testid={`project-description-${project.id}`}>
                          {(() => {
                            const description = project.description || "No description available";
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
                                    className="mt-2 text-blue-600 hover:text-blue-800 font-medium text-xs underline"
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

                      {/* Project Statistics */}
                      <div className="grid grid-cols-4 gap-4 mb-6">
                        <div className="flex items-center justify-center p-3 bg-green-100 dark:bg-green-900/30 border border-green-200 dark:border-green-700 rounded-lg">
                          <div className="text-center">
                            <DollarSign className="w-5 h-5 mx-auto mb-1 text-green-600 dark:text-green-400" />
                            <div className="text-sm font-semibold text-green-700 dark:text-green-300">{formatBudget(currency, budget, project.type || "")}</div>
                          </div>
                        </div>
                        <div className="flex items-center justify-center p-3 bg-blue-100 dark:bg-blue-900/30 border border-blue-200 dark:border-blue-700 rounded-lg">
                          <div className="text-center">
                            <User className="w-5 h-5 mx-auto mb-1 text-blue-600 dark:text-blue-400" />
                            <div className="text-xs text-blue-600 dark:text-blue-400 mb-1">Avg Bid:</div>
                            <div className="text-sm font-semibold text-blue-700 dark:text-blue-300">{currency?.sign}{bidStats?.bid_avg || 0}</div>
                          </div>
                        </div>
                        <div className="flex items-center justify-center p-3 bg-purple-100 dark:bg-purple-900/30 border border-purple-200 dark:border-purple-700 rounded-lg">
                          <div className="text-center">
                            <User className="w-5 h-5 mx-auto mb-1 text-purple-600 dark:text-purple-400" />
                            <div className="text-xs text-purple-600 dark:text-purple-400 mb-1">Total Bids:</div>
                            <div className="text-sm font-semibold text-purple-700 dark:text-purple-300">{bidStats?.bid_count || 0}</div>
                          </div>
                        </div>
                        <div className="flex items-center justify-center p-3 bg-orange-100 dark:bg-orange-900/30 border border-orange-200 dark:border-orange-700 rounded-lg">
                          <div className="text-center">
                            <Clock className="w-5 h-5 mx-auto mb-1 text-orange-600 dark:text-orange-400" />
                            <div className="text-sm font-semibold text-orange-700 dark:text-orange-300">
                              {project.submitdate ? formatTimeAgo(project.submitdate) : "Unknown"}
                            </div>
                          </div>
                        </div>
                      </div>

                      {/* Skills/Jobs */}
                      {(project.jobs as any)?.length > 0 && (
                        <div className="mb-6">
                          <div className="flex flex-wrap gap-2">
                            {(project.jobs as any).slice(0, 10).map((job: any, index: number) => (
                              <Badge key={job.id} className={`text-xs text-white shadow-sm ${
                                [
                                  'bg-cyan-500 hover:bg-cyan-600',
                                  'bg-yellow-500 hover:bg-yellow-600', 
                                  'bg-pink-500 hover:bg-pink-600',
                                  'bg-green-500 hover:bg-green-600',
                                  'bg-purple-500 hover:bg-purple-600',
                                  'bg-blue-500 hover:bg-blue-600',
                                  'bg-red-500 hover:bg-red-600',
                                  'bg-indigo-500 hover:bg-indigo-600',
                                  'bg-orange-500 hover:bg-orange-600',
                                  'bg-teal-500 hover:bg-teal-600'
                                ][index % 10]
                              }`}>
                                {job.name}
                              </Badge>
                            ))}
                            {(project.jobs as any).length > 10 && (
                              <Badge className="text-xs bg-gray-500 text-white shadow-sm">
                                +{(project.jobs as any).length - 10} more
                              </Badge>
                            )}
                          </div>
                        </div>
                      )}

                      {/* Lead Status and Source Badges */}
                      <div className="mb-4 flex gap-2">
                        {project.leadStatus && (
                          <Badge className={`text-xs font-medium ${
                            project.leadStatus === "New" ? "bg-blue-100 text-blue-800 border-blue-200" :
                            project.leadStatus === "Reached" ? "bg-yellow-100 text-yellow-800 border-yellow-200" :
                            project.leadStatus === "Not Reached" ? "bg-red-100 text-red-800 border-red-200" :
                            project.leadStatus === "Connected" ? "bg-green-100 text-green-800 border-green-200" :
                            project.leadStatus === "Cancelled" ? "bg-gray-100 text-gray-800 border-gray-200" :
                            project.leadStatus === "Converted" ? "bg-purple-100 text-purple-800 border-purple-200" :
                            "bg-gray-100 text-gray-800 border-gray-200"
                          }`}>
                            Status: {project.leadStatus}
                          </Badge>
                        )}
                        {project.leadSource && (
                          <Badge className={`text-xs font-medium ${
                            project.leadSource === "Freelance" ? "bg-orange-100 text-orange-800 border-orange-200" :
                            project.leadSource === "Manual" ? "bg-teal-100 text-teal-800 border-teal-200" :
                            project.leadSource === "Referral" ? "bg-pink-100 text-pink-800 border-pink-200" :
                            "bg-gray-100 text-gray-800 border-gray-200"
                          }`}>
                            Source: {project.leadSource}
                          </Badge>
                        )}
                      </div>

                      {/* Client Contact Information */}
                      {(project.clientName || project.clientEmail || project.clientPhone || project.facebookUrl || project.linkedinUrl || project.otherUrl) && (
                        <div className="mb-4 p-3 bg-blue-50 dark:bg-blue-950/30 rounded-lg border border-blue-200 dark:border-blue-800">
                          <h4 className="font-medium text-sm mb-2 text-blue-700 dark:text-blue-300">Client Contact Details</h4>
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-2 text-sm">
                            {project.clientName && (
                              <div>
                                <span className="text-muted-foreground">Name:</span> {project.clientName}
                              </div>
                            )}
                            {project.clientEmail && (
                              <div>
                                <span className="text-muted-foreground">Email:</span> {project.clientEmail}
                              </div>
                            )}
                            {project.clientPhone && (
                              <div>
                                <span className="text-muted-foreground">Phone:</span> {project.clientPhone}
                              </div>
                            )}
                            {project.facebookUrl && (
                              <div>
                                <span className="text-muted-foreground">Facebook:</span> 
                                <a href={project.facebookUrl} target="_blank" rel="noopener noreferrer" className="text-blue-600 hover:underline ml-1">
                                  Profile
                                </a>
                              </div>
                            )}
                            {project.linkedinUrl && (
                              <div>
                                <span className="text-muted-foreground">LinkedIn:</span> 
                                <a href={project.linkedinUrl} target="_blank" rel="noopener noreferrer" className="text-blue-600 hover:underline ml-1">
                                  Profile
                                </a>
                              </div>
                            )}
                            {project.otherUrl && (
                              <div>
                                <span className="text-muted-foreground">Website:</span> 
                                <a href={project.otherUrl} target="_blank" rel="noopener noreferrer" className="text-blue-600 hover:underline ml-1">
                                  Link
                                </a>
                              </div>
                            )}
                          </div>
                        </div>
                      )}

                      {/* Action buttons */}
                      <div className="flex space-x-2 pt-4 border-t">
                        <Button
                          size="sm"
                          onClick={() => setEditingProject(project)}
                          className="bg-green-600 hover:bg-green-700 text-white"
                          data-testid={`button-edit-${project.id}`}
                        >
                          <Edit className="w-4 h-4 mr-2" />
                          Edit Lead
                        </Button>
                        <Button
                          size="sm"
                          onClick={() => window.open(`https://www.freelancer.com/projects/${project.freelancerId}`, '_blank')}
                          className="bg-blue-600 hover:bg-blue-700 text-white"
                          data-testid={`button-view-${project.id}`}
                        >
                          <ExternalLink className="w-4 h-4 mr-2" />
                          View
                        </Button>
                        <Button
                          size="sm"
                          onClick={() => handleDeleteProject(project)}
                          disabled={deleteProjectMutation.isPending}
                          className="bg-red-600 hover:bg-red-700 text-white"
                          variant="destructive"
                          data-testid={`button-delete-${project.id}`}
                        >
                          <Trash2 className="w-4 h-4 mr-2" />
                          {deleteProjectMutation.isPending ? "Removing..." : "Remove"}
                        </Button>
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

        {/* Edit Popup */}
        {editingProject && (
          <ProjectEditPopup
            project={editingProject}
            isOpen={!!editingProject}
            onClose={() => setEditingProject(null)}
            mode="edit"
          />
        )}

        {/* Add New Lead Popup */}
        {showAddLead && (
          <ProjectEditPopup
            isOpen={showAddLead}
            onClose={() => setShowAddLead(false)}
            mode="create"
          />
        )}
      </div>
    </AdminLayout>
  );
}