import type { Express, Request, Response } from "express";
import type { Session } from "express-session";
import { runMigrations } from "stripe-replit-sync";
import { getUncachableStripeClient, getStripePublishableKey, getStripeSync } from "./stripeClient";
import { WebhookHandlers } from "./webhookHandlers";
import { storage } from "../../storage";
import { db } from "../../db";
import { projects } from "@shared/schema";
import { eq } from "drizzle-orm";

export async function initStripe(): Promise<void> {
  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) {
    console.log("[Stripe] No DATABASE_URL - skipping Stripe initialization");
    return;
  }

  try {
    console.log("[Stripe] Initializing schema...");
    await runMigrations({ databaseUrl });
    console.log("[Stripe] Schema ready");

    const stripeSync = await getStripeSync();

    const domains = process.env.REPLIT_DOMAINS?.split(",");
    const webhookBaseUrl = domains?.[0] ? `https://${domains[0]}` : null;
    if (webhookBaseUrl) {
      console.log("[Stripe] Setting up managed webhook...");
      try {
        const result = await stripeSync.findOrCreateManagedWebhook(
          `${webhookBaseUrl}/api/stripe/webhook`
        );
        if (result?.webhook?.url) {
          console.log(`[Stripe] Webhook configured: ${result.webhook.url}`);
        } else {
          console.log("[Stripe] Webhook setup completed");
        }
      } catch (webhookError: any) {
        console.log("[Stripe] Webhook setup skipped:", webhookError.message);
      }
    }

    console.log("[Stripe] Syncing data in background...");
    stripeSync.syncBackfill()
      .then(() => console.log("[Stripe] Data sync complete"))
      .catch((err: Error) => console.error("[Stripe] Sync error:", err.message));

  } catch (error: any) {
    console.error("[Stripe] Init error:", error.message);
    throw error;
  }
}

interface AuthenticatedSession extends Session {
  userId?: string;
}

const PACKAGE_PRICES = {
  standard: 2000,
  pro: 3500,
  video_card: 10000,
} as const;

const PACKAGE_NAMES = {
  standard: "Standard Digital Package",
  pro: "Pro Edit Package",
  video_card: "Video Card Keepsake",
} as const;

export function registerStripeRoutes(app: Express) {
  app.get("/api/stripe/publishable-key", async (req: Request, res: Response) => {
    try {
      const publishableKey = await getStripePublishableKey();
      res.json({ publishableKey });
    } catch (error) {
      console.error("Error getting Stripe publishable key:", error);
      res.status(500).json({ message: "Failed to get Stripe configuration" });
    }
  });

  app.post("/api/checkout/create-payment-intent", async (req: Request, res: Response) => {
    try {
      const session = req.session as AuthenticatedSession;
      const { projectId, packageTier } = req.body;

      if (!session.userId) {
        return res.status(401).json({ message: "Authentication required" });
      }

      if (!projectId || !packageTier) {
        return res.status(400).json({ message: "Project ID and package tier are required" });
      }

      if (!["standard", "pro", "video_card"].includes(packageTier)) {
        return res.status(400).json({ message: "Invalid package tier" });
      }

      const project = await storage.getProject(projectId);
      if (!project) {
        return res.status(404).json({ message: "Project not found" });
      }

      if (project.ownerId !== session.userId) {
        return res.status(403).json({ message: "Not authorized to checkout this project" });
      }

      const stripe = await getUncachableStripeClient();
      const amount = PACKAGE_PRICES[packageTier as keyof typeof PACKAGE_PRICES];
      const productName = PACKAGE_NAMES[packageTier as keyof typeof PACKAGE_NAMES];

      const paymentIntent = await stripe.paymentIntents.create({
        amount,
        currency: "usd",
        automatic_payment_methods: {
          enabled: true,
        },
        metadata: {
          projectId,
          packageTier,
        },
        description: `${productName} for ${project.recipientFullName}`,
      });

      await db
        .update(projects)
        .set({
          packageTier: packageTier as "standard" | "pro" | "video_card",
          stripePaymentIntentId: paymentIntent.id,
        })
        .where(eq(projects.id, projectId));

      res.json({
        clientSecret: paymentIntent.client_secret,
        amount,
        productName,
        recipientName: project.recipientFullName,
      });
    } catch (error) {
      console.error("Error creating payment intent:", error);
      res.status(500).json({ message: "Failed to create payment intent" });
    }
  });

  app.get("/api/checkout/project/:projectId", async (req: Request, res: Response) => {
    try {
      const session = req.session as AuthenticatedSession;
      const { projectId } = req.params;

      if (!session.userId) {
        return res.status(401).json({ message: "Authentication required" });
      }

      const project = await storage.getProject(projectId);
      if (!project) {
        return res.status(404).json({ message: "Project not found" });
      }

      if (project.ownerId !== session.userId) {
        return res.status(403).json({ message: "Not authorized" });
      }

      res.json({
        id: project.id,
        recipientFullName: project.recipientFullName,
        occasionType: project.occasionType,
        packageTier: project.packageTier,
        paymentStatus: project.paymentStatus,
      });
    } catch (error) {
      console.error("Error getting checkout project:", error);
      res.status(500).json({ message: "Failed to get project details" });
    }
  });

  app.post("/api/checkout/create-session", async (req: Request, res: Response) => {
    try {
      const session = req.session as AuthenticatedSession;
      const { projectId, packageTier } = req.body;

      if (!session.userId) {
        return res.status(401).json({ message: "Authentication required" });
      }

      if (!projectId || !packageTier) {
        return res.status(400).json({ message: "Project ID and package tier are required" });
      }

      if (!["standard", "pro", "video_card"].includes(packageTier)) {
        return res.status(400).json({ message: "Invalid package tier" });
      }

      const project = await storage.getProject(projectId);
      if (!project) {
        return res.status(404).json({ message: "Project not found" });
      }

      if (project.ownerId !== session.userId) {
        return res.status(403).json({ message: "Not authorized to checkout this project" });
      }

      const stripe = await getUncachableStripeClient();
      const price = PACKAGE_PRICES[packageTier as keyof typeof PACKAGE_PRICES];
      const name = PACKAGE_NAMES[packageTier as keyof typeof PACKAGE_NAMES];

      const baseUrl = `${req.protocol}://${req.get("host")}`;

      const checkoutSession = await stripe.checkout.sessions.create({
        mode: "payment",
        payment_method_types: ["card"],
        line_items: [
          {
            price_data: {
              currency: "usd",
              product_data: {
                name,
                description: `Video gift compilation for ${project.recipientFullName}`,
              },
              unit_amount: price,
            },
            quantity: 1,
          },
        ],
        metadata: {
          projectId,
          packageTier,
        },
        success_url: `${baseUrl}/checkout/success?session_id={CHECKOUT_SESSION_ID}`,
        cancel_url: `${baseUrl}/project/${projectId}`,
      });

      await db
        .update(projects)
        .set({
          packageTier: packageTier as "standard" | "pro" | "video_card",
          stripeSessionId: checkoutSession.id,
        })
        .where(eq(projects.id, projectId));

      res.json({ url: checkoutSession.url });
    } catch (error) {
      console.error("Error creating checkout session:", error);
      res.status(500).json({ message: "Failed to create checkout session" });
    }
  });

  app.get("/api/checkout/session/:sessionId", async (req: Request, res: Response) => {
    try {
      const session = req.session as AuthenticatedSession;
      const { sessionId } = req.params;
      
      if (!sessionId) {
        return res.status(400).json({ message: "Session ID required" });
      }

      const stripe = await getUncachableStripeClient();
      const checkoutSession = await stripe.checkout.sessions.retrieve(sessionId);

      const projectId = checkoutSession.metadata?.projectId;
      if (!projectId) {
        return res.status(404).json({ message: "Invalid checkout session" });
      }

      const project = await storage.getProject(projectId);
      if (!project) {
        return res.status(404).json({ message: "Project not found" });
      }

      if (session.userId && project.ownerId !== session.userId) {
        return res.status(403).json({ message: "Not authorized" });
      }

      res.json({
        status: checkoutSession.payment_status,
        projectId,
        packageTier: checkoutSession.metadata?.packageTier,
      });
    } catch (error) {
      console.error("Error retrieving checkout session:", error);
      res.status(500).json({ message: "Failed to retrieve checkout session" });
    }
  });
}

export async function handleStripeWebhook(rawBody: Buffer, signature: string): Promise<{ success: boolean; error?: string }> {
  try {
    const sig = Array.isArray(signature) ? signature[0] : signature;

    if (!rawBody || !Buffer.isBuffer(rawBody)) {
      console.error("STRIPE WEBHOOK ERROR: rawBody is not available");
      return { success: false, error: "Invalid payload" };
    }

    // Process webhook with stripe-replit-sync (handles signature verification internally)
    await WebhookHandlers.processWebhook(rawBody, sig);

    // Parse the event from raw body to handle our custom logic
    const eventData = JSON.parse(rawBody.toString());
    const eventType = eventData.type;

    switch (eventType) {
      case "checkout.session.completed": {
        const session = eventData.data?.object;
        const projectId = session?.metadata?.projectId;
        const packageTier = session?.metadata?.packageTier;

        if (projectId && session?.payment_status === "paid") {
          await db
            .update(projects)
            .set({
              paymentStatus: "paid",
              packageTier: packageTier as "standard" | "pro" | "video_card",
              stripePaymentIntentId: session.payment_intent as string,
              paidAt: new Date(),
            })
            .where(eq(projects.id, projectId));

          console.log(`[Stripe] Payment completed for project ${projectId}, package: ${packageTier}`);
        }
        break;
      }

      case "checkout.session.expired": {
        const session = eventData.data?.object;
        const projectId = session?.metadata?.projectId;

        if (projectId) {
          await db
            .update(projects)
            .set({ paymentStatus: "failed" })
            .where(eq(projects.id, projectId));

          console.log(`[Stripe] Checkout expired for project ${projectId}`);
        }
        break;
      }

      case "payment_intent.succeeded": {
        const paymentIntent = eventData.data?.object;
        const projectId = paymentIntent?.metadata?.projectId;
        const packageTier = paymentIntent?.metadata?.packageTier;

        if (projectId) {
          await db
            .update(projects)
            .set({
              paymentStatus: "paid",
              packageTier: packageTier as "standard" | "pro" | "video_card",
              stripePaymentIntentId: paymentIntent.id as string,
              paidAt: new Date(),
            })
            .where(eq(projects.id, projectId));

          console.log(`[Stripe] PaymentIntent succeeded for project ${projectId}, package: ${packageTier}`);
        }
        break;
      }

      case "charge.refunded": {
        const charge = eventData.data?.object;
        const paymentIntent = charge?.payment_intent;

        if (paymentIntent) {
          await db
            .update(projects)
            .set({ paymentStatus: "refunded" })
            .where(eq(projects.stripePaymentIntentId, paymentIntent));

          console.log(`[Stripe] Refund processed for payment intent ${paymentIntent}`);
        }
        break;
      }

      default:
        console.log(`[Stripe] Received event: ${eventType}`);
    }

    return { success: true };
  } catch (error: any) {
    console.error("Webhook error:", error.message);
    return { success: false, error: error.message };
  }
}
