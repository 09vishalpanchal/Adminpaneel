import { useState } from "react";
import { X, Clock, MapPin, DollarSign, User, ExternalLink, Globe, Facebook, Linkedin, Mail, Phone } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarImage, AvatarFallback } from "@/components/ui/avatar";
import { type Project } from "@shared/schema";

interface ProjectViewPopupProps {
  project: Project;
  isOpen: boolean;
  onClose: () => void;
}

export function ProjectViewPopup({ project, isOpen, onClose }: ProjectViewPopupProps) {
  if (!isOpen) return null;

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

  const formatDescription = (text: string) => {
    return text.replace(/\\n/g, '\n').replace(/\\r/g, '');
  };

  const currency = project.currency as any;
  const budget = project.budget as any;
  const bidStats = project.bid_stats as any;

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-end z-50">
      <div className="bg-white dark:bg-gray-900 h-full w-1/2 shadow-xl overflow-y-auto">
        <div className="sticky top-0 bg-white dark:bg-gray-900 border-b p-4 flex items-center justify-between z-10">
          <h2 className="text-xl font-bold">View Project Lead</h2>
          <Button
            onClick={onClose}
            size="sm"
            variant="ghost"
            className="h-8 w-8 p-0"
            data-testid="button-close-view-popup"
          >
            <X className="h-4 w-4" />
          </Button>
        </div>
        
        <div className="p-6 space-y-6">
          {/* Project Title */}
          <div>
            <h3 className="text-2xl font-bold text-purple-600 mb-2">{project.title}</h3>
          </div>

          {/* Lead Status and Source */}
          <div className="flex gap-2 flex-wrap">
            {project.leadStatus && (
              <Badge className={`text-sm font-medium ${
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
              <Badge className={`text-sm font-medium ${
                project.leadSource === "Freelance" ? "bg-orange-100 text-orange-800 border-orange-200" :
                project.leadSource === "Manual" ? "bg-teal-100 text-teal-800 border-teal-200" :
                project.leadSource === "Referral" ? "bg-pink-100 text-pink-800 border-pink-200" :
                "bg-gray-100 text-gray-800 border-gray-200"
              }`}>
                Source: {project.leadSource}
              </Badge>
            )}
          </div>

          {/* Notes */}
          {project.note && (
            <div className="p-4 bg-yellow-50 dark:bg-yellow-950/30 rounded-lg border border-yellow-200 dark:border-yellow-800">
              <h4 className="font-semibold text-lg mb-3 text-yellow-700 dark:text-yellow-300 flex items-center gap-2">
                <Globe className="w-5 h-5" />
                Notes
              </h4>
              <div className="text-sm text-gray-700 dark:text-gray-300 whitespace-pre-wrap">
                {project.note}
              </div>
            </div>
          )}

          {/* Client Contact Information */}
          {(project.clientName || project.clientEmail || project.clientPhone || project.facebookUrl || project.linkedinUrl || project.otherUrl) && (
            <div className="p-4 bg-blue-50 dark:bg-blue-950/30 rounded-lg border border-blue-200 dark:border-blue-800">
              <h4 className="font-semibold text-lg mb-3 text-blue-700 dark:text-blue-300 flex items-center gap-2">
                <User className="w-5 h-5" />
                Client Contact Details
              </h4>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {project.clientName && (
                  <div className="flex items-center gap-2">
                    <User className="w-4 h-4 text-gray-500" />
                    <span className="font-medium">Name:</span> {project.clientName}
                  </div>
                )}
                {project.clientEmail && (
                  <div className="flex items-center gap-2">
                    <Mail className="w-4 h-4 text-gray-500" />
                    <span className="font-medium">Email:</span> 
                    <a href={`mailto:${project.clientEmail}`} className="text-blue-600 hover:underline">
                      {project.clientEmail}
                    </a>
                  </div>
                )}
                {project.clientPhone && (
                  <div className="flex items-center gap-2">
                    <Phone className="w-4 h-4 text-gray-500" />
                    <span className="font-medium">Phone:</span> 
                    <a href={`tel:${project.clientPhone}`} className="text-blue-600 hover:underline">
                      {project.clientPhone}
                    </a>
                  </div>
                )}
                {project.facebookUrl && (
                  <div className="flex items-center gap-2">
                    <Facebook className="w-4 h-4 text-gray-500" />
                    <span className="font-medium">Facebook:</span> 
                    <a href={project.facebookUrl} target="_blank" rel="noopener noreferrer" className="text-blue-600 hover:underline">
                      Profile
                    </a>
                  </div>
                )}
                {project.linkedinUrl && (
                  <div className="flex items-center gap-2">
                    <Linkedin className="w-4 h-4 text-gray-500" />
                    <span className="font-medium">LinkedIn:</span> 
                    <a href={project.linkedinUrl} target="_blank" rel="noopener noreferrer" className="text-blue-600 hover:underline">
                      Profile
                    </a>
                  </div>
                )}
                {project.otherUrl && (
                  <div className="flex items-center gap-2">
                    <Globe className="w-4 h-4 text-gray-500" />
                    <span className="font-medium">Website:</span> 
                    <a href={project.otherUrl} target="_blank" rel="noopener noreferrer" className="text-blue-600 hover:underline">
                      Link
                    </a>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Project Description */}
          <div>
            <h4 className="font-semibold text-lg mb-2">Description</h4>
            <div className="bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-md p-4">
              <div className="whitespace-pre-wrap break-words text-sm">
                {formatDescription(project.description || "No description available")}
              </div>
            </div>
          </div>

          {/* Project Owner Information */}
          {project.ownerData && (
            <div className="p-4 bg-gradient-to-r from-gray-50 to-gray-100 dark:from-gray-800 dark:to-gray-900 rounded-lg border">
              <div className="flex items-center mb-4">
                <Avatar className="w-12 h-12 mr-3">
                  <AvatarImage 
                    src={(project.ownerData as any)?.avatar} 
                    alt={(project.ownerData as any)?.display_name || (project.ownerData as any)?.username || "User"}
                  />
                  <AvatarFallback className="bg-gray-300">
                    <User className="w-6 h-6" />
                  </AvatarFallback>
                </Avatar>
                <div>
                  <h4 className="font-semibold text-lg">Project Owner</h4>
                  <p className="text-sm text-gray-600">@{(project.ownerData as any)?.username || "Anonymous"}</p>
                </div>
              </div>
              <div className="grid grid-cols-2 md:grid-cols-3 gap-4 text-sm">
                <div>
                  <span className="font-medium text-gray-600 dark:text-gray-400">Project ID:</span>
                  <div>{project.freelancerId}</div>
                </div>
                <div>
                  <span className="font-medium text-gray-600 dark:text-gray-400">Owner ID:</span>
                  <div>{project.ownerId}</div>
                </div>
                <div>
                  <span className="font-medium text-gray-600 dark:text-gray-400">Public Name:</span>
                  <div>{(project.ownerData as any)?.display_name || (project.ownerData as any)?.public_name || "Not available"}</div>
                </div>
                <div>
                  <span className="font-medium text-gray-600 dark:text-gray-400">Location:</span>
                  <div>{
                    [(project.ownerData as any)?.location?.city, (project.ownerData as any)?.location?.country]
                      .filter(Boolean)
                      .join(", ") || "Not specified"
                  }</div>
                </div>
                <div>
                  <span className="font-medium text-gray-600 dark:text-gray-400">Reviews:</span>
                  <div>{(project.ownerData as any)?.reviews || 0} reviews</div>
                </div>
                <div>
                  <span className="font-medium text-gray-600 dark:text-gray-400">Registered:</span>
                  <div>{formatRegistrationDate((project.ownerData as any)?.registration_date || 0)}</div>
                </div>
                <div>
                  <span className="font-medium text-gray-600 dark:text-gray-400">Role:</span>
                  <div>{(project.ownerData as any)?.role || "Not specified"}</div>
                </div>
                {(project.ownerData as any)?.hourly_rate && (
                  <div>
                    <span className="font-medium text-gray-600 dark:text-gray-400">Hourly Rate:</span>
                    <div>${(project.ownerData as any)?.hourly_rate}/hr</div>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Project Statistics */}
          {(currency || budget || bidStats) && (
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              {currency && budget && (
                <div className="p-4 bg-green-100 dark:bg-green-900/30 border border-green-200 dark:border-green-700 rounded-lg text-center">
                  <DollarSign className="w-6 h-6 mx-auto mb-2 text-green-600 dark:text-green-400" />
                  <div className="text-sm font-semibold text-green-700 dark:text-green-300">
                    {formatBudget(currency, budget, project.type || "")}
                  </div>
                </div>
              )}
              {currency && bidStats?.bid_avg && (
                <div className="p-4 bg-blue-100 dark:bg-blue-900/30 border border-blue-200 dark:border-blue-700 rounded-lg text-center">
                  <User className="w-6 h-6 mx-auto mb-2 text-blue-600 dark:text-blue-400" />
                  <div className="text-xs text-blue-600 dark:text-blue-400 mb-1">Avg Bid</div>
                  <div className="text-sm font-semibold text-blue-700 dark:text-blue-300">
                    {currency?.sign}{(bidStats?.bid_avg || 0).toFixed(2)}{project.type === "HOURLY" ? "/hour" : ""}
                  </div>
                </div>
              )}
              {bidStats?.bid_count && (
                <div className="p-4 bg-purple-100 dark:bg-purple-900/30 border border-purple-200 dark:border-purple-700 rounded-lg text-center">
                  <User className="w-6 h-6 mx-auto mb-2 text-purple-600 dark:text-purple-400" />
                  <div className="text-xs text-purple-600 dark:text-purple-400 mb-1">Total Bids</div>
                  <div className="text-sm font-semibold text-purple-700 dark:text-purple-300">
                    {bidStats?.bid_count || 0}
                  </div>
                </div>
              )}
              {project.submitdate && (
                <div className="p-4 bg-orange-100 dark:bg-orange-900/30 border border-orange-200 dark:border-orange-700 rounded-lg text-center">
                  <Clock className="w-6 h-6 mx-auto mb-2 text-orange-600 dark:text-orange-400" />
                  <div className="text-sm font-semibold text-orange-700 dark:text-orange-300">
                    {formatTimeAgo(project.submitdate)}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Skills/Jobs */}
          {(project.jobs as any)?.length > 0 && (
            <div>
              <h4 className="font-semibold text-lg mb-3">Skills Required</h4>
              <div className="flex flex-wrap gap-2">
                {(project.jobs as any).map((job: any, index: number) => (
                  <Badge key={job.id} className={`text-sm text-white shadow-sm ${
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
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}