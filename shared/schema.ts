import { pgTable, text, serial, integer, boolean, timestamp, date, pgEnum, uuid, jsonb } from "drizzle-orm/pg-core";
import { relations } from "drizzle-orm";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

// Enums
export const roleEnum = pgEnum("role", ["owner", "admin", "va"]);
export const projectStatusEnum = pgEnum("project_status", ["collecting", "ready_to_finalize", "finalized", "compiling", "review_sent", "approved", "shipped", "completed"]);
export const orgMemberRoleEnum = pgEnum("org_member_role", ["admin", "member"]);
export const inviteStatusEnum = pgEnum("invite_status", ["invited", "submitted"]);
export const submissionStatusEnum = pgEnum("submission_status", ["received", "approved", "flagged", "needs_conversion"]);
export const channelEnum = pgEnum("channel", ["email", "sms"]);
export const adminTaskTypeEnum = pgEnum("admin_task_type", ["verify_submission", "add_to_final_folder", "request_ready_confirmation", "send_review", "ship"]);
export const adminTaskStatusEnum = pgEnum("admin_task_status", ["open", "in_progress", "done"]);
export const projectAssetTypeEnum = pgEnum("project_asset_type", ["final_folder", "final_video", "review_version"]);
export const smsConsentStatusEnum = pgEnum("sms_consent_status", ["pending", "opted_in", "opted_out"]);
export const smsMessageTypeEnum = pgEnum("sms_message_type", ["welcome", "submission_update", "fomo_nudge", "deadline_reminder", "completion"]);
export const paymentStatusEnum = pgEnum("payment_status", ["pending", "paid", "failed", "refunded"]);
export const packageTierEnum = pgEnum("package_tier", ["standard", "pro", "video_card"]);
export const cardOrderStatusEnum = pgEnum("card_order_status", ["pending", "paid", "processing", "shipped", "delivered"]);

// Tables

// Organizations for corporate/team accounts
export const organizations = pgTable("organizations", {
  id: uuid("id").primaryKey().defaultRandom(),
  parentOrganizationId: uuid("parent_organization_id"),
  name: text("name").notNull(),
  slug: text("slug").notNull().unique(),
  logoUrl: text("logo_url"),
  primaryColor: text("primary_color").default("#0066FF"),
  secondaryColor: text("secondary_color").default("#00D4FF"),
  backgroundColor: text("background_color").default("#FFFFFF"),
  textColor: text("text_color").default("#000000"),
  useGradientBackground: boolean("use_gradient_background").default(false),
  welcomeMessage: text("welcome_message"),
  prepaidVideos: integer("prepaid_videos").default(0),
  usedVideos: integer("used_videos").default(0),
  prepaidKeepsakes: integer("prepaid_keepsakes").default(0),
  usedKeepsakes: integer("used_keepsakes").default(0),
  quotaUpdatedAt: timestamp("quota_updated_at"),
  requireAdminAddress: boolean("require_admin_address").default(false),
  cardCreditsEnabled: boolean("card_credits_enabled").default(false),
  cardCreditsTotal: integer("card_credits_total").default(0),
  cardCreditsUsed: integer("card_credits_used").default(0),
  defaultCoverImageUrl: text("default_cover_image_url"),
  hideVideoCardUpsell: boolean("hide_video_card_upsell").default(false),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Organization members (users who belong to an organization)
export const organizationMembers = pgTable("organization_members", {
  id: uuid("id").primaryKey().defaultRandom(),
  organizationId: uuid("organization_id").references(() => organizations.id).notNull(),
  profileId: uuid("profile_id").references(() => profiles.id).notNull(),
  role: orgMemberRoleEnum("role").default("member"),
  invitedAt: timestamp("invited_at").defaultNow(),
  joinedAt: timestamp("joined_at"),
  createdAt: timestamp("created_at").defaultNow(),
});

export const profiles = pgTable("profiles", {
  id: uuid("id").primaryKey().defaultRandom(),
  fullName: text("full_name"),
  email: text("email").notNull().unique(),
  phone: text("phone"),
  passwordHash: text("password_hash"),
  stripeCustomerId: text("stripe_customer_id"),
  role: roleEnum("role").default("owner"),
  createdAt: timestamp("created_at").defaultNow(),
});

export const passwordResetTokens = pgTable("password_reset_tokens", {
  id: uuid("id").primaryKey().defaultRandom(),
  profileId: uuid("profile_id").references(() => profiles.id).notNull(),
  token: text("token").notNull().unique(),
  expiresAt: timestamp("expires_at").notNull(),
  usedAt: timestamp("used_at"),
  createdAt: timestamp("created_at").defaultNow(),
});

export const projects = pgTable("projects", {
  id: uuid("id").primaryKey().defaultRandom(),
  ownerId: uuid("owner_id").references(() => profiles.id),
  organizationId: uuid("organization_id").references(() => organizations.id),
  recipientFullName: text("recipient_full_name").notNull(),
  occasionType: text("occasion_type").notNull(),
  birthdayAge: integer("birthday_age"),
  occasionDate: date("occasion_date"),
  deliveryDeadline: date("delivery_deadline"),
  message: text("message"),
  promptQuestions: jsonb("prompt_questions").$type<Array<{ id: string; question: string; order: number }>>(),
  smsGroupEnabled: boolean("sms_group_enabled").default(false),
  allowGifts: boolean("allow_gifts").default(true),
  partyMode: boolean("party_mode").default(false),
  useValentineTemplate: boolean("use_valentine_template").default(false),
  compiledVideoUrl: text("compiled_video_url"),
  lastCompiledAt: timestamp("last_compiled_at"),
  compiledSubmissionCount: integer("compiled_submission_count").default(0),
  expectedContributors: integer("expected_contributors"),
  postDeadlineReminderSent: boolean("post_deadline_reminder_sent").default(false),
  status: projectStatusEnum("status").default("collecting"),
  packageTier: packageTierEnum("package_tier"),
  paymentStatus: paymentStatusEnum("payment_status").default("pending"),
  stripeSessionId: text("stripe_session_id"),
  stripePaymentIntentId: text("stripe_payment_intent_id"),
  paidAt: timestamp("paid_at"),
  recipientAddressStreet: text("recipient_address_street"),
  recipientAddressCity: text("recipient_address_city"),
  recipientAddressState: text("recipient_address_state"),
  recipientAddressZip: text("recipient_address_zip"),
  recipientAddressCountry: text("recipient_address_country"),
  addressEnteredAt: timestamp("address_entered_at"),
  addressEnteredByProfileId: uuid("address_entered_by_profile_id").references(() => profiles.id),
  creditDeductedAt: timestamp("credit_deducted_at"),
  fulfilledAt: timestamp("fulfilled_at"),
  fulfilledByProfileId: uuid("fulfilled_by_profile_id").references(() => profiles.id),
  standardPreviewUrl: text("standard_preview_url"),
  proPreviewUrl: text("pro_preview_url"),
  videoCardPreviewUrl: text("video_card_preview_url"),
  coverImageUrl: text("cover_image_url"),
  videoCardInterest: text("video_card_interest"),
  shopifyOrderId: text("shopify_order_id"),
  shopifyOrderNumber: text("shopify_order_number"),
  createdAt: timestamp("created_at").defaultNow(),
});

export const projectTokens = pgTable("project_tokens", {
  id: uuid("id").primaryKey().defaultRandom(),
  projectId: uuid("project_id").references(() => projects.id),
  token: text("token").notNull().unique(),
  createdAt: timestamp("created_at").defaultNow(),
});

export const invitees = pgTable("invitees", {
  id: uuid("id").primaryKey().defaultRandom(),
  projectId: uuid("project_id").references(() => projects.id),
  name: text("name").notNull(),
  email: text("email"),
  phone: text("phone"),
  inviteToken: text("invite_token").unique(),
  inviteStatus: inviteStatusEnum("invite_status").default("invited"),
  lastRemindedAt: timestamp("last_reminded_at"),
  reminderOptIn: boolean("reminder_opt_in").default(false),
  reminderCount: integer("reminder_count").default(0),
  createdAt: timestamp("created_at").defaultNow(),
});

export const promptQuestions = pgTable("prompt_questions", {
  id: uuid("id").primaryKey().defaultRandom(),
  templateKey: text("template_key"),
  questionText: text("question_text").notNull(),
  order: integer("order").notNull(),
});

export const smsGroupMembers = pgTable("sms_group_members", {
  id: uuid("id").primaryKey().defaultRandom(),
  projectId: uuid("project_id").references(() => projects.id),
  name: text("name").notNull(),
  phone: text("phone").notNull(),
  memberToken: text("member_token").unique(),
  consentStatus: smsConsentStatusEnum("consent_status").default("pending"),
  hasSubmitted: boolean("has_submitted").default(false),
  lastMessageAt: timestamp("last_message_at"),
  createdAt: timestamp("created_at").defaultNow(),
});

export const submissions = pgTable("submissions", {
  id: uuid("id").primaryKey().defaultRandom(),
  projectId: uuid("project_id").references(() => projects.id),
  inviteeId: uuid("invitee_id").references(() => invitees.id),
  smsMemberId: uuid("sms_member_id").references(() => smsGroupMembers.id),
  manualContributorKey: text("manual_contributor_key"),
  contributorName: text("contributor_name").notNull(),
  contributorEmail: text("contributor_email"),
  promptQuestionId: uuid("prompt_question_id").references(() => promptQuestions.id),
  videoPath: text("video_path"),
  videoUrl: text("video_url"),
  photoUrl: text("photo_url"),
  thumbnailUrl: text("thumbnail_url"),
  durationSeconds: integer("duration_seconds"),
  trimStartMs: integer("trim_start_ms"),
  trimDurationMs: integer("trim_duration_ms").default(1500),
  slowMotion: boolean("slow_motion").default(false),
  displayOrder: integer("display_order").default(0),
  allowViewByOthers: boolean("allow_view_by_others").default(false),
  status: submissionStatusEnum("status").default("received"),
  createdAt: timestamp("created_at").defaultNow(),
});

export const messageLog = pgTable("message_log", {
  id: uuid("id").primaryKey().defaultRandom(),
  projectId: uuid("project_id").references(() => projects.id),
  channel: channelEnum("channel").notNull(),
  toValue: text("to_value").notNull(),
  subject: text("subject"),
  body: text("body"),
  sentAt: timestamp("sent_at").defaultNow(),
  status: text("status"),
});

export const adminTasks = pgTable("admin_tasks", {
  id: uuid("id").primaryKey().defaultRandom(),
  projectId: uuid("project_id").references(() => projects.id),
  type: adminTaskTypeEnum("type").notNull(),
  assignedTo: uuid("assigned_to").references(() => profiles.id),
  status: adminTaskStatusEnum("status").default("open"),
  notes: text("notes"),
  createdAt: timestamp("created_at").defaultNow(),
});

export const projectAssets = pgTable("project_assets", {
  id: uuid("id").primaryKey().defaultRandom(),
  projectId: uuid("project_id").references(() => projects.id),
  type: projectAssetTypeEnum("type").notNull(),
  assetPath: text("asset_path").notNull(),
  createdAt: timestamp("created_at").defaultNow(),
});

export const smsMessages = pgTable("sms_messages", {
  id: uuid("id").primaryKey().defaultRandom(),
  projectId: uuid("project_id").references(() => projects.id),
  memberId: uuid("member_id").references(() => smsGroupMembers.id),
  messageType: smsMessageTypeEnum("message_type").notNull(),
  content: text("content").notNull(),
  twilioSid: text("twilio_sid"),
  status: text("status"),
  sentAt: timestamp("sent_at").defaultNow(),
});

// Verification codes for authentication (phone or email)
export const verificationCodes = pgTable("verification_codes", {
  id: uuid("id").primaryKey().defaultRandom(),
  phone: text("phone"),
  email: text("email"),
  code: text("code").notNull(),
  expiresAt: timestamp("expires_at").notNull(),
  usedAt: timestamp("used_at"),
  createdAt: timestamp("created_at").defaultNow(),
});

// Pending email signups with verification tokens
export const pendingEmailSignups = pgTable("pending_email_signups", {
  id: uuid("id").primaryKey().defaultRandom(),
  email: text("email").notNull(),
  name: text("name").notNull(),
  passwordHash: text("password_hash").notNull(),
  token: text("token").notNull().unique(),
  pendingProjectId: uuid("pending_project_id"),
  expiresAt: timestamp("expires_at").notNull(),
  verifiedAt: timestamp("verified_at"),
  createdAt: timestamp("created_at").defaultNow(),
});

// Marketing campaign landing pages
export const campaigns = pgTable("campaigns", {
  id: uuid("id").primaryKey().defaultRandom(),
  slug: text("slug").notNull().unique(),
  title: text("title").notNull(),
  subtitle: text("subtitle"),
  description: text("description"),
  occasionType: text("occasion_type").notNull(),
  heroImageUrl: text("hero_image_url"),
  ctaText: text("cta_text").default("Start Your Project"),
  isActive: boolean("is_active").default(true),
  viewCount: integer("view_count").default(0),
  createdAt: timestamp("created_at").defaultNow(),
});

// Default cover photos for each occasion type
export const defaultCoverPhotos = pgTable("default_cover_photos", {
  id: uuid("id").primaryKey().defaultRandom(),
  occasionType: text("occasion_type").notNull().unique(),
  imageUrl: text("image_url").notNull(),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Customer reaction videos for marketing
export const reactionVideos = pgTable("reaction_videos", {
  id: uuid("id").primaryKey().defaultRandom(),
  thumbnailUrl: text("thumbnail_url").notNull(),
  videoUrl: text("video_url"),
  occasionType: text("occasion_type").notNull(),
  label: text("label").notNull(),
  displayOrder: integer("display_order").default(0),
  isActive: boolean("is_active").default(true),
  createdAt: timestamp("created_at").defaultNow(),
});

// Keepsake card orders - physical video cards that can be purchased before video is finalized
export const cardOrders = pgTable("card_orders", {
  id: uuid("id").primaryKey().defaultRandom(),
  projectId: uuid("project_id").references(() => projects.id),
  profileId: uuid("profile_id").references(() => profiles.id),
  status: cardOrderStatusEnum("status").default("pending"),
  priceInCents: integer("price_in_cents").default(10000),
  shippingName: text("shipping_name").notNull(),
  shippingAddress1: text("shipping_address_1").notNull(),
  shippingAddress2: text("shipping_address_2"),
  shippingCity: text("shipping_city").notNull(),
  shippingState: text("shipping_state").notNull(),
  shippingZip: text("shipping_zip").notNull(),
  shippingCountry: text("shipping_country").default("US"),
  trackingNumber: text("tracking_number"),
  stripeSessionId: text("stripe_session_id"),
  stripePaymentIntentId: text("stripe_payment_intent_id"),
  shopifyOrderId: text("shopify_order_id"),
  shopifyOrderNumber: text("shopify_order_number"),
  paidAt: timestamp("paid_at"),
  shippedAt: timestamp("shipped_at"),
  deliveredAt: timestamp("delivered_at"),
  createdAt: timestamp("created_at").defaultNow(),
});

// Page views for analytics
export const pageViews = pgTable("page_views", {
  id: uuid("id").primaryKey().defaultRandom(),
  path: text("path").notNull(),
  sessionId: text("session_id"),
  userAgent: text("user_agent"),
  referer: text("referer"),
  ip: text("ip"),
  createdAt: timestamp("created_at").defaultNow(),
});

// Email invite status enum
export const emailInviteStatusEnum = pgEnum("email_invite_status", ["pending", "sent", "opened", "clicked", "bounced", "unsubscribed"]);

// Email invites for contributor notifications
export const emailInvites = pgTable("email_invites", {
  id: uuid("id").primaryKey().defaultRandom(),
  projectId: uuid("project_id").references(() => projects.id).notNull(),
  email: text("email").notNull(),
  name: text("name"),
  inviteToken: text("invite_token").unique(),
  status: emailInviteStatusEnum("status").default("pending"),
  sentAt: timestamp("sent_at"),
  openedAt: timestamp("opened_at"),
  clickedAt: timestamp("clicked_at"),
  hasSubmitted: boolean("has_submitted").default(false),
  unsubscribed: boolean("unsubscribed").default(false),
  lastReminderSentAt: timestamp("last_reminder_sent_at"),
  reminder72hSent: boolean("reminder_72h_sent").default(false),
  reminder48hSent: boolean("reminder_48h_sent").default(false),
  reminder24hSent: boolean("reminder_24h_sent").default(false),
  reminder3hSent: boolean("reminder_3h_sent").default(false),
  closingAlertSent: boolean("closing_alert_sent").default(false),
  createdAt: timestamp("created_at").defaultNow(),
});

// Submission notification queue - for daily digest emails
export const submissionNotificationQueue = pgTable("submission_notification_queue", {
  id: uuid("id").primaryKey().defaultRandom(),
  projectId: uuid("project_id").references(() => projects.id).notNull(),
  submissionId: uuid("submission_id").references(() => submissions.id).notNull(),
  contributorName: text("contributor_name").notNull(),
  processedAt: timestamp("processed_at"),
  createdAt: timestamp("created_at").defaultNow(),
});

// Project email settings (draft message, etc.)
export const projectEmailSettings = pgTable("project_email_settings", {
  id: uuid("id").primaryKey().defaultRandom(),
  projectId: uuid("project_id").references(() => projects.id).notNull().unique(),
  inviteSubject: text("invite_subject"),
  inviteBody: text("invite_body"),
  submissionNotifyEnabled: boolean("submission_notify_enabled").default(true),
  reminderEnabled: boolean("reminder_enabled").default(true),
  reminder72hEnabled: boolean("reminder_72h_enabled").default(true),
  reminder48hEnabled: boolean("reminder_48h_enabled").default(true),
  reminder24hEnabled: boolean("reminder_24h_enabled").default(true),
  reminder3hEnabled: boolean("reminder_3h_enabled").default(true),
  reminderOnSubmissionEnabled: boolean("reminder_on_submission_enabled").default(true),
  last72hReminderSentAt: timestamp("last_72h_reminder_sent_at"),
  last48hReminderSentAt: timestamp("last_48h_reminder_sent_at"),
  last24hReminderSentAt: timestamp("last_24h_reminder_sent_at"),
  last3hReminderSentAt: timestamp("last_3h_reminder_sent_at"),
  completionEmailSent: boolean("completion_email_sent").default(false),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Relations
export const organizationsRelations = relations(organizations, ({ one, many }) => ({
  parentOrganization: one(organizations, { fields: [organizations.parentOrganizationId], references: [organizations.id], relationName: "parentChild" }),
  childOrganizations: many(organizations, { relationName: "parentChild" }),
  members: many(organizationMembers),
  projects: many(projects),
}));

export const organizationMembersRelations = relations(organizationMembers, ({ one }) => ({
  organization: one(organizations, { fields: [organizationMembers.organizationId], references: [organizations.id] }),
  profile: one(profiles, { fields: [organizationMembers.profileId], references: [profiles.id] }),
}));

export const projectsRelations = relations(projects, ({ one, many }) => ({
  owner: one(profiles, { fields: [projects.ownerId], references: [profiles.id] }),
  organization: one(organizations, { fields: [projects.organizationId], references: [organizations.id] }),
  invitees: many(invitees),
  submissions: many(submissions),
  tasks: many(adminTasks),
  assets: many(projectAssets),
  token: one(projectTokens, { fields: [projects.id], references: [projectTokens.projectId] }),
  smsGroupMembers: many(smsGroupMembers),
  cardOrders: many(cardOrders),
  emailInvites: many(emailInvites),
  emailSettings: one(projectEmailSettings, { fields: [projects.id], references: [projectEmailSettings.projectId] }),
}));

export const emailInvitesRelations = relations(emailInvites, ({ one }) => ({
  project: one(projects, { fields: [emailInvites.projectId], references: [projects.id] }),
}));

export const projectEmailSettingsRelations = relations(projectEmailSettings, ({ one }) => ({
  project: one(projects, { fields: [projectEmailSettings.projectId], references: [projects.id] }),
}));

export const cardOrdersRelations = relations(cardOrders, ({ one }) => ({
  project: one(projects, { fields: [cardOrders.projectId], references: [projects.id] }),
  profile: one(profiles, { fields: [cardOrders.profileId], references: [profiles.id] }),
}));

export const smsGroupMembersRelations = relations(smsGroupMembers, ({ one, many }) => ({
  project: one(projects, { fields: [smsGroupMembers.projectId], references: [projects.id] }),
  messages: many(smsMessages),
}));

export const smsMessagesRelations = relations(smsMessages, ({ one }) => ({
  project: one(projects, { fields: [smsMessages.projectId], references: [projects.id] }),
  member: one(smsGroupMembers, { fields: [smsMessages.memberId], references: [smsGroupMembers.id] }),
}));

export const submissionsRelations = relations(submissions, ({ one }) => ({
  project: one(projects, { fields: [submissions.projectId], references: [projects.id] }),
  invitee: one(invitees, { fields: [submissions.inviteeId], references: [invitees.id] }),
  question: one(promptQuestions, { fields: [submissions.promptQuestionId], references: [promptQuestions.id] }),
}));

export const projectTokensRelations = relations(projectTokens, ({ one }) => ({
  project: one(projects, { fields: [projectTokens.projectId], references: [projects.id] }),
}));

// Schemas
export const insertProfileSchema = createInsertSchema(profiles).omit({ id: true, createdAt: true });
export const insertProjectSchema = createInsertSchema(projects).omit({ id: true, createdAt: true, status: true });
export const insertInviteeSchema = createInsertSchema(invitees).omit({ id: true, createdAt: true, lastRemindedAt: true, inviteStatus: true });
export const insertSubmissionSchema = createInsertSchema(submissions).omit({ id: true, createdAt: true, status: true, thumbnailUrl: true });
export const insertAdminTaskSchema = createInsertSchema(adminTasks).omit({ id: true, createdAt: true });
export const insertSmsGroupMemberSchema = createInsertSchema(smsGroupMembers).omit({ id: true, createdAt: true, consentStatus: true, hasSubmitted: true, lastMessageAt: true, memberToken: true });
export const insertCampaignSchema = createInsertSchema(campaigns).omit({ id: true, createdAt: true });
export const updateCampaignSchema = insertCampaignSchema.partial().refine(
  (data) => !data.title || data.title.length > 0,
  { message: "Title cannot be empty", path: ["title"] }
);
export const insertReactionVideoSchema = createInsertSchema(reactionVideos).omit({ id: true, createdAt: true });
export const insertDefaultCoverPhotoSchema = createInsertSchema(defaultCoverPhotos).omit({ id: true, createdAt: true, updatedAt: true });
export const insertCardOrderSchema = createInsertSchema(cardOrders).omit({ id: true, createdAt: true, paidAt: true, shippedAt: true, deliveredAt: true, status: true });
export const insertOrganizationSchema = createInsertSchema(organizations).omit({ id: true, createdAt: true, updatedAt: true });
export const insertOrganizationMemberSchema = createInsertSchema(organizationMembers).omit({ id: true, createdAt: true, invitedAt: true, joinedAt: true });
export const insertPageViewSchema = createInsertSchema(pageViews).omit({ id: true, createdAt: true });
export const insertEmailInviteSchema = createInsertSchema(emailInvites).omit({ id: true, createdAt: true, sentAt: true, openedAt: true, clickedAt: true, lastReminderSentAt: true });
export const insertProjectEmailSettingsSchema = createInsertSchema(projectEmailSettings).omit({ id: true, createdAt: true, updatedAt: true });
export const insertSubmissionNotificationQueueSchema = createInsertSchema(submissionNotificationQueue).omit({ id: true, createdAt: true, processedAt: true });

// Types
export type Profile = typeof profiles.$inferSelect;
export type Project = typeof projects.$inferSelect;
export type Invitee = typeof invitees.$inferSelect;
export type Submission = typeof submissions.$inferSelect;
export type AdminTask = typeof adminTasks.$inferSelect;
export type ProjectToken = typeof projectTokens.$inferSelect;
export type PromptQuestion = typeof promptQuestions.$inferSelect;
export type MessageLog = typeof messageLog.$inferSelect;
export type ProjectAsset = typeof projectAssets.$inferSelect;
export type SmsGroupMember = typeof smsGroupMembers.$inferSelect;
export type SmsMessage = typeof smsMessages.$inferSelect;
export type VerificationCode = typeof verificationCodes.$inferSelect;
export type Campaign = typeof campaigns.$inferSelect;
export type ReactionVideo = typeof reactionVideos.$inferSelect;
export type DefaultCoverPhoto = typeof defaultCoverPhotos.$inferSelect;
export type CardOrder = typeof cardOrders.$inferSelect;
export type Organization = typeof organizations.$inferSelect;
export type OrganizationMember = typeof organizationMembers.$inferSelect;
export type PageView = typeof pageViews.$inferSelect;
export type EmailInvite = typeof emailInvites.$inferSelect;
export type ProjectEmailSettings = typeof projectEmailSettings.$inferSelect;
export type SubmissionNotificationQueue = typeof submissionNotificationQueue.$inferSelect;

// Insert Types
export type InsertProfile = z.infer<typeof insertProfileSchema>;
export type InsertProject = z.infer<typeof insertProjectSchema>;
export type InsertInvitee = z.infer<typeof insertInviteeSchema>;
export type InsertSubmission = z.infer<typeof insertSubmissionSchema>;
export type InsertAdminTask = z.infer<typeof insertAdminTaskSchema>;
export type InsertSmsGroupMember = z.infer<typeof insertSmsGroupMemberSchema>;
export type InsertCampaign = z.infer<typeof insertCampaignSchema>;
export type InsertReactionVideo = z.infer<typeof insertReactionVideoSchema>;
export type InsertDefaultCoverPhoto = z.infer<typeof insertDefaultCoverPhotoSchema>;
export type InsertCardOrder = z.infer<typeof insertCardOrderSchema>;
export type InsertOrganization = z.infer<typeof insertOrganizationSchema>;
export type InsertOrganizationMember = z.infer<typeof insertOrganizationMemberSchema>;
export type InsertEmailInvite = z.infer<typeof insertEmailInviteSchema>;
export type InsertProjectEmailSettings = z.infer<typeof insertProjectEmailSettingsSchema>;
export type InsertSubmissionNotificationQueue = z.infer<typeof insertSubmissionNotificationQueueSchema>;

// Re-export chat models
export * from "./models/chat";
