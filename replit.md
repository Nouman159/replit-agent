# 103Legacy - Group Video Gift Collection Platform

## Overview

103Legacy is a web application designed for collecting group video messages and compiling them into personalized gift compilations. The platform allows project owners to create projects for various occasions, invite contributors via shareable links, and manage the entire fulfillment workflow from an admin dashboard. Its primary purpose is to streamline the process of creating memorable video gifts for recipients, supporting occasions like birthdays and weddings.

## User Preferences

Preferred communication style: Simple, everyday language.

## System Architecture

### Core Design
The application uses a modern web stack with React 18 (TypeScript, Vite) for the frontend and Node.js with Express.js (TypeScript) for the backend. Data persistence is handled by PostgreSQL with Drizzle ORM. UI/UX is built with shadcn/ui on Radix UI, styled with Tailwind CSS, and includes animations via Framer Motion. The system supports a status-driven workflow for projects, from video collection to final compilation and delivery.

### Key Features
- **Project Management**: Owners create projects, define occasions, and set deadlines.
- **Contributor Interaction**: Public, token-based links enable video uploads/recordings without requiring contributor logins.
- **Admin Workflow**: An admin dashboard allows operators to track submissions, manage projects, and oversee compilation and delivery.
- **Guest Draft Flow**: Users can initiate and edit projects without immediate sign-up; projects are claimed upon authentication.
- **Campaign Landing Pages**: Marketing-focused landing pages (`/lp/:slug`) pre-fill project details based on campaign context.
- **Authentication**: Phone-based signup/login with SMS verification, managed sessions, and role-based access control.
- **Gift Wrap Animation**: Interactive unwrapping animation for compiled videos, personalizable with recipient names.
- **Scalability**: Includes database indexing, API rate limiting, background job queues for video compilation, and hourly cleanup jobs.

### Technical Implementations
- **Frontend**: React 18, Vite, Wouter for routing, TanStack React Query for state, shadcn/ui, Tailwind CSS, Framer Motion, react-dropzone.
- **Backend**: Node.js, Express.js, TypeScript, ESM modules, RESTful APIs with Zod validation, Drizzle ORM for PostgreSQL.
- **Data Model**: Core entities include profiles, projects, invitees, submissions, and an elaborate system for tracking workflow.
- **Video Processing**: Utilizes presigned URLs for direct client-to-cloud uploads and integrates FFmpeg for video compilation, including advanced features like slow motion effects and music synchronization for specific templates.
- **Premium Video Enhancements**: For premium package tiers (pro, video_card), compiled videos include automatic speech-to-text captions (via OpenAI Whisper) burned into the bottom of the video with white text styling, and a logo watermark (organization logo or 103Legacy default) in the top left corner.
- **SMS Group Feature**: AI-powered group messaging for welcome, submission notifications, and deadline reminders, leveraging Twilio.
- **TCPA-Compliant Reminders**: Opt-in required, throttled SMS reminders with "STOP" keyword handling.
- **Automatic Email Reminders**: Configurable email reminder system with master toggle and individual controls for deadline-based reminders (72h, 48h, 24h, 3h before deadline) and on-submission notifications. Reminder emails include contributor lists, deadline info, and contribute links.
- **Valentine's Day Template**: A specialized template for Valentine's Day projects featuring music-synced video compilation, 1-second highlight trimming, and optional slow-motion effects.
- **Keepsake Card Orders**: Physical video cards with built-in 1080p screens, orderable as an add-on for $100 with Stripe checkout and shipping address collection.

## External Dependencies

- **Database**: PostgreSQL (via `DATABASE_URL`), Drizzle ORM, connect-pg-simple (for session storage).
- **UI/Styling**: Radix UI, shadcn/ui, Tailwind CSS, Framer Motion, Lucide React (icons).
- **Build Tools**: Vite (frontend), esbuild (backend), TypeScript.
- **Form/Validation**: React Hook Form, Zod, drizzle-zod.
- **Cloud Storage**: Replit App Storage for scalable video uploads and object serving.
- **SMS**: Twilio for SMS notifications, verification, and group messaging.
- **Payments**: Stripe for payment processing, including embedded checkout, upsell flows, and webhook handling.