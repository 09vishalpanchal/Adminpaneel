import { useState, useEffect, useRef } from 'react';
import { useQuery, useMutation } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import { AdminLayout } from '@/components/admin-layout';
import { MessageCircle, Send, Users, Globe, Smartphone, Monitor, X, Mail } from 'lucide-react';
import { apiRequest, queryClient } from '@/lib/queryClient';
import { useToast } from '@/hooks/use-toast';
import { useAuth } from '@/hooks/use-auth';
import type { Visitor, ChatMessage } from '@shared/schema';

interface VisitorWithLastMessage extends Visitor {
  lastMessage?: string;
  unreadCount?: number;
}

export default function VisitorsPage() {
  const { user } = useAuth();
  const { toast } = useToast();
  const [selectedVisitor, setSelectedVisitor] = useState<VisitorWithLastMessage | null>(null);
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
  const [newMessage, setNewMessage] = useState('');
  const [isConnected, setIsConnected] = useState(false);
  const wsRef = useRef<WebSocket | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  // Fetch visitors
  const { data: visitors = [], isLoading } = useQuery({
    queryKey: ['/api/visitors'],
    queryFn: async () => {
      const response = await apiRequest('GET', '/api/visitors');
      return response.json();
    },
    refetchInterval: 5000, // Refresh every 5 seconds
  });

  // Fetch chat messages for selected visitor
  const { data: messages = [] } = useQuery({
    queryKey: ['/api/visitors', selectedVisitor?.id, 'messages'],
    queryFn: async () => {
      if (!selectedVisitor) return [];
      const response = await apiRequest('GET', `/api/visitors/${selectedVisitor.id}/messages`);
      return response.json();
    },
    enabled: !!selectedVisitor,
    refetchInterval: 2000, // Refresh every 2 seconds
  });

  // Send message mutation
  const sendMessageMutation = useMutation({
    mutationFn: async ({ visitorId, message }: { visitorId: string; message: string }) => {
      const response = await apiRequest('POST', `/api/visitors/${visitorId}/messages`, { message });
      return response.json();
    },
    onSuccess: () => {
      setNewMessage('');
      queryClient.invalidateQueries({ queryKey: ['/api/visitors'] });
      queryClient.invalidateQueries({ queryKey: ['/api/visitors', selectedVisitor?.id, 'messages'] });
    },
    onError: () => {
      toast({ title: "Failed to send message", variant: "destructive" });
    },
  });

  // WebSocket connection for real-time updates
  useEffect(() => {
    if (!user) return;

    const protocol = window.location.protocol === "https:" ? "wss:" : "ws:";
    const token = localStorage.getItem('auth_token');
    if (!token) return;
    const wsUrl = `${protocol}//${window.location.host}/ws?type=admin&token=${token}`;
    
    const ws = new WebSocket(wsUrl);
    wsRef.current = ws;

    ws.onopen = () => {
      setIsConnected(true);
      console.log('Admin connected to WebSocket');
    };

    ws.onmessage = (event) => {
      const data = JSON.parse(event.data);
      
      if (data.type === 'visitor_connected') {
        toast({ 
          title: "🟢 New visitor connected", 
          description: `Visitor from ${data.data.visitorId}` 
        });
        queryClient.invalidateQueries({ queryKey: ['/api/visitors'] });
      } else if (data.type === 'visitor_disconnected') {
        toast({ 
          title: "🔴 Visitor disconnected", 
          description: `Visitor ${data.data.visitorId} went offline` 
        });
        queryClient.invalidateQueries({ queryKey: ['/api/visitors'] });
      } else if (data.type === 'new_message') {
        const visitorId = data.data?.visitorId;
        if (visitorId) {
          toast({ 
            title: "💬 New message received", 
            description: `Message from visitor ${visitorId}` 
          });
          queryClient.invalidateQueries({ queryKey: ['/api/visitors'] });
          if (selectedVisitor?.id === visitorId) {
            queryClient.invalidateQueries({ queryKey: ['/api/visitors', visitorId, 'messages'] });
          }
        }
      }
    };

    ws.onclose = () => {
      setIsConnected(false);
      console.log('Admin disconnected from WebSocket');
    };

    ws.onerror = (error) => {
      console.error('WebSocket error:', error);
      setIsConnected(false);
    };

    return () => {
      if (ws) {
        ws.close();
      }
    };
  }, [user, selectedVisitor?.id, toast]);

  // Update chat messages when data changes
  useEffect(() => {
    setChatMessages(messages);
  }, [messages]);

  // Scroll to bottom when new messages arrive
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [chatMessages]);

  // Send message
  const handleSendMessage = () => {
    if (!newMessage.trim() || !selectedVisitor) return;
    sendMessageMutation.mutate({ 
      visitorId: selectedVisitor.id, 
      message: newMessage.trim() 
    });
  };

  // Handle keyboard events
  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSendMessage();
    }
  };

  // Get status badge color
  const getStatusColor = (status: string) => {
    return status === 'online' ? 'bg-green-500' : 'bg-gray-500';
  };

  // Format device info
  const formatDeviceInfo = (deviceInfo: any) => {
    if (!deviceInfo) return 'Unknown Device';
    const { type, browser, os } = deviceInfo;
    return `${type} - ${browser} on ${os}`;
  };

  // Format location
  const formatLocation = (location: any) => {
    if (!location) return 'Unknown Location';
    const { city, country } = location;
    return `${city || 'Unknown'}, ${country || 'Unknown'}`;
  };

  if (isLoading) {
    return (
      <AdminLayout>
        <div className="flex justify-center items-center h-48">
          <div className="text-lg">Loading visitors...</div>
        </div>
      </AdminLayout>
    );
  }

  return (
    <AdminLayout>
      <div className="space-y-6">
        <div className="flex justify-between items-center">
          <h1 className="text-3xl font-bold">Live Visitors</h1>
          <div className="flex items-center gap-2">
            <Badge variant={isConnected ? "default" : "secondary"}>
              {isConnected ? "🟢 Connected" : "🔴 Disconnected"}
            </Badge>
            <Badge variant="outline">
              <Users className="w-4 h-4 mr-1" />
              {visitors.filter((v: Visitor) => v.status === 'online').length} Online
            </Badge>
          </div>
        </div>

        <div className="grid lg:grid-cols-3 gap-6 h-[calc(100vh-12rem)]">
          {/* Visitors List */}
          <Card className="lg:col-span-1">
            <CardHeader>
              <CardTitle>Active Visitors</CardTitle>
            </CardHeader>
            <CardContent className="p-0">
              <ScrollArea className="h-full">
                {visitors.length === 0 ? (
                  <div className="text-center text-gray-500 p-6">
                    <Users className="h-12 w-12 mx-auto mb-4 opacity-50" />
                    <p>No visitors connected</p>
                  </div>
                ) : (
                  <div className="space-y-2 p-4">
                    {visitors.map((visitor: VisitorWithLastMessage) => (
                      <div
                        key={visitor.id}
                        onClick={() => setSelectedVisitor(visitor)}
                        className={`p-4 rounded-lg border cursor-pointer transition-colors ${
                          selectedVisitor?.id === visitor.id
                            ? 'bg-blue-50 dark:bg-blue-900/20 border-blue-200 dark:border-blue-800'
                            : 'hover:bg-gray-50 dark:hover:bg-gray-800'
                        }`}
                        data-testid={`visitor-card-${visitor.id}`}
                      >
                        <div className="flex justify-between items-start mb-2">
                          <div className="flex items-center gap-2">
                            <div className={`w-3 h-3 rounded-full ${getStatusColor(visitor.status || 'offline')}`} />
                            <span className="font-medium text-sm">
                              {visitor.location ? formatLocation(visitor.location) : 'Unknown Location'}
                            </span>
                          </div>
                          {visitor.hasUnreadMessages && (
                            <Badge variant="destructive" className="text-xs">New</Badge>
                          )}
                        </div>
                        
                        <div className="space-y-1 text-xs text-gray-600 dark:text-gray-400">
                          {(visitor as any).email && (
                            <div className="flex items-center gap-1">
                              <Mail className="w-3 h-3" />
                              <span className="font-medium text-blue-600 dark:text-blue-400">{(visitor as any).email}</span>
                            </div>
                          )}
                          <div className="flex items-center gap-1">
                            <Globe className="w-3 h-3" />
                            <span>{visitor.ipAddress}</span>
                          </div>
                          <div className="flex items-center gap-1">
                            {(visitor.deviceInfo as any)?.type === 'Mobile' ? (
                              <Smartphone className="w-3 h-3" />
                            ) : (
                              <Monitor className="w-3 h-3" />
                            )}
                            <span>{formatDeviceInfo(visitor.deviceInfo)}</span>
                          </div>
                        </div>
                        
                        <div className="text-xs text-gray-500 mt-2">
                          Last seen: {new Date(visitor.lastSeen!).toLocaleTimeString()}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </ScrollArea>
            </CardContent>
          </Card>

          {/* Chat Window */}
          <Card className="lg:col-span-2">
            {selectedVisitor ? (
              <>
                <CardHeader className="border-b">
                  <div className="flex justify-between items-center">
                    <div>
                      <CardTitle className="text-lg">
                        Chat with {formatLocation(selectedVisitor.location)}
                      </CardTitle>
                      <div className="space-y-1">
                        {(selectedVisitor as any).email && (
                          <div className="flex items-center gap-2 text-sm text-blue-600 dark:text-blue-400">
                            <Mail className="w-4 h-4" />
                            <span className="font-medium">{(selectedVisitor as any).email}</span>
                            {(selectedVisitor as any).isAuthenticated && (
                              <Badge variant="secondary" className="text-xs bg-green-100 text-green-800">
                                Verified
                              </Badge>
                            )}
                          </div>
                        )}
                        <p className="text-sm text-gray-500">
                          {formatDeviceInfo(selectedVisitor.deviceInfo)} • {selectedVisitor.ipAddress}
                        </p>
                      </div>
                    </div>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => setSelectedVisitor(null)}
                      data-testid="button-close-chat"
                    >
                      <X className="h-4 w-4" />
                    </Button>
                  </div>
                </CardHeader>
                
                <CardContent className="p-0 flex flex-col h-96">
                  {/* Messages */}
                  <ScrollArea className="flex-1 p-4">
                    <div className="space-y-4">
                      {chatMessages.length === 0 ? (
                        <div className="text-center text-gray-500">
                          <MessageCircle className="h-8 w-8 mx-auto mb-2 opacity-50" />
                          <p>No messages yet. Start the conversation!</p>
                        </div>
                      ) : (
                        chatMessages.map((message) => (
                          <div
                            key={message.id}
                            className={`flex ${
                              message.senderType === 'admin' ? 'justify-end' : 'justify-start'
                            }`}
                          >
                            <div
                              className={`max-w-xs p-3 rounded-lg ${
                                message.senderType === 'admin'
                                  ? 'bg-blue-600 text-white'
                                  : 'bg-gray-100 dark:bg-gray-700 text-gray-900 dark:text-gray-100'
                              }`}
                              data-testid={`message-${message.senderType}`}
                            >
                              <p className="text-sm">{message.message}</p>
                              <p className="text-xs opacity-70 mt-1">
                                {new Date(message.createdAt!).toLocaleTimeString()}
                              </p>
                            </div>
                          </div>
                        ))
                      )}
                      <div ref={messagesEndRef} />
                    </div>
                  </ScrollArea>
                  
                  {/* Message Input */}
                  <div className="border-t p-4">
                    <div className="flex gap-2">
                      <Input
                        data-testid="input-admin-message"
                        value={newMessage}
                        onChange={(e) => setNewMessage(e.target.value)}
                        onKeyPress={handleKeyPress}
                        placeholder="Type your message..."
                        disabled={sendMessageMutation.isPending}
                        className="flex-1"
                      />
                      <Button
                        data-testid="button-send-admin-message"
                        onClick={handleSendMessage}
                        disabled={!newMessage.trim() || sendMessageMutation.isPending}
                        size="sm"
                      >
                        <Send className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                </CardContent>
              </>
            ) : (
              <CardContent className="flex items-center justify-center h-full">
                <div className="text-center text-gray-500">
                  <MessageCircle className="h-12 w-12 mx-auto mb-4 opacity-50" />
                  <p>Select a visitor to start chatting</p>
                </div>
              </CardContent>
            )}
          </Card>
        </div>
      </div>
    </AdminLayout>
  );
}