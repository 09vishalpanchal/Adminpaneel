import { type User, type InsertUser, type Session, type Project, type InsertProject, type FlClient, type MyLead, type InsertMyLead, type Visitor, type InsertVisitor, type ChatMessage, type InsertChatMessage } from "@shared/schema";
import { randomUUID } from "crypto";
import bcrypt from "bcrypt";

export interface IStorage {
  getUser(id: string): Promise<User | undefined>;
  getUserByUsername(username: string): Promise<User | undefined>;
  createUser(user: InsertUser): Promise<User>;
  updateUserPassword(userId: string, hashedPassword: string): Promise<void>;
  createSession(userId: string, token: string, expiresAt: Date): Promise<Session>;
  getSessionByToken(token: string): Promise<Session | undefined>;
  deleteSession(token: string): Promise<void>;
  deleteExpiredSessions(): Promise<void>;
  saveProject(project: InsertProject, userId: string): Promise<Project>;
  getSavedProjects(userId: string): Promise<Project[]>;
  isProjectSaved(freelancerId: number, userId: string): Promise<boolean>;
  deleteProject(id: string, userId: string): Promise<void>;
  createLead(leadData: any, userId: string): Promise<Project>;
  updateProject(id: string, updates: Partial<Project>, userId: string): Promise<Project | null>;
  saveFlClients(usernames: string[], userId: string): Promise<FlClient[]>;
  getFlClients(userId: string): Promise<FlClient[]>;
  deleteFlClients(userId: string): Promise<void>;
  // My Leads CRUD operations
  createMyLead(leadData: InsertMyLead, userId: string): Promise<MyLead>;
  getMyLeads(userId: string, filters?: { 
    search?: string; 
    status?: string; 
    source?: string; 
    socialMedia?: string; 
    additionalInfo?: string; 
  }, page?: number, limit?: number): Promise<{ leads: MyLead[]; total: number; page: number; totalPages: number; }>;
  getMyLead(id: string, userId: string): Promise<MyLead | undefined>;
  updateMyLead(id: string, updates: Partial<MyLead>, userId: string): Promise<MyLead | null>;
  deleteMyLead(id: string, userId: string): Promise<void>;
  // Visitor and Chat operations
  createVisitor(visitorData: InsertVisitor): Promise<Visitor>;
  getVisitors(): Promise<Visitor[]>;
  getVisitor(id: string): Promise<Visitor | undefined>;
  updateVisitor(id: string, updates: Partial<Visitor>): Promise<Visitor | null>;
  createChatMessage(messageData: InsertChatMessage): Promise<ChatMessage>;
  getChatMessages(visitorId: string): Promise<ChatMessage[]>;
}

export class MemStorage implements IStorage {
  private users: Map<string, User>;
  private sessions: Map<string, Session>;
  private projects: Map<string, Project>;
  private flClients: Map<string, FlClient>;
  private myLeads: Map<string, MyLead>;
  private visitors: Map<string, Visitor>;
  private chatMessages: Map<string, ChatMessage>;

  constructor() {
    this.users = new Map();
    this.sessions = new Map();
    this.projects = new Map();
    this.flClients = new Map();
    this.myLeads = new Map();
    this.visitors = new Map();
    this.chatMessages = new Map();
    this.initializeDefaultAdmin();
  }

  private async initializeDefaultAdmin() {
    const hashedPassword = await bcrypt.hash("admin123", 10);
    const adminUser: User = {
      id: randomUUID(),
      username: "admin",
      password: hashedPassword,
      createdAt: new Date(),
    };
    this.users.set(adminUser.id, adminUser);
  }

  async getUser(id: string): Promise<User | undefined> {
    return this.users.get(id);
  }

  async getUserByUsername(username: string): Promise<User | undefined> {
    return Array.from(this.users.values()).find(
      (user) => user.username === username,
    );
  }

  async createUser(insertUser: InsertUser): Promise<User> {
    const id = randomUUID();
    const hashedPassword = await bcrypt.hash(insertUser.password, 10);
    const user: User = { 
      ...insertUser, 
      id, 
      password: hashedPassword,
      createdAt: new Date(),
    };
    this.users.set(id, user);
    return user;
  }

  async updateUserPassword(userId: string, hashedPassword: string): Promise<void> {
    const user = this.users.get(userId);
    if (user) {
      user.password = hashedPassword;
      this.users.set(userId, user);
    }
  }

  async createSession(userId: string, token: string, expiresAt: Date): Promise<Session> {
    const session: Session = {
      id: randomUUID(),
      userId,
      token,
      expiresAt,
      createdAt: new Date(),
    };
    this.sessions.set(session.id, session);
    return session;
  }

  async getSessionByToken(token: string): Promise<Session | undefined> {
    return Array.from(this.sessions.values()).find(
      (session) => session.token === token && session.expiresAt > new Date(),
    );
  }

  async deleteSession(token: string): Promise<void> {
    const session = Array.from(this.sessions.entries()).find(
      ([, s]) => s.token === token
    );
    if (session) {
      this.sessions.delete(session[0]);
    }
  }

  async deleteExpiredSessions(): Promise<void> {
    const now = new Date();
    const expiredSessions = Array.from(this.sessions.entries()).filter(
      ([, session]) => session.expiresAt <= now
    );
    expiredSessions.forEach(([id]) => this.sessions.delete(id));
  }

  async saveProject(project: InsertProject, userId: string): Promise<Project> {
    const id = randomUUID();
    const savedProject: Project = {
      id,
      freelancerId: project.freelancerId,
      ownerId: project.ownerId,
      title: project.title,
      description: project.description || null,
      type: project.type || null,
      currency: project.currency || null,
      budget: project.budget || null,
      bid_stats: project.bid_stats || null,
      submitdate: project.submitdate || null,
      featured: project.featured || false,
      urgent: project.urgent || false,
      ownerData: (project as any).ownerData || null,
      jobs: (project as any).jobs || null,
      // Client contact fields
      clientName: (project as any).clientName || null,
      clientEmail: (project as any).clientEmail || null,
      clientPhone: (project as any).clientPhone || null,
      facebookUrl: (project as any).facebookUrl || null,
      linkedinUrl: (project as any).linkedinUrl || null,
      otherUrl: (project as any).otherUrl || null,
      leadStatus: (project as any).leadStatus || "New",
      leadSource: (project as any).leadSource || null,
      note: (project as any).note || null,
      userId,
      createdAt: new Date(),
    };
    this.projects.set(id, savedProject);
    return savedProject;
  }

  async getSavedProjects(userId: string): Promise<Project[]> {
    return Array.from(this.projects.values()).filter(
      (project) => project.userId === userId
    );
  }

  async isProjectSaved(freelancerId: number, userId: string): Promise<boolean> {
    return Array.from(this.projects.values()).some(
      (project) => project.freelancerId === freelancerId && project.userId === userId
    );
  }

  async createLead(leadData: any, userId: string): Promise<Project> {
    const id = randomUUID();
    const newLead: Project = {
      id,
      freelancerId: Date.now(), // Use timestamp as freelancerId for manual leads
      ownerId: 0, // No owner for manual leads
      title: leadData.title,
      description: leadData.description || null,
      type: null,
      currency: null,
      budget: null,
      bid_stats: null,
      submitdate: null,
      featured: false,
      urgent: false,
      ownerData: null,
      jobs: null,
      // Client contact fields
      clientName: leadData.clientName || null,
      clientEmail: leadData.clientEmail || null,
      clientPhone: leadData.clientPhone || null,
      facebookUrl: leadData.facebookUrl || null,
      linkedinUrl: leadData.linkedinUrl || null,
      otherUrl: leadData.otherUrl || null,
      leadStatus: leadData.leadStatus || "New",
      leadSource: leadData.leadSource || "Manual",
      note: leadData.note || null,
      userId,
      createdAt: new Date(),
    };
    this.projects.set(id, newLead);
    return newLead;
  }

  async updateProject(id: string, updates: Partial<Project>, userId: string): Promise<Project | null> {
    const project = this.projects.get(id);
    if (project && project.userId === userId) {
      const updatedProject = { ...project, ...updates };
      this.projects.set(id, updatedProject);
      return updatedProject;
    }
    return null;
  }

  async deleteProject(id: string, userId: string): Promise<void> {
    const project = this.projects.get(id);
    if (project && project.userId === userId) {
      this.projects.delete(id);
    }
  }

  async saveFlClients(usernames: string[], userId: string): Promise<FlClient[]> {
    // Clear existing clients for this user
    await this.deleteFlClients(userId);
    
    const savedClients: FlClient[] = [];
    for (const username of usernames) {
      if (username.trim()) { // Only save non-empty usernames
        const id = randomUUID();
        const client: FlClient = {
          id,
          username: username.trim(),
          userId,
          createdAt: new Date(),
        };
        this.flClients.set(id, client);
        savedClients.push(client);
      }
    }
    return savedClients;
  }

  async getFlClients(userId: string): Promise<FlClient[]> {
    return Array.from(this.flClients.values()).filter(
      (client) => client.userId === userId
    );
  }

  async deleteFlClients(userId: string): Promise<void> {
    const clientsToDelete = Array.from(this.flClients.entries()).filter(
      ([, client]) => client.userId === userId
    );
    clientsToDelete.forEach(([id]) => this.flClients.delete(id));
  }

  // My Leads CRUD operations
  async createMyLead(leadData: InsertMyLead, userId: string): Promise<MyLead> {
    const id = randomUUID();
    const now = new Date();
    const lead: MyLead = { 
      id, 
      userId,
      createdAt: now,
      updatedAt: now,
      name: leadData.name || null,
      email: leadData.email || null,
      phone: leadData.phone || null,
      socialMediaUrls: leadData.socialMediaUrls || [],
      leadSource: leadData.leadSource || 'Manual',
      status: leadData.status || 'New',
      note: leadData.note || null,
      additionalInfo: leadData.additionalInfo || [],
    };
    this.myLeads.set(id, lead);
    return lead;
  }

  async getMyLeads(
    userId: string, 
    filters?: { 
      search?: string; 
      status?: string; 
      source?: string; 
      socialMedia?: string; 
      additionalInfo?: string; 
    }, 
    page: number = 1, 
    limit: number = 30
  ): Promise<{ leads: MyLead[]; total: number; page: number; totalPages: number; }> {
    let filteredLeads = Array.from(this.myLeads.values()).filter(
      (lead) => lead.userId === userId
    );

    // Apply filters
    if (filters) {
      if (filters.search) {
        const searchLower = filters.search.toLowerCase();
        filteredLeads = filteredLeads.filter(lead => [
          lead.name,
          lead.email,
          lead.phone,
          ...(lead.socialMediaUrls as any[])?.map((sm: any) => sm.url) || [],
          ...(lead.additionalInfo as any[])?.map((info: any) => info.value) || []
        ].some(field => 
          field?.toLowerCase().includes(searchLower)
        ));
      }

      if (filters.status && filters.status !== "all") {
        filteredLeads = filteredLeads.filter(lead => lead.status === filters.status);
      }

      if (filters.source && filters.source !== "all") {
        filteredLeads = filteredLeads.filter(lead => lead.leadSource === filters.source);
      }

      if (filters.socialMedia) {
        const socialMediaLower = filters.socialMedia.toLowerCase();
        filteredLeads = filteredLeads.filter(lead => 
          (lead.socialMediaUrls as any[])?.some((sm: any) => 
            sm.name?.toLowerCase().includes(socialMediaLower) || 
            sm.url?.toLowerCase().includes(socialMediaLower)
          )
        );
      }

      if (filters.additionalInfo) {
        const additionalInfoLower = filters.additionalInfo.toLowerCase();
        filteredLeads = filteredLeads.filter(lead => 
          (lead.additionalInfo as any[])?.some((info: any) => 
            info.label?.toLowerCase().includes(additionalInfoLower) || 
            info.value?.toLowerCase().includes(additionalInfoLower)
          )
        );
      }
    }

    // Sort by creation date (newest first)
    filteredLeads.sort((a, b) => new Date(b.createdAt!).getTime() - new Date(a.createdAt!).getTime());

    // Apply pagination
    const total = filteredLeads.length;
    const totalPages = Math.ceil(total / limit);
    const startIndex = (page - 1) * limit;
    const endIndex = startIndex + limit;
    const paginatedLeads = filteredLeads.slice(startIndex, endIndex);

    return {
      leads: paginatedLeads,
      total,
      page,
      totalPages
    };
  }

  async getMyLead(id: string, userId: string): Promise<MyLead | undefined> {
    const lead = this.myLeads.get(id);
    return lead && lead.userId === userId ? lead : undefined;
  }

  async updateMyLead(id: string, updates: Partial<MyLead>, userId: string): Promise<MyLead | null> {
    const lead = this.myLeads.get(id);
    if (!lead || lead.userId !== userId) {
      return null;
    }
    
    const updatedLead: MyLead = { 
      ...lead, 
      ...updates, 
      id, // Ensure ID doesn't change
      userId, // Ensure userId doesn't change
      updatedAt: new Date(),
    };
    this.myLeads.set(id, updatedLead);
    return updatedLead;
  }

  async deleteMyLead(id: string, userId: string): Promise<void> {
    const lead = this.myLeads.get(id);
    if (lead && lead.userId === userId) {
      this.myLeads.delete(id);
    }
  }

  // Visitor and Chat operations
  async createVisitor(visitorData: InsertVisitor): Promise<Visitor> {
    const id = randomUUID();
    const now = new Date();
    const visitor: Visitor = {
      id,
      ipAddress: visitorData.ipAddress,
      location: visitorData.location || null,
      userAgent: visitorData.userAgent || null,
      deviceInfo: visitorData.deviceInfo || null,
      status: visitorData.status || 'online',
      lastSeen: visitorData.lastSeen || now,
      sessionId: visitorData.sessionId || null,
      hasUnreadMessages: visitorData.hasUnreadMessages || false,
      lastMessageAt: visitorData.lastMessageAt || null,
      createdAt: now,
    };
    this.visitors.set(id, visitor);
    return visitor;
  }

  async getVisitors(): Promise<Visitor[]> {
    return Array.from(this.visitors.values()).sort(
      (a, b) => new Date(b.createdAt!).getTime() - new Date(a.createdAt!).getTime()
    );
  }

  async getVisitor(id: string): Promise<Visitor | undefined> {
    return this.visitors.get(id);
  }

  async updateVisitor(id: string, updates: Partial<Visitor>): Promise<Visitor | null> {
    const visitor = this.visitors.get(id);
    if (!visitor) {
      return null;
    }

    const updatedVisitor: Visitor = {
      ...visitor,
      ...updates,
      id, // Ensure ID doesn't change
    };
    this.visitors.set(id, updatedVisitor);
    return updatedVisitor;
  }

  async createChatMessage(messageData: InsertChatMessage): Promise<ChatMessage> {
    const id = randomUUID();
    const now = new Date();
    const chatMessage: ChatMessage = {
      id,
      visitorId: messageData.visitorId,
      message: messageData.message,
      senderType: messageData.senderType,
      senderUserId: messageData.senderUserId || null,
      isRead: messageData.isRead || false,
      readAt: null,
      createdAt: now,
    };
    this.chatMessages.set(id, chatMessage);
    return chatMessage;
  }

  async getChatMessages(visitorId: string): Promise<ChatMessage[]> {
    return Array.from(this.chatMessages.values())
      .filter(message => message.visitorId === visitorId)
      .sort((a, b) => new Date(a.createdAt!).getTime() - new Date(b.createdAt!).getTime());
  }
}

export const storage = new MemStorage();
