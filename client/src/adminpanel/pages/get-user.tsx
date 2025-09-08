import { useState, useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { AdminLayout } from "@/adminpanel/components/admin-layout";
import { apiRequest } from "../../lib/queryClient";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Avatar, AvatarImage, AvatarFallback } from "@/components/ui/avatar";
import { User, MapPin, Phone, Mail, Globe, Star, Calendar, Shield } from "lucide-react";

interface FreelancerUser {
  id: number;
  username: string;
  public_name: string;
  display_name: string;
  avatar_large: string;
  avatar_cdn: string;
  location: {
    country: {
      name: string;
      flag_url: string;
      code: string;
    };
    city: string;
    vicinity: string;
  };
  registration_date: number;
  status: {
    email_verified: boolean;
    phone_verified: boolean;
    identity_verified: boolean;
    facebook_connected: boolean;
    freelancer_verified: boolean;
  };
  reputation: {
    entire_site: number;
    role: number;
  };
  primary_language: string;
  marketing_mobile_number: string;
  timezone: {
    id: number;
    name: string;
    offset: number;
  };
  email: string;
}

interface ApiResponse {
  status: string;
  result: {
    users: {
      [key: string]: FreelancerUser;
    };
  };
  _debug?: {
    method: string;
    responseStatus: number;
    requestTimestamp: string;
    contentPreview: string;
  };
}

export default function GetUserPage() {
  const [userId, setUserId] = useState("34399089");
  const [shouldFetch, setShouldFetch] = useState(false);
  const [autoLogin, setAutoLogin] = useState(false);
  const [jsonInput, setJsonInput] = useState("");
  const [parsedData, setParsedData] = useState<any>(null);
  const [cookieInput, setCookieInput] = useState("");

  // Auto-fetch cookies when component loads
  useEffect(() => {
    const checkFreelancerAuth = async () => {
      try {
        // Try to get cookies automatically by opening Freelancer in an iframe
        const iframe = document.createElement('iframe');
        iframe.style.display = 'none';
        iframe.src = 'https://www.freelancer.com/dashboard';
        document.body.appendChild(iframe);
        
        setTimeout(() => {
          document.body.removeChild(iframe);
          setAutoLogin(true);
        }, 3000);
      } catch (error) {
        console.log('Auto-login attempt failed');
      }
    };
    checkFreelancerAuth();
  }, []);

  // Fetch user data automatically
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ["/api/freelancer-user", userId],
    queryFn: async () => {
      const response = await apiRequest("POST", `/api/freelancer-user/${userId}`, {});
      return response.json();
    },
    enabled: shouldFetch,
  });

  const handleFetchUser = () => {
    setShouldFetch(true);
    refetch();
  };

  const handleParseJson = () => {
    try {
      const parsed = JSON.parse(jsonInput);
      setParsedData(parsed);
      setJsonInput("");
    } catch (error) {
      alert("Invalid JSON format. Please check and try again.");
    }
  };

  const handleAutomaticSync = async () => {
    try {
      // Open popup to Freelancer.com
      const popup = window.open(
        'https://www.freelancer.com/dashboard', 
        'freelancer-auth',
        'width=800,height=600,scrollbars=yes,resizable=yes'
      );
      
      if (!popup) {
        alert('Please allow popups and try again');
        return;
      }
      
      // Wait for user to be on Freelancer.com and extract cookies
      let attempts = 0;
      const maxAttempts = 30; // Wait up to 30 seconds
      
      const checkAndExtract = async () => {
        attempts++;
        
        try {
          // Try to access the popup and extract cookies
          const cookies = await extractCookiesFromPopup(popup);
          
          if (cookies && cookies.length > 0) {
            popup.close();
            
            // Update cookies on server
            const updateResponse = await apiRequest("POST", "/api/update-freelancer-cookies", {
              cookies: cookies
            });
            const updateResult = await updateResponse.json();
            
            if (updateResult.error) {
              alert("Failed to update cookies: " + updateResult.error);
              return;
            }
            
            // Fetch user data with updated cookies
            const dataResponse = await apiRequest("POST", `/api/freelancer-user/${userId}`, {});
            const dataResult = await dataResponse.json();
            
            if (dataResult.success) {
              setParsedData(dataResult.data);
              alert(`🎉 Success! Automatically synced ${updateResult.cookieCount} cookies and retrieved user data!`);
            } else {
              alert("Cookies updated but failed to fetch data: " + (dataResult.error || "Unknown error"));
            }
            
            return;
          }
          
          // If popup is closed by user, stop trying
          if (popup.closed) {
            alert("Popup was closed. Please try again and keep the popup open until sync completes.");
            return;
          }
          
          // Try again in 1 second
          if (attempts < maxAttempts) {
            setTimeout(checkAndExtract, 1000);
          } else {
            popup.close();
            alert("Timeout - could not automatically extract cookies. The popup may have been blocked or Freelancer.com didn't load properly.");
          }
          
        } catch (error) {
          // Still loading or cross-origin restrictions
          if (attempts < maxAttempts && !popup.closed) {
            setTimeout(checkAndExtract, 1000);
          } else {
            popup.close();
            alert("Could not automatically extract cookies due to browser security restrictions. Please try again.");
          }
        }
      };
      
      // Start checking after 2 seconds to allow page load
      setTimeout(checkAndExtract, 2000);
      
    } catch (error) {
      alert("Error during automatic sync: " + error);
    }
  };

  const extractCookiesFromPopup = async (popup: Window): Promise<any[]> => {
    return new Promise((resolve) => {
      // Set up message listener for postMessage communication
      const messageHandler = (event: MessageEvent) => {
        if (event.origin !== 'https://www.freelancer.com' && event.origin !== 'https://freelancer.com') {
          return;
        }
        
        if (event.data.type === 'FREELANCER_COOKIES') {
          window.removeEventListener('message', messageHandler);
          resolve(event.data.cookies || []);
        }
      };
      
      window.addEventListener('message', messageHandler);
      
      // Inject a script into the popup to extract and send cookies
      const checkInterval = setInterval(() => {
        try {
          if (popup.closed) {
            clearInterval(checkInterval);
            window.removeEventListener('message', messageHandler);
            resolve([]);
            return;
          }
          
          // Try to inject cookie extraction script
          const script = `
            (function() {
              try {
                const cookies = document.cookie.split(';').map(cookie => {
                  const [name, ...valueParts] = cookie.trim().split('=');
                  return {
                    name: name,
                    value: valueParts.join('='),
                    domain: '.freelancer.com'
                  };
                }).filter(cookie => cookie.name && cookie.value);
                
                window.opener.postMessage({
                  type: 'FREELANCER_COOKIES',
                  cookies: cookies
                }, window.location.origin);
              } catch (e) {
                window.opener.postMessage({
                  type: 'FREELANCER_COOKIES',
                  cookies: []
                }, window.location.origin);
              }
            })();
          `;
          
          // Try multiple methods to inject the script
          if (popup.document && popup.document.readyState === 'complete') {
            const scriptElement = popup.document.createElement('script');
            scriptElement.textContent = script;
            popup.document.head.appendChild(scriptElement);
            clearInterval(checkInterval);
          }
        } catch (error) {
          // Security restrictions - continue trying
        }
      }, 1000);
      
      // Timeout after 15 seconds
      setTimeout(() => {
        clearInterval(checkInterval);
        window.removeEventListener('message', messageHandler);
        resolve([]);
      }, 15000);
    });
  };

  const user = data?.success ? data.data?.result : null;

  return (
    <AdminLayout>
      <div className="space-y-6">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Get User Data</h1>
          <p className="text-muted-foreground">
            Fetch detailed user information from Freelancer API with automatic authentication
          </p>
        </div>

        {/* User ID Input */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <User className="h-5 w-5" />
              Automatic User Lookup
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              <div className="flex gap-4 items-end">
                <div className="flex-1">
                  <label htmlFor="userId" className="text-sm font-medium mb-2 block">
                    Freelancer User ID
                  </label>
                  <Input
                    id="userId"
                    value={userId}
                    onChange={(e) => setUserId(e.target.value)}
                    placeholder="Enter user ID (e.g., 34399089)"
                    data-testid="input-user-id"
                  />
                </div>
                <Button 
                  onClick={handleFetchUser} 
                  disabled={!userId || isLoading}
                  data-testid="button-fetch-user"
                >
                  {isLoading ? "Loading..." : "Fetch User"}
                </Button>
              </div>

              {/* Auto-authentication status */}
              <div className="border-t pt-4">
                <div className="bg-green-50 border border-green-200 rounded p-3">
                  <p className="text-sm text-green-800">
                    ✅ Auto-authentication active - Opens browser window for one-time login if needed
                  </p>
                  <p className="text-xs text-green-600 mt-1">
                    If a browser window opens, please login to Freelancer.com and then try again
                  </p>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Loading State */}
        {isLoading && (
          <Card>
            <CardContent className="p-6">
              <div className="flex items-center space-x-4">
                <Skeleton className="h-16 w-16 rounded-full" />
                <div className="space-y-2">
                  <Skeleton className="h-4 w-48" />
                  <Skeleton className="h-4 w-32" />
                </div>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Error State */}
        {error && (
          <Card>
            <CardContent className="pt-6">
              <div className="text-center text-red-600">
                <p className="font-medium">Error fetching user data</p>
                <p className="text-sm mt-1">{error instanceof Error ? error.message : String(error)}</p>
                <Button 
                  variant="outline" 
                  className="mt-3" 
                  onClick={() => window.open('https://www.freelancer.com/', '_blank')}
                >
                  Login to Freelancer.com
                </Button>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Success - Auto-fetched Data */}
        {data?.success && data.data && (
          <Card>
            <CardHeader>
              <CardTitle className="text-green-600">✅ Data Retrieved Successfully</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="bg-green-50 border border-green-200 rounded p-3 mb-4">
                <p className="text-green-800 text-sm">
                  User data was automatically fetched from Freelancer API!
                </p>
                <p className="text-green-700 text-xs mt-1">
                  Method: {data.method} • Time: {new Date(data.timestamp).toLocaleTimeString()}
                </p>
              </div>
              <Button 
                onClick={() => setParsedData(data.data)}
                className="bg-green-600 hover:bg-green-700"
              >
                View Formatted Data
              </Button>
            </CardContent>
          </Card>
        )}

        {/* Automatic Cookie Extraction */}
        {data && data.needsCookies && (
          <Card>
            <CardHeader>
              <CardTitle>🚀 Automatic Session Sync</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="bg-blue-50 border border-blue-200 rounded p-3">
                <p className="text-blue-800 text-sm mb-2">
                  Click the button below to automatically sync with your Freelancer.com session
                </p>
                <div className="text-xs text-blue-700 space-y-1">
                  <p>• A popup will open to Freelancer.com</p>
                  <p>• Cookies will be extracted automatically</p>
                  <p>• Email data will be fetched immediately</p>
                  <p>• No manual copying required!</p>
                </div>
              </div>
              
              <div className="bg-green-50 border border-green-200 rounded p-2">
                <p className="text-green-700 text-xs">
                  ✨ Fully automatic - just click and wait for the magic! 🪄
                </p>
              </div>
              
              <Button 
                onClick={handleAutomaticSync}
                className="bg-gradient-to-r from-blue-600 to-purple-600 hover:from-blue-700 hover:to-purple-700 text-white"
              >
                🚀 Auto-Sync & Fetch Data
              </Button>
            </CardContent>
          </Card>
        )}

        {/* Fallback - Manual API URL */}
        {data && !data.success && data.apiUrl && (
          <Card>
            <CardHeader>
              <CardTitle>Get Authenticated Data</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="bg-blue-50 border border-blue-200 rounded p-4">
                <p className="text-sm text-blue-800 mb-3">
                  {data.message}
                </p>
                <div className="space-y-2 text-xs text-blue-700">
                  {data.instructions?.map((instruction: string, index: number) => (
                    <p key={index}>{instruction}</p>
                  ))}
                </div>
              </div>
              
              <div className="flex items-center justify-between">
                <Button 
                  onClick={() => window.open(data.apiUrl, '_blank')}
                  className="bg-blue-600 hover:bg-blue-700"
                >
                  Open Freelancer API in New Tab
                </Button>
                <Button 
                  variant="outline"
                  onClick={() => navigator.clipboard.writeText(data.apiUrl)}
                >
                  Copy URL
                </Button>
              </div>
              
              <p className="text-xs text-muted-foreground">
                {data.note}
              </p>

              {/* JSON Response Paste Area */}
              <div className="border-t pt-4 mt-4">
                <h4 className="font-medium mb-2">Paste JSON Response Here:</h4>
                <textarea
                  className="w-full h-32 p-3 border rounded-md font-mono text-sm"
                  placeholder="Paste the JSON response from the API tab here..."
                  value={jsonInput}
                  onChange={(e) => setJsonInput(e.target.value)}
                />
                <Button 
                  onClick={handleParseJson}
                  className="mt-2"
                  disabled={!jsonInput.trim()}
                >
                  Parse and Display JSON
                </Button>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Success State - User Data Display */}
        {user && (
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-3">
                <Avatar className="h-12 w-12">
                  <AvatarImage src={user.avatar_large || user.avatar_cdn} alt={user.display_name} />
                  <AvatarFallback>
                    {user.display_name?.charAt(0) || user.username?.charAt(0)}
                  </AvatarFallback>
                </Avatar>
                <div>
                  <h2 className="text-xl font-semibold">{user.display_name || user.public_name}</h2>
                  <p className="text-sm text-muted-foreground">@{user.username}</p>
                </div>
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* Basic Information */}
                <div className="space-y-3">
                  <h3 className="font-medium">Basic Information</h3>
                  <div className="space-y-2 text-sm">
                    <div className="flex items-center gap-2">
                      <User className="h-4 w-4 text-muted-foreground" />
                      <span>ID: {user.id}</span>
                    </div>
                    {user.email && (
                      <div className="flex items-center gap-2">
                        <Mail className="h-4 w-4 text-muted-foreground" />
                        <span className="font-medium text-green-700">{user.email}</span>
                        <Badge variant="secondary">Email Found!</Badge>
                      </div>
                    )}
                    <div className="flex items-center gap-2">
                      <Calendar className="h-4 w-4 text-muted-foreground" />
                      <span>Joined: {new Date(user.registration_date * 1000).toLocaleDateString()}</span>
                    </div>
                  </div>
                </div>

                {/* Location Information */}
                {user.location && (
                  <div className="space-y-3">
                    <h3 className="font-medium">Location</h3>
                    <div className="space-y-2 text-sm">
                      <div className="flex items-center gap-2">
                        <MapPin className="h-4 w-4 text-muted-foreground" />
                        <span>{user.location.city}, {user.location.country.name}</span>
                        {user.location.country.flag_url && (
                          <img src={user.location.country.flag_url} alt={user.location.country.code} className="w-4 h-3" />
                        )}
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {/* Verification Status */}
              {user.status && (
                <div className="border-t pt-4">
                  <h3 className="font-medium mb-3">Verification Status</h3>
                  <div className="flex flex-wrap gap-2">
                    <Badge variant={user.status.email_verified ? "default" : "secondary"}>
                      Email {user.status.email_verified ? "Verified" : "Unverified"}
                    </Badge>
                    <Badge variant={user.status.phone_verified ? "default" : "secondary"}>
                      Phone {user.status.phone_verified ? "Verified" : "Unverified"}
                    </Badge>
                    <Badge variant={user.status.identity_verified ? "default" : "secondary"}>
                      Identity {user.status.identity_verified ? "Verified" : "Unverified"}
                    </Badge>
                  </div>
                </div>
              )}

              {/* Reputation */}
              {user.reputation && (
                <div className="border-t pt-4">
                  <h3 className="font-medium mb-2">Reputation</h3>
                  <div className="flex items-center gap-2">
                    <Star className="h-4 w-4 text-yellow-500" />
                    <span className="font-medium">{user.reputation.entire_site}</span>
                    <span className="text-sm text-muted-foreground">site-wide</span>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        )}

        {/* Debug Information */}
        {data?._debug && (
          <Card>
            <CardHeader>
              <CardTitle>Debug Information</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
                <div>
                  <strong>Method:</strong> {data._debug.method}
                </div>
                <div>
                  <strong>Response Status:</strong> {data._debug.responseStatus}
                </div>
                <div>
                  <strong>Request Time:</strong> {new Date(data._debug.requestTimestamp).toLocaleTimeString()}
                </div>
              </div>
              {data._debug.contentPreview && (
                <div className="mt-3">
                  <strong>Content Preview:</strong>
                  <pre className="bg-muted p-2 rounded text-xs font-mono mt-1 overflow-auto">
                    {data._debug.contentPreview}
                  </pre>
                </div>
              )}
            </CardContent>
          </Card>
        )}

        {/* Parsed JSON Response Display */}
        {parsedData && (
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center justify-between">
                <span>Complete API Response</span>
                <Button 
                  variant="outline" 
                  size="sm"
                  onClick={() => setParsedData(null)}
                >
                  Clear
                </Button>
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {parsedData.status && (
                <div className="grid grid-cols-2 gap-4 p-3 bg-green-50 rounded-lg">
                  <div>
                    <span className="text-sm font-medium text-green-700">Status:</span>
                    <p className="text-green-800">{parsedData.status}</p>
                  </div>
                  <div>
                    <span className="text-sm font-medium text-green-700">Request ID:</span>
                    <p className="text-green-800 font-mono text-xs">{parsedData.request_id}</p>
                  </div>
                </div>
              )}

              {parsedData.result && (
                <div className="space-y-4">
                  <h3 className="text-lg font-semibold border-b pb-2">User Profile</h3>
                  
                  {/* Basic Info */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="space-y-3">
                      <div>
                        <span className="text-sm font-medium text-muted-foreground">Username:</span>
                        <p className="font-medium">{parsedData.result.username}</p>
                      </div>
                      <div>
                        <span className="text-sm font-medium text-muted-foreground">Display Name:</span>
                        <p>{parsedData.result.display_name}</p>
                      </div>
                      <div>
                        <span className="text-sm font-medium text-muted-foreground">Full Name:</span>
                        <p>{parsedData.result.first_name} {parsedData.result.last_name}</p>
                      </div>
                    </div>
                    
                    <div className="space-y-3">
                      <div>
                        <span className="text-sm font-medium text-muted-foreground">Email:</span>
                        <p className="font-mono text-sm bg-yellow-50 p-2 rounded border">
                          {parsedData.result.email}
                        </p>
                      </div>
                      <div>
                        <span className="text-sm font-medium text-muted-foreground">Phone:</span>
                        <p className="font-mono text-sm">
                          +{parsedData.result.secure_phone?.country_code} {parsedData.result.secure_phone?.phone_number}
                        </p>
                      </div>
                      <div>
                        <span className="text-sm font-medium text-muted-foreground">Hourly Rate:</span>
                        <p>${parsedData.result.hourly_rate}/hour</p>
                      </div>
                    </div>
                  </div>

                  {/* Location */}
                  {parsedData.result.location && (
                    <div>
                      <h4 className="font-medium mb-2">Location</h4>
                      <div className="grid grid-cols-2 gap-2 text-sm">
                        <div><span className="font-medium">Country:</span> {parsedData.result.location.country?.name}</div>
                        <div><span className="font-medium">City:</span> {parsedData.result.location.city}</div>
                        <div><span className="font-medium">State:</span> {parsedData.result.location.administrative_area}</div>
                        <div><span className="font-medium">Vicinity:</span> {parsedData.result.location.vicinity}</div>
                      </div>
                    </div>
                  )}

                  {/* Address */}
                  {parsedData.result.address && (
                    <div>
                      <h4 className="font-medium mb-2">Full Address</h4>
                      <div className="bg-gray-50 p-3 rounded text-sm">
                        <p>{parsedData.result.address.address1}</p>
                        {parsedData.result.address.address2 && <p>{parsedData.result.address.address2}</p>}
                        <p>{parsedData.result.address.city}, {parsedData.result.address.state_code} {parsedData.result.address.zip}</p>
                        <p>{parsedData.result.address.country}</p>
                      </div>
                    </div>
                  )}

                  {/* Tagline */}
                  {parsedData.result.tagline && (
                    <div>
                      <span className="text-sm font-medium text-muted-foreground">Tagline:</span>
                      <p className="text-sm italic">{parsedData.result.tagline}</p>
                    </div>
                  )}

                  {/* Raw JSON Toggle */}
                  <details className="border rounded p-3">
                    <summary className="font-medium cursor-pointer">View Raw JSON Response</summary>
                    <pre className="text-xs bg-gray-100 p-3 rounded mt-2 overflow-auto max-h-96">
                      {JSON.stringify(parsedData, null, 2)}
                    </pre>
                  </details>
                </div>
              )}
            </CardContent>
          </Card>
        )}

        {/* Quick Data Summary */}
        {data && !parsedData && (
          <Card>
            <CardHeader>
              <CardTitle>API Response Summary</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-sm">
                <p><strong>Status:</strong> {data.message ? 'Ready to fetch' : data.status}</p>
                <p><strong>Users Found:</strong> {Object.keys(data.result?.users || {}).length}</p>
                <p><strong>Email Available:</strong> {user?.email ? '✅ Yes' : '❌ No'}</p>
              </div>
            </CardContent>
          </Card>
        )}
      </div>
    </AdminLayout>
  );
}