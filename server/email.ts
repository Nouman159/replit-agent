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
      from: fromEmail || 'notifications@103legacy.com',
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
