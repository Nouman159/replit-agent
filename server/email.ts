// Resend email integration for admin notifications
import { Resend } from 'resend';

let connectionSettings: any;

async function getCredentials() {
  const hostname = process.env.REPLIT_CONNECTORS_HOSTNAME;
  const xReplitToken = process.env.REPL_IDENTITY 
    ? 'repl ' + process.env.REPL_IDENTITY 
    : process.env.WEB_REPL_RENEWAL 
    ? 'depl ' + process.env.WEB_REPL_RENEWAL 
    : null;

  if (!xReplitToken) {
    throw new Error('X_REPLIT_TOKEN not found for repl/depl');
  }

  connectionSettings = await fetch(
    'https://' + hostname + '/api/v2/connection?include_secrets=true&connector_names=resend',
    {
      headers: {
        'Accept': 'application/json',
        'X_REPLIT_TOKEN': xReplitToken
      }
    }
  ).then(res => res.json()).then(data => data.items?.[0]);

  if (!connectionSettings || (!connectionSettings.settings.api_key)) {
    throw new Error('Resend not connected');
  }
  return { apiKey: connectionSettings.settings.api_key, fromEmail: connectionSettings.settings.from_email };
}

export async function getUncachableResendClient() {
  const { apiKey, fromEmail } = await getCredentials();
  return {
    client: new Resend(apiKey),
    fromEmail
  };
}

const ADMIN_EMAIL = "victor.ciardelli@yahoo.com";

export async function sendAdminNotification(subject: string, htmlContent: string) {
  try {
    const { client, fromEmail } = await getUncachableResendClient();
    
    await client.emails.send({
      from: fromEmail,
      to: ADMIN_EMAIL,
      subject,
      html: htmlContent
    });
    
    console.log(`Admin notification sent: ${subject}`);
  } catch (error) {
    console.error('Failed to send admin notification:', error);
  }
}

export async function notifyNewProject(project: {
  id: string;
  recipientFullName: string;
  occasionType: string;
  ownerEmail?: string;
}) {
  const subject = `New Project Created: ${project.recipientFullName} (${project.occasionType})`;
  const html = `
    <h2>New Project Created</h2>
    <p><strong>Recipient:</strong> ${project.recipientFullName}</p>
    <p><strong>Occasion:</strong> ${project.occasionType}</p>
    <p><strong>Owner Email:</strong> ${project.ownerEmail || 'Guest'}</p>
    <p><strong>Project ID:</strong> ${project.id}</p>
    <p><a href="https://103legacy.com/admin">View in Admin Dashboard</a></p>
  `;
  
  await sendAdminNotification(subject, html);
}

export async function notifyNewPayment(payment: {
  projectId: string;
  recipientFullName: string;
  amount: number;
  tier: string;
  ownerEmail?: string;
}) {
  const subject = `New Payment: $${(payment.amount / 100).toFixed(2)} for ${payment.recipientFullName}`;
  const html = `
    <h2>New Payment Received</h2>
    <p><strong>Recipient:</strong> ${payment.recipientFullName}</p>
    <p><strong>Amount:</strong> $${(payment.amount / 100).toFixed(2)}</p>
    <p><strong>Tier:</strong> ${payment.tier}</p>
    <p><strong>Owner Email:</strong> ${payment.ownerEmail || 'Unknown'}</p>
    <p><strong>Project ID:</strong> ${payment.projectId}</p>
    <p><a href="https://103legacy.com/admin">View in Admin Dashboard</a></p>
  `;
  
  await sendAdminNotification(subject, html);
}

export async function sendOrganizationInvite(invite: {
  toEmail: string;
  organizationName: string;
  role: string;
  invitedByName?: string;
}) {
  try {
    const { client, fromEmail } = await getUncachableResendClient();
    
    const roleDescription = invite.role === 'admin' ? 'an administrator' : 'a member';
    
    const signupUrl = `https://103legacy.com/email-signup?email=${encodeURIComponent(invite.toEmail)}`;
    
    await client.emails.send({
      from: fromEmail || '103Legacy <noreply@103legacy.com>',
      to: invite.toEmail,
      subject: `You've been invited to join ${invite.organizationName} on 103Legacy`,
      html: `
        <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
          <h2 style="color: #1a1a1a; margin-bottom: 20px;">You're Invited!</h2>
          <p style="color: #4a4a4a; font-size: 16px; line-height: 1.6;">
            ${invite.invitedByName ? `${invite.invitedByName} has` : 'You have been'} invited you to join <strong>${invite.organizationName}</strong> as ${roleDescription} on 103Legacy.
          </p>
          <p style="color: #4a4a4a; font-size: 16px; line-height: 1.6;">
            103Legacy lets you collect heartfelt video messages from friends and family for special occasions. As ${roleDescription}, you'll be able to ${invite.role === 'admin' ? 'manage projects, team members, and organization settings' : 'create and manage video gift projects for your organization'}.
          </p>
          <div style="margin: 30px 0;">
            <a href="${signupUrl}" style="background-color: #C9A36A; color: white; padding: 12px 24px; text-decoration: none; border-radius: 6px; font-weight: 500;">
              Create Account & Join
            </a>
          </div>
          <p style="color: #6b7280; font-size: 14px;">
            Click the button above to create your account using this email address (${invite.toEmail}) and automatically join ${invite.organizationName}.
          </p>
          <p style="color: #6b7280; font-size: 14px; margin-top: 10px;">
            Already have an account? <a href="${signupUrl}" style="color: #C9A36A;">Sign in here</a> to access your organization.
          </p>
        </div>
      `
    });
    
    console.log(`Organization invite email sent to: ${invite.toEmail}`);
    return true;
  } catch (error) {
    console.error('Failed to send organization invite email:', error);
    return false;
  }
}

// Base email template wrapper
function wrapEmailTemplate(content: string) {
  return `
    <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; background-color: #ffffff;">
      <div style="text-align: center; margin-bottom: 30px;">
        <img src="https://103legacy.com/logo.png" alt="103Legacy" style="height: 40px;" onerror="this.style.display='none'"/>
      </div>
      ${content}
      <div style="margin-top: 40px; padding-top: 20px; border-top: 1px solid #e5e7eb; text-align: center;">
        <p style="color: #9ca3af; font-size: 12px; margin: 0;">
          103Legacy - Collect heartfelt video messages for special occasions
        </p>
        <p style="color: #9ca3af; font-size: 12px; margin-top: 8px;">
          <a href="{{unsubscribeUrl}}" style="color: #9ca3af; text-decoration: underline;">Unsubscribe</a> from these emails
        </p>
      </div>
    </div>
  `;
}

// Send contributor invite email
export async function sendContributorInvite(params: {
  toEmail: string;
  toName?: string;
  recipientName: string;
  occasionType: string;
  message: string;
  contributeUrl: string;
  deadline?: string;
  senderName?: string;
}) {
  try {
    const { client, fromEmail } = await getUncachableResendClient();
    
    const deadlineText = params.deadline 
      ? `<p style="color: #4a4a4a; font-size: 16px; line-height: 1.6;"><strong>Deadline:</strong> ${params.deadline}</p>` 
      : '';
    
    const greeting = params.toName ? `Hi ${params.toName}!` : 'Hi there!';
    const fromText = params.senderName ? ` from ${params.senderName}` : '';
    
    const content = `
      <h2 style="color: #1a1a1a; margin-bottom: 20px;">${greeting}</h2>
      <p style="color: #4a4a4a; font-size: 16px; line-height: 1.6;">
        You're invited to record a video message for <strong>${params.recipientName}</strong>${fromText}!
      </p>
      <div style="background-color: #f9fafb; border-radius: 8px; padding: 20px; margin: 20px 0;">
        <p style="color: #1a1a1a; font-size: 16px; line-height: 1.6; margin: 0; white-space: pre-wrap;">${params.message}</p>
      </div>
      <p style="color: #4a4a4a; font-size: 16px; line-height: 1.6;">
        <strong>Occasion:</strong> ${params.occasionType}
      </p>
      ${deadlineText}
      <div style="margin: 30px 0; text-align: center;">
        <a href="${params.contributeUrl}" style="background-color: #C9A36A; color: white; padding: 14px 28px; text-decoration: none; border-radius: 8px; font-weight: 600; display: inline-block;">
          Record Your Message
        </a>
      </div>
      <p style="color: #6b7280; font-size: 14px; text-align: center;">
        It only takes a minute and will mean so much to ${params.recipientName}!
      </p>
    `;
    
    const result = await client.emails.send({
      from: fromEmail,
      to: params.toEmail,
      subject: `You're invited to record a video for ${params.recipientName}!`,
      html: wrapEmailTemplate(content).replace('{{unsubscribeUrl}}', `${params.contributeUrl}?unsubscribe=true`)
    });
    
    console.log(`[Email] Invite to ${params.toEmail} - Resend response:`, JSON.stringify(result));
    
    // Check if Resend returned an error
    if (result.error) {
      console.error('[Email] Resend error for', params.toEmail, ':', result.error.message);
      return false;
    }
    
    return true;
  } catch (error: any) {
    console.error('[Email] Failed to send invite to', params.toEmail, '- Error:', error?.message || error);
    return false;
  }
}

// Send submission notification to all contributors
export async function sendSubmissionNotification(params: {
  toEmail: string;
  toName?: string;
  recipientName: string;
  contributorName: string;
  totalSubmissions: number;
  contributeUrl: string;
  hasAlreadySubmitted: boolean;
}) {
  try {
    const { client, fromEmail } = await getUncachableResendClient();
    
    const greeting = params.toName ? `Hi ${params.toName}!` : 'Hi there!';
    const actionText = params.hasAlreadySubmitted 
      ? `<p style="color: #6b7280; font-size: 14px; text-align: center;">You've already submitted your video - thanks!</p>`
      : `<div style="margin: 30px 0; text-align: center;">
          <a href="${params.contributeUrl}" style="background-color: #C9A36A; color: white; padding: 14px 28px; text-decoration: none; border-radius: 8px; font-weight: 600; display: inline-block;">
            Add Your Message Too
          </a>
        </div>`;
    
    const content = `
      <h2 style="color: #1a1a1a; margin-bottom: 20px;">${greeting}</h2>
      <p style="color: #4a4a4a; font-size: 16px; line-height: 1.6;">
        Great news! <strong>${params.contributorName}</strong> just submitted a video message for ${params.recipientName}'s video gift!
      </p>
      <div style="background-color: #f0fdf4; border-radius: 8px; padding: 20px; margin: 20px 0; text-align: center;">
        <p style="color: #166534; font-size: 24px; font-weight: bold; margin: 0;">${params.totalSubmissions}</p>
        <p style="color: #166534; font-size: 14px; margin: 5px 0 0 0;">video${params.totalSubmissions !== 1 ? 's' : ''} collected so far</p>
      </div>
      ${actionText}
    `;
    
    await client.emails.send({
      from: fromEmail,
      to: params.toEmail,
      subject: `${params.contributorName} just added a video for ${params.recipientName}!`,
      html: wrapEmailTemplate(content).replace('{{unsubscribeUrl}}', `${params.contributeUrl}?unsubscribe=true`)
    });
    
    console.log(`Submission notification sent to: ${params.toEmail}`);
    return true;
  } catch (error) {
    console.error('Failed to send submission notification:', error);
    return false;
  }
}

// Send deadline reminder email
export async function sendDeadlineReminder(params: {
  toEmail: string;
  toName?: string;
  recipientName: string;
  hoursRemaining: number;
  contributeUrl: string;
  hasAlreadySubmitted: boolean;
  deadline?: string;
  submittedContributors?: string[];
}) {
  try {
    const { client, fromEmail } = await getUncachableResendClient();
    
    if (params.hasAlreadySubmitted) {
      console.log(`Skipping reminder for ${params.toEmail} - already submitted`);
      return true;
    }
    
    const greeting = params.toName ? `Hi ${params.toName}!` : 'Hi there!';
    const urgencyColor = params.hoursRemaining <= 3 ? '#dc2626' : params.hoursRemaining <= 24 ? '#dc2626' : params.hoursRemaining <= 48 ? '#ea580c' : '#C9A36A';
    const timeText = params.hoursRemaining <= 3 
      ? 'just 3 hours'
      : params.hoursRemaining <= 24 
        ? 'less than 24 hours' 
        : params.hoursRemaining <= 48 
          ? 'about 48 hours' 
          : 'about 72 hours';
    
    let contributorListHtml = '';
    if (params.submittedContributors && params.submittedContributors.length > 0) {
      const names = params.submittedContributors.slice(0, 5);
      const remaining = params.submittedContributors.length - 5;
      contributorListHtml = `
        <div style="background-color: #f0fdf4; border-radius: 8px; padding: 15px 20px; margin: 20px 0;">
          <p style="color: #166534; font-size: 14px; font-weight: 600; margin: 0 0 10px 0;">
            Already submitted (${params.submittedContributors.length}):
          </p>
          <p style="color: #15803d; font-size: 14px; margin: 0;">
            ${names.join(', ')}${remaining > 0 ? ` and ${remaining} more` : ''}
          </p>
        </div>
      `;
    }
    
    let deadlineHtml = '';
    if (params.deadline) {
      deadlineHtml = `
        <p style="color: #6b7280; font-size: 14px; margin-top: 20px;">
          <strong>Deadline:</strong> ${params.deadline}
        </p>
      `;
    }
    
    const content = `
      <h2 style="color: #1a1a1a; margin-bottom: 20px;">${greeting}</h2>
      <div style="background-color: ${urgencyColor}15; border-left: 4px solid ${urgencyColor}; padding: 15px 20px; margin: 20px 0;">
        <p style="color: ${urgencyColor}; font-size: 16px; font-weight: 600; margin: 0;">
          Only ${timeText} left to record your video for ${params.recipientName}!
        </p>
      </div>
      <p style="color: #4a4a4a; font-size: 16px; line-height: 1.6;">
        Don't miss your chance to be part of this special video gift. It only takes a minute to record your message!
      </p>
      ${contributorListHtml}
      ${deadlineHtml}
      <div style="margin: 30px 0; text-align: center;">
        <a href="${params.contributeUrl}" style="background-color: ${urgencyColor}; color: white; padding: 14px 28px; text-decoration: none; border-radius: 8px; font-weight: 600; display: inline-block;">
          Record Now
        </a>
      </div>
    `;
    
    const result = await client.emails.send({
      from: fromEmail,
      to: params.toEmail,
      subject: `Reminder: ${timeText} left to record for ${params.recipientName}`,
      html: wrapEmailTemplate(content).replace('{{unsubscribeUrl}}', `${params.contributeUrl}?unsubscribe=true`)
    });
    
    console.log(`[Email] Deadline reminder to ${params.toEmail} - Resend response:`, JSON.stringify(result));
    
    if (result.error) {
      console.error('[Email] Resend error for deadline reminder to', params.toEmail, ':', result.error.message);
      return false;
    }
    
    return true;
  } catch (error) {
    console.error('Failed to send deadline reminder:', error);
    return false;
  }
}

// Send submission notification reminder to pending contributors
export async function sendSubmissionNotificationReminder(params: {
  toEmail: string;
  toName?: string;
  recipientName: string;
  newContributorName: string;
  contributeUrl: string;
  deadline?: string;
  submittedContributors: string[];
}) {
  try {
    const { client, fromEmail } = await getUncachableResendClient();
    
    const greeting = params.toName ? `Hi ${params.toName}!` : 'Hi there!';
    
    const names = params.submittedContributors.slice(0, 5);
    const remaining = params.submittedContributors.length - 5;
    const contributorListHtml = `
      <div style="background-color: #f0fdf4; border-radius: 8px; padding: 15px 20px; margin: 20px 0;">
        <p style="color: #166534; font-size: 14px; font-weight: 600; margin: 0 0 10px 0;">
          Who's already submitted (${params.submittedContributors.length}):
        </p>
        <p style="color: #15803d; font-size: 14px; margin: 0;">
          ${names.join(', ')}${remaining > 0 ? ` and ${remaining} more` : ''}
        </p>
      </div>
    `;
    
    let deadlineHtml = '';
    if (params.deadline) {
      deadlineHtml = `
        <p style="color: #6b7280; font-size: 14px; margin-top: 20px;">
          <strong>Deadline:</strong> ${params.deadline}
        </p>
      `;
    }
    
    const content = `
      <h2 style="color: #1a1a1a; margin-bottom: 20px;">${greeting}</h2>
      <div style="background-color: #f0f9ff; border-left: 4px solid #0284c7; padding: 15px 20px; margin: 20px 0;">
        <p style="color: #0369a1; font-size: 16px; font-weight: 600; margin: 0;">
          ${params.newContributorName} just recorded a message for ${params.recipientName}!
        </p>
      </div>
      <p style="color: #4a4a4a; font-size: 16px; line-height: 1.6;">
        Don't miss out on this group gift! Add your message while there's still time.
      </p>
      ${contributorListHtml}
      ${deadlineHtml}
      <div style="margin: 30px 0; text-align: center;">
        <a href="${params.contributeUrl}" style="background-color: #C9A36A; color: white; padding: 14px 28px; text-decoration: none; border-radius: 8px; font-weight: 600; display: inline-block;">
          Record Your Message
        </a>
      </div>
    `;
    
    const result = await client.emails.send({
      from: fromEmail,
      to: params.toEmail,
      subject: `${params.newContributorName} added a message for ${params.recipientName} - add yours!`,
      html: wrapEmailTemplate(content).replace('{{unsubscribeUrl}}', `${params.contributeUrl}?unsubscribe=true`)
    });
    
    console.log(`[Email] Submission reminder to ${params.toEmail} - Resend response:`, JSON.stringify(result));
    
    if (result.error) {
      console.error('[Email] Resend error for submission reminder to', params.toEmail, ':', result.error.message);
      return false;
    }
    
    return true;
  } catch (error) {
    console.error('Failed to send submission notification reminder:', error);
    return false;
  }
}

// Send project closing alert
export async function sendClosingAlert(params: {
  toEmail: string;
  toName?: string;
  recipientName: string;
  contributeUrl: string;
  hasAlreadySubmitted: boolean;
}) {
  try {
    const { client, fromEmail } = await getUncachableResendClient();
    
    if (params.hasAlreadySubmitted) {
      console.log(`Skipping closing alert for ${params.toEmail} - already submitted`);
      return true;
    }
    
    const greeting = params.toName ? `Hi ${params.toName}!` : 'Hi there!';
    
    const content = `
      <h2 style="color: #1a1a1a; margin-bottom: 20px;">${greeting}</h2>
      <div style="background-color: #fef2f2; border-left: 4px solid #dc2626; padding: 15px 20px; margin: 20px 0;">
        <p style="color: #dc2626; font-size: 16px; font-weight: 600; margin: 0;">
          Last chance! The video gift for ${params.recipientName} is closing soon.
        </p>
      </div>
      <p style="color: #4a4a4a; font-size: 16px; line-height: 1.6;">
        This is your final opportunity to record a message. Once the project closes, you won't be able to add your video.
      </p>
      <div style="margin: 30px 0; text-align: center;">
        <a href="${params.contributeUrl}" style="background-color: #dc2626; color: white; padding: 14px 28px; text-decoration: none; border-radius: 8px; font-weight: 600; display: inline-block;">
          Record Before It's Too Late
        </a>
      </div>
    `;
    
    await client.emails.send({
      from: fromEmail,
      to: params.toEmail,
      subject: `Final chance to record for ${params.recipientName}!`,
      html: wrapEmailTemplate(content).replace('{{unsubscribeUrl}}', `${params.contributeUrl}?unsubscribe=true`)
    });
    
    console.log(`Closing alert sent to: ${params.toEmail}`);
    return true;
  } catch (error) {
    console.error('Failed to send closing alert:', error);
    return false;
  }
}

// Send completion email with final video
export async function sendCompletionEmail(params: {
  toEmail: string;
  toName?: string;
  recipientName: string;
  videoUrl: string;
  totalContributors: number;
}) {
  try {
    const { client, fromEmail } = await getUncachableResendClient();
    
    const greeting = params.toName ? `Hi ${params.toName}!` : 'Hi there!';
    
    const content = `
      <h2 style="color: #1a1a1a; margin-bottom: 20px;">${greeting}</h2>
      <div style="background-color: #f0fdf4; border-radius: 8px; padding: 20px; margin: 20px 0; text-align: center;">
        <p style="color: #166534; font-size: 20px; font-weight: bold; margin: 0;">
          The video gift for ${params.recipientName} is ready!
        </p>
      </div>
      <p style="color: #4a4a4a; font-size: 16px; line-height: 1.6;">
        Thank you for being part of this special gift! ${params.totalContributors} people came together to create something truly meaningful.
      </p>
      <p style="color: #4a4a4a; font-size: 16px; line-height: 1.6;">
        Watch the final compilation below:
      </p>
      <div style="margin: 30px 0; text-align: center;">
        <a href="${params.videoUrl}" style="background-color: #C9A36A; color: white; padding: 14px 28px; text-decoration: none; border-radius: 8px; font-weight: 600; display: inline-block;">
          Watch the Final Video
        </a>
      </div>
      <p style="color: #6b7280; font-size: 14px; text-align: center;">
        We hope ${params.recipientName} loves it as much as we loved helping create it!
      </p>
    `;
    
    await client.emails.send({
      from: fromEmail,
      to: params.toEmail,
      subject: `The video gift for ${params.recipientName} is complete!`,
      html: wrapEmailTemplate(content).replace('{{unsubscribeUrl}}', '#')
    });
    
    console.log(`Completion email sent to: ${params.toEmail}`);
    return true;
  } catch (error) {
    console.error('Failed to send completion email:', error);
    return false;
  }
}

// Send welcome email after signup with project link
export async function sendWelcomeEmail(params: {
  toEmail: string;
  toName?: string;
  projectId: string;
  projectToken: string;
  recipientName: string;
  occasionType: string;
}) {
  try {
    const { client, fromEmail } = await getUncachableResendClient();
    
    const greeting = params.toName ? `Welcome, ${params.toName}!` : 'Welcome to 103Legacy!';
    const projectUrl = `https://103legacy.com/project/${params.projectId}`;
    const shareUrl = `https://103legacy.com/contribute/${params.projectToken}`;
    
    const content = `
      <h2 style="color: #1a1a1a; margin-bottom: 20px;">${greeting}</h2>
      <p style="color: #4a4a4a; font-size: 16px; line-height: 1.6;">
        Thank you for creating an account! Your video gift project for <strong>${params.recipientName}</strong> is ready.
      </p>
      <div style="background-color: #f9fafb; border-radius: 8px; padding: 20px; margin: 20px 0;">
        <p style="color: #1a1a1a; font-size: 14px; margin: 0 0 8px 0;"><strong>Occasion:</strong> ${params.occasionType}</p>
        <p style="color: #1a1a1a; font-size: 14px; margin: 0;"><strong>Recipient:</strong> ${params.recipientName}</p>
      </div>
      <h3 style="color: #1a1a1a; margin-top: 30px;">Next Steps:</h3>
      <ol style="color: #4a4a4a; font-size: 16px; line-height: 1.8; padding-left: 20px;">
        <li>Manage your project from the dashboard</li>
        <li>Share the invite link with friends and family</li>
        <li>Watch the video messages come in!</li>
      </ol>
      <div style="margin: 30px 0; text-align: center;">
        <a href="${projectUrl}" style="background-color: #C9A36A; color: white; padding: 14px 28px; text-decoration: none; border-radius: 8px; font-weight: 600; display: inline-block;">
          View Your Project
        </a>
      </div>
      <div style="background-color: #fef3c7; border-radius: 8px; padding: 16px; margin: 20px 0;">
        <p style="color: #92400e; font-size: 14px; margin: 0 0 8px 0;"><strong>Share this link with contributors:</strong></p>
        <p style="color: #92400e; font-size: 14px; margin: 0; word-break: break-all;">${shareUrl}</p>
      </div>
      <p style="color: #6b7280; font-size: 14px;">
        If you have any questions, just reply to this email. We're here to help!
      </p>
    `;
    
    await client.emails.send({
      from: fromEmail,
      to: params.toEmail,
      subject: `Your video gift project for ${params.recipientName} is ready!`,
      html: wrapEmailTemplate(content).replace('{{unsubscribeUrl}}', '#')
    });
    
    console.log(`Welcome email sent to: ${params.toEmail}`);
    return true;
  } catch (error) {
    console.error('Failed to send welcome email:', error);
    return false;
  }
}

// Bulk send contributor invites
export async function sendBulkContributorInvites(params: {
  emails: Array<{ email: string; name?: string }>;
  recipientName: string;
  occasionType: string;
  message: string;
  contributeUrl: string;
  deadline?: string;
  senderName?: string;
}): Promise<{ sent: number; failed: number }> {
  let sent = 0;
  let failed = 0;
  
  for (const recipient of params.emails) {
    const success = await sendContributorInvite({
      toEmail: recipient.email,
      toName: recipient.name,
      recipientName: params.recipientName,
      occasionType: params.occasionType,
      message: params.message,
      contributeUrl: params.contributeUrl,
      deadline: params.deadline,
      senderName: params.senderName,
    });
    
    if (success) {
      sent++;
    } else {
      failed++;
    }
    
    // Delay to avoid Resend rate limiting (max 2 requests per second)
    await new Promise(resolve => setTimeout(resolve, 600));
  }
  
  return { sent, failed };
}
