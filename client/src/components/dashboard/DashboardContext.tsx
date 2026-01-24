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
    name: "Cyberpunk",
    bg: "bg-[#0a1628]",
    headerBg: "bg-[#0a1628]/95",
    accent: "text-cyan-400",
    accentBg: "bg-gradient-to-r from-cyan-500 to-blue-600",
    accentBgLight: "bg-cyan-500/10",
    accentBorder: "border-cyan-500/30",
    titleFont: "font-sans",
    bodyFont: "font-sans",
    cardBg: "bg-[#0f1c30]",
    cardBgLight: "bg-[#0f1c30]/50",
    textPrimary: "text-white",
    textSecondary: "text-gray-400",
  },
  elegant: {
    name: "Neon",
    bg: "bg-[#0f0f1a]",
    headerBg: "bg-[#0a0a14]/95",
    accent: "text-purple-400",
    accentBg: "bg-gradient-to-r from-purple-500 to-pink-600",
    accentBgLight: "bg-purple-500/10",
    accentBorder: "border-purple-500/30",
    titleFont: "font-sans",
    bodyFont: "font-light",
    cardBg: "bg-[#14142a]",
    cardBgLight: "bg-[#14142a]/50",
    textPrimary: "text-white",
    textSecondary: "text-gray-400",
  },
};
