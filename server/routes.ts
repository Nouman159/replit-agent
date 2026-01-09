import type { Express } from "express";
import type { Server } from "http";
import { storage } from "./storage";
import { api, errorSchemas } from "@shared/routes";
import { z } from "zod";
import { promptQuestions } from "@shared/schema";
import { db } from "./db";

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function isValidUUID(id: string): boolean {
  return UUID_REGEX.test(id);
}

export async function registerRoutes(
  httpServer: Server,
  app: Express
): Promise<Server> {

  // === Public ===
  app.get(api.public.getProjectByToken.path, async (req, res) => {
    const token = req.params.token;
    const project = await storage.getProjectByToken(token);
    
    if (!project) {
      return res.status(404).json({ message: "Project not found" });
    }

    const owner = await storage.getProfileByEmail("demo@owner.com"); // Mock owner lookup for now or via relation
    // In real app we'd fetch owner relation properly
    
    const questions = await storage.getQuestions();

    res.json({
      project,
      questions,
      ownerName: "Project Owner" // Placeholder
    });
  });

  app.post(api.public.submitVideo.path, async (req, res) => {
    try {
      const token = req.params.token;
      const project = await storage.getProjectByToken(token);
      if (!project) return res.status(404).json({ message: "Project not found" });

      const input = api.public.submitVideo.input.parse(req.body);
      
      // In a real app, handle file upload here (e.g. to S3/Supabase)
      // For MVP we assume the client sent us a path or we generate one
      const submission = await storage.createSubmission({
        ...input,
        projectId: project.id,
        videoPath: input.videoPath || "placeholder_path.mp4"
      });
      
      // TODO: Send email notification via Resend here
      console.log(`[Email] New submission for ${project.recipientFullName} from ${input.contributorName}`);

      res.status(201).json(submission);
    } catch (err) {
      if (err instanceof z.ZodError) {
        return res.status(400).json({ message: err.errors[0].message });
      }
      throw err;
    }
  });

  // === Projects ===
  app.post(api.projects.create.path, async (req, res) => {
    try {
      const input = api.projects.create.input.parse(req.body);
      
      // Get or create owner profile
      const email = input.ownerEmail || `guest_${Date.now()}@103legacy.local`;
      let owner = await storage.getProfileByEmail(email);
      if (!owner) {
        owner = await storage.createProfile({ 
          email: email, 
          fullName: "Project Owner",
          role: "owner" 
        });
      }

      const project = await storage.createProject(input, owner.id);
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

      const updates = req.body as {
        recipientFullName?: string;
        occasionType?: string;
        deliveryDeadline?: string;
        message?: string;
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

  // === Admin ===
  app.get(api.admin.listProjects.path, async (req, res) => {
    const projects = await storage.getAllProjects();
    res.json(projects);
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
          const newMember = await storage.addSmsGroupMember({
            projectId,
            name: member.name.trim(),
            phone: cleanPhone
          });
          addedMembers.push(newMember);
        }
      }

      // TODO: Integrate Twilio to send welcome messages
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
  
  // Seed function
  seedDatabase();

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
