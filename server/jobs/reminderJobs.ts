import { db } from "../db";
import { projects, invitees } from "../../shared/schema";
import { eq, and, sql, lt, gt, isNull } from "drizzle-orm";
import { storage } from "../storage";
import { sendSMS } from "../replit_integrations/twilio/twilioClient";

const REMINDER_COOLDOWN_HOURS = 24;
const MAX_REMINDERS_PER_INVITEE = 3;

export function startReminderJobs() {
  processAutoReminders();
  
  setInterval(processAutoReminders, 4 * 60 * 60 * 1000);
  
  console.log("[Reminders] Started auto-reminder jobs (running every 4 hours)");
}

async function processAutoReminders() {
  try {
    const projectsWithAutoReminders = await db
      .select()
      .from(projects)
      .where(
        and(
          eq(projects.autoRemindersEnabled, true),
          eq(projects.status, "collecting")
        )
      );

    console.log(`[Reminders] Processing ${projectsWithAutoReminders.length} projects with auto-reminders enabled`);

    for (const project of projectsWithAutoReminders) {
      await processProjectReminders(project);
    }
  } catch (error) {
    console.error("[Reminders] Error processing auto-reminders:", error);
  }
}

async function processProjectReminders(project: typeof projects.$inferSelect) {
  try {
    const shareToken = await storage.getProjectToken(project.id);
    if (!shareToken) {
      console.log(`[Reminders] Project ${project.id} has no share token, skipping`);
      return;
    }

    const now = new Date();
    const deadline = project.deliveryDeadline ? new Date(project.deliveryDeadline) : null;
    
    const shouldSendReminder = () => {
      if (!deadline) return false;
      
      const daysUntilDeadline = Math.ceil((deadline.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
      
      if (daysUntilDeadline === 7) return true;
      if (daysUntilDeadline === 3) return true;
      if (daysUntilDeadline === 1) return true;
      
      return false;
    };

    if (!shouldSendReminder()) {
      return;
    }

    const optedInInvitees = await storage.getOptedInInviteesForReminder(project.id);
    
    const cooldownTime = new Date(now.getTime() - REMINDER_COOLDOWN_HOURS * 60 * 60 * 1000);
    const eligibleInvitees = optedInInvitees.filter(inv => {
      if ((inv.reminderCount || 0) >= MAX_REMINDERS_PER_INVITEE) return false;
      if (inv.lastRemindedAt && new Date(inv.lastRemindedAt) > cooldownTime) return false;
      return true;
    });

    if (eligibleInvitees.length === 0) {
      console.log(`[Reminders] No eligible invitees for project ${project.id}`);
      return;
    }

    console.log(`[Reminders] Sending reminders to ${eligibleInvitees.length} invitees for project ${project.id}`);

    const baseUrl = process.env.REPLIT_DEV_DOMAIN 
      ? `https://${process.env.REPLIT_DEV_DOMAIN}` 
      : 'http://localhost:5000';

    const deadline2 = project.deliveryDeadline ? new Date(project.deliveryDeadline) : null;
    const daysUntilDeadline = deadline2 
      ? Math.ceil((deadline2.getTime() - now.getTime()) / (1000 * 60 * 60 * 24))
      : null;

    for (const invitee of eligibleInvitees) {
      if (!invitee.phone) continue;

      let reminderMessage: string;
      const recordLink = `${baseUrl}/contribute/${shareToken}`;

      if (daysUntilDeadline === 1) {
        reminderMessage = `Last chance, ${invitee.name}! Tomorrow is the deadline to record your video for ${project.recipientFullName}. Record now: ${recordLink}\n\nReply STOP to opt out.`;
      } else if (daysUntilDeadline && daysUntilDeadline <= 3) {
        reminderMessage = `Hi ${invitee.name}! Just ${daysUntilDeadline} days left to record your video for ${project.recipientFullName}. Tap here: ${recordLink}\n\nReply STOP to opt out.`;
      } else {
        reminderMessage = `Friendly reminder, ${invitee.name}! Don't forget to record your video for ${project.recipientFullName}. Tap here: ${recordLink}\n\nReply STOP to opt out.`;
      }

      try {
        const result = await sendSMS(invitee.phone, reminderMessage);
        if (result.success) {
          await storage.markInviteeReminded(invitee.id);
          console.log(`[Reminders] Sent reminder to ${invitee.name} (${invitee.phone})`);
        } else {
          console.error(`[Reminders] Failed to send to ${invitee.phone}: ${result.error}`);
        }
      } catch (err) {
        console.error(`[Reminders] SMS error for ${invitee.phone}:`, err);
      }

      await new Promise(resolve => setTimeout(resolve, 500));
    }
  } catch (error) {
    console.error(`[Reminders] Error processing project ${project.id}:`, error);
  }
}

export { processAutoReminders };
