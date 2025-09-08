import { sql } from "drizzle-orm";
import { pgTable, text, varchar, timestamp, integer, boolean, jsonb } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

export const users = pgTable("users", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  username: text("username").notNull().unique(),
  password: text("password").notNull(),
  createdAt: timestamp("created_at").defaultNow(),
});

export const sessions = pgTable("sessions", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").references(() => users.id).notNull(),
  token: text("token").notNull(),
  expiresAt: timestamp("expires_at").notNull(),
  createdAt: timestamp("created_at").defaultNow(),
});

export const projects = pgTable("projects", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  freelancerId: integer("freelancer_id").notNull(),
  ownerId: integer("owner_id").notNull(),
  title: text("title").notNull(),
  description: text("description"),
  type: text("type"),
  currency: jsonb("currency"),
  budget: jsonb("budget"),
  bid_stats: jsonb("bid_stats"),
  submitdate: timestamp("submitdate"),
  featured: boolean("featured").default(false),
  urgent: boolean("urgent").default(false),
  // Project owner information and additional data
  ownerData: jsonb("owner_data"),
  jobs: jsonb("jobs"), // Skills/technologies
  // Client contact details for lead management
  clientName: text("client_name"),
  clientEmail: text("client_email"),
  clientPhone: text("client_phone"),
  facebookUrl: text("facebook_url"),
  linkedinUrl: text("linkedin_url"),
  otherUrl: text("other_url"),
  leadStatus: text("lead_status").default("New"), // New, Reached, Not Reached, Connected, Cancelled, Converted, Callback
  leadSource: text("lead_source"), // Freelance, Manual, Referral, etc.
  note: text("note"), // Notes for the lead
  userId: varchar("user_id").references(() => users.id).notNull(),
  createdAt: timestamp("created_at").defaultNow(),
});

export const flClients = pgTable("fl_clients", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  username: text("username").notNull(),
  userId: varchar("user_id").references(() => users.id).notNull(),
  createdAt: timestamp("created_at").defaultNow(),
});

export const myLeads = pgTable("my_leads", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  // Contact Details
  name: text("name"),
  email: text("email"),
  phone: text("phone"),
  // Social Media URLs - array of {name, url} objects
  socialMediaUrls: jsonb("social_media_urls").default(sql`'[]'::jsonb`),
  // Lead Management
  leadSource: text("lead_source").default("Manual"), // Manual, Freelance, Referral, Website, Social Media, Other
  status: text("status").default("New"), // New, Reached, Not Reached, Connected, Cancelled, Converted, Callback
  note: text("note"),
  // Additional Info - array of {label, value} objects
  additionalInfo: jsonb("additional_info").default(sql`'[]'::jsonb`),
  userId: varchar("user_id").references(() => users.id).notNull(),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const visitors = pgTable("visitors", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  // Visitor Detection Data
  ipAddress: text("ip_address").notNull(),
  location: jsonb("location"), // { city, country, region, etc. }
  userAgent: text("user_agent"),
  deviceInfo: jsonb("device_info"), // { browser, os, device type, etc. }
  // Authentication Data
  email: text("email"), // Email from Gmail OAuth
  name: text("name"), // Full name from Gmail OAuth
  googleId: text("google_id"), // Google user ID
  profileImage: text("profile_image"), // Profile picture URL
  isAuthenticated: boolean("is_authenticated").default(false),
  // Status and Management
  status: text("status").default("online"), // online, offline
  lastSeen: timestamp("last_seen").defaultNow(),
  sessionId: text("session_id"), // WebSocket session ID
  // Chat state
  hasUnreadMessages: boolean("has_unread_messages").default(false),
  lastMessageAt: timestamp("last_message_at"),
  createdAt: timestamp("created_at").defaultNow(),
});

export const chatMessages = pgTable("chat_messages", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  visitorId: varchar("visitor_id").references(() => visitors.id).notNull(),
  // Message content
  message: text("message").notNull(),
  senderType: text("sender_type").notNull(), // 'visitor' or 'admin'
  senderUserId: varchar("sender_user_id").references(() => users.id), // Only for admin messages
  // Status tracking
  isRead: boolean("is_read").default(false),
  readAt: timestamp("read_at"),
  createdAt: timestamp("created_at").defaultNow(),
});

export const insertUserSchema = createInsertSchema(users).pick({
  username: true,
  password: true,
});

export const loginSchema = z.object({
  username: z.string().min(1, "Username is required"),
  password: z.string().min(1, "Password is required"),
});

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, "Current password is required"),
  newPassword: z.string().min(8, "New password must be at least 8 characters"),
  confirmPassword: z.string().min(1, "Please confirm your password"),
}).refine((data) => data.newPassword === data.confirmPassword, {
  message: "Passwords don't match",
  path: ["confirmPassword"],
});

export const insertProjectSchema = createInsertSchema(projects).omit({
  id: true,
  userId: true,
  createdAt: true,
}).extend({
  submitdate: z.string().transform(val => val ? new Date(val) : null).nullable()
});

export const insertFlClientSchema = createInsertSchema(flClients).omit({
  id: true,
  userId: true,
  createdAt: true,
});

export const insertMyLeadSchema = createInsertSchema(myLeads).omit({
  id: true,
  userId: true,
  createdAt: true,
  updatedAt: true,
});

export const insertVisitorSchema = createInsertSchema(visitors).omit({
  id: true,
  createdAt: true,
});

export const insertChatMessageSchema = createInsertSchema(chatMessages).omit({
  id: true,
  createdAt: true,
  readAt: true,
});

export type InsertUser = z.infer<typeof insertUserSchema>;
export type User = typeof users.$inferSelect;
export type Session = typeof sessions.$inferSelect;
export type Project = typeof projects.$inferSelect;
export type InsertProject = z.infer<typeof insertProjectSchema>;
export type FlClient = typeof flClients.$inferSelect;
export type InsertFlClient = z.infer<typeof insertFlClientSchema>;
export type MyLead = typeof myLeads.$inferSelect;
export type InsertMyLead = z.infer<typeof insertMyLeadSchema>;
export type Visitor = typeof visitors.$inferSelect;
export type InsertVisitor = z.infer<typeof insertVisitorSchema>;
export type ChatMessage = typeof chatMessages.$inferSelect;
export type InsertChatMessage = z.infer<typeof insertChatMessageSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
export type ChangePasswordInput = z.infer<typeof changePasswordSchema>;
