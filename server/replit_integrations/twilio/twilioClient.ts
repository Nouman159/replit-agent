// Twilio integration using Replit connector
import twilio from 'twilio';
const { validateRequest } = twilio;

let cachedCredentials: any = null;

async function getCredentials() {
  if (cachedCredentials) return cachedCredentials;
  
  const hostname = process.env.REPLIT_CONNECTORS_HOSTNAME;
  const xReplitToken = process.env.REPL_IDENTITY 
    ? 'repl ' + process.env.REPL_IDENTITY 
    : process.env.WEB_REPL_RENEWAL 
    ? 'depl ' + process.env.WEB_REPL_RENEWAL 
    : null;

  if (!xReplitToken) {
    throw new Error('X_REPLIT_TOKEN not found for repl/depl');
  }

  const response = await fetch(
    'https://' + hostname + '/api/v2/connection?include_secrets=true&connector_names=twilio',
    {
      headers: {
        'Accept': 'application/json',
        'X_REPLIT_TOKEN': xReplitToken
      }
    }
  );
  
  const data = await response.json();
  const connectionSettings = data.items?.[0];
  
  if (!connectionSettings || !connectionSettings.settings) {
    console.error('[Twilio] No connection settings found:', JSON.stringify(data));
    throw new Error('Twilio not connected');
  }
  
  const settings = connectionSettings.settings;
  console.log('[Twilio] Available settings keys:', Object.keys(settings));
  
  // Log credential prefixes for debugging (not full values for security)
  const accountSidPrefix = settings.account_sid ? settings.account_sid.substring(0, 4) : 'none';
  const apiKeyPrefix = settings.api_key ? settings.api_key.substring(0, 4) : 'none';
  console.log('[Twilio] account_sid prefix:', accountSidPrefix, '| api_key prefix:', apiKeyPrefix);
  
  // Support both API Key auth and Account SID + Auth Token auth
  cachedCredentials = {
    accountSid: settings.account_sid,
    apiKey: settings.api_key,
    apiKeySecret: settings.api_key_secret,
    authToken: settings.auth_token,
    phoneNumber: settings.phone_number
  };
  
  return cachedCredentials;
}

export async function getTwilioClient() {
  const creds = await getCredentials();
  
  // Validate account_sid starts with AC
  const hasValidAccountSid = creds.accountSid && creds.accountSid.startsWith('AC');
  
  // If we have valid account SID + API key credentials, use API key auth
  if (hasValidAccountSid && creds.apiKey && creds.apiKeySecret) {
    console.log('[Twilio] Using API Key authentication');
    return twilio(creds.apiKey, creds.apiKeySecret, {
      accountSid: creds.accountSid
    });
  }
  
  // If account_sid is actually an API key (starts with SK), swap them
  if (creds.accountSid && creds.accountSid.startsWith('SK') && creds.apiKeySecret) {
    // The account_sid field might contain the API key, look for real account SID elsewhere
    console.log('[Twilio] Detected API key in account_sid field - checking api_key field for account SID');
    if (creds.apiKey && creds.apiKey.startsWith('AC')) {
      console.log('[Twilio] Using swapped credentials (api_key has account SID)');
      return twilio(creds.accountSid, creds.apiKeySecret, {
        accountSid: creds.apiKey
      });
    }
  }
  
  // Otherwise use standard Account SID + Auth Token
  if (hasValidAccountSid && creds.authToken) {
    console.log('[Twilio] Using Account SID + Auth Token authentication');
    return twilio(creds.accountSid, creds.authToken);
  }
  
  console.error('[Twilio] Invalid credentials - account_sid should start with AC, got:', creds.accountSid?.substring(0, 4));
  throw new Error('Twilio credentials incomplete - account_sid must start with AC');
}

export async function getTwilioFromPhoneNumber() {
  const { phoneNumber } = await getCredentials();
  return phoneNumber;
}

export async function sendSMS(to: string, body: string): Promise<{ success: boolean; messageId?: string; error?: string }> {
  try {
    const client = await getTwilioClient();
    const fromNumber = await getTwilioFromPhoneNumber();
    
    if (!fromNumber) {
      throw new Error('Twilio phone number not configured');
    }
    
    console.log(`[SMS] Sending from: ${fromNumber} to: ${to}`);
    
    const message = await client.messages.create({
      body,
      from: fromNumber,
      to
    });
    
    console.log(`[SMS] Sent successfully - SID: ${message.sid}, Status: ${message.status}`);
    return { success: true, messageId: message.sid };
  } catch (error: any) {
    console.error(`[SMS] Failed to send to ${to}:`, error.message);
    return { success: false, error: error.message };
  }
}

export async function sendMMS(to: string, body: string, mediaUrl: string): Promise<{ success: boolean; messageId?: string; error?: string }> {
  try {
    const client = await getTwilioClient();
    const fromNumber = await getTwilioFromPhoneNumber();
    
    if (!fromNumber) {
      throw new Error('Twilio phone number not configured');
    }
    
    console.log(`[MMS] Sending from: ${fromNumber} to: ${to} with media: ${mediaUrl}`);
    
    const message = await client.messages.create({
      body,
      from: fromNumber,
      to,
      mediaUrl: [mediaUrl]
    });
    
    console.log(`[MMS] Sent successfully - SID: ${message.sid}, Status: ${message.status}`);
    return { success: true, messageId: message.sid };
  } catch (error: any) {
    console.error(`[MMS] Failed to send to ${to}:`, error.message);
    return { success: false, error: error.message };
  }
}

export async function verifyTwilioWebhook(
  signature: string | undefined, 
  url: string, 
  params: Record<string, any>
): Promise<boolean> {
  try {
    if (!signature) {
      return false;
    }
    
    const creds = await getCredentials();
    const authToken = creds.authToken;
    
    if (!authToken) {
      console.warn('[Twilio Verify] No auth token available for webhook verification');
      return false;
    }
    
    return validateRequest(authToken, signature, url, params);
  } catch (error: any) {
    console.error('[Twilio Verify] Error verifying webhook:', error.message);
    return false;
  }
}
