import { db } from "../db";
import { verificationCodes } from "../../shared/schema";
import { lt } from "drizzle-orm";

export function startCleanupJobs() {
  cleanupExpiredVerificationCodes();
  
  setInterval(cleanupExpiredVerificationCodes, 60 * 60 * 1000);
  
  console.log("[Cleanup] Started cleanup jobs (running every hour)");
}

async function cleanupExpiredVerificationCodes() {
  try {
    const now = new Date();
    const result = await db
      .delete(verificationCodes)
      .where(lt(verificationCodes.expiresAt, now));
    
    console.log(`[Cleanup] Removed expired verification codes`);
  } catch (error) {
    console.error("[Cleanup] Error cleaning up verification codes:", error);
  }
}

export { cleanupExpiredVerificationCodes };
