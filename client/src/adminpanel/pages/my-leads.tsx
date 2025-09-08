import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { Plus, Search, Phone, Mail, Globe, Edit, Trash2, ChevronDown, ChevronUp, X, Download, Upload } from "lucide-react";
import type { MyLead } from "@shared/schema";
import { apiRequest } from "@/lib/queryClient";
import { AdminLayout } from "@/adminpanel/components/admin-layout";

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
  const [socialMediaFilter, setSocialMediaFilter] = useState("");
  const [additionalInfoFilter, setAdditionalInfoFilter] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const [expandedLeads, setExpandedLeads] = useState<Set<string>>(new Set());
  const [editingLead, setEditingLead] = useState<MyLead | null>(null);
  const [showAddForm, setShowAddForm] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [sidebarContent, setSidebarContent] = useState<'add' | 'edit'>('add');
  const [filtersExpanded, setFiltersExpanded] = useState(false);
  
  const { toast } = useToast();
  const queryClient = useQueryClient();

  // Fetch leads with filters and pagination
  const { data: leadsData, isLoading } = useQuery({
    queryKey: ['/api/my-leads', searchTerm, statusFilter, sourceFilter, socialMediaFilter, additionalInfoFilter, currentPage],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (searchTerm) params.append('search', searchTerm);
      if (statusFilter !== 'all') params.append('status', statusFilter);
      if (sourceFilter !== 'all') params.append('source', sourceFilter);
      if (socialMediaFilter) params.append('socialMedia', socialMediaFilter);
      if (additionalInfoFilter) params.append('additionalInfo', additionalInfoFilter);
      params.append('page', currentPage.toString());
      params.append('limit', '30');
      
      const response = await apiRequest('GET', `/api/my-leads?${params.toString()}`);
      return response.json();
    },
    refetchOnWindowFocus: false,
  });

  const leads = leadsData?.leads || [];
  const totalPages = leadsData?.totalPages || 1;
  const total = leadsData?.total || 0;

  // Delete lead mutation
  const deleteMutation = useMutation({
    mutationFn: (id: string) => apiRequest('DELETE', `/api/my-leads/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/my-leads'] });
      toast({ title: "Lead deleted successfully" });
    },
    onError: () => {
      toast({ title: "Failed to delete lead", variant: "destructive" });
    },
  });

  // Reset to first page when filters change
  const resetFilters = () => {
    setCurrentPage(1);
  };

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

  // CSV Export functionality
  const handleExportCSV = () => {
    if (leads.length === 0) {
      toast({ title: "No leads to export", variant: "destructive" });
      return;
    }

    // Convert leads to CSV format
    const csvHeaders = [
      'Name', 'Email', 'Phone', 'Lead Source', 'Status', 'Note',
      'Social Media URLs', 'Additional Info', 'Created Date'
    ];

    const csvRows = leads.map((lead: MyLead) => {
      const socialMediaUrls = (lead.socialMediaUrls as SocialMediaUrl[]) || [];
      const additionalInfo = (lead.additionalInfo as AdditionalInfo[]) || [];
      
      // Format social media URLs as "Platform: URL"
      const socialMediaStr = socialMediaUrls
        .filter(sm => sm.name || sm.url)
        .map(sm => `${sm.name}: ${sm.url}`)
        .join('; ');
      
      // Format additional info as "Label: Value"
      const additionalInfoStr = additionalInfo
        .filter(info => info.label || info.value)
        .map(info => `${info.label}: ${info.value}`)
        .join('; ');

      return [
        lead.name || '',
        lead.email || '',
        lead.phone || '',
        lead.leadSource || '',
        lead.status || '',
        lead.note || '',
        socialMediaStr,
        additionalInfoStr,
        lead.createdAt ? new Date(lead.createdAt).toLocaleDateString() : ''
      ];
    });

    // Combine headers and rows
    const csvContent = [csvHeaders, ...csvRows]
      .map(row => row.map((field: string | number) => `"${(field || '').toString().replace(/"/g, '""')}"`).join(','))
      .join('\n');

    // Create and download CSV file
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    const url = URL.createObjectURL(blob);
    link.setAttribute('href', url);
    link.setAttribute('download', `my-leads-${new Date().toISOString().split('T')[0]}.csv`);
    link.style.visibility = 'hidden';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);

    toast({ title: `Exported ${leads.length} leads to CSV` });
  };

  // CSV Import functionality
  const handleImportCSV = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    if (file.type !== 'text/csv' && !file.name.endsWith('.csv')) {
      toast({ title: "Please select a valid CSV file", variant: "destructive" });
      return;
    }

    const reader = new FileReader();
    reader.onload = async (e) => {
      try {
        const csvText = e.target?.result as string;
        const lines = csvText.split('\n').filter(line => line.trim());
        
        if (lines.length < 2) {
          toast({ title: "CSV file appears to be empty or invalid", variant: "destructive" });
          return;
        }

        // Parse CSV headers and data
        const headers = lines[0].split(',').map(h => h.replace(/"/g, '').trim());
        const dataRows = lines.slice(1);

        const importedLeads = dataRows.map(row => {
          const values = row.split(',').map(v => v.replace(/"/g, '').trim());
          const leadData: any = {};

          headers.forEach((header, index) => {
            const value = values[index] || '';
            switch (header.toLowerCase()) {
              case 'name':
                leadData.name = value;
                break;
              case 'email':
                leadData.email = value;
                break;
              case 'phone':
                leadData.phone = value;
                break;
              case 'lead source':
                leadData.leadSource = value || 'Manual';
                break;
              case 'status':
                leadData.status = value || 'New';
                break;
              case 'note':
                leadData.note = value;
                break;
              case 'social media urls':
                // Parse "Platform: URL; Platform2: URL2" format
                if (value) {
                  const socialMedia = value.split(';').map(sm => {
                    const [name, url] = sm.split(':').map(s => s.trim());
                    return { name: name || '', url: url || '' };
                  }).filter(sm => sm.name || sm.url);
                  leadData.socialMediaUrls = socialMedia.length > 0 ? socialMedia : [{ name: '', url: '' }];
                } else {
                  leadData.socialMediaUrls = [{ name: '', url: '' }];
                }
                break;
              case 'additional info':
                // Parse "Label: Value; Label2: Value2" format
                if (value) {
                  const additionalInfo = value.split(';').map(info => {
                    const [label, val] = info.split(':').map(s => s.trim());
                    return { label: label || '', value: val || '' };
                  }).filter(info => info.label || info.value);
                  leadData.additionalInfo = additionalInfo.length > 0 ? additionalInfo : [{ label: '', value: '' }];
                } else {
                  leadData.additionalInfo = [{ label: '', value: '' }];
                }
                break;
            }
          });

          return leadData;
        }).filter(lead => lead.name || lead.email || lead.phone); // Filter out completely empty rows

        if (importedLeads.length === 0) {
          toast({ title: "No valid lead data found in CSV", variant: "destructive" });
          return;
        }

        // Send imported leads to backend
        const response = await apiRequest('POST', '/api/my-leads/import', { leads: importedLeads });
        const result = await response.json();

        // Refresh the leads list
        queryClient.invalidateQueries({ queryKey: ['/api/my-leads'] });
        
        toast({ 
          title: `Successfully imported ${result.imported || importedLeads.length} leads`,
          description: result.skipped ? `${result.skipped} leads were skipped due to validation errors` : undefined
        });

      } catch (error) {
        console.error('CSV import error:', error);
        toast({ title: "Error importing CSV file", variant: "destructive" });
      }
    };

    reader.readAsText(file);
    // Clear the input so the same file can be selected again
    event.target.value = '';
  };

  if (isLoading) {
    return (
      <div className="flex justify-center items-center h-48">
        <div className="text-lg">Loading leads...</div>
      </div>
    );
  }

  return (
    <AdminLayout>
      <div className="space-y-6">
        <div className="flex justify-between items-center">
          <h1 className="text-3xl font-bold">My Leads</h1>
          <div className="flex gap-2">
            <Button 
              variant="outline"
              data-testid="button-export-csv"
              onClick={handleExportCSV}
              disabled={leads.length === 0}
            >
              <Download className="w-4 h-4 mr-2" />
              Export CSV
            </Button>
            <Button 
              variant="outline"
              data-testid="button-import-csv"
              onClick={() => document.getElementById('csv-import-input')?.click()}
            >
              <Upload className="w-4 h-4 mr-2" />
              Import CSV
            </Button>
            <input
              id="csv-import-input"
              type="file"
              accept=".csv"
              onChange={handleImportCSV}
              style={{ display: 'none' }}
            />
            <Button 
              data-testid="button-add-lead"
              onClick={() => {
                setSidebarContent('add');
                setEditingLead(null);
                setSidebarOpen(true);
              }}
            >
              <Plus className="w-4 h-4 mr-2" />
              Add Lead
            </Button>
          </div>
        </div>

      {/* Advanced Filters */}
      <Card className="border-0 shadow-lg">
        <CardHeader className="pb-4">
          <div className="flex items-center justify-between">
            <CardTitle className="text-lg font-semibold flex items-center gap-2">
              <Search className="h-5 w-5 text-blue-600" />
              Advanced Filters
            </CardTitle>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setFiltersExpanded(!filtersExpanded)}
              data-testid="button-toggle-filters"
              className="h-8 w-8 p-0"
            >
              {filtersExpanded ? (
                <ChevronUp className="h-4 w-4" />
              ) : (
                <ChevronDown className="h-4 w-4" />
              )}
            </Button>
          </div>
        </CardHeader>
        <CardContent className="space-y-6">
          {/* Primary Search - Always Visible */}
          <div className="relative">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 h-4 w-4" />
            <Input
              data-testid="input-search"
              placeholder="Search by name, company, email, phone..."
              value={searchTerm}
              onChange={(e) => {
                setSearchTerm(e.target.value);
                setCurrentPage(1);
              }}
              className="pl-10 h-11 text-base"
            />
          </div>

          {/* Expandable Filters */}
          {filtersExpanded && (
            <div className="space-y-6 animate-in slide-in-from-top duration-200">
              {/* Status and Source Filters */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="space-y-2">
                  <label className="text-sm font-medium text-gray-700">Status</label>
                  <Select value={statusFilter} onValueChange={(value) => {
                    setStatusFilter(value);
                    setCurrentPage(1);
                  }}>
                    <SelectTrigger data-testid="select-status-filter" className="h-11">
                      <SelectValue placeholder="All Statuses" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All Statuses</SelectItem>
                      {LEAD_STATUSES.map(status => (
                        <SelectItem key={status} value={status}>{status}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                
                <div className="space-y-2">
                  <label className="text-sm font-medium text-gray-700">Source</label>
                  <Select value={sourceFilter} onValueChange={(value) => {
                    setSourceFilter(value);
                    setCurrentPage(1);
                  }}>
                    <SelectTrigger data-testid="select-source-filter" className="h-11">
                      <SelectValue placeholder="All Sources" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All Sources</SelectItem>
                      {LEAD_SOURCES.map(source => (
                        <SelectItem key={source} value={source}>{source}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="flex items-end">
                  <Button
                    variant="outline"
                    onClick={() => {
                      setSearchTerm("");
                      setStatusFilter("all");
                      setSourceFilter("all");
                      setSocialMediaFilter("");
                      setAdditionalInfoFilter("");
                      setCurrentPage(1);
                    }}
                    data-testid="button-clear-filters"
                    className="h-11 w-full"
                  >
                    Clear Filters
                  </Button>
                </div>
              </div>
              
              {/* Advanced Search Fields */}
              <div className="border-t pt-4">
                <h4 className="text-sm font-medium text-gray-700 mb-3">Advanced Search</h4>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <label className="text-sm text-gray-600">Social Media</label>
                    <Input
                      data-testid="input-social-media-filter"
                      placeholder="Search in social media links..."
                      value={socialMediaFilter}
                      onChange={(e) => {
                        setSocialMediaFilter(e.target.value);
                        setCurrentPage(1);
                      }}
                      className="h-10"
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-sm text-gray-600">Additional Information</label>
                    <Input
                      data-testid="input-additional-info-filter"
                      placeholder="Search in additional notes..."
                      value={additionalInfoFilter}
                      onChange={(e) => {
                        setAdditionalInfoFilter(e.target.value);
                        setCurrentPage(1);
                      }}
                      className="h-10"
                    />
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Results Summary */}
          <div className="flex items-center justify-between text-sm text-gray-600 bg-gray-50 px-4 py-2 rounded-lg">
            <span>
              Showing <strong>{leads.length}</strong> of <strong>{total}</strong> leads
            </span>
            <span>
              Page <strong>{currentPage}</strong> of <strong>{totalPages}</strong>
            </span>
          </div>
        </CardContent>
      </Card>

      {/* Leads List */}
      <div className="space-y-4">
        {leads.length === 0 ? (
          <Card>
            <CardContent className="text-center py-8">
              <div className="text-gray-500">No leads found</div>
            </CardContent>
          </Card>
        ) : (
          leads.map((lead: MyLead) => {
            const isExpanded = expandedLeads.has(lead.id);
            const socialMediaUrls = (lead.socialMediaUrls as SocialMediaUrl[]) || [];
            const additionalInfo = (lead.additionalInfo as AdditionalInfo[]) || [];
            
            return (
              <Card key={lead.id} className="group hover:shadow-xl transition-all duration-300 border-l-4 border-l-blue-500 bg-gradient-to-r from-white to-slate-50/30">
                <CardContent className="p-6">
                  <div className="space-y-4">
                    {/* Header Section */}
                    <div className="flex items-start justify-between">
                      <div className="flex-1 space-y-2">
                        <div className="flex items-center gap-3">
                          <div className="flex items-center justify-center w-10 h-10 rounded-full bg-gradient-to-br from-blue-100 to-blue-200 group-hover:from-blue-200 group-hover:to-blue-300 transition-colors">
                            <span className="font-semibold text-blue-700 text-sm">
                              {(lead.name || 'U').charAt(0).toUpperCase()}
                            </span>
                          </div>
                          <div>
                            <h3 className="text-xl font-bold text-gray-900 group-hover:text-blue-700 transition-colors" data-testid={`text-lead-name-${lead.id}`}>
                              {lead.name || 'Unnamed Lead'}
                            </h3>
                            <p className="text-sm text-gray-500">Lead #{lead.id.slice(-8)}</p>
                          </div>
                        </div>
                        
                        <div className="flex items-center gap-2 flex-wrap">
                          <Badge className={`${getStatusColor(lead.status || 'New')} text-white shadow-sm px-3 py-1`}>
                            {lead.status || 'New'}
                          </Badge>
                          <Badge variant="secondary" className="bg-gray-100 text-gray-700 hover:bg-gray-200 px-3 py-1">
                            {lead.leadSource || 'Manual'}
                          </Badge>
                        </div>
                      </div>
                      
                      {/* Action Buttons */}
                      <div className="flex items-center gap-1 opacity-60 group-hover:opacity-100 transition-opacity">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => {
                            setEditingLead(lead);
                            setSidebarContent('edit');
                            setSidebarOpen(true);
                          }}
                          data-testid={`button-edit-${lead.id}`}
                          className="hover:bg-blue-100 hover:text-blue-700"
                        >
                          <Edit className="w-4 h-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => handleDelete(lead.id)}
                          data-testid={`button-delete-${lead.id}`}
                          className="hover:bg-red-100 hover:text-red-700"
                        >
                          <Trash2 className="w-4 h-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => toggleExpanded(lead.id)}
                          data-testid={`button-expand-${lead.id}`}
                          className="hover:bg-gray-100"
                        >
                          {isExpanded ? (
                            <ChevronUp className="w-4 h-4" />
                          ) : (
                            <ChevronDown className="w-4 h-4" />
                          )}
                        </Button>
                      </div>
                    </div>

                    {/* Contact Information Cards */}
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                      {lead.email && (
                        <div className="flex items-center p-3 bg-white/60 rounded-lg border border-blue-100 hover:border-blue-200 transition-colors" data-testid={`text-email-${lead.id}`}>
                          <div className="flex items-center justify-center w-8 h-8 rounded-full bg-blue-100 mr-3">
                            <Mail className="w-4 h-4 text-blue-600" />
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className="text-xs text-gray-500 font-medium">Email</p>
                            <a href={`mailto:${lead.email}`} className="text-sm text-blue-600 hover:text-blue-800 hover:underline truncate block">
                              {lead.email}
                            </a>
                          </div>
                        </div>
                      )}
                      
                      {lead.phone && (
                        <div className="flex items-center p-3 bg-white/60 rounded-lg border border-green-100 hover:border-green-200 transition-colors" data-testid={`text-phone-${lead.id}`}>
                          <div className="flex items-center justify-center w-8 h-8 rounded-full bg-green-100 mr-3">
                            <Phone className="w-4 h-4 text-green-600" />
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className="text-xs text-gray-500 font-medium">Phone</p>
                            <a href={`tel:${lead.phone}`} className="text-sm text-green-600 hover:text-green-800 hover:underline block">
                              {lead.phone}
                            </a>
                          </div>
                        </div>
                      )}
                      
                      {socialMediaUrls.length > 0 && (
                        <div className="flex items-center p-3 bg-white/60 rounded-lg border border-purple-100 hover:border-purple-200 transition-colors">
                          <div className="flex items-center justify-center w-8 h-8 rounded-full bg-purple-100 mr-3">
                            <Globe className="w-4 h-4 text-purple-600" />
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className="text-xs text-gray-500 font-medium">Social Media</p>
                            <p className="text-sm text-purple-600 font-medium">
                              {socialMediaUrls.length} link{socialMediaUrls.length !== 1 ? 's' : ''}
                            </p>
                          </div>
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

                          {/* Attachments */}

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
                </CardContent>
              </Card>
            );
          })
        )}
      </div>

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex justify-center items-center space-x-4 mt-6">
          <Button
            variant="outline"
            onClick={() => setCurrentPage(prev => Math.max(1, prev - 1))}
            disabled={currentPage === 1}
            data-testid="button-prev-page"
          >
            Previous
          </Button>
          
          <div className="flex items-center space-x-2">
            {Array.from({ length: Math.min(5, totalPages) }, (_, i) => {
              let pageNum;
              if (totalPages <= 5) {
                pageNum = i + 1;
              } else if (currentPage <= 3) {
                pageNum = i + 1;
              } else if (currentPage >= totalPages - 2) {
                pageNum = totalPages - 4 + i;
              } else {
                pageNum = currentPage - 2 + i;
              }
              
              return (
                <Button
                  key={pageNum}
                  variant={currentPage === pageNum ? "default" : "outline"}
                  size="sm"
                  onClick={() => setCurrentPage(pageNum)}
                  data-testid={`button-page-${pageNum}`}
                >
                  {pageNum}
                </Button>
              );
            })}
          </div>
          
          <Button
            variant="outline"
            onClick={() => setCurrentPage(prev => Math.min(totalPages, prev + 1))}
            disabled={currentPage === totalPages}
            data-testid="button-next-page"
          >
            Next
          </Button>
        </div>
      )}

      {/* Sidebar for Add/Edit Forms */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-50 overflow-hidden">
          <div className="absolute inset-0 bg-black bg-opacity-50" onClick={() => setSidebarOpen(false)} />
          <div className="absolute right-0 top-0 h-full w-full max-w-2xl bg-white shadow-xl transform transition-transform animate-in slide-in-from-right duration-300">
            <div className="flex h-full flex-col">
              <div className="flex items-center justify-between px-6 py-4 border-b">
                <h2 className="text-lg font-semibold">
                  {sidebarContent === 'add' ? 'Add New Lead' : 'Edit Lead'}
                </h2>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setSidebarOpen(false)}
                  data-testid="button-close-sidebar"
                >
                  ×
                </Button>
              </div>
              <div className="flex-1 overflow-y-auto p-6">
                <LeadForm 
                  lead={sidebarContent === 'edit' && editingLead ? editingLead : undefined}
                  onSuccess={() => {
                    setSidebarOpen(false);
                    setEditingLead(null);
                    queryClient.invalidateQueries({ queryKey: ['/api/my-leads'] });
                  }}
                />
              </div>
            </div>
          </div>
        </div>
      )}
      </div>
    </AdminLayout>
  );
}

// Lead Form Component
function LeadForm({ lead, onSuccess }: { lead?: MyLead; onSuccess: () => void }) {
  const [formData, setFormData] = useState({
    name: lead?.name || '',
    email: lead?.email || '',
    phone: lead?.phone || '',
    leadSource: lead?.leadSource || 'Manual',
    status: lead?.status || 'New',
    note: lead?.note || '',
    socialMediaUrls: (lead?.socialMediaUrls as SocialMediaUrl[]) || [{ name: '', url: '' }],
    additionalInfo: (lead?.additionalInfo as AdditionalInfo[]) || [{ label: '', value: '' }],
  });
  
  const { toast } = useToast();
  const queryClient = useQueryClient();

  // Create/Update mutation
  const saveMutation = useMutation({
    mutationFn: (data: any) => {
      const endpoint = lead ? `/api/my-leads/${lead.id}` : '/api/my-leads';
      const method = lead ? 'PATCH' : 'POST';
      
      // Filter out empty social media URLs and additional info
      const cleanData = {
        ...data,
        socialMediaUrls: data.socialMediaUrls.filter((sm: SocialMediaUrl) => sm.name.trim() || sm.url.trim()),
        additionalInfo: data.additionalInfo.filter((info: AdditionalInfo) => info.label.trim() || info.value.trim()),
      };
      
      return apiRequest(method, endpoint, cleanData);
    },
    onSuccess: () => {
      toast({ title: lead ? "Lead updated successfully" : "Lead created successfully" });
      onSuccess();
    },
    onError: () => {
      toast({ title: "Failed to save lead", variant: "destructive" });
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    e.stopPropagation();
    saveMutation.mutate(formData);
  };

  // Prevent accidental keyboard shortcuts from triggering file browser
  const handleFormKeyDown = (e: React.KeyboardEvent) => {
    // Prevent Ctrl+O or Cmd+O from opening file dialog
    if ((e.ctrlKey || e.metaKey) && e.key === 'o') {
      e.preventDefault();
      e.stopPropagation();
    }
    // Prevent other shortcuts that might interfere
    if ((e.ctrlKey || e.metaKey) && (e.key === 'u' || e.key === 'i')) {
      e.preventDefault();
      e.stopPropagation();
    }
  };

  const addSocialMediaUrl = () => {
    setFormData(prev => ({
      ...prev,
      socialMediaUrls: [...prev.socialMediaUrls, { name: '', url: '' }]
    }));
  };

  const removeSocialMediaUrl = (index: number) => {
    setFormData(prev => ({
      ...prev,
      socialMediaUrls: prev.socialMediaUrls.filter((_, i) => i !== index)
    }));
  };

  const updateSocialMediaUrl = (index: number, field: 'name' | 'url', value: string) => {
    setFormData(prev => ({
      ...prev,
      socialMediaUrls: prev.socialMediaUrls.map((sm, i) => 
        i === index ? { ...sm, [field]: value } : sm
      )
    }));
  };

  const addAdditionalInfo = () => {
    setFormData(prev => ({
      ...prev,
      additionalInfo: [...prev.additionalInfo, { label: '', value: '' }]
    }));
  };

  const removeAdditionalInfo = (index: number) => {
    setFormData(prev => ({
      ...prev,
      additionalInfo: prev.additionalInfo.filter((_, i) => i !== index)
    }));
  };

  const updateAdditionalInfo = (index: number, field: 'label' | 'value', value: string) => {
    setFormData(prev => ({
      ...prev,
      additionalInfo: prev.additionalInfo.map((info, i) => 
        i === index ? { ...info, [field]: value } : info
      )
    }));
  };

  // File upload functions

  return (
    <form onSubmit={handleSubmit} onKeyDown={handleFormKeyDown} className="space-y-6">
      {/* Contact Details */}
      <div>
        <h3 className="text-lg font-semibold mb-4">Contact Details</h3>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div>
            <label className="block text-sm font-medium mb-1">Name</label>
            <Input
              data-testid="input-lead-name"
              value={formData.name}
              onChange={(e) => setFormData(prev => ({ ...prev, name: e.target.value }))}
              placeholder="Contact name"
            />
          </div>
          <div>
            <label className="block text-sm font-medium mb-1">Email</label>
            <Input
              data-testid="input-lead-email"
              type="email"
              value={formData.email}
              onChange={(e) => setFormData(prev => ({ ...prev, email: e.target.value }))}
              placeholder="contact@example.com"
            />
          </div>
          <div>
            <label className="block text-sm font-medium mb-1">Phone</label>
            <Input
              data-testid="input-lead-phone"
              value={formData.phone}
              onChange={(e) => setFormData(prev => ({ ...prev, phone: e.target.value }))}
              placeholder="+1 (555) 123-4567"
            />
          </div>
        </div>
      </div>

      {/* Social Media URLs */}
      <div>
        <div className="flex justify-between items-center mb-4">
          <h3 className="text-lg font-semibold">Social Media URLs</h3>
          <Button 
            type="button" 
            variant="outline" 
            size="sm"
            onClick={addSocialMediaUrl}
            data-testid="button-add-social-media"
          >
            <Plus className="w-4 h-4 mr-1" />
            Add New
          </Button>
        </div>
        <div className="space-y-3">
          {formData.socialMediaUrls.map((social, index) => (
            <div key={index} className="flex gap-2 items-end">
              <div className="flex-1">
                <label className="block text-sm font-medium mb-1">Platform Name</label>
                <Input
                  data-testid={`input-social-name-${index}`}
                  value={social.name}
                  onChange={(e) => updateSocialMediaUrl(index, 'name', e.target.value)}
                  placeholder="Facebook, LinkedIn, Twitter..."
                />
              </div>
              <div className="flex-2">
                <label className="block text-sm font-medium mb-1">URL</label>
                <Input
                  data-testid={`input-social-url-${index}`}
                  value={social.url}
                  onChange={(e) => updateSocialMediaUrl(index, 'url', e.target.value)}
                  placeholder="https://..."
                />
              </div>
              {formData.socialMediaUrls.length > 1 && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => removeSocialMediaUrl(index)}
                  data-testid={`button-remove-social-${index}`}
                >
                  <Trash2 className="w-4 h-4" />
                </Button>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* Lead Management */}
      <div>
        <h3 className="text-lg font-semibold mb-4">Lead Management</h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium mb-1">Lead Source</label>
            <Select 
              value={formData.leadSource} 
              onValueChange={(value) => setFormData(prev => ({ ...prev, leadSource: value }))}
            >
              <SelectTrigger data-testid="select-lead-source">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {LEAD_SOURCES.map(source => (
                  <SelectItem key={source} value={source}>{source}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div>
            <label className="block text-sm font-medium mb-1">Status</label>
            <Select 
              value={formData.status} 
              onValueChange={(value) => setFormData(prev => ({ ...prev, status: value }))}
            >
              <SelectTrigger data-testid="select-lead-status">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {LEAD_STATUSES.map(status => (
                  <SelectItem key={status} value={status}>{status}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>
        <div className="mt-4">
          <label className="block text-sm font-medium mb-1">Note</label>
          <textarea
            data-testid="textarea-lead-note"
            className="w-full p-2 border border-gray-300 rounded-md resize-none"
            rows={3}
            value={formData.note}
            onChange={(e) => setFormData(prev => ({ ...prev, note: e.target.value }))}
            placeholder="Add notes about this lead..."
          />
        </div>
      </div>

      {/* Additional Information */}
      <div>
        <div className="flex justify-between items-center mb-4">
          <h3 className="text-lg font-semibold">Additional Information</h3>
          <Button 
            type="button" 
            variant="outline" 
            size="sm"
            onClick={addAdditionalInfo}
            data-testid="button-add-additional-info"
          >
            <Plus className="w-4 h-4 mr-1" />
            Add New
          </Button>
        </div>
        <div className="space-y-3">
          {formData.additionalInfo.map((info, index) => (
            <div key={index} className="flex gap-2 items-end">
              <div className="flex-1">
                <label className="block text-sm font-medium mb-1">Label</label>
                <Input
                  data-testid={`input-info-label-${index}`}
                  value={info.label}
                  onChange={(e) => updateAdditionalInfo(index, 'label', e.target.value)}
                  placeholder="Company, Industry, Budget..."
                />
              </div>
              <div className="flex-1">
                <label className="block text-sm font-medium mb-1">Value</label>
                <Input
                  data-testid={`input-info-value-${index}`}
                  value={info.value}
                  onChange={(e) => updateAdditionalInfo(index, 'value', e.target.value)}
                  placeholder="Information value..."
                />
              </div>
              {formData.additionalInfo.length > 1 && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => removeAdditionalInfo(index)}
                  data-testid={`button-remove-info-${index}`}
                >
                  <Trash2 className="w-4 h-4" />
                </Button>
              )}
            </div>
          ))}
        </div>
      </div>


      {/* Form Actions */}
      <div className="flex justify-end space-x-2 pt-4 border-t">
        <Button type="button" variant="outline" onClick={onSuccess}>
          Cancel
        </Button>
        <Button 
          type="submit" 
          disabled={saveMutation.isPending}
          data-testid="button-save-lead"
        >
          {saveMutation.isPending ? 'Saving...' : (lead ? 'Update Lead' : 'Create Lead')}
        </Button>
      </div>
    </form>
  );
}