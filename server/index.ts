import express, { type Request, Response, NextFunction } from "express";
import session from "express-session";
import pgSession from "connect-pg-simple";
import pg from "pg";
import rateLimit from "express-rate-limit";
import helmet from "helmet";
import compression from "compression";
import { registerRoutes } from "./routes";
import { serveStatic } from "./static";
import { createServer } from "http";

const app = express();

// Canonical domain redirect - redirect all non-canonical hosts to 103legacy.com
// This must run BEFORE all other routes to ensure consistency
const CANONICAL_HOST = "103legacy.com";
app.use((req, res, next) => {
  // Only redirect in production
  if (process.env.NODE_ENV !== "production") {
    return next();
  }
  
  // Get the actual host (respecting x-forwarded-host for proxied requests)
  let host = (req.headers['x-forwarded-host'] as string || req.headers.host || '').split(':')[0];
  
  // Normalize www to non-www
  if (host.startsWith('www.')) {
    host = host.slice(4);
  }
  
  // Skip if already on canonical host (prevent redirect loops)
  if (host === CANONICAL_HOST) {
    return next();
  }
  
  // Only exempt Stripe webhooks - they must work on the Replit domain for initial setup
  if (req.path === '/api/stripe/webhook') {
    return next();
  }
  
  // Build canonical URL preserving path and query string
  const canonicalUrl = `https://${CANONICAL_HOST}${req.originalUrl}`;
  
  // 301 permanent redirect to canonical domain
  return res.redirect(301, canonicalUrl);
});

// Enable gzip compression for all responses (reduces transfer size by 60-80%)
app.use(compression({
  level: 6, // Balanced compression level (1-9, higher = more compression but slower)
  threshold: 1024, // Only compress responses larger than 1KB
  filter: (req, res) => {
    // Don't compress if client doesn't accept it
    if (req.headers['x-no-compression']) return false;
    // Use compression's default filter (compresses text-based content)
    return compression.filter(req, res);
  },
}));

// Security headers with Helmet
app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      scriptSrc: ["'self'", "'unsafe-inline'", "'unsafe-eval'", "https://js.stripe.com"],
      styleSrc: ["'self'", "'unsafe-inline'", "https://fonts.googleapis.com"],
      fontSrc: ["'self'", "https://fonts.gstatic.com"],
      imgSrc: ["'self'", "data:", "blob:", "https:"],
      mediaSrc: ["'self'", "blob:", "https:"],
      connectSrc: ["'self'", "wss:", "https:", "https://api.stripe.com"],
      frameSrc: ["'self'", "https://js.stripe.com", "https://hooks.stripe.com"],
      objectSrc: ["'none'"],
      upgradeInsecureRequests: [],
    },
  },
  crossOriginEmbedderPolicy: false,
  crossOriginResourcePolicy: { policy: "cross-origin" },
}));

const httpServer = createServer(app);

// Trust proxy for secure cookies and rate limiting behind reverse proxy (Replit)
app.set("trust proxy", 1);

// Session configuration
const PostgresStore = pgSession(session);
const pgPool = new pg.Pool({
  connectionString: process.env.DATABASE_URL,
});

const sessionSecret = process.env.SESSION_SECRET;
if (process.env.NODE_ENV === "production" && !sessionSecret) {
  throw new Error("SESSION_SECRET environment variable is required in production");
}

app.use(
  session({
    store: new PostgresStore({
      pool: pgPool,
      createTableIfMissing: true,
    }),
    secret: sessionSecret || "development-secret-change-me",
    resave: false,
    saveUninitialized: false,
    cookie: {
      secure: process.env.NODE_ENV === "production",
      httpOnly: true,
      sameSite: "lax",
      maxAge: 30 * 24 * 60 * 60 * 1000, // 30 days
    },
  })
);

declare module "http" {
  interface IncomingMessage {
    rawBody: Buffer;
  }
}

import { handleStripeWebhook, initStripe } from "./replit_integrations/stripe";
import { seedProductionData } from "./productionSeed";

// Initialize Stripe integration (run migrations and sync)
initStripe().catch(err => {
  console.error("Stripe initialization failed:", err.message);
  // Continue running - Stripe features will fail gracefully if not configured
});

// Seed production data (admin account and cover photos)
seedProductionData().catch(err => {
  console.error("Production seeding failed:", err.message);
});

app.post("/api/stripe/webhook", express.raw({ type: "application/json" }), async (req, res) => {
  const signature = req.headers["stripe-signature"];
  if (!signature) {
    return res.status(400).json({ error: "Missing stripe-signature" });
  }
  
  const sig = Array.isArray(signature) ? signature[0] : signature;
  const result = await handleStripeWebhook(req.body as Buffer, sig);
  
  if (result.success) {
    res.status(200).json({ received: true });
  } else {
    res.status(400).json({ error: result.error || "Webhook processing error" });
  }
});

app.use(
  express.json({
    verify: (req, _res, buf) => {
      req.rawBody = buf;
    },
  }),
);

app.use(express.urlencoded({ extended: false }));

// Rate limiting configuration
const generalLimiter = rateLimit({
  windowMs: 1 * 60 * 1000, // 1 minute
  max: 100, // 100 requests per minute
  message: { message: "Too many requests, please try again later" },
  standardHeaders: true,
  legacyHeaders: false,
});

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 30, // 30 auth attempts per 15 minutes
  message: { message: "Too many authentication attempts, please try again later" },
  standardHeaders: true,
  legacyHeaders: false,
});

const uploadLimiter = rateLimit({
  windowMs: 1 * 60 * 1000, // 1 minute
  max: 20, // 20 uploads per minute
  message: { message: "Too many uploads, please try again later" },
  standardHeaders: true,
  legacyHeaders: false,
});

const compileLimiter = rateLimit({
  windowMs: 5 * 60 * 1000, // 5 minutes
  max: 5, // 5 compilation requests per 5 minutes
  message: { message: "Too many compilation requests, please try again later" },
  standardHeaders: true,
  legacyHeaders: false,
});

// Apply rate limiters
app.use("/api/", generalLimiter);
app.use("/api/auth/", (req, res, next) => {
  if (req.method === "GET") return next();
  return authLimiter(req, res, next);
});
app.use("/api/videos/", uploadLimiter);
app.use(/\/api\/projects\/[^/]+\/request-upload-url/, uploadLimiter);
app.use(/\/api\/projects\/[^/]+\/submissions\/compile-preview/, compileLimiter);
app.use(/\/api\/projects\/[^/]+\/compile-valentine/, compileLimiter);

export function log(message: string, source = "express") {
  const formattedTime = new Date().toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
    second: "2-digit",
    hour12: true,
  });

  console.log(`${formattedTime} [${source}] ${message}`);
}

app.use((req, res, next) => {
  const start = Date.now();
  const path = req.path;
  let capturedJsonResponse: Record<string, any> | undefined = undefined;

  const originalResJson = res.json;
  res.json = function (bodyJson, ...args) {
    capturedJsonResponse = bodyJson;
    return originalResJson.apply(res, [bodyJson, ...args]);
  };

  res.on("finish", () => {
    const duration = Date.now() - start;
    if (path.startsWith("/api")) {
      let logLine = `${req.method} ${path} ${res.statusCode} in ${duration}ms`;
      if (capturedJsonResponse) {
        logLine += ` :: ${JSON.stringify(capturedJsonResponse)}`;
      }

      log(logLine);
    }
  });

  next();
});

(async () => {
  // Ensure critical tables exist (for production migrations)
  const { ensureCriticalTables } = await import("./db");
  await ensureCriticalTables();
  
  await registerRoutes(httpServer, app);

  app.use((err: any, _req: Request, res: Response, _next: NextFunction) => {
    const status = err.status || err.statusCode || 500;
    const message = err.message || "Internal Server Error";

    res.status(status).json({ message });
    throw err;
  });

  // importantly only setup vite in development and after
  // setting up all the other routes so the catch-all route
  // doesn't interfere with the other routes
  if (process.env.NODE_ENV === "production") {
    serveStatic(app);
  } else {
    const { setupVite } = await import("./vite");
    await setupVite(httpServer, app);
  }

  // ALWAYS serve the app on the port specified in the environment variable PORT
  // Other ports are firewalled. Default to 5000 if not specified.
  // this serves both the API and the client.
  // It is the only port that is not firewalled.
  const port = parseInt(process.env.PORT || "5000", 10);
  httpServer.listen(
    {
      port,
      host: "0.0.0.0",
      reusePort: true,
    },
    () => {
      log(`serving on port ${port}`);
    },
  );
})();
