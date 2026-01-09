import { pgTable, text, serial, integer, boolean, timestamp, date, pgEnum, uuid } from "drizzle-orm/pg-core";
import { relations } from "drizzle-orm";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

// Enums
export const roleEnum = pgEnum("role", ["owner", "admin", "va"]);
export const projectStatusEnum = pgEnum("project_status", ["collecting", "ready_to_finalize", "compiling", "review_sent", "approved", "shipped", "completed"]);
export const inviteStatusEnum = pgEnum("invite_status", ["invited", "submitted"]);
export const submissionStatusEnum = pgEnum("submission_status", ["received", "approved", "flagged", "needs_conversion"]);
export const channelEnum = pgEnum("channel", ["email", "sms"]);
export const adminTaskTypeEnum = pgEnum("admin_task_type", ["verify_submission", "add_to_final_folder", "request_ready_confirmation", "send_review", "ship"]);
export const adminTaskStatusEnum = pgEnum("admin_task_status", ["open", "in_progress", "done"]);
export const projectAssetTypeEnum = pgEnum("project_asset_type", ["final_folder", "final_video", "review_version"]);

// Tables
export const profiles = pgTable("profiles", {
  id: uuid("id").primaryKey().defaultRandom(),
  fullName: text("full_name"),
  email: text("email").notNull().unique(),
  phone: text("phone"),
  role: roleEnum("role").default("owner"),
  createdAt: timestamp("created_at").defaultNow(),
});

export const projects = pgTable("projects", {
  id: uuid("id").primaryKey().defaultRandom(),
  ownerId: uuid("owner_id").references(() => profiles.id),
  recipientFullName: text("recipient_full_name").notNull(),
  occasionType: text("occasion_type").notNull(),
  occasionDate: date("occasion_date"),
  deliveryDeadline: date("delivery_deadline"),
  status: projectStatusEnum("status").default("collecting"),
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
  inviteStatus: inviteStatusEnum("invite_status").default("invited"),
  lastRemindedAt: timestamp("last_reminded_at"),
  createdAt: timestamp("created_at").defaultNow(),
});

export const promptQuestions = pgTable("prompt_questions", {
  id: uuid("id").primaryKey().defaultRandom(),
  templateKey: text("template_key"),
  questionText: text("question_text").notNull(),
  order: integer("order").notNull(),
});

export const submissions = pgTable("submissions", {
  id: uuid("id").primaryKey().defaultRandom(),
  projectId: uuid("project_id").references(() => projects.id),
  inviteeId: uuid("invitee_id").references(() => invitees.id),
  contributorName: text("contributor_name").notNull(),
  contributorEmail: text("contributor_email"),
  promptQuestionId: uuid("prompt_question_id").references(() => promptQuestions.id),
  videoPath: text("video_path").notNull(),
  videoUrl: text("video_url"),
  thumbnailUrl: text("thumbnail_url"),
  durationSeconds: integer("duration_seconds"),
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

// Relations
export const projectsRelations = relations(projects, ({ one, many }) => ({
  owner: one(profiles, { fields: [projects.ownerId], references: [profiles.id] }),
  invitees: many(invitees),
  submissions: many(submissions),
  tasks: many(adminTasks),
  assets: many(projectAssets),
  token: one(projectTokens, { fields: [projects.id], references: [projectTokens.projectId] }),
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
export const insertSubmissionSchema = createInsertSchema(submissions).omit({ id: true, createdAt: true, status: true, videoUrl: true, thumbnailUrl: true });
export const insertAdminTaskSchema = createInsertSchema(adminTasks).omit({ id: true, createdAt: true });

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

// Insert Types
export type InsertProfile = z.infer<typeof insertProfileSchema>;
export type InsertProject = z.infer<typeof insertProjectSchema>;
export type InsertInvitee = z.infer<typeof insertInviteeSchema>;
export type InsertSubmission = z.infer<typeof insertSubmissionSchema>;
export type InsertAdminTask = z.infer<typeof insertAdminTaskSchema>;
