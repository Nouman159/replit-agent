import { db } from "../db";
import { emailInvites, projects, projectEmailSettings } from "../../shared/schema";
import { eq, and, sql } from "drizzle-orm";
import { sendDeadlineReminder, sendClosingAlert } from "../email";

const HOUR_MS = 60 * 60 * 1000;

export function startEmailReminderJobs() {
  checkAndSendReminders();
  
  setInterval(checkAndSendReminders, HOUR_MS);
  
  console.log("[Email Reminders] Started email reminder jobs (running every hour)");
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
      if (settings?.reminderEnabled === false) continue;
      if (!project.deliveryDeadline) continue;
      if (project.compiledVideoUrl) continue;
      
      const deadline = new Date(project.deliveryDeadline);
      const hoursUntilDeadline = (deadline.getTime() - now.getTime()) / HOUR_MS;
      
      const projectToken = await getProjectToken(project.id);
      const contributeUrl = projectToken 
        ? `https://103legacy.com/contribute/${projectToken}`
        : `https://103legacy.com`;
      
      const deadlineFormatted = deadline.toLocaleDateString('en-US', { 
        weekday: 'long', 
        year: 'numeric', 
        month: 'long', 
        day: 'numeric' 
      });
      
      if (hoursUntilDeadline <= 72 && hoursUntilDeadline > 48 && !invite.reminder72hSent) {
        const success = await sendDeadlineReminder({
          toEmail: invite.email,
          toName: invite.name || undefined,
          recipientName: project.recipientFullName,
          hoursRemaining: 72,
          contributeUrl,
          hasAlreadySubmitted: false,
        });
        
        if (success) {
          await db.update(emailInvites)
            .set({ reminder72hSent: true })
            .where(eq(emailInvites.id, invite.id));
          console.log(`[Email Reminders] Sent 72h reminder to ${invite.email}`);
        }
      }
      
      else if (hoursUntilDeadline <= 48 && hoursUntilDeadline > 24 && !invite.reminder48hSent) {
        const success = await sendDeadlineReminder({
          toEmail: invite.email,
          toName: invite.name || undefined,
          recipientName: project.recipientFullName,
          hoursRemaining: 48,
          contributeUrl,
          hasAlreadySubmitted: false,
        });
        
        if (success) {
          await db.update(emailInvites)
            .set({ reminder48hSent: true })
            .where(eq(emailInvites.id, invite.id));
          console.log(`[Email Reminders] Sent 48h reminder to ${invite.email}`);
        }
      }
      
      else if (hoursUntilDeadline <= 24 && hoursUntilDeadline > 1 && !invite.reminder24hSent) {
        const success = await sendDeadlineReminder({
          toEmail: invite.email,
          toName: invite.name || undefined,
          recipientName: project.recipientFullName,
          hoursRemaining: 24,
          contributeUrl,
          hasAlreadySubmitted: false,
        });
        
        if (success) {
          await db.update(emailInvites)
            .set({ reminder24hSent: true })
            .where(eq(emailInvites.id, invite.id));
          console.log(`[Email Reminders] Sent 24h reminder to ${invite.email}`);
        }
      }
      
      else if (hoursUntilDeadline <= 1 && hoursUntilDeadline > 0 && !invite.closingAlertSent) {
        const success = await sendClosingAlert({
          toEmail: invite.email,
          toName: invite.name || undefined,
          recipientName: project.recipientFullName,
          contributeUrl,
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

async function getProjectToken(projectId: string): Promise<string | null> {
  try {
    const { projectTokens } = await import("../../shared/schema");
    const [token] = await db.select().from(projectTokens).where(eq(projectTokens.projectId, projectId));
    return token?.token || null;
  } catch {
    return null;
  }
}

export { checkAndSendReminders };
