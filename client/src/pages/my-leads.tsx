import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import { Plus, Search, Phone, Mail, Globe, Edit, Trash2, ChevronDown, ChevronUp } from "lucide-react";
import type { MyLead } from "@shared/schema";
import { apiRequest } from "@/lib/queryClient";

const LEAD_STATUSES = ['New', 'Reached', 'Not Reached', 'Connected', 'Cancelled', 'Converted', 'Callback'];
const LEAD_SOURCES = ['Manual', 'Freelance', 'Referral', 'Website', 'Social Media', 'Other'];

interface SocialMediaUrl {
  name: string;
  url: string;
}

interface AdditionalInfo {
  label: string;
  value: string;
}

export default function MyLeads() {
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [sourceFilter, setSourceFilter] = useState<string>("all");
  const [expandedLeads, setExpandedLeads] = useState<Set<string>>(new Set());
  const [editingLead, setEditingLead] = useState<MyLead | null>(null);
  const [showAddForm, setShowAddForm] = useState(false);
  
  const { toast } = useToast();
  const queryClient = useQueryClient();

  // Fetch leads
  const { data: leads = [], isLoading } = useQuery<MyLead[]>({
    queryKey: ['/api/my-leads'],
    refetchOnWindowFocus: false,
  });

  // Delete lead mutation
  const deleteMutation = useMutation({
    mutationFn: (id: string) => apiRequest(`/api/my-leads/${id}`, {
      method: 'DELETE',
    }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/my-leads'] });
      toast({ title: "Lead deleted successfully" });
    },
    onError: () => {
      toast({ title: "Failed to delete lead", variant: "destructive" });
    },
  });

  // Filter leads
  const filteredLeads = leads.filter(lead => {
    const matchesSearch = !searchTerm || [
      lead.name,
      lead.email,
      lead.phone,
      ...(lead.socialMediaUrls as SocialMediaUrl[])?.map(sm => sm.url) || []
    ].some(field => 
      field?.toLowerCase().includes(searchTerm.toLowerCase())
    );
    
    const matchesStatus = statusFilter === "all" || lead.status === statusFilter;
    const matchesSource = sourceFilter === "all" || lead.leadSource === sourceFilter;
    
    return matchesSearch && matchesStatus && matchesSource;
  });

  const toggleExpanded = (leadId: string) => {
    const newExpanded = new Set(expandedLeads);
    if (newExpanded.has(leadId)) {
      newExpanded.delete(leadId);
    } else {
      newExpanded.add(leadId);
    }
    setExpandedLeads(newExpanded);
  };

  const handleDelete = (leadId: string) => {
    if (confirm("Are you sure you want to delete this lead?")) {
      deleteMutation.mutate(leadId);
    }
  };

  const getStatusColor = (status: string) => {
    const colors = {
      'New': 'bg-blue-500',
      'Reached': 'bg-yellow-500',
      'Not Reached': 'bg-red-500',
      'Connected': 'bg-green-500',
      'Cancelled': 'bg-gray-500',
      'Converted': 'bg-purple-500',
      'Callback': 'bg-orange-500'
    };
    return colors[status as keyof typeof colors] || 'bg-gray-500';
  };

  if (isLoading) {
    return (
      <div className="flex justify-center items-center h-48">
        <div className="text-lg">Loading leads...</div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <h1 className="text-3xl font-bold">My Leads</h1>
        <Dialog open={showAddForm} onOpenChange={setShowAddForm}>
          <DialogTrigger asChild>
            <Button data-testid="button-add-lead">
              <Plus className="w-4 h-4 mr-2" />
              Add Lead
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>Add New Lead</DialogTitle>
            </DialogHeader>
            <LeadForm 
              onSuccess={() => {
                setShowAddForm(false);
                queryClient.invalidateQueries({ queryKey: ['/api/my-leads'] });
              }}
            />
          </DialogContent>
        </Dialog>
      </div>

      {/* Filters */}
      <Card>
        <CardContent className="pt-6">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 h-4 w-4" />
              <Input
                data-testid="input-search"
                placeholder="Search leads..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-10"
              />
            </div>
            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger data-testid="select-status-filter">
                <SelectValue placeholder="Filter by status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Statuses</SelectItem>
                {LEAD_STATUSES.map(status => (
                  <SelectItem key={status} value={status}>{status}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select value={sourceFilter} onValueChange={setSourceFilter}>
              <SelectTrigger data-testid="select-source-filter">
                <SelectValue placeholder="Filter by source" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Sources</SelectItem>
                {LEAD_SOURCES.map(source => (
                  <SelectItem key={source} value={source}>{source}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            <div className="text-sm text-gray-500 flex items-center">
              {filteredLeads.length} lead{filteredLeads.length !== 1 ? 's' : ''} found
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Leads List */}
      <div className="space-y-4">
        {filteredLeads.length === 0 ? (
          <Card>
            <CardContent className="text-center py-8">
              <div className="text-gray-500">No leads found</div>
            </CardContent>
          </Card>
        ) : (
          filteredLeads.map((lead) => {
            const isExpanded = expandedLeads.has(lead.id);
            const socialMediaUrls = (lead.socialMediaUrls as SocialMediaUrl[]) || [];
            const additionalInfo = (lead.additionalInfo as AdditionalInfo[]) || [];
            
            return (
              <Card key={lead.id} className="hover:shadow-md transition-shadow">
                <CardContent className="p-4">
                  <div className="flex justify-between items-start">
                    <div className="flex-1 min-w-0">
                      {/* Header Row */}
                      <div className="flex items-center justify-between mb-2">
                        <div className="flex items-center space-x-3">
                          <h3 className="text-lg font-semibold truncate" data-testid={`text-lead-name-${lead.id}`}>
                            {lead.name || 'Unnamed Lead'}
                          </h3>
                          <Badge className={`${getStatusColor(lead.status || 'New')} text-white`}>
                            {lead.status || 'New'}
                          </Badge>
                          <Badge variant="outline">
                            {lead.leadSource || 'Manual'}
                          </Badge>
                        </div>
                        <div className="flex items-center space-x-2">
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => setEditingLead(lead)}
                            data-testid={`button-edit-${lead.id}`}
                          >
                            <Edit className="w-4 h-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => handleDelete(lead.id)}
                            data-testid={`button-delete-${lead.id}`}
                          >
                            <Trash2 className="w-4 h-4 text-red-500" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => toggleExpanded(lead.id)}
                            data-testid={`button-expand-${lead.id}`}
                          >
                            {isExpanded ? (
                              <ChevronUp className="w-4 h-4" />
                            ) : (
                              <ChevronDown className="w-4 h-4" />
                            )}
                          </Button>
                        </div>
                      </div>

                      {/* Basic Contact Info */}
                      <div className="grid grid-cols-1 md:grid-cols-3 gap-2 text-sm">
                        {lead.email && (
                          <div className="flex items-center" data-testid={`text-email-${lead.id}`}>
                            <Mail className="w-4 h-4 mr-2 text-gray-400" />
                            <a href={`mailto:${lead.email}`} className="text-blue-600 hover:underline truncate">
                              {lead.email}
                            </a>
                          </div>
                        )}
                        {lead.phone && (
                          <div className="flex items-center" data-testid={`text-phone-${lead.id}`}>
                            <Phone className="w-4 h-4 mr-2 text-gray-400" />
                            <a href={`tel:${lead.phone}`} className="text-blue-600 hover:underline">
                              {lead.phone}
                            </a>
                          </div>
                        )}
                        {socialMediaUrls.length > 0 && (
                          <div className="flex items-center">
                            <Globe className="w-4 h-4 mr-2 text-gray-400" />
                            <span className="text-gray-600">{socialMediaUrls.length} social link{socialMediaUrls.length !== 1 ? 's' : ''}</span>
                          </div>
                        )}
                      </div>

                      {/* Expanded Details */}
                      {isExpanded && (
                        <div className="mt-4 pt-4 border-t space-y-4">
                          {/* Note */}
                          {lead.note && (
                            <div>
                              <h4 className="font-medium text-gray-900 mb-1">Note</h4>
                              <p className="text-sm text-gray-600 bg-gray-50 p-2 rounded">{lead.note}</p>
                            </div>
                          )}
                          
                          {/* Social Media URLs */}
                          {socialMediaUrls.length > 0 && (
                            <div>
                              <h4 className="font-medium text-gray-900 mb-2">Social Media</h4>
                              <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                                {socialMediaUrls.map((social, index) => (
                                  <div key={index} className="flex justify-between items-center">
                                    <span className="text-gray-600">{social.name}:</span>
                                    <a 
                                      href={social.url} 
                                      target="_blank" 
                                      rel="noopener noreferrer" 
                                      className="text-blue-600 hover:underline truncate ml-2"
                                    >
                                      {social.url}
                                    </a>
                                  </div>
                                ))}
                              </div>
                            </div>
                          )}

                          {/* Additional Info */}
                          {additionalInfo.length > 0 && (
                            <div>
                              <h4 className="font-medium text-gray-900 mb-2">Additional Information</h4>
                              <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                                {additionalInfo.map((info, index) => (
                                  <div key={index} className="flex justify-between items-center">
                                    <span className="text-gray-600">{info.label}:</span>
                                    <span className="text-gray-900 ml-2">{info.value}</span>
                                  </div>
                                ))}
                              </div>
                            </div>
                          )}

                          {/* Timestamps */}
                          <div className="text-xs text-gray-500 pt-2 border-t">
                            Created: {new Date(lead.createdAt!).toLocaleDateString()}{' '}
                            {lead.updatedAt && lead.updatedAt !== lead.createdAt && (
                              <span>• Updated: {new Date(lead.updatedAt).toLocaleDateString()}</span>
                            )}
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                </CardContent>
              </Card>
            );
          })
        )}
      </div>

      {/* Edit Lead Dialog */}
      {editingLead && (
        <Dialog open={!!editingLead} onOpenChange={() => setEditingLead(null)}>
          <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>Edit Lead</DialogTitle>
            </DialogHeader>
            <LeadForm 
              lead={editingLead}
              onSuccess={() => {
                setEditingLead(null);
                queryClient.invalidateQueries({ queryKey: ['/api/my-leads'] });
              }}
            />
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}

// Lead Form Component (placeholder - will be implemented next)
function LeadForm({ lead, onSuccess }: { lead?: MyLead; onSuccess: () => void }) {
  return (
    <div className="p-4">
      <div className="text-center text-gray-500">
        Lead form will be implemented in the next step
      </div>
      <Button onClick={onSuccess} className="mt-4">Close</Button>
    </div>
  );
}