# Design Guidelines: Video Gift Celebration Platform

## Design Approach

**Reference-Based: Luxury E-commerce + Social Warmth**

Drawing inspiration from Airbnb's emotional storytelling, Toast's celebratory UI, and high-end invitation platforms like Paperless Post. The design emphasizes warmth, celebration, and ease of gifting with sophisticated, elegant touches that make users feel the specialness of their occasions.

**Core Principles:**
- Emotional warmth through generous spacing and soft treatments
- Celebratory without being childish - sophisticated joy
- Clear hierarchy that guides users through complex multi-step processes
- Video content as hero elements throughout

---

## Typography System

**Font Families (Google Fonts):**
- **Display/Headlines**: Playfair Display (serif, elegant, celebratory)
- **Body/UI**: Inter (clean, highly legible for dashboard/forms)

**Type Scale:**
- Hero Headlines: text-5xl to text-7xl, font-serif, font-semibold
- Section Titles: text-3xl to text-4xl, font-serif, font-medium
- Card Titles: text-xl to text-2xl, font-sans, font-semibold
- Body Text: text-base to text-lg, font-sans, leading-relaxed
- UI Labels: text-sm, font-sans, font-medium, uppercase tracking-wide
- Metadata: text-sm, font-sans

---

## Layout & Spacing System

**Spacing Units:** Consistently use Tailwind units of 4, 6, 8, 12, 16, 20, 24 for predictable rhythm.

**Containers:**
- Full-width sections: w-full with max-w-7xl centered
- Content sections: max-w-6xl
- Dashboard content: max-w-screen-2xl for data density
- Form content: max-w-2xl

**Section Padding:**
- Desktop: py-20 to py-32
- Tablet: py-16
- Mobile: py-12

**Grid Systems:**
- Feature showcase: grid-cols-1 md:grid-cols-2 lg:grid-cols-3, gap-8
- Dashboard cards: grid-cols-1 lg:grid-cols-2 xl:grid-cols-3, gap-6
- Contributor tiles: grid-cols-2 md:grid-cols-4 lg:grid-cols-6, gap-4

---

## Core Components

### Navigation
**Public Header:** Fixed, backdrop-blur with subtle shadow. Logo left, main nav center (How It Works, Occasions, Pricing), CTA buttons right (Sign In + primary "Create Gift"). Height h-20.

**Dashboard Header:** Persistent top bar with project title/breadcrumb left, quick actions center (Invite Contributors, Preview), account dropdown right.

### Hero Section
**Layout:** Full-screen asymmetric split (60/40). Left: Large headline + subheadline + dual CTA buttons (Create Your First Gift + Watch Example). Right: Embedded video player showing example celebration video with elegant rounded border and subtle shadow.

**Image Note:** Use large hero video player/preview (not static image) to immediately demonstrate the product. Fallback to high-quality lifestyle image showing people celebrating together if video unavailable.

### Dashboard Components

**Project Cards:** Elevated cards (shadow-lg) with video thumbnail top, occasion badge overlay, project title, contributor count, completion status bar, and action menu (Edit, Share, View). Hover lifts slightly.

**Video Upload Zone:** Dashed border area, large upload icon, drag-drop text, file requirements below. Active state shows progress bar with percentage and contributor name.

**Contributor Management Panel:** Table view with avatar, name, status badge (Invited/Uploaded/Viewed), video preview thumbnail, timestamp, action buttons (Remind, Remove). Includes bulk selection and SMS invite modal trigger.

**Package Selection Cards:** Three-tier pricing display in horizontal cards. Each shows package name, video limit, contributor limit, storage, price prominently, feature checklist, and selection button. Active package has elevated treatment.

### Forms & Inputs

**Input Fields:** Large touch targets (h-12 to h-14), rounded-lg borders, focus states with ring treatment, labels above with helper text below in muted text.

**SMS Invite Modal:** Centered overlay, contact selection interface with search, phone number inputs with country code selector, personalized message textarea, preview pane showing how invite appears, send button.

**Video Player:** Custom controls with elegant play button, timeline scrubber, volume, fullscreen. Contributors show as thumbnail row below player that jumps to their segment on click.

### CTAs & Buttons

**Primary Buttons:** Large (px-8 py-4), rounded-full, font-semibold. When on images, use backdrop-blur-md with semi-transparent background.

**Secondary Buttons:** Outlined with hover fill transition.

**Icon Buttons:** Circular (w-10 h-10), centered icon, subtle background.

---

## Page Layouts

### Marketing Landing Page (5 Sections)

1. **Hero:** Video demonstration + headline
2. **How It Works:** Three-step visual process with icons and example screenshots
3. **Occasions Gallery:** Masonry grid of celebration types (birthdays, weddings, retirements) with imagery
4. **Social Proof:** Testimonial cards with user photos, celebration types, and quotes in decorative quotation marks
5. **Pricing + CTA:** Package comparison table leading to prominent sign-up

### Dashboard (3 Main Views)

1. **Projects Overview:** Grid of video gift cards, "Create New" prominent card, filters/search bar
2. **Project Detail:** Video preview large, contributor grid below, timeline of activity, invite/share actions sidebar
3. **Package Management:** Current plan highlight, usage meters (videos/storage), upgrade prompts

---

## Images Strategy

**Hero Section:** Large embedded video player (16:9 aspect ratio) showing example celebration compilation - essential for demonstrating product value immediately.

**Occasion Cards:** Authentic celebration photography - people embracing, candles being blown out, champagne toasts - not stock clichés.

**Contributor Avatars:** Circular cropped user photos throughout dashboard for personal connection.

**Empty States:** Warm illustrations (not photos) for zero-data states - gentle encouragement to upload first video.

**No generic stock photos** - every image should feel personal and authentic to celebration moments.