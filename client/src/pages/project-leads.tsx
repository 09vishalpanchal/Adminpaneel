import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { AdminLayout } from "@/components/admin-layout";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { Clock, MapPin, DollarSign, User, Trash2, ExternalLink } from "lucide-react";
import { type Project } from "@shared/schema";

export default function ProjectLeadsPage() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  // Fetch saved projects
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
                const owner = project.owner as any;
                const jobs = project.jobs as any[];
                const location = project.location as any;
                const bidStats = project.bid_stats as any;

                return (
                  <Card key={project.id} className="hover:shadow-md transition-shadow">
                    <CardContent className="p-6">
                      <div className="flex justify-between items-start mb-4">
                        <div className="flex-1">
                          <div className="flex items-center justify-between mb-2">
                            <h3 className="text-lg font-semibold" data-testid={`project-title-${project.id}`}>
                              {project.title}
                            </h3>
                            <div className="text-xs text-muted-foreground">
                              Saved {project.createdAt ? formatTimeAgo(project.createdAt) : ''}
                            </div>
                          </div>
                          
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
                            {project.type && <Badge variant="outline">{project.type}</Badge>}
                          </div>

                          <p className="text-muted-foreground mb-4 line-clamp-3" data-testid={`project-description-${project.id}`}>
                            {project.preview_description || project.description}
                          </p>

                          {/* Project details */}
                          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 text-sm">
                            <div className="flex items-center text-muted-foreground">
                              <DollarSign className="w-4 h-4 mr-2" />
                              <span>{formatBudget(currency, budget)}</span>
                            </div>
                            <div className="flex items-center text-muted-foreground">
                              <User className="w-4 h-4 mr-2" />
                              <span>{owner?.username || "Anonymous"}</span>
                            </div>
                            <div className="flex items-center text-muted-foreground">
                              <MapPin className="w-4 h-4 mr-2" />
                              <span>
                                {location?.country?.name || owner?.country?.name || "Remote"}
                              </span>
                            </div>
                            <div className="flex items-center text-muted-foreground">
                              <Clock className="w-4 h-4 mr-2" />
                              <span>
                                {project.submitdate ? formatTimeAgo(project.submitdate) : "Unknown"}
                              </span>
                            </div>
                          </div>

                          {/* Skills/Jobs */}
                          {jobs && jobs.length > 0 && (
                            <div className="mt-3 flex flex-wrap gap-1">
                              {jobs.slice(0, 5).map((job: any) => (
                                <Badge key={job.id} variant="secondary" className="text-xs">
                                  {job.name}
                                </Badge>
                              ))}
                              {jobs.length > 5 && (
                                <Badge variant="secondary" className="text-xs">
                                  +{jobs.length - 5} more
                                </Badge>
                              )}
                            </div>
                          )}

                          {/* Bid stats */}
                          {bidStats && (
                            <div className="mt-3 text-sm text-muted-foreground">
                              {bidStats.bid_count} bid{bidStats.bid_count !== 1 ? 's' : ''}
                              {bidStats.bid_avg && (
                                <span> • Avg bid: {currency?.sign}{bidStats.bid_avg}</span>
                              )}
                            </div>
                          )}
                        </div>

                        {/* Action buttons */}
                        <div className="flex space-x-2 ml-4">
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => window.open(`https://www.freelancer.com/projects/${project.freelancerId}`, '_blank')}
                            data-testid={`button-view-${project.id}`}
                          >
                            <ExternalLink className="w-4 h-4 mr-2" />
                            View
                          </Button>
                          <Button
                            variant="destructive"
                            size="sm"
                            onClick={() => handleDeleteProject(project)}
                            disabled={deleteProjectMutation.isPending}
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