import type { Express, Request, Response } from "express";
import type { Session } from "express-session";
import { runMigrations } from "stripe-replit-sync";
import { getUncachableStripeClient, getStripePublishableKey, getStripeSync } from "./stripeClient";
import { WebhookHandlers } from "./webhookHandlers";
import { storage } from "../../storage";
import { db } from "../../db";
import { projects, organizations } from "@shared/schema";
import { eq, sql } from "drizzle-orm";
import { shopifyService } from "../../shopify";
import { notifyNewPayment } from "../../email";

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

    // Use PUBLIC_BASE_URL for webhook URL (canonical domain)
    const webhookBaseUrl = process.env.PUBLIC_BASE_URL?.replace(/\/$/, '') 
      || (process.env.REPLIT_DOMAINS?.split(",")[0] ? `https://${process.env.REPLIT_DOMAINS.split(",")[0]}` : null);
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

      // Allow checkout if user owns the project OR if it's an unclaimed draft
      const isDraftOwner = !project.ownerId && (session as any).draftProjectId === projectId;
      if (project.ownerId !== session.userId && !isDraftOwner) {
        // Auto-claim the project if it's unclaimed and user is logged in
        if (!project.ownerId && session.userId) {
          await storage.claimDraftProject(projectId, session.userId);
          console.log(`[Stripe] Auto-claimed project ${projectId} for user ${session.userId}`);
        } else {
          return res.status(403).json({ message: "Not authorized to checkout this project" });
        }
      }

      // Check if project belongs to an organization with prepaid quota
      if (project.organizationId) {
        const quota = await storage.getOrganizationQuota(project.organizationId);
        
        // For standard/pro packages, check video quota
        if ((packageTier === "standard" || packageTier === "pro") && quota && quota.remainingVideos > 0) {
          const success = await storage.useOrganizationVideoQuota(project.organizationId);
          if (success) {
            console.log(`[Stripe] Used org video quota for project ${projectId}, org ${project.organizationId}`);
            
            await db
              .update(projects)
              .set({
                packageTier: packageTier as "standard" | "pro",
                paymentStatus: "paid",
                paidAt: new Date(),
              })
              .where(eq(projects.id, projectId));

            return res.json({
              usedQuota: true,
              message: "Payment covered by organization prepaid quota",
              recipientName: project.recipientFullName,
            });
          }
        }
        
        // For video_card package (combined video + keepsake), check both quotas atomically
        if (packageTier === "video_card" && quota && quota.remainingVideos > 0 && quota.remainingKeepsakes > 0) {
          const success = await storage.useOrganizationVideoAndKeepsakeQuota(project.organizationId);
          
          if (success) {
            console.log(`[Stripe] Used org video+keepsake quota for project ${projectId}, org ${project.organizationId}`);
            
            await db
              .update(projects)
              .set({
                packageTier: "video_card",
                paymentStatus: "paid",
                paidAt: new Date(),
              })
              .where(eq(projects.id, projectId));

            if (shopifyService.isConfigured() && !project.shopifyOrderId) {
              try {
                const ownerProfile = project.ownerId ? await storage.getProfile(project.ownerId) : null;
                const customerEmail = ownerProfile?.email || undefined;
                const projectName = `${project.occasionType} for ${project.recipientFullName}`;

                const cardOrderLike = project.recipientAddressStreet ? {
                  shippingName: project.recipientFullName,
                  shippingAddress1: project.recipientAddressStreet,
                  shippingAddress2: null,
                  shippingCity: project.recipientAddressCity || "",
                  shippingState: project.recipientAddressState || "",
                  shippingZip: project.recipientAddressZip || "",
                  shippingCountry: project.recipientAddressCountry || "US",
                  priceInCents: 10000,
                } : {
                  shippingName: project.recipientFullName,
                  shippingAddress1: "Address pending",
                  shippingAddress2: null,
                  shippingCity: "Pending",
                  shippingState: "Pending",
                  shippingZip: "00000",
                  shippingCountry: "US",
                  priceInCents: 10000,
                };

                const shopifyResult = await shopifyService.createDraftOrderFromCardOrder(
                  cardOrderLike as any,
                  projectName,
                  customerEmail
                );

                await db
                  .update(projects)
                  .set({
                    shopifyOrderId: shopifyResult.orderId,
                    shopifyOrderNumber: shopifyResult.orderNumber,
                  })
                  .where(eq(projects.id, projectId));

                console.log(`[Shopify] Order created: ${shopifyResult.orderNumber} for org-quota video_card project ${projectId}`);
              } catch (shopifyError) {
                console.error(`[Shopify] Failed to create order for org-quota video_card project ${projectId}:`, shopifyError);
              }
            }

            return res.json({
              usedQuota: true,
              message: "Video card package covered by organization prepaid quota",
              recipientName: project.recipientFullName,
            });
          }
        }
      }

      const stripe = await getUncachableStripeClient();
      const amount = PACKAGE_PRICES[packageTier as keyof typeof PACKAGE_PRICES];
      const productName = PACKAGE_NAMES[packageTier as keyof typeof PACKAGE_NAMES];

      // Get or create a Stripe customer for this user
      const profile = await storage.getProfile(session.userId);
      let customerId = profile?.stripeCustomerId;
      
      if (!customerId && profile) {
        const customer = await stripe.customers.create({
          name: profile.fullName || undefined,
          metadata: {
            userId: session.userId,
            phone: profile.phone || "",
          },
        });
        customerId = customer.id;
        // Save customer ID to profile for future use
        await storage.updateProfileStripeCustomer(session.userId, customerId);
      }
      
      // If no profile exists, payment can still proceed but upsell won't be available
      if (!profile) {
        console.log(`[Stripe] Warning: No profile found for user ${session.userId} during checkout`);
      }

      const paymentIntent = await stripe.paymentIntents.create({
        amount,
        currency: "usd",
        customer: customerId || undefined, // Convert null to undefined for Stripe
        setup_future_usage: customerId ? "off_session" : undefined, // Only save payment method if customer exists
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
    } catch (error: any) {
      console.error("Error creating payment intent:", error?.message || error);
      console.error("Stack:", error?.stack);
      res.status(500).json({ message: "Failed to create payment intent", details: error?.message });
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

  // One-click upsell endpoint
  app.post("/api/checkout/upsell", async (req: Request, res: Response) => {
    try {
      const session = req.session as AuthenticatedSession;
      const { projectId, newPackageTier } = req.body;

      if (!session.userId) {
        return res.status(401).json({ message: "Authentication required" });
      }

      if (!projectId || !newPackageTier) {
        return res.status(400).json({ message: "Project ID and new package tier are required" });
      }

      if (!["pro", "video_card"].includes(newPackageTier)) {
        return res.status(400).json({ message: "Invalid upgrade tier" });
      }

      const project = await storage.getProject(projectId);
      if (!project) {
        return res.status(404).json({ message: "Project not found" });
      }

      if (project.ownerId !== session.userId) {
        return res.status(403).json({ message: "Not authorized" });
      }

      if (project.paymentStatus !== "paid") {
        return res.status(400).json({ message: "Initial payment not completed" });
      }

      const stripe = await getUncachableStripeClient();

      // Verify initial payment with Stripe
      if (project.stripePaymentIntentId) {
        const originalPaymentIntent = await stripe.paymentIntents.retrieve(project.stripePaymentIntentId);
        if (originalPaymentIntent.status !== "succeeded") {
          return res.status(400).json({ message: "Initial payment not verified" });
        }
      }

      // Calculate upgrade amount
      const currentTier = project.packageTier || "standard";
      const currentPrice = PACKAGE_PRICES[currentTier as keyof typeof PACKAGE_PRICES];
      const newPrice = PACKAGE_PRICES[newPackageTier as keyof typeof PACKAGE_PRICES];
      const upgradeAmount = newPrice - currentPrice;

      if (upgradeAmount <= 0) {
        return res.status(400).json({ message: "Invalid upgrade - new tier must be higher priced" });
      }

      // Get customer's saved payment method
      const profile = await storage.getProfile(session.userId);
      if (!profile?.stripeCustomerId) {
        return res.status(400).json({ message: "No saved payment method found" });
      }

      // Get the customer and their default payment method
      const customer = await stripe.customers.retrieve(profile.stripeCustomerId);
      if (customer.deleted) {
        return res.status(400).json({ message: "Customer account not found" });
      }

      // Try to use the default payment method first
      let paymentMethodId = customer.invoice_settings?.default_payment_method as string | null;
      
      // If no default, get the most recent saved payment method
      if (!paymentMethodId) {
        const paymentMethods = await stripe.paymentMethods.list({
          customer: profile.stripeCustomerId,
          type: "card",
          limit: 1,
        });

        if (paymentMethods.data.length === 0) {
          return res.status(400).json({ message: "No saved payment method found" });
        }
        paymentMethodId = paymentMethods.data[0].id;
      }
      const productName = PACKAGE_NAMES[newPackageTier as keyof typeof PACKAGE_NAMES];

      // Create and confirm payment intent for the upgrade amount
      const paymentIntent = await stripe.paymentIntents.create({
        amount: upgradeAmount,
        currency: "usd",
        customer: profile.stripeCustomerId,
        payment_method: paymentMethodId,
        off_session: true,
        confirm: true,
        metadata: {
          projectId,
          packageTier: newPackageTier,
          isUpsell: "true",
          originalTier: currentTier,
        },
        description: `Upgrade to ${productName} for ${project.recipientFullName}`,
      });

      if (paymentIntent.status === "succeeded") {
        // Update project with new tier
        await db
          .update(projects)
          .set({
            packageTier: newPackageTier as "standard" | "pro" | "video_card",
          })
          .where(eq(projects.id, projectId));

        console.log(`[Stripe] Upsell successful: ${currentTier} -> ${newPackageTier} for project ${projectId}`);

        res.json({
          success: true,
          message: "Upgrade successful!",
          newPackageTier,
          amountCharged: upgradeAmount,
        });
      } else {
        res.status(400).json({
          success: false,
          message: "Payment requires additional action",
          status: paymentIntent.status,
        });
      }
    } catch (error: any) {
      console.error("Error processing upsell:", error);
      
      // Handle card decline or payment failure
      if (error.type === "StripeCardError") {
        return res.status(400).json({
          success: false,
          message: error.message || "Card was declined",
        });
      }
      
      res.status(500).json({ message: "Failed to process upgrade" });
    }
  });

  // Get upsell offer info
  app.get("/api/checkout/upsell/:projectId", async (req: Request, res: Response) => {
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

      const currentTier = project.packageTier || "standard";
      let upsellTier: string | null = null;
      let upsellAmount = 0;

      // Determine upsell offer based on current tier
      if (currentTier === "standard") {
        upsellTier = "pro";
        upsellAmount = PACKAGE_PRICES.pro - PACKAGE_PRICES.standard;
      } else if (currentTier === "pro") {
        upsellTier = "video_card";
        upsellAmount = PACKAGE_PRICES.video_card - PACKAGE_PRICES.pro;
      }

      if (!upsellTier) {
        return res.json({ hasUpsell: false });
      }

      res.json({
        hasUpsell: true,
        currentTier,
        currentTierName: PACKAGE_NAMES[currentTier as keyof typeof PACKAGE_NAMES],
        upsellTier,
        upsellTierName: PACKAGE_NAMES[upsellTier as keyof typeof PACKAGE_NAMES],
        upsellAmount,
        recipientName: project.recipientFullName,
      });
    } catch (error) {
      console.error("Error getting upsell info:", error);
      res.status(500).json({ message: "Failed to get upsell info" });
    }
  });

  // Create checkout session for keepsake card order
  app.post("/api/card-orders/checkout", async (req: Request, res: Response) => {
    try {
      const session = req.session as AuthenticatedSession;
      const { projectId, shippingName, shippingAddress1, shippingAddress2, shippingCity, shippingState, shippingZip, shippingCountry } = req.body;

      if (!session.userId) {
        return res.status(401).json({ message: "Authentication required" });
      }

      if (!projectId || !shippingName || !shippingAddress1 || !shippingCity || !shippingState || !shippingZip) {
        return res.status(400).json({ message: "Project ID and shipping address are required" });
      }

      const project = await storage.getProject(projectId);
      if (!project) {
        return res.status(404).json({ message: "Project not found" });
      }

      if (project.ownerId !== session.userId) {
        return res.status(403).json({ message: "Not authorized" });
      }

      // Check if project belongs to an organization with prepaid keepsake quota
      if (project.organizationId) {
        const quota = await storage.getOrganizationQuota(project.organizationId);
        if (quota && quota.remainingKeepsakes > 0) {
          // Deduct from organization quota instead of charging
          const success = await storage.useOrganizationKeepsakeQuota(project.organizationId);
          if (success) {
            console.log(`[Stripe] Used org keepsake quota for project ${projectId}, org ${project.organizationId}`);
            
            // Create the card order and mark as paid via quota
            const cardOrder = await storage.createCardOrder({
              projectId,
              profileId: session.userId,
              priceInCents: 0, // Covered by quota
              shippingName,
              shippingAddress1,
              shippingAddress2: shippingAddress2 || null,
              shippingCity,
              shippingState,
              shippingZip,
              shippingCountry: shippingCountry || "US",
            });
            
            // Update order status to paid
            await storage.updateCardOrder(cardOrder.id, {
              status: "paid",
              paidAt: new Date(),
            });

            return res.json({
              usedQuota: true,
              orderId: cardOrder.id,
              message: "Keepsake card covered by organization prepaid quota",
            });
          }
        }
      }

      const stripe = await getUncachableStripeClient();
      // Use PUBLIC_BASE_URL for checkout redirects (canonical domain)
      const baseUrl = process.env.PUBLIC_BASE_URL?.replace(/\/$/, '') 
        || (process.env.REPLIT_DOMAINS?.split(",")[0] ? `https://${process.env.REPLIT_DOMAINS.split(",")[0]}` : "http://localhost:5000");

      // Get or create customer
      const profile = await storage.getProfile(session.userId);
      let customerId = profile?.stripeCustomerId;
      
      if (!customerId && profile) {
        const customer = await stripe.customers.create({
          name: profile.fullName || undefined,
          metadata: { userId: session.userId },
        });
        customerId = customer.id;
        await storage.updateProfileStripeCustomer(session.userId, customerId);
      }

      // Create the card order first with pending status
      const cardOrder = await storage.createCardOrder({
        projectId,
        profileId: session.userId,
        priceInCents: 10000,
        shippingName,
        shippingAddress1,
        shippingAddress2: shippingAddress2 || null,
        shippingCity,
        shippingState,
        shippingZip,
        shippingCountry: shippingCountry || "US",
      });

      // Create checkout session for the card
      const checkoutSession = await stripe.checkout.sessions.create({
        payment_method_types: ["card"],
        customer: customerId || undefined,
        line_items: [
          {
            price_data: {
              currency: "usd",
              product_data: {
                name: "Keepsake Video Card",
                description: `Physical video card for ${project.recipientFullName}'s ${project.occasionType}`,
              },
              unit_amount: 10000,
            },
            quantity: 1,
          },
        ],
        mode: "payment",
        success_url: `${baseUrl}/p/${projectId}?card_order=success&orderId=${cardOrder.id}`,
        cancel_url: `${baseUrl}/p/${projectId}?card_order=cancelled`,
        metadata: {
          cardOrderId: cardOrder.id,
          projectId,
          type: "keepsake_card",
        },
      });

      // Update card order with session ID
      await storage.updateCardOrder(cardOrder.id, {
        stripeSessionId: checkoutSession.id,
      });

      res.json({
        sessionId: checkoutSession.id,
        url: checkoutSession.url,
        orderId: cardOrder.id,
      });
    } catch (error) {
      console.error("Error creating card order checkout:", error);
      res.status(500).json({ message: "Failed to create checkout session" });
    }
  });

  // Purchase organization credits
  app.post("/api/organizations/:id/purchase-credits", async (req: Request, res: Response) => {
    try {
      const session = req.session as AuthenticatedSession;
      const { id: organizationId } = req.params;
      const { credits } = req.body;

      if (!session.userId) {
        return res.status(401).json({ message: "Authentication required" });
      }

      if (!credits || typeof credits !== "number" || credits < 1) {
        return res.status(400).json({ message: "Credits must be a positive number" });
      }

      // Verify user is an admin of the organization
      const member = await storage.getOrganizationMember(organizationId, session.userId);
      if (!member || member.role !== "admin") {
        return res.status(403).json({ message: "Only organization admins can purchase credits" });
      }

      const org = await storage.getOrganization(organizationId);
      if (!org) {
        return res.status(404).json({ message: "Organization not found" });
      }

      const stripe = await getUncachableStripeClient();
      const amountInCents = credits * 100; // 1 credit = $1

      const baseUrl = process.env.PUBLIC_BASE_URL?.replace(/\/$/, '') 
        || `${req.protocol}://${req.get("host")}`;

      const checkoutSession = await stripe.checkout.sessions.create({
        mode: "payment",
        payment_method_types: ["card"],
        line_items: [
          {
            price_data: {
              currency: "usd",
              product_data: {
                name: `${credits} Organization Credits`,
                description: `Credit balance for ${org.name}`,
              },
              unit_amount: amountInCents,
            },
            quantity: 1,
          },
        ],
        metadata: {
          type: "organization_credits",
          organizationId,
          credits: String(credits),
        },
        success_url: `${baseUrl}/org/${org.slug}?credits_purchased=${credits}`,
        cancel_url: `${baseUrl}/org/${org.slug}`,
      });

      console.log(`[Stripe] Credit purchase session created for org ${organizationId}: ${credits} credits`);
      res.json({ url: checkoutSession.url });
    } catch (error) {
      console.error("Error creating credit purchase session:", error);
      res.status(500).json({ message: "Failed to create checkout session" });
    }
  });

  // Get card orders for a project
  app.get("/api/card-orders/project/:projectId", async (req: Request, res: Response) => {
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

      const orders = await storage.getCardOrdersByProject(projectId);
      res.json(orders);
    } catch (error) {
      console.error("Error getting card orders:", error);
      res.status(500).json({ message: "Failed to get card orders" });
    }
  });

  // Get single card order
  app.get("/api/card-orders/:orderId", async (req: Request, res: Response) => {
    try {
      const session = req.session as AuthenticatedSession;
      const { orderId } = req.params;

      if (!session.userId) {
        return res.status(401).json({ message: "Authentication required" });
      }

      const order = await storage.getCardOrder(orderId);
      if (!order) {
        return res.status(404).json({ message: "Order not found" });
      }

      // Verify ownership through project
      if (order.profileId !== session.userId) {
        return res.status(403).json({ message: "Not authorized" });
      }

      res.json(order);
    } catch (error) {
      console.error("Error getting card order:", error);
      res.status(500).json({ message: "Failed to get card order" });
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
        const cardOrderId = session?.metadata?.cardOrderId;
        const orderType = session?.metadata?.type;

        // Handle organization credit purchase
        if (orderType === "organization_credits" && session?.payment_status === "paid") {
          const organizationId = session?.metadata?.organizationId;
          const creditsStr = session?.metadata?.credits;
          const credits = creditsStr ? parseInt(creditsStr, 10) : 0;
          const stripeSessionId = session?.id;

          if (organizationId && credits > 0) {
            // Atomic increment - prevents race conditions with concurrent purchases
            const [updated] = await db
              .update(organizations)
              .set({
                cardCreditsTotal: sql`COALESCE(${organizations.cardCreditsTotal}, 0) + ${credits}`,
                updatedAt: new Date(),
              })
              .where(eq(organizations.id, organizationId))
              .returning();

            if (updated) {
              console.log(`[Stripe] Added ${credits} credits to organization ${organizationId}. New total: ${updated.cardCreditsTotal}`);
            }
          }
        }
        // Handle keepsake card order payment
        else if (orderType === "keepsake_card" && cardOrderId && session?.payment_status === "paid") {
          await storage.updateCardOrder(cardOrderId, {
            status: "paid",
            stripePaymentIntentId: session.payment_intent as string,
            paidAt: new Date(),
          });
          console.log(`[Stripe] Keepsake card order paid: ${cardOrderId}`);

          // Send order to Shopify for fulfillment
          if (shopifyService.isConfigured()) {
            try {
              const cardOrder = await storage.getCardOrder(cardOrderId);
              if (cardOrder && !cardOrder.shopifyOrderId) {
                const project = cardOrder.projectId 
                  ? await storage.getProject(cardOrder.projectId)
                  : null;
                
                const customerEmail = session?.customer_details?.email || undefined;
                const projectName = project?.recipientFullName 
                  ? `${project.occasionType} for ${project.recipientFullName}`
                  : undefined;

                const shopifyResult = await shopifyService.createDraftOrderFromCardOrder(
                  cardOrder,
                  projectName,
                  customerEmail
                );

                await storage.updateCardOrder(cardOrderId, {
                  shopifyOrderId: shopifyResult.orderId,
                  shopifyOrderNumber: shopifyResult.orderNumber,
                });

                console.log(`[Shopify] Order created: ${shopifyResult.orderNumber} for card order ${cardOrderId}`);
              }
            } catch (shopifyError) {
              console.error(`[Shopify] Failed to create order for ${cardOrderId}:`, shopifyError);
            }
          }
        }
        // Handle regular project payment
        else if (projectId && session?.payment_status === "paid") {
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
          
          // Send email notification for new payment
          const project = await storage.getProject(projectId);
          if (project) {
            const ownerProfile = project.ownerId ? await storage.getProfile(project.ownerId) : null;
            notifyNewPayment({
              projectId,
              recipientFullName: project.recipientFullName,
              amount: session.amount_total || 0,
              tier: packageTier || "standard",
              ownerEmail: ownerProfile?.email
            }).catch(err => console.error("Failed to send payment notification:", err));

            if (packageTier === "video_card" && shopifyService.isConfigured() && !project.shopifyOrderId) {
              try {
                const customerEmail = session?.customer_details?.email || ownerProfile?.email || undefined;
                const projectName = `${project.occasionType} for ${project.recipientFullName}`;

                const shippingAddress = project.recipientAddressStreet ? {
                  shippingName: project.recipientFullName,
                  shippingAddress1: project.recipientAddressStreet,
                  shippingAddress2: null,
                  shippingCity: project.recipientAddressCity || "",
                  shippingState: project.recipientAddressState || "",
                  shippingZip: project.recipientAddressZip || "",
                  shippingCountry: project.recipientAddressCountry || "US",
                  priceInCents: session.amount_total || 10000,
                } : null;

                const cardOrderLike = shippingAddress || {
                  shippingName: project.recipientFullName,
                  shippingAddress1: "Address pending",
                  shippingAddress2: null,
                  shippingCity: "Pending",
                  shippingState: "Pending",
                  shippingZip: "00000",
                  shippingCountry: "US",
                  priceInCents: session.amount_total || 10000,
                };

                const shopifyResult = await shopifyService.createDraftOrderFromCardOrder(
                  cardOrderLike as any,
                  projectName,
                  customerEmail
                );

                await db
                  .update(projects)
                  .set({
                    shopifyOrderId: shopifyResult.orderId,
                    shopifyOrderNumber: shopifyResult.orderNumber,
                  })
                  .where(eq(projects.id, projectId));

                console.log(`[Shopify] Order created: ${shopifyResult.orderNumber} for video_card project ${projectId}`);
              } catch (shopifyError) {
                console.error(`[Shopify] Failed to create order for video_card project ${projectId}:`, shopifyError);
              }
            }
          }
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
          
          // Send email notification for new payment
          const project = await storage.getProject(projectId);
          if (project) {
            const ownerProfile = project.ownerId ? await storage.getProfile(project.ownerId) : null;
            notifyNewPayment({
              projectId,
              recipientFullName: project.recipientFullName,
              amount: paymentIntent.amount || 0,
              tier: packageTier || "standard",
              ownerEmail: ownerProfile?.email
            }).catch(err => console.error("Failed to send payment notification:", err));

            const freshProject = await storage.getProject(projectId);
            if (packageTier === "video_card" && shopifyService.isConfigured() && !freshProject?.shopifyOrderId) {
              try {
                const customerEmail = ownerProfile?.email || undefined;
                const projectName = `${project.occasionType} for ${project.recipientFullName}`;

                const shippingAddress = project.recipientAddressStreet ? {
                  shippingName: project.recipientFullName,
                  shippingAddress1: project.recipientAddressStreet,
                  shippingAddress2: null,
                  shippingCity: project.recipientAddressCity || "",
                  shippingState: project.recipientAddressState || "",
                  shippingZip: project.recipientAddressZip || "",
                  shippingCountry: project.recipientAddressCountry || "US",
                  priceInCents: paymentIntent.amount || 10000,
                } : null;

                const cardOrderLike = shippingAddress || {
                  shippingName: project.recipientFullName,
                  shippingAddress1: "Address pending",
                  shippingAddress2: null,
                  shippingCity: "Pending",
                  shippingState: "Pending",
                  shippingZip: "00000",
                  shippingCountry: "US",
                  priceInCents: paymentIntent.amount || 10000,
                };

                const shopifyResult = await shopifyService.createDraftOrderFromCardOrder(
                  cardOrderLike as any,
                  projectName,
                  customerEmail
                );

                await db
                  .update(projects)
                  .set({
                    shopifyOrderId: shopifyResult.orderId,
                    shopifyOrderNumber: shopifyResult.orderNumber,
                  })
                  .where(eq(projects.id, projectId));

                console.log(`[Shopify] Order created: ${shopifyResult.orderNumber} for video_card project ${projectId}`);
              } catch (shopifyError) {
                console.error(`[Shopify] Failed to create order for video_card project ${projectId}:`, shopifyError);
              }
            }
          }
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
