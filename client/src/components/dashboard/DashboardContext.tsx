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
    bg: "bg-[#FAF7F2]",
    headerBg: "bg-white/95",
    accent: "text-rose-700",
    accentBg: "bg-rose-700",
    accentBgLight: "bg-rose-50",
    accentBorder: "border-rose-200",
    titleFont: "font-sans",
    bodyFont: "font-sans",
    cardBg: "bg-white",
    cardBgLight: "bg-white/80",
    textPrimary: "text-gray-800",
    textSecondary: "text-gray-600",
  },
  elegant: {
    name: "Elegant",
    bg: "bg-[#F5F0EA]",
    headerBg: "bg-white/95",
    accent: "text-amber-700",
    accentBg: "bg-amber-700",
    accentBgLight: "bg-amber-50",
    accentBorder: "border-amber-200",
    titleFont: "font-serif",
    bodyFont: "font-sans",
    cardBg: "bg-white",
    cardBgLight: "bg-white/80",
    textPrimary: "text-gray-800",
    textSecondary: "text-gray-600",
  },
};
