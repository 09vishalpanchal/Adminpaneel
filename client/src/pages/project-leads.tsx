import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { AdminLayout } from "@/components/admin-layout";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { User, Trash2, Edit, Plus, Eye, Filter, Mail, Phone, Globe, AtSign, MapPin, Star, Trophy, Calendar } from "lucide-react";
import { type Project } from "@shared/schema";
import { useState } from "react";
import { ProjectEditPopup } from "@/components/project-edit-popup";
import { ProjectViewPopup } from "@/components/project-view-popup";

export default function ProjectLeadsPage() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [editingProject, setEditingProject] = useState<Project | null>(null);
  const [showAddLead, setShowAddLead] = useState(false);
  const [viewingProject, setViewingProject] = useState<Project | null>(null);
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
    return text.replace(/\\n/g, '\n').replace(/\\r/g, '');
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
              Your saved projects ({(allProjects as Project[]).length} total, {projects.length} shown)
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

        {/* Filters */}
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

        {/* Project listings */}
        <div className="space-y-2">
          {isLoading
            ? Array.from({ length: 5 }).map((_, index) => (
                <Card key={index}>
                  <CardContent className="p-4">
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
                  <Card key={project.id} className="hover:shadow-md transition-shadow duration-200">
                    <CardContent className="p-3">
                      <div className="grid grid-cols-2 gap-4 mb-3">
                        {/* Client Contact Details */}
                        <div>
                          <h4 className="text-sm font-semibold text-blue-600 dark:text-blue-400 mb-2 flex items-center">
                            <User className="w-3 h-3 mr-1" /> Client Contact
                          </h4>
                          <div className="bg-blue-50 dark:bg-blue-950/20 p-2 rounded border border-blue-200 dark:border-blue-800 text-sm space-y-1">
                            {project.clientName && (
                              <div className="flex justify-between">
                                <span className="text-gray-600 dark:text-gray-400">Name:</span>
                                <span className="text-gray-900 dark:text-white font-medium">{project.clientName}</span>
                              </div>
                            )}
                            {project.clientEmail && (
                              <div className="flex justify-between">
                                <span className="text-gray-600 dark:text-gray-400">Email:</span>
                                <a href={`mailto:${project.clientEmail}`} className="text-blue-600 dark:text-blue-400 hover:underline truncate ml-2">{project.clientEmail}</a>
                              </div>
                            )}
                            {project.clientPhone && (
                              <div className="flex justify-between">
                                <span className="text-gray-600 dark:text-gray-400">Phone:</span>
                                <a href={`tel:${project.clientPhone}`} className="text-blue-600 dark:text-blue-400 hover:underline">{project.clientPhone}</a>
                              </div>
                            )}
                            {project.facebookUrl && (
                              <div className="flex justify-between">
                                <span className="text-gray-600 dark:text-gray-400">Facebook:</span>
                                <a href={project.facebookUrl} target="_blank" rel="noopener noreferrer" className="text-blue-600 dark:text-blue-400 hover:underline">Profile</a>
                              </div>
                            )}
                            {project.linkedinUrl && (
                              <div className="flex justify-between">
                                <span className="text-gray-600 dark:text-gray-400">LinkedIn:</span>
                                <a href={project.linkedinUrl} target="_blank" rel="noopener noreferrer" className="text-blue-600 dark:text-blue-400 hover:underline">Profile</a>
                              </div>
                            )}
                            {project.otherUrl && (
                              <div className="flex justify-between">
                                <span className="text-gray-600 dark:text-gray-400">Website:</span>
                                <a href={project.otherUrl} target="_blank" rel="noopener noreferrer" className="text-blue-600 dark:text-blue-400 hover:underline">Link</a>
                              </div>
                            )}
                          </div>
                        </div>

                        {/* Project Owner Details */}
                        {project.ownerData && (
                          <div>
                            <h4 className="text-sm font-semibold text-gray-900 dark:text-white mb-2 flex items-center">
                              <User className="w-3 h-3 mr-1" /> Project Owner
                            </h4>
                            <div className="bg-gray-50 dark:bg-gray-800/50 p-2 rounded border border-gray-200 dark:border-gray-700">
                              {(project.ownerData as any)?.display_name && (
                                <div className="flex items-center mb-2 pb-2 border-b border-gray-200 dark:border-gray-700">
                                  {(project.ownerData as any)?.avatar ? (
                                    <img 
                                      src={(project.ownerData as any).avatar} 
                                      alt="Owner avatar" 
                                      className="w-8 h-8 rounded-full object-cover mr-2"
                                      onError={(e) => {
                                        e.currentTarget.style.display = 'none';
                                        e.currentTarget.nextElementSibling.style.display = 'flex';
                                      }}
                                    />
                                  ) : null}
                                  <div className={`w-8 h-8 bg-gray-300 dark:bg-gray-600 rounded-full flex items-center justify-center mr-2 ${(project.ownerData as any)?.avatar ? 'hidden' : ''}`}>
                                    <User className="w-4 h-4 text-gray-600 dark:text-gray-300" />
                                  </div>
                                  <div>
                                    <div className="text-sm font-medium text-gray-900 dark:text-white">{(project.ownerData as any).display_name}</div>
                                    {(project.ownerData as any)?.username && (
                                      <div className="text-sm text-gray-600 dark:text-gray-400">@{(project.ownerData as any).username}</div>
                                    )}
                                  </div>
                                </div>
                              )}
                              <div className="grid grid-cols-2 gap-x-3 gap-y-1 text-sm">
                                {project.freelancerId && (
                                  <div className="flex justify-between">
                                    <span className="text-gray-600 dark:text-gray-400">Project ID:</span>
                                    <span className="text-gray-900 dark:text-white font-mono text-xs">{project.freelancerId}</span>
                                  </div>
                                )}
                                {project.ownerId && (
                                  <div className="flex justify-between">
                                    <span className="text-gray-600 dark:text-gray-400">Owner ID:</span>
                                    <span className="text-gray-900 dark:text-white font-mono text-xs">{project.ownerId}</span>
                                  </div>
                                )}
                                {(project.ownerData as any)?.display_name && (
                                  <div className="flex justify-between">
                                    <span className="text-gray-600 dark:text-gray-400">Public Name:</span>
                                    <span className="text-gray-900 dark:text-white">{(project.ownerData as any).display_name}</span>
                                  </div>
                                )}
                                {(project.ownerData as any)?.username && (
                                  <div className="flex justify-between">
                                    <span className="text-gray-600 dark:text-gray-400">Username:</span>
                                    <span className="text-gray-900 dark:text-white">@{(project.ownerData as any).username}</span>
                                  </div>
                                )}
                                {(project.ownerData as any)?.location?.country && (
                                  <div className="flex justify-between">
                                    <span className="text-gray-600 dark:text-gray-400">Location:</span>
                                    <span className="text-gray-900 dark:text-white">
                                      {(project.ownerData as any).location.city ? `${(project.ownerData as any).location.city}, ` : ''}
                                      {(project.ownerData as any).location.country}
                                    </span>
                                  </div>
                                )}
                                {(project.ownerData as any)?.reviews !== undefined && (
                                  <div className="flex justify-between">
                                    <span className="text-gray-600 dark:text-gray-400">Reviews:</span>
                                    <span className="text-gray-900 dark:text-white">{(project.ownerData as any).reviews} reviews</span>
                                  </div>
                                )}
                                {(project.ownerData as any)?.registration_date && (
                                  <div className="flex justify-between col-span-2">
                                    <span className="text-gray-600 dark:text-gray-400">Registered:</span>
                                    <span className="text-gray-900 dark:text-white">
                                      {(() => {
                                        const regDate = new Date((project.ownerData as any).registration_date * 1000);
                                        const now = new Date();
                                        const diffTime = now.getTime() - regDate.getTime();
                                        const diffYears = Math.floor(diffTime / (1000 * 60 * 60 * 24 * 365));
                                        const diffMonths = Math.floor((diffTime % (1000 * 60 * 60 * 24 * 365)) / (1000 * 60 * 60 * 24 * 30));
                                        return `${diffYears}y ${diffMonths}m ago`;
                                      })()} 
                                    </span>
                                  </div>
                                )}
                                {(project.ownerData as any)?.hourly_rate && (
                                  <div className="flex justify-between">
                                    <span className="text-gray-600 dark:text-gray-400">Rate:</span>
                                    <span className="text-gray-900 dark:text-white">${(project.ownerData as any).hourly_rate}/hr</span>
                                  </div>
                                )}
                              </div>
                            </div>
                          </div>
                        )}
                      </div>

                      {/* Status and Source Badges */}
                      <div className="mb-2 flex gap-1 flex-wrap">
                        {project.leadStatus && (
                          <Badge className={`text-xs font-medium ${
                            project.leadStatus === "New" ? "bg-blue-100 text-blue-800 border-blue-200" :
                            project.leadStatus === "Reached" ? "bg-yellow-100 text-yellow-800 border-yellow-200" :
                            project.leadStatus === "Not Reached" ? "bg-red-100 text-red-800 border-red-200" :
                            project.leadStatus === "Connected" ? "bg-green-100 text-green-800 border-green-200" :
                            project.leadStatus === "Cancelled" ? "bg-gray-100 text-gray-800 border-gray-200" :
                            project.leadStatus === "Converted" ? "bg-purple-100 text-purple-800 border-purple-200" :
                            project.leadStatus === "Callback" ? "bg-orange-100 text-orange-800 border-orange-200" :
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

                      {/* Action buttons */}
                      <div className="flex space-x-1 pt-2 border-t border-gray-200 dark:border-gray-700">
                        <Button
                          size="sm"
                          onClick={() => setViewingProject(project)}
                          className="bg-blue-600 hover:bg-blue-700 text-white px-2 py-1 text-xs h-7"
                          data-testid={`button-view-${project.id}`}
                        >
                          <Eye className="w-3 h-3 mr-1" />
                          View
                        </Button>
                        <Button
                          size="sm"
                          onClick={() => setEditingProject(project)}
                          className="bg-green-600 hover:bg-green-700 text-white px-2 py-1 text-xs h-7"
                          data-testid={`button-edit-${project.id}`}
                        >
                          <Edit className="w-3 h-3 mr-1" />
                          Edit
                        </Button>
                        <Button
                          size="sm"
                          onClick={() => handleDeleteProject(project)}
                          disabled={deleteProjectMutation.isPending}
                          className="bg-red-600 hover:bg-red-700 text-white px-2 py-1 text-xs h-7"
                          variant="destructive"
                          data-testid={`button-delete-${project.id}`}
                        >
                          <Trash2 className="w-3 h-3 mr-1" />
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

        {/* View Project Details Popup */}
        {viewingProject && (
          <ProjectViewPopup
            project={viewingProject}
            isOpen={!!viewingProject}
            onClose={() => setViewingProject(null)}
          />
        )}
      </div>
    </AdminLayout>
  );
}