# Overview

This is a comprehensive freelancer project management and lead tracking application. Users can explore projects from Freelancer API, save them as leads with client contact information, and manage outreach efforts for social media client acquisition. The app features project exploration with infinite scroll and a sophisticated lead management system with contact tracking and status monitoring.

Built with React frontend and Express.js backend, featuring user authentication and an admin dashboard. The application implements a session-based authentication system with JWT tokens and provides a modern UI using shadcn/ui components.

# User Preferences

Preferred communication style: Simple, everyday language.

# System Architecture

## Frontend Architecture
- **Framework**: React 18 with TypeScript using Vite as the build tool
- **Routing**: Wouter for client-side routing with protected routes
- **State Management**: TanStack Query for server state management and React Context for authentication state
- **UI Components**: shadcn/ui component library built on Radix UI primitives
- **Styling**: Tailwind CSS with CSS variables for theming
- **Form Handling**: React Hook Form with Zod validation schemas

## Backend Architecture
- **Framework**: Express.js with TypeScript
- **Authentication**: JWT-based session management with bcrypt for password hashing
- **Database**: PostgreSQL with Drizzle ORM for database operations
- **Session Storage**: Dual storage strategy - in-memory storage for development with PostgreSQL sessions for production
- **API Design**: RESTful endpoints with centralized error handling and request logging middleware

## Database Schema
- **Users Table**: Stores user credentials (id, username, hashed password, timestamps)
- **Sessions Table**: Manages active user sessions with token storage and expiration tracking
- **Projects Table**: Stores saved project leads with comprehensive client contact information, lead status tracking, and lead source management
- **Database Migrations**: Drizzle Kit for schema management and migrations

## Lead Management System
- **Project Exploration**: Integration with Freelancer API for discovering potential projects with infinite scroll
- **Lead Capture**: Ability to save projects as leads with automatic "Freelance" source tagging
- **Contact Management**: Comprehensive client contact fields (name, email, phone, Facebook, LinkedIn, other URLs)
- **Status Tracking**: 6-status lead pipeline (New, Reached, Not Reached, Connected, Cancelled, Converted)
- **Source Tracking**: Lead source categorization (Manual, Freelance, Referral, Website, Social Media, Other)
- **Dual-Mode Interface**: Simplified list view with detailed side popup for comprehensive lead data
- **Advanced Filtering**: Filter leads by status and source on the main leads page

## Authentication Flow
- **Login Process**: Username/password validation against database with JWT token generation
- **Session Management**: Server-side session storage with configurable token expiration
- **Route Protection**: Client-side route guards and server-side middleware for API protection
- **Password Management**: Secure password change functionality with current password verification

## Development Setup
- **Build System**: Vite for frontend development with HMR support
- **TypeScript**: Strict type checking across frontend, backend, and shared schemas
- **Path Aliases**: Configured import aliases for clean code organization
- **Development Server**: Integrated Vite dev server with Express API proxy

# External Dependencies

## Database Services
- **Neon Database**: Serverless PostgreSQL database (@neondatabase/serverless)
- **Drizzle ORM**: Type-safe database operations with PostgreSQL dialect

## UI and Styling
- **Radix UI**: Comprehensive component primitives for accessibility and functionality
- **Tailwind CSS**: Utility-first CSS framework with custom design system
- **Lucide React**: Icon library for consistent iconography

## Authentication and Security
- **bcrypt**: Password hashing for secure credential storage
- **jsonwebtoken**: JWT token generation and verification
- **connect-pg-simple**: PostgreSQL session store for Express sessions

## Development Tools
- **Replit Integration**: Custom Vite plugins for Replit development environment
- **TanStack Query**: Server state management and caching
- **React Hook Form**: Form validation and state management
- **Zod**: Runtime type validation and schema definition

## Build and Deployment
- **esbuild**: Fast JavaScript bundler for production builds
- **tsx**: TypeScript execution for development server
- **PostCSS**: CSS processing with Tailwind and Autoprefixer