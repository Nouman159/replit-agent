import { db } from "./db";
import { profiles, defaultCoverPhotos, organizations } from "@shared/schema";
import { eq } from "drizzle-orm";

const ADMIN_PHONE = "+15551234567";
const ADMIN_NAME = "Victor Ciardelli";
const ADMIN_EMAIL = "victor.ciardelli@yahoo.com";

const DEFAULT_COVER_PHOTOS = [
  { occasionType: "Thank You", imageUrl: "/public-objects/uploads/2c4623a0-60d7-46d6-b476-96717f3ddfb9" },
  { occasionType: "Valentines", imageUrl: "/public-objects/uploads/10bfff84-57b3-44d5-a8b0-f2eff8f08fe1" },
  { occasionType: "Get Well Soon", imageUrl: "/public-objects/uploads/9ead424d-a02c-4f0a-8b18-7d1171728475" },
  { occasionType: "Farewell", imageUrl: "/public-objects/uploads/2c103b96-4952-4117-b302-a011ff8757d6" },
  { occasionType: "Retirement", imageUrl: "/public-objects/uploads/51d97079-74ac-435d-a183-95d3dd9415fb" },
];

export async function seedProductionData(): Promise<void> {
  console.log("[Seed] Checking production data...");

  try {
    // Ensure admin account exists
    const existingAdmin = await db
      .select()
      .from(profiles)
      .where(eq(profiles.email, ADMIN_EMAIL))
      .limit(1);

    if (existingAdmin.length === 0) {
      console.log("[Seed] Creating admin account...");
      await db.insert(profiles).values({
        email: ADMIN_EMAIL,
        phone: ADMIN_PHONE,
        fullName: ADMIN_NAME,
        role: "admin",
      });
      console.log("[Seed] Admin account created");
    } else if (existingAdmin[0].role !== "admin") {
      console.log("[Seed] Updating existing account to admin role...");
      await db
        .update(profiles)
        .set({ role: "admin" })
        .where(eq(profiles.email, ADMIN_EMAIL));
      console.log("[Seed] Admin role updated");
    } else {
      console.log("[Seed] Admin account already exists");
    }

    // Ensure default cover photos exist
    for (const photo of DEFAULT_COVER_PHOTOS) {
      const existing = await db
        .select()
        .from(defaultCoverPhotos)
        .where(eq(defaultCoverPhotos.occasionType, photo.occasionType))
        .limit(1);

      if (existing.length === 0) {
        console.log(`[Seed] Creating cover photo for ${photo.occasionType}...`);
        await db.insert(defaultCoverPhotos).values({
          occasionType: photo.occasionType,
          imageUrl: photo.imageUrl,
        });
      } else {
        console.log(`[Seed] Cover photo for ${photo.occasionType} already exists`);
      }
    }

    // One-time: Set Rate org credits to 10000
    const [rateOrg] = await db.select().from(organizations).where(eq(organizations.slug, "rate")).limit(1);
    if (rateOrg && rateOrg.cardCreditsTotal !== 10000) {
      await db.update(organizations)
        .set({ cardCreditsTotal: 10000, cardCreditsEnabled: true, updatedAt: new Date() })
        .where(eq(organizations.id, rateOrg.id));
      console.log("[Seed] Rate org credits set to 10000");
    } else if (rateOrg) {
      console.log("[Seed] Rate org credits already at 10000");
    }

    console.log("[Seed] Production data seeding complete");
  } catch (error) {
    console.error("[Seed] Error seeding production data:", error);
  }
}
