import { createContext, useContext, useState, useCallback, ReactNode } from "react";
import { useMutation } from "@tanstack/react-query";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { useDebouncedCallback } from "@/hooks/use-debounce";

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

interface Project {
  id: string;
  recipientFullName?: string;
  occasionType?: string;
  deliveryDeadline?: string;
  message?: string;
  token?: string;
  status?: string;
  submissions?: any[];
  invitees?: any[];
  useValentineTemplate?: boolean;
  compiledVideoUrl?: string;
  allowGifts?: boolean;
  partyMode?: boolean;
  expectedContributors?: number | null;
}

interface DashboardContextValue {
  project: Project;
  projectId: string;
  theme: typeof THEME_STYLES.classic;
  themeStyle: ThemeStyle;
  setThemeStyle: (style: ThemeStyle) => void;
  
  isAuthenticated: boolean;
  requireAuth: (action: () => void | Promise<void>) => void;
  setShowSignupPrompt: (show: boolean) => void;
  
  saveStatus: "idle" | "saving" | "saved" | "error";
  updateProject: any;
  debouncedSave: (updates: { recipientFullName?: string; occasionType?: string; deliveryDeadline?: string; message?: string }) => void;
  
  editRecipientOpen: boolean;
  setEditRecipientOpen: (open: boolean) => void;
  editRecipientValue: string;
  setEditRecipientValue: (value: string) => void;
  
  editOccasionOpen: boolean;
  setEditOccasionOpen: (open: boolean) => void;
  editOccasionValue: string;
  setEditOccasionValue: (value: string) => void;
  
  editDeadlineOpen: boolean;
  setEditDeadlineOpen: (open: boolean) => void;
  editDeadlineValue: Date | undefined;
  setEditDeadlineValue: (value: Date | undefined) => void;
  
  editMessageOpen: boolean;
  setEditMessageOpen: (open: boolean) => void;
  editMessageValue: string;
  setEditMessageValue: (value: string) => void;
  
  editPromptsOpen: boolean;
  setEditPromptsOpen: (open: boolean) => void;
  selectedPrompts: string[];
  setSelectedPrompts: (prompts: string[]) => void;
  customPromptInput: string;
  setCustomPromptInput: (value: string) => void;
  
  deleteClipId: string | null;
  setDeleteClipId: (id: string | null) => void;
  deleteSubmission: any;
  
  reorderSubmissions: any;
  toggleSlowMotion: any;
  
  openEditRecipient: () => void;
  openEditOccasion: () => void;
  openEditDeadline: () => void;
  openEditMessage: () => void;
}

const DashboardContext = createContext<DashboardContextValue | null>(null);

export function useDashboard() {
  const context = useContext(DashboardContext);
  if (!context) {
    throw new Error("useDashboard must be used within a DashboardProvider");
  }
  return context;
}

interface DashboardProviderProps {
  children: ReactNode;
  project: Project;
  projectId: string;
  isAuthenticated: boolean;
  setShowSignupPrompt: (show: boolean) => void;
}

export function DashboardProvider({
  children,
  project,
  projectId,
  isAuthenticated,
  setShowSignupPrompt,
}: DashboardProviderProps) {
  const { toast } = useToast();
  
  const [themeStyle, setThemeStyle] = useState<ThemeStyle>("classic");
  const theme = THEME_STYLES[themeStyle];
  
  const [saveStatus, setSaveStatus] = useState<"idle" | "saving" | "saved" | "error">("idle");
  const saveStatusTimeoutRef = { current: null as NodeJS.Timeout | null };
  
  const [editRecipientOpen, setEditRecipientOpen] = useState(false);
  const [editOccasionOpen, setEditOccasionOpen] = useState(false);
  const [editDeadlineOpen, setEditDeadlineOpen] = useState(false);
  const [editMessageOpen, setEditMessageOpen] = useState(false);
  const [editPromptsOpen, setEditPromptsOpen] = useState(false);
  
  const [editRecipientValue, setEditRecipientValue] = useState("");
  const [editOccasionValue, setEditOccasionValue] = useState("");
  const [editDeadlineValue, setEditDeadlineValue] = useState<Date | undefined>(undefined);
  const [editMessageValue, setEditMessageValue] = useState("");
  
  const [selectedPrompts, setSelectedPrompts] = useState<string[]>([]);
  const [customPromptInput, setCustomPromptInput] = useState("");
  
  const [deleteClipId, setDeleteClipId] = useState<string | null>(null);
  
  const requireAuth = useCallback((action: () => void | Promise<void>) => {
    if (!isAuthenticated) {
      setShowSignupPrompt(true);
      return;
    }
    return action();
  }, [isAuthenticated, setShowSignupPrompt]);
  
  const updateProject = useMutation({
    mutationFn: async (updates: { recipientFullName?: string; occasionType?: string; deliveryDeadline?: string; message?: string; allowGifts?: boolean; partyMode?: boolean; useValentineTemplate?: boolean; expectedContributors?: number | null }) => {
      return apiRequest("PATCH", `/api/projects/${projectId}`, updates);
    },
    onMutate: () => {
      setSaveStatus("saving");
      if (saveStatusTimeoutRef.current) {
        clearTimeout(saveStatusTimeoutRef.current);
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/projects", projectId] });
      setSaveStatus("saved");
      saveStatusTimeoutRef.current = setTimeout(() => {
        setSaveStatus("idle");
      }, 2000);
    },
    onError: () => {
      setSaveStatus("error");
      toast({ title: "Failed to save", variant: "destructive" });
    },
  });
  
  const debouncedSave = useDebouncedCallback(
    (updates: { recipientFullName?: string; occasionType?: string; deliveryDeadline?: string; message?: string }) => {
      updateProject.mutate(updates);
    },
    600
  );
  
  const reorderSubmissions = useMutation({
    mutationFn: async (orderUpdates: { submissionId: string; displayOrder: number }[]) => {
      return apiRequest("PATCH", `/api/projects/${projectId}/submissions/order`, { order: orderUpdates });
    },
    onMutate: async (orderUpdates) => {
      await queryClient.cancelQueries({ queryKey: ["/api/projects", projectId] });
      const previousProject = queryClient.getQueryData(["/api/projects", projectId]);
      
      queryClient.setQueryData(["/api/projects", projectId], (old: any) => {
        if (!old?.submissions) return old;
        const updatedSubmissions = old.submissions.map((sub: any) => {
          const update = orderUpdates.find(u => u.submissionId === sub.id);
          return update ? { ...sub, displayOrder: update.displayOrder } : sub;
        });
        return { ...old, submissions: updatedSubmissions };
      });
      
      return { previousProject };
    },
    onError: (_err, _variables, context) => {
      if (context?.previousProject) {
        queryClient.setQueryData(["/api/projects", projectId], context.previousProject);
      }
      toast({ title: "Failed to reorder", variant: "destructive" });
    },
    onSuccess: () => {
      toast({ title: "Clips reordered" });
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/projects", projectId] });
    },
  });
  
  const deleteSubmission = useMutation({
    mutationFn: async (submissionId: string) => {
      return apiRequest("DELETE", `/api/submissions/${submissionId}`);
    },
    onMutate: async (submissionId) => {
      await queryClient.cancelQueries({ queryKey: ["/api/projects", projectId] });
      const previousProject = queryClient.getQueryData(["/api/projects", projectId]);
      
      queryClient.setQueryData(["/api/projects", projectId], (old: any) => {
        if (!old?.submissions) return old;
        return { ...old, submissions: old.submissions.filter((s: any) => s.id !== submissionId) };
      });
      
      return { previousProject };
    },
    onError: (_err, _variables, context) => {
      if (context?.previousProject) {
        queryClient.setQueryData(["/api/projects", projectId], context.previousProject);
      }
      toast({ title: "Failed to delete clip", variant: "destructive" });
    },
    onSuccess: () => {
      toast({ title: "Clip deleted" });
      setDeleteClipId(null);
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/projects", projectId] });
    },
  });
  
  const toggleSlowMotion = useMutation({
    mutationFn: async ({ submissionId, slowMotion }: { submissionId: string; slowMotion: boolean }) => {
      return apiRequest("PATCH", `/api/submissions/${submissionId}/slow-motion`, { slowMotion });
    },
    onMutate: async ({ submissionId, slowMotion }) => {
      await queryClient.cancelQueries({ queryKey: ["/api/projects", projectId] });
      const previousProject = queryClient.getQueryData(["/api/projects", projectId]);
      
      queryClient.setQueryData(["/api/projects", projectId], (old: any) => {
        if (!old?.submissions) return old;
        return {
          ...old,
          submissions: old.submissions.map((s: any) =>
            s.id === submissionId ? { ...s, slowMotion } : s
          )
        };
      });
      
      return { previousProject };
    },
    onError: (_err, _variables, context) => {
      if (context?.previousProject) {
        queryClient.setQueryData(["/api/projects", projectId], context.previousProject);
      }
      toast({ title: "Failed to update slow motion", variant: "destructive" });
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/projects", projectId] });
    },
  });
  
  const openEditRecipient = useCallback(() => {
    setEditRecipientValue(project?.recipientFullName || "");
    setEditRecipientOpen(true);
  }, [project?.recipientFullName]);
  
  const openEditOccasion = useCallback(() => {
    setEditOccasionValue(project?.occasionType || "Special Occasion");
    setEditOccasionOpen(true);
  }, [project?.occasionType]);
  
  const openEditDeadline = useCallback(() => {
    setEditDeadlineValue(project?.deliveryDeadline ? new Date(project.deliveryDeadline) : undefined);
    setEditDeadlineOpen(true);
  }, [project?.deliveryDeadline]);
  
  const openEditMessage = useCallback(() => {
    setEditMessageValue(project?.message || "");
    setEditMessageOpen(true);
  }, [project?.message]);
  
  const value: DashboardContextValue = {
    project,
    projectId,
    theme,
    themeStyle,
    setThemeStyle,
    isAuthenticated,
    requireAuth,
    setShowSignupPrompt,
    saveStatus,
    updateProject,
    debouncedSave,
    editRecipientOpen,
    setEditRecipientOpen,
    editRecipientValue,
    setEditRecipientValue,
    editOccasionOpen,
    setEditOccasionOpen,
    editOccasionValue,
    setEditOccasionValue,
    editDeadlineOpen,
    setEditDeadlineOpen,
    editDeadlineValue,
    setEditDeadlineValue,
    editMessageOpen,
    setEditMessageOpen,
    editMessageValue,
    setEditMessageValue,
    editPromptsOpen,
    setEditPromptsOpen,
    selectedPrompts,
    setSelectedPrompts,
    customPromptInput,
    setCustomPromptInput,
    deleteClipId,
    setDeleteClipId,
    deleteSubmission,
    reorderSubmissions,
    toggleSlowMotion,
    openEditRecipient,
    openEditOccasion,
    openEditDeadline,
    openEditMessage,
  };
  
  return (
    <DashboardContext.Provider value={value}>
      {children}
    </DashboardContext.Provider>
  );
}
