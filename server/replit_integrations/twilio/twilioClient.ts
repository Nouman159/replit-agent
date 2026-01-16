// Twilio integration using Replit connector
import twilio from 'twilio';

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
  
  // If we have API key credentials, use API key auth
  if (creds.apiKey && creds.apiKeySecret && creds.accountSid) {
    console.log('[Twilio] Using API Key authentication');
    return twilio(creds.apiKey, creds.apiKeySecret, {
      accountSid: creds.accountSid
    });
  }
  
  // Otherwise use standard Account SID + Auth Token
  if (creds.accountSid && creds.authToken) {
    console.log('[Twilio] Using Account SID + Auth Token authentication');
    return twilio(creds.accountSid, creds.authToken);
  }
  
  throw new Error('Twilio credentials incomplete - need either API Key or Auth Token');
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
    
    const message = await client.messages.create({
      body,
      from: fromNumber,
      to
    });
    
    console.log(`[SMS] Sent to ${to}: ${message.sid}`);
    return { success: true, messageId: message.sid };
  } catch (error: any) {
    console.error(`[SMS] Failed to send to ${to}:`, error.message);
    return { success: false, error: error.message };
  }
}
