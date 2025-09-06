import { useState } from "react";
import { X, Save, User, Mail, Phone, Globe, Facebook, Linkedin, Tag } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import type { Project } from "@shared/schema";

const editProjectSchema = z.object({
  title: z.string().min(1, "Title is required"),
  description: z.string().optional(),
  clientName: z.string().optional(),
  clientEmail: z.string().email("Invalid email format").optional().or(z.literal("")),
  clientPhone: z.string().optional(),
  facebookUrl: z.string().url("Invalid URL format").optional().or(z.literal("")),
  linkedinUrl: z.string().url("Invalid URL format").optional().or(z.literal("")),
  otherUrl: z.string().url("Invalid URL format").optional().or(z.literal("")),
  leadStatus: z.string(),
  leadSource: z.string().optional(),
  note: z.string().optional(),
});

type EditProjectData = z.infer<typeof editProjectSchema>;

interface ProjectEditPopupProps {
  project?: Project;
  isOpen: boolean;
  onClose: () => void;
  mode: 'edit' | 'create';
}

export function ProjectEditPopup({ project, isOpen, onClose, mode }: ProjectEditPopupProps) {
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const form = useForm<EditProjectData>({
    resolver: zodResolver(editProjectSchema),
    defaultValues: {
      title: project?.title || "",
      description: project?.description || "",
      clientName: project?.clientName || "",
      clientEmail: project?.clientEmail || "",
      clientPhone: project?.clientPhone || "",
      facebookUrl: project?.facebookUrl || "",
      linkedinUrl: project?.linkedinUrl || "",
      otherUrl: project?.otherUrl || "",
      leadStatus: project?.leadStatus || "New",
      leadSource: project?.leadSource || (mode === 'create' ? "Manual" : ""),
      note: project?.note || "",
    },
  });

  const updateProjectMutation = useMutation({
    mutationFn: async (data: EditProjectData) => {
      if (mode === 'create') {
        return apiRequest("POST", '/api/projects/leads', data);
      } else {
        return apiRequest("PATCH", `/api/projects/${project!.id}`, data);
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/projects"] });
      toast({
        title: "Success",
        description: mode === 'create' ? "New lead created successfully!" : "Project updated successfully!",
      });
      onClose();
    },
    onError: () => {
      toast({
        title: "Error",
        description: mode === 'create' ? "Failed to create lead. Please try again." : "Failed to update project. Please try again.",
        variant: "destructive",
      });
    },
  });

  const onSubmit = (data: EditProjectData) => {
    updateProjectMutation.mutate(data);
  };

  if (!isOpen) return null;

  const leadStatusOptions = [
    { value: "New", label: "New" },
    { value: "Reached", label: "Reached" },
    { value: "Not Reached", label: "Not Reached" },
    { value: "Connected", label: "Connected" },
    { value: "Cancelled", label: "Cancelled" },
    { value: "Converted", label: "Converted" },
    { value: "Callback", label: "Callback" },
  ];

  const leadSourceOptions = [
    { value: "Manual", label: "Manual" },
    { value: "Freelance", label: "Freelance" },
    { value: "Referral", label: "Referral" },
    { value: "Website", label: "Website" },
    { value: "Social Media", label: "Social Media" },
    { value: "Other", label: "Other" },
  ];

  const getStatusColor = (status: string) => {
    switch (status) {
      case "New": return "bg-blue-100 text-blue-800 border-blue-200";
      case "Reached": return "bg-yellow-100 text-yellow-800 border-yellow-200";
      case "Not Reached": return "bg-red-100 text-red-800 border-red-200";
      case "Connected": return "bg-green-100 text-green-800 border-green-200";
      case "Cancelled": return "bg-gray-100 text-gray-800 border-gray-200";
      case "Converted": return "bg-purple-100 text-purple-800 border-purple-200";
      case "Callback": return "bg-orange-100 text-orange-800 border-orange-200";
      default: return "bg-gray-100 text-gray-800 border-gray-200";
    }
  };

  return (
    <>
      {/* Backdrop */}
      <div 
        className="fixed inset-0 bg-black bg-opacity-50 z-40" 
        onClick={onClose}
      />
      
      {/* Popup */}
      <div className="fixed right-0 top-0 h-full w-1/2 bg-white dark:bg-gray-900 shadow-2xl z-50 overflow-y-auto">
        {/* Sticky Header */}
        <div className="sticky top-0 bg-white dark:bg-gray-900 border-b p-6 flex items-center justify-between z-10">
          <h2 className="text-xl font-bold text-gray-900 dark:text-white">
            {mode === 'create' ? 'Add New Lead' : 'Edit Project Lead'}
          </h2>
          <Button
            variant="ghost"
            size="sm"
            onClick={onClose}
            className="text-gray-400 hover:text-gray-600"
            data-testid="button-close-edit"
          >
            <X className="w-5 h-5" />
          </Button>
        </div>
        
        <div className="p-6">

          {/* Current Status Badge */}
          {mode === 'edit' && project && (
            <div className="mb-6">
              <div className={`inline-flex items-center px-3 py-1 rounded-full text-sm font-medium border ${getStatusColor(project.leadStatus || "New")}`}>
                Current Status: {project.leadStatus || "New"}
              </div>
            </div>
          )}

          {/* Form */}
          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
              {/* Project Information */}
              <div className="space-y-4">
                <h3 className="text-lg font-semibold text-gray-900 dark:text-white border-b pb-2">
                  Project Information
                </h3>
                
                <FormField
                  control={form.control}
                  name="title"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Project Title</FormLabel>
                      <FormControl>
                        <Input {...field} data-testid="input-title" />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="description"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Description</FormLabel>
                      <FormControl>
                        <Textarea 
                          {...field} 
                          rows={3}
                          className="resize-none"
                          data-testid="input-description"
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>

              {/* Client Contact Information */}
              <div className="space-y-4">
                <h3 className="text-lg font-semibold text-gray-900 dark:text-white border-b pb-2">
                  Client Contact Details
                </h3>
                
                <FormField
                  control={form.control}
                  name="clientName"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className="flex items-center gap-2">
                        <User className="w-4 h-4" />
                        Client Name
                      </FormLabel>
                      <FormControl>
                        <Input {...field} placeholder="Enter client name" data-testid="input-client-name" />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="clientEmail"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className="flex items-center gap-2">
                        <Mail className="w-4 h-4" />
                        Email
                      </FormLabel>
                      <FormControl>
                        <Input {...field} placeholder="client@example.com" data-testid="input-client-email" />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="clientPhone"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className="flex items-center gap-2">
                        <Phone className="w-4 h-4" />
                        Phone
                      </FormLabel>
                      <FormControl>
                        <Input {...field} placeholder="+1 (555) 123-4567" data-testid="input-client-phone" />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>

              {/* Social Media URLs */}
              <div className="space-y-4">
                <h3 className="text-lg font-semibold text-gray-900 dark:text-white border-b pb-2">
                  Social Media & Web Presence
                </h3>
                
                <FormField
                  control={form.control}
                  name="facebookUrl"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className="flex items-center gap-2">
                        <Facebook className="w-4 h-4" />
                        Facebook URL
                      </FormLabel>
                      <FormControl>
                        <Input {...field} placeholder="https://facebook.com/username" data-testid="input-facebook-url" />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="linkedinUrl"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className="flex items-center gap-2">
                        <Linkedin className="w-4 h-4" />
                        LinkedIn URL
                      </FormLabel>
                      <FormControl>
                        <Input {...field} placeholder="https://linkedin.com/in/username" data-testid="input-linkedin-url" />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="otherUrl"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className="flex items-center gap-2">
                        <Globe className="w-4 h-4" />
                        Other URL
                      </FormLabel>
                      <FormControl>
                        <Input {...field} placeholder="https://website.com" data-testid="input-other-url" />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>

              {/* Lead Management */}
              <div className="space-y-4">
                <h3 className="text-lg font-semibold text-gray-900 dark:text-white border-b pb-2">
                  Lead Management
                </h3>
                
                <FormField
                  control={form.control}
                  name="leadSource"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className="flex items-center gap-2">
                        <Tag className="w-4 h-4" />
                        Lead Source
                      </FormLabel>
                      <Select onValueChange={field.onChange} value={field.value}>
                        <FormControl>
                          <SelectTrigger data-testid="select-lead-source">
                            <SelectValue placeholder="Select source" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          {leadSourceOptions.map((option) => (
                            <SelectItem key={option.value} value={option.value}>
                              {option.label}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                
                <FormField
                  control={form.control}
                  name="leadStatus"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Status</FormLabel>
                      <Select onValueChange={field.onChange} value={field.value}>
                        <FormControl>
                          <SelectTrigger data-testid="select-lead-status">
                            <SelectValue placeholder="Select status" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          {leadStatusOptions.map((option) => (
                            <SelectItem key={option.value} value={option.value}>
                              <div className={`px-2 py-1 rounded text-xs font-medium ${getStatusColor(option.value)}`}>
                                {option.label}
                              </div>
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                
                <FormField
                  control={form.control}
                  name="note"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Notes</FormLabel>
                      <FormControl>
                        <Textarea 
                          {...field} 
                          rows={4}
                          className="resize-none"
                          placeholder="Add notes about this lead..."
                          data-testid="input-note"
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>

              {/* Action Buttons */}
              <div className="flex gap-3 pt-6 border-t">
                <Button
                  type="submit"
                  disabled={updateProjectMutation.isPending}
                  className="flex-1"
                  data-testid="button-save-project"
                >
                  <Save className="w-4 h-4 mr-2" />
                  {updateProjectMutation.isPending ? "Saving..." : (mode === 'create' ? "Create Lead" : "Save Changes")}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  onClick={onClose}
                  data-testid="button-cancel-edit"
                >
                  Cancel
                </Button>
              </div>
            </form>
          </Form>
        </div>
      </div>
    </>
  );
}