export const OCCASION_OPTIONS = [
  "Birthday",
  "Anniversary", 
  "Valentines",
  "Graduation",
  "Retirement",
  "Wedding",
  "Baby Shower",
  "Farewell",
  "Get Well Soon",
  "Thank You",
  "Special Occasion",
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
    accent: "text-[#08AAF4]",
    accentBg: "bg-[#08AAF4]",
    accentBgLight: "bg-[#08AAF4]/10",
    accentBorder: "border-[#08AAF4]/30",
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
