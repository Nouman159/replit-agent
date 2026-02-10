import { db } from "./db";
import {
  profiles, projects, projectTokens, invitees, promptQuestions, submissions, 
  messageLog, adminTasks, projectAssets, smsGroupMembers, smsMessages, verificationCodes, pendingEmailSignups, campaigns, reactionVideos, defaultCoverPhotos, cardOrders,
  organizations, organizationMembers, emailInvites, projectEmailSettings, passwordResetTokens, submissionNotificationQueue,
  type Profile, type Project, type ProjectToken, type Invitee, type PromptQuestion,
  type Submission, type AdminTask, type MessageLog, type SmsGroupMember, type SmsMessage,
  type VerificationCode, type Campaign, type ReactionVideo, type DefaultCoverPhoto, type CardOrder,
  type Organization, type OrganizationMember, type EmailInvite, type ProjectEmailSettings, type SubmissionNotificationQueue,
  type InsertProfile, type InsertProject, type InsertInvitee, type InsertSubmission,
  type InsertAdminTask, type InsertSmsGroupMember, type InsertCampaign, type InsertReactionVideo, type InsertDefaultCoverPhoto, type InsertCardOrder,
  type InsertOrganization, type InsertOrganizationMember, type InsertEmailInvite, type InsertProjectEmailSettings, type InsertSubmissionNotificationQueue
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
  updateProfile(id: string, updates: Partial<Profile>): Promise<Profile | undefined>;
  deleteProfile(id: string): Promise<void>;
  removeProfileFromAllOrganizations(profileId: string): Promise<void>;
  deleteCardOrdersByProfileId(profileId: string): Promise<void>;
  deletePasswordResetTokensByProfileId(profileId: string): Promise<void>;
  
  // Submission Notification Queue
  queueSubmissionNotification(projectId: string, submissionId: string, contributorName: string): Promise<SubmissionNotificationQueue>;
  getUnprocessedNotifications(): Promise<{ projectId: string; contributorNames: string[]; createdAt: Date }[]>;
  markNotificationsProcessed(projectId: string): Promise<void>;
  
  // Verification Codes
  createVerificationCode(phone: string, code: string, expiresAt: Date): Promise<VerificationCode>;
  createEmailVerificationCode(email: string, code: string, expiresAt: Date): Promise<VerificationCode>;
  getValidVerificationCode(phone: string, code: string): Promise<VerificationCode | undefined>;
  getValidEmailVerificationCode(email: string, code: string): Promise<VerificationCode | undefined>;
  markVerificationCodeUsed(id: string): Promise<void>;
  
  // Pending Email Signups
  createPendingEmailSignup(data: { email: string; name: string; passwordHash: string; token: string; expiresAt: Date; pendingProjectId?: string }): Promise<{ id: string; token: string }>;
  getPendingEmailSignupByToken(token: string): Promise<{ id: string; email: string; name: string; passwordHash: string; pendingProjectId: string | null; expiresAt: Date; verifiedAt: Date | null } | undefined>;
  getPendingEmailSignupByEmail(email: string): Promise<{ id: string; email: string; name: string; passwordHash: string; pendingProjectId: string | null; expiresAt: Date; verifiedAt: Date | null } | undefined>;
  updatePendingEmailSignup(id: string, data: { token?: string; expiresAt?: Date; pendingProjectId?: string }): Promise<void>;
  markPendingEmailSignupVerified(id: string): Promise<void>;
  
  // Projects
  createProject(project: InsertProject, ownerId: string): Promise<Project>;
  createDraftProject(project: InsertProject): Promise<Project>;
  claimDraftProject(projectId: string, ownerId: string): Promise<Project | undefined>;
  updateProject(id: string, updates: Partial<Pick<Project, 'recipientFullName' | 'occasionType' | 'deliveryDeadline' | 'message' | 'promptQuestions' | 'useValentineTemplate' | 'allowGifts' | 'partyMode' | 'compiledVideoUrl' | 'lastCompiledAt' | 'compiledSubmissionCount' | 'expectedContributors' | 'recipientAddressStreet' | 'recipientAddressCity' | 'recipientAddressState' | 'recipientAddressZip' | 'recipientAddressCountry' | 'addressEnteredAt' | 'addressEnteredByProfileId' | 'creditDeductedAt' | 'standardPreviewUrl' | 'proPreviewUrl' | 'videoCardPreviewUrl'>>): Promise<Project | undefined>;
  getProject(id: string): Promise<Project | undefined>;
  getProjectsByOwnerId(ownerId: string): Promise<Project[]>;
  getProjectByToken(token: string): Promise<Project | undefined>;
  getProjectToken(projectId: string): Promise<string | undefined>;
  getAllProjects(): Promise<(Project & { owner: Profile | null })[]>;
  
  // Invitees
  createInvitee(invitee: InsertInvitee): Promise<Invitee>;
  getInvitees(projectId: string): Promise<Invitee[]>;
  getInviteesByPhone(phone: string): Promise<Invitee[]>;
  getInviteeByToken(inviteToken: string): Promise<Invitee | undefined>;
  updateInvitee(id: string, updates: Partial<Invitee>): Promise<Invitee | undefined>;
  getEligibleInviteesForReminder(projectId: string): Promise<Invitee[]>;
  
  // Questions
  getQuestions(): Promise<PromptQuestion[]>;
  
  // Submissions
  createSubmission(submission: InsertSubmission): Promise<Submission>;
  getSubmissions(projectId: string): Promise<Submission[]>;
  getSubmission(submissionId: string): Promise<Submission | undefined>;
  getNextDisplayOrder(projectId: string): Promise<number>;
  updateSubmissionOrder(submissionId: string, displayOrder: number): Promise<void>;
  updateSubmissionVideo(submissionId: string, videoPath: string, videoUrl: string, durationSeconds?: number): Promise<Submission | undefined>;
  updateSubmissionVideoPath(submissionId: string, newPath: string): Promise<void>;
  updateSubmissionTrim(submissionId: string, trimStartMs: number, trimDurationMs: number): Promise<Submission | undefined>;
  updateSubmissionSlowMotion(submissionId: string, slowMotion: boolean): Promise<Submission | undefined>;
  deleteSubmission(submissionId: string): Promise<void>;
  deleteInvitee(inviteeId: string): Promise<void>;
  
  // Admin
  getAdminTasks(): Promise<AdminTask[]>;
  
  // SMS Groups
  enableSmsGroup(projectId: string): Promise<void>;
  addSmsGroupMember(member: InsertSmsGroupMember, memberToken: string): Promise<SmsGroupMember>;
  getSmsGroupMembers(projectId: string): Promise<SmsGroupMember[]>;
  getSmsGroupMemberByToken(memberToken: string): Promise<SmsGroupMember | undefined>;
  markSmsGroupMemberSubmitted(memberId: string): Promise<void>;
  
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
  
  // Card Orders
  createCardOrder(order: InsertCardOrder): Promise<CardOrder>;
  getCardOrder(id: string): Promise<CardOrder | undefined>;
  getCardOrdersByProject(projectId: string): Promise<CardOrder[]>;
  getCardOrdersByProfile(profileId: string): Promise<CardOrder[]>;
  getAllCardOrders(): Promise<CardOrder[]>;
  updateCardOrder(id: string, updates: Partial<CardOrder>): Promise<CardOrder | undefined>;
  
  // Organizations
  createOrganization(org: InsertOrganization): Promise<Organization>;
  getOrganization(id: string): Promise<Organization | undefined>;
  getOrganizationBySlug(slug: string): Promise<Organization | undefined>;
  updateOrganization(id: string, updates: Partial<InsertOrganization>): Promise<Organization | undefined>;
  deleteOrganization(id: string): Promise<boolean>;
  
  // Sub-Organizations
  getChildOrganizations(parentId: string): Promise<Organization[]>;
  getParentOrganization(childId: string): Promise<Organization | undefined>;
  allocateCreditsToChild(parentId: string, childId: string, credits: number): Promise<{ parent: Organization; child: Organization } | undefined>;
  revokeCreditsFromChild(parentId: string, childId: string, credits: number): Promise<{ parent: Organization; child: Organization } | undefined>;
  getChildOrganizationsWithStats(parentId: string): Promise<(Organization & { projectCount: number; memberCount: number })[]>;

  // Organization Members
  addOrganizationMember(member: InsertOrganizationMember): Promise<OrganizationMember>;
  getOrganizationMembers(organizationId: string): Promise<(OrganizationMember & { profile: Profile })[]>;
  getOrganizationMember(organizationId: string, profileId: string): Promise<OrganizationMember | undefined>;
  getUserOrganizations(profileId: string): Promise<(OrganizationMember & { organization: Organization })[]>;
  updateOrganizationMember(id: string, updates: Partial<OrganizationMember>): Promise<OrganizationMember | undefined>;
  removeOrganizationMember(organizationId: string, profileId: string): Promise<boolean>;
  
  // Organization Projects
  getOrganizationProjects(organizationId: string): Promise<Project[]>;
  assignProjectToOrganization(projectId: string, organizationId: string): Promise<Project | undefined>;
  
  // Organization Quota
  updateOrganizationQuota(id: string, prepaidVideos: number, prepaidKeepsakes: number): Promise<Organization | undefined>;
  useOrganizationVideoQuota(id: string): Promise<boolean>;
  useOrganizationKeepsakeQuota(id: string): Promise<boolean>;
  useOrganizationVideoAndKeepsakeQuota(id: string): Promise<boolean>;
  getOrganizationQuota(id: string): Promise<{ prepaidVideos: number; usedVideos: number; prepaidKeepsakes: number; usedKeepsakes: number; remainingVideos: number; remainingKeepsakes: number } | undefined>;
  
  // Email Invites
  createEmailInvite(invite: InsertEmailInvite): Promise<EmailInvite>;
  createEmailInvites(invites: InsertEmailInvite[]): Promise<EmailInvite[]>;
  getEmailInvites(projectId: string): Promise<EmailInvite[]>;
  getEmailInvite(id: string): Promise<EmailInvite | undefined>;
  getEmailInviteByToken(inviteToken: string): Promise<EmailInvite | undefined>;
  getEmailInviteByEmail(projectId: string, email: string): Promise<EmailInvite | undefined>;
  updateEmailInvite(id: string, updates: Partial<EmailInvite>): Promise<EmailInvite | undefined>;
  deleteEmailInvite(id: string): Promise<boolean>;
  markEmailInviteSent(id: string): Promise<EmailInvite | undefined>;
  markEmailInviteSubmitted(projectId: string, email: string): Promise<EmailInvite | undefined>;
  getPendingEmailInvites(projectId: string): Promise<EmailInvite[]>;
  getEmailInvitesNeedingReminder(hours: number): Promise<(EmailInvite & { project: Project })[]>;
  
  // Project Email Settings
  getProjectEmailSettings(projectId: string): Promise<ProjectEmailSettings | undefined>;
  upsertProjectEmailSettings(settings: InsertProjectEmailSettings): Promise<ProjectEmailSettings>;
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

  async updateProfile(id: string, updates: Partial<Profile>): Promise<Profile | undefined> {
    const [updated] = await db.update(profiles).set(updates).where(eq(profiles.id, id)).returning();
    return updated;
  }

  async deleteProfile(id: string): Promise<void> {
    await db.delete(profiles).where(eq(profiles.id, id));
  }

  async removeProfileFromAllOrganizations(profileId: string): Promise<void> {
    await db.delete(organizationMembers).where(eq(organizationMembers.profileId, profileId));
  }

  async deleteCardOrdersByProfileId(profileId: string): Promise<void> {
    await db.delete(cardOrders).where(eq(cardOrders.profileId, profileId));
  }

  async deletePasswordResetTokensByProfileId(profileId: string): Promise<void> {
    await db.delete(passwordResetTokens).where(eq(passwordResetTokens.profileId, profileId));
  }

  async queueSubmissionNotification(projectId: string, submissionId: string, contributorName: string): Promise<SubmissionNotificationQueue> {
    const [notification] = await db.insert(submissionNotificationQueue).values({
      projectId,
      submissionId,
      contributorName,
    }).returning();
    return notification;
  }

  async getUnprocessedNotifications(): Promise<{ projectId: string; contributorNames: string[]; createdAt: Date }[]> {
    const notifications = await db.select()
      .from(submissionNotificationQueue)
      .where(sql`${submissionNotificationQueue.processedAt} IS NULL`)
      .orderBy(asc(submissionNotificationQueue.createdAt));
    
    const grouped = notifications.reduce((acc, n) => {
      if (!acc[n.projectId]) {
        acc[n.projectId] = { projectId: n.projectId, contributorNames: [], createdAt: n.createdAt! };
      }
      acc[n.projectId].contributorNames.push(n.contributorName);
      return acc;
    }, {} as Record<string, { projectId: string; contributorNames: string[]; createdAt: Date }>);
    
    return Object.values(grouped);
  }

  async markNotificationsProcessed(projectId: string): Promise<void> {
    await db.update(submissionNotificationQueue)
      .set({ processedAt: new Date() })
      .where(and(
        eq(submissionNotificationQueue.projectId, projectId),
        sql`${submissionNotificationQueue.processedAt} IS NULL`
      ));
  }

  async createVerificationCode(phone: string, code: string, expiresAt: Date): Promise<VerificationCode> {
    const [newCode] = await db.insert(verificationCodes).values({ phone, code, expiresAt }).returning();
    return newCode;
  }

  async createEmailVerificationCode(email: string, code: string, expiresAt: Date): Promise<VerificationCode> {
    const [newCode] = await db.insert(verificationCodes).values({ email, code, expiresAt }).returning();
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

  async getValidEmailVerificationCode(email: string, code: string): Promise<VerificationCode | undefined> {
    const [validCode] = await db.select().from(verificationCodes)
      .where(and(
        eq(verificationCodes.email, email),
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

  async createPendingEmailSignup(data: { email: string; name: string; passwordHash: string; token: string; expiresAt: Date; pendingProjectId?: string }): Promise<{ id: string; token: string }> {
    const [result] = await db.insert(pendingEmailSignups).values(data).returning({ id: pendingEmailSignups.id, token: pendingEmailSignups.token });
    return result;
  }

  async getPendingEmailSignupByToken(token: string): Promise<{ id: string; email: string; name: string; passwordHash: string; pendingProjectId: string | null; expiresAt: Date; verifiedAt: Date | null } | undefined> {
    const [result] = await db.select({
      id: pendingEmailSignups.id,
      email: pendingEmailSignups.email,
      name: pendingEmailSignups.name,
      passwordHash: pendingEmailSignups.passwordHash,
      pendingProjectId: pendingEmailSignups.pendingProjectId,
      expiresAt: pendingEmailSignups.expiresAt,
      verifiedAt: pendingEmailSignups.verifiedAt,
    }).from(pendingEmailSignups)
      .where(eq(pendingEmailSignups.token, token))
      .limit(1);
    return result;
  }

  async markPendingEmailSignupVerified(id: string): Promise<void> {
    await db.update(pendingEmailSignups).set({ verifiedAt: new Date() }).where(eq(pendingEmailSignups.id, id));
  }

  async getPendingEmailSignupByEmail(email: string): Promise<{ id: string; email: string; name: string; passwordHash: string; pendingProjectId: string | null; expiresAt: Date; verifiedAt: Date | null } | undefined> {
    const [result] = await db.select({
      id: pendingEmailSignups.id,
      email: pendingEmailSignups.email,
      name: pendingEmailSignups.name,
      passwordHash: pendingEmailSignups.passwordHash,
      pendingProjectId: pendingEmailSignups.pendingProjectId,
      expiresAt: pendingEmailSignups.expiresAt,
      verifiedAt: pendingEmailSignups.verifiedAt,
    }).from(pendingEmailSignups)
      .where(eq(pendingEmailSignups.email, email))
      .orderBy(desc(pendingEmailSignups.createdAt))
      .limit(1);
    return result;
  }

  async updatePendingEmailSignup(id: string, data: { token?: string; expiresAt?: Date; pendingProjectId?: string }): Promise<void> {
    await db.update(pendingEmailSignups).set(data).where(eq(pendingEmailSignups.id, id));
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

  async updateProject(id: string, updates: Partial<Pick<Project, 'recipientFullName' | 'occasionType' | 'deliveryDeadline' | 'message' | 'promptQuestions' | 'useValentineTemplate' | 'allowGifts' | 'partyMode' | 'compiledVideoUrl' | 'lastCompiledAt' | 'compiledSubmissionCount' | 'expectedContributors' | 'recipientAddressStreet' | 'recipientAddressCity' | 'recipientAddressState' | 'recipientAddressZip' | 'recipientAddressCountry' | 'addressEnteredAt' | 'addressEnteredByProfileId' | 'creditDeductedAt' | 'fulfilledAt' | 'fulfilledByProfileId' | 'standardPreviewUrl' | 'proPreviewUrl' | 'videoCardPreviewUrl' | 'coverImageUrl'>>): Promise<Project | undefined> {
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
    if (updates.lastCompiledAt !== undefined) {
      updateData.lastCompiledAt = updates.lastCompiledAt;
    }
    if (updates.compiledSubmissionCount !== undefined) {
      updateData.compiledSubmissionCount = updates.compiledSubmissionCount;
    }
    if (updates.expectedContributors !== undefined) {
      updateData.expectedContributors = updates.expectedContributors;
    }
    if (updates.recipientAddressStreet !== undefined) {
      updateData.recipientAddressStreet = updates.recipientAddressStreet;
    }
    if (updates.recipientAddressCity !== undefined) {
      updateData.recipientAddressCity = updates.recipientAddressCity;
    }
    if (updates.recipientAddressState !== undefined) {
      updateData.recipientAddressState = updates.recipientAddressState;
    }
    if (updates.recipientAddressZip !== undefined) {
      updateData.recipientAddressZip = updates.recipientAddressZip;
    }
    if (updates.recipientAddressCountry !== undefined) {
      updateData.recipientAddressCountry = updates.recipientAddressCountry;
    }
    if (updates.addressEnteredAt !== undefined) {
      updateData.addressEnteredAt = updates.addressEnteredAt;
    }
    if (updates.addressEnteredByProfileId !== undefined) {
      updateData.addressEnteredByProfileId = updates.addressEnteredByProfileId;
    }
    if (updates.creditDeductedAt !== undefined) {
      updateData.creditDeductedAt = updates.creditDeductedAt;
    }
    if (updates.fulfilledAt !== undefined) {
      updateData.fulfilledAt = updates.fulfilledAt;
    }
    if (updates.fulfilledByProfileId !== undefined) {
      updateData.fulfilledByProfileId = updates.fulfilledByProfileId;
    }
    if (updates.standardPreviewUrl !== undefined) {
      updateData.standardPreviewUrl = updates.standardPreviewUrl;
    }
    if (updates.proPreviewUrl !== undefined) {
      updateData.proPreviewUrl = updates.proPreviewUrl;
    }
    if (updates.videoCardPreviewUrl !== undefined) {
      updateData.videoCardPreviewUrl = updates.videoCardPreviewUrl;
    }
    if (updates.coverImageUrl !== undefined) {
      updateData.coverImageUrl = updates.coverImageUrl;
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
    // Auto-generate invite token if not provided
    const inviteToken = randomUUID().replace(/-/g, '').substring(0, 16);
    const [newInvitee] = await db.insert(invitees).values({
      ...invitee,
      inviteToken
    }).returning();
    return newInvitee;
  }

  async getInvitees(projectId: string): Promise<Invitee[]> {
    return db.select().from(invitees).where(eq(invitees.projectId, projectId));
  }

  async getInviteeByToken(inviteToken: string): Promise<Invitee | undefined> {
    const [invitee] = await db.select().from(invitees).where(eq(invitees.inviteToken, inviteToken));
    return invitee;
  }

  async getInviteesByPhone(phone: string): Promise<Invitee[]> {
    // Normalize phone to last 10 digits for consistent matching
    // This handles E.164 format (+15551234567), with/without country code, etc.
    const normalizeToLast10 = (p: string): string => {
      const digits = p.replace(/\D/g, '');
      return digits.length >= 10 ? digits.slice(-10) : digits;
    };
    
    const targetLast10 = normalizeToLast10(phone);
    if (targetLast10.length < 10) {
      // Can't reliably match without at least 10 digits
      console.warn(`[Storage] getInviteesByPhone: phone ${phone} has <10 digits, skipping lookup`);
      return [];
    }
    
    const results = await db.select().from(invitees);
    return results.filter(inv => {
      if (!inv.phone) return false;
      const invLast10 = normalizeToLast10(inv.phone);
      return invLast10 === targetLast10;
    });
  }

  async updateInvitee(id: string, updates: Partial<Invitee>): Promise<Invitee | undefined> {
    const [updated] = await db.update(invitees)
      .set(updates)
      .where(eq(invitees.id, id))
      .returning();
    return updated;
  }

  async getEligibleInviteesForReminder(projectId: string): Promise<Invitee[]> {
    const allInvitees = await this.getInvitees(projectId);
    const now = new Date();
    const twentyFourHoursAgo = new Date(now.getTime() - 24 * 60 * 60 * 1000);
    
    return allInvitees.filter(inv => {
      // Must have opted in
      if (!inv.reminderOptIn) return false;
      
      // Must have a phone number
      if (!inv.phone) return false;
      
      // Must not have submitted yet
      if (inv.inviteStatus === 'submitted') return false;
      
      // Must not have exceeded max 3 reminders
      if ((inv.reminderCount || 0) >= 3) return false;
      
      // Must not have been reminded in the last 24 hours
      if (inv.lastRemindedAt && new Date(inv.lastRemindedAt) > twentyFourHoursAgo) return false;
      
      return true;
    });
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

  async updateSubmissionVideoPath(submissionId: string, newPath: string): Promise<void> {
    await db.update(submissions)
      .set({ videoPath: newPath, videoUrl: newPath })
      .where(eq(submissions.id, submissionId));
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
    await db.delete(submissionNotificationQueue).where(eq(submissionNotificationQueue.submissionId, submissionId));
    await db.delete(submissions).where(eq(submissions.id, submissionId));
  }

  async deleteInvitee(inviteeId: string): Promise<void> {
    await db.delete(invitees).where(eq(invitees.id, inviteeId));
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

  async deleteProject(projectId: string): Promise<void> {
    // Delete related data first (cascade manually)
    await db.delete(smsMessages).where(eq(smsMessages.projectId, projectId));
    await db.delete(smsGroupMembers).where(eq(smsGroupMembers.projectId, projectId));
    await db.delete(submissions).where(eq(submissions.projectId, projectId));
    await db.delete(invitees).where(eq(invitees.projectId, projectId));
    await db.delete(projectTokens).where(eq(projectTokens.projectId, projectId));
    await db.delete(projectAssets).where(eq(projectAssets.projectId, projectId));
    await db.delete(emailInvites).where(eq(emailInvites.projectId, projectId));
    await db.delete(projectEmailSettings).where(eq(projectEmailSettings.projectId, projectId));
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

  // Card Orders
  async createCardOrder(order: InsertCardOrder): Promise<CardOrder> {
    const [newOrder] = await db.insert(cardOrders).values(order).returning();
    return newOrder;
  }

  async getCardOrder(id: string): Promise<CardOrder | undefined> {
    const [order] = await db.select().from(cardOrders).where(eq(cardOrders.id, id));
    return order;
  }

  async getCardOrdersByProject(projectId: string): Promise<CardOrder[]> {
    return db.select().from(cardOrders).where(eq(cardOrders.projectId, projectId)).orderBy(desc(cardOrders.createdAt));
  }

  async getCardOrdersByProfile(profileId: string): Promise<CardOrder[]> {
    return db.select().from(cardOrders).where(eq(cardOrders.profileId, profileId)).orderBy(desc(cardOrders.createdAt));
  }

  async getAllCardOrders(): Promise<CardOrder[]> {
    return db.select().from(cardOrders).orderBy(desc(cardOrders.createdAt));
  }

  async updateCardOrder(id: string, updates: Partial<CardOrder>): Promise<CardOrder | undefined> {
    const [updated] = await db.update(cardOrders).set(updates).where(eq(cardOrders.id, id)).returning();
    return updated;
  }

  // Organizations
  async createOrganization(org: InsertOrganization): Promise<Organization> {
    const [newOrg] = await db.insert(organizations).values(org).returning();
    return newOrg;
  }

  async getOrganization(id: string): Promise<Organization | undefined> {
    const [org] = await db.select().from(organizations).where(eq(organizations.id, id));
    return org;
  }

  async getOrganizationBySlug(slug: string): Promise<Organization | undefined> {
    const [org] = await db.select().from(organizations).where(eq(organizations.slug, slug));
    return org;
  }

  async updateOrganization(id: string, updates: Partial<InsertOrganization>): Promise<Organization | undefined> {
    const [updated] = await db.update(organizations)
      .set({ ...updates, updatedAt: new Date() })
      .where(eq(organizations.id, id))
      .returning();
    return updated;
  }

  async deleteOrganization(id: string): Promise<boolean> {
    const result = await db.delete(organizations).where(eq(organizations.id, id)).returning();
    return result.length > 0;
  }

  // Organization Members
  async addOrganizationMember(member: InsertOrganizationMember): Promise<OrganizationMember> {
    const [newMember] = await db.insert(organizationMembers).values(member).returning();
    return newMember;
  }

  async getOrganizationMembers(organizationId: string): Promise<(OrganizationMember & { profile: Profile })[]> {
    const result = await db
      .select()
      .from(organizationMembers)
      .innerJoin(profiles, eq(organizationMembers.profileId, profiles.id))
      .where(eq(organizationMembers.organizationId, organizationId));
    
    return result.map(r => ({
      ...r.organization_members,
      profile: r.profiles
    }));
  }

  async getOrganizationMember(organizationId: string, profileId: string): Promise<OrganizationMember | undefined> {
    const [member] = await db.select()
      .from(organizationMembers)
      .where(and(
        eq(organizationMembers.organizationId, organizationId),
        eq(organizationMembers.profileId, profileId)
      ));
    return member;
  }

  async getUserOrganizations(profileId: string): Promise<(OrganizationMember & { organization: Organization })[]> {
    const result = await db
      .select()
      .from(organizationMembers)
      .innerJoin(organizations, eq(organizationMembers.organizationId, organizations.id))
      .where(eq(organizationMembers.profileId, profileId));
    
    return result.map(r => ({
      ...r.organization_members,
      organization: r.organizations
    }));
  }

  async updateOrganizationMember(id: string, updates: Partial<OrganizationMember>): Promise<OrganizationMember | undefined> {
    const [updated] = await db.update(organizationMembers)
      .set(updates)
      .where(eq(organizationMembers.id, id))
      .returning();
    return updated;
  }

  async removeOrganizationMember(organizationId: string, profileId: string): Promise<boolean> {
    const result = await db.delete(organizationMembers)
      .where(and(
        eq(organizationMembers.organizationId, organizationId),
        eq(organizationMembers.profileId, profileId)
      ))
      .returning();
    return result.length > 0;
  }

  // Organization Projects
  async getOrganizationProjects(organizationId: string): Promise<Project[]> {
    return db.select().from(projects).where(eq(projects.organizationId, organizationId)).orderBy(desc(projects.createdAt));
  }

  async assignProjectToOrganization(projectId: string, organizationId: string): Promise<Project | undefined> {
    const [updated] = await db.update(projects)
      .set({ organizationId })
      .where(eq(projects.id, projectId))
      .returning();
    return updated;
  }

  // Organization Quota
  async updateOrganizationQuota(id: string, prepaidVideos: number, prepaidKeepsakes: number): Promise<Organization | undefined> {
    const [updated] = await db.update(organizations)
      .set({ 
        prepaidVideos, 
        prepaidKeepsakes, 
        quotaUpdatedAt: new Date(),
        updatedAt: new Date() 
      })
      .where(eq(organizations.id, id))
      .returning();
    return updated;
  }

  async useOrganizationVideoQuota(id: string): Promise<boolean> {
    // Atomic update: only increment if used < prepaid
    const result = await db.update(organizations)
      .set({ 
        usedVideos: sql`${organizations.usedVideos} + 1`,
        updatedAt: new Date() 
      })
      .where(and(
        eq(organizations.id, id),
        sql`COALESCE(${organizations.usedVideos}, 0) < COALESCE(${organizations.prepaidVideos}, 0)`
      ))
      .returning();
    return result.length > 0;
  }

  async useOrganizationKeepsakeQuota(id: string): Promise<boolean> {
    // Atomic update: only increment if used < prepaid
    const result = await db.update(organizations)
      .set({ 
        usedKeepsakes: sql`${organizations.usedKeepsakes} + 1`,
        updatedAt: new Date() 
      })
      .where(and(
        eq(organizations.id, id),
        sql`COALESCE(${organizations.usedKeepsakes}, 0) < COALESCE(${organizations.prepaidKeepsakes}, 0)`
      ))
      .returning();
    return result.length > 0;
  }

  async useOrganizationVideoAndKeepsakeQuota(id: string): Promise<boolean> {
    // Atomic update: only increment both if both have remaining quota
    const result = await db.update(organizations)
      .set({ 
        usedVideos: sql`${organizations.usedVideos} + 1`,
        usedKeepsakes: sql`${organizations.usedKeepsakes} + 1`,
        updatedAt: new Date() 
      })
      .where(and(
        eq(organizations.id, id),
        sql`COALESCE(${organizations.usedVideos}, 0) < COALESCE(${organizations.prepaidVideos}, 0)`,
        sql`COALESCE(${organizations.usedKeepsakes}, 0) < COALESCE(${organizations.prepaidKeepsakes}, 0)`
      ))
      .returning();
    return result.length > 0;
  }

  async getOrganizationQuota(id: string): Promise<{ prepaidVideos: number; usedVideos: number; prepaidKeepsakes: number; usedKeepsakes: number; remainingVideos: number; remainingKeepsakes: number } | undefined> {
    const org = await this.getOrganization(id);
    if (!org) return undefined;
    
    const prepaidVideos = org.prepaidVideos ?? 0;
    const usedVideos = org.usedVideos ?? 0;
    const prepaidKeepsakes = org.prepaidKeepsakes ?? 0;
    const usedKeepsakes = org.usedKeepsakes ?? 0;
    
    return {
      prepaidVideos,
      usedVideos,
      prepaidKeepsakes,
      usedKeepsakes,
      remainingVideos: Math.max(0, prepaidVideos - usedVideos),
      remainingKeepsakes: Math.max(0, prepaidKeepsakes - usedKeepsakes)
    };
  }
  
  // Sub-Organizations
  async getChildOrganizations(parentId: string): Promise<Organization[]> {
    return db.select().from(organizations).where(eq(organizations.parentOrganizationId, parentId)).orderBy(organizations.name);
  }

  async getParentOrganization(childId: string): Promise<Organization | undefined> {
    const child = await this.getOrganization(childId);
    if (!child?.parentOrganizationId) return undefined;
    return this.getOrganization(child.parentOrganizationId);
  }

  async allocateCreditsToChild(parentId: string, childId: string, credits: number): Promise<{ parent: Organization; child: Organization } | undefined> {
    const parent = await this.getOrganization(parentId);
    const child = await this.getOrganization(childId);
    if (!parent || !child || child.parentOrganizationId !== parentId) return undefined;

    const parentAvailable = (parent.cardCreditsTotal ?? 0) - (parent.cardCreditsUsed ?? 0);
    if (credits > parentAvailable) return undefined;

    const [updatedParent] = await db.update(organizations)
      .set({ 
        cardCreditsUsed: sql`COALESCE(${organizations.cardCreditsUsed}, 0) + ${credits}`,
        updatedAt: new Date()
      })
      .where(eq(organizations.id, parentId))
      .returning();

    const [updatedChild] = await db.update(organizations)
      .set({ 
        cardCreditsTotal: sql`COALESCE(${organizations.cardCreditsTotal}, 0) + ${credits}`,
        cardCreditsEnabled: true,
        updatedAt: new Date()
      })
      .where(eq(organizations.id, childId))
      .returning();

    return { parent: updatedParent, child: updatedChild };
  }

  async revokeCreditsFromChild(parentId: string, childId: string, credits: number): Promise<{ parent: Organization; child: Organization } | undefined> {
    const parent = await this.getOrganization(parentId);
    const child = await this.getOrganization(childId);
    if (!parent || !child || child.parentOrganizationId !== parentId) return undefined;

    const childAvailable = (child.cardCreditsTotal ?? 0) - (child.cardCreditsUsed ?? 0);
    if (credits > childAvailable) return undefined;

    const [updatedParent] = await db.update(organizations)
      .set({ 
        cardCreditsUsed: sql`COALESCE(${organizations.cardCreditsUsed}, 0) - ${credits}`,
        updatedAt: new Date()
      })
      .where(eq(organizations.id, parentId))
      .returning();

    const [updatedChild] = await db.update(organizations)
      .set({ 
        cardCreditsTotal: sql`COALESCE(${organizations.cardCreditsTotal}, 0) - ${credits}`,
        updatedAt: new Date()
      })
      .where(eq(organizations.id, childId))
      .returning();

    return { parent: updatedParent, child: updatedChild };
  }

  async getChildOrganizationsWithStats(parentId: string): Promise<(Organization & { projectCount: number; memberCount: number })[]> {
    const children = await this.getChildOrganizations(parentId);
    const results = await Promise.all(children.map(async (child) => {
      const childProjects = await db.select().from(projects).where(eq(projects.organizationId, child.id));
      const childMembers = await db.select().from(organizationMembers).where(eq(organizationMembers.organizationId, child.id));
      return {
        ...child,
        projectCount: childProjects.length,
        memberCount: childMembers.length,
      };
    }));
    return results;
  }

  // Email Invites
  async createEmailInvite(invite: InsertEmailInvite): Promise<EmailInvite> {
    // Auto-generate invite token
    const inviteToken = randomUUID().replace(/-/g, '').substring(0, 16);
    const [newInvite] = await db.insert(emailInvites).values({
      ...invite,
      inviteToken
    }).returning();
    return newInvite;
  }
  
  async createEmailInvites(invites: InsertEmailInvite[]): Promise<EmailInvite[]> {
    if (invites.length === 0) return [];
    // Auto-generate invite token for each invite
    const invitesWithTokens = invites.map(invite => ({
      ...invite,
      inviteToken: randomUUID().replace(/-/g, '').substring(0, 16)
    }));
    const result = await db.insert(emailInvites).values(invitesWithTokens).returning();
    return result;
  }
  
  async getEmailInviteByToken(inviteToken: string): Promise<EmailInvite | undefined> {
    const [invite] = await db.select().from(emailInvites).where(eq(emailInvites.inviteToken, inviteToken));
    return invite;
  }
  
  async getEmailInvites(projectId: string): Promise<EmailInvite[]> {
    return db.select().from(emailInvites).where(eq(emailInvites.projectId, projectId)).orderBy(desc(emailInvites.createdAt));
  }
  
  async getEmailInvite(id: string): Promise<EmailInvite | undefined> {
    const [invite] = await db.select().from(emailInvites).where(eq(emailInvites.id, id));
    return invite;
  }
  
  async getEmailInviteByEmail(projectId: string, email: string): Promise<EmailInvite | undefined> {
    const [invite] = await db.select().from(emailInvites)
      .where(and(eq(emailInvites.projectId, projectId), eq(emailInvites.email, email.toLowerCase())));
    return invite;
  }
  
  async updateEmailInvite(id: string, updates: Partial<EmailInvite>): Promise<EmailInvite | undefined> {
    const [updated] = await db.update(emailInvites).set(updates).where(eq(emailInvites.id, id)).returning();
    return updated;
  }
  
  async deleteEmailInvite(id: string): Promise<boolean> {
    const result = await db.delete(emailInvites).where(eq(emailInvites.id, id)).returning();
    return result.length > 0;
  }
  
  async markEmailInviteSent(id: string): Promise<EmailInvite | undefined> {
    const [updated] = await db.update(emailInvites)
      .set({ status: 'sent', sentAt: new Date() })
      .where(eq(emailInvites.id, id))
      .returning();
    return updated;
  }
  
  async markEmailInviteSubmitted(projectId: string, email: string): Promise<EmailInvite | undefined> {
    const [updated] = await db.update(emailInvites)
      .set({ hasSubmitted: true })
      .where(and(eq(emailInvites.projectId, projectId), eq(emailInvites.email, email.toLowerCase())))
      .returning();
    return updated;
  }
  
  async getPendingEmailInvites(projectId: string): Promise<EmailInvite[]> {
    return db.select().from(emailInvites)
      .where(and(
        eq(emailInvites.projectId, projectId),
        eq(emailInvites.status, 'pending'),
        eq(emailInvites.unsubscribed, false)
      ));
  }
  
  async getEmailInvitesNeedingReminder(hours: number): Promise<(EmailInvite & { project: Project })[]> {
    const now = new Date();
    const targetTime = new Date(now.getTime() + hours * 60 * 60 * 1000);
    const reminderField = hours === 72 ? 'reminder72hSent' : hours === 48 ? 'reminder48hSent' : 'reminder24hSent';
    
    const result = await db.select({
      invite: emailInvites,
      project: projects
    })
      .from(emailInvites)
      .innerJoin(projects, eq(emailInvites.projectId, projects.id))
      .where(and(
        eq(emailInvites.hasSubmitted, false),
        eq(emailInvites.unsubscribed, false),
        sql`${projects.deliveryDeadline} IS NOT NULL`,
        sql`${projects.deliveryDeadline}::timestamp <= ${targetTime.toISOString()}::timestamp`,
        sql`${projects.deliveryDeadline}::timestamp > ${now.toISOString()}::timestamp`
      ));
    
    return result.map(r => ({ ...r.invite, project: r.project }));
  }
  
  // Project Email Settings
  async getProjectEmailSettings(projectId: string): Promise<ProjectEmailSettings | undefined> {
    const [settings] = await db.select().from(projectEmailSettings).where(eq(projectEmailSettings.projectId, projectId));
    return settings;
  }
  
  async upsertProjectEmailSettings(settings: InsertProjectEmailSettings): Promise<ProjectEmailSettings> {
    const existing = await this.getProjectEmailSettings(settings.projectId);
    if (existing) {
      const [updated] = await db.update(projectEmailSettings)
        .set({ ...settings, updatedAt: new Date() })
        .where(eq(projectEmailSettings.projectId, settings.projectId))
        .returning();
      return updated;
    } else {
      const [created] = await db.insert(projectEmailSettings).values(settings).returning();
      return created;
    }
  }
}

export const storage = new DatabaseStorage();
