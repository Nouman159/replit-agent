// Resend email integration for admin notifications
import { Resend } from 'resend';

let connectionSettings: any;

async function getCredentials() {
  let hostname = process.env.REPLIT_CONNECTORS_HOSTNAME || '';
  // Remove https:// prefix if already present
  if (hostname.startsWith('https://')) {
    hostname = hostname.replace('https://', '');
  }
  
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
    <p><a href="${process.env.PUBLIC_BASE_URL || 'https://103legacy.com'}/admin">View in Admin Dashboard</a></p>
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
    <p><a href="${process.env.PUBLIC_BASE_URL || 'https://103legacy.com'}/admin">View in Admin Dashboard</a></p>
  `;
  
  await sendAdminNotification(subject, html);
}

// Send organization invite email - transactional format
export async function sendOrganizationInvite(invite: {
  toEmail: string;
  organizationName: string;
  role: string;
  invitedByName?: string;
}) {
  try {
    const { client, fromEmail } = await getUncachableResendClient();
    
    const roleDescription = invite.role === 'admin' ? 'an administrator' : 'a member';
    const inviterText = invite.invitedByName || 'Someone';
    
    const baseUrl = process.env.PUBLIC_BASE_URL?.replace(/\/$/, '') || 'https://103legacy.com';
    const signupUrl = `${baseUrl}/email-signup?email=${encodeURIComponent(invite.toEmail)}`;
    
    const body = `
      <p>Hi — ${inviterText} invited you to join ${invite.organizationName} as ${roleDescription}.</p>
      
      <p><strong>Create your account here:</strong> <a href="${signupUrl}">${signupUrl}</a></p>
      
      <p style="color: #666666; font-size: 13px;">If the link doesn't work, copy/paste it into your browser.</p>
    `;
    
    await client.emails.send({
      from: fromEmail || '103Legacy <noreply@103legacy.com>',
      to: invite.toEmail,
      subject: `${inviterText} invited you to join ${invite.organizationName}`,
      html: createTransactionalEmail(body),
      headers: getEmailHeaders()
    });
    
    console.log(`Organization invite email sent to: ${invite.toEmail}`);
    return true;
  } catch (error) {
    console.error('Failed to send organization invite email:', error);
    return false;
  }
}

// Send email verification code for signup (legacy - kept for compatibility)
export async function sendEmailVerificationCode(data: {
  toEmail: string;
  code: string;
  name?: string;
}) {
  try {
    const { client, fromEmail } = await getUncachableResendClient();
    
    const greeting = data.name ? `Hi ${data.name}` : 'Hi';
    
    const body = `
      <p>${greeting} — your verification code is:</p>
      
      <p style="font-size: 28px; font-weight: bold; letter-spacing: 4px; margin: 20px 0; color: #C9A36A;">${data.code}</p>
      
      <p>Enter this code to verify your email and complete your account setup.</p>
      
      <p style="color: #666666; font-size: 13px;">This code expires in 10 minutes. If you didn't request this, you can safely ignore this email.</p>
    `;
    
    await client.emails.send({
      from: fromEmail || '103Legacy <noreply@103legacy.com>',
      to: data.toEmail,
      subject: `${data.code} is your 103Legacy verification code`,
      html: createTransactionalEmail(body),
      headers: getEmailHeaders()
    });
    
    console.log(`Email verification code sent to: ${data.toEmail}`);
    return { success: true };
  } catch (error) {
    console.error('Failed to send email verification code:', error);
    return { success: false, error };
  }
}

// Send email verification link for signup
export async function sendEmailVerificationLink(data: {
  toEmail: string;
  token: string;
  name?: string;
}) {
  try {
    const { client, fromEmail } = await getUncachableResendClient();
    
    const baseUrl = process.env.PUBLIC_BASE_URL || 'https://103legacy.com';
    const verificationLink = `${baseUrl}/verify-email?token=${data.token}`;
    
    const greeting = data.name ? `Hi ${data.name}` : 'Hi';
    
    const body = `
      <p>${greeting},</p>
      
      <p>Thank you for signing up for 103Legacy! Please verify your email address by clicking the button below:</p>
      
      <p style="margin: 24px 0;">
        <a href="${verificationLink}" style="display: inline-block; background-color: #C9A36A; color: white; padding: 14px 28px; text-decoration: none; border-radius: 8px; font-weight: bold;">Verify Email Address</a>
      </p>
      
      <p style="color: #666666; font-size: 13px;">Or copy and paste this link into your browser:</p>
      <p style="color: #666666; font-size: 13px; word-break: break-all;">${verificationLink}</p>
      
      <p style="color: #666666; font-size: 13px; margin-top: 20px;">This link expires in 24 hours. If you didn't create an account, you can safely ignore this email.</p>
    `;
    
    await client.emails.send({
      from: fromEmail || '103Legacy <noreply@103legacy.com>',
      to: data.toEmail,
      subject: 'Verify your 103Legacy account',
      html: createTransactionalEmail(body),
      headers: getEmailHeaders()
    });
    
    console.log(`Email verification link sent to: ${data.toEmail}`);
    return { success: true };
  } catch (error) {
    console.error('Failed to send email verification link:', error);
    return { success: false, error };
  }
}

// Simple transactional email wrapper - minimal formatting to avoid spam/promotions folder
// Yahoo is strict - keep emails looking like personal correspondence, not marketing
function createTransactionalEmail(body: string) {
  return `
    <div style="font-family: Arial, sans-serif; color: #222222; font-size: 14px; line-height: 1.5;">
      ${body}
      <p style="margin-top: 24px; color: #555555; font-size: 13px;">
        Best,<br/>
        The 103Legacy Team
      </p>
    </div>
  `;
}

// Common email headers for better deliverability
function getEmailHeaders() {
  return {
    'Reply-To': 'support@103legacy.com',
    'X-Priority': '3',
    'X-Mailer': '103Legacy'
  };
}

// Format date nicely like "Thursday, February 5, 2026"
function formatDeadlineNicely(deadline: string): string {
  try {
    const date = new Date(deadline);
    if (isNaN(date.getTime())) return deadline;
    return date.toLocaleDateString('en-US', { 
      weekday: 'long', 
      year: 'numeric', 
      month: 'long', 
      day: 'numeric' 
    });
  } catch {
    return deadline;
  }
}

// Send contributor invite email - transactional format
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
    
    const senderText = params.senderName || 'Someone';
    const deadlineText = params.deadline ? formatDeadlineNicely(params.deadline) : null;
    
    // Include sender's custom message if provided
    const messageSection = params.message ? `<p style="margin: 16px 0; padding: 12px; background: #f9f9f9; border-left: 3px solid #ddd;">${params.message}</p>` : '';
    
    const body = `
      <p>Hi — ${senderText} invited you to record a short video message for ${params.recipientName}.</p>
      
      ${messageSection}
      
      <p>
        <strong>Occasion:</strong> ${params.occasionType}<br/>
        ${deadlineText ? `<strong>Deadline:</strong> ${deadlineText}` : ''}
      </p>
      
      <p><strong>Record your message here:</strong> <a href="${params.contributeUrl}">${params.contributeUrl}</a></p>
      
      <p style="color: #666666; font-size: 13px;">If the link doesn't work, copy/paste it into your browser.</p>
    `;
    
    // Subject line: "Karissa invited you to record a message for Natalie Davis"
    const subject = `${senderText} invited you to record a message for ${params.recipientName}`;
    
    const result = await client.emails.send({
      from: fromEmail,
      to: params.toEmail,
      subject,
      html: createTransactionalEmail(body),
      headers: getEmailHeaders()
    });
    
    console.log(`[Email] Invite to ${params.toEmail} - Resend response:`, JSON.stringify(result));
    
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

// Send submission notification to all contributors - transactional format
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
    
    const actionText = params.hasAlreadySubmitted 
      ? `<p>You've already submitted your video — thanks!</p>`
      : `<p><strong>Add your message here:</strong> <a href="${params.contributeUrl}">${params.contributeUrl}</a></p>`;
    
    const body = `
      <p>Hi — ${params.contributorName} just recorded a video message for ${params.recipientName}.</p>
      
      <p>${params.totalSubmissions} video${params.totalSubmissions !== 1 ? 's' : ''} collected so far.</p>
      
      ${actionText}
      
      <p style="color: #666666; font-size: 13px;">If the link doesn't work, copy/paste it into your browser.</p>
    `;
    
    await client.emails.send({
      from: fromEmail,
      to: params.toEmail,
      subject: `${params.contributorName} recorded a message for ${params.recipientName}`,
      html: createTransactionalEmail(body),
      headers: getEmailHeaders()
    });
    
    console.log(`Submission notification sent to: ${params.toEmail}`);
    return true;
  } catch (error) {
    console.error('Failed to send submission notification:', error);
    return false;
  }
}

// Send deadline reminder email - transactional format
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
    
    const deadlineFormatted = params.deadline ? formatDeadlineNicely(params.deadline) : null;
    
    // Build contributor list text
    let contributorListText = '';
    if (params.submittedContributors && params.submittedContributors.length > 0) {
      const names = params.submittedContributors.slice(0, 5);
      const remaining = params.submittedContributors.length - 5;
      contributorListText = `<p>Already submitted: ${names.join(', ')}${remaining > 0 ? ` and ${remaining} more` : ''}</p>`;
    }
    
    const body = `
      <p>Hi — this is a reminder to record your video message for ${params.recipientName}.</p>
      
      <p>
        ${deadlineFormatted ? `<strong>Deadline:</strong> ${deadlineFormatted}` : ''}
      </p>
      
      ${contributorListText}
      
      <p><strong>Record your message here:</strong> <a href="${params.contributeUrl}">${params.contributeUrl}</a></p>
      
      <p style="color: #666666; font-size: 13px;">If the link doesn't work, copy/paste it into your browser.</p>
    `;
    
    // Subject: "Reminder: video message for Natalie Davis (due Feb 5)"
    let shortDeadline = '';
    if (params.deadline) {
      try {
        const date = new Date(params.deadline);
        if (!isNaN(date.getTime())) {
          shortDeadline = date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
        }
      } catch {
        // Invalid date, leave shortDeadline empty
      }
    }
    const subject = shortDeadline 
      ? `Reminder: video message for ${params.recipientName} (due ${shortDeadline})`
      : `Reminder: video message for ${params.recipientName}`;
    
    const result = await client.emails.send({
      from: fromEmail,
      to: params.toEmail,
      subject,
      html: createTransactionalEmail(body),
      headers: getEmailHeaders()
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

// Send submission notification reminder to pending contributors - transactional format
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
    
    const names = params.submittedContributors.slice(0, 5);
    const remaining = params.submittedContributors.length - 5;
    const contributorListText = `<p>Already submitted: ${names.join(', ')}${remaining > 0 ? ` and ${remaining} more` : ''}</p>`;
    
    const deadlineFormatted = params.deadline ? formatDeadlineNicely(params.deadline) : null;
    
    const body = `
      <p>Hi — ${params.newContributorName} just recorded a video message for ${params.recipientName}.</p>
      
      ${contributorListText}
      
      <p>
        ${deadlineFormatted ? `<strong>Deadline:</strong> ${deadlineFormatted}` : ''}
      </p>
      
      <p><strong>Record your message here:</strong> <a href="${params.contributeUrl}">${params.contributeUrl}</a></p>
      
      <p style="color: #666666; font-size: 13px;">If the link doesn't work, copy/paste it into your browser.</p>
    `;
    
    const result = await client.emails.send({
      from: fromEmail,
      to: params.toEmail,
      subject: `Quick request: record a message for ${params.recipientName}`,
      html: createTransactionalEmail(body),
      headers: getEmailHeaders()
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

// Send daily digest of new submissions to pending contributors
export async function sendSubmissionDigest(params: {
  toEmail: string;
  toName?: string;
  recipientName: string;
  newContributorNames: string[];
  contributeUrl: string;
  deadline?: string;
  totalSubmissions: number;
}) {
  try {
    const { client, fromEmail } = await getUncachableResendClient();
    
    const count = params.newContributorNames.length;
    const contributorList = params.newContributorNames.slice(0, 5).join(', ');
    const remaining = count - 5;
    const contributorsText = count === 1 
      ? `${contributorList} just recorded a video message`
      : `${contributorList}${remaining > 0 ? ` and ${remaining} more` : ''} recorded video messages`;
    
    const deadlineFormatted = params.deadline ? formatDeadlineNicely(params.deadline) : null;
    
    const body = `
      <p>Hi${params.toName ? ` ${params.toName}` : ''} — ${contributorsText} for ${params.recipientName}!</p>
      
      <p>${params.totalSubmissions} ${params.totalSubmissions === 1 ? 'person has' : 'people have'} contributed so far.</p>
      
      ${deadlineFormatted ? `<p><strong>Deadline:</strong> ${deadlineFormatted}</p>` : ''}
      
      <p><strong>Record your message here:</strong> <a href="${params.contributeUrl}">${params.contributeUrl}</a></p>
      
      <p style="color: #666666; font-size: 13px;">If the link doesn't work, copy/paste it into your browser.</p>
    `;
    
    const subject = count === 1 
      ? `${params.newContributorNames[0]} recorded a message for ${params.recipientName}`
      : `${count} people recorded messages for ${params.recipientName}`;
    
    const result = await client.emails.send({
      from: fromEmail,
      to: params.toEmail,
      subject,
      html: createTransactionalEmail(body),
      headers: getEmailHeaders()
    });
    
    console.log(`[Email] Submission digest to ${params.toEmail} - Resend response:`, JSON.stringify(result));
    
    if (result.error) {
      console.error('[Email] Resend error for submission digest to', params.toEmail, ':', result.error.message);
      return false;
    }
    
    return true;
  } catch (error) {
    console.error('Failed to send submission digest:', error);
    return false;
  }
}

// Send project closing alert - transactional format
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
    
    const body = `
      <p>Hi — this is a final reminder to record your video message for ${params.recipientName}.</p>
      
      <p>The deadline is approaching soon. Once the project closes, you won't be able to add your video.</p>
      
      <p><strong>Record your message here:</strong> <a href="${params.contributeUrl}">${params.contributeUrl}</a></p>
      
      <p style="color: #666666; font-size: 13px;">If the link doesn't work, copy/paste it into your browser.</p>
    `;
    
    await client.emails.send({
      from: fromEmail,
      to: params.toEmail,
      subject: `Final reminder: video message for ${params.recipientName}`,
      html: createTransactionalEmail(body),
      headers: getEmailHeaders()
    });
    
    console.log(`Closing alert sent to: ${params.toEmail}`);
    return true;
  } catch (error) {
    console.error('Failed to send closing alert:', error);
    return false;
  }
}

// Send completion email with final video - transactional format
export async function sendCompletionEmail(params: {
  toEmail: string;
  toName?: string;
  recipientName: string;
  videoUrl: string;
  totalContributors: number;
}) {
  try {
    const { client, fromEmail } = await getUncachableResendClient();
    
    const body = `
      <p>Hi — the video gift for ${params.recipientName} is ready!</p>
      
      <p>${params.totalContributors} people came together to create this special video.</p>
      
      <p><strong>Watch it here:</strong> <a href="${params.videoUrl}">${params.videoUrl}</a></p>
      
      <p style="color: #666666; font-size: 13px;">If the link doesn't work, copy/paste it into your browser.</p>
    `;
    
    await client.emails.send({
      from: fromEmail,
      to: params.toEmail,
      subject: `Video gift for ${params.recipientName} is ready`,
      html: createTransactionalEmail(body),
      headers: getEmailHeaders()
    });
    
    console.log(`Completion email sent to: ${params.toEmail}`);
    return true;
  } catch (error) {
    console.error('Failed to send completion email:', error);
    return false;
  }
}

// Send welcome email after signup with project link - transactional format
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
    
    const baseUrl = process.env.PUBLIC_BASE_URL?.replace(/\/$/, '') || 'https://103legacy.com';
    const projectUrl = `${baseUrl}/project/${params.projectId}`;
    const shareUrl = `${baseUrl}/c/${params.projectToken}`;
    
    const body = `
      <p>Hi — your video gift project for ${params.recipientName} is ready.</p>
      
      <p>
        <strong>Occasion:</strong> ${params.occasionType}<br/>
        <strong>Recipient:</strong> ${params.recipientName}
      </p>
      
      <p><strong>Manage your project:</strong> <a href="${projectUrl}">${projectUrl}</a></p>
      
      <p><strong>Share this link with contributors:</strong><br/>
      <a href="${shareUrl}">${shareUrl}</a></p>
      
      <p style="color: #666666; font-size: 13px;">If the links don't work, copy/paste them into your browser.</p>
    `;
    
    await client.emails.send({
      from: fromEmail,
      to: params.toEmail,
      subject: `Your video gift project for ${params.recipientName}`,
      html: createTransactionalEmail(body),
      headers: getEmailHeaders()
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

// Send post-deadline reminder to project owner to finalize their video
export async function sendPostDeadlineReminder(params: {
  toEmail: string;
  toName?: string;
  recipientName: string;
  submissionCount: number;
  projectUrl: string;
  deadline: string;
}) {
  try {
    const { client, fromEmail } = await getUncachableResendClient();
    
    const deadlineFormatted = formatDeadlineNicely(params.deadline);
    
    const body = `
      <p>Hi — the deadline for ${params.recipientName}'s video gift has passed.</p>
      
      <p>You have ${params.submissionCount} video message${params.submissionCount === 1 ? '' : 's'} collected and ready to compile into a final video.</p>
      
      <p><strong>Finalize your video here:</strong> <a href="${params.projectUrl}">${params.projectUrl}</a></p>
      
      <p style="color: #666666; font-size: 13px;">The deadline was ${deadlineFormatted}. You can still accept late submissions or finalize the video now.</p>
    `;
    
    await client.emails.send({
      from: fromEmail,
      to: params.toEmail,
      subject: `Ready to finalize: video gift for ${params.recipientName}`,
      html: createTransactionalEmail(body),
      headers: getEmailHeaders()
    });
    
    console.log(`Post-deadline reminder sent to: ${params.toEmail}`);
    return true;
  } catch (error) {
    console.error('Failed to send post-deadline reminder:', error);
    return false;
  }
}

// Send password reset email
export async function sendPasswordResetEmail(params: {
  toEmail: string;
  toName?: string;
  resetUrl: string;
}) {
  try {
    const { client, fromEmail } = await getUncachableResendClient();
    
    const body = `
      <p>Hi — we received a request to reset your password.</p>
      
      <p><strong>Reset your password here:</strong> <a href="${params.resetUrl}">${params.resetUrl}</a></p>
      
      <p style="color: #666666; font-size: 13px;">This link expires in 1 hour. If you didn't request this, you can safely ignore this email.</p>
    `;
    
    await client.emails.send({
      from: fromEmail,
      to: params.toEmail,
      subject: `Reset your password`,
      html: createTransactionalEmail(body),
      headers: getEmailHeaders()
    });
    
    console.log(`Password reset email sent to: ${params.toEmail}`);
    return true;
  } catch (error) {
    console.error('Failed to send password reset email:', error);
    return false;
  }
}

// Send password changed confirmation email (security notification)
export async function sendPasswordChangedEmail(params: {
  toEmail: string;
  toName?: string;
}) {
  try {
    const { client, fromEmail } = await getUncachableResendClient();
    
    const body = `
      <p>Hi${params.toName ? ` ${params.toName}` : ''} — your password was just changed.</p>
      
      <p>If you made this change, you can ignore this email.</p>
      
      <p style="color: #666666; font-size: 13px;">If you didn't change your password, please contact us immediately as your account may be compromised.</p>
    `;
    
    await client.emails.send({
      from: fromEmail,
      to: params.toEmail,
      subject: `Your password was changed`,
      html: createTransactionalEmail(body),
      headers: getEmailHeaders()
    });
    
    console.log(`Password changed confirmation email sent to: ${params.toEmail}`);
    return true;
  } catch (error) {
    console.error('Failed to send password changed email:', error);
    return false;
  }
}

export async function sendAddressRequiredNotification(params: {
  toEmail: string;
  toName?: string;
  recipientName: string;
  occasionType: string;
  projectUrl: string;
  organizationName: string;
  submitterName: string;
}): Promise<boolean> {
  try {
    const { client, fromEmail } = await getUncachableResendClient();

    await client.emails.send({
      from: fromEmail,
      to: params.toEmail,
      subject: `Action Required: Shipping Address Needed for ${params.recipientName}'s Video Gift`,
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
          <h2 style="color: #333;">Shipping Address Required</h2>
          <p>${params.submitterName} has finalized a video gift project for <strong>${params.recipientName}</strong> (${params.occasionType}).</p>
          <p>Please enter the recipient's shipping address so the order can be fulfilled:</p>
          <p style="margin: 20px 0;">
            <a href="${params.projectUrl}" 
               style="background-color: #0066FF; color: white; padding: 12px 24px; text-decoration: none; border-radius: 6px; display: inline-block;">
              Enter Shipping Address
            </a>
          </p>
          <p style="color: #666; font-size: 14px;">Organization: ${params.organizationName}</p>
        </div>
      `
    });

    console.log(`Sent address required notification to ${params.toEmail}`);
    return true;
  } catch (error) {
    console.error('Failed to send address required notification:', error);
    return false;
  }
}
