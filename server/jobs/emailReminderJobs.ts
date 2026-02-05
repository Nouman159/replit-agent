import { db } from "../db";
import { emailInvites, projects, projectEmailSettings, submissions, profiles, submissionNotificationQueue, projectTokens } from "../../shared/schema";
import { eq, and, sql, inArray } from "drizzle-orm";
import { sendDeadlineReminder, sendClosingAlert, sendPostDeadlineReminder, sendSubmissionDigest } from "../email";

const HOUR_MS = 60 * 60 * 1000;

// Get the app base URL - prefers PUBLIC_BASE_URL, falls back to APP_URL, then default
function getBaseUrl(): string {
  if (process.env.PUBLIC_BASE_URL) {
    return process.env.PUBLIC_BASE_URL.replace(/\/$/, '');
  }
  if (process.env.APP_URL) {
    return process.env.APP_URL.replace(/\/$/, '');
  }
  return 'https://103legacy.com';
}

const DAY_MS = 24 * 60 * 60 * 1000;

// Concurrency guard for daily digest job
let isDigestJobRunning = false;

export function startEmailReminderJobs() {
  checkAndSendReminders();
  checkAndSendPostDeadlineReminders();
  sendDailySubmissionDigests();
  
  setInterval(checkAndSendReminders, HOUR_MS);
  setInterval(checkAndSendPostDeadlineReminders, HOUR_MS);
  setInterval(sendDailySubmissionDigests, DAY_MS);
  
  console.log("[Email Reminders] Started email reminder jobs (running every hour, digest daily)");
}

async function getSubmittedContributors(projectId: string): Promise<string[]> {
  try {
    const submissionsList = await db.select({ contributorName: submissions.contributorName })
      .from(submissions)
      .where(eq(submissions.projectId, projectId));
    return submissionsList.map(s => s.contributorName);
  } catch {
    return [];
  }
}

async function checkAndSendReminders() {
  const now = new Date();
  const nowStr = now.toISOString();
  
  try {
    const upcomingDeadlines = await db.select({
      invite: emailInvites,
      project: projects,
      settings: projectEmailSettings,
    })
      .from(emailInvites)
      .innerJoin(projects, eq(emailInvites.projectId, projects.id))
      .leftJoin(projectEmailSettings, eq(emailInvites.projectId, projectEmailSettings.projectId))
      .where(and(
        eq(emailInvites.hasSubmitted, false),
        eq(emailInvites.unsubscribed, false),
        sql`${projects.deliveryDeadline} IS NOT NULL`,
        sql`${projects.deliveryDeadline}::timestamp > ${nowStr}::timestamp`,
        sql`${projects.compiledVideoUrl} IS NULL`
      ));
    
    for (const { invite, project, settings } of upcomingDeadlines) {
      // Check master reminder toggle
      if (settings?.reminderEnabled === false) continue;
      if (!project.deliveryDeadline) continue;
      if (project.compiledVideoUrl) continue;
      
      const deadline = new Date(project.deliveryDeadline);
      const hoursUntilDeadline = (deadline.getTime() - now.getTime()) / HOUR_MS;
      
      const projectToken = await getProjectToken(project.id);
      const baseUrl = getBaseUrl();
      const contributeUrl = projectToken 
        ? `${baseUrl}/c/${projectToken}`
        : baseUrl;
      
      const deadlineFormatted = deadline.toLocaleDateString('en-US', { 
        weekday: 'long', 
        year: 'numeric', 
        month: 'long', 
        day: 'numeric' 
      });
      
      // Get submitted contributors for this project
      const submittedContributors = await getSubmittedContributors(project.id);
      
      // Use invite token in URL instead of email for privacy/spam reasons
      const inviteContributeUrl = invite.inviteToken 
        ? `${contributeUrl}?inv=${invite.inviteToken}`
        : contributeUrl;
      
      // Check 72h reminder (check individual toggle, default true)
      if (hoursUntilDeadline <= 72 && hoursUntilDeadline > 48 && !invite.reminder72hSent) {
        const is72hEnabled = settings?.reminder72hEnabled !== false; // default true
        if (is72hEnabled) {
          const success = await sendDeadlineReminder({
            toEmail: invite.email,
            toName: invite.name || undefined,
            recipientName: project.recipientFullName,
            hoursRemaining: 72,
            contributeUrl: inviteContributeUrl,
            hasAlreadySubmitted: false,
            deadline: deadlineFormatted,
            submittedContributors,
          });
          
          if (success) {
            await db.update(emailInvites)
              .set({ reminder72hSent: true })
              .where(eq(emailInvites.id, invite.id));
            console.log(`[Email Reminders] Sent 72h reminder to ${invite.email}`);
          }
        }
      }
      
      // Check 48h reminder
      else if (hoursUntilDeadline <= 48 && hoursUntilDeadline > 24 && !invite.reminder48hSent) {
        const is48hEnabled = settings?.reminder48hEnabled !== false; // default true
        if (is48hEnabled) {
          const success = await sendDeadlineReminder({
            toEmail: invite.email,
            toName: invite.name || undefined,
            recipientName: project.recipientFullName,
            hoursRemaining: 48,
            contributeUrl: inviteContributeUrl,
            hasAlreadySubmitted: false,
            deadline: deadlineFormatted,
            submittedContributors,
          });
          
          if (success) {
            await db.update(emailInvites)
              .set({ reminder48hSent: true })
              .where(eq(emailInvites.id, invite.id));
            console.log(`[Email Reminders] Sent 48h reminder to ${invite.email}`);
          }
        }
      }
      
      // Check 24h reminder
      else if (hoursUntilDeadline <= 24 && hoursUntilDeadline > 3 && !invite.reminder24hSent) {
        const is24hEnabled = settings?.reminder24hEnabled !== false; // default true
        if (is24hEnabled) {
          const success = await sendDeadlineReminder({
            toEmail: invite.email,
            toName: invite.name || undefined,
            recipientName: project.recipientFullName,
            hoursRemaining: 24,
            contributeUrl: inviteContributeUrl,
            hasAlreadySubmitted: false,
            deadline: deadlineFormatted,
            submittedContributors,
          });
          
          if (success) {
            await db.update(emailInvites)
              .set({ reminder24hSent: true })
              .where(eq(emailInvites.id, invite.id));
            console.log(`[Email Reminders] Sent 24h reminder to ${invite.email}`);
          }
        }
      }
      
      // Check 3h reminder
      else if (hoursUntilDeadline <= 3 && hoursUntilDeadline > 1 && !invite.reminder3hSent) {
        const is3hEnabled = settings?.reminder3hEnabled !== false; // default true
        if (is3hEnabled) {
          const success = await sendDeadlineReminder({
            toEmail: invite.email,
            toName: invite.name || undefined,
            recipientName: project.recipientFullName,
            hoursRemaining: 3,
            contributeUrl: inviteContributeUrl,
            hasAlreadySubmitted: false,
            deadline: deadlineFormatted,
            submittedContributors,
          });
          
          if (success) {
            await db.update(emailInvites)
              .set({ reminder3hSent: true })
              .where(eq(emailInvites.id, invite.id));
            console.log(`[Email Reminders] Sent 3h reminder to ${invite.email}`);
          }
        }
      }
      
      // Closing alert (last hour)
      else if (hoursUntilDeadline <= 1 && hoursUntilDeadline > 0 && !invite.closingAlertSent) {
        const success = await sendClosingAlert({
          toEmail: invite.email,
          toName: invite.name || undefined,
          recipientName: project.recipientFullName,
          contributeUrl: inviteContributeUrl,
          hasAlreadySubmitted: false,
        });
        
        if (success) {
          await db.update(emailInvites)
            .set({ closingAlertSent: true })
            .where(eq(emailInvites.id, invite.id));
          console.log(`[Email Reminders] Sent closing alert to ${invite.email}`);
        }
      }
    }
  } catch (error) {
    console.error("[Email Reminders] Error checking reminders:", error);
  }
}

async function checkAndSendPostDeadlineReminders() {
  const now = new Date();
  const nowStr = now.toISOString();
  
  try {
    // Find projects where deadline has passed, not yet compiled, and reminder not sent
    const pastDeadlineProjects = await db.select({
      project: projects,
      owner: profiles,
    })
      .from(projects)
      .leftJoin(profiles, eq(projects.ownerId, profiles.id))
      .where(and(
        sql`${projects.deliveryDeadline} IS NOT NULL`,
        sql`${projects.deliveryDeadline}::timestamp < ${nowStr}::timestamp`,
        sql`${projects.compiledVideoUrl} IS NULL`,
        sql`(${projects.postDeadlineReminderSent} IS NULL OR ${projects.postDeadlineReminderSent} = false)`
      ));
    
    const baseUrl = getBaseUrl();
    
    for (const { project, owner } of pastDeadlineProjects) {
      if (!owner || !owner.email) {
        console.log(`[Email Reminders] Skipping post-deadline reminder for project ${project.id} - no owner email`);
        continue;
      }
      
      // Count submissions for this project
      const submissionsList = await db.select()
        .from(submissions)
        .where(eq(submissions.projectId, project.id));
      const submissionCount = submissionsList.length;
      
      // Only send if there are actually submissions to compile
      if (submissionCount === 0) {
        console.log(`[Email Reminders] Skipping post-deadline reminder for project ${project.id} - no submissions`);
        continue;
      }
      
      const projectUrl = `${baseUrl}/project/${project.id}`;
      
      try {
        const success = await sendPostDeadlineReminder({
          toEmail: owner.email,
          toName: owner.fullName || undefined,
          recipientName: project.recipientFullName,
          submissionCount,
          projectUrl,
          deadline: project.deliveryDeadline!,
        });
        
        if (success) {
          // Mark reminder as sent
          await db.update(projects)
            .set({ postDeadlineReminderSent: true })
            .where(eq(projects.id, project.id));
          console.log(`[Email Reminders] Sent post-deadline reminder for project ${project.id} to ${owner.email}`);
        }
      } catch (err) {
        console.error(`[Email Reminders] Failed to send post-deadline reminder for project ${project.id}:`, err);
      }
    }
  } catch (error) {
    console.error("[Email Reminders] Error checking post-deadline reminders:", error);
  }
}

async function getProjectToken(projectId: string): Promise<string | null> {
  try {
    const { projectTokens } = await import("../../shared/schema");
    const [token] = await db.select().from(projectTokens).where(eq(projectTokens.projectId, projectId));
    return token?.token || null;
  } catch {
    return null;
  }
}

// Send daily digest of new submissions to pending contributors
async function sendDailySubmissionDigests() {
  // Concurrency guard - prevent overlapping job runs
  if (isDigestJobRunning) {
    console.log("[Email Digests] Job already running, skipping");
    return;
  }
  isDigestJobRunning = true;
  
  try {
    // Get all unprocessed notifications grouped by project
    const notifications = await db.select()
      .from(submissionNotificationQueue)
      .where(sql`${submissionNotificationQueue.processedAt} IS NULL`)
      .orderBy(submissionNotificationQueue.createdAt);
    
    if (notifications.length === 0) {
      console.log("[Email Digests] No pending submission notifications to process");
      isDigestJobRunning = false;
      return;
    }
    
    // Group by project, tracking notification IDs to avoid race conditions
    const grouped = notifications.reduce((acc, n) => {
      if (!acc[n.projectId]) {
        acc[n.projectId] = { notificationIds: [], contributorNames: new Set<string>() };
      }
      acc[n.projectId].notificationIds.push(n.id);
      acc[n.projectId].contributorNames.add(n.contributorName);
      return acc;
    }, {} as Record<string, { notificationIds: string[]; contributorNames: Set<string> }>);
    
    console.log(`[Email Digests] Processing ${notifications.length} notifications for ${Object.keys(grouped).length} projects`);
    
    for (const [projectId, { notificationIds, contributorNames }] of Object.entries(grouped)) {
      const uniqueContributorNames = Array.from(contributorNames);
      try {
        // Get project details
        const [project] = await db.select()
          .from(projects)
          .where(eq(projects.id, projectId));
        
        if (!project || project.compiledVideoUrl) {
          // Project deleted or already compiled, mark specific IDs as processed using inArray
          await db.update(submissionNotificationQueue)
            .set({ processedAt: new Date() })
            .where(inArray(submissionNotificationQueue.id, notificationIds));
          continue;
        }
        
        // Check if submission notifications are enabled
        const [settings] = await db.select()
          .from(projectEmailSettings)
          .where(eq(projectEmailSettings.projectId, projectId));
        
        if (settings?.reminderEnabled === false || settings?.reminderOnSubmissionEnabled === false) {
          // Notifications disabled, mark specific IDs as processed using inArray
          await db.update(submissionNotificationQueue)
            .set({ processedAt: new Date() })
            .where(inArray(submissionNotificationQueue.id, notificationIds));
          continue;
        }
        
        // Get project token for contribute URL
        const projectToken = await getProjectToken(projectId);
        const baseUrl = getBaseUrl();
        const contributeUrl = projectToken 
          ? `${baseUrl}/c/${projectToken}`
          : baseUrl;
        
        // Get deadline formatted
        let deadlineFormatted: string | undefined;
        if (project.deliveryDeadline) {
          const deadline = new Date(project.deliveryDeadline);
          deadlineFormatted = deadline.toLocaleDateString('en-US', { 
            weekday: 'long', 
            year: 'numeric', 
            month: 'long', 
            day: 'numeric' 
          });
        }
        
        // Get total submission count
        const submissionsList = await db.select({ id: submissions.id })
          .from(submissions)
          .where(eq(submissions.projectId, projectId));
        const totalSubmissions = submissionsList.length;
        
        // Get all pending (not submitted, not unsubscribed) email invites
        const pendingInvites = await db.select()
          .from(emailInvites)
          .where(and(
            eq(emailInvites.projectId, projectId),
            eq(emailInvites.hasSubmitted, false),
            eq(emailInvites.unsubscribed, false)
          ));
        
        for (const invite of pendingInvites) {
          try {
            const inviteContributeUrl = invite.inviteToken 
              ? `${contributeUrl}?inv=${invite.inviteToken}`
              : contributeUrl;
            
            await sendSubmissionDigest({
              toEmail: invite.email,
              toName: invite.name || undefined,
              recipientName: project.recipientFullName,
              newContributorNames: uniqueContributorNames,
              contributeUrl: inviteContributeUrl,
              deadline: deadlineFormatted,
              totalSubmissions,
            });
            console.log(`[Email Digests] Sent digest to ${invite.email} (${uniqueContributorNames.length} new submissions)`);
          } catch (err) {
            console.error(`[Email Digests] Failed to send digest to ${invite.email}:`, err);
          }
        }
        
        // Mark only the specific notification IDs as processed to avoid race conditions using inArray
        await db.update(submissionNotificationQueue)
          .set({ processedAt: new Date() })
          .where(inArray(submissionNotificationQueue.id, notificationIds));
        
        console.log(`[Email Digests] Marked ${notificationIds.length} notifications as processed for project ${projectId}`);
      } catch (err) {
        console.error(`[Email Digests] Error processing project ${projectId}:`, err);
      }
    }
  } catch (error) {
    console.error("[Email Digests] Error sending daily digests:", error);
  } finally {
    // Always release the concurrency guard
    isDigestJobRunning = false;
  }
}

// Send submission notification reminders to pending contributors (DEPRECATED - now queued for daily digest)
export async function sendSubmissionNotificationReminders(projectId: string, newContributorName: string) {
  try {
    // Check if submission notifications are enabled for this project
    const [settings] = await db.select()
      .from(projectEmailSettings)
      .where(eq(projectEmailSettings.projectId, projectId));
    
    // Check master reminder toggle and individual on-submission toggle (both default to true)
    if (settings?.reminderEnabled === false) return;
    if (settings?.reminderOnSubmissionEnabled === false) return;
    
    // Get project details
    const [project] = await db.select()
      .from(projects)
      .where(eq(projects.id, projectId));
    
    if (!project || project.compiledVideoUrl) return; // Don't send if already compiled
    
    // Get project token for contribute URL
    const projectToken = await getProjectToken(projectId);
    const baseUrl = getBaseUrl();
    const contributeUrl = projectToken 
      ? `${baseUrl}/c/${projectToken}`
      : baseUrl;
    
    // Get deadline formatted
    let deadlineFormatted: string | undefined;
    if (project.deliveryDeadline) {
      const deadline = new Date(project.deliveryDeadline);
      deadlineFormatted = deadline.toLocaleDateString('en-US', { 
        weekday: 'long', 
        year: 'numeric', 
        month: 'long', 
        day: 'numeric' 
      });
    }
    
    // Get submitted contributors
    const submittedContributors = await getSubmittedContributors(projectId);
    
    // Get all pending (not submitted, not unsubscribed) email invites
    const pendingInvites = await db.select()
      .from(emailInvites)
      .where(and(
        eq(emailInvites.projectId, projectId),
        eq(emailInvites.hasSubmitted, false),
        eq(emailInvites.unsubscribed, false)
      ));
    
    // Import the email function dynamically to avoid circular imports
    const { sendSubmissionNotificationReminder } = await import("../email");
    
    for (const invite of pendingInvites) {
      try {
        // Use invite token in URL instead of email for privacy/spam reasons
        const inviteContributeUrl = invite.inviteToken 
          ? `${contributeUrl}?inv=${invite.inviteToken}`
          : contributeUrl;
        
        await sendSubmissionNotificationReminder({
          toEmail: invite.email,
          toName: invite.name || undefined,
          recipientName: project.recipientFullName,
          newContributorName,
          contributeUrl: inviteContributeUrl,
          deadline: deadlineFormatted,
          submittedContributors,
        });
        console.log(`[Email Reminders] Sent submission notification to ${invite.email}`);
      } catch (err) {
        console.error(`[Email Reminders] Failed to send notification to ${invite.email}:`, err);
      }
    }
  } catch (error) {
    console.error("[Email Reminders] Error sending submission notifications:", error);
  }
}

export { checkAndSendReminders };
