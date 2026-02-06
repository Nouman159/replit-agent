export const OCCASION_OPTIONS = [
  "Birthday",
  "Anniversary",
  "Work Anniversary",
  "Wedding",
  "Engagement",
  "Graduation",
  "Retirement",
  "Baby Shower",
  "Valentines",
  "Mother's Day",
  "Father's Day",
  "Thank You",
  "Get Well Soon",
  "Farewell",
  "Other",
];

export const PREDEFINED_PROMPTS = [
  "Share why you love them",
  "Share what you admire about them",
  "Share how they have impacted you",
  "Share your favorite memory with them",
  "Share a story that shows your relationship",
  "Wish them congratulations",
];

export const getDefaultWhyMessage = (recipientName: string, occasion: string) => {
  const occasionLower = occasion?.toLowerCase() || "special occasion";
  
  if (recipientName && recipientName.trim()) {
    return `We're celebrating ${recipientName}'s ${occasionLower} and want to surprise them with video messages from family and friends!`;
  }
  
  const vowels = ['a', 'e', 'i', 'o', 'u'];
  const article = vowels.includes(occasionLower.charAt(0)) ? 'an' : 'a';
  
  return `We're celebrating ${article} ${occasionLower} and want to surprise the guest of honor with video messages from family and friends!`;
};

export const BUNDLED_COVER_PATHS = [
  "/covers/birthday-1.png",
  "/covers/birthday-2.png",
  "/covers/wedding-1.png",
  "/covers/wedding-2.png",
  "/covers/graduation-1.png",
  "/covers/graduation-2.png",
  "/covers/holiday-1.png",
  "/covers/holiday-2.png",
  "/covers/celebration-1.png",
  "/covers/elegant-1.png",
  "/covers/mothers-day-1.png",
  "/covers/fathers-day-1.png",
  "/covers/baby-shower-1.png",
  "/covers/anniversary-1.png",
  "/covers/retirement-1.png",
  "/covers/engagement-1.png",
  "/covers/valentines-1.png",
  "/covers/get-well-1.png",
  "/covers/farewell-1.png",
  "/covers/work-anniversary-1.png",
  "/covers/thank-you-1.png",
];

export function isBundledCover(imageUrl: string | null): boolean {
  if (!imageUrl) return false;
  if (BUNDLED_COVER_PATHS.some(path => imageUrl.includes(path))) return true;
  if (imageUrl.includes("/public-objects/uploads/")) return true;
  return false;
}

export function getDefaultCoverForOccasion(occasionType: string): string | null {
  const normalizedOccasion = occasionType.toLowerCase();

  if (normalizedOccasion.includes("mother")) return "/covers/mothers-day-1.png";
  if (normalizedOccasion.includes("father")) return "/covers/fathers-day-1.png";
  if (normalizedOccasion.includes("baby") || normalizedOccasion.includes("shower")) return "/covers/baby-shower-1.png";
  if (normalizedOccasion.includes("valentine")) return "/covers/valentines-1.png";
  if (normalizedOccasion.includes("engagement")) return "/covers/engagement-1.png";
  if (normalizedOccasion.includes("retirement")) return "/covers/retirement-1.png";
  if (normalizedOccasion.includes("farewell") || normalizedOccasion.includes("goodbye")) return "/covers/farewell-1.png";
  if (normalizedOccasion.includes("get well") || normalizedOccasion.includes("getwell")) return "/covers/get-well-1.png";
  if (normalizedOccasion.includes("work anniversary")) return "/covers/work-anniversary-1.png";
  if (normalizedOccasion.includes("thank")) return "/covers/thank-you-1.png";
  if (normalizedOccasion.includes("anniversary")) return "/covers/anniversary-1.png";
  if (normalizedOccasion.includes("birthday")) return "/covers/birthday-1.png";
  if (normalizedOccasion.includes("wedding")) return "/covers/wedding-1.png";
  if (normalizedOccasion.includes("graduation")) return "/covers/graduation-1.png";
  if (normalizedOccasion.includes("christmas") || normalizedOccasion.includes("holiday")) return "/covers/holiday-1.png";

  return "/covers/celebration-1.png";
}

export type ThemeStyle = "classic" | "elegant";

export const THEME_STYLES: Record<ThemeStyle, {
  name: string;
  bg: string;
  headerBg: string;
  accent: string;
  accentBg: string;
  accentBgLight: string;
  accentBorder: string;
  titleFont: string;
  bodyFont: string;
  cardBg: string;
  cardBgLight: string;
  textPrimary: string;
  textSecondary: string;
}> = {
  classic: {
    name: "Classic",
    bg: "bg-[#F7F3ED]",
    headerBg: "bg-white/80",
    accent: "text-[#C9A36A]",
    accentBg: "bg-[#C9A36A]",
    accentBgLight: "bg-[#C9A36A]/10",
    accentBorder: "border-[#C9A36A]/30",
    titleFont: "font-serif",
    bodyFont: "font-sans",
    cardBg: "bg-white",
    cardBgLight: "bg-white/50",
    textPrimary: "text-[#0B0B0B]",
    textSecondary: "text-gray-600",
  },
  elegant: {
    name: "Elegant",
    bg: "bg-[#1a1a2e]",
    headerBg: "bg-[#16213e]/80",
    accent: "text-[#E8D5B7]",
    accentBg: "bg-[#E8D5B7]",
    accentBgLight: "bg-[#E8D5B7]/10",
    accentBorder: "border-[#E8D5B7]/30",
    titleFont: "font-serif italic",
    bodyFont: "font-light",
    cardBg: "bg-[#16213e]",
    cardBgLight: "bg-[#16213e]/50",
    textPrimary: "text-white",
    textSecondary: "text-gray-300",
  },
};
