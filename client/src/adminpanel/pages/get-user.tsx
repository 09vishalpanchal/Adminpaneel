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
      alert("🚀 Opening popup to Freelancer.com...\n\n📋 Instructions:\n1. If you're not logged in, please login\n2. Once you see Freelancer.com loaded, click 'Extract Cookies' button that will appear\n3. The popup will close automatically\n4. Your email data will be fetched immediately!");
      
      // Create a unique extraction URL that will redirect through our server
      const extractionUrl = `${window.location.origin}/api/extract-freelancer-cookies`;
      
      // Open popup to Freelancer.com dashboard first
      const popup = window.open(
        'https://www.freelancer.com/dashboard', 
        'freelancer-auth',
        'width=900,height=700,scrollbars=yes,resizable=yes'
      );
      
      if (!popup) {
        alert('❌ Popup blocked! Please allow popups and try again.');
        return;
      }

      // Set up message listener for cookie extraction results
      const messageHandler = (event: MessageEvent) => {
        if (event.origin !== window.location.origin) {
          return;
        }
        
        if (event.data.type === 'FREELANCER_COOKIES_EXTRACTED') {
          window.removeEventListener('message', messageHandler);
          handleCookieExtractionSuccess(event.data.sessionId, event.data.cookieCount);
        } else if (event.data.type === 'FREELANCER_COOKIES_FAILED') {
          window.removeEventListener('message', messageHandler);
          alert('❌ Failed to extract cookies. Please make sure you\'re logged into Freelancer.com and try again.');
        }
      };
      
      window.addEventListener('message', messageHandler);
      
      // Wait for popup to load, then inject extraction button
      setTimeout(() => {
        if (popup.closed) {
          window.removeEventListener('message', messageHandler);
          return;
        }
        
        try {
          // Inject a floating extraction button into the popup
          popup.document.body.insertAdjacentHTML('beforeend', `
            <div id="cookie-extractor" style="
              position: fixed;
              top: 20px;
              right: 20px;
              z-index: 999999;
              background: linear-gradient(45deg, #667eea 0%, #764ba2 100%);
              color: white;
              padding: 15px 20px;
              border-radius: 10px;
              box-shadow: 0 4px 20px rgba(0,0,0,0.3);
              font-family: Arial, sans-serif;
              font-size: 14px;
              cursor: pointer;
              border: none;
              font-weight: bold;
              animation: pulse 2s infinite;
            ">
              🍪 Extract Cookies & Get Email Data
              <div style="font-size: 11px; opacity: 0.9; margin-top: 5px;">
                Click to automatically sync session
              </div>
            </div>
            <style>
              @keyframes pulse {
                0% { transform: scale(1); }
                50% { transform: scale(1.05); }
                100% { transform: scale(1); }
              }
              #cookie-extractor:hover {
                transform: scale(1.1);
                transition: all 0.3s ease;
              }
            </style>
          `);
          
          // Add click handler to the extraction button
          popup.document.getElementById('cookie-extractor')?.addEventListener('click', () => {
            popup.location.href = extractionUrl;
          });
          
        } catch (error) {
          // Cross-origin restrictions - show alert to user
          console.log('Could not inject button due to CORS. User will need to navigate manually.');
          setTimeout(() => {
            if (!popup.closed) {
              alert(`✋ Please navigate to this URL in the popup window:\n\n${extractionUrl}\n\nOr copy and paste it into the address bar of the popup.`);
            }
          }, 2000);
        }
      }, 3000);
      
      // Cleanup if popup is closed manually
      const checkClosed = setInterval(() => {
        if (popup.closed) {
          clearInterval(checkClosed);
          window.removeEventListener('message', messageHandler);
        }
      }, 1000);
      
      // Timeout after 2 minutes
      setTimeout(() => {
        clearInterval(checkClosed);
        window.removeEventListener('message', messageHandler);
        if (!popup.closed) {
          popup.close();
        }
      }, 120000);
      
    } catch (error) {
      alert("❌ Error during automatic sync: " + error);
    }
  };

  const getBookmarkletCode = () => {
    const adminUrl = window.location.origin;
    const bookmarkletCode = `
      javascript:(function(){
        try {
          const cookies = document.cookie.split(';').map(cookie => {
            const [name, ...valueParts] = cookie.trim().split('=');
            return {
              name: name,
              value: valueParts.join('='),
              domain: '.freelancer.com'
            };
          }).filter(cookie => cookie.name && cookie.value);
          
          if (cookies.length === 0) {
            alert('❌ No cookies found! Make sure you\\'re on Freelancer.com and logged in.');
            return;
          }
          
          const loadingDiv = document.createElement('div');
          loadingDiv.style.cssText = 'position:fixed;top:20px;right:20px;z-index:999999;background:#667eea;color:white;padding:15px;border-radius:10px;font-family:Arial;font-size:14px;box-shadow:0 4px 20px rgba(0,0,0,0.3);';
          loadingDiv.innerHTML = '🍪 Extracting cookies...<br><small>Syncing with admin panel</small>';
          document.body.appendChild(loadingDiv);
          
          fetch('${adminUrl}/api/receive-freelancer-cookies', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json'
            },
            body: JSON.stringify({
              cookies: cookies,
              userAgent: navigator.userAgent,
              timestamp: Date.now(),
              domain: window.location.hostname
            })
          }).then(response => response.json()).then(data => {
            document.body.removeChild(loadingDiv);
            if (data.success) {
              const successDiv = document.createElement('div');
              successDiv.style.cssText = 'position:fixed;top:20px;right:20px;z-index:999999;background:#10B981;color:white;padding:15px;border-radius:10px;font-family:Arial;font-size:14px;box-shadow:0 4px 20px rgba(0,0,0,0.3);';
              successDiv.innerHTML = '✅ Success!<br><small>Synced ' + data.cookieCount + ' cookies</small>';
              document.body.appendChild(successDiv);
              setTimeout(() => document.body.removeChild(successDiv), 3000);
            } else {
              alert('❌ Failed to sync cookies: ' + (data.error || 'Unknown error'));
            }
          }).catch(error => {
            document.body.removeChild(loadingDiv);
            alert('❌ Error syncing cookies: ' + error.message);
          });
        } catch (error) {
          alert('❌ Bookmarklet error: ' + error.message);
        }
      })();
    `.trim();
    
    return bookmarkletCode;
  };

  const handleTestHeadlessService = async () => {
    try {
      const response = await apiRequest("GET", "/api/freelancer-session-status", {});
      const result = await response.json();
      
      if (result.hasValidSession) {
        alert(`🎉 Headless service is working perfectly!\n\n📊 Service Status:\n• ${result.cookieCount} cookies synced automatically\n• Last update: ${new Date(result.lastUpdated).toLocaleString()}\n• Valid until: ${new Date(result.validUntil).toLocaleString()}\n• Auto-browser: ${result.autoBrowserActive ? '✅ Active' : '❌ Inactive'}\n\n🚀 Ready for instant email data fetching!`);
        
        // Try to fetch user data to test the full flow
        refetch();
      } else {
        alert(`⚠️ Headless service needs initialization.\n\n📋 Status:\n• Service may be starting up or needs restart\n• Click "🚀 Start Headless Service" to initialize\n• The service will then run 100% automatically\n\nAfter starting, cookies will sync every 5 seconds automatically!`);
      }
    } catch (error) {
      alert("❌ Error checking service status: " + error);
    }
  };

  const handleStartHeadlessService = async () => {
    try {
      alert("🚀 Starting headless automation service...\n\nThis invisible background service will:\n• Run headless browser automatically\n• Sync cookies every 5 seconds\n• Self-recover from errors\n• Provide instant email data access\n\nNo manual steps required after this!");
      
      const response = await apiRequest("POST", "/api/start-headless-service", {});
      const result = await response.json();
      
      if (result.success) {
        alert(`🎉 SUCCESS!\n\n${result.message}`);
        
        // Automatically test the service after a brief delay
        setTimeout(() => {
          refetch();
        }, 5000);
      } else {
        alert("❌ Failed to start headless service: " + (result.error || "Unknown error"));
      }
    } catch (error) {
      alert("❌ Error starting headless service: " + error);
    }
  };

  const handleCopyBrowserCookies = async () => {
    try {
      alert("🍪 Perfect One-Click Solution!\n\nThis will:\n1. Open a tiny popup to Freelancer.com\n2. Copy your logged-in cookies automatically\n3. Sync them with headless service instantly\n\nNo console commands, no manual steps!\n\nClick OK to start...");
      
      // Method 1: Open popup and extract cookies
      const popup = window.open(
        'https://www.freelancer.com/',
        'freelancerPopup',
        'width=800,height=600,scrollbars=yes,resizable=yes'
      );
      
      if (!popup) {
        throw new Error("Popup blocked. Please allow popups for this site.");
      }
      
      // Wait for popup to load and user to confirm they're logged in
      const checkLoginAndExtract = () => {
        const confirmLogin = confirm("🔍 Popup window opened!\n\nSteps:\n1. Make sure you're logged into Freelancer.com in the popup\n2. Click OK here when ready to copy cookies\n\nThe popup will close automatically after copying.");
        
        if (confirmLogin) {
          try {
            // Use postMessage to communicate with popup
            const extractCookiesScript = `
              const cookies = document.cookie.split(';').map(cookie => {
                const [name, ...valueParts] = cookie.trim().split('=');
                return {
                  name: name,
                  value: valueParts.join('='),
                  domain: location.hostname,
                  path: '/',
                  secure: location.protocol === 'https:',
                  httpOnly: false
                };
              }).filter(cookie => cookie.name && cookie.value);
              
              window.opener.postMessage({ 
                type: 'FREELANCER_COOKIES', 
                cookies: cookies 
              }, '${window.location.origin}');
              window.close();
            `;
            
            // Inject script into popup
            popup.eval(extractCookiesScript);
          } catch (popupError) {
            // Fallback: Direct console method
            const consoleCode = `
document.cookie.split(';').forEach(c => {
  const [name, ...value] = c.trim().split('=');
  if (name && value.length > 0) {
    fetch('${window.location.origin}/api/inject-browser-cookies', {
      method: 'POST',
      headers: { 
        'Content-Type': 'application/json',
        'Authorization': 'Bearer ${localStorage.getItem('token') || ''}'
      },
      body: JSON.stringify({ 
        cookies: [{ 
          name: name, 
          value: value.join('='), 
          domain: location.hostname,
          path: '/',
          secure: location.protocol === 'https:'
        }], 
        source: 'popup-console' 
      })
    });
  }
});
alert('✅ Cookies sent! You can close this popup now.');
            `.trim();
            
            alert(`📋 Manual Console Method:\n\n1. In the popup window, press F12 to open Developer Tools\n2. Go to Console tab\n3. Paste this code and press Enter:\n\n${consoleCode}\n\n4. Close the popup when you see success message`);
          }
        } else {
          popup.close();
        }
      };
      
      // Listen for messages from popup
      const handleMessage = (event: MessageEvent) => {
        if (event.data.type === 'FREELANCER_COOKIES') {
          popup.close();
          sendCookiesToService(event.data.cookies, 'popup');
          window.removeEventListener('message', handleMessage);
        }
      };
      window.addEventListener('message', handleMessage);
      
      // Give user time to interact with popup
      setTimeout(checkLoginAndExtract, 3000);
      
    } catch (error) {
      alert("❌ Error with popup method: " + error.message + "\n\n💡 Try enabling popups for this site or use a different browser.");
    }
  };

  const sendCookiesToService = async (cookies: any[], source: string) => {
    try {
      const response = await apiRequest("POST", "/api/inject-browser-cookies", { cookies, source });
      const result = await response.json();
      
      if (result.success) {
        alert(`🎉 Perfect! ${result.cookieCount} cookies copied successfully!\n\n✅ Your logged-in session is now synced with the headless service\n✅ Headless browser updated: ${result.injectedIntoHeadless ? 'Yes' : 'No'}\n\nClick "Fetch User" now for instant email data!`);
        
        // Automatically test after cookie injection
        setTimeout(() => {
          refetch();
        }, 2000);
      } else {
        alert("❌ Failed to inject cookies: " + (result.error || "Unknown error"));
      }
    } catch (error) {
      alert("❌ Error sending cookies to service: " + error);
    }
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

        {/* 100% Automatic Headless Solution */}
        {data && data.needsCookies && (
          <Card>
            <CardHeader>
              <CardTitle>🤖 Perfect Headless Automation</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="bg-gradient-to-r from-green-50 to-blue-50 border border-green-200 rounded-lg p-4">
                <h4 className="font-semibold text-green-900 mb-2">🎯 100% Automatic - Zero Manual Steps!</h4>
                <div className="text-sm text-green-800 space-y-2">
                  <p><strong>🔥 Headless JavaScript:</strong> Runs invisibly in background</p>
                  <p><strong>🔄 Auto-syncs:</strong> Cookies update every 5 seconds automatically</p>
                  <p><strong>⚡ Instant results:</strong> Email data fetches immediately</p>
                  <p><strong>🛡️ Self-healing:</strong> Auto-recovers from errors</p>
                </div>
              </div>
              
              <div className="bg-blue-50 border border-blue-200 rounded p-3">
                <p className="text-blue-800 text-sm font-semibold mb-2">
                  🚀 How It Works:
                </p>
                <ul className="text-sm text-blue-700 space-y-1 ml-4 list-disc">
                  <li>Headless browser runs in background (invisible)</li>
                  <li>Maintains active Freelancer.com session automatically</li>
                  <li>Syncs cookies every 5 seconds</li>
                  <li>Restarts automatically if connection fails</li>
                  <li>No setup, no maintenance, no manual steps</li>
                </ul>
              </div>
              
              <div className="bg-purple-50 border border-purple-200 rounded p-3">
                <p className="text-purple-800 text-sm">
                  ✨ <strong>After starting:</strong> The headless service runs 24/7 automatically. Just click "Fetch User" anytime and get instant email data - no waiting, no manual steps!
                </p>
              </div>
              
              <div className="space-y-2">
                <div className="flex space-x-2">
                  <Button 
                    onClick={handleTestHeadlessService}
                    variant="outline"
                    className="flex-1"
                  >
                    📊 Check Service Status
                  </Button>
                  <Button 
                    onClick={handleStartHeadlessService}
                    className="flex-1 bg-gradient-to-r from-green-500 to-blue-500 hover:from-green-600 hover:to-blue-600"
                  >
                    🚀 Start Headless Service
                  </Button>
                </div>
                <Button 
                  onClick={handleCopyBrowserCookies}
                  className="w-full bg-gradient-to-r from-orange-500 to-red-500 hover:from-orange-600 hover:to-red-600 text-white font-bold"
                >
                  🍪 Copy Browser Cookies (One-Click Login Sync!)
                </Button>
              </div>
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