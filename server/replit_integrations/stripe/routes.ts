import type { Express, Request, Response } from "express";
import type { Session } from "express-session";
import { getUncachableStripeClient, getStripePublishableKey, getStripeSync } from "./stripeClient";
import { WebhookHandlers } from "./webhookHandlers";
import { storage } from "../../storage";
import { db } from "../../db";
import { projects } from "@shared/schema";
import { eq } from "drizzle-orm";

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

    await WebhookHandlers.processWebhook(rawBody, sig);

    const stripe = await getUncachableStripeClient();
    const stripeSync = await getStripeSync();
    const webhookSecret = stripeSync.webhookSecret;

    if (webhookSecret) {
      const event = stripe.webhooks.constructEvent(rawBody, sig, webhookSecret);

      switch (event.type) {
        case "checkout.session.completed": {
          const session = event.data.object as any;
          const projectId = session.metadata?.projectId;
          const packageTier = session.metadata?.packageTier;

          if (projectId && session.payment_status === "paid") {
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
          const session = event.data.object as any;
          const projectId = session.metadata?.projectId;

          if (projectId) {
            await db
              .update(projects)
              .set({ paymentStatus: "failed" })
              .where(eq(projects.id, projectId));

            console.log(`[Stripe] Checkout expired for project ${projectId}`);
          }
          break;
        }

        case "charge.refunded": {
          const charge = event.data.object as any;
          const paymentIntent = charge.payment_intent;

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
          console.log(`[Stripe] Unhandled event type: ${event.type}`);
      }
    }

    return { success: true };
  } catch (error: any) {
    console.error("Webhook error:", error.message);
    return { success: false, error: error.message };
  }
}
