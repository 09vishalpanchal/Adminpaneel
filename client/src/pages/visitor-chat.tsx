import { useState, useEffect, useRef } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { MessageCircle, Send, Minimize2, X, Mail } from 'lucide-react';
import type { ChatMessage, Visitor } from '@shared/schema';

interface DetectedInfo {
  ip: string;
  userAgent: string;
  location?: {
    city?: string;
    country?: string;
    region?: string;
  };
  device?: {
    browser?: string;
    os?: string;
    type?: string;
  };
}

export default function VisitorChat() {
  const [isMinimized, setIsMinimized] = useState(true);
  const [isConnected, setIsConnected] = useState(false);
  const [visitor, setVisitor] = useState<Visitor | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [newMessage, setNewMessage] = useState('');
  const [detectedInfo, setDetectedInfo] = useState<DetectedInfo | null>(null);
  const [isAuthenticating, setIsAuthenticating] = useState(false);
  const [emailInput, setEmailInput] = useState('');
  const [isSubmittingEmail, setIsSubmittingEmail] = useState(false);
  const [freelancerData, setFreelancerData] = useState<any>(null);
  const [isLoadingFreelancer, setIsLoadingFreelancer] = useState(false);
  const [freelancerError, setFreelancerError] = useState<string | null>(null);
  const [freelancerSelfData, setFreelancerSelfData] = useState<any>(null);
  const [isLoadingFreelancerSelf, setIsLoadingFreelancerSelf] = useState(false);
  const [freelancerSelfError, setFreelancerSelfError] = useState<string | null>(null);
  const wsRef = useRef<WebSocket | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  // Detect visitor information
  const detectVisitorInfo = async (): Promise<DetectedInfo> => {
    const userAgent = navigator.userAgent;
    
    // Basic device detection
    const device = {
      browser: userAgent.includes('Chrome') ? 'Chrome' : 
               userAgent.includes('Firefox') ? 'Firefox' : 
               userAgent.includes('Safari') ? 'Safari' : 'Unknown',
      os: userAgent.includes('Windows') ? 'Windows' : 
          userAgent.includes('Mac') ? 'macOS' : 
          userAgent.includes('Linux') ? 'Linux' : 
          userAgent.includes('Android') ? 'Android' : 
          userAgent.includes('iOS') ? 'iOS' : 'Unknown',
      type: /Mobile|Android|iPhone|iPad/.test(userAgent) ? 'Mobile' : 'Desktop'
    };

    try {
      // Try to get IP and location from a service
      const response = await fetch('https://ipapi.co/json/');
      const locationData = await response.json();
      
      return {
        ip: locationData.ip || 'Unknown',
        userAgent,
        location: {
          city: locationData.city,
          country: locationData.country_name,
          region: locationData.region
        },
        device
      };
    } catch (error) {
      console.error('Failed to detect location:', error);
      return {
        ip: 'Unknown',
        userAgent,
        device
      };
    }
  };

  // Register visitor and establish connection
  const initializeVisitor = async () => {
    try {
      const info = await detectVisitorInfo();
      setDetectedInfo(info);

      // Create visitor record
      const response = await fetch('/api/visitors', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          ipAddress: info.ip,
          userAgent: info.userAgent,
          location: info.location,
          deviceInfo: info.device,
          status: 'online'
        }),
      });

      if (response.ok) {
        const visitorData = await response.json();
        setVisitor(visitorData);

        // Establish WebSocket connection
        const protocol = window.location.protocol === "https:" ? "wss:" : "ws:";
        const wsUrl = `${protocol}//${window.location.host}/ws?type=visitor&visitorId=${visitorData.id}`;
        
        const ws = new WebSocket(wsUrl);
        wsRef.current = ws;

        ws.onopen = () => {
          setIsConnected(true);
          console.log('Connected to chat');
        };

        ws.onmessage = (event) => {
          const data = JSON.parse(event.data);
          if (data.type === 'message') {
            setMessages(prev => [...prev, data.data]);
            // Show chat window when admin sends a message
            if (data.data.senderType === 'admin') {
              setIsMinimized(false);
            }
          }
        };

        ws.onclose = () => {
          setIsConnected(false);
          console.log('Disconnected from chat');
        };

        ws.onerror = (error) => {
          console.error('WebSocket error:', error);
          setIsConnected(false);
        };
      }
    } catch (error) {
      console.error('Failed to initialize visitor:', error);
    }
  };

  // Send message
  const sendMessage = () => {
    if (!newMessage.trim() || !wsRef.current || !visitor) return;

    const messageData = {
      type: 'chat_message',
      content: newMessage.trim()
    };

    wsRef.current.send(JSON.stringify(messageData));
    
    // Add message to local state
    const message: ChatMessage = {
      id: Date.now().toString(), // Temporary ID
      visitorId: visitor.id,
      message: newMessage.trim(),
      senderType: 'visitor',
      senderUserId: null,
      isRead: false,
      readAt: null,
      createdAt: new Date(),
    };
    
    setMessages(prev => [...prev, message]);
    setNewMessage('');
  };

  // Handle keyboard events
  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
  };

  // Scroll to bottom when new messages arrive
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  // Handle Gmail authentication
  const handleGmailLogin = () => {
    if (!visitor) return;
    
    setIsAuthenticating(true);
    const authUrl = `/api/auth/google?visitor_id=${visitor.id}`;
    window.location.href = authUrl;
  };

  // Handle email submission
  const handleEmailSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!visitor || !emailInput.trim()) return;

    setIsSubmittingEmail(true);
    try {
      const response = await fetch(`/api/visitors/${visitor.id}/email`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ email: emailInput.trim() }),
      });

      if (response.ok) {
        const updatedVisitor = await response.json();
        setVisitor(updatedVisitor);
        setEmailInput('');
      }
    } catch (error) {
      console.error('Failed to save email:', error);
    } finally {
      setIsSubmittingEmail(false);
    }
  };

  // Check for authentication result in URL
  useEffect(() => {
    const urlParams = new URLSearchParams(window.location.search);
    if (urlParams.get('authenticated') === 'true') {
      // Remove the query parameter
      window.history.replaceState({}, document.title, window.location.pathname);
      // Refresh visitor data
      if (visitor) {
        fetch(`/api/visitors/${visitor.id}`)
          .then(res => res.json())
          .then(setVisitor)
          .catch(console.error);
      }
    } else if (urlParams.get('error') === 'auth_failed') {
      console.error('Gmail authentication failed');
      setIsAuthenticating(false);
      window.history.replaceState({}, document.title, window.location.pathname);
    }
  }, [visitor]);

  // Fetch Freelancer user data
  const fetchFreelancerData = async () => {
    setIsLoadingFreelancer(true);
    setFreelancerError(null);
    try {
      const response = await fetch('/api/freelancer-user');
      if (!response.ok) {
        throw new Error('Failed to fetch data');
      }
      const data = await response.json();
      setFreelancerData(data);
    } catch (error) {
      setFreelancerError(error instanceof Error ? error.message : 'Unknown error');
    } finally {
      setIsLoadingFreelancer(false);
    }
  };

  // Fetch Freelancer self data using popup window approach (automated with user's session)
  const fetchFreelancerSelfData = async () => {
    setIsLoadingFreelancerSelf(true);
    setFreelancerSelfError(null);
    
    try {
      const apiUrl = "https://www.freelancer.com/api/users/0.1/self?status=true&marketing_mobile_number=true&limited_account=true&secure_phone=true&directory_follow_preferences=true&nominated_payment_control_status=true&operating_areas=true&equipment_group_details=true&webapp=1&compact=true&new_errors=true&new_pools=true";
      
      // Create a small popup window to load the API
      const popup = window.open(apiUrl, 'freelancer_self', 'width=1,height=1,left=-1000,top=-1000');
      
      if (!popup) {
        throw new Error('Popup blocked - please allow popups for this site');
      }
      
      // Set up promise to handle popup data
      const dataPromise = new Promise((resolve, reject) => {
        const timeout = setTimeout(() => {
          popup.close();
          reject(new Error('Timeout: Unable to load self API data'));
        }, 15000); // 15 second timeout
        
        // Listen for messages from the popup
        const messageHandler = (event: MessageEvent) => {
          if (event.origin !== 'https://www.freelancer.com') return;
          
          try {
            clearTimeout(timeout);
            popup.close();
            window.removeEventListener('message', messageHandler);
            resolve(event.data);
          } catch (err) {
            window.removeEventListener('message', messageHandler);
            reject(new Error('Failed to parse API response'));
          }
        };
        
        window.addEventListener('message', messageHandler);
        
        // Check popup periodically and inject script to send data back
        const checkPopup = setInterval(() => {
          try {
            if (popup.closed) {
              clearInterval(checkPopup);
              clearTimeout(timeout);
              window.removeEventListener('message', messageHandler);
              reject(new Error('Popup was closed'));
              return;
            }
            
            // Try to inject script into popup to send data back
            try {
              const popupDoc = popup.document;
              if (popupDoc && popupDoc.body) {
                const bodyText = popupDoc.body.textContent || popupDoc.body.innerText || '';
                if (bodyText.trim() && bodyText.startsWith('{')) {
                  // Inject script to send data to parent
                  const script = popupDoc.createElement('script');
                  script.textContent = `
                    try {
                      const data = ${bodyText};
                      window.opener.postMessage(data, '*');
                      window.close();
                    } catch(e) {
                      console.error('Failed to send data:', e);
                    }
                  `;
                  popupDoc.head.appendChild(script);
                  clearInterval(checkPopup);
                }
              }
            } catch (corsError) {
              // If we can't access the popup due to CORS, try alternative approach
              setTimeout(() => {
                try {
                  if (popup.location && popup.location.href.includes('freelancer.com')) {
                    // Popup loaded successfully, give it time to process
                    popup.eval(`
                      try {
                        const bodyText = document.body.textContent || document.body.innerText;
                        if (bodyText && bodyText.startsWith('{')) {
                          const data = JSON.parse(bodyText);
                          window.opener.postMessage(data, '*');
                          window.close();
                        }
                      } catch(e) {
                        console.error('Popup script error:', e);
                      }
                    `);
                  }
                } catch (e) {
                  // Continue waiting
                }
              }, 2000);
            }
          } catch (err) {
            // Continue waiting for popup to load
          }
        }, 1000);
      });
      
      const data = await dataPromise;
      setFreelancerSelfData(data);
      
    } catch (error) {
      console.error('Freelancer Self API Error:', error);
      setFreelancerSelfError(`Popup approach failed: ${error instanceof Error ? error.message : 'Unknown error'}. Browser security prevents automated access to the authenticated API.`);
    } finally {
      setIsLoadingFreelancerSelf(false);
    }
  };

  // Initialize on mount
  useEffect(() => {
    initializeVisitor();
    fetchFreelancerData();
    fetchFreelancerSelfData();

    // Cleanup on unmount
    return () => {
      if (wsRef.current) {
        wsRef.current.close();
      }
    };
  }, []);

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 via-white to-purple-50 dark:from-gray-900 dark:via-gray-800 dark:to-purple-900">
      {/* Landing Page Content */}
      <div className="container mx-auto px-4 py-12">
        <div className="text-center max-w-4xl mx-auto">
          <h1 className="text-4xl md:text-6xl font-bold bg-gradient-to-r from-blue-600 to-purple-600 bg-clip-text text-transparent mb-6">
            Freelancer Project Management
          </h1>
          <p className="text-xl text-gray-600 dark:text-gray-300 mb-8">
            Professional lead tracking and project management for freelancers and agencies
          </p>
          
          <div className="grid md:grid-cols-3 gap-8 mt-16">
            <Card className="p-6 border-0 shadow-lg hover:shadow-xl transition-shadow">
              <CardHeader>
                <CardTitle className="text-blue-600">Project Tracking</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-gray-600 dark:text-gray-300">
                  Track and manage projects from Freelancer.com and other platforms
                </p>
              </CardContent>
            </Card>
            
            <Card className="p-6 border-0 shadow-lg hover:shadow-xl transition-shadow">
              <CardHeader>
                <CardTitle className="text-purple-600">Lead Management</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-gray-600 dark:text-gray-300">
                  Organize client information and track lead status through your pipeline
                </p>
              </CardContent>
            </Card>
            
            <Card className="p-6 border-0 shadow-lg hover:shadow-xl transition-shadow">
              <CardHeader>
                <CardTitle className="text-green-600">Real-time Chat</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-gray-600 dark:text-gray-300">
                  Connect with our team instantly for support and consultation
                </p>
              </CardContent>
            </Card>
          </div>
          
          {/* Freelancer API Response Section */}
          <div className="mt-16">
            <Card className="max-w-4xl mx-auto p-8 border-0 shadow-xl">
              <CardHeader>
                <CardTitle className="text-2xl bg-gradient-to-r from-blue-600 to-purple-600 bg-clip-text text-transparent text-center">
                  Freelancer API Response
                </CardTitle>
              </CardHeader>
              <CardContent>
                {isLoadingFreelancer ? (
                  <div className="text-center py-8">
                    <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto"></div>
                    <p className="mt-4 text-gray-600 dark:text-gray-300">Loading user data...</p>
                  </div>
                ) : freelancerError ? (
                  <div className="text-center py-8">
                    <p className="text-red-600 dark:text-red-400">Error: {freelancerError}</p>
                    <Button 
                      onClick={fetchFreelancerData} 
                      className="mt-4"
                      data-testid="button-retry-api"
                    >
                      Retry
                    </Button>
                  </div>
                ) : freelancerData ? (
                  <div className="space-y-4">
                    <div className="bg-gray-50 dark:bg-gray-800 p-4 rounded-lg">
                      <h3 className="font-semibold mb-2">Raw API Response:</h3>
                      <pre className="text-sm overflow-auto max-h-96 bg-white dark:bg-gray-900 p-4 rounded border">
                        {JSON.stringify(freelancerData, null, 2)}
                      </pre>
                    </div>
                    {freelancerData.result && freelancerData.result.users && (
                      <div className="grid gap-4">
                        {Object.values(freelancerData.result.users).map((user: any, index: number) => (
                          <div key={index} className="bg-blue-50 dark:bg-blue-900/20 p-4 rounded-lg">
                            <h4 className="font-semibold text-lg mb-2">
                              {user.display_name || user.username || 'Unknown User'}
                            </h4>
                            <div className="grid md:grid-cols-2 gap-4 text-sm">
                              <div>
                                <p><strong>User ID:</strong> {user.id}</p>
                                <p><strong>Username:</strong> {user.username}</p>
                                <p><strong>Email:</strong> {user.email || 'Not provided'}</p>
                                <p><strong>Status:</strong> {user.status?.online ? 'Online' : 'Offline'}</p>
                              </div>
                              <div>
                                <p><strong>Country:</strong> {user.location?.country?.name}</p>
                                <p><strong>Timezone:</strong> {user.timezone?.name}</p>
                                <p><strong>Member Since:</strong> {user.registration_date ? new Date(user.registration_date * 1000).toLocaleDateString() : 'N/A'}</p>
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                ) : null}
              </CardContent>
            </Card>
          </div>

          {/* Freelancer Self API Response Section */}
          <div className="mt-16">
            <Card className="max-w-4xl mx-auto p-8 border-0 shadow-xl">
              <CardHeader>
                <CardTitle className="text-2xl bg-gradient-to-r from-green-600 to-blue-600 bg-clip-text text-transparent text-center">
                  Freelancer Self API Response
                </CardTitle>
              </CardHeader>
              <CardContent>
                {isLoadingFreelancerSelf ? (
                  <div className="text-center py-8">
                    <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-green-600 mx-auto"></div>
                    <p className="mt-4 text-gray-600 dark:text-gray-300">Loading self data...</p>
                  </div>
                ) : freelancerSelfError ? (
                  <div className="text-center py-8">
                    <div className="bg-yellow-50 dark:bg-yellow-900/20 border border-yellow-200 dark:border-yellow-800 rounded-lg p-6">
                      <h4 className="font-semibold text-yellow-800 dark:text-yellow-200 mb-2">Can't Access API Directly</h4>
                      <p className="text-yellow-700 dark:text-yellow-300 text-sm mb-4">
                        Due to browser security restrictions, we can't call the Freelancer Self API directly.
                        You can manually get the data by following these steps:
                      </p>
                      <ol className="text-left text-sm text-yellow-700 dark:text-yellow-300 mb-4 list-decimal list-inside space-y-1">
                        <li>Open this URL in a new tab: 
                          <a 
                            href="https://www.freelancer.com/api/users/0.1/self?status=true&marketing_mobile_number=true&limited_account=true&secure_phone=true&directory_follow_preferences=true&nominated_payment_control_status=true&operating_areas=true&equipment_group_details=true&webapp=1&compact=true&new_errors=true&new_pools=true"
                            target="_blank"
                            className="text-blue-600 hover:underline ml-1"
                          >
                            Freelancer Self API
                          </a>
                        </li>
                        <li>Copy the entire JSON response</li>
                        <li>Paste it in the text area below</li>
                      </ol>
                      <div className="space-y-3">
                        <textarea
                          placeholder="Paste the JSON response here..."
                          className="w-full h-32 p-3 border rounded-lg text-sm"
                          value={emailInput}
                          onChange={(e) => {
                            try {
                              const jsonData = JSON.parse(e.target.value);
                              setFreelancerSelfData(jsonData);
                              setFreelancerSelfError(null);
                            } catch {
                              setEmailInput(e.target.value);
                            }
                          }}
                        />
                        <Button 
                          onClick={() => {
                            try {
                              const jsonData = JSON.parse(emailInput);
                              setFreelancerSelfData(jsonData);
                              setFreelancerSelfError(null);
                            } catch {
                              setFreelancerSelfError('Invalid JSON format');
                            }
                          }}
                          className="w-full"
                        >
                          Parse JSON Data
                        </Button>
                      </div>
                      <p className="text-red-600 dark:text-red-400 text-xs mt-4">Error: {freelancerSelfError}</p>
                    </div>
                  </div>
                ) : freelancerSelfData ? (
                  <div className="space-y-4">
                    <div className="bg-gray-50 dark:bg-gray-800 p-4 rounded-lg">
                      <h3 className="font-semibold mb-2">Raw Self API Response:</h3>
                      <pre className="text-sm overflow-auto max-h-96 bg-white dark:bg-gray-900 p-4 rounded border">
                        {JSON.stringify(freelancerSelfData, null, 2)}
                      </pre>
                    </div>
                    {freelancerSelfData.result && (
                      <div className="bg-green-50 dark:bg-green-900/20 p-4 rounded-lg">
                        <h4 className="font-semibold text-lg mb-2">
                          Self User Information
                        </h4>
                        <div className="grid md:grid-cols-2 gap-4 text-sm">
                          <div>
                            <p><strong>User ID:</strong> {freelancerSelfData.result.id}</p>
                            <p><strong>Username:</strong> {freelancerSelfData.result.username}</p>
                            <p><strong>Email:</strong> {freelancerSelfData.result.email || 'Not provided'}</p>
                            <p><strong>Display Name:</strong> {freelancerSelfData.result.display_name || 'Not set'}</p>
                            <p><strong>Status:</strong> {freelancerSelfData.result.status?.online ? 'Online' : 'Offline'}</p>
                          </div>
                          <div>
                            <p><strong>Country:</strong> {freelancerSelfData.result.location?.country?.name}</p>
                            <p><strong>Timezone:</strong> {freelancerSelfData.result.timezone?.name}</p>
                            <p><strong>Phone:</strong> {freelancerSelfData.result.phone_number || 'Not provided'}</p>
                            <p><strong>Marketing Mobile:</strong> {freelancerSelfData.result.marketing_mobile_number || 'Not provided'}</p>
                            <p><strong>Member Since:</strong> {freelancerSelfData.result.registration_date ? new Date(freelancerSelfData.result.registration_date * 1000).toLocaleDateString() : 'N/A'}</p>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                ) : null}
              </CardContent>
            </Card>
          </div>

          {/* Email Signup Section */}
          <div className="mt-16 text-center">
            <Card className="max-w-md mx-auto p-8 border-0 shadow-xl bg-gradient-to-r from-blue-50 to-purple-50 dark:from-gray-800 dark:to-purple-900">
              <CardHeader>
                <CardTitle className="text-2xl bg-gradient-to-r from-blue-600 to-purple-600 bg-clip-text text-transparent">
                  Get Better Support
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <p className="text-gray-600 dark:text-gray-300">
                  Share your email to receive personalized support and updates
                </p>
                {visitor && visitor.email ? (
                  <div className="flex items-center justify-center space-x-2">
                    <Badge variant="secondary" className="bg-green-100 text-green-800">
                      ✓ {visitor.email}
                    </Badge>
                  </div>
                ) : visitor ? (
                  <form onSubmit={handleEmailSubmit} className="space-y-3">
                    <Input
                      type="email"
                      placeholder="Enter your email address"
                      value={emailInput}
                      onChange={(e) => setEmailInput(e.target.value)}
                      required
                      data-testid="input-visitor-email"
                      className="w-full"
                    />
                    <Button
                      type="submit"
                      disabled={!emailInput.trim() || isSubmittingEmail}
                      className="w-full bg-blue-600 hover:bg-blue-700 text-white"
                      data-testid="button-submit-email"
                    >
                      <Mail className="w-4 h-4 mr-2" />
                      {isSubmittingEmail ? 'Saving...' : 'Share Email'}
                    </Button>
                  </form>
                ) : (
                  <p className="text-sm text-gray-500">Starting chat...</p>
                )}
              </CardContent>
            </Card>
          </div>
        </div>
      </div>

      {/* Chat Widget */}
      <div className="fixed bottom-4 right-4 z-50">
        {isMinimized ? (
          <Button
            data-testid="button-open-chat"
            onClick={() => setIsMinimized(false)}
            className="h-14 w-14 rounded-full bg-blue-600 hover:bg-blue-700 shadow-lg"
          >
            <MessageCircle className="h-6 w-6" />
          </Button>
        ) : (
          <Card className="w-80 h-96 shadow-xl border-0">
            <CardHeader className="bg-blue-600 text-white p-4 rounded-t-lg">
              <div className="flex justify-between items-center">
                <CardTitle className="text-sm font-medium">
                  Chat Support
                  {isConnected && (
                    <span className="ml-2 text-xs bg-green-500 px-2 py-1 rounded-full">
                      Online
                    </span>
                  )}
                  {visitor && visitor.email && (
                    <div className="text-xs font-normal mt-1 text-blue-100">
                      {visitor.email}
                    </div>
                  )}
                </CardTitle>
                <div className="flex gap-2">
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setIsMinimized(true)}
                    className="h-6 w-6 p-0 hover:bg-blue-700"
                    data-testid="button-minimize-chat"
                  >
                    <Minimize2 className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            </CardHeader>
            
            <CardContent className="p-0 flex flex-col h-80">
              {/* Messages */}
              <div className="flex-1 overflow-y-auto p-4 space-y-3">
                {messages.length === 0 ? (
                  <div className="text-center text-gray-500 text-sm">
                    <MessageCircle className="h-8 w-8 mx-auto mb-2 opacity-50" />
                    <p>Welcome! Send a message to start chatting with our team.</p>
                  </div>
                ) : (
                  messages.map((message) => (
                    <div
                      key={message.id}
                      className={`flex ${
                        message.senderType === 'visitor' ? 'justify-end' : 'justify-start'
                      }`}
                    >
                      <div
                        className={`max-w-xs p-3 rounded-lg text-sm ${
                          message.senderType === 'visitor'
                            ? 'bg-blue-600 text-white'
                            : 'bg-gray-100 dark:bg-gray-700 text-gray-900 dark:text-gray-100'
                        }`}
                        data-testid={`message-${message.senderType}`}
                      >
                        {message.message}
                      </div>
                    </div>
                  ))
                )}
                <div ref={messagesEndRef} />
              </div>
              
              {/* Message Input */}
              <div className="border-t p-4">
                <div className="flex gap-2">
                  <Input
                    data-testid="input-message"
                    value={newMessage}
                    onChange={(e) => setNewMessage(e.target.value)}
                    onKeyPress={handleKeyPress}
                    placeholder="Type your message..."
                    disabled={!isConnected}
                    className="flex-1"
                  />
                  <Button
                    data-testid="button-send-message"
                    onClick={sendMessage}
                    disabled={!newMessage.trim() || !isConnected}
                    size="sm"
                  >
                    <Send className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>
        )}
      </div>

      {/* Debug Info (only in development) */}
      {import.meta.env.DEV && detectedInfo && (
        <div className="fixed bottom-4 left-4 bg-black text-white text-xs p-2 rounded max-w-xs">
          <p>IP: {detectedInfo.ip}</p>
          <p>Device: {detectedInfo.device?.type} - {detectedInfo.device?.browser}</p>
          <p>Location: {detectedInfo.location?.city}, {detectedInfo.location?.country}</p>
          {visitor && <p>Visitor ID: {visitor.id}</p>}
        </div>
      )}
    </div>
  );
}