import type { Express, Request } from "express";
import type { Server } from "http";
import type { Session } from "express-session";
import bcrypt from "bcrypt";

interface AuthenticatedSession extends Session {
  userId?: string;
  draftProjectId?: string;
}
import { storage } from "./storage";
import { api, errorSchemas } from "@shared/routes";
import { z } from "zod";
import { promptQuestions, updateCampaignSchema } from "@shared/schema";
import { db } from "./db";
import { registerImageRoutes } from "./replit_integrations/image";
import { generateImage, ai } from "./replit_integrations/image/client";
import { registerObjectStorageRoutes, ObjectStorageService } from "./replit_integrations/object_storage";
import { sendSMS, sendMMS, verifyTwilioWebhook } from "./replit_integrations/twilio/twilioClient";
import { registerStripeRoutes } from "./replit_integrations/stripe/routes";
import { startCleanupJobs, compilationQueue, startEmailReminderJobs } from "./jobs";
import { shopifyService } from "./shopify";
import { notifyNewProject, notifyNewPayment, sendOrganizationInvite, sendContributorInvite, sendBulkContributorInvites, sendSubmissionNotification, sendDeadlineReminder, sendClosingAlert, sendCompletionEmail, sendWelcomeEmail, sendPostDeadlineReminder, sendPasswordResetEmail, sendPasswordChangedEmail, sendEmailVerificationCode, sendEmailVerificationLink, sendAddressRequiredNotification } from "./email";
import { generateSubtitlesForCompilation } from "./services/transcription";
import { processVideoForCompatibility, transcodeLocalFile } from "./videoProcessing";
import multer from "multer";
import path from "path";
import { randomUUID } from "crypto";
import fs from "fs";
import ffmpeg from "fluent-ffmpeg";
import ffmpegStatic from "ffmpeg-static";
import { sql, eq, and, gte, lte, count } from "drizzle-orm";
import { projects, pageViews, organizations } from "@shared/schema";

// Initialize object storage service
const objectStorageService = new ObjectStorageService();

// Helper to get local file path for videos (downloads cloud videos to temp if needed)
async function getLocalVideoPath(videoUrl: string, projectId: string, index: number): Promise<string> {
  // If it's a cloud storage path, download to temp file
  if (videoUrl.startsWith('/objects/')) {
    // Ensure project directory and temp_downloads exist
    const projectDir = path.join(uploadDir, projectId);
    if (!fs.existsSync(projectDir)) {
      fs.mkdirSync(projectDir, { recursive: true });
    }
    const tempDir = path.join(projectDir, 'temp_downloads');
    if (!fs.existsSync(tempDir)) {
      fs.mkdirSync(tempDir, { recursive: true });
    }
    
    // Download from cloud storage
    const objectFile = await objectStorageService.getObjectEntityFile(videoUrl);
    const [metadata] = await objectFile.getMetadata();
    const [buffer] = await objectFile.download();
    
    // Determine extension from content type or use mp4 as default
    const contentType = metadata.contentType || 'video/mp4';
    let ext = '.mp4';
    if (contentType.includes('webm')) ext = '.webm';
    else if (contentType.includes('quicktime') || contentType.includes('mov')) ext = '.mov';
    else if (contentType.includes('avi')) ext = '.avi';
    
    const tempPath = path.join(tempDir, `cloud_video_${index}${ext}`);
    fs.writeFileSync(tempPath, buffer);
    
    return tempPath;
  }
  
  // Local file - extract path from URL
  if (videoUrl.startsWith('/uploads/')) {
    return path.join(uploadDir, projectId, path.basename(videoUrl));
  }
  
  return videoUrl;
}

// Helper to cleanup temp directories
function cleanupTempDirectories(projectId: string) {
  try {
    const tempDownloadsDir = path.join(uploadDir, projectId, 'temp_downloads');
    if (fs.existsSync(tempDownloadsDir)) {
      fs.rmSync(tempDownloadsDir, { recursive: true, force: true });
    }
    const tempValentineDir = path.join(uploadDir, projectId, 'temp_valentine');
    if (fs.existsSync(tempValentineDir)) {
      fs.rmSync(tempValentineDir, { recursive: true, force: true });
    }
  } catch (e) {
    console.log("Temp cleanup warning:", e);
  }
}

// Configure ffmpeg path
if (ffmpegStatic) {
  ffmpeg.setFfmpegPath(ffmpegStatic);
}

// Helper to check if a user can access/edit a project
// Returns true if user is project owner OR is an admin of the project's organization
async function canUserAccessProject(userId: string, project: { ownerId: string | null; organizationId: string | null }): Promise<boolean> {
  // Check if user is the project owner
  if (project.ownerId === userId) {
    return true;
  }
  
  // Check if project belongs to an organization and user is an admin of that organization
  if (project.organizationId) {
    const membership = await storage.getOrganizationMember(project.organizationId, userId);
    if (membership && membership.role === 'admin') {
      return true;
    }
  }
  
  return false;
}

// Configure multer for video uploads
const uploadDir = path.join(process.cwd(), "uploads");
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

const videoStorage = multer.diskStorage({
  destination: (req, file, cb) => {
    // Always upload to temp first, we'll move it after project lookup
    const tempDir = path.join(uploadDir, "temp");
    if (!fs.existsSync(tempDir)) {
      fs.mkdirSync(tempDir, { recursive: true });
    }
    cb(null, tempDir);
  },
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname) || ".webm";
    cb(null, `${randomUUID()}${ext}`);
  }
});

const upload = multer({
  storage: videoStorage,
  limits: { fileSize: 500 * 1024 * 1024 }, // 500MB limit
  fileFilter: (req, file, cb) => {
    // Accept video files - check mimetype and also accept common video extensions
    const videoMimeTypes = ['video/', 'application/octet-stream'];
    const videoExtensions = ['.mp4', '.webm', '.mov', '.avi', '.mkv', '.m4v'];
    const ext = path.extname(file.originalname).toLowerCase();
    
    const isVideoMime = videoMimeTypes.some(type => file.mimetype.startsWith(type));
    const isVideoExt = videoExtensions.includes(ext);
    
    console.log(`Upload file filter: name=${file.originalname}, mimetype=${file.mimetype}, ext=${ext}`);
    
    if (isVideoMime || isVideoExt) {
      cb(null, true);
    } else {
      cb(new Error(`Only video files are allowed. Received: ${file.mimetype}`));
    }
  }
});

// Separate multer config for image uploads (logos, etc.)
const imageUpload = multer({
  storage: videoStorage,
  limits: { fileSize: 10 * 1024 * 1024 }, // 10MB limit for images
  fileFilter: (req, file, cb) => {
    const imageMimeTypes = ['image/jpeg', 'image/png', 'image/gif', 'image/webp'];
    if (imageMimeTypes.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error(`Only image files are allowed. Received: ${file.mimetype}`));
    }
  }
});

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function isValidUUID(id: string): boolean {
  return UUID_REGEX.test(id);
}

// Generate a 6-digit verification code
// Returns "000000" when Twilio is not configured (for development/testing)
function generateVerificationCode(): string {
  const hasTwilio = process.env.TWILIO_ACCOUNT_SID && process.env.TWILIO_AUTH_TOKEN && process.env.TWILIO_PHONE_NUMBER;
  if (!hasTwilio) {
    return "000000";
  }
  return Math.floor(100000 + Math.random() * 900000).toString();
}

const thumbnailCache = new Map<string, { data: Buffer; timestamp: number }>();
const THUMBNAIL_CACHE_TTL = 3600000;

export async function registerRoutes(
  httpServer: Server,
  app: Express
): Promise<Server> {

  app.get("/api/video-poster/*", async (req, res) => {
    try {
      const videoPath = "/" + req.params[0];
      if (!videoPath.startsWith("/objects/") && !videoPath.startsWith("/public-objects/")) {
        return res.status(400).json({ error: "Invalid video path" });
      }

      const cached = thumbnailCache.get(videoPath);
      if (cached && Date.now() - cached.timestamp < THUMBNAIL_CACHE_TTL) {
        res.set({
          "Content-Type": "image/jpeg",
          "Cache-Control": "public, max-age=86400",
          "Content-Length": cached.data.length.toString(),
        });
        return res.send(cached.data);
      }

      const objectFile = videoPath.startsWith("/public-objects/")
        ? await objectStorageService.getPublicObjectEntityFile(videoPath)
        : await objectStorageService.getObjectEntityFile(videoPath);
      const [buffer] = await objectFile.download();

      const tmpInput = path.join("/tmp", `poster_in_${randomUUID()}.mp4`);
      const tmpOutput = path.join("/tmp", `poster_out_${randomUUID()}.jpg`);
      fs.writeFileSync(tmpInput, buffer);

      await new Promise<void>((resolve, reject) => {
        ffmpeg(tmpInput)
          .seekInput(0.1)
          .frames(1)
          .outputOptions(["-q:v", "8", "-vf", "scale=480:-2"])
          .output(tmpOutput)
          .on("end", () => resolve())
          .on("error", (err: Error) => reject(err))
          .run();
      });

      const posterBuffer = fs.readFileSync(tmpOutput);

      try { fs.unlinkSync(tmpInput); } catch {}
      try { fs.unlinkSync(tmpOutput); } catch {}

      thumbnailCache.set(videoPath, { data: posterBuffer, timestamp: Date.now() });

      if (thumbnailCache.size > 200) {
        const oldest = [...thumbnailCache.entries()]
          .sort((a, b) => a[1].timestamp - b[1].timestamp)
          .slice(0, 50);
        for (const [key] of oldest) {
          thumbnailCache.delete(key);
        }
      }

      res.set({
        "Content-Type": "image/jpeg",
        "Cache-Control": "public, max-age=86400",
        "Content-Length": posterBuffer.length.toString(),
      });
      res.send(posterBuffer);
    } catch (error) {
      console.error("[Video Poster] Error generating poster:", error);
      res.status(404).json({ error: "Could not generate poster" });
    }
  });

  // === OG Meta for Social Media Crawlers ===
  // This middleware serves OG-injected HTML for social media crawlers (Facebook, Twitter, etc.)
  // Must run before Vite takes over in development mode
  app.get("/c/:token", async (req, res, next) => {
    const userAgent = req.headers["user-agent"] || "";
    
    // Common social media and crawler user agents
    const crawlerPatterns = [
      "facebookexternalhit",
      "Facebot",
      "Twitterbot",
      "LinkedInBot",
      "Slackbot",
      "WhatsApp",
      "TelegramBot",
      "Discordbot",
      "Pinterest",
      "bot",
      "crawl",
      "spider",
      "curl",
      "wget",
    ];
    
    const isCrawler = crawlerPatterns.some(pattern => 
      userAgent.toLowerCase().includes(pattern.toLowerCase())
    );
    
    if (!isCrawler) {
      // Not a crawler, let Vite/static handler serve the SPA
      return next();
    }
    
    try {
      const { getContributorPageOGMeta, injectOGMetaTags } = await import("./og-meta");
      const baseUrl = process.env.PUBLIC_BASE_URL?.replace(/\/$/, '') || 'https://103legacy.com';
      const ogMeta = await getContributorPageOGMeta(req.params.token, baseUrl);
      
      if (!ogMeta) {
        return next();
      }
      
      // Read the index.html template
      const fsModule = await import("fs");
      const pathModule = await import("path");
      const { fileURLToPath } = await import("url");
      
      // Get __dirname equivalent for ES modules
      const __filename = fileURLToPath(import.meta.url);
      const __dirname = pathModule.dirname(__filename);
      
      // In development, read from client/index.html; in production, from dist/public/index.html
      let indexPath: string;
      if (process.env.NODE_ENV === "production") {
        indexPath = pathModule.resolve(__dirname, "public", "index.html");
      } else {
        indexPath = pathModule.resolve(__dirname, "..", "client", "index.html");
      }
      
      if (!fsModule.existsSync(indexPath)) {
        return next();
      }
      
      let html = await fsModule.promises.readFile(indexPath, "utf-8");
      html = injectOGMetaTags(html, ogMeta);
      
      res.set("Content-Type", "text/html");
      res.set("Cache-Control", "no-cache, no-store, must-revalidate");
      res.send(html);
    } catch (error) {
      console.error("Error serving OG meta for crawler:", error);
      next();
    }
  });

  // === Authentication ===
  const phoneRegex = /^\+?[1-9]\d{6,14}$/;
  
  app.post("/api/auth/signup", async (req, res) => {
    try {
      const { name, phone, password } = req.body;
      if (!name || typeof name !== "string" || name.trim().length < 1) {
        return res.status(400).json({ message: "Valid name is required" });
      }
      if (!phone || typeof phone !== "string" || !phoneRegex.test(phone.replace(/[\s\-()]/g, ""))) {
        return res.status(400).json({ message: "Valid phone number is required" });
      }

      // Check if user already exists
      const existingProfile = await storage.getProfileByPhone(phone);
      if (existingProfile) {
        return res.status(400).json({ message: "An account with this phone number already exists. Please log in." });
      }

      // If password provided, create account directly (skip SMS verification)
      if (password && typeof password === "string" && password.length >= 6) {
        const passwordHash = await bcrypt.hash(password, 10);
        const email = `${phone.replace(/\D/g, "")}@phone.local`;
        const profile = await storage.createProfile({
          fullName: name.trim(),
          email,
          phone,
          role: "owner",
          passwordHash,
        });

        const session = req.session as AuthenticatedSession;
        
        // Claim any draft project from this session
        let claimedProjectId: string | null = null;
        if (session.draftProjectId) {
          const draftProject = await storage.getProject(session.draftProjectId);
          if (draftProject && !draftProject.ownerId) {
            await storage.claimDraftProject(session.draftProjectId, profile.id);
            claimedProjectId = session.draftProjectId;
            console.log(`[Auth] Claimed draft project ${session.draftProjectId} for user ${profile.id}`);
            
            // Send welcome email with project link (only if user has real email)
            if (profile.email && !profile.email.endsWith('@phone.local')) {
              const projectToken = await storage.getProjectToken(session.draftProjectId);
              if (projectToken) {
                sendWelcomeEmail({
                  toEmail: profile.email,
                  toName: profile.fullName,
                  projectId: draftProject.id,
                  projectToken,
                  recipientName: draftProject.recipientFullName,
                  occasionType: draftProject.occasionType,
                }).catch(err => console.error('[Email] Failed to send welcome email:', err));
              }
            }
          }
          delete session.draftProjectId;
        }

        session.userId = profile.id;
        await new Promise<void>((resolve, reject) => {
          req.session.save((err) => {
            if (err) reject(err);
            else resolve();
          });
        });

        const userProjects = await storage.getProjectsByOwnerId(profile.id);
        const firstProjectId = claimedProjectId || (userProjects.length > 0 ? userProjects[0].id : null);

        return res.json({ 
          success: true, 
          authenticated: true,
          user: { id: profile.id, fullName: profile.fullName, phone: profile.phone },
          firstProjectId,
          projectCount: userProjects.length
        });
      }

      // Otherwise use SMS verification flow
      // Generate and store verification code
      const code = generateVerificationCode();
      const expiresAt = new Date(Date.now() + 10 * 60 * 1000); // 10 minutes
      await storage.createVerificationCode(phone, code, expiresAt);

      // Send SMS via Twilio
      const smsResult = await sendSMS(phone, `Your 103Legacy verification code is: ${code}. This code expires in 10 minutes.`);
      if (!smsResult.success) {
        console.error(`[SMS] Failed to send verification code to ${phone}:`, smsResult.error);
      }

      res.json({ success: true, message: "Verification code sent" });
    } catch (error) {
      console.error("Signup error:", error);
      res.status(500).json({ message: "Failed to send verification code" });
    }
  });

  // Email-based signup - Send verification link
  app.post("/api/auth/email-signup", async (req, res) => {
    try {
      const { name, email, password } = req.body;
      if (!name || typeof name !== "string" || name.trim().length < 1) {
        return res.status(400).json({ message: "Name is required" });
      }
      if (!email || typeof email !== "string" || !email.includes("@")) {
        return res.status(400).json({ message: "Valid email is required" });
      }
      if (!password || typeof password !== "string" || password.length < 6) {
        return res.status(400).json({ message: "Password must be at least 6 characters" });
      }

      const normalizedEmail = email.toLowerCase();
      
      // Check if user already has a complete account
      const existingProfile = await storage.getProfileByEmail(normalizedEmail);
      if (existingProfile && existingProfile.passwordHash) {
        return res.status(400).json({ message: "An account with this email already exists. Please log in instead." });
      }

      // Generate verification token and store pending signup
      const token = randomUUID();
      const passwordHash = await bcrypt.hash(password, 10);
      const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000); // 24 hours
      
      // Capture any draft project from the session to associate with the pending signup
      const session = req.session as AuthenticatedSession;
      const pendingProjectId = session.draftProjectId || undefined;
      
      await storage.createPendingEmailSignup({
        email: normalizedEmail,
        name: name.trim(),
        passwordHash,
        token,
        expiresAt,
        pendingProjectId,
      });
      
      if (pendingProjectId) {
        console.log(`[Auth] Stored pending project ${pendingProjectId} with email signup for ${normalizedEmail}`);
      }

      // Send verification email with link
      const emailResult = await sendEmailVerificationLink({
        toEmail: normalizedEmail,
        token,
        name: name.trim(),
      });

      if (!emailResult.success) {
        console.error(`[Email] Failed to send verification link to ${normalizedEmail}`);
        return res.status(500).json({ message: "Failed to send verification email. Please try again." });
      }

      return res.json({ 
        success: true, 
        requiresEmailVerification: true,
        message: "Verification email sent. Please check your inbox." 
      });
    } catch (error) {
      console.error("Email signup error:", error);
      res.status(500).json({ message: "Failed to send verification email" });
    }
  });

  // Email-based signup - Step 2: Verify code and complete signup
  app.post("/api/auth/email-signup/verify", async (req, res) => {
    try {
      const { code, email } = req.body;
      
      const session = req.session as AuthenticatedSession & { 
        pendingSignup?: { name: string; email: string; passwordHash: string } 
      };

      // Use email from session if not provided (for security)
      const targetEmail = email?.toLowerCase() || session.pendingSignup?.email;
      
      if (!targetEmail) {
        return res.status(400).json({ message: "Please start the signup process again" });
      }
      if (!code || typeof code !== "string") {
        return res.status(400).json({ message: "Verification code is required" });
      }

      // Verify the code
      const validCode = await storage.getValidEmailVerificationCode(targetEmail, code);
      if (!validCode) {
        return res.status(400).json({ message: "Invalid or expired verification code" });
      }

      // Mark code as used
      await storage.markVerificationCodeUsed(validCode.id);

      // Get signup data from session
      const pendingSignup = session.pendingSignup;
      if (!pendingSignup || pendingSignup.email !== targetEmail) {
        return res.status(400).json({ message: "Session expired. Please start the signup process again." });
      }

      // Complete the signup
      let profile = await storage.getProfileByEmail(targetEmail);
      
      if (profile) {
        // Profile exists (was created during invite) - update with name and password
        profile = await storage.updateProfile(profile.id, {
          fullName: pendingSignup.name,
          passwordHash: pendingSignup.passwordHash,
        }) || profile;
        console.log(`[Auth] Updated invited profile ${profile.id} with name and password`);
      } else {
        // Create new profile
        profile = await storage.createProfile({
          fullName: pendingSignup.name,
          email: targetEmail,
          role: "owner",
          passwordHash: pendingSignup.passwordHash,
        });
      }

      // Mark any pending organization memberships as joined
      const userOrgs = await storage.getUserOrganizations(profile.id);
      for (const membership of userOrgs) {
        if (!membership.joinedAt) {
          await storage.updateOrganizationMember(membership.id, { joinedAt: new Date() });
          console.log(`[Auth] Marked org membership ${membership.id} as joined for user ${profile.id}`);
        }
      }

      // Claim any draft project from this session
      let claimedProjectId: string | null = null;
      if (session.draftProjectId) {
        const draftProject = await storage.getProject(session.draftProjectId);
        if (draftProject && !draftProject.ownerId) {
          await storage.claimDraftProject(session.draftProjectId, profile.id);
          claimedProjectId = session.draftProjectId;
          console.log(`[Auth] Claimed draft project ${session.draftProjectId} for user ${profile.id}`);
          
          // Send welcome email with project link
          const projectToken = await storage.getProjectToken(session.draftProjectId);
          if (projectToken) {
            sendWelcomeEmail({
              toEmail: profile.email,
              toName: profile.fullName,
              projectId: draftProject.id,
              projectToken,
              recipientName: draftProject.recipientFullName,
              occasionType: draftProject.occasionType,
            }).catch(err => console.error('[Email] Failed to send welcome email:', err));
          }
        }
        delete session.draftProjectId;
      }

      // Clear pending signup and set authenticated user
      delete session.pendingSignup;
      session.userId = profile.id;
      await new Promise<void>((resolve, reject) => {
        req.session.save((err) => {
          if (err) reject(err);
          else resolve();
        });
      });

      const userProjects = await storage.getProjectsByOwnerId(profile.id);
      const firstProjectId = claimedProjectId || (userProjects.length > 0 ? userProjects[0].id : null);

      return res.json({ 
        success: true, 
        authenticated: true,
        user: { id: profile.id, fullName: profile.fullName, email: profile.email },
        firstProjectId,
        projectCount: userProjects.length,
        organizations: userOrgs.length
      });
    } catch (error) {
      console.error("Email verification error:", error);
      res.status(500).json({ message: "Failed to verify email" });
    }
  });

  // Resend email verification code
  app.post("/api/auth/email-signup/resend", async (req, res) => {
    try {
      const { email } = req.body;
      
      if (!email || typeof email !== "string" || !email.includes("@")) {
        return res.status(400).json({ message: "Valid email is required" });
      }
      
      const normalizedEmail = email.toLowerCase();
      
      // Find pending signup for this email
      const pendingSignup = await storage.getPendingEmailSignupByEmail(normalizedEmail);
      
      // Return generic success to prevent user enumeration
      // but only actually resend if there's a valid pending signup
      if (!pendingSignup || pendingSignup.verifiedAt) {
        console.log(`[Auth] Resend attempted for email without valid pending signup: ${normalizedEmail}`);
        return res.json({ success: true, message: "If a pending signup exists, a new verification email has been sent." });
      }
      
      // Generate new token and update expiry
      const newToken = randomUUID();
      const newExpiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000); // 24 hours
      
      await storage.updatePendingEmailSignup(pendingSignup.id, {
        token: newToken,
        expiresAt: newExpiresAt,
      });

      // Send verification email with new link
      const emailResult = await sendEmailVerificationLink({
        toEmail: normalizedEmail,
        token: newToken,
        name: pendingSignup.name,
      });

      if (!emailResult.success) {
        console.error(`[Auth] Failed to send verification email to: ${normalizedEmail}`);
        return res.status(500).json({ message: "Failed to send verification email. Please try again." });
      }

      console.log(`[Auth] Verification email resent to: ${normalizedEmail}`);
      return res.json({ success: true, message: "Verification email resent" });
    } catch (error) {
      console.error("Resend verification error:", error);
      res.status(500).json({ message: "Failed to resend verification email" });
    }
  });

  // Email verification link handler - verifies token and creates account
  app.get("/api/auth/verify-email", async (req, res) => {
    try {
      const { token } = req.query;
      
      if (!token || typeof token !== "string") {
        return res.status(400).json({ message: "Invalid verification link" });
      }

      // Get pending signup by token
      const pendingSignup = await storage.getPendingEmailSignupByToken(token);
      
      if (!pendingSignup) {
        return res.status(400).json({ message: "Invalid or expired verification link" });
      }

      if (pendingSignup.verifiedAt) {
        return res.status(400).json({ message: "This email has already been verified. Please log in." });
      }

      if (new Date() > pendingSignup.expiresAt) {
        return res.status(400).json({ message: "Verification link has expired. Please sign up again." });
      }

      // Check if account already exists
      let profile = await storage.getProfileByEmail(pendingSignup.email);
      
      if (profile && profile.passwordHash) {
        // Account already exists with password, mark as verified and redirect to login
        await storage.markPendingEmailSignupVerified(pendingSignup.id);
        return res.status(400).json({ message: "An account already exists. Please log in." });
      }

      // Create or update the profile
      if (profile) {
        // Update existing profile (may have been created without password)
        profile = await storage.updateProfile(profile.id, {
          fullName: pendingSignup.name,
          passwordHash: pendingSignup.passwordHash,
        });
      } else {
        // Create new profile
        profile = await storage.createProfile({
          email: pendingSignup.email,
          fullName: pendingSignup.name,
          passwordHash: pendingSignup.passwordHash,
        });
      }

      // Mark pending signup as verified
      await storage.markPendingEmailSignupVerified(pendingSignup.id);

      // Log the user in
      const session = req.session as AuthenticatedSession;
      session.userId = profile!.id;
      
      // Claim any draft project from session OR from the pending signup record
      // This handles the case where user verifies email from a different browser/tab
      let claimedProjectId: string | null = null;
      const projectIdToClaim = session.draftProjectId || pendingSignup.pendingProjectId;
      
      if (projectIdToClaim) {
        const draftProject = await storage.getProject(projectIdToClaim);
        if (draftProject && !draftProject.ownerId) {
          await storage.claimDraftProject(projectIdToClaim, profile!.id);
          claimedProjectId = projectIdToClaim;
          console.log(`[Auth] Claimed draft project ${projectIdToClaim} for user ${profile!.id} via email verification (source: ${session.draftProjectId ? 'session' : 'pending signup'})`);
          
          // Send welcome email with project link
          const projectToken = await storage.getProjectToken(projectIdToClaim);
          if (projectToken) {
            sendWelcomeEmail({
              toEmail: profile!.email!,
              toName: profile!.fullName,
              projectId: draftProject.id,
              projectToken: projectToken,
              recipientName: draftProject.recipientFullName,
              occasionType: draftProject.occasionType,
            }).catch(err => console.error("[Email] Welcome email failed:", err));
          }
        }
        if (session.draftProjectId) {
          delete session.draftProjectId;
        }
      }
      
      await new Promise<void>((resolve, reject) => {
        req.session.save((err) => {
          if (err) reject(err);
          else resolve();
        });
      });

      // Redirect to claimed project if exists, otherwise to create page
      const redirectTo = claimedProjectId ? `/p/${claimedProjectId}` : "/create";
      
      return res.json({ 
        success: true,
        message: "Email verified successfully",
        redirectTo,
        claimedProjectId
      });
    } catch (error) {
      console.error("Email verification error:", error);
      res.status(500).json({ message: "Failed to verify email" });
    }
  });

  // Add email to existing account (for phone-based accounts)
  app.post("/api/auth/add-email", async (req, res) => {
    try {
      const session = req.session as AuthenticatedSession;
      if (!session.userId) {
        return res.status(401).json({ message: "Not authenticated" });
      }
      const { email } = req.body;
      
      if (!email || typeof email !== "string" || !email.includes("@")) {
        return res.status(400).json({ message: "Valid email is required" });
      }

      const normalizedEmail = email.toLowerCase();
      
      // Check if email is already used by another account
      const existingProfile = await storage.getProfileByEmail(normalizedEmail);
      if (existingProfile && existingProfile.id !== session.userId) {
        return res.status(400).json({ message: "This email is already in use by another account" });
      }

      // Get current user's profile
      const userProfile = await storage.getProfile(session.userId!);
      if (!userProfile) {
        return res.status(404).json({ message: "User not found" });
      }

      // If user already has a real email, don't allow adding another
      if (userProfile.email && !userProfile.email.endsWith("@phone.local")) {
        return res.status(400).json({ message: "You already have an email associated with your account" });
      }

      // Generate verification code
      const code = generateVerificationCode();
      const expiresAt = new Date(Date.now() + 10 * 60 * 1000); // 10 minutes
      await storage.createEmailVerificationCode(normalizedEmail, code, expiresAt);

      // Send verification email
      const emailResult = await sendEmailVerificationCode({
        toEmail: normalizedEmail,
        code,
        name: userProfile.fullName,
      });

      if (!emailResult.success) {
        console.error(`[Email] Failed to send verification code to ${normalizedEmail}`);
        return res.status(500).json({ message: "Failed to send verification email. Please try again." });
      }

      return res.json({ 
        success: true, 
        requiresVerification: true,
        message: "Verification code sent to your email" 
      });
    } catch (error) {
      console.error("Add email error:", error);
      res.status(500).json({ message: "Failed to add email" });
    }
  });

  // Verify email to add to account
  app.post("/api/auth/verify-add-email", async (req, res) => {
    try {
      const session = req.session as AuthenticatedSession;
      if (!session.userId) {
        return res.status(401).json({ message: "Not authenticated" });
      }
      const { email, code } = req.body;
      
      if (!email || typeof email !== "string") {
        return res.status(400).json({ message: "Email is required" });
      }
      if (!code || typeof code !== "string" || !/^\d{6}$/.test(code)) {
        return res.status(400).json({ message: "Valid 6-digit code is required" });
      }

      const normalizedEmail = email.toLowerCase();

      // Verify the code
      const validCode = await storage.getValidEmailVerificationCode(normalizedEmail, code);
      if (!validCode) {
        return res.status(400).json({ message: "Invalid or expired verification code" });
      }

      // Mark code as used
      await storage.markVerificationCodeUsed(validCode.id);

      // Check if email is already used by another account
      const existingProfile = await storage.getProfileByEmail(normalizedEmail);
      if (existingProfile && existingProfile.id !== session.userId) {
        return res.status(400).json({ message: "This email is already in use by another account" });
      }

      // Update user's profile with the new email
      await storage.updateProfile(session.userId!, { email: normalizedEmail });

      return res.json({ 
        success: true,
        message: "Email added to your account successfully" 
      });
    } catch (error) {
      console.error("Verify add email error:", error);
      res.status(500).json({ message: "Failed to verify email" });
    }
  });

  // Add phone to existing account (for email-based accounts)
  app.post("/api/auth/add-phone", async (req, res) => {
    try {
      const session = req.session as AuthenticatedSession;
      if (!session.userId) {
        return res.status(401).json({ message: "Not authenticated" });
      }
      const { phone } = req.body;
      
      if (!phone || typeof phone !== "string") {
        return res.status(400).json({ message: "Valid phone number is required" });
      }

      const normalizedPhone = phone.replace(/[\s\-()]/g, "");
      
      // Check if phone is already used by another account
      const existingProfile = await storage.getProfileByPhone(normalizedPhone);
      if (existingProfile && existingProfile.id !== session.userId) {
        return res.status(400).json({ message: "This phone number is already in use by another account" });
      }

      // Get current user's profile
      const userProfile = await storage.getProfile(session.userId!);
      if (!userProfile) {
        return res.status(404).json({ message: "User not found" });
      }

      // If user already has a real phone, don't allow adding another
      if (userProfile.phone && !userProfile.phone.includes("placeholder")) {
        return res.status(400).json({ message: "You already have a phone number associated with your account" });
      }

      // Generate verification code
      const code = generateVerificationCode();
      const expiresAt = new Date(Date.now() + 10 * 60 * 1000); // 10 minutes
      await storage.createVerificationCode(normalizedPhone, code, expiresAt);

      // Send SMS via Twilio
      const smsResult = await sendSMS(normalizedPhone, `Your 103Legacy verification code is: ${code}. This code expires in 10 minutes.`);
      if (!smsResult.success) {
        console.error(`[SMS] Failed to send verification code to ${normalizedPhone}:`, smsResult.error);
        return res.status(500).json({ message: "Failed to send verification SMS. Please try again." });
      }

      return res.json({ 
        success: true, 
        requiresVerification: true,
        message: "Verification code sent to your phone" 
      });
    } catch (error) {
      console.error("Add phone error:", error);
      res.status(500).json({ message: "Failed to add phone number" });
    }
  });

  // Verify phone to add to account
  app.post("/api/auth/verify-add-phone", async (req, res) => {
    try {
      const session = req.session as AuthenticatedSession;
      if (!session.userId) {
        return res.status(401).json({ message: "Not authenticated" });
      }
      const { phone, code } = req.body;
      
      if (!phone || typeof phone !== "string") {
        return res.status(400).json({ message: "Phone number is required" });
      }
      if (!code || typeof code !== "string" || !/^\d{6}$/.test(code)) {
        return res.status(400).json({ message: "Valid 6-digit code is required" });
      }

      const normalizedPhone = phone.replace(/[\s\-()]/g, "");

      // Verify the code
      const validCode = await storage.getValidVerificationCode(normalizedPhone, code);
      if (!validCode) {
        return res.status(400).json({ message: "Invalid or expired verification code" });
      }

      // Mark code as used
      await storage.markVerificationCodeUsed(validCode.id);

      // Check if phone is already used by another account
      const existingProfile = await storage.getProfileByPhone(normalizedPhone);
      if (existingProfile && existingProfile.id !== session.userId) {
        return res.status(400).json({ message: "This phone number is already in use by another account" });
      }

      // Update user's profile with the new phone
      await storage.updateProfile(session.userId!, { phone: normalizedPhone });

      return res.json({ 
        success: true,
        message: "Phone number added to your account successfully" 
      });
    } catch (error) {
      console.error("Verify add phone error:", error);
      res.status(500).json({ message: "Failed to verify phone number" });
    }
  });

  // Email-based login
  app.post("/api/auth/email-login", async (req, res) => {
    try {
      const { email, password } = req.body;
      if (!email || typeof email !== "string" || !email.includes("@")) {
        return res.status(400).json({ message: "Valid email is required" });
      }
      if (!password || typeof password !== "string") {
        return res.status(400).json({ message: "Password is required" });
      }

      const profile = await storage.getProfileByEmail(email.toLowerCase());
      if (!profile) {
        return res.status(404).json({ message: "No account found with this email" });
      }

      if (!profile.passwordHash) {
        return res.status(400).json({ message: "This account uses phone verification. Please log in with your phone number." });
      }

      const isValid = await bcrypt.compare(password, profile.passwordHash);
      if (!isValid) {
        return res.status(401).json({ message: "Invalid password" });
      }

      // Mark any pending organization memberships as joined
      const userOrgs = await storage.getUserOrganizations(profile.id);
      for (const membership of userOrgs) {
        if (!membership.joinedAt) {
          await storage.updateOrganizationMember(membership.id, { joinedAt: new Date() });
          console.log(`[Auth] Marked org membership ${membership.id} as joined for user ${profile.id}`);
        }
      }

      const session = req.session as AuthenticatedSession;
      
      // Claim any draft project from this session
      let claimedProjectId: string | null = null;
      if (session.draftProjectId) {
        const draftProject = await storage.getProject(session.draftProjectId);
        if (draftProject && !draftProject.ownerId) {
          await storage.claimDraftProject(session.draftProjectId, profile.id);
          claimedProjectId = session.draftProjectId;
          console.log(`[Auth] Claimed draft project ${session.draftProjectId} for user ${profile.id}`);
        }
        delete session.draftProjectId;
      }
      
      session.userId = profile.id;
      await new Promise<void>((resolve, reject) => {
        req.session.save((err) => {
          if (err) reject(err);
          else resolve();
        });
      });

      const userProjects = await storage.getProjectsByOwnerId(profile.id);
      const firstProjectId = claimedProjectId || (userProjects.length > 0 ? userProjects[0].id : null);

      return res.json({ 
        success: true,
        authenticated: true, 
        user: { id: profile.id, fullName: profile.fullName, email: profile.email },
        firstProjectId,
        projectCount: userProjects.length,
        organizations: userOrgs.length
      });
    } catch (error) {
      console.error("Email login error:", error);
      res.status(500).json({ message: "Failed to log in" });
    }
  });

  // Forgot password - request reset email
  app.post("/api/auth/forgot-password", async (req, res) => {
    try {
      const { email } = req.body;
      if (!email || typeof email !== "string" || !email.includes("@")) {
        return res.status(400).json({ message: "Valid email is required" });
      }

      const profile = await storage.getProfileByEmail(email.toLowerCase());
      
      // Always return success to prevent email enumeration attacks
      if (!profile) {
        console.log(`[Auth] Forgot password requested for non-existent email: ${email}`);
        return res.json({ success: true, message: "If an account exists with this email, you will receive a password reset link." });
      }

      // Generate secure token
      const token = randomUUID() + randomUUID();
      const expiresAt = new Date(Date.now() + 60 * 60 * 1000); // 1 hour from now

      // Store token in database
      const { passwordResetTokens } = await import("@shared/schema");
      await db.insert(passwordResetTokens).values({
        profileId: profile.id,
        token,
        expiresAt,
      });

      // Send reset email
      const baseUrl = process.env.PUBLIC_BASE_URL?.replace(/\/$/, '') || 'https://103legacy.com';
      const resetUrl = `${baseUrl}/reset-password?token=${token}`;
      
      await sendPasswordResetEmail({
        toEmail: profile.email,
        toName: profile.fullName || undefined,
        resetUrl,
      });

      console.log(`[Auth] Password reset email sent to: ${email}`);
      res.json({ success: true, message: "If an account exists with this email, you will receive a password reset link." });
    } catch (error) {
      console.error("Forgot password error:", error);
      res.status(500).json({ message: "Failed to process request" });
    }
  });

  // Reset password - verify token and update password
  app.post("/api/auth/reset-password", async (req, res) => {
    try {
      const { token, password } = req.body;
      if (!token || typeof token !== "string") {
        return res.status(400).json({ message: "Reset token is required" });
      }
      if (!password || typeof password !== "string" || password.length < 6) {
        return res.status(400).json({ message: "Password must be at least 6 characters" });
      }

      // Find and validate token
      const { passwordResetTokens, profiles } = await import("@shared/schema");
      const [resetToken] = await db.select()
        .from(passwordResetTokens)
        .where(eq(passwordResetTokens.token, token));

      if (!resetToken) {
        return res.status(400).json({ message: "Invalid or expired reset link" });
      }

      if (resetToken.usedAt) {
        return res.status(400).json({ message: "This reset link has already been used" });
      }

      if (new Date() > resetToken.expiresAt) {
        return res.status(400).json({ message: "This reset link has expired" });
      }

      // Hash new password and update profile
      const passwordHash = await bcrypt.hash(password, 10);
      await db.update(profiles)
        .set({ passwordHash })
        .where(eq(profiles.id, resetToken.profileId));

      // Mark token as used
      await db.update(passwordResetTokens)
        .set({ usedAt: new Date() })
        .where(eq(passwordResetTokens.id, resetToken.id));

      // Get user profile for email notification
      const profile = await storage.getProfileById(resetToken.profileId);
      
      // Send confirmation email (security notification)
      if (profile?.email) {
        sendPasswordChangedEmail({
          toEmail: profile.email,
          toName: profile.fullName || undefined,
        }).catch(err => console.error("[Email] Failed to send password changed notification:", err));
      }
      
      // Invalidate all other sessions for this user (security measure)
      // Delete sessions from the database that belong to this user
      try {
        await db.execute(sql`
          DELETE FROM session 
          WHERE sess::jsonb->>'userId' = ${resetToken.profileId}
        `);
        console.log(`[Auth] Invalidated all sessions for profile: ${resetToken.profileId}`);
      } catch (sessionErr) {
        console.error("[Auth] Failed to invalidate sessions:", sessionErr);
        // Continue anyway - password was still changed successfully
      }

      console.log(`[Auth] Password reset successful for profile: ${resetToken.profileId}`);
      res.json({ success: true, message: "Password has been reset successfully" });
    } catch (error) {
      console.error("Reset password error:", error);
      res.status(500).json({ message: "Failed to reset password" });
    }
  });

  app.post("/api/auth/login", async (req, res) => {
    try {
      const { phone, password } = req.body;
      if (!phone || typeof phone !== "string" || !phoneRegex.test(phone.replace(/[\s\-()]/g, ""))) {
        return res.status(400).json({ message: "Valid phone number is required" });
      }

      // Check if user exists
      const profile = await storage.getProfileByPhone(phone);
      if (!profile) {
        return res.status(404).json({ message: "No account found with this phone number. Please sign up first." });
      }

      // If password provided, verify and log in directly
      if (password && typeof password === "string") {
        if (!profile.passwordHash) {
          return res.status(400).json({ message: "This account uses SMS verification. Please use the verification code method." });
        }
        
        const isValid = await bcrypt.compare(password, profile.passwordHash);
        if (!isValid) {
          return res.status(401).json({ message: "Invalid password" });
        }

        const session = req.session as AuthenticatedSession;
        
        // Claim any draft project from this session
        let claimedProjectId: string | null = null;
        if (session.draftProjectId) {
          const draftProject = await storage.getProject(session.draftProjectId);
          if (draftProject && !draftProject.ownerId) {
            await storage.claimDraftProject(session.draftProjectId, profile.id);
            claimedProjectId = session.draftProjectId;
            console.log(`[Auth] Claimed draft project ${session.draftProjectId} for user ${profile.id}`);
            
            // Send welcome email with project link (only if user has real email)
            if (profile.email && !profile.email.endsWith('@phone.local')) {
              const projectToken = await storage.getProjectToken(session.draftProjectId);
              if (projectToken) {
                sendWelcomeEmail({
                  toEmail: profile.email,
                  toName: profile.fullName,
                  projectId: draftProject.id,
                  projectToken,
                  recipientName: draftProject.recipientFullName,
                  occasionType: draftProject.occasionType,
                }).catch(err => console.error('[Email] Failed to send welcome email:', err));
              }
            }
          }
          delete session.draftProjectId;
        }

        session.userId = profile.id;
        await new Promise<void>((resolve, reject) => {
          req.session.save((err) => {
            if (err) reject(err);
            else resolve();
          });
        });

        const userProjects = await storage.getProjectsByOwnerId(profile.id);
        const firstProjectId = claimedProjectId || (userProjects.length > 0 ? userProjects[0].id : null);

        return res.json({ 
          success: true, 
          authenticated: true,
          user: { id: profile.id, fullName: profile.fullName, phone: profile.phone },
          firstProjectId,
          projectCount: userProjects.length
        });
      }

      // Otherwise use SMS verification flow
      // Generate and store verification code
      const code = generateVerificationCode();
      const expiresAt = new Date(Date.now() + 10 * 60 * 1000); // 10 minutes
      await storage.createVerificationCode(phone, code, expiresAt);

      // Send SMS via Twilio
      const smsResult = await sendSMS(phone, `Your 103Legacy verification code is: ${code}. This code expires in 10 minutes.`);
      if (!smsResult.success) {
        console.error(`[SMS] Failed to send verification code to ${phone}:`, smsResult.error);
      }

      res.json({ success: true, message: "Verification code sent" });
    } catch (error) {
      console.error("Login error:", error);
      res.status(500).json({ message: "Failed to send verification code" });
    }
  });

  app.post("/api/auth/verify", async (req, res) => {
    try {
      const { phone, code, name } = req.body;
      if (!phone || typeof phone !== "string") {
        return res.status(400).json({ message: "Phone is required" });
      }
      if (!code || typeof code !== "string" || !/^\d{6}$/.test(code)) {
        return res.status(400).json({ message: "Valid 6-digit code is required" });
      }

      // In development mode, accept test code "000000"
      const isDev = process.env.NODE_ENV !== "production";
      const isTestCode = isDev && code === "000000";

      if (!isTestCode) {
        // Check verification code
        const validCode = await storage.getValidVerificationCode(phone, code);
        if (!validCode) {
          return res.status(400).json({ message: "Invalid or expired verification code" });
        }
        // Mark code as used
        await storage.markVerificationCodeUsed(validCode.id);
      }

      // Get or create profile
      let profile = await storage.getProfileByPhone(phone);
      if (!profile) {
        // Create new profile (signup flow)
        const email = `${phone.replace(/\D/g, "")}@phone.local`;
        profile = await storage.createProfile({
          fullName: name || "User",
          email,
          phone,
          role: "owner",
        });
      }

      const session = req.session as AuthenticatedSession;
      
      // Claim any draft project from this session
      let claimedProjectId: string | null = null;
      if (session.draftProjectId) {
        const draftProject = await storage.getProject(session.draftProjectId);
        if (draftProject && !draftProject.ownerId) {
          await storage.claimDraftProject(session.draftProjectId, profile.id);
          claimedProjectId = session.draftProjectId;
          console.log(`[Auth] Claimed draft project ${session.draftProjectId} for user ${profile.id}`);
          
          // Send welcome email with project link (only if user has real email)
          if (profile.email && !profile.email.endsWith('@phone.local')) {
            const projectToken = await storage.getProjectToken(session.draftProjectId);
            if (projectToken) {
              sendWelcomeEmail({
                toEmail: profile.email,
                toName: profile.fullName,
                projectId: draftProject.id,
                projectToken,
                recipientName: draftProject.recipientFullName,
                occasionType: draftProject.occasionType,
              }).catch(err => console.error('[Email] Failed to send welcome email:', err));
            }
          }
        }
        // Clear draft project ID from session
        delete session.draftProjectId;
      }

      // Set session
      session.userId = profile.id;

      // Save session explicitly to ensure it persists
      await new Promise<void>((resolve, reject) => {
        req.session.save((err) => {
          if (err) reject(err);
          else resolve();
        });
      });

      // Get user's projects to redirect to if they have any
      const userProjects = await storage.getProjectsByOwnerId(profile.id);
      // If we just claimed a draft, prioritize returning to that project
      const firstProjectId = claimedProjectId || (userProjects.length > 0 ? userProjects[0].id : null);

      res.json({ 
        success: true, 
        user: { id: profile.id, fullName: profile.fullName, phone: profile.phone },
        firstProjectId,
        projectCount: userProjects.length
      });
    } catch (error) {
      console.error("Verify error:", error);
      res.status(500).json({ message: "Verification failed" });
    }
  });

  app.post("/api/auth/resend", async (req, res) => {
    try {
      const { phone } = req.body;
      if (!phone || typeof phone !== "string" || !phoneRegex.test(phone.replace(/[\s\-()]/g, ""))) {
        return res.status(400).json({ message: "Valid phone number is required" });
      }

      // Generate and store verification code
      const code = generateVerificationCode();
      const expiresAt = new Date(Date.now() + 10 * 60 * 1000); // 10 minutes
      await storage.createVerificationCode(phone, code, expiresAt);

      // Send SMS via Twilio
      const smsResult = await sendSMS(phone, `Your 103Legacy verification code is: ${code}. This code expires in 10 minutes.`);
      if (!smsResult.success) {
        console.error(`[SMS] Failed to send verification code to ${phone}:`, smsResult.error);
      }

      res.json({ success: true, message: "Verification code sent" });
    } catch (error) {
      console.error("Resend error:", error);
      res.status(500).json({ message: "Failed to resend verification code" });
    }
  });

  app.get("/api/auth/me", async (req, res) => {
    try {
      const userId = (req.session as AuthenticatedSession)?.userId;
      if (!userId) {
        return res.status(401).json({ message: "Not authenticated" });
      }

      const profile = await storage.getProfileById(userId);
      if (!profile) {
        return res.status(401).json({ message: "User not found" });
      }

      // Get user's projects
      const userProjects = await storage.getProjectsByOwnerId(userId);

      res.json({ 
        user: { id: profile.id, fullName: profile.fullName, phone: profile.phone, email: profile.email },
        projects: userProjects.map(p => ({ id: p.id, recipientFullName: p.recipientFullName, occasionType: p.occasionType, status: p.status }))
      });
    } catch (error) {
      console.error("Me error:", error);
      res.status(500).json({ message: "Failed to get user" });
    }
  });

  // Update user profile
  app.patch("/api/auth/profile", async (req, res) => {
    try {
      const userId = (req.session as AuthenticatedSession)?.userId;
      if (!userId) {
        return res.status(401).json({ message: "Not authenticated" });
      }

      const { fullName } = req.body;
      if (typeof fullName !== "string" || fullName.trim().length === 0) {
        return res.status(400).json({ message: "Name is required" });
      }

      const updatedProfile = await storage.updateProfile(userId, { fullName: fullName.trim() });
      if (!updatedProfile) {
        return res.status(404).json({ message: "Profile not found" });
      }

      res.json({ 
        user: { id: updatedProfile.id, fullName: updatedProfile.fullName, phone: updatedProfile.phone, email: updatedProfile.email }
      });
    } catch (error) {
      console.error("Update profile error:", error);
      res.status(500).json({ message: "Failed to update profile" });
    }
  });

  app.post("/api/auth/logout", async (req, res) => {
    try {
      req.session.destroy((err) => {
        if (err) {
          console.error("Logout error:", err);
          return res.status(500).json({ message: "Failed to logout" });
        }
        res.json({ success: true });
      });
    } catch (error) {
      console.error("Logout error:", error);
      res.status(500).json({ message: "Failed to logout" });
    }
  });

  // Delete account (permanently delete user profile and associated data)
  app.delete("/api/auth/account", async (req, res) => {
    try {
      const userId = (req.session as AuthenticatedSession)?.userId;
      if (!userId) {
        return res.status(401).json({ message: "Not authenticated" });
      }

      // Get the profile to check if it exists
      const profile = await storage.getProfileById(userId);
      if (!profile) {
        return res.status(404).json({ message: "Account not found" });
      }

      // Handle organization memberships - delete orgs where user is sole admin
      const userOrgs = await storage.getUserOrganizations(userId);
      for (const membership of userOrgs) {
        if (membership.role === 'admin') {
          // Check if there are other admins in this organization
          const allMembers = await storage.getOrganizationMembers(membership.organizationId);
          const otherAdmins = allMembers.filter(m => m.role === 'admin' && m.profileId !== userId);
          
          if (otherAdmins.length === 0) {
            // User is the sole admin - delete the organization and its projects
            const orgProjects = await storage.getOrganizationProjects(membership.organizationId);
            for (const project of orgProjects) {
              await storage.deleteProject(project.id);
            }
            // Remove all members first (due to foreign key constraints)
            for (const member of allMembers) {
              await storage.removeOrganizationMember(membership.organizationId, member.profileId);
            }
            // Delete the organization
            await storage.deleteOrganization(membership.organizationId);
          }
        }
      }

      // Delete all projects owned by this user (that aren't part of deleted orgs)
      const projects = await storage.getProjectsByOwnerId(userId);
      for (const project of projects) {
        // Delete the project (this cascades to submissions, invitees, etc.)
        await storage.deleteProject(project.id);
      }

      // Remove from any remaining organizations (as a member)
      await storage.removeProfileFromAllOrganizations(userId);

      // Delete any card orders associated with this user
      await storage.deleteCardOrdersByProfileId(userId);

      // Delete any password reset tokens
      await storage.deletePasswordResetTokensByProfileId(userId);

      // Delete the profile
      await storage.deleteProfile(userId);

      // Destroy the session
      req.session.destroy((err) => {
        if (err) {
          console.error("Session destroy error after account deletion:", err);
        }
      });

      res.json({ success: true, message: "Account deleted successfully" });
    } catch (error) {
      console.error("Delete account error:", error);
      res.status(500).json({ message: "Failed to delete account" });
    }
  });

  // === Public ===
  app.get(api.public.getProjectByToken.path, async (req, res) => {
    const token = req.params.token;
    const memberToken = req.query.m as string | undefined;
    const project = await storage.getProjectByToken(token);
    
    if (!project) {
      return res.status(404).json({ message: "Project not found" });
    }

    // Fetch actual owner name from profile (null if not available)
    let ownerName: string | null = null;
    if (project.ownerId) {
      const owner = await storage.getProfileById(project.ownerId);
      if (owner?.fullName) {
        ownerName = owner.fullName;
      }
    }
    
    const questions = await storage.getQuestions();
    const submissions = await storage.getSubmissions(project.id);
    const smsGroupMembers = await storage.getSmsGroupMembers(project.id);
    
    // Check if viewer has submitted (required to view video gallery)
    // Accept either: m=memberToken (SMS invite) or s=submissionId (direct link)
    let hasSubmitted = false;
    const submissionToken = req.query.s as string | undefined;
    
    if (memberToken) {
      const member = smsGroupMembers.find(m => m.memberToken === memberToken);
      if (member && member.hasSubmitted) {
        hasSubmitted = true;
      }
    }
    
    if (submissionToken) {
      // Verify submission exists for this project
      const submission = submissions.find(s => s.id === submissionToken);
      if (submission) {
        hasSubmitted = true;
      }
    }

    // Build contributors list with privacy-safe info (sorted by most recent first)
    const contributors = [
      // SMS invitees who submitted
      ...smsGroupMembers
        .filter(member => member.hasSubmitted)
        .map(member => {
          const submission = submissions.find(s => s.smsMemberId === member.id);
          return {
            id: member.id,
            name: member.name,
            type: 'invited' as const,
            hasSubmitted: true,
            submittedAt: submission?.createdAt || null,
            thumbnailUrl: submission?.thumbnailUrl || null,
            videoUrl: submission?.videoUrl || null,
          };
        }),
      // Direct submissions (not linked to SMS invitees)
      ...submissions
        .filter(s => !s.smsMemberId)
        .map(s => ({
          id: s.id,
          name: s.contributorName,
          type: 'link' as const,
          hasSubmitted: true,
          submittedAt: s.createdAt,
          thumbnailUrl: s.thumbnailUrl || null,
          videoUrl: s.videoUrl || null,
        }))
    ].sort((a, b) => {
      // Sort by most recent submission first
      if (!a.submittedAt) return 1;
      if (!b.submittedAt) return -1;
      return new Date(b.submittedAt).getTime() - new Date(a.submittedAt).getTime();
    });

    // Build video gallery with public-safe info - only if viewer has submitted
    // Only include submissions where the contributor opted in to sharing (allowViewByOthers)
    const videoGallery = hasSubmitted ? submissions
      .filter(s => s.allowViewByOthers === true)
      .map(s => ({
        id: s.id,
        contributorName: s.contributorName,
        videoUrl: s.videoUrl,
        thumbnailUrl: s.thumbnailUrl,
        durationSeconds: s.durationSeconds,
        createdAt: s.createdAt,
      })).sort((a, b) => {
        if (!a.createdAt) return 1;
        if (!b.createdAt) return -1;
        return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
      }) : [];

    // Hidden submissions: contributors who opted out of sharing
    // Include thumbnail info only (no video URL) for blurred preview
    const hiddenSubmissions = submissions
      .filter(s => s.allowViewByOthers === false)
      .map(s => ({
        id: s.id,
        contributorName: s.contributorName,
        thumbnailUrl: s.thumbnailUrl,
        videoUrl: s.videoUrl,
      }));

    // Fetch organization branding if project belongs to an org
    let organization: { 
      id: string; 
      name: string; 
      logoUrl: string | null; 
      defaultCoverImageUrl: string | null;
      primaryColor: string | null; 
      secondaryColor: string | null; 
      welcomeMessage: string | null;
    } | null = null;
    
    if (project.organizationId) {
      const org = await storage.getOrganization(project.organizationId);
      if (org) {
        organization = {
          id: org.id,
          name: org.name,
          logoUrl: org.logoUrl,
          defaultCoverImageUrl: org.defaultCoverImageUrl,
          primaryColor: org.primaryColor,
          secondaryColor: org.secondaryColor,
          welcomeMessage: org.welcomeMessage
        };
      }
    }

    res.json({
      project,
      questions,
      ownerName,
      submissionCount: submissions.length,
      contributors,
      videoGallery,
      hiddenSubmissions,
      hasSubmitted,
      organization
    });
  });

  // Look up invitee by invite token (for pre-filling contributor form)
  app.get("/api/public/invitee/:inviteToken", async (req, res) => {
    try {
      const { inviteToken } = req.params;
      
      // Try emailInvites first (newer system)
      let invitee = await storage.getEmailInviteByToken(inviteToken);
      if (invitee) {
        return res.json({
          name: invitee.name || "",
          email: invitee.email
        });
      }
      
      // Fall back to invitees (older system)
      const oldInvitee = await storage.getInviteeByToken(inviteToken);
      if (oldInvitee) {
        return res.json({
          name: oldInvitee.name || "",
          email: oldInvitee.email || ""
        });
      }
      
      // Token not found - just return empty, don't error
      return res.json({ name: "", email: "" });
    } catch (err) {
      console.error("Error looking up invitee:", err);
      return res.json({ name: "", email: "" });
    }
  });

  // Gift reveal endpoint - returns compiled video for gift reveal page
  app.get("/api/gift/:token", async (req, res) => {
    try {
      const token = req.params.token;
      const project = await storage.getProjectByToken(token);
      
      if (!project) {
        return res.status(404).json({ message: "Gift not found" });
      }

      // Only return gift data if project is paid
      if (project.paymentStatus !== "paid") {
        return res.status(404).json({ message: "Gift not available" });
      }

      // Get owner name
      let ownerName = "Someone special";
      if (project.ownerId) {
        const owner = await storage.getProfileById(project.ownerId);
        if (owner?.fullName) {
          ownerName = owner.fullName;
        }
      }

      res.json({
        recipientName: project.recipientFullName,
        occasionType: project.occasionType,
        compiledVideoUrl: project.compiledVideoUrl,
        ownerName,
      });
    } catch (err) {
      console.error("Gift fetch error:", err);
      res.status(500).json({ message: "Failed to fetch gift" });
    }
  });

  // Giphy search endpoint - proxy to avoid exposing API key in client
  app.get("/api/giphy/search", async (req, res) => {
    try {
      const query = (req.query.q as string) || "celebration";
      const limit = Math.min(parseInt(req.query.limit as string) || 20, 50);
      
      // Use Giphy public beta key - for production, store in env
      const GIPHY_API_KEY = process.env.GIPHY_API_KEY || "dc6zaTOxFJmzC";
      
      const response = await fetch(
        `https://api.giphy.com/v1/gifs/search?api_key=${GIPHY_API_KEY}&q=${encodeURIComponent(query)}&limit=${limit}&rating=g`
      );
      
      if (!response.ok) {
        throw new Error(`Giphy API error: ${response.status}`);
      }
      
      const data = await response.json();
      res.json(data);
    } catch (err) {
      console.error("Giphy search error:", err);
      res.status(500).json({ message: "Failed to search GIFs", data: [] });
    }
  });

  // Video upload endpoint
  app.post("/api/public/upload/:token", upload.single("video"), async (req, res) => {
    try {
      const token = req.params.token;
      const project = await storage.getProjectByToken(token);
      if (!project) {
        if (req.file) fs.unlinkSync(req.file.path);
        return res.status(404).json({ message: "Project not found" });
      }

      if (!req.file) {
        return res.status(400).json({ message: "No video file provided" });
      }

      if (req.file.size > 100 * 1024 * 1024) {
        fs.unlinkSync(req.file.path);
        return res.status(413).json({ 
          message: "File too large. Please upload a video under 100MB.",
          suggestion: "Try recording a shorter video or reduce quality in Settings > Camera > Record Video."
        });
      }

      const projectDir = path.join(uploadDir, project.id);
      if (!fs.existsSync(projectDir)) {
        fs.mkdirSync(projectDir, { recursive: true });
      }
      
      const newFilePath = path.join(projectDir, req.file.filename);
      fs.renameSync(req.file.path, newFilePath);

      const transcodedFileName = `${randomUUID()}.mp4`;
      const transcodedFilePath = path.join(projectDir, transcodedFileName);

      const result = await transcodeLocalFile(newFilePath, transcodedFilePath);

      let finalPath: string;
      let finalUrl: string;

      if (result.success && fs.existsSync(transcodedFilePath) && fs.statSync(transcodedFilePath).size > 0) {
        finalPath = transcodedFilePath;
        finalUrl = `/uploads/${project.id}/${transcodedFileName}`;
        try { fs.unlinkSync(newFilePath); } catch {}
        console.log(`[Upload] Transcoded ${req.file.originalname} -> ${transcodedFileName}`);
      } else {
        finalPath = newFilePath;
        finalUrl = `/uploads/${project.id}/${req.file.filename}`;
        try { fs.unlinkSync(transcodedFilePath); } catch {}
        console.warn(`[Upload] Transcode failed for ${req.file.originalname}, using original`);
      }

      let durationSeconds: number | undefined;
      try {
        durationSeconds = await new Promise((resolve, reject) => {
          ffmpeg.ffprobe(finalPath, (err, metadata) => {
            if (err) reject(err);
            else resolve(Math.round(metadata.format.duration || 0));
          });
        });
      } catch (e) {
        console.log("Could not determine video duration:", e);
      }

      res.json({ videoPath: finalPath, videoUrl: finalUrl, durationSeconds });
    } catch (err) {
      console.error("Upload error:", err);
      res.status(500).json({ 
        message: "Upload failed",
        suggestion: "We had trouble processing your video. Try recording with your camera set to 'Most Compatible' in Settings > Camera > Formats."
      });
    }
  });

  // Combined upload + submit endpoint for vocal recorder flow
  app.post("/api/public/submissions/:token/upload", upload.single("video"), async (req, res) => {
    let movedFilePath: string | null = null;
    
    try {
      const token = req.params.token;
      const project = await storage.getProjectByToken(token);
      
      if (!project) {
        if (req.file) fs.unlinkSync(req.file.path);
        return res.status(404).json({ message: "Project not found" });
      }

      if (!req.file) {
        return res.status(400).json({ message: "No video file provided" });
      }

      const { contributorName, contributorEmail, memberToken } = req.body;
      
      if (!contributorName) {
        fs.unlinkSync(req.file.path);
        return res.status(400).json({ message: "Contributor name is required" });
      }

      if (req.file.size > 100 * 1024 * 1024) {
        fs.unlinkSync(req.file.path);
        return res.status(413).json({ 
          message: "File too large. Please upload a video under 100MB.",
          suggestion: "Try recording a shorter video or reduce quality in Settings > Camera > Record Video."
        });
      }

      const projectDir = path.join(uploadDir, project.id);
      if (!fs.existsSync(projectDir)) {
        fs.mkdirSync(projectDir, { recursive: true });
      }
      
      const newFilePath = path.join(projectDir, req.file.filename);
      fs.renameSync(req.file.path, newFilePath);
      movedFilePath = newFilePath;

      const transcodedFileName = `${randomUUID()}.mp4`;
      const transcodedFilePath = path.join(projectDir, transcodedFileName);
      const transcodeResult = await transcodeLocalFile(newFilePath, transcodedFilePath);

      let videoPath: string;
      let videoUrl: string;

      if (transcodeResult.success && fs.existsSync(transcodedFilePath) && fs.statSync(transcodedFilePath).size > 0) {
        videoPath = transcodedFilePath;
        videoUrl = `/uploads/${project.id}/${transcodedFileName}`;
        movedFilePath = transcodedFilePath;
        try { fs.unlinkSync(newFilePath); } catch {}
        console.log(`[Vocal] Transcoded ${req.file.originalname} -> ${transcodedFileName}`);
      } else {
        videoPath = newFilePath;
        videoUrl = `/uploads/${project.id}/${req.file.filename}`;
        try { fs.unlinkSync(transcodedFilePath); } catch {}
      }

      let durationSeconds: number | undefined;
      try {
        durationSeconds = await new Promise((resolve, reject) => {
          ffmpeg.ffprobe(videoPath, (err, metadata) => {
            if (err) reject(err);
            else resolve(Math.round(metadata.format.duration || 0));
          });
        });
      } catch (e) {
        console.log("Could not determine video duration:", e);
      }

      const displayOrder = await storage.getNextDisplayOrder(project.id);

      // Check if there's an SMS member token to link
      let smsMemberId: string | undefined;
      if (memberToken) {
        const smsMember = await storage.getSmsGroupMemberByToken(memberToken);
        if (smsMember && smsMember.projectId === project.id) {
          smsMemberId = smsMember.id;
          // Mark the member as having submitted
          await storage.markSmsGroupMemberSubmitted(smsMember.id);
        }
      }

      // Create the submission
      const submission = await storage.createSubmission({
        contributorName,
        contributorEmail: contributorEmail || undefined,
        projectId: project.id,
        videoPath,
        videoUrl,
        durationSeconds,
        displayOrder,
        smsMemberId,
      });
      
      console.log(`[Vocal] New submission for ${project.recipientFullName} from ${contributorName}`);
      
      // Mark email invite as submitted if contributor email matches (normalize to lowercase)
      const normalizedEmail = contributorEmail?.toLowerCase().trim();
      if (normalizedEmail) {
        await storage.markEmailInviteSubmitted(project.id, normalizedEmail);
      }
      
      // Send submission notification to all contributors (async, non-blocking)
      (async () => {
        try {
          const settings = await storage.getProjectEmailSettings(project.id);
          if (!settings || settings.submissionNotifyEnabled !== false) {
            const emailInvites = await storage.getEmailInvites(project.id);
            const submissionCount = await storage.getSubmissions(project.id);
            
            for (const invite of emailInvites) {
              // Skip unsubscribed and the submitter (compare normalized emails)
              if (invite.email && !invite.unsubscribed && invite.email.toLowerCase() !== normalizedEmail) {
                await sendSubmissionNotification({
                  toEmail: invite.email,
                  toName: invite.name || undefined,
                  recipientName: project.recipientFullName,
                  contributorName,
                  submissionCount: submissionCount.length,
                  projectDashboardUrl: `${process.env.PUBLIC_BASE_URL || 'https://103legacy.com'}/dashboard/projects/${project.id}`,
                });
              }
            }
          }
        } catch (err) {
          console.error("[Email] Failed to send submission notifications:", err);
        }
      })();

      // Queue submission notification for daily digest (async, don't await)
      storage.queueSubmissionNotification(project.id, submission.id, contributorName).catch(err => {
        console.error("[Email Reminders] Failed to queue submission notification:", err);
      });

      res.status(201).json({
        ...submission,
        galleryAccessToken: submission.id
      });
    } catch (err) {
      // Clean up moved file if submission creation failed
      if (movedFilePath && fs.existsSync(movedFilePath)) {
        try {
          fs.unlinkSync(movedFilePath);
        } catch (cleanupErr) {
          console.error("Failed to cleanup file after error:", cleanupErr);
        }
      }
      console.error("Vocal upload error:", err);
      res.status(500).json({ message: "Upload failed" });
    }
  });

  // JSON-based submission endpoint (video already uploaded to cloud storage)
  app.post("/api/public/submissions/:token", async (req, res) => {
    try {
      const token = req.params.token;
      const project = await storage.getProjectByToken(token);
      
      if (!project) {
        return res.status(404).json({ message: "Project not found" });
      }

      const body = req.body;
      const contributorName = typeof body.contributorName === 'string' ? body.contributorName.trim() : '';
      const contributorEmail = typeof body.contributorEmail === 'string' ? body.contributorEmail.trim() : undefined;
      const videoPath = typeof body.videoPath === 'string' ? body.videoPath : '';
      const videoUrl = typeof body.videoUrl === 'string' ? body.videoUrl : videoPath;
      const durationSeconds = typeof body.durationSeconds === 'number' && body.durationSeconds > 0 ? Math.round(body.durationSeconds) : undefined;
      const memberToken = typeof body.memberToken === 'string' ? body.memberToken : undefined;
      const trimStartMs = typeof body.trimStartMs === 'number' ? Math.round(body.trimStartMs) : undefined;
      const trimDurationMs = typeof body.trimDurationMs === 'number' ? Math.round(body.trimDurationMs) : undefined;
      const allowViewByOthers = typeof body.allowViewByOthers === 'boolean' ? body.allowViewByOthers : true;
      
      if (!contributorName) {
        return res.status(400).json({ message: "Contributor name is required" });
      }
      
      if (!videoPath) {
        return res.status(400).json({ message: "Video path is required" });
      }

      const displayOrder = await storage.getNextDisplayOrder(project.id);

      let smsMemberId: string | undefined;
      if (memberToken) {
        const smsMember = await storage.getSmsGroupMemberByToken(memberToken);
        if (smsMember && smsMember.projectId === project.id) {
          smsMemberId = smsMember.id;
          await storage.markSmsGroupMemberSubmitted(smsMember.id);
        }
      }

      const submission = await storage.createSubmission({
        contributorName,
        contributorEmail: contributorEmail || undefined,
        projectId: project.id,
        videoPath,
        videoUrl,
        durationSeconds,
        displayOrder,
        smsMemberId,
        trimStartMs,
        trimDurationMs,
        allowViewByOthers,
      });
      
      console.log(`[Submission] New submission for ${project.recipientFullName} from ${contributorName} (cloud path: ${videoPath})`);
      
      const normalizedEmail = contributorEmail?.toLowerCase().trim();
      if (normalizedEmail) {
        await storage.markEmailInviteSubmitted(project.id, normalizedEmail);
      }
      
      (async () => {
        try {
          const settings = await storage.getProjectEmailSettings(project.id);
          if (!settings || settings.submissionNotifyEnabled !== false) {
            const emailInvites = await storage.getEmailInvites(project.id);
            const submissionCount = await storage.getSubmissions(project.id);
            
            for (const invite of emailInvites) {
              if (invite.email && !invite.unsubscribed && invite.email.toLowerCase() !== normalizedEmail) {
                await sendSubmissionNotification({
                  toEmail: invite.email,
                  toName: invite.name || undefined,
                  recipientName: project.recipientFullName,
                  contributorName,
                  submissionCount: submissionCount.length,
                  projectDashboardUrl: `${process.env.PUBLIC_BASE_URL || 'https://103legacy.com'}/dashboard/projects/${project.id}`,
                });
              }
            }
          }
        } catch (err) {
          console.error("[Email] Failed to send submission notifications:", err);
        }
      })();

      storage.queueSubmissionNotification(project.id, submission.id, contributorName).catch(err => {
        console.error("[Email Reminders] Failed to queue submission notification:", err);
      });

      // Async post-processing: transcode Opus audio to AAC for Safari/iOS compatibility
      if (videoPath.startsWith("/objects/")) {
        processVideoForCompatibility(videoPath).then(async (newPath) => {
          if (newPath !== videoPath) {
            await storage.updateSubmissionVideoPath(submission.id, newPath);
            console.log(`[VideoProcessing] Updated submission ${submission.id} video path to ${newPath}`);
          }
        }).catch(err => {
          console.error("[VideoProcessing] Async transcode failed:", err);
        });
      }

      res.status(201).json({
        ...submission,
        galleryAccessToken: submission.id
      });
    } catch (err) {
      console.error("Submission error:", err);
      res.status(500).json({ message: "Submission failed" });
    }
  });

  // Serve uploaded files
  const express = await import("express");
  app.use("/uploads", express.default.static(uploadDir));

  // Dashboard media upload endpoint (for project owners)
  app.post("/api/projects/:projectId/upload-media", upload.fields([
    { name: "video", maxCount: 1 },
    { name: "photo", maxCount: 1 }
  ]), async (req, res) => {
    try {
      const { projectId } = req.params;
      const { contributorName, manualContributorKey } = req.body;

      if (!contributorName) {
        return res.status(400).json({ message: "Contributor name is required" });
      }

      const project = await storage.getProject(projectId);
      if (!project) {
        return res.status(404).json({ message: "Project not found" });
      }

      const files = req.files as { video?: Express.Multer.File[]; photo?: Express.Multer.File[] };
      const uploadedFile = files.video?.[0] || files.photo?.[0];

      if (!uploadedFile) {
        return res.status(400).json({ message: "No file uploaded" });
      }

      // Move file to project directory
      const projectDir = path.join(uploadDir, projectId);
      if (!fs.existsSync(projectDir)) {
        fs.mkdirSync(projectDir, { recursive: true });
      }

      const newFilePath = path.join(projectDir, uploadedFile.filename);
      fs.renameSync(uploadedFile.path, newFilePath);

      const fileUrl = `/uploads/${projectId}/${uploadedFile.filename}`;
      const isVideo = files.video?.[0] !== undefined;

      // Get next display order
      const displayOrder = await storage.getNextDisplayOrder(projectId);

      // Get video duration if it's a video
      let durationSeconds: number | undefined;
      if (isVideo) {
        try {
          durationSeconds = await new Promise((resolve, reject) => {
            ffmpeg.ffprobe(newFilePath, (err, metadata) => {
              if (err) reject(err);
              else resolve(Math.round(metadata.format.duration || 0));
            });
          });
        } catch (e) {
          console.log("Could not determine video duration:", e);
        }
      }

      const submission = await storage.createSubmission({
        contributorName,
        projectId,
        manualContributorKey: manualContributorKey || undefined,
        videoPath: isVideo ? newFilePath : undefined,
        videoUrl: isVideo ? fileUrl : undefined,
        photoUrl: !isVideo ? fileUrl : undefined,
        durationSeconds: isVideo ? durationSeconds : undefined,
        displayOrder,
      });

      // Queue submission notification for daily digest (async, don't await)
      storage.queueSubmissionNotification(projectId, submission.id, contributorName).catch(err => {
        console.error("[Email Reminders] Failed to queue submission notification:", err);
      });

      res.status(201).json(submission);
    } catch (err) {
      console.error("Dashboard upload error:", err);
      res.status(500).json({ message: "Upload failed" });
    }
  });

  // Dashboard submissions endpoint (cloud storage) - for project owners to add submissions
  app.post("/api/projects/:projectId/submissions", async (req, res) => {
    try {
      const session = req.session as AuthenticatedSession;
      const { projectId } = req.params;
      const { contributorName, videoPath, videoUrl, photoUrl, manualContributorKey, durationSeconds } = req.body;

      if (!contributorName) {
        return res.status(400).json({ message: "Contributor name is required" });
      }

      const project = await storage.getProject(projectId);
      if (!project) {
        return res.status(404).json({ message: "Project not found" });
      }

      // Authorization check: user must own the project, be an org admin, or have a draft session
      const canAccess = session.userId ? await canUserAccessProject(session.userId, project) : false;
      const isDraftOwner = !project.ownerId && session.draftProjectId === projectId;
      if (!canAccess && !isDraftOwner) {
        return res.status(403).json({ message: "Not authorized to add submissions to this project" });
      }

      // Validate object path is from cloud storage (starts with /objects/)
      if (videoPath && !videoPath.startsWith('/objects/') && !videoPath.startsWith('/uploads/')) {
        return res.status(400).json({ message: "Invalid video path" });
      }

      // Get next display order
      const displayOrder = await storage.getNextDisplayOrder(projectId);

      const submission = await storage.createSubmission({
        contributorName,
        projectId,
        manualContributorKey: manualContributorKey || undefined,
        videoPath: videoPath || undefined,
        videoUrl: videoUrl || undefined,
        photoUrl: photoUrl || undefined,
        durationSeconds: durationSeconds || undefined,
        displayOrder,
      });

      // Queue submission notification for daily digest (async, don't await)
      storage.queueSubmissionNotification(projectId, submission.id, contributorName).catch(err => {
        console.error("[Email Reminders] Failed to queue submission notification:", err);
      });

      // Async post-processing: transcode Opus audio to AAC for Safari/iOS compatibility
      if (videoPath && videoPath.startsWith("/objects/")) {
        processVideoForCompatibility(videoPath).then(async (newPath) => {
          if (newPath !== videoPath) {
            await storage.updateSubmissionVideoPath(submission.id, newPath);
            console.log(`[VideoProcessing] Updated submission ${submission.id} video path to ${newPath}`);
          }
        }).catch(err => {
          console.error("[VideoProcessing] Async transcode failed:", err);
        });
      }

      res.status(201).json(submission);
    } catch (err) {
      console.error("Dashboard submission error:", err);
      res.status(500).json({ message: "Failed to create submission" });
    }
  });

  app.post(api.public.submitVideo.path, async (req, res) => {
    try {
      const token = req.params.token;
      const project = await storage.getProjectByToken(token);
      if (!project) return res.status(404).json({ message: "Project not found" });

      // Allow additional fields beyond the strict schema
      const { contributorName, contributorEmail, videoPath, videoUrl, durationSeconds, memberToken, trimStartMs, trimDurationMs, allowViewByOthers } = req.body;
      
      if (!contributorName || !videoPath) {
        return res.status(400).json({ message: "Missing required fields: contributorName and videoPath" });
      }
      
      // Get next display order
      const displayOrder = await storage.getNextDisplayOrder(project.id);
      
      // Check if there's an SMS member token to link
      let smsMemberId: string | undefined;
      if (memberToken) {
        const smsMember = await storage.getSmsGroupMemberByToken(memberToken);
        if (smsMember && smsMember.projectId === project.id) {
          smsMemberId = smsMember.id;
          // Mark the member as having submitted
          await storage.markSmsGroupMemberSubmitted(smsMember.id);
        }
      }
      
      const submission = await storage.createSubmission({
        contributorName,
        contributorEmail,
        projectId: project.id,
        videoPath,
        videoUrl,
        durationSeconds,
        displayOrder,
        smsMemberId,
        trimStartMs: trimStartMs !== undefined ? trimStartMs : null,
        trimDurationMs: trimDurationMs !== undefined ? trimDurationMs : null,
        allowViewByOthers: allowViewByOthers === true,
      });
      
      console.log(`[Email] New submission for ${project.recipientFullName} from ${contributorName}`);

      // Mark email invite as submitted if contributor email matches
      const normalizedEmail = contributorEmail?.toLowerCase().trim();
      if (normalizedEmail) {
        await storage.markEmailInviteSubmitted(project.id, normalizedEmail);
      }

      // Queue submission notification for daily digest (async, don't await)
      storage.queueSubmissionNotification(project.id, submission.id, contributorName).catch(err => {
        console.error("[Email Reminders] Failed to queue submission notification:", err);
      });

      // Async post-processing: transcode Opus audio to AAC for Safari/iOS compatibility
      if (videoPath.startsWith("/objects/")) {
        processVideoForCompatibility(videoPath).then(async (newPath) => {
          if (newPath !== videoPath) {
            await storage.updateSubmissionVideoPath(submission.id, newPath);
            console.log(`[VideoProcessing] Updated submission ${submission.id} video path to ${newPath}`);
          }
        }).catch(err => {
          console.error("[VideoProcessing] Async transcode failed:", err);
        });
      }

      // Return submission with galleryAccessToken (submission ID) for gallery access
      res.status(201).json({
        ...submission,
        galleryAccessToken: submission.id
      });
    } catch (err) {
      console.error("Submit error:", err);
      if (err instanceof z.ZodError) {
        return res.status(400).json({ message: err.errors[0].message });
      }
      res.status(500).json({ message: "Failed to submit video" });
    }
  });

  // === Projects ===
  
  // Draft project creation - allows unauthenticated users to start a project
  app.post("/api/projects/draft", async (req, res) => {
    try {
      console.log("[Draft] Creating project with data:", JSON.stringify(req.body, null, 2));
      const session = req.session as AuthenticatedSession;
      
      // If user is authenticated, use normal project creation
      if (session.userId) {
        console.log("[Draft] User authenticated, creating owned project for:", session.userId);
        const input = api.projects.create.input.parse(req.body);
        const project = await storage.createProject(input, session.userId);
        console.log("[Draft] Project created:", project.id);
        return res.status(201).json(project);
      }
      
      // Create draft project with null owner
      console.log("[Draft] Creating unowned draft project");
      const input = api.projects.create.input.parse(req.body);
      const project = await storage.createDraftProject(input);
      console.log("[Draft] Draft project created:", project.id);
      
      // Store draft project ID in session
      session.draftProjectId = project.id;
      
      // Save session explicitly
      await new Promise<void>((resolve, reject) => {
        req.session.save((err) => {
          if (err) reject(err);
          else resolve();
        });
      });
      
      res.status(201).json(project);
    } catch (err) {
      if (err instanceof z.ZodError) {
        console.error("[Draft] Validation error:", JSON.stringify(err.errors, null, 2));
        return res.status(400).json({ message: err.errors[0].message });
      }
      console.error("[Draft] Error creating project:", err);
      const errorMessage = err instanceof Error ? err.message : "Failed to create project";
      res.status(500).json({ message: errorMessage });
    }
  });
  
  app.post(api.projects.create.path, async (req, res) => {
    try {
      // Require authentication
      const userId = (req.session as AuthenticatedSession)?.userId;
      if (!userId) {
        return res.status(401).json({ message: "Please log in to create a project" });
      }
      
      const input = api.projects.create.input.parse(req.body);
      
      // Use the authenticated user's ID as the owner
      const project = await storage.createProject(input, userId);
      
      // Send email notification for new project
      const ownerProfile = await storage.getProfile(userId);
      notifyNewProject({
        id: project.id,
        recipientFullName: project.recipientFullName,
        occasionType: project.occasionType,
        ownerEmail: ownerProfile?.email
      }).catch(err => console.error("Failed to send new project notification:", err));
      
      res.status(201).json(project);
    } catch (err) {
       if (err instanceof z.ZodError) {
        return res.status(400).json({ message: err.errors[0].message });
      }
      throw err;
    }
  });

  app.get(api.projects.get.path, async (req, res) => {
    try {
      const id = req.params.id;
      if (!isValidUUID(id)) {
        return res.status(400).json({ message: "Invalid project ID format" });
      }
      
      const project = await storage.getProject(id);
      if (!project) return res.status(404).json({ message: "Project not found" });
      
      const submissions = await storage.getSubmissions(project.id);
      const invitees = await storage.getInvitees(project.id);
      const smsGroupMembers = await storage.getSmsGroupMembers(project.id);
      const token = await storage.getProjectToken(project.id);
      
      res.json({ ...project, submissions, invitees, smsGroupMembers, token });
    } catch (err) {
      console.error("Project fetch error:", err);
      res.status(500).json({ message: "Failed to fetch project" });
    }
  });

  app.patch("/api/projects/:id", async (req, res) => {
    try {
      const id = req.params.id;
      if (!isValidUUID(id)) {
        return res.status(400).json({ message: "Invalid project ID format" });
      }
      
      const project = await storage.getProject(id);
      if (!project) return res.status(404).json({ message: "Project not found" });

      const session = req.session as AuthenticatedSession;
      
      // Allow update if:
      // 1. User is authenticated and owns the project OR is an org admin
      // 2. User has this project as their draft project in session (for ownerless drafts)
      const canAccess = session.userId ? await canUserAccessProject(session.userId, project) : false;
      const isDraftOwner = !project.ownerId && session.draftProjectId === id;
      
      if (!canAccess && !isDraftOwner) {
        return res.status(403).json({ message: "You don't have permission to edit this project" });
      }

      const updates = req.body as {
        recipientFullName?: string;
        occasionType?: string;
        deliveryDeadline?: string;
        message?: string;
        allowGifts?: boolean;
        partyMode?: boolean;
        useValentineTemplate?: boolean;
        promptQuestions?: Array<{ id: string; question: string; order: number }>;
        coverImageUrl?: string | null;
        expectedContributors?: number | null;
      };

      // Basic validation
      if (updates.recipientFullName !== undefined && updates.recipientFullName.trim().length < 2) {
        return res.status(400).json({ message: "Recipient name must be at least 2 characters" });
      }

      const updatedProject = await storage.updateProject(id, updates);
      res.json(updatedProject);
    } catch (err) {
      console.error("Project update error:", err);
      res.status(500).json({ message: "Failed to update project" });
    }
  });

  // Update recipient address for organization projects (admin only)
  app.patch("/api/projects/:id/recipient-address", async (req, res) => {
    try {
      const session = req.session as AuthenticatedSession;
      if (!session.userId) {
        return res.status(401).json({ message: "Authentication required" });
      }

      const id = req.params.id;
      if (!isValidUUID(id)) {
        return res.status(400).json({ message: "Invalid project ID format" });
      }
      
      const project = await storage.getProject(id);
      if (!project) return res.status(404).json({ message: "Project not found" });
      
      // This endpoint is only for organization projects
      if (!project.organizationId) {
        return res.status(400).json({ message: "This feature is only available for organization projects" });
      }
      
      const org = await storage.getOrganization(project.organizationId);
      if (!org) {
        return res.status(404).json({ message: "Organization not found" });
      }
      
      // Check if user is an org admin or system admin
      const member = await storage.getOrganizationMember(org.id, session.userId);
      const profile = await storage.getProfileById(session.userId);
      const isOrgAdmin = member?.role === "admin";
      const isSystemAdmin = profile?.role === "admin";
      
      if (!isOrgAdmin && !isSystemAdmin) {
        return res.status(403).json({ message: "Admin access required to update recipient address" });
      }
      
      const { street, city, state, zip, country } = req.body;
      
      // Basic validation
      if (!street || !city || !state || !zip) {
        return res.status(400).json({ message: "Street, city, state, and zip are required" });
      }
      
      const updatedProject = await storage.updateProject(id, {
        recipientAddressStreet: street,
        recipientAddressCity: city,
        recipientAddressState: state,
        recipientAddressZip: zip,
        recipientAddressCountry: country || "US",
        addressEnteredAt: new Date(),
        addressEnteredByProfileId: session.userId,
      });
      
      res.json(updatedProject);
    } catch (err) {
      console.error("Update recipient address error:", err);
      res.status(500).json({ message: "Failed to update recipient address" });
    }
  });

  // Mark project as fulfilled (admin only)
  app.post("/api/projects/:id/fulfill", async (req, res) => {
    try {
      const session = req.session as AuthenticatedSession;
      if (!session.userId) {
        return res.status(401).json({ message: "Authentication required" });
      }

      const id = req.params.id;
      if (!isValidUUID(id)) {
        return res.status(400).json({ message: "Invalid project ID format" });
      }
      
      const project = await storage.getProject(id);
      if (!project) return res.status(404).json({ message: "Project not found" });
      
      if (!project.organizationId) {
        return res.status(400).json({ message: "This feature is only available for organization projects" });
      }
      
      const org = await storage.getOrganization(project.organizationId);
      if (!org) {
        return res.status(404).json({ message: "Organization not found" });
      }
      
      const member = await storage.getOrganizationMember(org.id, session.userId);
      const profile = await storage.getProfileById(session.userId);
      const isOrgAdmin = member?.role === "admin";
      const isSystemAdmin = profile?.role === "admin";
      
      if (!isOrgAdmin && !isSystemAdmin) {
        return res.status(403).json({ message: "Admin access required to mark as fulfilled" });
      }
      
      // Verify project is finalized and has complete address
      const isFinalized = project.status === "finalized" || 
                          project.status === "completed" || 
                          !!project.creditDeductedAt;
      const hasCompleteAddress = project.recipientAddressStreet && 
                                  project.recipientAddressCity && 
                                  project.recipientAddressState && 
                                  project.recipientAddressZip;
      
      if (!isFinalized) {
        return res.status(400).json({ message: "Project must be finalized before marking as fulfilled" });
      }
      
      if (!hasCompleteAddress) {
        return res.status(400).json({ message: "Project must have a complete shipping address before marking as fulfilled" });
      }
      
      if (project.fulfilledAt) {
        return res.status(400).json({ message: "Project has already been fulfilled" });
      }
      
      const updatedProject = await storage.updateProject(id, {
        fulfilledAt: new Date(),
        fulfilledByProfileId: session.userId,
      });
      
      res.json(updatedProject);
    } catch (err) {
      console.error("Mark fulfilled error:", err);
      res.status(500).json({ message: "Failed to mark as fulfilled" });
    }
  });

  // AI-generated invite summary
  app.post("/api/projects/:id/invite-summary", async (req, res) => {
    try {
      const { id } = req.params;
      if (!isValidUUID(id)) {
        return res.status(400).json({ message: "Invalid project ID format" });
      }
      
      const project = await storage.getProject(id);
      if (!project) return res.status(404).json({ message: "Project not found" });
      
      if (!project.message) {
        return res.status(400).json({ message: "No 'why' message to generate from" });
      }
      
      const prompt = `You are helping someone invite friends and family to record video messages for a special occasion. 
      
The occasion is: ${project.occasionType || 'a special celebration'}
The recipient's name is: ${project.recipientFullName}

Here's why they're collecting videos: "${project.message}"

Write a brief, warm, and personal 1-sentence addition to an invite message that captures the spirit of why this video collection matters. Keep it under 50 words. Do not use quotes. Just output the sentence directly.`;

      const response = await ai.models.generateContent({
        model: "gemini-2.5-flash",
        contents: [{ role: "user", parts: [{ text: prompt }] }],
      });
      
      const text = response.candidates?.[0]?.content?.parts?.[0]?.text?.trim() || "";
      
      if (!text) {
        return res.status(500).json({ message: "Failed to generate summary" });
      }
      
      res.json({ summary: text });
    } catch (err) {
      console.error("AI summary error:", err);
      res.status(500).json({ message: "Failed to generate summary" });
    }
  });

  // Delete a project (owner only)
  app.delete("/api/projects/:id", async (req, res) => {
    try {
      const id = req.params.id;
      if (!isValidUUID(id)) {
        return res.status(400).json({ message: "Invalid project ID format" });
      }

      const userId = (req.session as AuthenticatedSession)?.userId;
      if (!userId) {
        return res.status(401).json({ message: "Authentication required" });
      }

      const project = await storage.getProject(id);
      if (!project) {
        return res.status(404).json({ message: "Project not found" });
      }

      // Only the owner or org admin can delete the project
      const canAccess = await canUserAccessProject(userId, project);
      if (!canAccess) {
        return res.status(403).json({ message: "Only the project owner can delete this project" });
      }

      await storage.deleteProject(id);
      res.json({ success: true, message: "Project deleted successfully" });
    } catch (err) {
      console.error("Delete project error:", err);
      res.status(500).json({ message: "Failed to delete project" });
    }
  });

  // === Submission Management ===
  app.patch("/api/projects/:id/submissions/order", async (req, res) => {
    try {
      const projectId = req.params.id;
      if (!isValidUUID(projectId)) {
        return res.status(400).json({ message: "Invalid project ID format" });
      }
      
      const project = await storage.getProject(projectId);
      if (!project) return res.status(404).json({ message: "Project not found" });

      const { order } = req.body as { order: { submissionId: string; displayOrder: number }[] };
      
      for (const item of order) {
        await storage.updateSubmissionOrder(item.submissionId, item.displayOrder);
      }
      
      const submissions = await storage.getSubmissions(projectId);
      res.json(submissions);
    } catch (err) {
      console.error("Order update error:", err);
      res.status(500).json({ message: "Failed to update order" });
    }
  });

  // Update submission trim data
  app.patch("/api/submissions/:id/trim", async (req, res) => {
    try {
      const submissionId = req.params.id;
      if (!isValidUUID(submissionId)) {
        return res.status(400).json({ message: "Invalid submission ID format" });
      }
      
      const { trimStartMs, trimDurationMs } = req.body as { trimStartMs: number; trimDurationMs?: number };
      
      if (typeof trimStartMs !== "number" || trimStartMs < 0) {
        return res.status(400).json({ message: "Invalid trimStartMs value" });
      }
      
      const submission = await storage.updateSubmissionTrim(submissionId, trimStartMs, trimDurationMs || 1000);
      if (!submission) {
        return res.status(404).json({ message: "Submission not found" });
      }
      
      res.json(submission);
    } catch (err) {
      console.error("Trim update error:", err);
      res.status(500).json({ message: "Failed to update trim" });
    }
  });

  // Toggle slow motion for a submission
  app.patch("/api/submissions/:id/slow-motion", async (req, res) => {
    try {
      const submissionId = req.params.id;
      if (!isValidUUID(submissionId)) {
        return res.status(400).json({ message: "Invalid submission ID format" });
      }
      
      const { slowMotion } = req.body as { slowMotion: boolean };
      
      if (typeof slowMotion !== "boolean") {
        return res.status(400).json({ message: "slowMotion must be a boolean" });
      }
      
      const submission = await storage.updateSubmissionSlowMotion(submissionId, slowMotion);
      if (!submission) {
        return res.status(404).json({ message: "Submission not found" });
      }
      
      res.json(submission);
    } catch (err) {
      console.error("Slow motion update error:", err);
      res.status(500).json({ message: "Failed to update slow motion" });
    }
  });

  // Delete a submission
  app.delete("/api/submissions/:id", async (req, res) => {
    try {
      const submissionId = req.params.id;
      if (!isValidUUID(submissionId)) {
        return res.status(400).json({ message: "Invalid submission ID format" });
      }

      const submission = await storage.getSubmission(submissionId);
      if (!submission) {
        return res.status(404).json({ message: "Submission not found" });
      }

      // Verify ownership - get project and check owner
      const project = await storage.getProject(submission.projectId!);
      if (!project) {
        return res.status(404).json({ message: "Project not found" });
      }

      const userId = (req.session as any)?.userId;
      const canAccess = userId ? await canUserAccessProject(userId, project) : false;
      if (!canAccess) {
        return res.status(403).json({ message: "Not authorized to delete this submission" });
      }

      await storage.deleteSubmission(submissionId);
      res.json({ message: "Submission deleted" });
    } catch (err) {
      console.error("Delete submission error:", err);
      res.status(500).json({ message: "Failed to delete submission" });
    }
  });

  // Compile videos into preview
  app.post("/api/projects/:id/compile-preview", async (req, res) => {
    try {
      const projectId = req.params.id;
      if (!isValidUUID(projectId)) {
        return res.status(400).json({ message: "Invalid project ID format" });
      }
      
      const project = await storage.getProject(projectId);
      if (!project) return res.status(404).json({ message: "Project not found" });

      const submissions = await storage.getSubmissions(projectId);
      if (submissions.length === 0) {
        return res.status(400).json({ message: "No videos to compile" });
      }

      // Filter to only submissions with valid video URLs
      const validSubmissions = submissions.filter(s => s.videoUrl);
      
      if (validSubmissions.length === 0) {
        return res.status(400).json({ message: "No valid video files found" });
      }

      // Ensure project upload directory exists
      const projectUploadDir = path.join(uploadDir, projectId);
      if (!fs.existsSync(projectUploadDir)) {
        fs.mkdirSync(projectUploadDir, { recursive: true });
      }

      const outputFilename = `preview-${Date.now()}.mp4`;
      const outputPath = path.join(projectUploadDir, outputFilename);
      const outputUrl = `/uploads/${projectId}/${outputFilename}`;

      // Download cloud videos and build input paths
      const inputPaths: string[] = [];
      const downloadedPaths: string[] = [];
      for (let i = 0; i < validSubmissions.length; i++) {
        const sub = validSubmissions[i];
        const localPath = await getLocalVideoPath(sub.videoUrl!, projectId, i);
        inputPaths.push(localPath);
        if (sub.videoUrl!.startsWith('/objects/')) {
          downloadedPaths.push(localPath);
        }
      }
      
      // Get cover photo for the project's occasion type
      const coverPhoto = await storage.getDefaultCoverPhotoByOccasion(project.occasionType);
      let coverImagePath: string | null = null;
      
      if (coverPhoto && coverPhoto.imageUrl) {
        // Download cover image if it's from cloud storage
        const tempDir = path.join(projectUploadDir, 'temp_downloads');
        if (!fs.existsSync(tempDir)) {
          fs.mkdirSync(tempDir, { recursive: true });
        }
        
        if (coverPhoto.imageUrl.startsWith('/objects/') || coverPhoto.imageUrl.startsWith('/public-objects/')) {
          try {
            const objectFile = await objectStorageService.getObjectEntityFile(coverPhoto.imageUrl);
            const [buffer] = await objectFile.download();
            coverImagePath = path.join(tempDir, 'cover_image.jpg');
            fs.writeFileSync(coverImagePath, buffer);
          } catch (e) {
            console.log("Could not download cover image:", e);
          }
        }
      }
      
      // Background music track at 6% volume
      const bgMusicPath = path.join(process.cwd(), 'attached_assets', 'g6a8wy6nki4mnehyeskzhydpgkcw_1769039430344.mp3');
      
      // Output dimensions: 9:16 vertical format (1080x1920)
      const outWidth = 1080;
      const outHeight = 1920;
      
      // Check if project has premium tier (pro or video_card) for captions and logo
      const isPremiumTier = project.packageTier === 'pro' || project.packageTier === 'video_card';
      
      // Get organization logo for watermark (premium tiers only)
      let logoPath: string | null = null;
      if (isPremiumTier) {
        if (project.organizationId) {
          const org = await storage.getOrganization(project.organizationId);
          if (org?.logoUrl) {
            try {
              const logoTempDir = path.join(projectUploadDir, 'temp_downloads');
              if (!fs.existsSync(logoTempDir)) {
                fs.mkdirSync(logoTempDir, { recursive: true });
              }
              
              if (org.logoUrl.startsWith('/objects/') || org.logoUrl.startsWith('/public-objects/')) {
                // Download from object storage
                const logoFile = await objectStorageService.getObjectEntityFile(org.logoUrl);
                const [buffer] = await logoFile.download();
                logoPath = path.join(logoTempDir, 'org_logo.png');
                fs.writeFileSync(logoPath, buffer);
              } else if (org.logoUrl.startsWith('http://') || org.logoUrl.startsWith('https://')) {
                // Download from HTTP URL
                const response = await fetch(org.logoUrl);
                const contentType = response.headers.get('content-type') || '';
                if (response.ok && contentType.includes('image')) {
                  const buffer = Buffer.from(await response.arrayBuffer());
                  // Detect format from magic bytes and use correct extension
                  const isPng = buffer[0] === 0x89 && buffer[1] === 0x50;
                  const isJpeg = buffer[0] === 0xFF && buffer[1] === 0xD8;
                  if ((isPng || isJpeg) && buffer.length > 100) {
                    const ext = isPng ? 'png' : 'jpg';
                    logoPath = path.join(logoTempDir, `org_logo.${ext}`);
                    fs.writeFileSync(logoPath, buffer);
                  }
                }
              } else if (org.logoUrl.startsWith('/uploads/')) {
                // Local file path
                const localPath = path.join(process.cwd(), org.logoUrl);
                if (fs.existsSync(localPath)) {
                  logoPath = localPath;
                }
              }
            } catch (e) {
              console.log("Could not download organization logo:", e);
            }
          }
        }
        // Fallback to 103Legacy logo if no org logo
        if (!logoPath) {
          const defaultLogoPath = path.join(process.cwd(), 'attached_assets', 'logo.png');
          if (fs.existsSync(defaultLogoPath)) {
            logoPath = defaultLogoPath;
          }
        }
      }
      
      // Generate subtitles for premium tiers
      let srtPath: string | null = null;
      if (isPremiumTier) {
        try {
          console.log(`[Compilation] Generating captions for premium tier (${project.packageTier})...`);
          console.log(`[Compilation] Processing ${inputPaths.length} videos for transcription`);
          const coverDuration = coverImagePath ? 2 : 0;
          const result = await generateSubtitlesForCompilation(inputPaths, coverDuration);
          // Only use srtPath if we got valid content
          if (result.srtPath && result.srtContent.trim()) {
            srtPath = result.srtPath;
            console.log(`[Compilation] Captions generated successfully: ${result.srtPath}`);
            console.log(`[Compilation] SRT content preview: ${result.srtContent.substring(0, 200)}...`);
          } else {
            console.log('[Compilation] No captions to add (no speech detected or empty result)');
          }
        } catch (err) {
          console.error('[Compilation] Failed to generate captions:', err);
          // Continue without captions if generation fails
        }
      } else {
        console.log(`[Compilation] Skipping captions - package tier is: ${project.packageTier}`);
      }
      
      await new Promise<void>((resolve, reject) => {
        let command = ffmpeg();
        let inputIndex = 0;
        
        // Add cover image as first input if available (for 2-second intro)
        if (coverImagePath) {
          command = command.input(coverImagePath).inputOptions(['-loop', '1', '-t', '2']);
          inputIndex++;
        }
        
        // Add all input video files
        inputPaths.forEach(inputPath => {
          command = command.input(inputPath);
        });
        
        // Add background music
        command = command.input(bgMusicPath);
        
        // Add logo as input if available (premium tier)
        if (logoPath) {
          command = command.input(logoPath);
        }
        
        const musicInputIndex = (coverImagePath ? 1 : 0) + inputPaths.length;
        const logoInputIndex = logoPath ? musicInputIndex + 1 : -1;
        
        // Build filter complex for 9:16 output with cover intro
        // Each video: scale to fit within 1080x1920, pad with black bars
        let filterParts: string[] = [];
        let concatInputs: string[] = [];
        
        // Cover image filter (if present): scale to 9:16, no audio needed (will use silent)
        if (coverImagePath) {
          filterParts.push(`[0:v]scale=${outWidth}:${outHeight}:force_original_aspect_ratio=decrease,pad=${outWidth}:${outHeight}:(ow-iw)/2:(oh-ih)/2:black,setsar=1,fps=30[cover]`);
          filterParts.push(`anullsrc=channel_layout=stereo:sample_rate=44100,atrim=0:2[cover_audio]`);
          concatInputs.push('[cover][cover_audio]');
        }
        
        // Video filters: scale each to fit 9:16 with black padding
        const videoStartIndex = coverImagePath ? 1 : 0;
        for (let i = 0; i < inputPaths.length; i++) {
          const idx = videoStartIndex + i;
          filterParts.push(`[${idx}:v]scale=${outWidth}:${outHeight}:force_original_aspect_ratio=decrease,pad=${outWidth}:${outHeight}:(ow-iw)/2:(oh-ih)/2:black,setsar=1,fps=30[v${i}]`);
          filterParts.push(`[${idx}:a]aformat=sample_rates=44100:channel_layouts=stereo[a${i}]`);
          concatInputs.push(`[v${i}][a${i}]`);
        }
        
        // Concat all segments
        const totalSegments = (coverImagePath ? 1 : 0) + inputPaths.length;
        
        // Start with concat output
        filterParts.push(`${concatInputs.join('')}concat=n=${totalSegments}:v=1:a=1[concatv][concat_audio]`);
        
        // Build video filter chain: concat -> subtitles (optional) -> logo (optional) -> outv
        let currentVideoOutput = 'concatv';
        
        // Add subtitles for premium tiers (white text at bottom)
        if (srtPath) {
          // FFmpeg filtergraph escaping: within single quotes, escape ' as \'
          // Also escape : and \ for filter syntax
          const escapedSrtPath = srtPath
            .replace(/\\/g, '/')          // Convert backslashes to forward slashes
            .replace(/:/g, '\\:')         // Escape colons
            .replace(/'/g, "\\'");        // Escape single quotes
          const nextOutput = logoInputIndex >= 0 ? 'subv' : 'outv';
          filterParts.push(`[${currentVideoOutput}]subtitles='${escapedSrtPath}':force_style='FontName=Arial,FontSize=8,PrimaryColour=&HFFFFFF&,BorderStyle=0,Outline=0,Shadow=0,Alignment=2,MarginV=80,MarginL=220,MarginR=220,WrapStyle=2'[${nextOutput}]`);
          currentVideoOutput = nextOutput;
        }
        
        // Add logo watermark overlay for premium tiers (top left corner with rounded white box)
        if (logoInputIndex >= 0) {
          // Create solid white background using color source, overlay transparent logo onto it
          const cornerRadius = 16;
          const padding = 12;
          const logoWidth = 120;
          // Scale logo and keep its alpha channel, then clean up semi-transparent edge pixels
          // by converting their RGB to white (fixes black fringe artifacts)
          filterParts.push(`[${logoInputIndex}:v]scale=${logoWidth}:-1,format=rgba,geq=r='if(lt(alpha(X,Y),250),255,r(X,Y))':g='if(lt(alpha(X,Y),250),255,g(X,Y))':b='if(lt(alpha(X,Y),250),255,b(X,Y))':a='alpha(X,Y)'[logo_clean]`);
          // Create a solid white rectangle slightly larger than the logo (for padding)
          filterParts.push(`[logo_clean]split[logo_for_size][logo_for_overlay]`);
          // Generate white background: scale up for padding, fill with white
          filterParts.push(`[logo_for_size]scale=iw+${padding*2}:ih+${padding*2},format=rgba,drawbox=x=0:y=0:w=iw:h=ih:color=white:t=fill[white_rect]`);
          // Overlay transparent logo centered on white background
          filterParts.push(`[white_rect][logo_for_overlay]overlay=${padding}:${padding}[logo_on_white]`);
          // Apply rounded corners using geq filter on alpha channel
          filterParts.push(`[logo_on_white]geq=lum='lum(X,Y)':cb='cb(X,Y)':cr='cr(X,Y)':a='if(gt(abs(W/2-X),W/2-${cornerRadius})*gt(abs(H/2-Y),H/2-${cornerRadius}),if(lte(hypot(abs(W/2-X)-(W/2-${cornerRadius}),abs(H/2-Y)-(H/2-${cornerRadius})),${cornerRadius}),255,0),255)'[logo]`);
          filterParts.push(`[${currentVideoOutput}][logo]overlay=20:20[outv]`);
        } else if (currentVideoOutput !== 'outv') {
          // No logo - copy current output to final output name
          filterParts.push(`[${currentVideoOutput}]null[outv]`);
        }
        
        // Mix in background music at 6% volume
        filterParts.push(`[${musicInputIndex}:a]volume=0.06[musicv]`);
        filterParts.push(`[concat_audio][musicv]amix=inputs=2:duration=first[outa]`);
        
        const filterComplex = filterParts.join(';');
        
        command
          .complexFilter(filterComplex)
          .outputOptions([
            "-map", "[outv]",
            "-map", "[outa]",
            "-c:v", "libx264",
            "-c:a", "aac",
            "-preset", "fast",
            "-crf", "23",
            "-s", `${outWidth}x${outHeight}`
          ])
          .output(outputPath)
          .on("end", () => resolve())
          .on("error", (err) => reject(err))
          .run();
      });

      // Clean up temp files
      cleanupTempDirectories(projectId);
      
      // Clean up SRT file if it was generated
      if (srtPath) {
        try {
          fs.unlinkSync(srtPath);
        } catch (e) {
          // Ignore cleanup errors
        }
      }

      // Save the compiled video URL and submission count to the project
      await storage.updateProject(projectId, { 
        compiledVideoUrl: outputUrl,
        lastCompiledAt: new Date(),
        compiledSubmissionCount: validSubmissions.length
      });
      
      // Send completion emails to all contributors (async, non-blocking) - only once
      (async () => {
        try {
          const settings = await storage.getProjectEmailSettings(projectId);
          // Skip if completion emails already sent or disabled
          if (settings?.completionEmailSent) {
            console.log("[Email] Completion emails already sent for this project");
            return;
          }
          
          const emailInvites = await storage.getEmailInvites(projectId);
          const projectToken = await storage.getProjectToken(projectId);
          const baseUrl = process.env.PUBLIC_BASE_URL?.replace(/\/$/, '') || 'https://103legacy.com';
          const watchUrl = projectToken 
            ? `${baseUrl}/gift/${projectToken}`
            : `${baseUrl}/dashboard/projects/${projectId}`;
          
          let sentCount = 0;
          for (const invite of emailInvites) {
            if (invite.email && !invite.unsubscribed) {
              await sendCompletionEmail({
                toEmail: invite.email,
                toName: invite.name || undefined,
                recipientName: project.recipientFullName,
                watchUrl,
                submissionCount: validSubmissions.length,
              });
              sentCount++;
            }
          }
          
          // Mark completion emails as sent
          if (sentCount > 0) {
            await storage.upsertProjectEmailSettings({ 
              projectId, 
              completionEmailSent: true 
            });
          }
          console.log(`[Email] Sent completion emails to ${sentCount} contributors`);
        } catch (err) {
          console.error("[Email] Failed to send completion emails:", err);
        }
      })();

      res.json({ 
        previewUrl: outputUrl,
        compiledVideoUrl: outputUrl,
        videoCount: validSubmissions.length 
      });
    } catch (err) {
      console.error("Compilation error:", err);
      res.status(500).json({ message: "Failed to compile videos" });
    }
  });

  // Track preview generation status in memory with object storage URLs
  const previewGenerationStatus: Map<string, { 
    status: 'idle' | 'generating' | 'complete' | 'error';
    standardUrl: string | null;
    proUrl: string | null;
    videoCardUrl: string | null;
    error?: string;
    startedAt?: number;
    lastProgressAt?: number;
    generationId?: string;
  }> = new Map();

  const objectStorageService = new ObjectStorageService();
  
  const PREVIEW_TIMEOUT_MS = 60000;
  const STALE_GENERATION_MS = 120000;
  
  function generateGenerationId(): string {
    return `gen_${Date.now()}_${Math.random().toString(36).substring(7)}`;
  }
  
  function isCurrentGeneration(projectId: string, genId: string): boolean {
    const status = previewGenerationStatus.get(projectId);
    return status?.generationId === genId;
  }
  
  function runFfmpegWithTimeout(ffmpegCmd: any, timeoutMs: number, stepName: string): Promise<void> {
    return new Promise((resolve, reject) => {
      let finished = false;
      const timeout = setTimeout(() => {
        if (!finished) {
          finished = true;
          try { ffmpegCmd.kill('SIGKILL'); } catch (e) {}
          reject(new Error(`${stepName} timed out after ${timeoutMs / 1000}s`));
        }
      }, timeoutMs);
      
      ffmpegCmd
        .on('end', () => {
          if (!finished) {
            finished = true;
            clearTimeout(timeout);
            resolve();
          }
        })
        .on('error', (err: Error) => {
          if (!finished) {
            finished = true;
            clearTimeout(timeout);
            reject(err);
          }
        });
      
      ffmpegCmd.run();
    });
  }

  // Background preview generation function - uploads to object storage
  async function generatePreviewsInBackground(projectId: string, localVideoPath: string, generationId: string) {
    // Check if this generation is still current before starting
    if (!isCurrentGeneration(projectId, generationId)) {
      console.log(`[Preview] Generation ${generationId} for ${projectId} was superseded, aborting`);
      return;
    }
    
    const tempDir = path.join(uploadDir, projectId, 'temp-previews');
    
    if (!fs.existsSync(tempDir)) {
      fs.mkdirSync(tempDir, { recursive: true });
    }

    const standardPath = path.join(tempDir, 'standard-preview.mp4');
    const proPath = path.join(tempDir, 'pro-preview.mp4');
    const videoCardPath = path.join(tempDir, 'videocard-preview.mp4');
    
    const outWidth = 1080;
    const outHeight = 1920;

    try {
      console.log(`[Preview] Starting Standard preview generation for ${projectId}`);
      // Generate Standard preview first (fastest)
      const standardFfmpegCmd = ffmpeg(localVideoPath)
        .inputOptions(['-t', '3.5'])
        .complexFilter([
          `[0:v]scale=${outWidth}:${outHeight}:force_original_aspect_ratio=decrease,pad=${outWidth}:${outHeight}:(ow-iw)/2:(oh-ih)/2:black,setsar=1[outv]`
        ])
        .outputOptions([
          '-map', '[outv]',
          '-map', '0:a?',
          '-c:v', 'libx264',
          '-preset', 'fast',
          '-crf', '23',
          '-c:a', 'aac',
          '-b:a', '128k',
          '-shortest',
          '-y'
        ])
        .output(standardPath);
      
      await runFfmpegWithTimeout(standardFfmpegCmd, PREVIEW_TIMEOUT_MS, 'Standard preview');
      
      // Check if this generation is still current before updating
      if (!isCurrentGeneration(projectId, generationId)) {
        console.log(`[Preview] Generation ${generationId} for ${projectId} was superseded after standard, aborting`);
        return;
      }
      
      console.log(`[Preview] Standard preview generated, uploading...`);
      
      // Upload standard preview to object storage and save to database
      const standardObjectUrl = await objectStorageService.uploadFromFile(standardPath, 'video/mp4');
      const status = previewGenerationStatus.get(projectId);
      if (status && status.generationId === generationId) {
        status.standardUrl = standardObjectUrl;
        status.lastProgressAt = Date.now();
      }
      await storage.updateProject(projectId, { standardPreviewUrl: standardObjectUrl });
      console.log(`[Preview] Standard preview uploaded to ${standardObjectUrl}`);

      // Generate Pro preview (uses placeholder captions for speed - no Whisper API call)
      const bgMusicPath = path.join(process.cwd(), 'attached_assets', 'g6a8wy6nki4mnehyeskzhydpgkcw_1769039430344.mp3');
      const placeholderSrtPath = path.join(process.cwd(), 'attached_assets', 'preview-placeholder-captions.srt');

      console.log(`[Preview] Starting Pro preview generation for ${projectId}`);
      let proFilterParts: string[] = [];
      
      // Use placeholder captions for preview (actual transcription happens during final compilation)
      if (fs.existsSync(placeholderSrtPath)) {
        const escapedSrtPath = placeholderSrtPath.replace(/\\/g, '/').replace(/:/g, '\\:').replace(/'/g, "\\'");
        proFilterParts.push(
          `[0:v]scale=${outWidth}:${outHeight}:force_original_aspect_ratio=decrease,pad=${outWidth}:${outHeight}:(ow-iw)/2:(oh-ih)/2:black,setsar=1,fps=30,subtitles='${escapedSrtPath}':force_style='FontName=Arial,FontSize=8,PrimaryColour=&HFFFFFF&,BorderStyle=0,Outline=0,Shadow=0,Alignment=2,MarginV=80,MarginL=220,MarginR=220,WrapStyle=2'[outv]`
        );
      } else {
        console.log('[Preview] Warning: Placeholder SRT not found, proceeding without captions');
        proFilterParts.push(
          `[0:v]scale=${outWidth}:${outHeight}:force_original_aspect_ratio=decrease,pad=${outWidth}:${outHeight}:(ow-iw)/2:(oh-ih)/2:black,setsar=1,fps=30[outv]`
        );
      }
      
      proFilterParts.push(`[0:a]aformat=sample_rates=44100:channel_layouts=stereo[src_audio]`);
      proFilterParts.push(`[1:a]volume=0.06[musicv]`);
      proFilterParts.push(`[src_audio][musicv]amix=inputs=2:duration=first[outa]`);
      
      const proFilterGraph = proFilterParts.join(';');
      
      const proFfmpegCmd = ffmpeg(localVideoPath)
        .inputOptions(['-t', '3.5'])
        .input(bgMusicPath)
        .inputOptions(['-stream_loop', '-1'])
        .complexFilter(proFilterGraph)
        .outputOptions([
          '-map', '[outv]',
          '-map', '[outa]',
          '-c:v', 'libx264',
          '-preset', 'fast',
          '-crf', '23',
          '-c:a', 'aac',
          '-b:a', '128k',
          '-t', '3.5',
          '-y'
        ])
        .output(proPath);
      
      await runFfmpegWithTimeout(proFfmpegCmd, PREVIEW_TIMEOUT_MS, 'Pro preview');
      
      // Check if this generation is still current before updating
      if (!isCurrentGeneration(projectId, generationId)) {
        console.log(`[Preview] Generation ${generationId} for ${projectId} was superseded after pro, aborting`);
        return;
      }
      
      console.log(`[Preview] Pro preview generated, uploading...`);
      
      // Upload pro preview to object storage and save to database
      const proObjectUrl = await objectStorageService.uploadFromFile(proPath, 'video/mp4');
      const status2 = previewGenerationStatus.get(projectId);
      if (status2 && status2.generationId === generationId) {
        status2.proUrl = proObjectUrl;
        status2.lastProgressAt = Date.now();
      }
      await storage.updateProject(projectId, { proPreviewUrl: proObjectUrl });
      console.log(`[Preview] Pro preview uploaded to ${proObjectUrl}`);

      // Generate Video Card preview (uses Pro as source)
      console.log(`[Preview] Starting Video Card preview generation for ${projectId}`);
      const videoCardFramePath = path.join(process.cwd(), 'attached_assets', 'video-card-frame.png');

      const cutoutWidth = 1080;
      const cutoutHeight = 1520;
      const cutoutX = 460;
      const cutoutY = 80;
      const scaledHeight = Math.round(cutoutHeight * 0.77);
      const scaledWidth = Math.round(scaledHeight * (1080 / 1920));
      const offsetX = cutoutX + Math.round((cutoutWidth - scaledWidth) / 2);
      const offsetY = cutoutY + Math.round((cutoutHeight - scaledHeight) / 2) + 20;
      
      const cardFilterGraph = [
        `[0:v]scale=${scaledWidth}:${scaledHeight}[vid]`,
        `color=c=white:s=1920x1920:r=30,trim=duration=3.5[bg]`,
        `[bg][1:v]overlay=0:0:format=auto[frame_on_white]`,
        `[frame_on_white][vid]overlay=${offsetX}:${offsetY}[outv]`
      ].join(';');
      
      const cardFfmpegCmd = ffmpeg(proPath)
        .input(videoCardFramePath)
        .complexFilter(cardFilterGraph)
        .outputOptions([
          '-map', '[outv]',
          '-map', '0:a?',
          '-c:v', 'libx264',
          '-preset', 'fast',
          '-crf', '23',
          '-c:a', 'aac',
          '-b:a', '128k',
          '-t', '3.5',
          '-y'
        ])
        .output(videoCardPath);
      
      await runFfmpegWithTimeout(cardFfmpegCmd, PREVIEW_TIMEOUT_MS, 'Video Card preview');
      
      // Check if this generation is still current before updating
      if (!isCurrentGeneration(projectId, generationId)) {
        console.log(`[Preview] Generation ${generationId} for ${projectId} was superseded after video card, aborting`);
        return;
      }
      
      console.log(`[Preview] Video Card preview generated, uploading...`);
      
      // Upload video card preview to object storage and save to database
      const videoCardObjectUrl = await objectStorageService.uploadFromFile(videoCardPath, 'video/mp4');
      const status3 = previewGenerationStatus.get(projectId);
      if (status3 && status3.generationId === generationId) {
        status3.videoCardUrl = videoCardObjectUrl;
        status3.status = 'complete';
        status3.lastProgressAt = Date.now();
      }
      await storage.updateProject(projectId, { videoCardPreviewUrl: videoCardObjectUrl });
      console.log(`[Preview] Video Card preview uploaded to ${videoCardObjectUrl}`);
      console.log(`[Preview] All previews complete for ${projectId} (generation ${generationId})`);
      
      // Clean up temp files
      try {
        if (fs.existsSync(standardPath)) fs.unlinkSync(standardPath);
        if (fs.existsSync(proPath)) fs.unlinkSync(proPath);
        if (fs.existsSync(videoCardPath)) fs.unlinkSync(videoCardPath);
        if (fs.existsSync(tempDir)) fs.rmdirSync(tempDir);
      } catch (cleanupErr) {
        console.log('[Preview] Temp file cleanup warning:', cleanupErr);
      }

    } catch (err) {
      console.error(`[Preview] Generation error for ${projectId} (generation ${generationId}):`, err);
      // Only update status if this is still the current generation
      if (isCurrentGeneration(projectId, generationId)) {
        const status = previewGenerationStatus.get(projectId);
        if (status) {
          status.status = 'error';
          status.error = err instanceof Error ? err.message : 'Unknown error';
        }
      }
    }
  }

  // Generate 3.5-second package preview clips (standard, pro, video_card)
  // Returns immediately with status, generates in background
  app.get("/api/projects/:id/package-previews", async (req, res) => {
    try {
      const projectId = req.params.id;
      if (!isValidUUID(projectId)) {
        return res.status(400).json({ message: "Invalid project ID format" });
      }

      const project = await storage.getProject(projectId);
      if (!project) return res.status(404).json({ message: "Project not found" });

      const submissions = await storage.getSubmissions(projectId);
      const validSubmissions = submissions.filter(s => s.videoUrl);

      if (validSubmissions.length === 0) {
        return res.status(400).json({ message: "No videos available for preview" });
      }

      // Check database first for persisted preview URLs
      if (project.standardPreviewUrl && project.proPreviewUrl && project.videoCardPreviewUrl) {
        console.log(`[Preview] Returning persisted previews from database for ${projectId}`);
        return res.json({
          status: 'complete',
          standard: project.standardPreviewUrl,
          pro: project.proPreviewUrl,
          video_card: project.videoCardPreviewUrl,
        });
      }

      // Check if we have cached status with object storage URLs (in-memory for current session)
      let genStatus = previewGenerationStatus.get(projectId);
      
      // If complete with all URLs in memory, return them
      if (genStatus?.status === 'complete' && genStatus.standardUrl && genStatus.proUrl && genStatus.videoCardUrl) {
        return res.json({
          status: 'complete',
          standard: genStatus.standardUrl,
          pro: genStatus.proUrl,
          video_card: genStatus.videoCardUrl,
        });
      }

      // If generation is in progress, check for stale state
      if (genStatus?.status === 'generating') {
        const now = Date.now();
        const startedAt = genStatus.startedAt || 0;
        const lastProgressAt = genStatus.lastProgressAt || startedAt;
        
        // If no progress in 2 minutes, reset and restart
        if (now - lastProgressAt > STALE_GENERATION_MS) {
          console.log(`[Preview] Generation stale for ${projectId}, restarting...`);
          previewGenerationStatus.delete(projectId);
          genStatus = undefined;
        } else {
          // Still generating, return current status
          return res.json({
            status: 'generating',
            standard: genStatus.standardUrl || project.standardPreviewUrl,
            pro: genStatus.proUrl || project.proPreviewUrl,
            video_card: genStatus.videoCardUrl || project.videoCardPreviewUrl,
          });
        }
      }

      // If error, return error status with any partial URLs from database
      if (genStatus?.status === 'error') {
        return res.json({
          status: 'error',
          standard: genStatus.standardUrl || project.standardPreviewUrl,
          pro: genStatus.proUrl || project.proPreviewUrl,
          video_card: genStatus.videoCardUrl || project.videoCardPreviewUrl,
          error: genStatus.error,
        });
      }

      // Start new background generation
      const now = Date.now();
      const genId = generateGenerationId();
      console.log(`[Preview] Starting new preview generation for ${projectId} (generation ${genId})`);
      previewGenerationStatus.set(projectId, {
        status: 'generating',
        standardUrl: project.standardPreviewUrl || null,
        proUrl: project.proPreviewUrl || null,
        videoCardUrl: project.videoCardPreviewUrl || null,
        startedAt: now,
        lastProgressAt: now,
        generationId: genId,
      });

      // Download video and start generation in background
      const firstSub = validSubmissions[0];
      getLocalVideoPath(firstSub.videoUrl!, projectId, 0)
        .then(localVideoPath => {
          generatePreviewsInBackground(projectId, localVideoPath, genId);
        })
        .catch(err => {
          console.error(`[Preview] Failed to download video for ${projectId} (generation ${genId}):`, err);
          const status = previewGenerationStatus.get(projectId);
          if (status && status.generationId === genId) {
            status.status = 'error';
            status.error = 'Failed to download video';
          }
        });

      return res.json({
        status: 'generating',
        standard: project.standardPreviewUrl || null,
        pro: project.proPreviewUrl || null,
        video_card: project.videoCardPreviewUrl || null,
      });
    } catch (err) {
      console.error("Package preview generation error:", err);
      res.status(500).json({ message: "Failed to generate package previews" });
    }
  });

  // Compile Valentine template video (trimmed clips synced to beat with audio track)
  app.post("/api/projects/:id/compile-valentine", async (req, res) => {
    try {
      const projectId = req.params.id;
      if (!isValidUUID(projectId)) {
        return res.status(400).json({ message: "Invalid project ID format" });
      }
      
      const project = await storage.getProject(projectId);
      if (!project) return res.status(404).json({ message: "Project not found" });
      
      if (!project.useValentineTemplate) {
        return res.status(400).json({ message: "Project is not using Valentine template" });
      }

      const submissions = await storage.getSubmissions(projectId);
      if (submissions.length === 0) {
        return res.status(400).json({ message: "No videos to compile" });
      }

      // Filter to only submissions with valid video URLs and trim data
      const validSubmissions = submissions.filter(s => 
        s.videoUrl && 
        s.trimStartMs !== null
      );
      
      if (validSubmissions.length === 0) {
        return res.status(400).json({ message: "No valid trimmed video clips found" });
      }

      const outputFilename = `valentine-${Date.now()}.mp4`;
      const outputPath = path.join(uploadDir, projectId, outputFilename);
      const outputUrl = `/uploads/${projectId}/${outputFilename}`;
      
      // Create temp directory for trimmed clips
      const tempDir = path.join(uploadDir, projectId, 'temp_valentine');
      if (!fs.existsSync(tempDir)) {
        fs.mkdirSync(tempDir, { recursive: true });
      }

      // Audio track path (background music for Valentine template)
      const audioTrackPath = path.join(process.cwd(), 'attached_assets', 'g6a8wy6nki4mnehyeskzhydpgkcw_1769039430344.mp3');
      
      // Check if project has premium tier (pro or video_card) for logo watermark
      const isPremiumTier = project.packageTier === 'pro' || project.packageTier === 'video_card';
      
      // Get organization logo for watermark (premium tiers only)
      let logoPath: string | null = null;
      if (isPremiumTier) {
        if (project.organizationId) {
          const org = await storage.getOrganization(project.organizationId);
          if (org?.logoUrl) {
            try {
              if (!fs.existsSync(tempDir)) {
                fs.mkdirSync(tempDir, { recursive: true });
              }
              
              if (org.logoUrl.startsWith('/objects/') || org.logoUrl.startsWith('/public-objects/')) {
                // Download from object storage
                const logoFile = await objectStorageService.getObjectEntityFile(org.logoUrl);
                const [buffer] = await logoFile.download();
                logoPath = path.join(tempDir, 'org_logo.png');
                fs.writeFileSync(logoPath, buffer);
              } else if (org.logoUrl.startsWith('http://') || org.logoUrl.startsWith('https://')) {
                // Download from HTTP URL
                const response = await fetch(org.logoUrl);
                const contentType = response.headers.get('content-type') || '';
                if (response.ok && contentType.includes('image')) {
                  const buffer = Buffer.from(await response.arrayBuffer());
                  // Detect format from magic bytes and use correct extension
                  const isPng = buffer[0] === 0x89 && buffer[1] === 0x50;
                  const isJpeg = buffer[0] === 0xFF && buffer[1] === 0xD8;
                  if ((isPng || isJpeg) && buffer.length > 100) {
                    const ext = isPng ? 'png' : 'jpg';
                    logoPath = path.join(tempDir, `org_logo.${ext}`);
                    fs.writeFileSync(logoPath, buffer);
                  }
                }
              } else if (org.logoUrl.startsWith('/uploads/')) {
                // Local file path
                const localPath = path.join(process.cwd(), org.logoUrl);
                if (fs.existsSync(localPath)) {
                  logoPath = localPath;
                }
              }
            } catch (e) {
              console.log("Could not download organization logo:", e);
            }
          }
        }
        // Fallback to 103Legacy logo if no org logo
        if (!logoPath) {
          const defaultLogoPath = path.join(process.cwd(), 'attached_assets', 'logo.png');
          if (fs.existsSync(defaultLogoPath)) {
            logoPath = defaultLogoPath;
          }
        }
      }
      
      const clipDurationSec = 1; // 1 second per clip
      const trimmedClipPaths: string[] = [];
      const downloadedPaths: string[] = []; // Track downloaded cloud videos for cleanup
      const totalVideoDuration = validSubmissions.length * clipDurationSec;

      // Step 1: Trim each clip to the selected segment (muted - video only)
      // For slow motion clips: grab 0.5s of footage, slow to 50% speed to get 1s smooth output
      for (let i = 0; i < validSubmissions.length; i++) {
        const sub = validSubmissions[i];
        // Get local path - downloads cloud videos if needed
        const inputPath = await getLocalVideoPath(sub.videoUrl!, projectId, i);
        if (sub.videoUrl!.startsWith('/objects/')) {
          downloadedPaths.push(inputPath); // Track for cleanup
        }
        const trimmedPath = path.join(tempDir, `clip_${i}.mp4`);
        const startTime = (sub.trimStartMs || 0) / 1000;
        const isSlowMotion = sub.slowMotion === true;

        // For slow motion at 50% speed: 0.5s source → 1s output (more footage = smoother result)
        // For normal: 1s source → 1s output
        // Add extra 0.1s buffer to account for frame rounding
        const sourceDuration = isSlowMotion ? 0.6 : 1.1;
        
        // Build video filter chain
        let videoFilter: string;
        if (isSlowMotion) {
          // Scale first, then slow down 50%, interpolate for smoothness
          videoFilter = [
            'scale=720:1280:force_original_aspect_ratio=decrease',
            'pad=720:1280:(ow-iw)/2:(oh-ih)/2',
            'setpts=2*PTS',
            'minterpolate=fps=60:mi_mode=mci:mc_mode=aobmc:me_mode=bidir:vsbmc=1',
            'fps=30',
            'setpts=PTS-STARTPTS'
          ].join(',');
        } else {
          // Normal clips: scale and set fps
          videoFilter = [
            'scale=720:1280:force_original_aspect_ratio=decrease',
            'pad=720:1280:(ow-iw)/2:(oh-ih)/2',
            'fps=30',
            'setpts=PTS-STARTPTS'
          ].join(',');
        }

        await new Promise<void>((resolve, reject) => {
          ffmpeg(inputPath)
            .setStartTime(startTime)
            .setDuration(sourceDuration)
            .outputOptions([
              '-vf', videoFilter,
              '-c:v', 'libx264',
              '-an', // No audio - mute video clips
              '-preset', 'fast',
              '-crf', '23',
              '-t', '1', // Force exactly 1 second output
              '-video_track_timescale', '30000' // Precise timing
            ])
            .output(trimmedPath)
            .on('end', () => {
              trimmedClipPaths.push(trimmedPath);
              resolve();
            })
            .on('error', (err) => reject(err))
            .run();
        });
      }

      // Step 2: Concatenate all trimmed clips (video only)
      const silentVideoPath = path.join(tempDir, 'silent_video.mp4');
      await new Promise<void>((resolve, reject) => {
        let command = ffmpeg();
        
        trimmedClipPaths.forEach(clipPath => {
          command = command.input(clipPath);
        });
        
        const filterInputs = trimmedClipPaths.map((_, i) => `[${i}:v:0]`).join("");
        const filterComplex = `${filterInputs}concat=n=${trimmedClipPaths.length}:v=1:a=0[outv]`;
        
        command
          .complexFilter(filterComplex)
          .outputOptions([
            "-map", "[outv]",
            "-c:v", "libx264",
            "-preset", "fast",
            "-crf", "23"
          ])
          .output(silentVideoPath)
          .on("end", () => resolve())
          .on("error", (err) => reject(err))
          .run();
      });

      // Step 3: Add audio track at 6% volume and optional logo overlay for premium tiers
      await new Promise<void>((resolve, reject) => {
        let command = ffmpeg()
          .input(silentVideoPath)
          .input(audioTrackPath);
        
        if (logoPath) {
          // With logo: add logo input and overlay
          command = command.input(logoPath);
          
          const cornerRadius = 12;
          command
            .complexFilter([
              '[1:a]volume=0.06[musicv]',
              `[2:v]scale=80:-1,colorkey=black:0.1:0.2,pad=w=iw+20:h=ih+20:x=10:y=10:color=white,format=rgba,geq=lum='lum(X,Y)':cb='cb(X,Y)':cr='cr(X,Y)':a='if(gt(abs(W/2-X),W/2-${cornerRadius})*gt(abs(H/2-Y),H/2-${cornerRadius}),if(lte(hypot(abs(W/2-X)-(W/2-${cornerRadius}),abs(H/2-Y)-(H/2-${cornerRadius})),${cornerRadius}),255,0),255)'[logo]`,
              '[0:v][logo]overlay=16:16[outv]'
            ].join(';'))
            .outputOptions([
              "-c:v", "libx264",
              "-c:a", "aac",
              "-preset", "fast",
              "-crf", "23",
              "-t", String(totalVideoDuration),
              "-map", "[outv]",
              "-map", "[musicv]",
              "-shortest"
            ])
            .output(outputPath)
            .on("end", () => resolve())
            .on("error", (err) => reject(err))
            .run();
        } else {
          // Without logo: just add audio with volume adjustment
          command
            .complexFilter('[1:a]volume=0.06[musicv]')
            .outputOptions([
              "-c:v", "copy",
              "-c:a", "aac",
              "-t", String(totalVideoDuration),
              "-map", "0:v:0",
              "-map", "[musicv]",
              "-shortest"
            ])
            .output(outputPath)
            .on("end", () => resolve())
            .on("error", (err) => reject(err))
            .run();
        }
      });

      // Clean up temp files
      try {
        for (const clipPath of trimmedClipPaths) {
          if (fs.existsSync(clipPath)) {
            fs.unlinkSync(clipPath);
          }
        }
        if (fs.existsSync(silentVideoPath)) {
          fs.unlinkSync(silentVideoPath);
        }
      } catch (e) {
        console.log("Temp file cleanup warning:", e);
      }
      
      // Clean up temp directories (including downloaded cloud videos)
      cleanupTempDirectories(projectId);

      // Save compiled video URL and submission count to project
      await storage.updateProject(projectId, { 
        compiledVideoUrl: outputUrl,
        lastCompiledAt: new Date(),
        compiledSubmissionCount: validSubmissions.length
      });
      
      // Send completion emails to all contributors (async, non-blocking) - only once
      (async () => {
        try {
          const settings = await storage.getProjectEmailSettings(projectId);
          // Skip if completion emails already sent
          if (settings?.completionEmailSent) {
            console.log("[Email] Completion emails already sent for this project");
            return;
          }
          
          const emailInvites = await storage.getEmailInvites(projectId);
          const projectToken = await storage.getProjectToken(projectId);
          const baseUrl = process.env.PUBLIC_BASE_URL?.replace(/\/$/, '') || 'https://103legacy.com';
          const watchUrl = projectToken 
            ? `${baseUrl}/gift/${projectToken}`
            : `${baseUrl}/dashboard/projects/${projectId}`;
          
          let sentCount = 0;
          for (const invite of emailInvites) {
            if (invite.email && !invite.unsubscribed) {
              await sendCompletionEmail({
                toEmail: invite.email,
                toName: invite.name || undefined,
                recipientName: project.recipientFullName,
                watchUrl,
                submissionCount: validSubmissions.length,
              });
              sentCount++;
            }
          }
          
          // Mark completion emails as sent
          if (sentCount > 0) {
            await storage.upsertProjectEmailSettings({ 
              projectId, 
              completionEmailSent: true 
            });
          }
          console.log(`[Email] Sent completion emails to ${sentCount} contributors`);
        } catch (err) {
          console.error("[Email] Failed to send completion emails:", err);
        }
      })();

      res.json({ 
        previewUrl: outputUrl,
        compiledVideoUrl: outputUrl,
        videoCount: validSubmissions.length,
        totalDuration: totalVideoDuration
      });
    } catch (err) {
      console.error("Valentine compilation error:", err);
      res.status(500).json({ message: "Failed to compile Valentine video" });
    }
  });

  // === Admin ===
  app.get(api.admin.listProjects.path, async (req, res) => {
    const projects = await storage.getAllProjects();
    res.json(projects);
  });

  // Admin password verification endpoint
  app.post("/api/admin/verify-password", async (req, res) => {
    try {
      const { password } = req.body;
      const adminPassword = process.env.ADMIN_PASSWORD || "admin123";
      
      if (password === adminPassword) {
        // Set admin verified in session
        const session = req.session as any;
        session.adminVerified = true;
        res.json({ success: true });
      } else {
        res.status(401).json({ message: "Invalid password" });
      }
    } catch (error) {
      console.error("Admin password verification error:", error);
      res.status(500).json({ message: "Verification failed" });
    }
  });

  // Check if admin is verified
  app.get("/api/admin/check-access", async (req, res) => {
    const session = req.session as any;
    res.json({ verified: !!session.adminVerified });
  });

  // Track page view for analytics
  app.post("/api/analytics/pageview", async (req, res) => {
    try {
      const { path } = req.body;
      const sessionId = req.sessionID || null;
      const userAgent = req.headers["user-agent"] || null;
      const referer = req.headers["referer"] || null;
      const ip = req.ip || req.headers["x-forwarded-for"]?.toString() || null;
      
      await db.insert(pageViews).values({
        path,
        sessionId,
        userAgent,
        referer,
        ip,
      });
      
      res.json({ success: true });
    } catch (error) {
      console.error("Failed to track page view:", error);
      res.json({ success: false });
    }
  });

  // Admin analytics endpoint
  app.get("/api/admin/analytics", async (req, res) => {
    try {
      const session = req.session as any;
      if (!session.adminVerified) {
        return res.status(401).json({ message: "Admin access required" });
      }

      const { startDate, endDate } = req.query;
      
      let dateFilter: { start: Date; end: Date } | null = null;
      if (startDate && endDate) {
        dateFilter = {
          start: new Date(startDate as string),
          end: new Date(endDate as string),
        };
      }

      // Get all metrics
      const allProjects = await storage.getAllProjects();
      
      // Filter by date if provided
      let filteredProjects = allProjects;
      if (dateFilter) {
        filteredProjects = allProjects.filter(p => {
          const createdAt = p.createdAt ? new Date(p.createdAt) : null;
          if (!createdAt) return false;
          return createdAt >= dateFilter!.start && createdAt <= dateFilter!.end;
        });
      }

      // Calculate metrics
      const projectsCreated = filteredProjects.length;
      const projectsPaid = filteredProjects.filter(p => p.paymentStatus === "paid").length;
      
      // Calculate revenue (assuming $49 standard, $99 pro, $149 video_card)
      const tierPrices: Record<string, number> = {
        standard: 4900,
        pro: 9900,
        video_card: 14900,
      };
      const revenue = filteredProjects
        .filter(p => p.paymentStatus === "paid" && p.packageTier)
        .reduce((sum, p) => sum + (tierPrices[p.packageTier!] || 0), 0);
      
      const avgOrderValue = projectsPaid > 0 ? revenue / projectsPaid : 0;

      // Get page views count
      let pageViewsCount = 0;
      let uniqueVisitors = 0;
      
      if (dateFilter) {
        const pvResult = await db
          .select({ count: count() })
          .from(pageViews)
          .where(and(
            gte(pageViews.createdAt, dateFilter.start),
            lte(pageViews.createdAt, dateFilter.end)
          ));
        pageViewsCount = pvResult[0]?.count || 0;
        
        const uniqueResult = await db.execute(sql`
          SELECT COUNT(DISTINCT session_id) as unique_count 
          FROM page_views 
          WHERE created_at >= ${dateFilter.start} AND created_at <= ${dateFilter.end}
        `);
        uniqueVisitors = Number((uniqueResult.rows[0] as any)?.unique_count) || 0;
      } else {
        const pvResult = await db.select({ count: count() }).from(pageViews);
        pageViewsCount = pvResult[0]?.count || 0;
        
        const uniqueResult = await db.execute(sql`
          SELECT COUNT(DISTINCT session_id) as unique_count FROM page_views
        `);
        uniqueVisitors = Number((uniqueResult.rows[0] as any)?.unique_count) || 0;
      }

      res.json({
        metrics: {
          pageViews: pageViewsCount,
          uniqueVisitors,
          projectsCreated,
          projectsPaid,
          revenue,
          avgOrderValue,
        },
      });
    } catch (error) {
      console.error("Analytics error:", error);
      res.status(500).json({ message: "Failed to fetch analytics" });
    }
  });

  // Admin orders endpoint - detailed view for Shopify-style orders table
  app.get("/api/admin/orders", async (req, res) => {
    try {
      const session = req.session as AuthenticatedSession;
      if (!session.userId) {
        return res.status(401).json({ message: "Authentication required" });
      }
      
      const profile = await storage.getProfileById(session.userId);
      if (!profile || (profile.role !== "admin" && profile.role !== "va")) {
        return res.status(403).json({ message: "Admin access required" });
      }

      const allProjects = await storage.getAllProjects();
      
      // Get submission counts for each project
      const ordersWithDetails = await Promise.all(allProjects.map(async (project) => {
        const submissions = await storage.getSubmissions(project.id);
        return {
          id: project.id,
          orderNumber: project.id.slice(0, 8).toUpperCase(),
          createdAt: project.createdAt,
          recipientFullName: project.recipientFullName,
          occasionType: project.occasionType,
          status: project.status,
          paymentStatus: project.paymentStatus || "pending",
          packageTier: project.packageTier,
          paidAt: project.paidAt,
          deliveryDeadline: project.deliveryDeadline,
          submissionCount: submissions.length,
          ownerEmail: project.owner?.email || null,
          ownerName: project.owner?.fullName || null,
          organizationId: project.organizationId,
          compiledVideoUrl: project.compiledVideoUrl,
        };
      }));

      res.json(ordersWithDetails);
    } catch (err) {
      console.error("Admin orders error:", err);
      res.status(500).json({ message: "Failed to fetch orders" });
    }
  });

  app.post("/api/admin/shopify/retry/:projectId", async (req, res) => {
    try {
      const session = req.session as AuthenticatedSession;
      if (!session.userId) {
        return res.status(401).json({ message: "Authentication required" });
      }

      const profile = await storage.getProfileById(session.userId);
      if (!profile || (profile.role !== "admin" && profile.role !== "va")) {
        return res.status(403).json({ message: "Admin access required" });
      }

      const { projectId } = req.params;
      const project = await storage.getProject(projectId);
      if (!project) {
        return res.status(404).json({ message: "Project not found" });
      }

      if (project.packageTier !== "video_card") {
        return res.status(400).json({ message: "Only video_card projects can have Shopify orders" });
      }

      if (project.shopifyOrderId) {
        return res.json({
          success: true,
          shopifyOrderId: project.shopifyOrderId,
          shopifyOrderNumber: project.shopifyOrderNumber,
          message: "Shopify order already exists for this project",
        });
      }

      if (!shopifyService.isConfigured()) {
        return res.status(500).json({ message: "Shopify is not configured" });
      }

      const ownerProfile = project.ownerId ? await storage.getProfile(project.ownerId) : null;
      const customerEmail = ownerProfile?.email || undefined;
      const projectName = `${project.occasionType} for ${project.recipientFullName}`;

      const cardOrderLike = project.recipientAddressStreet ? {
        shippingName: project.recipientFullName,
        shippingAddress1: project.recipientAddressStreet,
        shippingAddress2: null,
        shippingCity: project.recipientAddressCity || "",
        shippingState: project.recipientAddressState || "",
        shippingZip: project.recipientAddressZip || "",
        shippingCountry: project.recipientAddressCountry || "US",
        priceInCents: 10000,
      } : {
        shippingName: project.recipientFullName,
        shippingAddress1: "Address pending",
        shippingAddress2: null,
        shippingCity: "Pending",
        shippingState: "Pending",
        shippingZip: "00000",
        shippingCountry: "US",
        priceInCents: 10000,
      };

      const shopifyResult = await shopifyService.createDraftOrderFromCardOrder(
        cardOrderLike as any,
        projectName,
        customerEmail
      );

      await db
        .update(projects)
        .set({
          shopifyOrderId: shopifyResult.orderId,
          shopifyOrderNumber: shopifyResult.orderNumber,
        })
        .where(eq(projects.id, projectId));

      console.log(`[Shopify] Admin retry: Order created: ${shopifyResult.orderNumber} for project ${projectId}`);

      res.json({
        success: true,
        shopifyOrderId: shopifyResult.orderId,
        shopifyOrderNumber: shopifyResult.orderNumber,
      });
    } catch (err: any) {
      console.error("Admin Shopify retry error:", err);
      res.status(500).json({ message: "Failed to create Shopify order", details: err?.message });
    }
  });

  app.post("/api/admin/repair-video/:submissionId", async (req, res) => {
    let inputPath = '';
    let outputPath = '';
    try {
      const session = req.session as any;
      if (!session.adminVerified) {
        return res.status(401).json({ message: "Admin access required" });
      }

      const { submissionId } = req.params;
      const submission = await storage.getSubmission(submissionId);
      if (!submission || !submission.videoUrl) {
        return res.status(404).json({ message: "Submission or video not found" });
      }

      if (!submission.videoUrl.startsWith('/objects/')) {
        return res.status(400).json({ message: "Video is not in object storage" });
      }

      console.log(`[Repair] Starting repair for submission ${submissionId}, video: ${submission.videoUrl}`);

      const repairDir = path.join(uploadDir, 'repair');
      if (!fs.existsSync(repairDir)) fs.mkdirSync(repairDir, { recursive: true });

      const ts = Date.now();
      inputPath = path.join(repairDir, `input_${ts}.mp4`);
      outputPath = path.join(repairDir, `output_${ts}.mp4`);

      const objectFile = await objectStorageService.getObjectEntityFile(submission.videoUrl);
      const [buffer] = await objectFile.download();
      fs.writeFileSync(inputPath, buffer);
      const fileSizeMB = buffer.length / (1024 * 1024);
      console.log(`[Repair] Downloaded ${fileSizeMB.toFixed(1)}MB`);

      let audioSampleRate = 0;
      await new Promise<void>((resolve) => {
        ffmpeg.ffprobe(inputPath, (err, metadata) => {
          if (!err && metadata?.streams) {
            const audioStream = metadata.streams.find((s: any) => s.codec_type === 'audio');
            if (audioStream) audioSampleRate = (audioStream as any).sample_rate || 0;
          }
          resolve();
        });
      });

      const needsAudioFix = audioSampleRate > 48000;
      console.log(`[Repair] Audio: ${audioSampleRate}Hz, needsAudioFix: ${needsAudioFix}`);

      await new Promise<void>((resolve, reject) => {
        const timer = setTimeout(() => reject(new Error("Repair timed out")), 600000);

        const command = ffmpeg(inputPath)
          .setFfmpegPath(ffmpegStatic as string)
          .videoCodec('copy')
          .outputOptions(['-movflags', '+faststart', '-max_muxing_queue_size', '1024']);

        if (needsAudioFix) {
          command.audioCodec('aac').outputOptions(['-b:a', '128k', '-ar', '48000']);
        } else {
          command.audioCodec('copy');
        }

        command.output(outputPath)
          .on('end', () => { clearTimeout(timer); resolve(); })
          .on('error', (err) => { clearTimeout(timer); reject(err); })
          .run();
      });

      const outputBuffer = fs.readFileSync(outputPath);
      const newObjectPath = await objectStorageService.uploadBuffer(
        outputBuffer,
        'video/mp4'
      );

      await storage.updateSubmissionVideoPath(submissionId, newObjectPath);

      console.log(`[Repair] Fixed: ${submission.videoUrl} → ${newObjectPath}`);
      res.json({ success: true, oldPath: submission.videoUrl, newPath: newObjectPath });
    } catch (err: any) {
      console.error(`[Repair] Error:`, err);
      res.status(500).json({ message: "Repair failed", error: err?.message });
    } finally {
      try { if (inputPath && fs.existsSync(inputPath)) fs.unlinkSync(inputPath); } catch {}
      try { if (outputPath && fs.existsSync(outputPath)) fs.unlinkSync(outputPath); } catch {}
    }
  });

  // === SMS Group ===
  app.post("/api/projects/:id/sms-group", async (req, res) => {
    try {
      const projectId = req.params.id;
      if (!isValidUUID(projectId)) {
        return res.status(400).json({ message: "Invalid project ID format" });
      }
      
      const project = await storage.getProject(projectId);
      if (!project) return res.status(404).json({ message: "Project not found" });

      const { members } = req.body as { members: { name: string; phone: string }[] };
      
      if (!members || !Array.isArray(members) || members.length === 0) {
        return res.status(400).json({ message: "At least one member is required" });
      }

      // Enable SMS group on the project
      await storage.enableSmsGroup(projectId);

      // Add members
      const addedMembers = [];
      for (const member of members) {
        const cleanPhone = member.phone.replace(/\D/g, "");
        if (cleanPhone.length >= 10) {
          const memberToken = randomUUID().split('-')[0] + randomUUID().split('-')[0];
          const newMember = await storage.addSmsGroupMember({
            projectId,
            name: member.name.trim(),
            phone: cleanPhone
          }, memberToken);
          addedMembers.push(newMember);
        }
      }

      // Send welcome messages to all members
      const projectToken = await storage.getProjectToken(projectId);
      const origin = `https://${req.get('host')}`;
      
      const groupCoverUrl = project.coverImageUrl;
      const groupHasExternalCover = groupCoverUrl && groupCoverUrl.startsWith('http');
      
      for (const member of addedMembers) {
        const personalizedLink = `${origin}/c/${projectToken}?m=${member.memberToken}`;
        const welcomeMessage = `Hi ${member.name}! You're part of a group creating a video gift for ${project.recipientFullName}'s ${project.occasionType || "special occasion"}. Record your video here: ${personalizedLink}`;
        
        const formattedPhone = member.phone.startsWith('1') ? `+${member.phone}` : `+1${member.phone}`;
        let smsResult;
        if (groupHasExternalCover) {
          smsResult = await sendMMS(formattedPhone, welcomeMessage, groupCoverUrl);
        } else {
          smsResult = await sendSMS(formattedPhone, welcomeMessage);
        }
        if (!smsResult.success) {
          console.error(`[SMS Group] Failed to send welcome to ${member.phone}:`, smsResult.error);
        }
      }
      
      console.log(`[SMS] Created SMS group for project ${projectId} with ${addedMembers.length} members`);

      res.status(201).json({ success: true, memberCount: addedMembers.length });
    } catch (err) {
      console.error("SMS group creation error:", err);
      res.status(500).json({ message: "Failed to create SMS group" });
    }
  });

  app.get("/api/projects/:id/sms-group", async (req, res) => {
    try {
      const projectId = req.params.id;
      const members = await storage.getSmsGroupMembers(projectId);
      res.json(members);
    } catch (err) {
      res.status(500).json({ message: "Failed to get SMS group" });
    }
  });

  // SMS Invite - Send opt-in request to a single person
  app.post("/api/projects/:id/sms-invite", async (req, res) => {
    try {
      const projectId = req.params.id;
      if (!isValidUUID(projectId)) {
        return res.status(400).json({ message: "Invalid project ID format" });
      }
      
      const project = await storage.getProject(projectId);
      if (!project) return res.status(404).json({ message: "Project not found" });

      const { name, phone } = req.body as { name: string; phone: string };
      
      if (!name || !phone) {
        return res.status(400).json({ message: "Name and phone are required" });
      }

      const cleanPhone = phone.replace(/\D/g, "");
      if (cleanPhone.length < 10) {
        return res.status(400).json({ message: "Invalid phone number" });
      }

      // Generate unique member token for personalized link
      const memberToken = randomUUID().split('-')[0] + randomUUID().split('-')[0];
      
      // Get project token for the link
      const projectToken = await storage.getProjectToken(projectId);
      if (!projectToken) {
        return res.status(500).json({ message: "Project token not found" });
      }

      // Add member with pending consent status and memberToken
      const member = await storage.addSmsGroupMember({
        projectId,
        name: name.trim(),
        phone: cleanPhone
      }, memberToken);

      // Build the personalized contributor link
      const origin = `https://${req.get('host')}`;
      const personalizedLink = `${origin}/c/${projectToken}?m=${memberToken}`;

      // Compose opt-in message with personalized link
      const optInMessage = `Hi ${name}! You're invited to record a video message for ${project.recipientFullName}'s ${project.occasionType || "special occasion"} gift. Record your video here: ${personalizedLink}`;
      
      // Send SMS/MMS via Twilio - use MMS if project has an external cover image (GIF/photo URL)
      const formattedPhone = cleanPhone.startsWith('1') ? `+${cleanPhone}` : `+1${cleanPhone}`;
      const coverUrl = project.coverImageUrl;
      const isExternalUrl = coverUrl && coverUrl.startsWith('http');
      
      let smsResult;
      if (isExternalUrl) {
        console.log(`[SMS Invite] Sending MMS with cover image to ${cleanPhone}`);
        smsResult = await sendMMS(formattedPhone, optInMessage, coverUrl);
      } else {
        smsResult = await sendSMS(formattedPhone, optInMessage);
      }
      
      if (!smsResult.success) {
        console.error(`[SMS Invite] Failed to send to ${cleanPhone}:`, smsResult.error);
      } else {
        console.log(`[SMS Invite] Sent to ${cleanPhone}: ${smsResult.messageId}`);
      }

      // Enable SMS group on the project if not already
      if (!project.smsGroupEnabled) {
        await storage.enableSmsGroup(projectId);
      }

      res.status(201).json({ 
        success: true, 
        member,
        message: "Opt-in request sent"
      });
    } catch (err) {
      console.error("SMS invite error:", err);
      res.status(500).json({ message: "Failed to send invite" });
    }
  });

  // === AI Image Generation ===
  registerImageRoutes(app);

  // === Cloud Object Storage ===
  registerObjectStorageRoutes(app);

  // === Stripe Payments ===
  registerStripeRoutes(app);

  // Video-specific cloud upload endpoint - get presigned URL for video upload
  app.post("/api/videos/request-upload-url", async (req, res) => {
    try {
      const { projectToken, name, size, contentType } = req.body;

      if (!projectToken) {
        return res.status(400).json({ error: "Project token is required" });
      }

      // Verify the project exists
      const project = await storage.getProjectByToken(projectToken);
      if (!project) {
        return res.status(404).json({ error: "Project not found" });
      }

      // Get presigned URL for upload
      const uploadURL = await objectStorageService.getObjectEntityUploadURL();
      const objectPath = objectStorageService.normalizeObjectEntityPath(uploadURL);

      res.json({
        uploadURL,
        objectPath,
        projectId: project.id,
        metadata: { name, size, contentType },
      });
    } catch (error) {
      console.error("Error generating video upload URL:", error);
      res.status(500).json({ error: "Failed to generate upload URL" });
    }
  });

  // Transcode video to H.264/MP4 for universal browser compatibility
  app.post("/api/videos/transcode", async (req, res) => {
    let inputPath = '';
    let outputPath = '';
    
    try {
      const { objectPath, projectToken } = req.body;

      if (!objectPath || !projectToken) {
        return res.status(400).json({ error: "objectPath and projectToken required" });
      }

      const project = await storage.getProjectByToken(projectToken);
      if (!project) {
        return res.status(404).json({ error: "Project not found" });
      }

      console.log(`[Transcode] Starting transcoding for ${objectPath}`);

      const projectDir = path.join(uploadDir, project.id);
      if (!fs.existsSync(projectDir)) {
        fs.mkdirSync(projectDir, { recursive: true });
      }
      const tempDir = path.join(projectDir, 'temp_transcode');
      if (!fs.existsSync(tempDir)) {
        fs.mkdirSync(tempDir, { recursive: true });
      }

      const objectFile = await objectStorageService.getObjectEntityFile(objectPath);
      const [buffer] = await objectFile.download();
      
      const MAX_SIZE = 100 * 1024 * 1024;
      if (buffer.length > MAX_SIZE) {
        return res.status(413).json({
          error: "Video file too large for processing (max 100MB). Try recording a shorter video or adjusting your camera settings to 1080p instead of 4K.",
        });
      }

      const ts = Date.now();
      inputPath = path.join(tempDir, `input_${ts}.original`);
      outputPath = path.join(tempDir, `output_${ts}.mp4`);
      
      fs.writeFileSync(inputPath, buffer);
      console.log(`[Transcode] Downloaded ${inputPath}, size: ${buffer.length} bytes`);

      let hasAudio = true;
      let videoCodec = '';
      let durationSeconds = 0;
      await new Promise<void>((resolve) => {
        ffmpeg.ffprobe(inputPath, (err, metadata) => {
          if (!err && metadata?.streams) {
            hasAudio = metadata.streams.some((s: any) => s.codec_type === 'audio');
            const videoStream = metadata.streams.find((s: any) => s.codec_type === 'video');
            if (videoStream) videoCodec = (videoStream as any).codec_name || '';
          }
          if (!err && metadata?.format?.duration) {
            durationSeconds = Math.round(metadata.format.duration);
          }
          resolve();
        });
      });

      const fileSizeMB = buffer.length / (1024 * 1024);
      const isAlreadyH264 = videoCodec === 'h264';
      const TRANSCODE_TIMEOUT = isAlreadyH264
        ? Math.max(60000, Math.min(300000, fileSizeMB * 2000))
        : Math.max(180000, Math.min(600000, fileSizeMB * 5000));
      console.log(`[Transcode] File size: ${fileSizeMB.toFixed(1)}MB, codec: ${videoCodec}, duration: ${durationSeconds}s, timeout: ${TRANSCODE_TIMEOUT / 1000}s, h264Remux: ${isAlreadyH264}`);

      await new Promise<void>((resolve, reject) => {
        const timer = setTimeout(() => {
          reject(new Error(`Transcoding timed out after ${TRANSCODE_TIMEOUT / 1000}s`));
        }, TRANSCODE_TIMEOUT);

        let command;

        if (isAlreadyH264) {
          command = ffmpeg(inputPath)
            .setFfmpegPath(ffmpegStatic as string)
            .videoCodec('copy')
            .outputOptions([
              '-movflags', '+faststart',
              '-max_muxing_queue_size', '1024',
            ]);

          if (hasAudio) {
            command.audioCodec('aac').outputOptions(['-b:a', '128k', '-ar', '48000']);
          } else {
            command.noAudio();
          }
        } else {
          const scaleFilter = fileSizeMB > 50
            ? 'scale=min(iw\\,1280):min(ih\\,720):force_original_aspect_ratio=decrease,scale=trunc(iw/2)*2:trunc(ih/2)*2'
            : 'scale=trunc(iw/2)*2:trunc(ih/2)*2';

          command = ffmpeg(inputPath)
            .setFfmpegPath(ffmpegStatic as string)
            .videoCodec('libx264')
            .outputOptions([
              fileSizeMB > 50 ? '-preset veryfast' : '-preset fast',
              '-crf 23',
              '-movflags +faststart',
              '-pix_fmt yuv420p',
              '-max_muxing_queue_size 1024',
              '-vf', scaleFilter,
            ]);

          if (hasAudio) {
            command.audioCodec('aac').outputOptions(['-b:a', '128k', '-ar', '48000']);
          } else {
            command.noAudio();
          }
        }

        command
          .output(outputPath)
          .on('start', (cmd) => {
            console.log(`[Transcode] FFmpeg started: ${cmd.substring(0, 150)}...`);
          })
          .on('progress', (progress) => {
            if (progress.percent) {
              console.log(`[Transcode] Progress: ${Math.round(progress.percent)}%`);
            }
          })
          .on('end', () => {
            clearTimeout(timer);
            console.log(`[Transcode] Transcoding complete`);
            resolve();
          })
          .on('error', (err) => {
            clearTimeout(timer);
            console.error(`[Transcode] FFmpeg error:`, err);
            reject(err);
          })
          .run();
      });

      if (!fs.existsSync(outputPath) || fs.statSync(outputPath).size === 0) {
        throw new Error("Transcoded file is empty or missing");
      }

      const transcodedBuffer = fs.readFileSync(outputPath);
      console.log(`[Transcode] Transcoded file size: ${transcodedBuffer.length} bytes`);

      const uploadURL = await objectStorageService.getObjectEntityUploadURL();
      const newObjectPath = objectStorageService.normalizeObjectEntityPath(uploadURL);

      const uploadResponse = await fetch(uploadURL, {
        method: 'PUT',
        body: transcodedBuffer,
        headers: { 'Content-Type': 'video/mp4' },
      });

      if (!uploadResponse.ok) {
        throw new Error(`Failed to upload transcoded video: ${uploadResponse.status}`);
      }

      console.log(`[Transcode] Uploaded transcoded video to ${newObjectPath}`);

      let transcodedDuration = 0;
      await new Promise<void>((resolve) => {
        ffmpeg.ffprobe(outputPath, (err, metadata) => {
          if (!err && metadata?.format?.duration) {
            transcodedDuration = Math.round(metadata.format.duration);
          }
          resolve();
        });
      });

      try {
        if (inputPath && fs.existsSync(inputPath)) fs.unlinkSync(inputPath);
        if (outputPath && fs.existsSync(outputPath)) fs.unlinkSync(outputPath);
      } catch (e) {
        console.warn('[Transcode] Cleanup warning:', e);
      }

      res.json({
        success: true,
        transcodedPath: newObjectPath,
        durationSeconds: transcodedDuration,
        message: 'Video transcoded successfully'
      });

    } catch (error) {
      console.error("[Transcode] Error:", error);
      try {
        if (inputPath && fs.existsSync(inputPath)) fs.unlinkSync(inputPath);
        if (outputPath && fs.existsSync(outputPath)) fs.unlinkSync(outputPath);
      } catch (e) { /* ignore cleanup errors */ }
      
      const errMsg = error instanceof Error ? error.message : "Unknown error";
      res.status(500).json({ 
        error: "Transcoding failed", 
        message: errMsg,
        suggestion: "We had trouble processing your video. Try recording with your camera set to 'Most Compatible' in Settings > Camera > Formats."
      });
    }
  });

  // Dashboard video upload endpoint - get presigned URL for owner uploads
  app.post("/api/projects/:projectId/request-upload-url", async (req, res) => {
    try {
      const { projectId } = req.params;
      const { name, size, contentType } = req.body;

      // Verify the project exists
      const project = await storage.getProject(projectId);
      if (!project) {
        return res.status(404).json({ error: "Project not found" });
      }

      // Get presigned URL for upload
      const uploadURL = await objectStorageService.getObjectEntityUploadURL();
      const objectPath = objectStorageService.normalizeObjectEntityPath(uploadURL);

      res.json({
        uploadURL,
        objectPath,
        projectId: project.id,
        metadata: { name, size, contentType },
      });
    } catch (error) {
      console.error("Error generating video upload URL:", error);
      res.status(500).json({ error: "Failed to generate upload URL" });
    }
  });

  // Generate greeting card style image for a project
  app.post("/api/projects/:id/generate-card-image", async (req, res) => {
    try {
      const id = req.params.id;
      if (!isValidUUID(id)) {
        return res.status(400).json({ message: "Invalid project ID format" });
      }

      const project = await storage.getProject(id);
      if (!project) return res.status(404).json({ message: "Project not found" });

      const occasionType = project.occasionType || "Special Occasion";
      const recipientName = project.recipientFullName;

      // Create a prompt for a beautiful greeting card image
      const occasionPrompts: Record<string, string> = {
        "Birthday": "A beautiful, elegant birthday greeting card design with soft pastel colors, delicate floral elements, golden sparkles, and a warm celebratory feel. Watercolor style, artistic, no text.",
        "Wedding": "An elegant wedding greeting card design with romantic soft pink and ivory colors, delicate roses, subtle gold accents, and a dreamy atmosphere. Watercolor style, artistic, no text.",
        "Anniversary": "A romantic anniversary greeting card design with deep burgundy and gold tones, heart motifs, elegant flourishes, and rose petals. Watercolor style, artistic, no text.",
        "Graduation": "A celebratory graduation greeting card design with navy blue and gold colors, confetti, achievement symbols, and an uplifting feel. Watercolor style, artistic, no text.",
        "Baby Shower": "A sweet baby shower greeting card design with soft mint and blush pink colors, tiny footprints, delicate clouds, and cute animal motifs. Watercolor style, artistic, no text.",
        "Retirement": "An elegant retirement greeting card design with warm sunset colors, peaceful landscape elements, and a sense of new beginnings. Watercolor style, artistic, no text.",
        "Get Well": "A cheerful get well greeting card design with bright, uplifting colors, sunflowers, butterflies, and warm healing energy. Watercolor style, artistic, no text.",
        "Thank You": "An elegant thank you greeting card design with soft coral and sage green colors, floral arrangements, and graceful calligraphic flourishes. Watercolor style, artistic, no text.",
        "Special Occasion": "A beautiful celebratory greeting card design with champagne gold, soft ivory, and delicate floral elements. Elegant and warm, watercolor style, artistic, no text.",
      };

      const basePrompt = occasionPrompts[occasionType] || occasionPrompts["Special Occasion"];
      const prompt = `${basePrompt} This is a greeting card for ${recipientName}.`;

      const imageDataUrl = await generateImage(prompt);
      
      res.json({ 
        imageUrl: imageDataUrl,
        occasionType,
        recipientName 
      });
    } catch (err) {
      console.error("Card image generation error:", err);
      res.status(500).json({ message: "Failed to generate card image" });
    }
  });
  
  // ==================== Organization Routes ====================
  
  // Get user's organizations
  app.get("/api/organizations", async (req, res) => {
    try {
      const session = req.session as AuthenticatedSession;
      if (!session.userId) {
        return res.status(401).json({ message: "Authentication required" });
      }
      
      const orgs = await storage.getUserOrganizations(session.userId);
      res.json(orgs);
    } catch (err) {
      console.error("Get organizations error:", err);
      res.status(500).json({ message: "Failed to get organizations" });
    }
  });
  
  // Create organization
  app.post("/api/organizations", async (req, res) => {
    try {
      const session = req.session as AuthenticatedSession;
      if (!session.userId) {
        return res.status(401).json({ message: "Authentication required" });
      }
      
      const { name, slug, logoUrl, primaryColor, secondaryColor, welcomeMessage } = req.body;
      
      if (!name || !slug) {
        return res.status(400).json({ message: "Name and slug are required" });
      }
      
      // Check if slug already exists
      const existing = await storage.getOrganizationBySlug(slug);
      if (existing) {
        return res.status(400).json({ message: "Organization with this slug already exists" });
      }
      
      const org = await storage.createOrganization({
        name,
        slug,
        logoUrl,
        primaryColor,
        secondaryColor,
        welcomeMessage
      });
      
      // Add creator as admin
      await storage.addOrganizationMember({
        organizationId: org.id,
        profileId: session.userId,
        role: "admin"
      });
      
      res.json(org);
    } catch (err) {
      console.error("Create organization error:", err);
      res.status(500).json({ message: "Failed to create organization" });
    }
  });
  
  // Public endpoint: Get basic organization info by slug (no auth/membership required)
  // Used by the /create?org=slug flow so non-members can create projects for an org
  app.get("/api/organizations/public/:slug", async (req, res) => {
    try {
      const org = await storage.getOrganizationBySlug(req.params.slug);
      if (!org) {
        return res.status(404).json({ message: "Organization not found" });
      }
      // Return only basic public info
      res.json({
        id: org.id,
        name: org.name,
        slug: org.slug,
        logoUrl: org.logoUrl || null,
        hideVideoCardUpsell: org.hideVideoCardUpsell || false,
      });
    } catch (err) {
      console.error("Get public organization error:", err);
      res.status(500).json({ message: "Failed to get organization" });
    }
  });

  // Get organization by slug or ID
  app.get("/api/organizations/:slugOrId", async (req, res) => {
    try {
      const session = req.session as AuthenticatedSession;
      if (!session.userId) {
        return res.status(401).json({ message: "Authentication required" });
      }
      
      // Try to find by slug first, then by ID
      let org = await storage.getOrganizationBySlug(req.params.slugOrId);
      if (!org) {
        // Check if it's a UUID format and try to find by ID
        const isUUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(req.params.slugOrId);
        if (isUUID) {
          org = await storage.getOrganization(req.params.slugOrId);
        }
      }
      if (!org) {
        return res.status(404).json({ message: "Organization not found" });
      }
      
      // Check if user is a member
      const member = await storage.getOrganizationMember(org.id, session.userId);
      if (!member) {
        return res.status(403).json({ message: "Not a member of this organization" });
      }
      
      res.json(org);
    } catch (err) {
      console.error("Get organization error:", err);
      res.status(500).json({ message: "Failed to get organization" });
    }
  });
  
  // Update organization
  app.patch("/api/organizations/:id", async (req, res) => {
    try {
      const session = req.session as AuthenticatedSession;
      if (!session.userId) {
        return res.status(401).json({ message: "Authentication required" });
      }
      
      const org = await storage.getOrganization(req.params.id);
      if (!org) {
        return res.status(404).json({ message: "Organization not found" });
      }
      
      // Check if user is an admin
      const member = await storage.getOrganizationMember(org.id, session.userId);
      if (!member || member.role !== "admin") {
        return res.status(403).json({ message: "Admin access required" });
      }
      
      const { name, logoUrl, primaryColor, secondaryColor, backgroundColor, textColor, useGradientBackground, welcomeMessage, requireAdminAddress, cardCreditsEnabled, cardCreditsTotal, cardCreditsUsed, hideVideoCardUpsell } = req.body;
      
      // Only include fields that are provided in the request
      const updates: Record<string, unknown> = {};
      if (name !== undefined) updates.name = name;
      if (logoUrl !== undefined) updates.logoUrl = logoUrl;
      if (primaryColor !== undefined) updates.primaryColor = primaryColor;
      if (secondaryColor !== undefined) updates.secondaryColor = secondaryColor;
      if (backgroundColor !== undefined) updates.backgroundColor = backgroundColor;
      if (textColor !== undefined) updates.textColor = textColor;
      if (useGradientBackground !== undefined) updates.useGradientBackground = useGradientBackground;
      if (welcomeMessage !== undefined) updates.welcomeMessage = welcomeMessage;
      if (requireAdminAddress !== undefined) updates.requireAdminAddress = requireAdminAddress;
      if (cardCreditsEnabled !== undefined) updates.cardCreditsEnabled = cardCreditsEnabled;
      if (cardCreditsTotal !== undefined) updates.cardCreditsTotal = cardCreditsTotal;
      if (cardCreditsUsed !== undefined) updates.cardCreditsUsed = cardCreditsUsed;
      if (hideVideoCardUpsell !== undefined) updates.hideVideoCardUpsell = hideVideoCardUpsell;
      
      const updated = await storage.updateOrganization(org.id, updates);
      
      res.json(updated);
    } catch (err) {
      console.error("Update organization error:", err);
      res.status(500).json({ message: "Failed to update organization" });
    }
  });
  
  // Upload organization logo
  app.post("/api/organizations/:id/logo", imageUpload.single("logo"), async (req, res) => {
    try {
      const session = req.session as AuthenticatedSession;
      if (!session.userId) {
        return res.status(401).json({ message: "Authentication required" });
      }
      
      const org = await storage.getOrganization(req.params.id);
      if (!org) {
        return res.status(404).json({ message: "Organization not found" });
      }
      
      // Check if user is an admin
      const member = await storage.getOrganizationMember(org.id, session.userId);
      if (!member || member.role !== "admin") {
        return res.status(403).json({ message: "Admin access required" });
      }
      
      if (!req.file) {
        return res.status(400).json({ message: "No file uploaded" });
      }
      
      // Read file from disk (multer uses disk storage)
      const fileBuffer = fs.readFileSync(req.file.path);
      
      // Get presigned upload URL from object storage
      const uploadURL = await objectStorageService.getObjectEntityUploadURL();
      const objectPath = objectStorageService.normalizeObjectEntityPath(uploadURL);
      
      // Upload the file buffer to the presigned URL
      const uploadResponse = await fetch(uploadURL, {
        method: "PUT",
        body: fileBuffer,
        headers: {
          "Content-Type": req.file.mimetype,
        },
      });
      
      // Clean up temp file
      fs.unlinkSync(req.file.path);
      
      if (!uploadResponse.ok) {
        throw new Error(`Failed to upload to object storage: ${uploadResponse.status}`);
      }
      
      // Update organization with logo URL
      await storage.updateOrganization(org.id, {
        logoUrl: objectPath
      });
      
      res.json({ logoUrl: objectPath });
    } catch (err) {
      console.error("Upload organization logo error:", err);
      res.status(500).json({ message: "Failed to upload logo" });
    }
  });
  
  // Upload organization default cover image
  app.post("/api/organizations/:id/default-cover", imageUpload.single("cover"), async (req, res) => {
    try {
      const session = req.session as AuthenticatedSession;
      if (!session.userId) {
        return res.status(401).json({ message: "Authentication required" });
      }
      
      const org = await storage.getOrganization(req.params.id);
      if (!org) {
        return res.status(404).json({ message: "Organization not found" });
      }
      
      // Check if user is an admin
      const member = await storage.getOrganizationMember(org.id, session.userId);
      if (!member || member.role !== "admin") {
        return res.status(403).json({ message: "Admin access required" });
      }
      
      if (!req.file) {
        return res.status(400).json({ message: "No file uploaded" });
      }
      
      // Read file from disk (multer uses disk storage)
      const fileBuffer = fs.readFileSync(req.file.path);
      
      // Get presigned upload URL from object storage
      const uploadURL = await objectStorageService.getObjectEntityUploadURL();
      const objectPath = objectStorageService.normalizeObjectEntityPath(uploadURL);
      
      // Upload the file buffer to the presigned URL
      const uploadResponse = await fetch(uploadURL, {
        method: "PUT",
        body: fileBuffer,
        headers: {
          "Content-Type": req.file.mimetype,
        },
      });
      
      // Clean up temp file
      fs.unlinkSync(req.file.path);
      
      if (!uploadResponse.ok) {
        throw new Error(`Failed to upload to object storage: ${uploadResponse.status}`);
      }
      
      // Update organization with default cover URL
      await storage.updateOrganization(org.id, {
        defaultCoverImageUrl: objectPath
      });
      
      res.json({ imageUrl: objectPath });
    } catch (err) {
      console.error("Upload organization default cover error:", err);
      res.status(500).json({ message: "Failed to upload cover" });
    }
  });
  
  // Get organization quota
  app.get("/api/organizations/:id/quota", async (req, res) => {
    try {
      const session = req.session as AuthenticatedSession;
      if (!session.userId) {
        return res.status(401).json({ message: "Authentication required" });
      }
      
      const org = await storage.getOrganization(req.params.id);
      if (!org) {
        return res.status(404).json({ message: "Organization not found" });
      }
      
      // Check if user is a member
      const member = await storage.getOrganizationMember(org.id, session.userId);
      if (!member) {
        return res.status(403).json({ message: "Not a member of this organization" });
      }
      
      const quota = await storage.getOrganizationQuota(org.id);
      res.json(quota);
    } catch (err) {
      console.error("Get organization quota error:", err);
      res.status(500).json({ message: "Failed to get quota" });
    }
  });
  
  // Update organization quota (admin only - for internal use when org purchases packages)
  app.patch("/api/organizations/:id/quota", async (req, res) => {
    try {
      const session = req.session as AuthenticatedSession;
      if (!session.userId) {
        return res.status(401).json({ message: "Authentication required" });
      }
      
      const org = await storage.getOrganization(req.params.id);
      if (!org) {
        return res.status(404).json({ message: "Organization not found" });
      }
      
      // Check if user is an admin of this organization
      const member = await storage.getOrganizationMember(org.id, session.userId);
      if (!member || member.role !== "admin") {
        return res.status(403).json({ message: "Admin access required" });
      }
      
      const { prepaidVideos, prepaidKeepsakes } = req.body;
      
      if (typeof prepaidVideos !== 'number' || typeof prepaidKeepsakes !== 'number') {
        return res.status(400).json({ message: "prepaidVideos and prepaidKeepsakes must be numbers" });
      }
      
      const updated = await storage.updateOrganizationQuota(org.id, prepaidVideos, prepaidKeepsakes);
      const quota = await storage.getOrganizationQuota(org.id);
      res.json(quota);
    } catch (err) {
      console.error("Update organization quota error:", err);
      res.status(500).json({ message: "Failed to update quota" });
    }
  });
  
  app.post("/api/admin/set-credits", async (req, res) => {
    try {
      const { password, slug, credits } = req.body;
      if (password !== process.env.ADMIN_PASSWORD) {
        return res.status(403).json({ message: "Invalid password" });
      }
      const org = await storage.getOrganizationBySlug(slug);
      if (!org) {
        return res.status(404).json({ message: "Organization not found" });
      }
      if (typeof credits !== "number" || credits < 0) {
        return res.status(400).json({ message: "Invalid credits amount" });
      }
      await db.update(organizations)
        .set({ cardCreditsTotal: credits, cardCreditsEnabled: true, updatedAt: new Date() })
        .where(eq(organizations.id, org.id));
      return res.json({ success: true, message: `Credits set to ${credits} for ${org.name}`, newTotal: credits });
    } catch (error) {
      console.error("Set credits error:", error);
      res.status(500).json({ message: "Failed to set credits" });
    }
  });

  app.post("/api/organizations/:id/purchase-credits", async (req, res) => {
    try {
      const session = req.session as AuthenticatedSession;
      if (!session.userId) {
        return res.status(401).json({ message: "Authentication required" });
      }
      
      const org = await storage.getOrganization(req.params.id);
      if (!org) {
        return res.status(404).json({ message: "Organization not found" });
      }
      
      const profile = await storage.getProfileById(session.userId);
      const superAdminEmails = ["info@103legacy.com", "support@103legacy.com"];
      const superAdminProfileIds = ["0e170f8c-61d9-414a-8c07-851f3a881605", "7caf9df4-8560-453c-8808-11e13f241555"];
      const profileEmail = (profile?.email || "").toLowerCase().trim();
      const isSuperAdmin = superAdminEmails.includes(profileEmail) || superAdminProfileIds.includes(session.userId);
      console.log("[Credits] userId:", session.userId, "email:", JSON.stringify(profile?.email), "normalized:", JSON.stringify(profileEmail), "isSuperAdmin:", isSuperAdmin);

      const member = await storage.getOrganizationMember(org.id, session.userId);
      const isParentAdmin = org.parentOrganizationId ? !!(await storage.getOrganizationMember(org.parentOrganizationId, session.userId))?.role?.includes("admin") : false;
      if (!isSuperAdmin && !isParentAdmin && (!member || member.role !== "admin")) {
        return res.status(403).json({ message: "Admin access required" });
      }
      
      const { credits } = req.body;
      if (typeof credits !== "number" || credits < 20) {
        return res.status(400).json({ message: "Minimum 20 credits required" });
      }
      
      if (isSuperAdmin) {
        const newTotal = (org.cardCreditsTotal || 0) + credits;
        await db.update(organizations)
          .set({ 
            cardCreditsTotal: newTotal,
            cardCreditsEnabled: true,
            updatedAt: new Date()
          })
          .where(eq(organizations.id, org.id));
        
        return res.json({ 
          success: true, 
          granted: true,
          credits,
          newTotal,
          message: `${credits} credits granted to ${org.name}`
        });
      }
      
      // For non-super-admin users, create Stripe checkout session
      const stripe = (await import("stripe")).default;
      const stripeClient = new stripe(process.env.STRIPE_SECRET_KEY!);
      
      const checkoutSession = await stripeClient.checkout.sessions.create({
        payment_method_types: ["card"],
        line_items: [{
          price_data: {
            currency: "usd",
            product_data: {
              name: `${credits} Organization Credits`,
              description: `Credits for ${org.name} - 1 credit = $1`,
            },
            unit_amount: 100, // $1 per credit in cents
          },
          quantity: credits,
        }],
        mode: "payment",
        success_url: `${process.env.PUBLIC_BASE_URL || req.protocol + "://" + req.get("host")}/org/${org.slug}?credits_purchased=${credits}`,
        cancel_url: `${process.env.PUBLIC_BASE_URL || req.protocol + "://" + req.get("host")}/org/${org.slug}`,
        metadata: {
          type: "org_credits",
          organizationId: org.id,
          credits: credits.toString(),
        },
      });
      
      return res.json({ url: checkoutSession.url });
    } catch (err) {
      console.error("Purchase credits error:", err);
      res.status(500).json({ message: "Failed to process credit purchase" });
    }
  });

  // ============ SUB-ORGANIZATIONS ============

  // List child organizations for a parent org
  app.get("/api/organizations/:id/children", async (req, res) => {
    try {
      const session = req.session as AuthenticatedSession;
      if (!session.userId) {
        return res.status(401).json({ message: "Authentication required" });
      }
      
      const org = await storage.getOrganization(req.params.id);
      if (!org) {
        return res.status(404).json({ message: "Organization not found" });
      }
      
      const member = await storage.getOrganizationMember(org.id, session.userId);
      if (!member || member.role !== "admin") {
        return res.status(403).json({ message: "Admin access required" });
      }
      
      const children = await storage.getChildOrganizationsWithStats(org.id);
      res.json(children);
    } catch (err) {
      console.error("Get child organizations error:", err);
      res.status(500).json({ message: "Failed to get child organizations" });
    }
  });

  // Create a sub-organization under a parent
  app.post("/api/organizations/:id/children", async (req, res) => {
    try {
      const session = req.session as AuthenticatedSession;
      if (!session.userId) {
        return res.status(401).json({ message: "Authentication required" });
      }
      
      const parentOrg = await storage.getOrganization(req.params.id);
      if (!parentOrg) {
        return res.status(404).json({ message: "Parent organization not found" });
      }
      
      const member = await storage.getOrganizationMember(parentOrg.id, session.userId);
      if (!member || member.role !== "admin") {
        return res.status(403).json({ message: "Admin access required" });
      }

      if (parentOrg.parentOrganizationId) {
        return res.status(400).json({ message: "Cannot create sub-organizations under a sub-organization (only one level deep)" });
      }
      
      const { name, slug, adminEmail } = req.body;
      if (!name || !slug) {
        return res.status(400).json({ message: "Name and slug are required" });
      }

      const slugRegex = /^[a-z0-9-]+$/;
      if (!slugRegex.test(slug)) {
        return res.status(400).json({ message: "Slug must contain only lowercase letters, numbers, and hyphens" });
      }
      
      const existingOrg = await storage.getOrganizationBySlug(slug);
      if (existingOrg) {
        return res.status(409).json({ message: "An organization with this slug already exists" });
      }
      
      const childOrg = await storage.createOrganization({
        name,
        slug,
        parentOrganizationId: parentOrg.id,
        cardCreditsEnabled: parentOrg.cardCreditsEnabled,
        hideVideoCardUpsell: parentOrg.hideVideoCardUpsell,
      });

      if (adminEmail) {
        const adminProfile = await storage.getProfileByEmail(adminEmail);
        if (adminProfile) {
          await storage.addOrganizationMember({
            organizationId: childOrg.id,
            profileId: adminProfile.id,
            role: "admin",
          });
        }
      }
      
      res.status(201).json(childOrg);
    } catch (err) {
      console.error("Create sub-organization error:", err);
      res.status(500).json({ message: "Failed to create sub-organization" });
    }
  });

  // Allocate credits from parent to child org
  app.post("/api/organizations/:id/children/:childId/allocate-credits", async (req, res) => {
    try {
      const session = req.session as AuthenticatedSession;
      if (!session.userId) {
        return res.status(401).json({ message: "Authentication required" });
      }
      
      const parentOrg = await storage.getOrganization(req.params.id);
      if (!parentOrg) {
        return res.status(404).json({ message: "Parent organization not found" });
      }
      
      const member = await storage.getOrganizationMember(parentOrg.id, session.userId);
      if (!member || member.role !== "admin") {
        return res.status(403).json({ message: "Admin access required" });
      }
      
      const { credits } = req.body;
      if (typeof credits !== "number" || credits < 1) {
        return res.status(400).json({ message: "Credits must be a positive number" });
      }
      
      const result = await storage.allocateCreditsToChild(req.params.id, req.params.childId, credits);
      if (!result) {
        return res.status(400).json({ message: "Insufficient credits or invalid child organization" });
      }
      
      res.json({ 
        success: true, 
        parentCreditsRemaining: (result.parent.cardCreditsTotal ?? 0) - (result.parent.cardCreditsUsed ?? 0),
        childCreditsTotal: result.child.cardCreditsTotal,
        childCreditsUsed: result.child.cardCreditsUsed,
      });
    } catch (err) {
      console.error("Allocate credits error:", err);
      res.status(500).json({ message: "Failed to allocate credits" });
    }
  });

  // Revoke credits from child back to parent org
  app.post("/api/organizations/:id/children/:childId/revoke-credits", async (req, res) => {
    try {
      const session = req.session as AuthenticatedSession;
      if (!session.userId) {
        return res.status(401).json({ message: "Authentication required" });
      }
      
      const parentOrg = await storage.getOrganization(req.params.id);
      if (!parentOrg) {
        return res.status(404).json({ message: "Parent organization not found" });
      }
      
      const member = await storage.getOrganizationMember(parentOrg.id, session.userId);
      if (!member || member.role !== "admin") {
        return res.status(403).json({ message: "Admin access required" });
      }
      
      const { credits } = req.body;
      if (typeof credits !== "number" || credits < 1) {
        return res.status(400).json({ message: "Credits must be a positive number" });
      }
      
      const result = await storage.revokeCreditsFromChild(req.params.id, req.params.childId, credits);
      if (!result) {
        return res.status(400).json({ message: "Cannot revoke more credits than available in child organization" });
      }
      
      res.json({ 
        success: true,
        parentCreditsRemaining: (result.parent.cardCreditsTotal ?? 0) - (result.parent.cardCreditsUsed ?? 0),
        childCreditsTotal: result.child.cardCreditsTotal,
        childCreditsUsed: result.child.cardCreditsUsed,
      });
    } catch (err) {
      console.error("Revoke credits error:", err);
      res.status(500).json({ message: "Failed to revoke credits" });
    }
  });

  // Update a child organization (parent admin can update)
  app.patch("/api/organizations/:id/children/:childId", async (req, res) => {
    try {
      const session = req.session as AuthenticatedSession;
      if (!session.userId) {
        return res.status(401).json({ message: "Authentication required" });
      }
      
      const parentOrg = await storage.getOrganization(req.params.id);
      if (!parentOrg) {
        return res.status(404).json({ message: "Parent organization not found" });
      }
      
      const member = await storage.getOrganizationMember(parentOrg.id, session.userId);
      if (!member || member.role !== "admin") {
        return res.status(403).json({ message: "Admin access required" });
      }
      
      const childOrg = await storage.getOrganization(req.params.childId);
      if (!childOrg || childOrg.parentOrganizationId !== parentOrg.id) {
        return res.status(404).json({ message: "Child organization not found" });
      }
      
      const allowedFields = ["name", "logoUrl", "primaryColor", "secondaryColor", "backgroundColor", "textColor", "useGradientBackground", "welcomeMessage", "hideVideoCardUpsell", "defaultCoverImageUrl"];
      const updates: Record<string, any> = {};
      for (const field of allowedFields) {
        if (req.body[field] !== undefined) {
          updates[field] = req.body[field];
        }
      }
      
      const updated = await storage.updateOrganization(req.params.childId, updates);
      res.json(updated);
    } catch (err) {
      console.error("Update child organization error:", err);
      res.status(500).json({ message: "Failed to update child organization" });
    }
  });

  // Delete a child organization
  app.delete("/api/organizations/:id/children/:childId", async (req, res) => {
    try {
      const session = req.session as AuthenticatedSession;
      if (!session.userId) {
        return res.status(401).json({ message: "Authentication required" });
      }
      
      const parentOrg = await storage.getOrganization(req.params.id);
      if (!parentOrg) {
        return res.status(404).json({ message: "Parent organization not found" });
      }
      
      const member = await storage.getOrganizationMember(parentOrg.id, session.userId);
      if (!member || member.role !== "admin") {
        return res.status(403).json({ message: "Admin access required" });
      }
      
      const childOrg = await storage.getOrganization(req.params.childId);
      if (!childOrg || childOrg.parentOrganizationId !== parentOrg.id) {
        return res.status(404).json({ message: "Child organization not found" });
      }

      const childProjects = await storage.getOrganizationProjects(req.params.childId);
      if (childProjects.length > 0) {
        return res.status(400).json({ message: "Cannot delete organization with existing projects. Remove or reassign projects first." });
      }

      const unusedCredits = (childOrg.cardCreditsTotal ?? 0) - (childOrg.cardCreditsUsed ?? 0);
      if (unusedCredits > 0) {
        await storage.revokeCreditsFromChild(parentOrg.id, childOrg.id, unusedCredits);
      }
      
      await storage.deleteOrganization(req.params.childId);
      res.json({ success: true });
    } catch (err) {
      console.error("Delete child organization error:", err);
      res.status(500).json({ message: "Failed to delete child organization" });
    }
  });

  // Get parent org info from child org perspective
  app.get("/api/organizations/:id/parent", async (req, res) => {
    try {
      const session = req.session as AuthenticatedSession;
      if (!session.userId) {
        return res.status(401).json({ message: "Authentication required" });
      }
      
      const org = await storage.getOrganization(req.params.id);
      if (!org) {
        return res.status(404).json({ message: "Organization not found" });
      }
      
      if (!org.parentOrganizationId) {
        return res.json({ parent: null });
      }
      
      const parent = await storage.getOrganization(org.parentOrganizationId);
      res.json({ parent: parent || null });
    } catch (err) {
      console.error("Get parent organization error:", err);
      res.status(500).json({ message: "Failed to get parent organization" });
    }
  });

  // Parent admin can view child org projects
  app.get("/api/organizations/:id/children/:childId/projects", async (req, res) => {
    try {
      const session = req.session as AuthenticatedSession;
      if (!session.userId) {
        return res.status(401).json({ message: "Authentication required" });
      }
      
      const parentOrg = await storage.getOrganization(req.params.id);
      if (!parentOrg) {
        return res.status(404).json({ message: "Parent organization not found" });
      }
      
      const member = await storage.getOrganizationMember(parentOrg.id, session.userId);
      if (!member || member.role !== "admin") {
        return res.status(403).json({ message: "Admin access required" });
      }
      
      const childOrg = await storage.getOrganization(req.params.childId);
      if (!childOrg || childOrg.parentOrganizationId !== parentOrg.id) {
        return res.status(404).json({ message: "Child organization not found" });
      }
      
      const childProjects = await storage.getOrganizationProjects(req.params.childId);

      const projectsWithCounts = await Promise.all(childProjects.map(async (p) => {
        const submissions = await storage.getSubmissions(p.id);
        return { ...p, submissionCount: submissions.length };
      }));
      
      res.json(projectsWithCounts);
    } catch (err) {
      console.error("Get child org projects error:", err);
      res.status(500).json({ message: "Failed to get child organization projects" });
    }
  });

  // Finalize project using organization credits (no payment required)
  app.post("/api/projects/:id/finalize-with-credits", async (req, res) => {
    try {
      const session = req.session as AuthenticatedSession;
      if (!session.userId) {
        return res.status(401).json({ message: "Authentication required" });
      }
      
      const { packageTier } = req.body;
      if (!packageTier || !["standard", "pro", "video_card"].includes(packageTier)) {
        return res.status(400).json({ message: "Invalid package tier" });
      }
      
      const project = await storage.getProject(req.params.id);
      if (!project) {
        return res.status(404).json({ message: "Project not found" });
      }
      
      // Verify project belongs to an organization
      if (!project.organizationId) {
        return res.status(400).json({ message: "This project is not part of an organization" });
      }
      
      // Verify user is a member of the organization
      const member = await storage.getOrganizationMember(project.organizationId, session.userId);
      if (!member) {
        return res.status(403).json({ message: "Not a member of this organization" });
      }
      
      // Get organization quota
      const quota = await storage.getOrganizationQuota(project.organizationId);
      if (!quota) {
        return res.status(404).json({ message: "Organization not found" });
      }
      
      // Check and deduct credits based on package tier
      let success = false;
      if (packageTier === "video_card") {
        // Requires both video and keepsake credit
        if (quota.remainingVideos < 1 || quota.remainingKeepsakes < 1) {
          return res.status(400).json({ 
            message: "Insufficient credits. Video Card requires 1 video credit and 1 keepsake credit.",
            requiredVideos: 1,
            requiredKeepsakes: 1,
            availableVideos: quota.remainingVideos,
            availableKeepsakes: quota.remainingKeepsakes
          });
        }
        success = await storage.useOrganizationVideoAndKeepsakeQuota(project.organizationId);
      } else {
        // Standard and Pro only require video credit
        if (quota.remainingVideos < 1) {
          return res.status(400).json({ 
            message: "Insufficient video credits.",
            requiredVideos: 1,
            availableVideos: quota.remainingVideos
          });
        }
        success = await storage.useOrganizationVideoQuota(project.organizationId);
      }
      
      if (!success) {
        return res.status(400).json({ message: "Failed to deduct credits. Quota may have been depleted." });
      }
      
      // Update project payment status directly
      await db.update(projects)
        .set({
          paymentStatus: "paid",
          packageTier: packageTier as "standard" | "pro" | "video_card",
          paidAt: new Date()
        })
        .where(eq(projects.id, project.id));
      
      // Trigger video compilation (same as payment flow)
      const compilationType = project.useValentineTemplate ? "valentine" : "preview";
      const jobId = compilationQueue.addJob(project.id, compilationType);
      console.log(`[Credits] Started ${compilationType} compilation job ${jobId} for project ${project.id}`);
      
      res.json({ 
        success: true, 
        message: "Project finalized using organization credits",
        packageTier,
        jobId
      });
    } catch (err) {
      console.error("Finalize with credits error:", err);
      res.status(500).json({ message: "Failed to finalize project" });
    }
  });
  
  // Finalize organization project (for orgs with card credits enabled)
  // This locks the project and notifies admin if address is needed
  app.post("/api/projects/:id/finalize-org-project", async (req, res) => {
    try {
      const session = req.session as AuthenticatedSession;
      if (!session.userId) {
        return res.status(401).json({ message: "Authentication required" });
      }
      
      const project = await storage.getProject(req.params.id);
      if (!project) {
        return res.status(404).json({ message: "Project not found" });
      }
      
      // Only for organization projects
      if (!project.organizationId) {
        return res.status(400).json({ message: "This endpoint is only for organization projects" });
      }
      
      // Check user can access project
      const canAccess = await canUserAccessProject(session.userId, project);
      if (!canAccess) {
        return res.status(403).json({ message: "Not authorized to finalize this project" });
      }
      
      const org = await storage.getOrganization(project.organizationId);
      if (!org) {
        return res.status(404).json({ message: "Organization not found" });
      }
      
      // Only admins can finalize with credits
      const membership = await storage.getOrganizationMember(project.organizationId, session.userId);
      if (!membership || membership.role !== "admin") {
        return res.status(403).json({ message: "Only organization admins can finalize projects with credits" });
      }
      
      // Check if organization has card credits enabled
      if (!org.cardCreditsEnabled) {
        return res.status(400).json({ message: "Card credits not enabled for this organization" });
      }
      
      // IDEMPOTENCY: Check if project was already finalized with credit deducted
      if (project.status === "finalized" && project.creditDeductedAt) {
        console.log(`[Card Credits] Project ${project.id} already finalized with credit deducted at ${project.creditDeductedAt}`);
        return res.json({ 
          success: true, 
          message: "Project already finalized",
          alreadyFinalized: true
        });
      }
      
      // Get package tier from request body (default to video_card for org projects)
      const requestedTier = req.body.packageTier || "video_card";
      const validTiers = ["standard", "pro", "video_card"];
      const packageTier = validTiers.includes(requestedTier) ? requestedTier : "video_card";
      
      // Credit costs match dollar amounts (1 credit = $1)
      const creditCosts: Record<string, number> = {
        standard: 20,
        pro: 35,
        video_card: 100
      };
      const creditCost = creditCosts[packageTier] || 100;
      
      // Check if credits are available (preliminary check - transaction will enforce this)
      const remainingCredits = (org.cardCreditsTotal || 0) - (org.cardCreditsUsed || 0);
      if (remainingCredits < creditCost) {
        return res.status(400).json({ 
          message: `Insufficient credits. Need ${creditCost} credits, have ${remainingCredits} remaining.`,
          remainingCredits,
          required: creditCost
        });
      }
      
      // Use database transaction to ensure credit deduction and project update are atomic
      // If project update fails (already finalized), the credit deduction is rolled back
      let transactionSuccess = false;
      try {
        await db.transaction(async (tx) => {
          // ATOMIC: Deduct credits based on package tier
          const creditResult = await tx.update(organizations)
            .set({ 
              cardCreditsUsed: sql`${organizations.cardCreditsUsed} + ${creditCost}`
            })
            .where(
              and(
                eq(organizations.id, org.id),
                sql`${organizations.cardCreditsUsed} + ${creditCost} <= ${organizations.cardCreditsTotal}`
              )
            );
          
          // Check if credit was actually deducted
          const creditRowsAffected = (creditResult as any).rowCount ?? 0;
          if (creditRowsAffected === 0) {
            throw new Error("NO_CREDITS_REMAINING");
          }
          
          // Update project status to finalized - only if not already finalized
          const projectResult = await tx.update(projects)
            .set({ 
              status: "finalized",
              paymentStatus: "paid",
              packageTier: packageTier as "standard" | "pro" | "video_card",
              paidAt: new Date(),
              creditDeductedAt: new Date()
            })
            .where(
              and(
                eq(projects.id, project.id),
                sql`${projects.creditDeductedAt} IS NULL`
              )
            );
          
          // Check if project was actually updated
          const projectRowsAffected = (projectResult as any).rowCount ?? 0;
          if (projectRowsAffected === 0) {
            throw new Error("PROJECT_ALREADY_FINALIZED");
          }
          
          console.log(`[Card Credits] Transaction: Deducted ${creditCost} credits from org ${org.id} for ${packageTier} package, finalized project ${project.id}`);
          transactionSuccess = true;
        });
      } catch (txErr: any) {
        if (txErr.message === "NO_CREDITS_REMAINING") {
          console.log(`[Card Credits] Failed to deduct credit - no credits available`);
          return res.status(400).json({ 
            message: "No card credits remaining",
            remainingCredits: 0
          });
        }
        if (txErr.message === "PROJECT_ALREADY_FINALIZED") {
          console.log(`[Card Credits] Project ${project.id} was already finalized by another request - credit rolled back`);
          return res.json({ 
            success: true, 
            message: "Project already finalized",
            alreadyFinalized: true
          });
        }
        throw txErr;
      }
      
      // Trigger video compilation (only if not already compiling/compiled)
      // This happens outside the transaction since it's an external side effect
      let jobId = null;
      if (!project.compiledVideoUrl && transactionSuccess) {
        const compilationType = project.useValentineTemplate ? "valentine" : "preview";
        jobId = compilationQueue.addJob(project.id, compilationType);
        console.log(`[Card Credits] Started ${compilationType} compilation job ${jobId} for project ${project.id}`);
      } else if (project.compiledVideoUrl) {
        console.log(`[Card Credits] Project ${project.id} already has compiled video, skipping compilation`);
      }
      
      // Check if address is needed and not present
      const hasAddress = !!(project.recipientAddressStreet && project.recipientAddressCity && 
                           project.recipientAddressState && project.recipientAddressZip);
      
      if (org.requireAdminAddress && !hasAddress) {
        // Find org admins and notify them
        const orgMembers = await storage.getOrganizationMembers(org.id);
        const admins = orgMembers.filter(m => m.role === "admin");
        
        // Get project owner info
        const projectOwner = project.ownerId ? await storage.getProfileById(project.ownerId) : null;
        const ownerName = projectOwner?.fullName || "A team member";
        
        const baseUrl = process.env.PUBLIC_BASE_URL?.replace(/\/$/, '') || 'https://103legacy.com';
        
        // Send email to all org admins
        for (const admin of admins) {
          const adminProfile = await storage.getProfileById(admin.profileId);
          if (adminProfile?.email) {
            try {
              await sendAddressRequiredNotification({
                toEmail: adminProfile.email,
                toName: adminProfile.fullName || undefined,
                recipientName: project.recipientFullName,
                occasionType: project.occasionType,
                projectUrl: `${baseUrl}/p/${project.id}`,
                organizationName: org.name,
                submitterName: ownerName
              });
            } catch (emailErr) {
              console.error(`Failed to send address request email to ${adminProfile.email}:`, emailErr);
            }
          }
        }
      }
      
      res.json({ 
        success: true, 
        message: "Project finalized successfully",
        addressRequired: org.requireAdminAddress && !hasAddress,
        hasAddress,
        jobId
      });
    } catch (err) {
      console.error("Finalize org project error:", err);
      res.status(500).json({ message: "Failed to finalize project" });
    }
  });
  
  // Delete organization project (admin only)
  app.delete("/api/organizations/:orgId/projects/:projectId", async (req, res) => {
    try {
      const session = req.session as AuthenticatedSession;
      if (!session.userId) {
        return res.status(401).json({ message: "Authentication required" });
      }
      
      const org = await storage.getOrganization(req.params.orgId);
      if (!org) {
        return res.status(404).json({ message: "Organization not found" });
      }
      
      // Check if user is an admin
      const member = await storage.getOrganizationMember(org.id, session.userId);
      if (!member || member.role !== "admin") {
        return res.status(403).json({ message: "Only organization admins can delete projects" });
      }
      
      const project = await storage.getProject(req.params.projectId);
      if (!project) {
        return res.status(404).json({ message: "Project not found" });
      }
      
      // Verify project belongs to this organization
      if (project.organizationId !== org.id) {
        return res.status(403).json({ message: "Project does not belong to this organization" });
      }
      
      // Delete the project and all related data
      await storage.deleteProject(req.params.projectId);
      
      console.log(`[Org] Admin ${session.userId} deleted project ${req.params.projectId} from org ${org.id}`);
      
      res.json({ success: true, message: "Project deleted successfully" });
    } catch (err) {
      console.error("Delete organization project error:", err);
      res.status(500).json({ message: "Failed to delete project" });
    }
  });
  
  // Get organization projects
  app.get("/api/organizations/:id/projects", async (req, res) => {
    try {
      const session = req.session as AuthenticatedSession;
      if (!session.userId) {
        return res.status(401).json({ message: "Authentication required" });
      }
      
      const org = await storage.getOrganization(req.params.id);
      if (!org) {
        return res.status(404).json({ message: "Organization not found" });
      }
      
      // Check if user is a member
      const member = await storage.getOrganizationMember(org.id, session.userId);
      if (!member) {
        return res.status(403).json({ message: "Not a member of this organization" });
      }
      
      const projects = await storage.getOrganizationProjects(org.id);
      
      // Get submission counts for each project
      const projectsWithStats = await Promise.all(
        projects.map(async (project) => {
          const submissions = await storage.getSubmissions(project.id);
          return {
            ...project,
            submissionCount: submissions.length
          };
        })
      );
      
      res.json(projectsWithStats);
    } catch (err) {
      console.error("Get organization projects error:", err);
      res.status(500).json({ message: "Failed to get organization projects" });
    }
  });
  
  // Create project for organization
  app.post("/api/organizations/:id/projects", async (req, res) => {
    try {
      const session = req.session as AuthenticatedSession;
      if (!session.userId) {
        return res.status(401).json({ message: "Authentication required" });
      }
      
      const org = await storage.getOrganization(req.params.id);
      if (!org) {
        return res.status(404).json({ message: "Organization not found" });
      }
      
      // Check if user is an admin
      const member = await storage.getOrganizationMember(org.id, session.userId);
      if (!member || member.role !== "admin") {
        return res.status(403).json({ message: "Admin access required to create projects" });
      }
      
      const { recipientFullName, occasionType, deliveryDeadline, message, promptQuestions } = req.body;
      
      const project = await storage.createProject({
        recipientFullName,
        occasionType,
        deliveryDeadline,
        message,
        promptQuestions,
        organizationId: org.id
      }, session.userId);
      
      res.json(project);
    } catch (err) {
      console.error("Create organization project error:", err);
      res.status(500).json({ message: "Failed to create project" });
    }
  });
  
  // Get organization members
  app.get("/api/organizations/:id/members", async (req, res) => {
    try {
      const session = req.session as AuthenticatedSession;
      if (!session.userId) {
        return res.status(401).json({ message: "Authentication required" });
      }
      
      const org = await storage.getOrganization(req.params.id);
      if (!org) {
        return res.status(404).json({ message: "Organization not found" });
      }
      
      // Check if user is a member
      const member = await storage.getOrganizationMember(org.id, session.userId);
      if (!member) {
        return res.status(403).json({ message: "Not a member of this organization" });
      }
      
      const members = await storage.getOrganizationMembers(org.id);
      res.json(members);
    } catch (err) {
      console.error("Get organization members error:", err);
      res.status(500).json({ message: "Failed to get organization members" });
    }
  });
  
  // Invite member to organization
  app.post("/api/organizations/:id/members", async (req, res) => {
    try {
      const session = req.session as AuthenticatedSession;
      if (!session.userId) {
        return res.status(401).json({ message: "Authentication required" });
      }
      
      const org = await storage.getOrganization(req.params.id);
      if (!org) {
        return res.status(404).json({ message: "Organization not found" });
      }
      
      // Check if user is an admin
      const member = await storage.getOrganizationMember(org.id, session.userId);
      if (!member || member.role !== "admin") {
        return res.status(403).json({ message: "Admin access required" });
      }
      
      const { email, role } = req.body;
      
      // Find or create profile by email
      let profile = await storage.getProfileByEmail(email);
      if (!profile) {
        profile = await storage.createProfile({ email });
      }
      
      // Check if already a member
      const existingMember = await storage.getOrganizationMember(org.id, profile.id);
      if (existingMember) {
        return res.status(400).json({ message: "User is already a member" });
      }
      
      const newMember = await storage.addOrganizationMember({
        organizationId: org.id,
        profileId: profile.id,
        role: role || "member"
      });
      
      // Send invitation email to the new member
      const inviter = await storage.getProfile(session.userId);
      await sendOrganizationInvite({
        toEmail: email,
        organizationName: org.name,
        role: role || "member",
        invitedByName: inviter?.fullName || undefined,
      });
      
      res.json(newMember);
    } catch (err) {
      console.error("Invite organization member error:", err);
      res.status(500).json({ message: "Failed to invite member" });
    }
  });
  
  // Remove member from organization
  app.delete("/api/organizations/:id/members/:profileId", async (req, res) => {
    try {
      const session = req.session as AuthenticatedSession;
      if (!session.userId) {
        return res.status(401).json({ message: "Authentication required" });
      }
      
      const org = await storage.getOrganization(req.params.id);
      if (!org) {
        return res.status(404).json({ message: "Organization not found" });
      }
      
      // Check if user is an admin
      const member = await storage.getOrganizationMember(org.id, session.userId);
      if (!member || member.role !== "admin") {
        return res.status(403).json({ message: "Admin access required" });
      }
      
      // Prevent removing self
      if (req.params.profileId === session.userId) {
        return res.status(400).json({ message: "Cannot remove yourself" });
      }
      
      await storage.removeOrganizationMember(org.id, req.params.profileId);
      res.json({ success: true });
    } catch (err) {
      console.error("Remove organization member error:", err);
      res.status(500).json({ message: "Failed to remove member" });
    }
  });
  
  // Database size monitoring endpoint (admin only)
  app.get("/api/admin/database-stats", async (req, res) => {
    try {
      const session = req.session as AuthenticatedSession;
      if (!session.userId) {
        return res.status(401).json({ message: "Authentication required" });
      }
      
      const profile = await storage.getProfileById(session.userId);
      if (!profile || (profile.role !== "admin" && profile.role !== "va")) {
        return res.status(403).json({ message: "Admin access required" });
      }
      
      const result = await db.execute(sql`
        SELECT 
          pg_database_size(current_database()) as total_bytes,
          pg_size_pretty(pg_database_size(current_database())) as total_size
      `);
      
      const tableStats = await db.execute(sql`
        SELECT 
          tablename as table_name,
          pg_size_pretty(pg_total_relation_size('public.' || tablename)) as size
        FROM pg_tables 
        WHERE schemaname = 'public'
        ORDER BY pg_total_relation_size('public.' || tablename) DESC
      `);
      
      const rowCounts = await db.execute(sql`
        SELECT 
          (SELECT COUNT(*) FROM profiles) as profiles,
          (SELECT COUNT(*) FROM projects) as projects,
          (SELECT COUNT(*) FROM submissions) as submissions,
          (SELECT COUNT(*) FROM verification_codes) as verification_codes
      `);
      
      res.json({
        database: result.rows[0],
        tables: tableStats.rows,
        rowCounts: rowCounts.rows[0],
        limit: "10 GiB",
        queueStatus: compilationQueue.getQueueStatus()
      });
    } catch (err) {
      console.error("Database stats error:", err);
      res.status(500).json({ message: "Failed to get database stats" });
    }
  });
  
  // Campaign landing pages
  app.get("/api/campaigns/:slug", async (req, res) => {
    try {
      const { slug } = req.params;
      const campaign = await storage.getCampaignBySlug(slug);
      if (!campaign) {
        return res.status(404).json({ message: "Campaign not found" });
      }
      res.json(campaign);
    } catch (err) {
      console.error("Campaign fetch error:", err);
      res.status(500).json({ message: "Failed to fetch campaign" });
    }
  });

  app.post("/api/campaigns/:slug/view", async (req, res) => {
    try {
      const { slug } = req.params;
      await storage.incrementCampaignViews(slug);
      res.json({ success: true });
    } catch (err) {
      console.error("Campaign view tracking error:", err);
      res.status(500).json({ message: "Failed to track view" });
    }
  });

  app.get("/api/campaigns", async (req, res) => {
    try {
      const allCampaigns = await storage.getAllCampaigns();
      res.json(allCampaigns);
    } catch (err) {
      console.error("Campaigns fetch error:", err);
      res.status(500).json({ message: "Failed to fetch campaigns" });
    }
  });

  app.post("/api/campaigns", async (req, res) => {
    try {
      const session = req.session as AuthenticatedSession;
      if (!session.userId) {
        return res.status(401).json({ message: "Authentication required" });
      }
      
      const profile = await storage.getProfileById(session.userId);
      if (!profile || (profile.role !== "admin" && profile.role !== "va")) {
        return res.status(403).json({ message: "Admin access required" });
      }

      const campaign = await storage.createCampaign(req.body);
      res.status(201).json(campaign);
    } catch (err) {
      console.error("Campaign create error:", err);
      res.status(500).json({ message: "Failed to create campaign" });
    }
  });

  app.patch("/api/campaigns/:slug", async (req, res) => {
    try {
      const session = req.session as AuthenticatedSession;
      if (!session.userId) {
        return res.status(401).json({ message: "Authentication required" });
      }
      
      const profile = await storage.getProfileById(session.userId);
      if (!profile || (profile.role !== "admin" && profile.role !== "va")) {
        return res.status(403).json({ message: "Admin access required" });
      }

      const parseResult = updateCampaignSchema.safeParse(req.body);
      if (!parseResult.success) {
        return res.status(400).json({ 
          message: "Invalid campaign data", 
          errors: parseResult.error.flatten().fieldErrors 
        });
      }

      const { slug } = req.params;
      const updated = await storage.updateCampaign(slug, parseResult.data);
      if (!updated) {
        return res.status(404).json({ message: "Campaign not found" });
      }
      console.log(`[Campaign] Admin ${profile.fullName || profile.email} updated campaign: ${slug}`);
      res.json(updated);
    } catch (err) {
      console.error("Campaign update error:", err);
      res.status(500).json({ message: "Failed to update campaign" });
    }
  });

  // Reaction videos - public endpoint
  app.get("/api/reaction-videos", async (req, res) => {
    try {
      const videos = await storage.getActiveReactionVideos();
      res.json(videos);
    } catch (err) {
      console.error("Reaction videos fetch error:", err);
      res.status(500).json({ message: "Failed to fetch reaction videos" });
    }
  });

  // Reaction videos - admin endpoints
  app.get("/api/admin/reaction-videos", async (req, res) => {
    try {
      const session = req.session as AuthenticatedSession;
      if (!session.userId) {
        return res.status(401).json({ message: "Authentication required" });
      }
      
      const profile = await storage.getProfileById(session.userId);
      if (!profile || (profile.role !== "admin" && profile.role !== "va")) {
        return res.status(403).json({ message: "Admin access required" });
      }

      const videos = await storage.getAllReactionVideos();
      res.json(videos);
    } catch (err) {
      console.error("Reaction videos fetch error:", err);
      res.status(500).json({ message: "Failed to fetch reaction videos" });
    }
  });

  app.post("/api/admin/reaction-videos", async (req, res) => {
    try {
      const session = req.session as AuthenticatedSession;
      if (!session.userId) {
        return res.status(401).json({ message: "Authentication required" });
      }
      
      const profile = await storage.getProfileById(session.userId);
      if (!profile || (profile.role !== "admin" && profile.role !== "va")) {
        return res.status(403).json({ message: "Admin access required" });
      }

      const video = await storage.createReactionVideo(req.body);
      console.log(`[ReactionVideo] Admin ${profile.fullName || profile.email} created reaction video: ${video.label}`);
      res.status(201).json(video);
    } catch (err) {
      console.error("Reaction video create error:", err);
      res.status(500).json({ message: "Failed to create reaction video" });
    }
  });

  app.patch("/api/admin/reaction-videos/:id", async (req, res) => {
    try {
      const session = req.session as AuthenticatedSession;
      if (!session.userId) {
        return res.status(401).json({ message: "Authentication required" });
      }
      
      const profile = await storage.getProfileById(session.userId);
      if (!profile || (profile.role !== "admin" && profile.role !== "va")) {
        return res.status(403).json({ message: "Admin access required" });
      }

      const { id } = req.params;
      const updated = await storage.updateReactionVideo(id, req.body);
      if (!updated) {
        return res.status(404).json({ message: "Reaction video not found" });
      }
      res.json(updated);
    } catch (err) {
      console.error("Reaction video update error:", err);
      res.status(500).json({ message: "Failed to update reaction video" });
    }
  });

  app.delete("/api/admin/reaction-videos/:id", async (req, res) => {
    try {
      const session = req.session as AuthenticatedSession;
      if (!session.userId) {
        return res.status(401).json({ message: "Authentication required" });
      }
      
      const profile = await storage.getProfileById(session.userId);
      if (!profile || (profile.role !== "admin" && profile.role !== "va")) {
        return res.status(403).json({ message: "Admin access required" });
      }

      const { id } = req.params;
      const deleted = await storage.deleteReactionVideo(id);
      if (!deleted) {
        return res.status(404).json({ message: "Reaction video not found" });
      }
      console.log(`[ReactionVideo] Admin ${profile.fullName || profile.email} deleted reaction video: ${id}`);
      res.json({ success: true });
    } catch (err) {
      console.error("Reaction video delete error:", err);
      res.status(500).json({ message: "Failed to delete reaction video" });
    }
  });

  // Admin upload endpoint for reaction video files (thumbnails and videos)
  app.post("/api/admin/reaction-videos/request-upload-url", async (req, res) => {
    try {
      const session = req.session as AuthenticatedSession;
      if (!session.userId) {
        return res.status(401).json({ message: "Authentication required" });
      }
      
      const profile = await storage.getProfileById(session.userId);
      if (!profile || (profile.role !== "admin" && profile.role !== "va")) {
        return res.status(403).json({ message: "Admin access required" });
      }

      const { name, size, contentType, fileType } = req.body;

      // Get presigned URL for upload
      const uploadURL = await objectStorageService.getObjectEntityUploadURL();
      const objectPath = objectStorageService.normalizeObjectEntityPath(uploadURL);

      console.log(`[ReactionVideo] Admin ${profile.fullName || profile.email} requested upload URL for ${fileType}: ${name}`);
      
      res.json({
        uploadURL,
        objectPath,
        metadata: { name, size, contentType, fileType },
      });
    } catch (error) {
      console.error("Error generating reaction video upload URL:", error);
      res.status(500).json({ error: "Failed to generate upload URL" });
    }
  });

  // Public upload endpoint for cover photos (admin) - uses PUBLIC object storage
  app.post("/api/admin/default-cover-photos/request-upload-url", async (req, res) => {
    try {
      const session = req.session as AuthenticatedSession;
      if (!session.userId) {
        return res.status(401).json({ message: "Authentication required" });
      }
      
      const profile = await storage.getProfileById(session.userId);
      if (!profile || (profile.role !== "admin" && profile.role !== "va")) {
        return res.status(403).json({ message: "Admin access required" });
      }

      const { name, size, contentType } = req.body;

      // Get presigned URL for upload to PUBLIC directory
      const uploadURL = await objectStorageService.getPublicObjectEntityUploadURL();
      const objectPath = objectStorageService.normalizePublicObjectEntityPath(uploadURL);

      console.log(`[CoverPhoto] Admin ${profile.fullName || profile.email} requested PUBLIC upload URL for: ${name}`);
      
      res.json({
        uploadURL,
        objectPath,
        metadata: { name, size, contentType },
      });
    } catch (error) {
      console.error("Error generating cover photo upload URL:", error);
      res.status(500).json({ error: "Failed to generate upload URL" });
    }
  });

  // Default Cover Photos - Get all (admin)
  app.get("/api/admin/default-cover-photos", async (req, res) => {
    try {
      const session = req.session as AuthenticatedSession;
      if (!session.userId) {
        return res.status(401).json({ message: "Authentication required" });
      }
      
      const profile = await storage.getProfileById(session.userId);
      if (!profile || (profile.role !== "admin" && profile.role !== "va")) {
        return res.status(403).json({ message: "Admin access required" });
      }

      const photos = await storage.getAllDefaultCoverPhotos();
      res.json(photos);
    } catch (err) {
      console.error("Default cover photos fetch error:", err);
      res.status(500).json({ message: "Failed to fetch default cover photos" });
    }
  });

  // Default Cover Photos - Get by occasion (public for frontend use)
  app.get("/api/default-cover-photos/:occasionType", async (req, res) => {
    try {
      const photo = await storage.getDefaultCoverPhotoByOccasion(req.params.occasionType);
      if (!photo) {
        return res.status(404).json({ message: "No default cover photo for this occasion" });
      }
      res.json(photo);
    } catch (err) {
      console.error("Default cover photo fetch error:", err);
      res.status(500).json({ message: "Failed to fetch default cover photo" });
    }
  });

  // Default Cover Photos - Create/Update (admin)
  app.post("/api/admin/default-cover-photos", async (req, res) => {
    try {
      const session = req.session as AuthenticatedSession;
      if (!session.userId) {
        return res.status(401).json({ message: "Authentication required" });
      }
      
      const profile = await storage.getProfileById(session.userId);
      if (!profile || (profile.role !== "admin" && profile.role !== "va")) {
        return res.status(403).json({ message: "Admin access required" });
      }

      const { occasionType, imageUrl } = req.body;
      if (!occasionType || !imageUrl) {
        return res.status(400).json({ message: "occasionType and imageUrl required" });
      }

      const photo = await storage.upsertDefaultCoverPhoto(occasionType, imageUrl);
      console.log(`[CoverPhoto] Admin ${profile.fullName || profile.email} set default cover for ${occasionType}`);
      res.json(photo);
    } catch (err) {
      console.error("Default cover photo upsert error:", err);
      res.status(500).json({ message: "Failed to save default cover photo" });
    }
  });

  // Default Cover Photos - Delete (admin)
  app.delete("/api/admin/default-cover-photos/:id", async (req, res) => {
    try {
      const session = req.session as AuthenticatedSession;
      if (!session.userId) {
        return res.status(401).json({ message: "Authentication required" });
      }
      
      const profile = await storage.getProfileById(session.userId);
      if (!profile || (profile.role !== "admin" && profile.role !== "va")) {
        return res.status(403).json({ message: "Admin access required" });
      }

      const deleted = await storage.deleteDefaultCoverPhoto(req.params.id);
      if (!deleted) {
        return res.status(404).json({ message: "Cover photo not found" });
      }
      console.log(`[CoverPhoto] Admin ${profile.fullName || profile.email} deleted cover photo ${req.params.id}`);
      res.json({ success: true });
    } catch (err) {
      console.error("Default cover photo delete error:", err);
      res.status(500).json({ message: "Failed to delete default cover photo" });
    }
  });

  // Admin endpoint to send test emails for deliverability testing
  app.post("/api/admin/test-emails", async (req, res) => {
    try {
      const { emails, adminPassword } = req.body;
      
      // Require admin password for security
      if (adminPassword !== process.env.ADMIN_PASSWORD) {
        return res.status(403).json({ message: "Invalid admin password" });
      }
      
      if (!emails || !Array.isArray(emails) || emails.length === 0) {
        return res.status(400).json({ message: "emails array required" });
      }
      
      const results: { email: string; type: string; success: boolean }[] = [];
      const baseUrl = process.env.PUBLIC_BASE_URL || `https://${req.get('host')}`;
      
      for (const toEmail of emails) {
        console.log(`[TestEmail] Sending all email types to ${toEmail}`);
        
        // 1. Contributor Invite
        try {
          await sendContributorInvite({
            toEmail,
            toName: "Test User",
            senderName: "Sarah Johnson",
            recipientName: "John Smith",
            occasionType: "Birthday",
            contributeUrl: `${baseUrl}/c/test-token`,
            message: "Please record a heartfelt message for John's special day!",
            deadline: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(),
          });
          results.push({ email: toEmail, type: "contributor_invite", success: true });
        } catch (e) { results.push({ email: toEmail, type: "contributor_invite", success: false }); }
        
        // 2. Deadline Reminder
        try {
          await sendDeadlineReminder({
            toEmail,
            toName: "Test User",
            recipientName: "John Smith",
            hoursRemaining: 48,
            deadline: new Date(Date.now() + 2 * 24 * 60 * 60 * 1000).toISOString(),
            contributeUrl: `${baseUrl}/c/test-token`,
            hasAlreadySubmitted: false,
            submittedContributors: ["Jane Doe", "Bob Wilson", "Alice Chen"],
          });
          results.push({ email: toEmail, type: "deadline_reminder", success: true });
        } catch (e) { results.push({ email: toEmail, type: "deadline_reminder", success: false }); }
        
        // 3. Submission Notification (to project owner)
        try {
          await sendSubmissionNotification({
            toEmail,
            toName: "Test User",
            recipientName: "John Smith",
            contributorName: "Jane Doe",
            totalSubmissions: 5,
            contributeUrl: `${baseUrl}/c/test-token`,
            hasAlreadySubmitted: false,
          });
          results.push({ email: toEmail, type: "submission_notification", success: true });
        } catch (e) { results.push({ email: toEmail, type: "submission_notification", success: false }); }
        
        // 4. Final Reminder (Closing Alert)
        try {
          await sendClosingAlert({
            toEmail,
            toName: "Test User",
            recipientName: "John Smith",
            contributeUrl: `${baseUrl}/c/test-token`,
            hasAlreadySubmitted: false,
          });
          results.push({ email: toEmail, type: "final_reminder", success: true });
        } catch (e) { results.push({ email: toEmail, type: "final_reminder", success: false }); }
        
        // 5. Video Ready (Completion Email)
        try {
          await sendCompletionEmail({
            toEmail,
            toName: "Test User",
            recipientName: "John Smith",
            videoUrl: `${baseUrl}/watch/test-token`,
            totalContributors: 8,
          });
          results.push({ email: toEmail, type: "video_ready", success: true });
        } catch (e) { results.push({ email: toEmail, type: "video_ready", success: false }); }
        
        // 6. Project Creation (Welcome Email)
        try {
          await sendWelcomeEmail({
            toEmail,
            toName: "Test User",
            projectId: "test-project-id",
            projectToken: "test-token",
            recipientName: "John Smith",
            occasionType: "Birthday",
          });
          results.push({ email: toEmail, type: "project_welcome", success: true });
        } catch (e) { results.push({ email: toEmail, type: "project_welcome", success: false }); }
        
        // 7. Organization Invite
        try {
          await sendOrganizationInvite({
            toEmail,
            invitedByName: "Admin User",
            organizationName: "Test Company",
            role: "admin",
          });
          results.push({ email: toEmail, type: "organization_invite", success: true });
        } catch (e) { results.push({ email: toEmail, type: "organization_invite", success: false }); }
        
        // 8. Post-Deadline Reminder (to project owner)
        try {
          await sendPostDeadlineReminder({
            toEmail,
            toName: "Test User",
            recipientName: "John Smith",
            submissionCount: 5,
            projectUrl: `${baseUrl}/project/test-project-id`,
            deadline: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000).toISOString(),
          });
          results.push({ email: toEmail, type: "post_deadline_reminder", success: true });
        } catch (e) { results.push({ email: toEmail, type: "post_deadline_reminder", success: false }); }
      }
      
      console.log(`[TestEmail] Completed sending test emails. Results:`, results);
      res.json({ success: true, results });
    } catch (err) {
      console.error("Test email error:", err);
      res.status(500).json({ message: "Failed to send test emails" });
    }
  });

  // Send reminders to eligible invitees (TCPA compliant)
  app.post("/api/projects/:id/send-reminders", async (req, res) => {
    try {
      const session = req.session as AuthenticatedSession;
      if (!session.userId) {
        return res.status(401).json({ message: "Authentication required" });
      }

      const projectId = req.params.id;
      if (!isValidUUID(projectId)) {
        return res.status(400).json({ message: "Invalid project ID format" });
      }

      const project = await storage.getProject(projectId);
      if (!project) {
        return res.status(404).json({ message: "Project not found" });
      }
      const canAccess = await canUserAccessProject(session.userId, project);
      if (!canAccess) {
        return res.status(403).json({ message: "Not authorized" });
      }

      // Get eligible invitees (opted in, not submitted, not at max reminders, cooled down)
      const eligibleInvitees = await storage.getEligibleInviteesForReminder(projectId);
      
      if (eligibleInvitees.length === 0) {
        return res.json({ 
          sent: 0, 
          message: "No eligible contributors to remind. They may have already submitted, opted out, or been reminded recently." 
        });
      }

      // Get project share token for the link
      const token = await storage.getProjectToken(projectId);
      if (!token) {
        return res.status(400).json({ message: "Project share link not found" });
      }

      const shareUrl = `${req.protocol}://${req.get('host')}/c/${token}`;
      let sent = 0;
      const errors: string[] = [];

      for (const invitee of eligibleInvitees) {
        if (!invitee.phone) continue;
        
        // Normalize to E.164 format, avoiding double country code
        let formattedPhone = invitee.phone.replace(/\D/g, '');
        if (formattedPhone.length === 10) {
          formattedPhone = `+1${formattedPhone}`;
        } else if (formattedPhone.length === 11 && formattedPhone.startsWith('1')) {
          formattedPhone = `+${formattedPhone}`;
        } else if (!invitee.phone.startsWith('+')) {
          formattedPhone = `+${formattedPhone}`;
        } else {
          formattedPhone = invitee.phone; // Already has + prefix
        }
        
        const reminderMessage = `Hi ${invitee.name}! Friendly reminder: ${project.recipientFullName}'s video gift needs your message. Submit yours here: ${shareUrl}\n\nReply STOP to opt out.`;
        
        try {
          const result = await sendSMS(formattedPhone, reminderMessage);
          if (result.success) {
            // Update invitee: increment reminder count, update last reminded time
            await storage.updateInvitee(invitee.id, {
              lastRemindedAt: new Date(),
              reminderCount: (invitee.reminderCount || 0) + 1
            });
            sent++;
          } else {
            errors.push(`${invitee.name}: ${result.error}`);
          }
        } catch (smsErr: any) {
          errors.push(`${invitee.name}: ${smsErr.message}`);
        }
      }

      console.log(`[Reminders] Sent ${sent}/${eligibleInvitees.length} reminders for project ${projectId}`);
      
      res.json({ 
        sent, 
        total: eligibleInvitees.length,
        errors: errors.length > 0 ? errors : undefined
      });
    } catch (err) {
      console.error("Send reminders error:", err);
      res.status(500).json({ message: "Failed to send reminders" });
    }
  });

  // Get eligible invitees count for reminders
  app.get("/api/projects/:id/reminder-status", async (req, res) => {
    try {
      const session = req.session as AuthenticatedSession;
      if (!session.userId) {
        return res.status(401).json({ message: "Authentication required" });
      }

      const projectId = req.params.id;
      if (!isValidUUID(projectId)) {
        return res.status(400).json({ message: "Invalid project ID format" });
      }

      const project = await storage.getProject(projectId);
      if (!project) {
        return res.status(404).json({ message: "Project not found" });
      }
      const canAccess = await canUserAccessProject(session.userId, project);
      if (!canAccess) {
        return res.status(403).json({ message: "Not authorized" });
      }

      const eligibleInvitees = await storage.getEligibleInviteesForReminder(projectId);
      const allInvitees = await storage.getInvitees(projectId);
      
      res.json({
        eligible: eligibleInvitees.length,
        total: allInvitees.length,
        optedIn: allInvitees.filter(i => i.reminderOptIn).length,
        submitted: allInvitees.filter(i => i.inviteStatus === 'submitted').length
      });
    } catch (err) {
      console.error("Reminder status error:", err);
      res.status(500).json({ message: "Failed to get reminder status" });
    }
  });

  // Twilio webhook for incoming SMS (STOP opt-out handling)
  app.post("/api/webhooks/twilio/incoming", async (req, res) => {
    try {
      // Verify Twilio signature for security
      const twilioSignature = req.headers['x-twilio-signature'] as string;
      const webhookUrl = `${req.protocol}://${req.get('host')}${req.originalUrl}`;
      
      const isValid = verifyTwilioWebhook(twilioSignature, webhookUrl, req.body);
      
      if (!isValid) {
        if (process.env.NODE_ENV === 'production') {
          console.error('[Twilio Webhook] Invalid signature - rejecting request');
          return res.status(403).send('Forbidden');
        } else {
          console.warn('[Twilio Webhook] Invalid signature in dev mode - allowing for testing');
        }
      }
      
      const { From, Body } = req.body;
      const messageBody = (Body || '').trim().toUpperCase();
      
      // Handle STOP keyword for opt-out
      if (messageBody === 'STOP' || messageBody.includes('STOP')) {
        const phone = From;
        console.log(`[Twilio Webhook] STOP received from ${phone}`);
        
        // Find all invitees with this phone and mark them as opted out
        const invitees = await storage.getInviteesByPhone(phone);
        for (const invitee of invitees) {
          await storage.updateInvitee(invitee.id, { reminderOptIn: false });
          console.log(`[Twilio Webhook] Opted out invitee ${invitee.id} for phone ${phone}`);
        }
        
        // Twilio expects TwiML response
        res.type('text/xml');
        return res.send('<?xml version="1.0" encoding="UTF-8"?><Response></Response>');
      }
      
      // For other messages, just acknowledge
      res.type('text/xml');
      res.send('<?xml version="1.0" encoding="UTF-8"?><Response></Response>');
    } catch (err) {
      console.error('[Twilio Webhook] Error processing incoming SMS:', err);
      res.type('text/xml');
      res.send('<?xml version="1.0" encoding="UTF-8"?><Response></Response>');
    }
  });

  // ========== EMAIL INVITES ==========
  
  // Get email invites for a project
  app.get("/api/projects/:id/email-invites", async (req, res) => {
    try {
      const session = req.session as AuthenticatedSession;
      if (!session.userId) {
        return res.status(401).json({ message: "Authentication required" });
      }

      const projectId = req.params.id;
      if (!isValidUUID(projectId)) {
        return res.status(400).json({ message: "Invalid project ID format" });
      }

      const project = await storage.getProject(projectId);
      if (!project) {
        return res.status(404).json({ message: "Project not found" });
      }
      const canAccess = await canUserAccessProject(session.userId, project);
      if (!canAccess) {
        return res.status(403).json({ message: "Not authorized" });
      }

      const invites = await storage.getEmailInvites(projectId);
      res.json(invites);
    } catch (err) {
      console.error("Get email invites error:", err);
      res.status(500).json({ message: "Failed to get email invites" });
    }
  });

  // Add email invites (bulk)
  app.post("/api/projects/:id/email-invites", async (req, res) => {
    try {
      const session = req.session as AuthenticatedSession;
      if (!session.userId) {
        return res.status(401).json({ message: "Authentication required" });
      }

      const projectId = req.params.id;
      if (!isValidUUID(projectId)) {
        return res.status(400).json({ message: "Invalid project ID format" });
      }

      const project = await storage.getProject(projectId);
      if (!project) {
        return res.status(404).json({ message: "Project not found" });
      }
      const canAccess = await canUserAccessProject(session.userId, project);
      if (!canAccess) {
        return res.status(403).json({ message: "Not authorized" });
      }

      const { emails } = req.body;
      if (!emails || !Array.isArray(emails)) {
        return res.status(400).json({ message: "emails array required" });
      }

      // Filter and normalize emails
      const validEmails: Array<{ email: string; name?: string }> = [];
      const duplicates: string[] = [];
      const invalid: string[] = [];

      for (const item of emails) {
        const email = (typeof item === 'string' ? item : item.email || '').toLowerCase().trim();
        const name = typeof item === 'object' ? item.name : undefined;
        
        // Basic email validation
        if (!email || !email.includes('@') || !email.includes('.')) {
          if (email) invalid.push(email);
          continue;
        }
        
        // Check for existing invite
        const existing = await storage.getEmailInviteByEmail(projectId, email);
        if (existing) {
          duplicates.push(email);
          continue;
        }
        
        validEmails.push({ email, name });
      }

      // Create invites
      const invites = await storage.createEmailInvites(
        validEmails.map(e => ({
          projectId,
          email: e.email,
          name: e.name,
        }))
      );

      res.json({
        created: invites.length,
        duplicates: duplicates.length,
        invalid: invalid.length,
        invites,
      });
    } catch (err) {
      console.error("Add email invites error:", err);
      res.status(500).json({ message: "Failed to add email invites" });
    }
  });

  // Delete an email invite
  app.delete("/api/projects/:id/email-invites/:inviteId", async (req, res) => {
    try {
      const session = req.session as AuthenticatedSession;
      if (!session.userId) {
        return res.status(401).json({ message: "Authentication required" });
      }

      const { id: projectId, inviteId } = req.params;
      if (!isValidUUID(projectId) || !isValidUUID(inviteId)) {
        return res.status(400).json({ message: "Invalid ID format" });
      }

      const project = await storage.getProject(projectId);
      if (!project) {
        return res.status(404).json({ message: "Project not found" });
      }
      const canAccess = await canUserAccessProject(session.userId, project);
      if (!canAccess) {
        return res.status(403).json({ message: "Not authorized" });
      }

      const deleted = await storage.deleteEmailInvite(inviteId);
      res.json({ success: deleted });
    } catch (err) {
      console.error("Delete email invite error:", err);
      res.status(500).json({ message: "Failed to delete email invite" });
    }
  });

  // Send email invites
  app.post("/api/projects/:id/email-invites/send", async (req, res) => {
    try {
      const session = req.session as AuthenticatedSession;
      if (!session.userId) {
        return res.status(401).json({ message: "Authentication required" });
      }

      const projectId = req.params.id;
      if (!isValidUUID(projectId)) {
        return res.status(400).json({ message: "Invalid project ID format" });
      }

      const project = await storage.getProject(projectId);
      if (!project) {
        return res.status(404).json({ message: "Project not found" });
      }
      const canAccess = await canUserAccessProject(session.userId, project);
      if (!canAccess) {
        return res.status(403).json({ message: "Not authorized" });
      }

      const { subject, body } = req.body;
      
      // Save email settings
      await storage.upsertProjectEmailSettings({
        projectId,
        inviteSubject: subject,
        inviteBody: body,
      });

      // Get pending invites
      const pendingInvites = await storage.getPendingEmailInvites(projectId);
      if (pendingInvites.length === 0) {
        return res.json({ sent: 0, message: "No pending invites to send" });
      }

      // Get project token for contribute URL
      const token = await storage.getProjectToken(projectId);
      // Use PUBLIC_BASE_URL env var for canonical domain
      const baseUrl = process.env.PUBLIC_BASE_URL?.replace(/\/$/, '') || 'https://103legacy.com';
      const contributeUrl = `${baseUrl}/c/${token}`;
      
      // Get owner info for sender name
      const owner = await storage.getProfile(session.userId);
      const senderName = owner?.fullName || undefined;
      
      // Format deadline
      const deadline = project.deliveryDeadline 
        ? new Date(project.deliveryDeadline).toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })
        : undefined;

      let sent = 0;
      let failed = 0;

      for (const invite of pendingInvites) {
        // Use invite token in URL instead of email for privacy/spam reasons
        const inviteContributeUrl = invite.inviteToken 
          ? `${contributeUrl}?inv=${invite.inviteToken}`
          : contributeUrl;
        
        const success = await sendContributorInvite({
          toEmail: invite.email,
          toName: invite.name || undefined,
          recipientName: project.recipientFullName,
          occasionType: project.occasionType,
          message: body || project.message || `We're collecting video messages for ${project.recipientFullName}. Would you like to add yours?`,
          contributeUrl: inviteContributeUrl,
          deadline,
          senderName,
        });

        if (success) {
          await storage.markEmailInviteSent(invite.id);
          sent++;
        } else {
          failed++;
        }
        
        // Delay to avoid Resend rate limiting (max 2 requests per second)
        await new Promise(resolve => setTimeout(resolve, 600));
      }

      res.json({ sent, failed, total: pendingInvites.length });
    } catch (err) {
      console.error("Send email invites error:", err);
      res.status(500).json({ message: "Failed to send email invites" });
    }
  });

  // Get/update email settings
  app.get("/api/projects/:id/email-settings", async (req, res) => {
    try {
      const session = req.session as AuthenticatedSession;
      if (!session.userId) {
        return res.status(401).json({ message: "Authentication required" });
      }

      const projectId = req.params.id;
      if (!isValidUUID(projectId)) {
        return res.status(400).json({ message: "Invalid project ID format" });
      }

      const project = await storage.getProject(projectId);
      if (!project) {
        return res.status(404).json({ message: "Project not found" });
      }
      const canAccess = await canUserAccessProject(session.userId, project);
      if (!canAccess) {
        return res.status(403).json({ message: "Not authorized" });
      }

      const settings = await storage.getProjectEmailSettings(projectId);
      res.json(settings || { 
        projectId, 
        submissionNotifyEnabled: true, 
        reminderEnabled: true,
        reminder72hEnabled: true,
        reminder48hEnabled: true,
        reminder24hEnabled: true,
        reminder3hEnabled: true,
        reminderOnSubmissionEnabled: true
      });
    } catch (err) {
      console.error("Get email settings error:", err);
      res.status(500).json({ message: "Failed to get email settings" });
    }
  });

  app.put("/api/projects/:id/email-settings", async (req, res) => {
    try {
      const session = req.session as AuthenticatedSession;
      if (!session.userId) {
        return res.status(401).json({ message: "Authentication required" });
      }

      const projectId = req.params.id;
      if (!isValidUUID(projectId)) {
        return res.status(400).json({ message: "Invalid project ID format" });
      }

      const project = await storage.getProject(projectId);
      if (!project) {
        return res.status(404).json({ message: "Project not found" });
      }
      const canAccess = await canUserAccessProject(session.userId, project);
      if (!canAccess) {
        return res.status(403).json({ message: "Not authorized" });
      }

      const settings = await storage.upsertProjectEmailSettings({
        projectId,
        ...req.body,
      });
      res.json(settings);
    } catch (err) {
      console.error("Update email settings error:", err);
      res.status(500).json({ message: "Failed to update email settings" });
    }
  });

  // Public unsubscribe endpoint
  app.post("/api/email-invites/:id/unsubscribe", async (req, res) => {
    try {
      const inviteId = req.params.id;
      if (!isValidUUID(inviteId)) {
        return res.status(400).json({ message: "Invalid invite ID" });
      }

      const invite = await storage.getEmailInvite(inviteId);
      if (!invite) {
        return res.status(404).json({ message: "Invite not found" });
      }

      await storage.updateEmailInvite(inviteId, { unsubscribed: true });
      res.json({ success: true, message: "You have been unsubscribed from email notifications for this project." });
    } catch (err) {
      console.error("Unsubscribe error:", err);
      res.status(500).json({ message: "Failed to unsubscribe" });
    }
  });

  // Seed function and start background jobs
  seedDatabase();
  seedCampaigns();
  startCleanupJobs();
  startEmailReminderJobs();

  return httpServer;
}

async function seedDatabase() {
  const questions = await storage.getQuestions();
  if (questions.length === 0) {
    await db.insert(promptQuestions).values([
      { templateKey: "default", questionText: "Say happy birthday!", order: 1 },
      { templateKey: "default", questionText: "What is your favorite memory with them?", order: 2 },
      { templateKey: "default", questionText: "Any final wishes?", order: 3 },
    ]);
  }
}

async function seedCampaigns() {
  const existing = await storage.getAllCampaigns();
  if (existing.length === 0) {
    await storage.createCampaign({
      slug: "60th-birthday",
      title: "Make Their 60th Unforgettable",
      subtitle: "Collect heartfelt video messages from friends and family for the ultimate birthday surprise",
      description: "A milestone birthday deserves a milestone gift. Gather everyone's love in one beautiful keepsake.",
      occasionType: "Birthday",
      ctaText: "Start the 60th Birthday Project",
      isActive: true,
    });
    
    await storage.createCampaign({
      slug: "valentines",
      title: "Say 'I Love You' in a Way They'll Never Forget",
      subtitle: "Create a beautiful video montage of love messages from everyone who cares",
      description: "Perfect for Valentine's Day, anniversaries, or any day you want to show your love.",
      occasionType: "Valentines",
      ctaText: "Create Your Valentine's Gift",
      isActive: true,
    });

    await storage.createCampaign({
      slug: "retirement",
      title: "Send Them Off in Style",
      subtitle: "Collect congratulations and memories from colleagues, friends, and family",
      description: "After years of hard work, celebrate their new chapter with messages from everyone who matters.",
      occasionType: "Retirement",
      ctaText: "Start the Retirement Project",
      isActive: true,
    });

    await storage.createCampaign({
      slug: "wedding",
      title: "A Gift They'll Treasure Forever",
      subtitle: "Gather video messages from wedding guests for the happy couple",
      description: "Beyond the registry — a keepsake filled with love, laughter, and well-wishes.",
      occasionType: "Wedding",
      ctaText: "Create Wedding Video Gift",
      isActive: true,
    });

    console.log("[Seed] Created default campaigns");
  }
}
