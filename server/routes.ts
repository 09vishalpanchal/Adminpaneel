import type { Express, Request } from "express";
import { createServer, type Server } from "http";
// Gmail OAuth will be enabled when Google credentials are provided
// import * as openidClient from "openid-client";
import { WebSocketServer, WebSocket } from "ws";
import { storage } from "./storage";
import { loginSchema, changePasswordSchema, insertProjectSchema, insertMyLeadSchema, insertVisitorSchema, insertChatMessageSchema, type User, type Visitor } from "@shared/schema";
import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import { ObjectStorageService, ObjectNotFoundError } from "./objectStorage";

// Extend Express Request interface
interface AuthenticatedRequest extends Request {
  user?: User;
  token?: string;
}

const JWT_SECRET = process.env.JWT_SECRET || "your-secret-key";

// Middleware to verify JWT token
const authenticateToken = async (req: AuthenticatedRequest, res: any, next: any) => {
  const authHeader = req.headers["authorization"];
  const token = authHeader && authHeader.split(" ")[1];

  if (!token) {
    return res.status(401).json({ message: "Access token required" });
  }

  try {
    const decoded = jwt.verify(token, JWT_SECRET) as { userId: string };
    const session = await storage.getSessionByToken(token);
    
    if (!session) {
      return res.status(401).json({ message: "Invalid or expired token" });
    }

    const user = await storage.getUser(session.userId);
    if (!user) {
      return res.status(401).json({ message: "User not found" });
    }

    req.user = user;
    req.token = token;
    next();
  } catch (error) {
    return res.status(403).json({ message: "Invalid token" });
  }
};

export async function registerRoutes(app: Express): Promise<Server> {
  // Login endpoint
  app.post("/api/auth/login", async (req, res) => {
    try {
      const { username, password } = loginSchema.parse(req.body);
      
      const user = await storage.getUserByUsername(username);
      if (!user) {
        return res.status(401).json({ message: "Invalid credentials" });
      }

      const isValidPassword = await bcrypt.compare(password, user.password);
      if (!isValidPassword) {
        return res.status(401).json({ message: "Invalid credentials" });
      }

      // Create JWT token
      const token = jwt.sign({ userId: user.id }, JWT_SECRET, { expiresIn: "24h" });
      const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000); // 24 hours

      // Store session
      await storage.createSession(user.id, token, expiresAt);

      res.json({
        token,
        user: {
          id: user.id,
          username: user.username,
        },
      });
    } catch (error) {
      res.status(400).json({ message: "Invalid request data" });
    }
  });

  // Logout endpoint
  app.post("/api/auth/logout", authenticateToken, async (req: AuthenticatedRequest, res) => {
    try {
      await storage.deleteSession(req.token!);
      res.json({ message: "Logged out successfully" });
    } catch (error) {
      res.status(500).json({ message: "Logout failed" });
    }
  });

  // Get current user
  app.get("/api/auth/me", authenticateToken, (req: AuthenticatedRequest, res) => {
    res.json({
      user: {
        id: req.user!.id,
        username: req.user!.username,
      },
    });
  });

  // Change password endpoint
  app.post("/api/auth/change-password", authenticateToken, async (req: AuthenticatedRequest, res) => {
    try {
      const { currentPassword, newPassword } = changePasswordSchema.parse(req.body);
      
      const isValidPassword = await bcrypt.compare(currentPassword, req.user!.password);
      if (!isValidPassword) {
        return res.status(400).json({ message: "Current password is incorrect" });
      }

      const hashedPassword = await bcrypt.hash(newPassword, 10);
      await storage.updateUserPassword(req.user!.id, hashedPassword);

      res.json({ message: "Password updated successfully" });
    } catch (error) {
      res.status(400).json({ message: "Invalid request data" });
    }
  });

  // File upload endpoint
  app.post("/api/objects/upload", authenticateToken, async (req, res) => {
    try {
      const objectStorageService = new ObjectStorageService();
      const uploadURL = await objectStorageService.getObjectEntityUploadURL();
      res.json({ uploadURL });
    } catch (error) {
      console.error("Error creating upload URL:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // Serve uploaded files
  app.get("/objects/:objectPath(*)", authenticateToken, async (req: AuthenticatedRequest, res) => {
    const userId = req.user?.id;
    const objectStorageService = new ObjectStorageService();
    try {
      const objectFile = await objectStorageService.getObjectEntityFile(req.path);
      objectStorageService.downloadObject(objectFile, res);
    } catch (error) {
      console.error("Error checking object access:", error);
      if (error instanceof ObjectNotFoundError) {
        return res.sendStatus(404);
      }
      return res.sendStatus(500);
    }
  });

  // Clean up expired sessions (could be called periodically)
  app.post("/api/auth/cleanup-sessions", async (req, res) => {
    try {
      await storage.deleteExpiredSessions();
      res.json({ message: "Expired sessions cleaned up" });
    } catch (error) {
      res.status(500).json({ message: "Cleanup failed" });
    }
  });

  // Freelancer API proxy endpoint
  app.get("/api/freelancer/projects", authenticateToken, async (req: AuthenticatedRequest, res) => {
    try {
      const limit = req.query.limit || "20";
      const offset = req.query.offset || "0";
      const freelancerUrl = `https://www.freelancer.com/api/projects/0.1/projects/active?limit=${limit}&offset=${offset}&full_description=true&job_details=true&local_details=true&location_details=true&upgrade_details=true&user_avatar=true&user_country_details=true&user_details=true&user_employer_reputation=true&user_status=true&jobs%5B%5D=17&jobs%5B%5D=69&jobs%5B%5D=75&jobs%5B%5D=120&jobs%5B%5D=137&jobs%5B%5D=454&jobs%5B%5D=502&jobs%5B%5D=788&jobs%5B%5D=872&jobs%5B%5D=1031&jobs%5B%5D=2723&jobs%5B%5D=2839&languages%5B%5D=en&sort_field=submitdate&webapp=1&compact=true&new_errors=true&new_pools=true`;
      
      const response = await fetch(freelancerUrl);
      const data = await response.json();
      
      res.json(data);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch projects from Freelancer API" });
    }
  });

  // Save project endpoint
  app.post("/api/projects", authenticateToken, async (req: AuthenticatedRequest, res) => {
    try {
      const projectData = insertProjectSchema.parse(req.body);
      const savedProject = await storage.saveProject(projectData, req.user!.id);
      res.json(savedProject);
    } catch (error) {
      res.status(400).json({ message: "Invalid project data" });
    }
  });

  // Get saved projects endpoint
  app.get("/api/projects", authenticateToken, async (req: AuthenticatedRequest, res) => {
    try {
      const projects = await storage.getSavedProjects(req.user!.id);
      res.json(projects);
    } catch (error) {
      res.status(500).json({ message: "Failed to get saved projects" });
    }
  });

  // Check if project is saved endpoint
  app.get("/api/projects/check/:freelancerId", authenticateToken, async (req: AuthenticatedRequest, res) => {
    try {
      const freelancerId = parseInt(req.params.freelancerId);
      const isSaved = await storage.isProjectSaved(freelancerId, req.user!.id);
      res.json({ saved: isSaved });
    } catch (error) {
      res.status(500).json({ message: "Failed to check project status" });
    }
  });

  // Create new lead endpoint
  app.post("/api/projects/leads", authenticateToken, async (req: AuthenticatedRequest, res) => {
    try {
      const userId = req.user!.id;
      const leadData = req.body;
      
      const newLead = await storage.createLead(leadData, userId);
      res.json(newLead);
    } catch (error) {
      console.error("Error creating lead:", error);
      res.status(500).json({ error: "Failed to create lead" });
    }
  });

  // Update project endpoint
  app.patch("/api/projects/:id", authenticateToken, async (req: AuthenticatedRequest, res) => {
    try {
      const { id } = req.params;
      const userId = req.user!.id;
      const updates = req.body;
      
      const updatedProject = await storage.updateProject(id, updates, userId);
      if (!updatedProject) {
        return res.status(404).json({ error: "Project not found" });
      }
      
      res.json(updatedProject);
    } catch (error) {
      console.error("Error updating project:", error);
      res.status(500).json({ error: "Failed to update project" });
    }
  });

  // Delete project endpoint
  app.delete("/api/projects/:id", authenticateToken, async (req: AuthenticatedRequest, res) => {
    try {
      await storage.deleteProject(req.params.id, req.user!.id);
      res.json({ message: "Project deleted successfully" });
    } catch (error) {
      res.status(500).json({ message: "Failed to delete project" });
    }
  });

  // FL Clients endpoints
  app.post("/api/fl-clients", authenticateToken, async (req: AuthenticatedRequest, res) => {
    try {
      const { usernames } = req.body;
      if (!Array.isArray(usernames)) {
        return res.status(400).json({ error: "usernames must be an array" });
      }
      
      const savedClients = await storage.saveFlClients(usernames, req.user!.id);
      res.json(savedClients);
    } catch (error) {
      console.error("Error saving FL clients:", error);
      res.status(500).json({ error: "Failed to save FL clients" });
    }
  });

  app.get("/api/fl-clients", authenticateToken, async (req: AuthenticatedRequest, res) => {
    try {
      const clients = await storage.getFlClients(req.user!.id);
      res.json(clients);
    } catch (error) {
      console.error("Error getting FL clients:", error);
      res.status(500).json({ error: "Failed to get FL clients" });
    }
  });

  // My Leads CRUD endpoints
  app.post("/api/my-leads", authenticateToken, async (req: AuthenticatedRequest, res) => {
    try {
      const userId = req.user!.id;
      const leadData = insertMyLeadSchema.parse(req.body);
      
      const newLead = await storage.createMyLead(leadData, userId);
      res.json(newLead);
    } catch (error) {
      console.error("Error creating lead:", error);
      res.status(500).json({ error: "Failed to create lead" });
    }
  });

  app.get("/api/my-leads", authenticateToken, async (req: AuthenticatedRequest, res) => {
    try {
      const { search, status, source, socialMedia, additionalInfo, page = "1", limit = "30" } = req.query;
      
      const filters = {
        search: search as string,
        status: status as string,
        source: source as string,
        socialMedia: socialMedia as string,
        additionalInfo: additionalInfo as string,
      };
      
      // Remove empty filters
      Object.keys(filters).forEach(key => {
        if (!filters[key as keyof typeof filters]) {
          delete filters[key as keyof typeof filters];
        }
      });
      
      const pageNum = parseInt(page as string, 10);
      const limitNum = parseInt(limit as string, 10);
      
      const result = await storage.getMyLeads(
        req.user!.id, 
        Object.keys(filters).length > 0 ? filters : undefined,
        pageNum,
        limitNum
      );
      
      res.json(result);
    } catch (error) {
      console.error("Error getting leads:", error);
      res.status(500).json({ error: "Failed to get leads" });
    }
  });

  app.get("/api/my-leads/:id", authenticateToken, async (req: AuthenticatedRequest, res) => {
    try {
      const { id } = req.params;
      const userId = req.user!.id;
      
      const lead = await storage.getMyLead(id, userId);
      if (!lead) {
        return res.status(404).json({ error: "Lead not found" });
      }
      
      res.json(lead);
    } catch (error) {
      console.error("Error getting lead:", error);
      res.status(500).json({ error: "Failed to get lead" });
    }
  });

  app.patch("/api/my-leads/:id", authenticateToken, async (req: AuthenticatedRequest, res) => {
    try {
      const { id } = req.params;
      const userId = req.user!.id;
      const updates = req.body;
      
      const updatedLead = await storage.updateMyLead(id, updates, userId);
      if (!updatedLead) {
        return res.status(404).json({ error: "Lead not found" });
      }
      
      res.json(updatedLead);
    } catch (error) {
      console.error("Error updating lead:", error);
      res.status(500).json({ error: "Failed to update lead" });
    }
  });

  app.delete("/api/my-leads/:id", authenticateToken, async (req: AuthenticatedRequest, res) => {
    try {
      const { id } = req.params;
      const userId = req.user!.id;
      
      await storage.deleteMyLead(id, userId);
      res.json({ message: "Lead deleted successfully" });
    } catch (error) {
      console.error("Error deleting lead:", error);
      res.status(500).json({ error: "Failed to delete lead" });
    }
  });

  // CSV Import endpoint for My Leads
  app.post("/api/my-leads/import", authenticateToken, async (req: AuthenticatedRequest, res) => {
    try {
      const userId = req.user!.id;
      const { leads } = req.body;
      
      if (!Array.isArray(leads)) {
        return res.status(400).json({ error: "Invalid data format. Expected array of leads." });
      }

      let imported = 0;
      let skipped = 0;
      const errors: string[] = [];

      for (const leadData of leads) {
        try {
          // Validate the lead data using the schema
          const validatedData = insertMyLeadSchema.parse(leadData);
          await storage.createMyLead(validatedData, userId);
          imported++;
        } catch (error) {
          skipped++;
          if (leadData.name || leadData.email) {
            errors.push(`Failed to import lead "${leadData.name || leadData.email}": ${error instanceof Error ? error.message : 'Unknown error'}`);
          } else {
            errors.push(`Failed to import lead at position ${imported + skipped}: ${error instanceof Error ? error.message : 'Unknown error'}`);
          }
        }
      }

      res.json({
        imported,
        skipped,
        total: leads.length,
        errors: errors.slice(0, 10) // Limit to first 10 errors
      });
    } catch (error) {
      console.error("Error importing CSV:", error);
      res.status(500).json({ error: "Failed to import CSV data" });
    }
  });

  // Visitor tracking endpoints
  app.post("/api/visitors", async (req, res) => {
    try {
      const visitorData = insertVisitorSchema.parse(req.body);
      const visitor = await storage.createVisitor(visitorData);
      res.json(visitor);
    } catch (error) {
      console.error("Error creating visitor:", error);
      res.status(500).json({ error: "Failed to create visitor" });
    }
  });

  app.get("/api/visitors", authenticateToken, async (req: AuthenticatedRequest, res) => {
    try {
      const visitors = await storage.getVisitors();
      res.json(visitors);
    } catch (error) {
      console.error("Error getting visitors:", error);
      res.status(500).json({ error: "Failed to get visitors" });
    }
  });

  app.patch("/api/visitors/:id", async (req, res) => {
    try {
      const { id } = req.params;
      const updates = req.body;
      const visitor = await storage.updateVisitor(id, updates);
      res.json(visitor);
    } catch (error) {
      console.error("Error updating visitor:", error);
      res.status(500).json({ error: "Failed to update visitor" });
    }
  });

  // Update visitor email
  app.patch("/api/visitors/:id/email", async (req, res) => {
    try {
      const { id } = req.params;
      const { email } = req.body;
      
      if (!email || typeof email !== 'string') {
        return res.status(400).json({ error: "Valid email is required" });
      }

      const visitor = await storage.updateVisitor(id, { email: email.trim() });
      res.json(visitor);
    } catch (error) {
      console.error("Error updating visitor email:", error);
      res.status(500).json({ error: "Failed to update visitor email" });
    }
  });

  // Freelancer API endpoint
  app.get("/api/freelancer-user", async (req, res) => {
    try {
      const apiUrl = "https://www.freelancer.com/api/users/0.1/users?users%5B%5D=34399089&avatar=true&online_offline_details=true&status=true&support_status_details=true&limited_account=true&preferred_details=true&rising_star=true&shareholder_details=true&staff_details=true&webapp=1&compact=true&new_errors=true&new_pools=true";
      
      const response = await fetch(apiUrl, {
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'
        }
      });
      
      if (!response.ok) {
        throw new Error(`Freelancer API returned ${response.status}`);
      }
      
      const data = await response.json();
      res.json(data);
    } catch (error) {
      console.error("Error calling Freelancer API:", error);
      res.status(500).json({ error: "Failed to fetch Freelancer user data" });
    }
  });

  // Freelancer Self API endpoint
  app.get("/api/freelancer-self", async (req, res) => {
    console.log("=== FREELANCER SELF API CALL STARTED ===");
    try {
      const apiUrl = "https://www.freelancer.com/api/users/0.1/self?status=true&marketing_mobile_number=true&limited_account=true&secure_phone=true&directory_follow_preferences=true&nominated_payment_control_status=true&operating_areas=true&equipment_group_details=true&webapp=1&compact=true&new_errors=true&new_pools=true";
      console.log("Calling URL:", apiUrl);
      
      const response = await fetch(apiUrl, {
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36',
          'Accept': 'application/json, */*',
          'Accept-Language': 'en-US,en;q=0.9',
          'Cache-Control': 'no-cache',
          'Pragma': 'no-cache'
        }
      });
      
      console.log('Freelancer Self API - Response status:', response.status);
      console.log('Freelancer Self API - Response headers:', Object.fromEntries(response.headers.entries()));
      
      if (!response.ok) {
        console.log('Freelancer Self API - Error response:', response.status, response.statusText);
        throw new Error(`Freelancer Self API returned ${response.status}: ${response.statusText}`);
      }
      
      const contentType = response.headers.get('content-type');
      const text = await response.text();
      
      console.log('Freelancer Self API - Content-type:', contentType);
      console.log('Freelancer Self API - Response preview:', text.substring(0, 500));
      console.log('Freelancer Self API - Response length:', text.length);
      
      // Try to parse as JSON
      try {
        const data = JSON.parse(text);
        res.json(data);
      } catch (parseError) {
        console.log("JSON Parse Error:", parseError);
        // If it's not JSON, return the raw response for debugging
        res.json({
          error: "Non-JSON response received",
          message: "The API returned a response that couldn't be parsed as JSON",
          contentType: contentType,
          responsePreview: text.substring(0, 500),
          fullResponse: text
        });
      }
    } catch (error) {
      console.log("=== FREELANCER SELF API ERROR ===");
      console.error("Error calling Freelancer Self API:", error);
      res.status(500).json({ 
        error: "Failed to fetch Freelancer self data", 
        details: error instanceof Error ? error.message : 'Unknown error' 
      });
    }
    console.log("=== FREELANCER SELF API CALL ENDED ===");
  });

  // Freelancer Self API proxy with enhanced cookie handling
  app.get("/api/freelancer-self-proxy", async (req, res) => {
    try {
      console.log("=== ATTEMPTING FREELANCER SELF API PROXY WITH ENHANCED COOKIES ===");
      
      // Get all possible cookie sources
      const browserCookies = req.headers.cookie || '';
      const allHeaders = req.headers;
      console.log("Browser cookies length:", browserCookies.length);
      console.log("All request headers:", Object.keys(allHeaders));
      console.log("User-Agent:", allHeaders['user-agent']);
      console.log("Referer:", allHeaders.referer);
      
      // Accept cookies from query parameters as well (for testing)
      const cookieParam = req.query.cookies as string;
      const finalCookies = cookieParam || browserCookies;
      console.log("Final cookies to use length:", finalCookies.length);
      
      if (!finalCookies) {
        return res.status(400).json({
          error: "No authentication cookies available",
          message: "Please visit freelancer.com first to establish a session, then try again",
          cookieInstructions: "Your browser session with Freelancer is required"
        });
      }
      
      const apiUrl = "https://www.freelancer.com/api/users/0.1/self?status=true&marketing_mobile_number=true&limited_account=true&secure_phone=true&directory_follow_preferences=true&nominated_payment_control_status=true&operating_areas=true&equipment_group_details=true&webapp=1&compact=true&new_errors=true&new_pools=true";
      
      const response = await fetch(apiUrl, {
        headers: {
          'User-Agent': allHeaders['user-agent'] || 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36',
          'Accept': 'application/json, */*',
          'Accept-Language': 'en-US,en;q=0.9',
          'Accept-Encoding': 'gzip, deflate, br',
          'Referer': allHeaders.referer || 'https://www.freelancer.com/',
          'Origin': 'https://www.freelancer.com',
          'Cookie': finalCookies,
          'Cache-Control': 'no-cache',
          'Pragma': 'no-cache',
          'X-Requested-With': 'XMLHttpRequest'
        }
      });
      
      console.log("API Response status:", response.status);
      console.log("API Response headers:", Object.fromEntries(response.headers.entries()));
      
      if (!response.ok) {
        const errorText = await response.text();
        console.log("API Error response:", errorText);
        throw new Error(`Freelancer API returned ${response.status}: ${response.statusText} - ${errorText}`);
      }
      
      const data = await response.json();
      console.log("Successfully fetched self data via enhanced proxy!");
      res.json(data);
    } catch (error) {
      console.error("Error in enhanced self API proxy:", error);
      res.status(500).json({ 
        error: "Failed to fetch self data via enhanced proxy", 
        details: error instanceof Error ? error.message : 'Unknown error',
        hint: "Make sure you're logged into freelancer.com in the same browser"
      });
    }
    console.log("=== FREELANCER SELF API PROXY ENDED ===");
  });

  // Endpoint to receive self API data from bookmarklet
  app.post("/api/receive-self-data", async (req, res) => {
    try {
      console.log("=== RECEIVED SELF API DATA FROM BOOKMARKLET ===");
      const selfData = req.body;
      
      // Store the data temporarily (you could also save to database)
      // For now, we'll just validate and echo it back
      if (selfData && typeof selfData === 'object') {
        console.log("Successfully received self data via bookmarklet");
        res.json({ 
          success: true, 
          message: "Self API data received successfully",
          data: selfData 
        });
      } else {
        throw new Error("Invalid data format");
      }
    } catch (error) {
      console.error("Error receiving self data:", error);
      res.status(400).json({ 
        success: false, 
        error: "Failed to process self data",
        details: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  });

  // Endpoint to get the latest received self data
  app.get("/api/latest-self-data", async (req, res) => {
    try {
      // In a real app, you'd retrieve this from storage
      // For now, return a placeholder response
      res.json({ 
        success: true,
        message: "Use the bookmarklet first to send data here",
        data: null 
      });
    } catch (error) {
      console.error("Error getting latest self data:", error);
      res.status(500).json({ 
        success: false, 
        error: "Failed to get latest self data"
      });
    }
  });

  // Freelancer Detailed User API endpoint (automated alternative to /self)
  app.get("/api/freelancer-user-detailed", async (req, res) => {
    try {
      // Use the same user ID (34399089) but with more detailed parameters to get comprehensive data
      const apiUrl = "https://www.freelancer.com/api/users/0.1/users?users%5B%5D=34399089&avatar=true&online_offline_details=true&status=true&support_status_details=true&limited_account=true&preferred_details=true&rising_star=true&shareholder_details=true&staff_details=true&webapp=1&compact=true&new_errors=true&new_pools=true&marketing_mobile_number=true&secure_phone=true&directory_follow_preferences=true&nominated_payment_control_status=true&operating_areas=true&equipment_group_details=true";
      
      const response = await fetch(apiUrl, {
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36',
          'Accept': 'application/json, */*'
        }
      });
      
      if (!response.ok) {
        throw new Error(`Freelancer API returned ${response.status}`);
      }
      
      const data = await response.json();
      res.json(data);
    } catch (error) {
      console.error("Error calling Freelancer Detailed User API:", error);
      res.status(500).json({ error: "Failed to fetch detailed user data" });
    }
  });

  // Gmail OAuth endpoints for visitor authentication (will be enabled when credentials are provided)
  app.get("/api/auth/google", async (req, res) => {
    try {
      if (!process.env.GOOGLE_CLIENT_ID || !process.env.GOOGLE_CLIENT_SECRET) {
        return res.status(500).json({ error: "Google OAuth not configured. Please add GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET environment variables." });
      }
      
      // OAuth implementation will be completed when credentials are available
      res.status(501).json({ error: "Gmail OAuth is not yet configured. Please provide Google credentials." });
    } catch (error) {
      console.error("Error initiating Google OAuth:", error);
      res.status(500).json({ error: "Failed to initiate Google authentication" });
    }
  });

  app.get("/api/auth/google/callback", async (req, res) => {
    try {
      if (!process.env.GOOGLE_CLIENT_ID || !process.env.GOOGLE_CLIENT_SECRET) {
        return res.redirect('/chat?error=oauth_not_configured');
      }
      
      // OAuth callback implementation will be completed when credentials are available
      res.redirect('/chat?error=oauth_not_configured');
    } catch (error) {
      console.error("Error handling Google OAuth callback:", error);
      res.redirect('/chat?error=auth_failed');
    }
  });

  // Chat message endpoints
  app.get("/api/visitors/:id/messages", authenticateToken, async (req: AuthenticatedRequest, res) => {
    try {
      const { id } = req.params;
      const messages = await storage.getChatMessages(id);
      res.json(messages);
    } catch (error) {
      console.error("Error getting messages:", error);
      res.status(500).json({ error: "Failed to get messages" });
    }
  });

  app.post("/api/visitors/:id/messages", authenticateToken, async (req: AuthenticatedRequest, res) => {
    try {
      const { id } = req.params;
      const userId = req.user!.id;
      const { message } = req.body;
      
      const messageData = {
        visitorId: id,
        message,
        senderType: "admin" as const,
        senderUserId: userId,
        isRead: false
      };
      
      const chatMessage = await storage.createChatMessage(messageData);
      
      // Send message via WebSocket to visitor
      broadcastToVisitor(id, {
        type: 'message',
        data: chatMessage
      });
      
      res.json(chatMessage);
    } catch (error) {
      console.error("Error sending message:", error);
      res.status(500).json({ error: "Failed to send message" });
    }
  });

  // Store user's browser cookies for API requests
  let userSessionCookies: any[] = [];
  let cookiesLastUpdated = 0;
  const COOKIE_REFRESH_INTERVAL = 30 * 60 * 1000; // 30 minutes

  // Freelancer user API using user's actual browser session
  app.post("/api/freelancer-user/:userId", authenticateToken, async (req: AuthenticatedRequest, res) => {
    const { userId } = req.params;
    const { updateCookies } = req.body;
    
    console.log(`Fetching Freelancer user data: ${userId} using user's browser session`);
    
    try {
      // If no cookies stored or cookies are old, request them from user
      const now = Date.now();
      const needsCookieUpdate = userSessionCookies.length === 0 || 
                               (now - cookiesLastUpdated) > COOKIE_REFRESH_INTERVAL ||
                               updateCookies;
      
      if (needsCookieUpdate) {
        return res.json({
          needsCookies: true,
          message: "Please provide your current Freelancer.com cookies",
          instructions: [
            "1. In your current browser (where you're logged into Freelancer.com):",
            "2. Press F12 to open Developer Tools",
            "3. Go to Application tab → Cookies → https://www.freelancer.com",
            "4. Right-click and 'Select All' cookies, then copy",
            "5. Paste them below and click 'Update Session'"
          ],
          note: "This will sync with your actual browser session for automatic email data access"
        });
      }
      
      // Use fetch API to make direct HTTP request with user's cookies
      const apiUrl = `https://www.freelancer.com/api/users/0.1/users/${userId}?avatar=true&marketing_mobile_number=true&secure_phone=true&country_details=true&display_info=true&location_details=true&webapp=1&compact=true&new_errors=true&new_pools=true&email=true`;
      
      // Convert stored cookies to cookie string
      const cookieString = userSessionCookies.map(cookie => 
        `${cookie.name}=${cookie.value}`
      ).join('; ');
      
      console.log(`Making API request with ${userSessionCookies.length} cookies`);
      
      // Make direct HTTP request with user's session cookies
      const response = await fetch(apiUrl, {
        method: 'GET',
        headers: {
          'Cookie': cookieString,
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36',
          'Accept': 'application/json',
          'Referer': 'https://www.freelancer.com/',
          'X-Requested-With': 'XMLHttpRequest'
        }
      });
      
      console.log(`API Response status: ${response.status}`);
      
      if (!response.ok) {
        if (response.status === 401 || response.status === 403) {
          // Session expired, need fresh cookies
          userSessionCookies = [];
          cookiesLastUpdated = 0;
          
          return res.json({
            needsCookies: true,
            message: "Session expired - please update your cookies",
            instructions: [
              "1. Make sure you're still logged into Freelancer.com",
              "2. Get fresh cookies using F12 → Application → Cookies",
              "3. Paste the updated cookies below"
            ],
            note: "Your browser session may have expired"
          });
        }
        
        throw new Error(`API request failed with status ${response.status}`);
      }
      
      const jsonData = await response.json();
      console.log('Data extracted successfully using user session');
      
      // Check if we got valid user data with email
      if (jsonData && jsonData.result && jsonData.result.id) {
        res.json({
          success: true,
          data: jsonData,
          timestamp: new Date().toISOString(),
          method: 'user-browser-session',
          sessionSync: true
        });
      } else {
        res.json({
          warning: "Partial data received",
          data: jsonData,
          suggestion: "Data may be incomplete - check your browser session"
        });
      }
      
    } catch (error) {
      console.error("Error fetching freelancer user:", error);
      
      // Reset session on error
      userSessionCookies = [];
      cookiesLastUpdated = 0;
      
      const apiUrl = `https://www.freelancer.com/api/users/0.1/users/${req.params.userId}?avatar=true&marketing_mobile_number=true&secure_phone=true&country_details=true&display_info=true&location_details=true&webapp=1&compact=true&new_errors=true&new_pools=true&email=true`;
      
      res.status(500).json({ 
        error: "Failed to fetch user data automatically", 
        details: error instanceof Error ? error.message : String(error),
        needsLogin: true,
        message: "Please login and try again",
        fallback: {
          message: "Browser session may need to be reset",
          apiUrl: apiUrl,
          instructions: [
            "1. Make sure the browser window is still open",
            "2. Login to Freelancer.com",
            "3. Try fetching again"
          ]
        }
      });
    }
  });

  // Endpoint to update user's browser cookies
  app.post("/api/update-freelancer-cookies", authenticateToken, async (req: AuthenticatedRequest, res) => {
    try {
      const { cookies } = req.body;
      
      if (!cookies) {
        return res.status(400).json({ error: "Cookies are required" });
      }
      
      // Parse cookies from various formats
      let parsedCookies: any[] = [];
      
      // Handle different cookie formats
      if (typeof cookies === 'string') {
        // Handle clipboard format from DevTools
        const lines = cookies.split('\n').filter(line => line.trim());
        
        for (const line of lines) {
          const parts = line.split('\t');
          if (parts.length >= 2) {
            parsedCookies.push({
              name: parts[0],
              value: parts[parts.length - 1],
              domain: '.freelancer.com'
            });
          }
        }
      } else if (Array.isArray(cookies)) {
        parsedCookies = cookies;
      }
      
      if (parsedCookies.length === 0) {
        return res.status(400).json({ error: "No valid cookies found" });
      }
      
      userSessionCookies = parsedCookies;
      cookiesLastUpdated = Date.now();
      
      console.log(`Updated ${parsedCookies.length} cookies from user's browser session`);
      
      res.json({ 
        message: "Cookies updated successfully",
        cookieCount: parsedCookies.length,
        validUntil: new Date(cookiesLastUpdated + COOKIE_REFRESH_INTERVAL).toISOString()
      });
      
    } catch (error) {
      console.error("Failed to update cookies:", error);
      res.status(500).json({ error: "Failed to update cookies" });
    }
  });

  // Endpoint to receive cookies via bookmarklet
  app.post("/api/receive-freelancer-cookies", (req, res) => {
    try {
      const { cookies, userAgent, timestamp } = req.body;
      
      if (!cookies || !Array.isArray(cookies)) {
        return res.status(400).json({ error: "Invalid cookies data" });
      }
      
      // Store cookies for automatic API usage
      userSessionCookies = cookies;
      cookiesLastUpdated = Date.now();
      
      console.log(`Received ${cookies.length} cookies from bookmarklet`);
      
      res.json({ 
        success: true,
        message: "Cookies received successfully",
        cookieCount: cookies.length,
        validUntil: new Date(cookiesLastUpdated + COOKIE_REFRESH_INTERVAL).toISOString()
      });
      
    } catch (error) {
      console.error("Failed to receive cookies:", error);
      res.status(500).json({ error: "Failed to process cookies" });
    }
  });

  // Cookie extraction endpoint - receives cookies from popup redirect
  app.get("/api/extract-freelancer-cookies", (req, res) => {
    // Extract cookies from the request headers
    const cookieHeader = req.headers.cookie;
    
    if (cookieHeader) {
      const cookies = cookieHeader.split(';').map(cookie => {
        const [name, ...valueParts] = cookie.trim().split('=');
        return {
          name: name,
          value: valueParts.join('='),
          domain: '.freelancer.com'
        };
      }).filter(cookie => cookie.name && cookie.value);
      
      // Store the cookies temporarily with a session ID
      const sessionId = Math.random().toString(36).substring(2);
      const tempStorage = {
        cookies: cookies,
        timestamp: Date.now(),
        sessionId: sessionId
      };
      
      // Store in a temporary in-memory storage (you might want to use Redis in production)
      (global as any).tempCookieStorage = (global as any).tempCookieStorage || {};
      (global as any).tempCookieStorage[sessionId] = tempStorage;
      
      // Return a page that closes the popup and sends data back to parent
      res.send(`
        <!DOCTYPE html>
        <html>
        <head>
          <title>Cookie Extraction Complete</title>
          <style>
            body { font-family: Arial, sans-serif; text-align: center; padding: 50px; }
            .success { color: green; font-size: 18px; }
          </style>
        </head>
        <body>
          <div class="success">
            ✅ Cookies extracted successfully!<br>
            Found ${cookies.length} cookies<br>
            Closing popup...
          </div>
          <script>
            try {
              window.opener.postMessage({
                type: 'FREELANCER_COOKIES_EXTRACTED',
                sessionId: '${sessionId}',
                cookieCount: ${cookies.length}
              }, window.location.origin);
              setTimeout(() => window.close(), 2000);
            } catch (e) {
              console.log('Could not communicate with parent window');
              setTimeout(() => window.close(), 3000);
            }
          </script>
        </body>
        </html>
      `);
    } else {
      res.send(`
        <!DOCTYPE html>
        <html>
        <head>
          <title>Cookie Extraction Failed</title>
          <style>
            body { font-family: Arial, sans-serif; text-align: center; padding: 50px; }
            .error { color: red; font-size: 18px; }
          </style>
        </head>
        <body>
          <div class="error">
            ❌ No cookies found!<br>
            Please make sure you're logged into Freelancer.com<br>
            Closing popup...
          </div>
          <script>
            try {
              window.opener.postMessage({
                type: 'FREELANCER_COOKIES_FAILED'
              }, window.location.origin);
              setTimeout(() => window.close(), 3000);
            } catch (e) {
              setTimeout(() => window.close(), 4000);
            }
          </script>
        </body>
        </html>
      `);
    }
  });

  // Endpoint to retrieve extracted cookies by session ID
  app.get("/api/get-extracted-cookies/:sessionId", authenticateToken, (req, res) => {
    const { sessionId } = req.params;
    const tempStorage = (global as any).tempCookieStorage?.[sessionId];
    
    if (tempStorage) {
      // Check if the session is not too old (5 minutes max)
      const now = Date.now();
      if (now - tempStorage.timestamp < 5 * 60 * 1000) {
        // Clean up the temporary storage
        delete (global as any).tempCookieStorage[sessionId];
        
        res.json({
          success: true,
          cookies: tempStorage.cookies,
          cookieCount: tempStorage.cookies.length
        });
      } else {
        res.status(400).json({ error: "Session expired" });
      }
    } else {
      res.status(404).json({ error: "Session not found" });
    }
  });

  // Global headless browser service
  let headlessBrowser: any = null;
  let headlessPage: any = null;
  let autoServiceActive = false;
  let autoSyncInterval: any = null;

  // Initialize automatic headless service on server start
  async function initializeHeadlessService() {
    const puppeteer = await import('puppeteer');
    
    try {
      console.log('🚀 Initializing headless Freelancer service...');
      
      headlessBrowser = await puppeteer.default.launch({
        headless: true, // Fully headless - no UI
        args: [
          '--no-sandbox',
          '--disable-setuid-sandbox',
          '--disable-dev-shm-usage',
          '--disable-web-security',
          '--disable-features=VizDisplayCompositor',
          '--disable-gpu',
          '--no-first-run',
          '--no-zygote',
          '--disable-extensions'
        ],
        userDataDir: './headless-freelancer-session' // Persistent session
      });
      
      headlessPage = await headlessBrowser.newPage();
      await headlessPage.setUserAgent('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36');
      
      // Navigate to Freelancer.com and wait
      await headlessPage.goto('https://www.freelancer.com/', { 
        waitUntil: 'networkidle2',
        timeout: 30000 
      });
      
      autoServiceActive = true;
      console.log('✅ Headless Freelancer service initialized');
      
      // Start automatic cookie sync every 5 seconds
      autoSyncInterval = setInterval(async () => {
        try {
          if (!headlessPage || headlessPage.isClosed()) {
            clearInterval(autoSyncInterval);
            autoServiceActive = false;
            await restartHeadlessService();
            return;
          }
          
          // Extract cookies from headless browser
          const cookies = await headlessPage.cookies();
          const freelancerCookies = cookies
            .filter(cookie => cookie.domain.includes('freelancer.com'))
            .map(cookie => ({
              name: cookie.name,
              value: cookie.value,
              domain: cookie.domain
            }));
          
          if (freelancerCookies.length > 5) { // Only update if we have substantial cookies
            userSessionCookies = freelancerCookies;
            cookiesLastUpdated = Date.now();
            console.log(`🔄 Auto-synced ${freelancerCookies.length} cookies from headless service`);
          }
          
          // Keep the page alive by checking current URL
          try {
            const currentUrl = await headlessPage.url();
            if (!currentUrl.includes('freelancer.com')) {
              await headlessPage.goto('https://www.freelancer.com/', { 
                waitUntil: 'networkidle2',
                timeout: 10000 
              });
            }
          } catch (error) {
            console.log('Page navigation error:', error.message);
          }
          
        } catch (error) {
          console.log('Auto-sync error:', error.message);
          await restartHeadlessService();
        }
      }, 5000); // Every 5 seconds
      
    } catch (error) {
      console.error('Failed to initialize headless service:', error);
      setTimeout(initializeHeadlessService, 10000); // Retry in 10 seconds
    }
  }

  // Restart headless service if it crashes
  async function restartHeadlessService() {
    try {
      console.log('🔄 Restarting headless service...');
      autoServiceActive = false;
      
      if (autoSyncInterval) {
        clearInterval(autoSyncInterval);
      }
      
      if (headlessBrowser) {
        await headlessBrowser.close();
      }
      
      setTimeout(initializeHeadlessService, 5000); // Restart after 5 seconds
    } catch (error) {
      console.error('Error restarting service:', error);
    }
  }

  // Endpoint to receive cookies from user's browser
  app.post("/api/inject-browser-cookies", authenticateToken, async (req: AuthenticatedRequest, res) => {
    try {
      const { cookies, source = 'manual' } = req.body;
      
      if (!cookies || !Array.isArray(cookies)) {
        return res.status(400).json({ error: "Invalid cookies data" });
      }
      
      console.log(`📥 Received ${cookies.length} cookies from ${source}`);
      
      // Filter for Freelancer cookies only
      const freelancerCookies = cookies.filter(cookie => 
        cookie.domain && cookie.domain.includes('freelancer.com')
      );
      
      if (freelancerCookies.length === 0) {
        return res.status(400).json({ error: "No Freelancer.com cookies found" });
      }
      
      // If headless service is active, inject cookies into it
      if (headlessPage && !headlessPage.isClosed()) {
        try {
          // Clear existing cookies first
          await headlessPage.deleteCookie(...await headlessPage.cookies());
          
          // Set new cookies in headless browser
          for (const cookie of freelancerCookies) {
            try {
              await headlessPage.setCookie({
                name: cookie.name,
                value: cookie.value,
                domain: cookie.domain.startsWith('.') ? cookie.domain : `.${cookie.domain}`,
                path: cookie.path || '/',
                secure: cookie.secure || false,
                httpOnly: cookie.httpOnly || false
              });
            } catch (cookieError) {
              console.log(`Failed to set cookie ${cookie.name}:`, cookieError.message);
            }
          }
          
          // Navigate to refresh the session
          await headlessPage.goto('https://www.freelancer.com/', { 
            waitUntil: 'networkidle2',
            timeout: 15000 
          });
          
          console.log(`✅ Successfully injected ${freelancerCookies.length} cookies into headless browser`);
        } catch (error) {
          console.log('Error injecting cookies into headless browser:', error.message);
        }
      }
      
      // Also update our cookie storage
      userSessionCookies = freelancerCookies.map(cookie => ({
        name: cookie.name,
        value: cookie.value,
        domain: cookie.domain
      }));
      cookiesLastUpdated = Date.now();
      
      res.json({ 
        success: true, 
        cookieCount: freelancerCookies.length,
        message: "Cookies injected successfully into headless service!",
        injectedIntoHeadless: headlessPage && !headlessPage.isClosed()
      });
      
    } catch (error) {
      console.error("Failed to inject cookies:", error);
      res.status(500).json({ 
        error: "Failed to inject cookies",
        details: error instanceof Error ? error.message : String(error)
      });
    }
  });

  // Endpoint to manually initialize headless service
  app.post("/api/start-headless-service", authenticateToken, async (req: AuthenticatedRequest, res) => {
    try {
      if (autoServiceActive) {
        return res.json({
          success: true,
          message: "🟢 Headless service is already running automatically!\n\n✅ Syncing cookies every 5 seconds\n✅ Fully automated - no manual steps needed\n✅ Email data requests work instantly\n\n💡 To sync your logged-in session, use the 'Copy Browser Cookies' button."
        });
      }
      
      // Force restart the service
      await restartHeadlessService();
      
      // Wait a bit for service to start
      setTimeout(() => {
        res.json({
          success: true,
          message: "🚀 Headless service started!\n\n🔹 Running 100% automatically in background\n🔹 No browser windows - completely invisible\n🔹 Syncs cookies every 5 seconds\n🔹 Auto-recovers from errors\n🔹 Email data fetching ready!\n\n💡 Next step: Use 'Copy Browser Cookies' to sync your logged-in session!"
        });
      }, 3000);
      
    } catch (error) {
      console.error("Failed to start headless service:", error);
      res.status(500).json({ 
        error: "Failed to start headless service",
        details: error instanceof Error ? error.message : String(error)
      });
    }
  });

  // Auto-initialize headless service on server start
  setTimeout(initializeHeadlessService, 2000);

  // Endpoint to check session status
  app.get("/api/freelancer-session-status", authenticateToken, async (req: AuthenticatedRequest, res) => {
    const now = Date.now();
    const isValid = userSessionCookies.length > 0 && (now - cookiesLastUpdated) < COOKIE_REFRESH_INTERVAL;
    
    res.json({
      hasValidSession: isValid,
      cookieCount: userSessionCookies.length,
      lastUpdated: cookiesLastUpdated > 0 ? new Date(cookiesLastUpdated).toISOString() : null,
      validUntil: isValid ? new Date(cookiesLastUpdated + COOKIE_REFRESH_INTERVAL).toISOString() : null,
      autoBrowserActive: autoBrowserActive,
      message: isValid ? "Ready for automatic fetching" : "Cookie update required"
    });
  });

  const httpServer = createServer(app);
  
  // WebSocket Server Setup
  const wss = new WebSocketServer({ server: httpServer, path: '/ws' });
  
  // Store active connections
  const connections = new Map<string, WebSocket>();
  const adminConnections = new Set<WebSocket>();

  // Broadcast function to send messages to specific visitor
  function broadcastToVisitor(visitorId: string, data: any) {
    const visitorWs = connections.get(visitorId);
    if (visitorWs && visitorWs.readyState === WebSocket.OPEN) {
      visitorWs.send(JSON.stringify(data));
    }
  }

  // Broadcast function to send notifications to all admins
  function broadcastToAdmins(data: any) {
    adminConnections.forEach(ws => {
      if (ws.readyState === WebSocket.OPEN) {
        ws.send(JSON.stringify(data));
      }
    });
  }

  wss.on('connection', (ws, req) => {
    const url = new URL(req.url!, `http://${req.headers.host}`);
    const type = url.searchParams.get('type'); // 'visitor' or 'admin'
    const visitorId = url.searchParams.get('visitorId');
    const token = url.searchParams.get('token');

    if (type === 'admin') {
      // Verify admin token
      if (!token) {
        ws.close(1008, 'No token provided');
        return;
      }
      
      try {
        jwt.verify(token, JWT_SECRET);
        adminConnections.add(ws);
        console.log('Admin connected to WebSocket');
      } catch (error) {
        ws.close(1008, 'Invalid token');
        return;
      }
    } else if (type === 'visitor' && visitorId) {
      // Store visitor connection
      connections.set(visitorId, ws);
      console.log(`Visitor ${visitorId} connected to WebSocket`);
      
      // Update visitor status to online
      storage.updateVisitor(visitorId, { 
        status: 'online', 
        lastSeen: new Date(),
        sessionId: visitorId 
      });
      
      // Notify admins of new visitor
      broadcastToAdmins({
        type: 'visitor_connected',
        data: { visitorId, status: 'online' }
      });
    }

    ws.on('message', async (data) => {
      try {
        const message = JSON.parse(data.toString());
        
        if (type === 'visitor' && visitorId) {
          // Handle visitor messages
          if (message.type === 'chat_message') {
            const messageData = {
              visitorId,
              message: message.content,
              senderType: "visitor" as const,
              senderUserId: null,
              isRead: false
            };
            
            const chatMessage = await storage.createChatMessage(messageData);
            
            // Update visitor's unread message status
            await storage.updateVisitor(visitorId, { 
              hasUnreadMessages: true,
              lastMessageAt: new Date()
            });
            
            // Broadcast to admins
            broadcastToAdmins({
              type: 'new_message',
              data: { visitorId, message: chatMessage }
            });
          }
        } else if (type === 'admin') {
          // Handle admin messages (already handled via REST API)
          // This could be used for typing indicators, etc.
        }
      } catch (error) {
        console.error('WebSocket message error:', error);
      }
    });

    ws.on('close', () => {
      if (type === 'admin') {
        adminConnections.delete(ws);
        console.log('Admin disconnected from WebSocket');
      } else if (type === 'visitor' && visitorId) {
        connections.delete(visitorId);
        console.log(`Visitor ${visitorId} disconnected from WebSocket`);
        
        // Update visitor status to offline
        storage.updateVisitor(visitorId, { 
          status: 'offline', 
          lastSeen: new Date() 
        });
        
        // Notify admins of visitor disconnect
        broadcastToAdmins({
          type: 'visitor_disconnected',
          data: { visitorId, status: 'offline' }
        });
      }
    });

    ws.on('error', (error) => {
      console.error('WebSocket error:', error);
    });
  });

  return httpServer;
}
