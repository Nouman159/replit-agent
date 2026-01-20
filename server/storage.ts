import { db } from "./db";
import {
  profiles, projects, projectTokens, invitees, promptQuestions, submissions, 
  messageLog, adminTasks, projectAssets, smsGroupMembers, smsMessages, verificationCodes, campaigns, reactionVideos, defaultCoverPhotos,
  type Profile, type Project, type ProjectToken, type Invitee, type PromptQuestion,
  type Submission, type AdminTask, type MessageLog, type SmsGroupMember, type SmsMessage,
  type VerificationCode, type Campaign, type ReactionVideo, type DefaultCoverPhoto,
  type InsertProfile, type InsertProject, type InsertInvitee, type InsertSubmission,
  type InsertAdminTask, type InsertSmsGroupMember, type InsertCampaign, type InsertReactionVideo, type InsertDefaultCoverPhoto
} from "@shared/schema";
import { eq, desc, sql, asc, and, gt } from "drizzle-orm";
import { randomUUID } from "crypto";

export interface IStorage {
  // Profiles
  createProfile(profile: InsertProfile): Promise<Profile>;
  getProfileByEmail(email: string): Promise<Profile | undefined>;
  getProfileByPhone(phone: string): Promise<Profile | undefined>;
  getProfileById(id: string): Promise<Profile | undefined>;
  getProfile(id: string): Promise<Profile | undefined>;
  updateProfileStripeCustomer(id: string, stripeCustomerId: string): Promise<void>;
  
  // Verification Codes
  createVerificationCode(phone: string, code: string, expiresAt: Date): Promise<VerificationCode>;
  getValidVerificationCode(phone: string, code: string): Promise<VerificationCode | undefined>;
  markVerificationCodeUsed(id: string): Promise<void>;
  
  // Projects
  createProject(project: InsertProject, ownerId: string): Promise<Project>;
  createDraftProject(project: InsertProject): Promise<Project>;
  claimDraftProject(projectId: string, ownerId: string): Promise<Project | undefined>;
  updateProject(id: string, updates: Partial<Pick<Project, 'recipientFullName' | 'occasionType' | 'deliveryDeadline' | 'message' | 'promptQuestions' | 'useValentineTemplate' | 'allowGifts' | 'partyMode' | 'compiledVideoUrl' | 'expectedContributors'>>): Promise<Project | undefined>;
  getProject(id: string): Promise<Project | undefined>;
  getProjectsByOwnerId(ownerId: string): Promise<Project[]>;
  getProjectByToken(token: string): Promise<Project | undefined>;
  getProjectToken(projectId: string): Promise<string | undefined>;
  getAllProjects(): Promise<(Project & { owner: Profile | null })[]>;
  
  // Invitees
  createInvitee(invitee: InsertInvitee): Promise<Invitee>;
  getInvitees(projectId: string): Promise<Invitee[]>;
  getInviteesByPhone(phone: string): Promise<Invitee[]>;
  updateInviteeReminderOptIn(inviteeId: string, optIn: boolean): Promise<void>;
  getOptedInInviteesForReminder(projectId: string): Promise<Invitee[]>;
  getEligibleInviteesForReminder(projectId: string): Promise<Invitee[]>;
  markInviteeReminded(inviteeId: string): Promise<void>;
  optOutInvitee(inviteeId: string): Promise<void>;
  
  // Questions
  getQuestions(): Promise<PromptQuestion[]>;
  
  // Submissions
  createSubmission(submission: InsertSubmission): Promise<Submission>;
  getSubmissions(projectId: string): Promise<Submission[]>;
  getSubmission(submissionId: string): Promise<Submission | undefined>;
  getNextDisplayOrder(projectId: string): Promise<number>;
  updateSubmissionOrder(submissionId: string, displayOrder: number): Promise<void>;
  updateSubmissionVideo(submissionId: string, videoPath: string, videoUrl: string, durationSeconds?: number): Promise<Submission | undefined>;
  updateSubmissionTrim(submissionId: string, trimStartMs: number, trimDurationMs: number): Promise<Submission | undefined>;
  updateSubmissionSlowMotion(submissionId: string, slowMotion: boolean): Promise<Submission | undefined>;
  deleteSubmission(submissionId: string): Promise<void>;
  
  // Admin
  getAdminTasks(): Promise<AdminTask[]>;
  
  // SMS Groups
  enableSmsGroup(projectId: string): Promise<void>;
  addSmsGroupMember(member: InsertSmsGroupMember, memberToken: string): Promise<SmsGroupMember>;
  getSmsGroupMembers(projectId: string): Promise<SmsGroupMember[]>;
  getSmsGroupMemberByToken(memberToken: string): Promise<SmsGroupMember | undefined>;
  markSmsGroupMemberSubmitted(memberId: string): Promise<void>;
  
  // Project auto-reminders
  updateProjectAutoReminders(projectId: string, enabled: boolean): Promise<void>;
  
  // Delete project
  deleteProject(projectId: string): Promise<void>;
  
  // Campaigns
  getCampaignBySlug(slug: string): Promise<Campaign | undefined>;
  getAllCampaigns(): Promise<Campaign[]>;
  createCampaign(campaign: InsertCampaign): Promise<Campaign>;
  updateCampaign(slug: string, updates: Partial<InsertCampaign>): Promise<Campaign | undefined>;
  incrementCampaignViews(slug: string): Promise<void>;
  
  // Reaction Videos
  getActiveReactionVideos(): Promise<ReactionVideo[]>;
  getAllReactionVideos(): Promise<ReactionVideo[]>;
  createReactionVideo(video: InsertReactionVideo): Promise<ReactionVideo>;
  updateReactionVideo(id: string, updates: Partial<InsertReactionVideo>): Promise<ReactionVideo | undefined>;
  deleteReactionVideo(id: string): Promise<boolean>;
  
  // Default Cover Photos
  getAllDefaultCoverPhotos(): Promise<DefaultCoverPhoto[]>;
  getDefaultCoverPhotoByOccasion(occasionType: string): Promise<DefaultCoverPhoto | undefined>;
  upsertDefaultCoverPhoto(occasionType: string, imageUrl: string): Promise<DefaultCoverPhoto>;
  deleteDefaultCoverPhoto(id: string): Promise<boolean>;
}

export class DatabaseStorage implements IStorage {
  async createProfile(profile: InsertProfile): Promise<Profile> {
    const [newProfile] = await db.insert(profiles).values(profile).returning();
    return newProfile;
  }

  async getProfileByEmail(email: string): Promise<Profile | undefined> {
    const [profile] = await db.select().from(profiles).where(eq(profiles.email, email));
    return profile;
  }

  async getProfileByPhone(phone: string): Promise<Profile | undefined> {
    // Normalize phone: strip all non-digits
    const normalizedPhone = phone.replace(/\D/g, "");
    // Try exact match first
    const [exactMatch] = await db.select().from(profiles).where(eq(profiles.phone, phone));
    if (exactMatch) {
      return exactMatch;
    }
    // Try matching normalized version (last 10 digits for US numbers)
    const last10 = normalizedPhone.slice(-10);
    const allProfiles = await db.select().from(profiles);
    return allProfiles.find(p => {
      if (!p.phone) return false;
      const pNormalized = p.phone.replace(/\D/g, "");
      return pNormalized === normalizedPhone || pNormalized.slice(-10) === last10;
    });
  }

  async getProfileById(id: string): Promise<Profile | undefined> {
    const [profile] = await db.select().from(profiles).where(eq(profiles.id, id));
    return profile;
  }

  async getProfile(id: string): Promise<Profile | undefined> {
    const [profile] = await db.select().from(profiles).where(eq(profiles.id, id));
    return profile;
  }

  async updateProfileStripeCustomer(id: string, stripeCustomerId: string): Promise<void> {
    await db.update(profiles).set({ stripeCustomerId }).where(eq(profiles.id, id));
  }

  async createVerificationCode(phone: string, code: string, expiresAt: Date): Promise<VerificationCode> {
    const [newCode] = await db.insert(verificationCodes).values({ phone, code, expiresAt }).returning();
    return newCode;
  }

  async getValidVerificationCode(phone: string, code: string): Promise<VerificationCode | undefined> {
    const [validCode] = await db.select().from(verificationCodes)
      .where(and(
        eq(verificationCodes.phone, phone),
        eq(verificationCodes.code, code),
        gt(verificationCodes.expiresAt, new Date()),
        sql`${verificationCodes.usedAt} IS NULL`
      ))
      .orderBy(desc(verificationCodes.createdAt))
      .limit(1);
    return validCode;
  }

  async markVerificationCodeUsed(id: string): Promise<void> {
    await db.update(verificationCodes).set({ usedAt: new Date() }).where(eq(verificationCodes.id, id));
  }

  async createProject(project: InsertProject, ownerId: string): Promise<Project> {
    const projectData = {
      ...project,
      ownerId,
      occasionDate: project.occasionDate && project.occasionDate !== "" ? project.occasionDate : null,
      deliveryDeadline: project.deliveryDeadline && project.deliveryDeadline !== "" ? project.deliveryDeadline : null,
    };
    const [newProject] = await db.insert(projects).values(projectData).returning();
    
    // Create token
    const token = randomUUID().split('-')[0]; // Simple token for now
    await db.insert(projectTokens).values({ projectId: newProject.id, token });
    
    return newProject;
  }

  async createDraftProject(project: InsertProject): Promise<Project> {
    const projectData = {
      ...project,
      ownerId: null, // Draft projects have no owner until claimed
      occasionDate: project.occasionDate && project.occasionDate !== "" ? project.occasionDate : null,
      deliveryDeadline: project.deliveryDeadline && project.deliveryDeadline !== "" ? project.deliveryDeadline : null,
    };
    const [newProject] = await db.insert(projects).values(projectData).returning();
    
    // Create token
    const token = randomUUID().split('-')[0];
    await db.insert(projectTokens).values({ projectId: newProject.id, token });
    
    return newProject;
  }

  async claimDraftProject(projectId: string, ownerId: string): Promise<Project | undefined> {
    const [updatedProject] = await db.update(projects)
      .set({ ownerId })
      .where(eq(projects.id, projectId))
      .returning();
    return updatedProject;
  }

  async getProject(id: string): Promise<Project | undefined> {
    const [project] = await db.select().from(projects).where(eq(projects.id, id));
    return project;
  }

  async getProjectsByOwnerId(ownerId: string): Promise<Project[]> {
    return db.select().from(projects).where(eq(projects.ownerId, ownerId)).orderBy(desc(projects.createdAt));
  }

  async updateProject(id: string, updates: Partial<Pick<Project, 'recipientFullName' | 'occasionType' | 'deliveryDeadline' | 'message' | 'promptQuestions' | 'useValentineTemplate' | 'allowGifts' | 'partyMode' | 'compiledVideoUrl' | 'expectedContributors'>>): Promise<Project | undefined> {
    const updateData: Record<string, any> = {};
    
    if (updates.recipientFullName !== undefined) {
      updateData.recipientFullName = updates.recipientFullName;
    }
    if (updates.occasionType !== undefined) {
      updateData.occasionType = updates.occasionType;
    }
    if (updates.deliveryDeadline !== undefined) {
      updateData.deliveryDeadline = updates.deliveryDeadline || null;
    }
    if (updates.message !== undefined) {
      updateData.message = updates.message;
    }
    if (updates.promptQuestions !== undefined) {
      updateData.promptQuestions = updates.promptQuestions;
    }
    if (updates.useValentineTemplate !== undefined) {
      updateData.useValentineTemplate = updates.useValentineTemplate;
    }
    if (updates.allowGifts !== undefined) {
      updateData.allowGifts = updates.allowGifts;
    }
    if (updates.partyMode !== undefined) {
      updateData.partyMode = updates.partyMode;
    }
    if (updates.compiledVideoUrl !== undefined) {
      updateData.compiledVideoUrl = updates.compiledVideoUrl;
    }
    if (updates.expectedContributors !== undefined) {
      updateData.expectedContributors = updates.expectedContributors;
    }
    
    if (Object.keys(updateData).length === 0) {
      return this.getProject(id);
    }
    
    const [updatedProject] = await db.update(projects).set(updateData).where(eq(projects.id, id)).returning();
    return updatedProject;
  }

  async getProjectByToken(token: string): Promise<Project | undefined> {
    const [tokenRecord] = await db.select().from(projectTokens).where(eq(projectTokens.token, token));
    if (!tokenRecord) return undefined;
    return this.getProject(tokenRecord.projectId!);
  }
  
  async getProjectToken(projectId: string): Promise<string | undefined> {
     const [tokenRecord] = await db.select().from(projectTokens).where(eq(projectTokens.projectId, projectId));
     return tokenRecord?.token;
  }

  async getAllProjects(): Promise<(Project & { owner: Profile | null })[]> {
    const result = await db.query.projects.findMany({
      with: { owner: true },
      orderBy: desc(projects.createdAt)
    });
    return result;
  }

  async createInvitee(invitee: InsertInvitee): Promise<Invitee> {
    const [newInvitee] = await db.insert(invitees).values(invitee).returning();
    return newInvitee;
  }

  async getInvitees(projectId: string): Promise<Invitee[]> {
    return db.select().from(invitees).where(eq(invitees.projectId, projectId));
  }

  async getInviteesByPhone(phone: string): Promise<Invitee[]> {
    const normalizedPhone = phone.replace(/\D/g, "");
    const last10 = normalizedPhone.slice(-10);
    
    const allInvitees = await db.select().from(invitees);
    return allInvitees.filter(inv => {
      if (!inv.phone) return false;
      const invPhone = inv.phone.replace(/\D/g, "");
      return invPhone === normalizedPhone || invPhone.slice(-10) === last10;
    });
  }

  async updateInviteeReminderOptIn(inviteeId: string, optIn: boolean): Promise<void> {
    await db.update(invitees)
      .set({ reminderOptIn: optIn })
      .where(eq(invitees.id, inviteeId));
  }

  async getOptedInInviteesForReminder(projectId: string): Promise<Invitee[]> {
    return db.select().from(invitees)
      .where(and(
        eq(invitees.projectId, projectId),
        eq(invitees.reminderOptIn, true),
        eq(invitees.inviteStatus, "invited"),
        sql`${invitees.optedOutAt} IS NULL`
      ));
  }

  async getEligibleInviteesForReminder(projectId: string): Promise<Invitee[]> {
    const REMINDER_COOLDOWN_HOURS = 24;
    const MAX_REMINDERS = 3;
    const cooldownTime = new Date(Date.now() - REMINDER_COOLDOWN_HOURS * 60 * 60 * 1000);
    
    const optedIn = await this.getOptedInInviteesForReminder(projectId);
    
    return optedIn.filter(inv => {
      if ((inv.reminderCount || 0) >= MAX_REMINDERS) return false;
      if (inv.lastRemindedAt && new Date(inv.lastRemindedAt) > cooldownTime) return false;
      return true;
    });
  }

  async markInviteeReminded(inviteeId: string): Promise<void> {
    await db.update(invitees)
      .set({ 
        lastRemindedAt: new Date(),
        reminderCount: sql`COALESCE(${invitees.reminderCount}, 0) + 1`
      })
      .where(eq(invitees.id, inviteeId));
  }

  async optOutInvitee(inviteeId: string): Promise<void> {
    await db.update(invitees)
      .set({ 
        optedOutAt: new Date(),
        reminderOptIn: false
      })
      .where(eq(invitees.id, inviteeId));
  }

  async getQuestions(): Promise<PromptQuestion[]> {
    return db.select().from(promptQuestions).orderBy(promptQuestions.order);
  }

  async createSubmission(submission: InsertSubmission): Promise<Submission> {
    const [newSubmission] = await db.insert(submissions).values(submission).returning();
    return newSubmission;
  }

  async getSubmissions(projectId: string): Promise<Submission[]> {
    return db.select().from(submissions)
      .where(eq(submissions.projectId, projectId))
      .orderBy(asc(submissions.displayOrder), asc(submissions.createdAt));
  }

  async getNextDisplayOrder(projectId: string): Promise<number> {
    const result = await db.select({ maxOrder: sql<number>`COALESCE(MAX(${submissions.displayOrder}), 0)` })
      .from(submissions)
      .where(eq(submissions.projectId, projectId));
    return (result[0]?.maxOrder ?? 0) + 1;
  }

  async updateSubmissionOrder(submissionId: string, displayOrder: number): Promise<void> {
    await db.update(submissions)
      .set({ displayOrder })
      .where(eq(submissions.id, submissionId));
  }

  async updateSubmissionVideo(submissionId: string, videoPath: string, videoUrl: string, durationSeconds?: number): Promise<Submission | undefined> {
    const updateData: Record<string, any> = { videoPath, videoUrl };
    if (durationSeconds !== undefined) {
      updateData.durationSeconds = durationSeconds;
    }
    const [updated] = await db.update(submissions)
      .set(updateData)
      .where(eq(submissions.id, submissionId))
      .returning();
    return updated;
  }

  async updateSubmissionTrim(submissionId: string, trimStartMs: number, trimDurationMs: number): Promise<Submission | undefined> {
    const [updated] = await db.update(submissions)
      .set({ trimStartMs, trimDurationMs })
      .where(eq(submissions.id, submissionId))
      .returning();
    return updated;
  }

  async getSubmission(submissionId: string): Promise<Submission | undefined> {
    const [submission] = await db.select().from(submissions).where(eq(submissions.id, submissionId));
    return submission;
  }

  async updateSubmissionSlowMotion(submissionId: string, slowMotion: boolean): Promise<Submission | undefined> {
    const [updated] = await db.update(submissions)
      .set({ slowMotion })
      .where(eq(submissions.id, submissionId))
      .returning();
    return updated;
  }

  async deleteSubmission(submissionId: string): Promise<void> {
    await db.delete(submissions).where(eq(submissions.id, submissionId));
  }

  async getAdminTasks(): Promise<AdminTask[]> {
    return db.select().from(adminTasks).orderBy(desc(adminTasks.createdAt));
  }

  async enableSmsGroup(projectId: string): Promise<void> {
    await db.update(projects).set({ smsGroupEnabled: true }).where(eq(projects.id, projectId));
  }

  async addSmsGroupMember(member: InsertSmsGroupMember, memberToken: string): Promise<SmsGroupMember> {
    const [newMember] = await db.insert(smsGroupMembers).values({ ...member, memberToken }).returning();
    return newMember;
  }

  async getSmsGroupMembers(projectId: string): Promise<SmsGroupMember[]> {
    return db.select().from(smsGroupMembers).where(eq(smsGroupMembers.projectId, projectId));
  }

  async getSmsGroupMemberByToken(memberToken: string): Promise<SmsGroupMember | undefined> {
    const [member] = await db.select().from(smsGroupMembers).where(eq(smsGroupMembers.memberToken, memberToken));
    return member;
  }

  async markSmsGroupMemberSubmitted(memberId: string): Promise<void> {
    await db.update(smsGroupMembers).set({ hasSubmitted: true }).where(eq(smsGroupMembers.id, memberId));
  }

  async updateProjectAutoReminders(projectId: string, enabled: boolean): Promise<void> {
    await db.update(projects)
      .set({ autoRemindersEnabled: enabled })
      .where(eq(projects.id, projectId));
  }

  async deleteProject(projectId: string): Promise<void> {
    // Delete related data first (cascade manually)
    await db.delete(smsMessages).where(eq(smsMessages.projectId, projectId));
    await db.delete(smsGroupMembers).where(eq(smsGroupMembers.projectId, projectId));
    await db.delete(submissions).where(eq(submissions.projectId, projectId));
    await db.delete(invitees).where(eq(invitees.projectId, projectId));
    await db.delete(projectTokens).where(eq(projectTokens.projectId, projectId));
    await db.delete(projectAssets).where(eq(projectAssets.projectId, projectId));
    // Delete the project itself
    await db.delete(projects).where(eq(projects.id, projectId));
  }

  async getCampaignBySlug(slug: string): Promise<Campaign | undefined> {
    const [campaign] = await db.select().from(campaigns).where(and(eq(campaigns.slug, slug), eq(campaigns.isActive, true)));
    return campaign;
  }

  async getAllCampaigns(): Promise<Campaign[]> {
    return db.select().from(campaigns).orderBy(desc(campaigns.createdAt));
  }

  async createCampaign(campaign: InsertCampaign): Promise<Campaign> {
    const [newCampaign] = await db.insert(campaigns).values(campaign).returning();
    return newCampaign;
  }

  async updateCampaign(slug: string, updates: Partial<InsertCampaign>): Promise<Campaign | undefined> {
    const { slug: _, ...allowedUpdates } = updates;
    const [updated] = await db.update(campaigns).set(allowedUpdates).where(eq(campaigns.slug, slug)).returning();
    return updated;
  }

  async incrementCampaignViews(slug: string): Promise<void> {
    await db.update(campaigns).set({ viewCount: sql`COALESCE(view_count, 0) + 1` }).where(eq(campaigns.slug, slug));
  }

  async getActiveReactionVideos(): Promise<ReactionVideo[]> {
    return db.select().from(reactionVideos)
      .where(eq(reactionVideos.isActive, true))
      .orderBy(asc(reactionVideos.displayOrder));
  }

  async getAllReactionVideos(): Promise<ReactionVideo[]> {
    return db.select().from(reactionVideos).orderBy(asc(reactionVideos.displayOrder));
  }

  async createReactionVideo(video: InsertReactionVideo): Promise<ReactionVideo> {
    const [newVideo] = await db.insert(reactionVideos).values(video).returning();
    return newVideo;
  }

  async updateReactionVideo(id: string, updates: Partial<InsertReactionVideo>): Promise<ReactionVideo | undefined> {
    const [updated] = await db.update(reactionVideos).set(updates).where(eq(reactionVideos.id, id)).returning();
    return updated;
  }

  async deleteReactionVideo(id: string): Promise<boolean> {
    const result = await db.delete(reactionVideos).where(eq(reactionVideos.id, id)).returning();
    return result.length > 0;
  }

  async getAllDefaultCoverPhotos(): Promise<DefaultCoverPhoto[]> {
    return db.select().from(defaultCoverPhotos).orderBy(asc(defaultCoverPhotos.occasionType));
  }

  async getDefaultCoverPhotoByOccasion(occasionType: string): Promise<DefaultCoverPhoto | undefined> {
    const [photo] = await db.select().from(defaultCoverPhotos).where(eq(defaultCoverPhotos.occasionType, occasionType));
    return photo;
  }

  async upsertDefaultCoverPhoto(occasionType: string, imageUrl: string): Promise<DefaultCoverPhoto> {
    const existing = await this.getDefaultCoverPhotoByOccasion(occasionType);
    if (existing) {
      const [updated] = await db.update(defaultCoverPhotos)
        .set({ imageUrl, updatedAt: new Date() })
        .where(eq(defaultCoverPhotos.occasionType, occasionType))
        .returning();
      return updated;
    }
    const [created] = await db.insert(defaultCoverPhotos)
      .values({ occasionType, imageUrl })
      .returning();
    return created;
  }

  async deleteDefaultCoverPhoto(id: string): Promise<boolean> {
    const result = await db.delete(defaultCoverPhotos).where(eq(defaultCoverPhotos.id, id)).returning();
    return result.length > 0;
  }
}

export const storage = new DatabaseStorage();
