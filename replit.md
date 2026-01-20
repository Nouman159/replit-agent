# 103Legacy - Group Video Gift Collection Platform

## Overview

103Legacy is a production-ready web application for collecting group video messages and compiling them into gift compilations. The platform enables project owners to create video collection projects for recipients (birthdays, weddings, etc.), invite contributors via shareable links, and manage the fulfillment workflow through an admin dashboard.

Key features:
- Project owners create projects for recipients with occasion details and deadlines
- Contributors upload/record videos via token-based public links (no login required)
- Admin/VA operators manage projects, track submissions, and handle fulfillment workflow
- Status tracking from collection through compilation, review, and delivery

## User Preferences

Preferred communication style: Simple, everyday language.

## System Architecture

### Frontend Architecture
- **Framework**: React 18 with TypeScript, using Vite as the build tool
- **Routing**: Wouter for lightweight client-side routing
- **State Management**: TanStack React Query for server state and caching
- **UI Components**: shadcn/ui component library built on Radix UI primitives
- **Styling**: Tailwind CSS with custom design tokens for theming (light/dark mode support)
- **Animations**: Framer Motion for page transitions and UI effects
- **File Uploads**: react-dropzone for drag-and-drop video uploads

### Backend Architecture
- **Runtime**: Node.js with Express.js server
- **Language**: TypeScript with ESM modules
- **API Design**: RESTful endpoints with Zod schema validation
- **Database ORM**: Drizzle ORM with PostgreSQL dialect
- **Build Process**: esbuild for server bundling, Vite for client bundling

### Data Storage
- **Database**: PostgreSQL with Drizzle ORM
- **Schema Location**: `shared/schema.ts` contains all table definitions
- **Migrations**: Drizzle Kit manages database migrations in `/migrations`

### Core Data Entities
- **profiles**: User accounts with roles (owner, admin, va)
- **projects**: Video collection projects with status workflow
- **project_tokens**: Shareable tokens for public contributor access
- **invitees**: Invited contributors with submission tracking
- **submissions**: Video uploads with processing status
- **prompt_questions**: Configurable questions for contributors
- **admin_tasks**: Workflow tasks for fulfillment operators
- **message_log**: Email/SMS communication tracking
- **verification_codes**: Phone verification codes for authentication

### API Structure
- Auth routes (`/api/auth/*`): Phone-based signup, login, verification
- Public routes (`/api/public/*`): Token-based access for contributors
- Project routes (`/api/projects/*`): Owner project management
- Admin routes (`/api/admin/*`): Dashboard and task management
- Route definitions centralized in `shared/routes.ts` with Zod validation

### Authentication System
- **Phone-based auth**: Users sign up with name + phone number
- **SMS verification**: 6-digit codes with 10-minute expiry (currently logs to console)
- **Session management**: express-session with PostgreSQL store (connect-pg-simple)
- **Protected actions**: Sharing project links, uploads require authentication
- **Auth pages**: /signup, /login, /verify with redirect support
- **Auth hook**: `useAuth()` hook provides `user`, `isAuthenticated`, `isLoading`

### Guest Draft Flow
- Users can create and edit projects WITHOUT signing in first
- Draft projects created via `POST /api/projects/draft` with `ownerId: null`
- Session stores `draftProjectId` to authorize draft edits
- Basic editing (recipient, occasion, deadline, message, prompts) works without auth
- Sharing, uploads, and advanced features require authentication
- When user signs in/up, draft project is automatically claimed and associated with their account
- PATCH endpoint only allows edits if: user owns project OR session.draftProjectId matches

### Project Status Workflow
Projects progress through: `collecting` → `ready_to_finalize` → `compiling` → `review_sent` → `approved` → `shipped` → `completed`

### Campaign Landing Pages
Marketing campaign system for targeted landing pages:
- **Database**: `campaigns` table with slug, title, subtitle, description, occasionType, heroImageUrl, ctaText, isActive
- **Routes**: `/lp/:slug` renders campaign landing page, pre-fills occasion when user starts project
- **API Endpoints**:
  - `GET /api/campaigns/:slug` - Fetch active campaign by slug
  - `GET /api/campaigns` - List all campaigns
  - `POST /api/campaigns` - Create campaign (admin only)
  - `PATCH /api/campaigns/:slug` - Update campaign (admin only, validates with updateCampaignSchema)
- **Admin UI**: Campaigns section in AdminDashboard.tsx with list view and edit modal
- **Edit Fields**: Title, subtitle, description, CTA text, occasion type, hero image URL, active status
- **Pre-seeded Campaigns**: 60th-birthday, valentines, retirement, wedding
- **Usage**: Run ads pointing to `/lp/60th-birthday` etc., users land on themed page and start pre-filled project

## External Dependencies

### Database
- **PostgreSQL**: Primary database via `DATABASE_URL` environment variable
- **Drizzle ORM**: Type-safe database operations with PostgreSQL adapter
- **connect-pg-simple**: PostgreSQL session storage for Express

### UI Libraries
- **Radix UI**: Accessible component primitives (dialog, dropdown, tabs, etc.)
- **shadcn/ui**: Pre-built component implementations
- **Tailwind CSS**: Utility-first CSS framework
- **Framer Motion**: Animation library
- **Lucide React**: Icon library

### Build & Development
- **Vite**: Frontend build tool with HMR
- **esbuild**: Fast TypeScript/JavaScript bundler for server
- **TypeScript**: Type checking across the codebase

### Form & Validation
- **React Hook Form**: Form state management
- **Zod**: Schema validation for API requests/responses
- **drizzle-zod**: Generate Zod schemas from Drizzle tables

### Cloud Video Storage (App Storage)
- **Replit App Storage**: Cloud-based file storage for scalable video uploads
- **Storage Module**: `server/replit_integrations/object_storage/`
  - `objectStorage.ts`: GCS client, presigned URL generation
  - `objectAcl.ts`: Access control utilities
  - `routes.ts`: Object serving endpoints at `/objects/*`
- **Upload Flow (Presigned URLs)**:
  1. Client requests presigned URL via `POST /api/videos/request-upload-url`
  2. Client uploads directly to cloud storage using presigned URL
  3. Client submits metadata with cloud object path (`/objects/uploads/uuid`)
- **Video Playback**: Videos served from `/objects/*` route
- **FFmpeg Integration**: Cloud videos are downloaded to temp files for compilation
- **Helper Function**: `getLocalVideoPath()` handles cloud vs local video paths
- **Environment Variables**: `DEFAULT_OBJECT_STORAGE_BUCKET_ID`, `PRIVATE_OBJECT_DIR`, `PUBLIC_OBJECT_SEARCH_PATHS`

### Active Integrations
- **Twilio**: SMS notifications for authentication and contributor invites
  - Integration module: `server/replit_integrations/twilio/twilioClient.ts`
  - Uses Replit connector for secure credential management
  - Functions: `sendSMS()`, `getTwilioClient()`, `getTwilioFromPhoneNumber()`
  - Used for: Verification codes (signup/login), contributor invites, SMS group welcome messages

- **Stripe**: Payment processing for keepsake packages
  - Integration module: `server/replit_integrations/stripe/`
    - `stripeClient.ts`: Stripe client initialization via Replit connector with stripe-replit-sync
    - `webhookHandlers.ts`: Webhook processing with stripe-replit-sync (managed webhooks)
    - `routes.ts`: Payment intent creation and webhook handling
  - **Package Tiers**:
    - Standard ($20): Digital vertical montage compilation
    - Pro Edit ($35): Captions, music & transitions
    - Video Card ($100): Premium linen card with 1080p screen
  - **Database Fields**: `packageTier`, `paymentStatus`, `stripeSessionId`, `stripePaymentIntentId`, `paidAt` on projects table
  - **Embedded Checkout Flow** (with Apple Pay/Google Pay):
    1. User selects package on ProjectDashboard and clicks "Finalize & Pay"
    2. User redirected to `/checkout/:projectId/:packageTier` (embedded checkout page)
    3. Backend creates payment intent via `POST /api/checkout/create-payment-intent`
    4. Stripe Elements renders PaymentElement for card entry
    5. PaymentRequestButtonElement shows Apple Pay/Google Pay when available on device
    6. On success, user lands on `/checkout/success` with confetti animation
    7. Stripe webhook updates project payment status to "paid"
  - **Checkout Components**:
    - `EmbeddedCheckout.tsx`: Full checkout page with Stripe Elements
    - Uses `stripe.paymentRequest()` for Apple Pay/Google Pay detection
    - Falls back to card payment form when express checkout unavailable
  - **Webhook Events Handled**: `payment_intent.succeeded`, `checkout.session.expired`, `charge.refunded`
  - **Security**: Requires authenticated session and project ownership for checkout
  - **One-Click Upsell Flow**:
    1. After successful payment, user is redirected to `/checkout/upsell/:projectId`
    2. Upsell page shows upgrade offer based on current tier (Standard→Pro or Pro→Video Card)
    3. User can accept (one-click charge using saved payment method) or decline
    4. On accept, backend charges only the price difference using off-session payment
    5. On decline, user goes to success page
  - **Upsell Endpoints**:
    - `GET /api/checkout/upsell/:projectId` - Get available upsell offer for project
    - `POST /api/checkout/upsell` - Process one-click upsell charge
  - **Upsell Security**: Verifies initial payment intent succeeded, checks project ownership, validates payment method exists
  - **Stripe Customer Storage**: `stripeCustomerId` field on profiles table for saved payment methods

### Planned Integrations
- **Resend**: Transactional email service (not yet configured)

### SMS Group Feature
The platform includes an AI-powered group text messaging feature that:
- Sends welcome messages when group is created
- Notifies group when someone submits a video (FOMO updates)
- Sends deadline reminders automatically
- Database tables: `sms_group_members`, `sms_messages`
- Twilio integration sends actual SMS messages

### TCPA-Compliant SMS Reminder System
The platform includes a TCPA-compliant reminder system for contributors:
- **Opt-In Required**: Contributors must explicitly opt-in to receive reminders (stored in `reminderOptIn` field)
- **Throttling Rules**:
  - Maximum 3 reminders per contributor (`reminderCount` field)
  - 24-hour cooldown between reminders (`lastRemindedAt` field)
- **STOP Keyword Handling**:
  - Twilio webhook at `/api/webhooks/twilio/incoming` processes incoming SMS
  - Signature verification using X-Twilio-Signature header (enforced in production)
  - STOP keyword sets `reminderOptIn=false` for all matching invitees
- **API Endpoints**:
  - `POST /api/projects/:id/send-reminders` - Send reminders to eligible invitees
  - `GET /api/projects/:id/reminder-status` - Get count of eligible invitees
- **Phone Normalization**: Last 10 digits used for consistent matching across formats
- **Storage Methods**:
  - `getEligibleInviteesForReminder(projectId)` - Filters by opt-in, phone exists, not submitted, count < 3, cooldown passed
  - `getInviteesByPhone(phone)` - Finds invitees by normalized phone for STOP handling
  - `updateInvitee(id, updates)` - Updates opt-in status and reminder counts
- **All messages include**: "Reply STOP to opt out" for compliance

### Valentine's Day Template Feature
Special music-synced video template for Valentine's Day projects:
- Activated when occasion is "Valentines" - project owners can opt-in via dashboard
- Project owners upload videos from camera roll, then use VideoTrimmer to select 1-second highlight moments
- Schema: `useValentineTemplate` (boolean) on projects, `trimStartMs`/`trimDurationMs`/`slowMotion` on submissions, `compiledVideoUrl` on projects
- FFmpeg compilation endpoint: `POST /api/projects/:id/compile-valentine`
  - Trims each clip to selected 1-second segment (muted, video only)
  - Normalizes to 720x1280 (9:16 portrait)
  - Concatenates clips into silent video
  - Overlays fixed 21-second audio track (trimmed to match video length)
  - Saves compiled video URL to project
- Audio track: `attached_assets/ssstik.io_1766178598829_1768257551088.mp3`
- VideoPreviewPlayer: Hides play button until compiled, then plays the compiled video
- **Slow Motion Effect**: Clips with `slowMotion: true` are processed at 50% speed with optical flow interpolation
  - Uses 0.5s of source footage, slowed to produce 1s output (more source = smoother result)
  - FFmpeg filter chain: `scale,pad,setpts=2*PTS,minterpolate=fps=60:mi_mode=mci:mc_mode=aobmc:me_mode=bidir:vsbmc=1,trim=duration=1,setpts=PTS-STARTPTS`
  - Toggle button appears on hover in clip grid (Timer icon), pink when enabled
  - API endpoint: `PATCH /api/submissions/:id/slow-motion` with `{ slowMotion: boolean }`

### Gift Wrap Animation Feature
Interactive unwrapping animation for compiled videos:
- Champagne gold (#C9A36A) wrapping paper with shimmer effect
- Deep red ribbon and bow decoration
- Confetti explosion (50 pieces) on unwrap
- "Tap to unwrap" prompt with recipient name personalization
- Component: `client/src/components/GiftWrapAnimation.tsx`
- Wraps VideoPreviewPlayer in ProjectDashboard when compiledVideoUrl exists
- Auto-resets when a new video compilation is ready

### Dashboard Component Organization
Shared constants and helper components extracted to `client/src/components/dashboard/`:
- `DashboardContext.tsx`: OCCASION_OPTIONS, PREDEFINED_PROMPTS, THEME_STYLES, getDefaultWhyMessage
- `ValentineTemplateSection.tsx`: Valentine template UI (created but not yet integrated)
- `index.ts`: Barrel file for clean imports via `@/components/dashboard`
- `components/`: Extracted helper components for better maintainability
  - `MediaCollector.tsx`: Video upload/camera recording component
  - `VideoPreviewPlayer.tsx`: Video playback with gift wrap animation
  - `ContributorsList.tsx`: Invitee management and submission tracking
  - `PackageOption.tsx`: Pricing tier selection cards
- ProjectDashboard.tsx (~2,400 lines) imports constants and components from this module

### Scalability Improvements (30K+ users)
Infrastructure optimizations for production scale:
- **Database Indexes**: Added indexes on all foreign keys and frequently queried columns (projectId, ownerId, phone)
- **Rate Limiting**: Express rate-limit middleware with tiered limits:
  - General API: 100 requests/minute
  - Auth endpoints: 10 requests/15 minutes  
  - Upload endpoints: 20 requests/minute
  - Compilation endpoints: 5 requests/5 minutes
- **Cleanup Jobs**: Hourly job removes expired verification codes from database
- **Database Monitoring**: `GET /api/admin/database-stats` endpoint returns database size, table sizes, row counts
- **Compilation Queue**: Background job queue for video compilation (server/jobs/compilationQueue.ts)
- **Database Limit**: Replit PostgreSQL has 10GB limit - current usage ~9MB (plenty of headroom)