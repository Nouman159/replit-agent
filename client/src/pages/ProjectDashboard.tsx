import type { ReactNode } from "react";
import { useParams, Link } from "wouter";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { 
  Video, Users, Copy, CheckCircle, 
  Mail, Play, Heart, Calendar as CalendarIcon, Link2, 
  MessageSquare, Bell, CreditCard, Package, ArrowRight, Check, Edit3, Loader2, ChevronUp, ChevronDown,
  Phone, Send, UserPlus, Upload, Image, X, RefreshCw, Plus, Music, Sparkles, User, LogOut, GripVertical, Trash2, Timer
} from "lucide-react";
import { buildUrl } from "@shared/routes";
import { format, startOfDay } from "date-fns";
import { useToast } from "@/hooks/use-toast";
import { motion, AnimatePresence } from "framer-motion";
import React, { useState, useCallback } from "react";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useDropzone } from "react-dropzone";
import { useAuth, useLogout } from "@/hooks/use-auth";
import { useDebouncedCallback } from "@/hooks/use-debounce";
import { VideoTrimmer } from "@/components/VideoTrimmer";
import defaultTitleCard from "@assets/Screenshot_2026-01-10_at_3.47.55_PM_1768088887014.png";
import valentinePreviewVideo from "@assets/Vid_2_1768253191183.mp4";

const OCCASION_OPTIONS = [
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

const PREDEFINED_PROMPTS = [
  "Share why you love them",
  "Share what you admire about them",
  "Share how they have impacted you",
  "Share your favorite memory with them",
  "Share a story that shows your relationship",
  "Wish them congratulations",
];

const DEFAULT_WHY_MESSAGE = "We're collecting heartfelt video messages from friends and family to celebrate this special occasion. Your video will be compiled into a beautiful keepsake gift they'll treasure forever!";

type ThemeStyle = "classic" | "elegant";

const THEME_STYLES: Record<ThemeStyle, {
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

export default function ProjectDashboard() {
  const { id } = useParams<{ id: string }>();
  const { toast } = useToast();
  const { user, isAuthenticated, isLoading: authStateLoading } = useAuth();
  const logout = useLogout();
  const [copied, setCopied] = useState(false);
  const [selectedPackage, setSelectedPackage] = useState<"standard" | "pro" | "card">("standard");
  const [readyToFinalize, setReadyToFinalize] = useState(false);
  const [themeStyle, setThemeStyle] = useState<ThemeStyle>("classic");
  const [cardImage, setCardImage] = useState<string | null>(null);
  const [showSignupPrompt, setShowSignupPrompt] = useState(false);
  const cardImageInputRef = React.useRef<HTMLInputElement>(null);
  
  // Auto-save status
  const [saveStatus, setSaveStatus] = useState<"idle" | "saving" | "saved" | "error">("idle");
  const saveStatusTimeoutRef = React.useRef<NodeJS.Timeout | null>(null);
  
  // Auth modal states
  const [authStep, setAuthStep] = useState<"info" | "verify">("info");
  const [authName, setAuthName] = useState("");
  const [authPhone, setAuthPhone] = useState("");
  const [authCode, setAuthCode] = useState("");
  const [authSubmitting, setAuthSubmitting] = useState(false);
  const [authError, setAuthError] = useState("");
  
  const theme = THEME_STYLES[themeStyle];
  
  // Auth guard helper - wraps any action and shows auth modal if not authenticated
  const requireAuth = (action: () => void | Promise<void>) => {
    if (!isAuthenticated) {
      setShowSignupPrompt(true);
      return;
    }
    return action();
  };
  
  // Edit dialog states
  const [editRecipientOpen, setEditRecipientOpen] = useState(false);
  const [editOccasionOpen, setEditOccasionOpen] = useState(false);
  const [editDeadlineOpen, setEditDeadlineOpen] = useState(false);
  const [editMessageOpen, setEditMessageOpen] = useState(false);
  const [editPromptsOpen, setEditPromptsOpen] = useState(false);
  const [editRecipientValue, setEditRecipientValue] = useState("");
  const [editOccasionValue, setEditOccasionValue] = useState("");
  const [editDeadlineValue, setEditDeadlineValue] = useState<Date | undefined>(undefined);
  const [editMessageValue, setEditMessageValue] = useState("");
  
  // New dialog states
  const [textBlastOpen, setTextBlastOpen] = useState(false);
  const [inviteOpen, setInviteOpen] = useState(false);
  const [selectedPrompts, setSelectedPrompts] = useState<string[]>([]);
  const [customPromptInput, setCustomPromptInput] = useState("");
  const [customInviteMessage, setCustomInviteMessage] = useState("");
  const [aiSummaryLoading, setAiSummaryLoading] = useState(false);
  const [aiSummaryError, setAiSummaryError] = useState(false);
  
  // Valentine template states
  const [valentineDismissed, setValentineDismissed] = useState(false);
  const [valentinePreviewOpen, setValentinePreviewOpen] = useState(false);
  const [valentineUploadOpen, setValentineUploadOpen] = useState(false);
  const [valentineVideos, setValentineVideos] = useState<File[]>([]);
  const [valentineUploading, setValentineUploading] = useState(false);
  const [valentineContributorMode, setValentineContributorMode] = useState<"single" | "multiple" | null>(null);
  
  // Trimming queue states
  const [trimQueue, setTrimQueue] = useState<{ id: string; videoUrl: string; name: string; duration: number }[]>([]);
  const [trimDialogOpen, setTrimDialogOpen] = useState(false);
  const [currentTrimIndex, setCurrentTrimIndex] = useState(0);
  
  // Reorder mode for Valentine clips
  const [reorderMode, setReorderMode] = useState(false);
  const [draggedClipId, setDraggedClipId] = useState<string | null>(null);
  const [deleteClipId, setDeleteClipId] = useState<string | null>(null);

  const { data: project, isLoading, error } = useQuery({
    queryKey: ["/api/projects", id],
    queryFn: () => fetch(buildUrl("/api/projects/:id", { id: id! })).then(res => {
      if (!res.ok) throw new Error("Project not found");
      return res.json();
    }),
    enabled: !!id,
  });

  const updateProject = useMutation({
    mutationFn: async (updates: { recipientFullName?: string; occasionType?: string; deliveryDeadline?: string; message?: string; allowGifts?: boolean; partyMode?: boolean; useValentineTemplate?: boolean; expectedContributors?: number | null }) => {
      return apiRequest("PATCH", `/api/projects/${id}`, updates);
    },
    onMutate: () => {
      setSaveStatus("saving");
      if (saveStatusTimeoutRef.current) {
        clearTimeout(saveStatusTimeoutRef.current);
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/projects", id] });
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

  // Reorder submissions mutation with optimistic update
  const reorderSubmissions = useMutation({
    mutationFn: async (orderUpdates: { submissionId: string; displayOrder: number }[]) => {
      return apiRequest("PATCH", `/api/projects/${id}/submissions/order`, { order: orderUpdates });
    },
    onMutate: async (orderUpdates) => {
      // Cancel outgoing refetches
      await queryClient.cancelQueries({ queryKey: ["/api/projects", id] });
      
      // Snapshot current data
      const previousProject = queryClient.getQueryData(["/api/projects", id]);
      
      // Optimistically update the cache
      queryClient.setQueryData(["/api/projects", id], (old: any) => {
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
      // Rollback on error
      if (context?.previousProject) {
        queryClient.setQueryData(["/api/projects", id], context.previousProject);
      }
      toast({ title: "Failed to reorder", variant: "destructive" });
    },
    onSuccess: () => {
      toast({ title: "Clips reordered" });
    },
    onSettled: () => {
      // Always refetch after mutation settles
      queryClient.invalidateQueries({ queryKey: ["/api/projects", id] });
    },
  });

  // Delete submission mutation with optimistic update
  const deleteSubmission = useMutation({
    mutationFn: async (submissionId: string) => {
      return apiRequest("DELETE", `/api/submissions/${submissionId}`);
    },
    onMutate: async (submissionId) => {
      await queryClient.cancelQueries({ queryKey: ["/api/projects", id] });
      const previousProject = queryClient.getQueryData(["/api/projects", id]);
      
      queryClient.setQueryData(["/api/projects", id], (old: any) => {
        if (!old?.submissions) return old;
        return { ...old, submissions: old.submissions.filter((s: any) => s.id !== submissionId) };
      });
      
      return { previousProject };
    },
    onError: (_err, _variables, context) => {
      if (context?.previousProject) {
        queryClient.setQueryData(["/api/projects", id], context.previousProject);
      }
      toast({ title: "Failed to delete clip", variant: "destructive" });
    },
    onSuccess: () => {
      toast({ title: "Clip deleted" });
      setDeleteClipId(null);
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/projects", id] });
    },
  });

  // Toggle slow motion mutation with optimistic update
  const toggleSlowMotion = useMutation({
    mutationFn: async ({ submissionId, slowMotion }: { submissionId: string; slowMotion: boolean }) => {
      return apiRequest("PATCH", `/api/submissions/${submissionId}/slow-motion`, { slowMotion });
    },
    onMutate: async ({ submissionId, slowMotion }) => {
      await queryClient.cancelQueries({ queryKey: ["/api/projects", id] });
      const previousProject = queryClient.getQueryData(["/api/projects", id]);
      
      queryClient.setQueryData(["/api/projects", id], (old: any) => {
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
        queryClient.setQueryData(["/api/projects", id], context.previousProject);
      }
      toast({ title: "Failed to update slow motion", variant: "destructive" });
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/projects", id] });
    },
  });

  // Debounced auto-save function
  const debouncedSave = useDebouncedCallback(
    (updates: { recipientFullName?: string; occasionType?: string; deliveryDeadline?: string; message?: string }) => {
      // Allow saving for both authenticated users and draft projects (unauthenticated)
      // The backend handles authorization via session
      updateProject.mutate(updates);
    },
    600
  );

  const shareLink = project?.token 
    ? `${window.location.origin}/c/${project.token}`
    : `${window.location.origin}/c/${id}`;

  const copyContributeLink = async () => {
    if (!isAuthenticated) {
      setShowSignupPrompt(true);
      return;
    }
    await navigator.clipboard.writeText(shareLink);
    setCopied(true);
    toast({ title: "Link copied!" });
    setTimeout(() => setCopied(false), 2000);
  };

  const copyWithMessage = async () => {
    if (!isAuthenticated) {
      setShowSignupPrompt(true);
      return;
    }
    const message = project?.message 
      ? `${project.message}\n\nRecord your video here: ${shareLink}`
      : `You're invited to record a video for ${project?.recipientFullName}!\n\nRecord your video here: ${shareLink}`;
    
    await navigator.clipboard.writeText(message);
    setCopied(true);
    toast({ title: "Message & link copied!", description: "Paste this into your group chat" });
    setTimeout(() => setCopied(false), 2000);
  };

  const copyLinkOnly = async () => {
    if (!isAuthenticated) {
      setShowSignupPrompt(true);
      return;
    }
    await navigator.clipboard.writeText(shareLink);
    setCopied(true);
    toast({ title: "Link copied!", description: "Share this link with contributors" });
    setTimeout(() => setCopied(false), 2000);
  };

  const fetchAiSummary = async () => {
    if (!project?.message || !id) return;
    setAiSummaryLoading(true);
    setAiSummaryError(false);
    try {
      const response = await fetch(`/api/projects/${id}/invite-summary`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
      });
      if (response.ok) {
        const data = await response.json();
        if (data.summary) {
          setCustomInviteMessage(data.summary);
        }
      } else {
        setAiSummaryError(true);
      }
    } catch (err) {
      console.error("Failed to fetch AI summary:", err);
      setAiSummaryError(true);
    } finally {
      setAiSummaryLoading(false);
    }
  };

  const handleOpenInvite = () => requireAuth(() => {
    setInviteOpen(true);
    if (project?.message && !customInviteMessage) {
      fetchAiSummary();
    }
  });

  const handleCardImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = (event) => {
        setCardImage(event.target?.result as string);
        toast({ title: "Image uploaded!", description: "Your card image has been set" });
      };
      reader.readAsDataURL(file);
    }
  };

  // Video management state
  const [isCompiling, setIsCompiling] = useState(false);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);

  const handleCompilePreview = () => requireAuth(async () => {
    if (!id || isCompiling) return;
    setIsCompiling(true);
    try {
      const response = await fetch(`/api/projects/${id}/compile-preview`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
      });
      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.message || "Compilation failed");
      }
      const result = await response.json();
      setPreviewUrl(result.previewUrl);
      toast({ title: "Preview compiled!", description: `Combined ${result.videoCount} videos` });
    } catch (err: any) {
      toast({ title: "Compilation failed", description: err.message, variant: "destructive" });
    } finally {
      setIsCompiling(false);
    }
  });

  const moveSubmission = (submissionId: string, direction: 'up' | 'down') => requireAuth(async () => {
    if (!project?.submissions) return;
    
    const submissions = [...project.submissions];
    const currentIndex = submissions.findIndex((s: any) => s.id === submissionId);
    if (currentIndex === -1) return;
    
    const newIndex = direction === 'up' ? currentIndex - 1 : currentIndex + 1;
    if (newIndex < 0 || newIndex >= submissions.length) return;
    
    // Swap positions
    [submissions[currentIndex], submissions[newIndex]] = [submissions[newIndex], submissions[currentIndex]];
    
    // Update order on backend
    const newOrder = submissions.map((s: any, i: number) => ({
      submissionId: s.id,
      displayOrder: i + 1
    }));
    
    try {
      await apiRequest("PATCH", `/api/projects/${id}/submissions/order`, { order: newOrder });
      queryClient.invalidateQueries({ queryKey: ["/api/projects", id] });
    } catch (err) {
      toast({ title: "Failed to reorder", variant: "destructive" });
    }
  });

  const openEditRecipient = () => requireAuth(() => {
    setEditRecipientValue(project?.recipientFullName || "");
    setEditRecipientOpen(true);
  });

  const openEditOccasion = () => requireAuth(() => {
    setEditOccasionValue(project?.occasionType || "Special Occasion");
    setEditOccasionOpen(true);
  });

  const openEditDeadline = () => requireAuth(() => {
    setEditDeadlineValue(project?.deliveryDeadline ? new Date(project.deliveryDeadline) : undefined);
    setEditDeadlineOpen(true);
  });

  const saveRecipient = async () => {
    if (editRecipientValue.trim().length < 2) {
      toast({ title: "Name must be at least 2 characters", variant: "destructive" });
      return;
    }
    await updateProject.mutateAsync({ recipientFullName: editRecipientValue.trim() });
    setEditRecipientOpen(false);
  };

  const saveOccasion = async () => {
    await updateProject.mutateAsync({ occasionType: editOccasionValue });
    setEditOccasionOpen(false);
  };

  const saveDeadline = async () => {
    const deadline = editDeadlineValue ? format(editDeadlineValue, "yyyy-MM-dd") : "";
    await updateProject.mutateAsync({ deliveryDeadline: deadline });
    setEditDeadlineOpen(false);
  };

  if (isLoading || authStateLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F7F3ED] dark:bg-background">
        <motion.div 
          className="text-center"
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
        >
          <div className="w-16 h-16 mx-auto mb-4 rounded-full bg-[#C9A36A] flex items-center justify-center">
            <Heart className="w-8 h-8 text-white animate-pulse" />
          </div>
          <p className="text-muted-foreground">Loading your project...</p>
        </motion.div>
      </div>
    );
  }

  if (error || !project) {
    return (
      <div className="min-h-screen flex items-center justify-center p-4 bg-[#F7F3ED] dark:bg-background">
        <Card className="max-w-md w-full">
          <CardContent className="pt-6 text-center">
            <h2 className="text-xl font-semibold mb-2">Project Not Found</h2>
            <p className="text-muted-foreground mb-4">This project may not exist.</p>
            <Link href="/">
              <Button variant="outline">Go Home</Button>
            </Link>
          </CardContent>
        </Card>
      </div>
    );
  }

  const submissionCount = project.submissions?.length || 0;
  const inviteeCount = project.invitees?.length || 0;

  const statusLabels: Record<string, string> = {
    collecting: "Collecting",
    ready_to_finalize: "Ready to Finalize",
    compiling: "Compiling",
    completed: "Completed",
  };

  return (
    <div className={`min-h-screen transition-colors duration-300 ${theme.bg} dark:bg-background`}>
      <header className={`${theme.headerBg} dark:bg-card/80 backdrop-blur-sm border-b border-border/40 sticky top-0 z-50 transition-colors duration-300`}>
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex items-center justify-between h-16">
          <Link href="/">
            <span className={`text-xl font-semibold tracking-tight ${theme.textPrimary} dark:text-foreground`}>103Legacy</span>
          </Link>
          <div className="flex items-center gap-3">
            {/* Auto-save status indicator */}
            {saveStatus !== "idle" && (
              <div className="flex items-center gap-1.5 text-xs" data-testid="save-status">
                {saveStatus === "saving" && (
                  <>
                    <Loader2 className="w-3 h-3 animate-spin text-[#C9A36A]" />
                    <span className="text-muted-foreground">Saving...</span>
                  </>
                )}
                {saveStatus === "saved" && (
                  <>
                    <Check className="w-3 h-3 text-green-500" />
                    <span className="text-green-600 dark:text-green-400">Saved</span>
                  </>
                )}
                {saveStatus === "error" && (
                  <>
                    <X className="w-3 h-3 text-red-500" />
                    <span className="text-red-600 dark:text-red-400">Error</span>
                  </>
                )}
              </div>
            )}
            <Badge 
              variant="outline" 
              className={`${theme.accentBgLight} ${theme.accent} ${theme.accentBorder}`}
              data-testid="badge-status"
            >
              {statusLabels[project.status] || project.status}
            </Badge>
            {isAuthenticated && user ? (
              <div className="flex items-center gap-2">
                <div className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-[#C9A36A]/10 border border-[#C9A36A]/30">
                  <User className="w-4 h-4 text-[#C9A36A]" />
                  <span className="text-sm font-medium text-[#C9A36A]" data-testid="text-user-name">
                    {user.fullName || "User"}
                  </span>
                </div>
                <Button
                  size="icon"
                  variant="ghost"
                  onClick={() => logout.mutate()}
                  data-testid="button-logout"
                >
                  <LogOut className="w-4 h-4" />
                </Button>
              </div>
            ) : (
              <Link href={`/login?redirect=/p/${id}`}>
                <Button
                  size="sm"
                  variant="outline"
                  className="border-[#C9A36A] text-[#C9A36A]"
                  data-testid="button-sign-in"
                >
                  <User className="w-4 h-4 mr-1" />
                  Sign In
                </Button>
              </Link>
            )}
          </div>
        </div>
      </header>

      {/* Floating Action Tab - Right Side */}
      <div className="fixed right-0 top-1/2 -translate-y-1/2 z-40 hidden lg:flex flex-col items-center">
        <div className="bg-[#C9A36A]/90 backdrop-blur-sm rounded-l-xl shadow-xl py-3 px-2 space-y-1">
          <button
            onClick={() => requireAuth(() => setTextBlastOpen(true))}
            className="flex flex-col items-center justify-center w-full p-2 rounded-lg hover:bg-white/20 transition-colors text-white"
            data-testid="button-floating-text-blast"
          >
            <Send className="w-5 h-5 mb-1" />
            <span className="text-xs font-medium">Text Blast</span>
          </button>
          
          <div className="flex flex-col items-center justify-center w-full p-2">
            <div className="w-12 h-12 rounded-full bg-white flex items-center justify-center shadow-lg">
              <div className="text-center">
                <span className="text-lg font-bold text-[#0B0B0B]">{(() => {
                  // Count SMS group members
                  const smsCount = project?.smsGroupMembers?.length || 0;
                  
                  // Get unique contributors from submissions (excluding SMS members)
                  const submissions = project?.submissions?.filter((s: any) => !s.smsMemberId) || [];
                  
                  // Collect unique contributor keys
                  const uniqueKeys = new Set<string>();
                  for (const sub of submissions) {
                    // Use manualContributorKey if available, otherwise use submission id
                    const key = sub.manualContributorKey || sub.id;
                    uniqueKeys.add(key);
                  }
                  
                  return smsCount + uniqueKeys.size;
                })()}</span>
              </div>
            </div>
            <span className="text-xs font-medium text-white mt-1">Loved Ones</span>
          </div>
          
          <button
            onClick={handleOpenInvite}
            className="flex flex-col items-center justify-center w-full p-2 rounded-lg hover:bg-white/20 transition-colors text-white"
            data-testid="button-floating-invite"
          >
            <UserPlus className="w-5 h-5 mb-1" />
            <span className="text-xs font-medium">Invite</span>
          </button>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 lg:py-12">
        <div className="flex flex-col lg:grid lg:grid-cols-[1fr,400px] gap-6 lg:gap-12">
          
          {/* Left Column - Project Details (Desktop: standard order, Mobile: specific order) */}
          <motion.div 
            className="contents lg:block lg:space-y-8"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
          >
            {/* Project Title - Combined Name + Occasion */}
            <div className="order-1 lg:order-none">
              <div className="flex items-center gap-2 flex-wrap mb-4">
                <button 
                  onClick={openEditRecipient}
                  className="group inline-flex items-center gap-1"
                  data-testid="button-edit-recipient-inline"
                >
                  <h1 className={`text-4xl sm:text-5xl font-bold ${theme.textPrimary} ${theme.titleFont} dark:text-foreground tracking-tight transition-all duration-300`} data-testid="text-project-title">
                    {project.recipientFullName}'s
                  </h1>
                  <Edit3 className={`w-4 h-4 ${theme.textSecondary} opacity-0 group-hover:opacity-100 transition-opacity`} />
                </button>
                <button 
                  onClick={openEditOccasion}
                  className={`group inline-flex items-center gap-1 px-2 py-1 rounded-lg transition-all ${
                    project.occasionType === "Special Occasion" || !project.occasionType 
                      ? 'border-2 border-amber-400 bg-amber-50 dark:bg-amber-900/20' 
                      : ''
                  }`}
                  data-testid="button-edit-occasion-inline"
                >
                  <h1 className={`text-4xl sm:text-5xl font-bold ${theme.accent} ${theme.titleFont} dark:text-foreground tracking-tight transition-all duration-300`}>
                    {project.occasionType || "Preview Video"}
                  </h1>
                  <Edit3 className={`w-4 h-4 ${theme.textSecondary} opacity-0 group-hover:opacity-100 transition-opacity`} />
                </button>
                <h1 className={`text-4xl sm:text-5xl font-bold ${theme.textPrimary} ${theme.titleFont} dark:text-foreground tracking-tight transition-all duration-300`}>
                  Gift
                </h1>
              </div>
              
              {/* Style Tabs */}
              <div className="flex flex-wrap gap-2">
                {(Object.keys(THEME_STYLES) as ThemeStyle[]).map((key) => (
                  <Badge 
                    key={key}
                    variant={themeStyle === key ? "secondary" : "outline"}
                    className={`cursor-pointer transition-all ${
                      themeStyle === key 
                        ? `${theme.accentBg} text-white` 
                        : `${theme.textSecondary} hover-elevate`
                    }`}
                    onClick={() => setThemeStyle(key)}
                    data-testid={`button-theme-${key}`}
                  >
                    {THEME_STYLES[key].name}
                  </Badge>
                ))}
              </div>
            </div>

            {/* Date Section - Clickable to edit */}
            <button 
              onClick={openEditDeadline}
              className="text-left w-full group order-2 lg:order-none"
              data-testid="button-edit-deadline"
            >
              <div className="flex items-center gap-2">
                <span className={`${theme.textSecondary} ${theme.bodyFont} text-lg`}>Submit videos by</span>
                <h2 className={`text-2xl font-medium ${theme.textPrimary} ${theme.bodyFont} dark:text-foreground transition-all duration-300`}>
                  {project.deliveryDeadline 
                    ? format(new Date(project.deliveryDeadline), "MMMM d, yyyy")
                    : "Set a deadline..."}
                </h2>
                <Edit3 className={`w-4 h-4 ${theme.textSecondary} opacity-0 group-hover:opacity-100 transition-opacity`} />
              </div>
            </button>

            {/* Valentine's Template Section - Moved above Why section */}
            {project.occasionType === "Valentines" && !project.useValentineTemplate && (
              valentineDismissed ? (
                <Button 
                  size="sm"
                  variant="outline"
                  className="border-pink-400 text-pink-600 hover:bg-pink-50 dark:hover:bg-pink-950/30"
                  onClick={() => setValentineDismissed(false)}
                  data-testid="button-expand-valentine"
                >
                  <Heart className="w-4 h-4 mr-2" />
                  Valentine's Template
                  <ChevronDown className="w-4 h-4 ml-2" />
                </Button>
              ) : (
                <Card className="border-2 border-pink-400/50 bg-gradient-to-r from-pink-50 to-red-50 dark:from-pink-950/30 dark:to-red-950/30 overflow-hidden relative">
                  <button
                    onClick={() => setValentineDismissed(true)}
                    className="absolute top-2 right-2 w-6 h-6 rounded-full bg-black/10 dark:bg-white/10 flex items-center justify-center hover:bg-black/20 dark:hover:bg-white/20 transition-colors z-10"
                    data-testid="button-minimize-valentine"
                  >
                    <X className="w-4 h-4 text-pink-600 dark:text-pink-400" />
                  </button>
                  <CardContent className="p-4">
                    <div className="flex items-start gap-4">
                      <div className="w-12 h-12 rounded-full bg-gradient-to-br from-pink-500 to-red-500 flex items-center justify-center flex-shrink-0">
                        <Heart className="w-6 h-6 text-white" />
                      </div>
                      <div className="flex-1 min-w-0 pr-6">
                        <div className="flex items-center gap-2 mb-1">
                          <Sparkles className="w-4 h-4 text-pink-500" />
                          <span className="text-sm font-semibold text-pink-600 dark:text-pink-400">Valentine's Template Available</span>
                        </div>
                        <h4 className="font-semibold text-[#0B0B0B] dark:text-foreground mb-1">
                          Create a music-synced love video
                        </h4>
                        <p className="text-sm text-muted-foreground mb-3">
                          Upload 13 short clips from your camera roll. We'll sync them to a romantic soundtrack and create a beautiful 20-second love montage!
                        </p>
                        
                        <div className="bg-black/10 dark:bg-white/10 rounded-lg p-3 mb-3">
                          <div className="flex items-center gap-2 mb-2">
                            <Music className="w-4 h-4 text-pink-500" />
                            <span className="text-xs font-medium text-pink-600 dark:text-pink-400">~20 seconds • 13 beat-synced clips</span>
                          </div>
                          <div className="flex gap-1">
                            {Array.from({ length: 13 }).map((_, i) => (
                              <div 
                                key={i} 
                                className="h-8 flex-1 rounded bg-gray-300 dark:bg-gray-600"
                              />
                            ))}
                          </div>
                        </div>

                        <div className="flex flex-wrap gap-2">
                          <Button 
                            size="sm"
                            className="bg-gradient-to-r from-pink-500 to-red-500 hover:from-pink-600 hover:to-red-600 text-white"
                            onClick={() => requireAuth(() => setValentineUploadOpen(true))}
                            data-testid="button-use-valentine-template"
                          >
                            <Music className="w-4 h-4 mr-1" />
                            Use This Template
                          </Button>
                          <Button 
                            size="sm"
                            variant="outline"
                            className="border-pink-400 text-pink-600"
                            onClick={() => requireAuth(() => setValentinePreviewOpen(true))}
                            data-testid="button-show-preview"
                          >
                            <Play className="w-4 h-4 mr-1" />
                            Show Preview
                          </Button>
                        </div>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              )
            )}
            
            {/* Valentine Template Active Card */}
            {project.useValentineTemplate && (
              <Card className="border-2 border-pink-400/50 bg-gradient-to-r from-pink-50 to-red-50 dark:from-pink-950/30 dark:to-red-950/30 overflow-hidden">
                <CardContent className="p-4">
                  <div className="flex items-start gap-4">
                    <div className="w-12 h-12 rounded-full bg-gradient-to-br from-pink-500 to-red-500 flex items-center justify-center flex-shrink-0">
                      <Heart className="w-6 h-6 text-white" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-2">
                        <Badge className="bg-pink-500 text-white">
                          <Check className="w-3 h-3 mr-1" />
                          Valentine Template Active
                        </Badge>
                      </div>
                      
                      <div className="bg-black/10 dark:bg-white/10 rounded-lg p-3 mb-3">
                        <div className="flex items-center justify-between mb-2">
                          <div className="flex items-center gap-2">
                            <Music className="w-4 h-4 text-pink-500" />
                            <span className="text-xs font-medium text-pink-600 dark:text-pink-400">~20 seconds • 13 beat-synced clips</span>
                          </div>
                          {(project.submissions?.length || 0) > 1 && (
                            <Button
                              size="sm"
                              variant="ghost"
                              className="h-6 px-2 text-xs text-pink-600"
                              onClick={() => setReorderMode(!reorderMode)}
                              disabled={reorderSubmissions.isPending}
                              data-testid="button-toggle-reorder"
                            >
                              {reorderSubmissions.isPending ? (
                                <Loader2 className="w-3 h-3 mr-1 animate-spin" />
                              ) : (
                                <GripVertical className="w-3 h-3 mr-1" />
                              )}
                              {reorderMode ? "Done" : "Reorder"}
                            </Button>
                          )}
                        </div>
                        
                        {/* Clips Grid - Draggable when in reorder mode */}
                        {(project.submissions?.length || 0) > 0 ? (
                          <div className="grid grid-cols-4 sm:grid-cols-5 gap-2 mb-2">
                            {[...project.submissions]
                              .sort((a: any, b: any) => (a.displayOrder || 0) - (b.displayOrder || 0))
                              .map((sub: any, index: number) => (
                                <div
                                  key={sub.id}
                                  draggable={reorderMode}
                                  onDragStart={() => setDraggedClipId(sub.id)}
                                  onDragEnd={() => setDraggedClipId(null)}
                                  onDragOver={(e) => {
                                    e.preventDefault();
                                    if (draggedClipId && draggedClipId !== sub.id) {
                                      e.currentTarget.classList.add('ring-2', 'ring-pink-500');
                                    }
                                  }}
                                  onDragLeave={(e) => {
                                    e.currentTarget.classList.remove('ring-2', 'ring-pink-500');
                                  }}
                                  onDrop={(e) => {
                                    e.preventDefault();
                                    e.currentTarget.classList.remove('ring-2', 'ring-pink-500');
                                    if (!draggedClipId || draggedClipId === sub.id || reorderSubmissions.isPending) return;
                                    
                                    const sortedSubs = [...project.submissions].sort((a: any, b: any) => (a.displayOrder || 0) - (b.displayOrder || 0));
                                    const draggedIndex = sortedSubs.findIndex((s: any) => s.id === draggedClipId);
                                    const targetIndex = sortedSubs.findIndex((s: any) => s.id === sub.id);
                                    
                                    if (draggedIndex === -1 || targetIndex === -1) return;
                                    
                                    const newOrder = [...sortedSubs];
                                    const [removed] = newOrder.splice(draggedIndex, 1);
                                    newOrder.splice(targetIndex, 0, removed);
                                    
                                    const orderUpdates = newOrder.map((s: any, i: number) => ({
                                      submissionId: s.id,
                                      displayOrder: i + 1
                                    }));
                                    
                                    reorderSubmissions.mutate(orderUpdates);
                                    setDraggedClipId(null);
                                  }}
                                  className={`group relative aspect-square rounded-lg overflow-hidden bg-black/20 ${
                                    reorderMode ? 'cursor-grab active:cursor-grabbing' : ''
                                  } ${draggedClipId === sub.id ? 'opacity-50' : ''}`}
                                  data-testid={`clip-${index}`}
                                >
                                  {sub.videoUrl && (
                                    <video
                                      src={sub.videoUrl}
                                      className="w-full h-full object-cover"
                                      muted
                                      playsInline
                                      onMouseEnter={(e) => {
                                        if (!reorderMode) {
                                          e.currentTarget.play().catch(() => {});
                                        }
                                      }}
                                      onMouseLeave={(e) => {
                                        e.currentTarget.pause();
                                        e.currentTarget.currentTime = (sub.trimStartMs || 0) / 1000;
                                      }}
                                      onLoadedMetadata={(e) => {
                                        e.currentTarget.currentTime = (sub.trimStartMs || 0) / 1000;
                                      }}
                                    />
                                  )}
                                  <div className="absolute bottom-1 left-1 flex gap-1">
                                    <span className="bg-black/60 text-white text-xs px-1.5 py-0.5 rounded">
                                      {index + 1}
                                    </span>
                                    <span className="bg-black/60 text-white text-xs px-1.5 py-0.5 rounded">
                                      1s
                                    </span>
                                  </div>
                                  {reorderMode ? (
                                    <div className="absolute inset-0 bg-black/30 flex items-center justify-center">
                                      <GripVertical className="w-6 h-6 text-white" />
                                    </div>
                                  ) : (
                                    <>
                                      <button
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          setDeleteClipId(sub.id);
                                        }}
                                        className="absolute top-1 left-1 p-1 bg-black/60 rounded opacity-0 group-hover:opacity-100 transition-opacity hover:bg-red-500/80"
                                        data-testid={`button-delete-clip-${index}`}
                                      >
                                        <Trash2 className="w-3 h-3 text-white" />
                                      </button>
                                      <button
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          requireAuth(() => {
                                            toggleSlowMotion.mutate({ 
                                              submissionId: sub.id, 
                                              slowMotion: !sub.slowMotion 
                                            });
                                          });
                                        }}
                                        className={`absolute bottom-1 right-1 p-1 rounded transition-opacity ${
                                          sub.slowMotion 
                                            ? 'bg-pink-500 opacity-100' 
                                            : 'bg-black/60 opacity-0 group-hover:opacity-100 hover:bg-pink-500/80'
                                        }`}
                                        title={sub.slowMotion ? "Slow motion enabled" : "Enable slow motion"}
                                        data-testid={`button-slowmo-clip-${index}`}
                                      >
                                        <Timer className="w-3 h-3 text-white" />
                                      </button>
                                    </>
                                  )}
                                  {sub.trimStartMs !== null && sub.trimStartMs !== undefined && (
                                    <div className="absolute top-1 right-1">
                                      <Check className="w-3 h-3 text-green-400 drop-shadow" />
                                    </div>
                                  )}
                                </div>
                              ))}
                            {/* Empty slots */}
                            {Array.from({ length: Math.max(0, 13 - (project.submissions?.length || 0)) }).map((_, i) => (
                              <div
                                key={`empty-${i}`}
                                className="aspect-square rounded-lg bg-gray-200/50 dark:bg-gray-700/30 border-2 border-dashed border-gray-300 dark:border-gray-600 flex items-center justify-center"
                              >
                                <span className="text-xs text-muted-foreground">
                                  {(project.submissions?.length || 0) + i + 1}
                                </span>
                              </div>
                            ))}
                          </div>
                        ) : (
                          <div className="flex gap-1">
                            {Array.from({ length: 13 }).map((_, i) => (
                              <div 
                                key={i} 
                                className="h-8 flex-1 rounded bg-gray-300 dark:bg-gray-600"
                              />
                            ))}
                          </div>
                        )}
                        
                        <p className="text-xs text-center text-muted-foreground">
                          {project.submissions?.length || 0} / 13 clips uploaded
                          {reorderMode && " • Drag to reorder"}
                        </p>
                      </div>

                      <div className="flex flex-wrap gap-2">
                        <Button 
                          size="sm"
                          className="bg-gradient-to-r from-pink-500 to-red-500 hover:from-pink-600 hover:to-red-600 text-white"
                          onClick={() => requireAuth(() => setValentineUploadOpen(true))}
                          data-testid="button-add-clips"
                        >
                          <Upload className="w-4 h-4 mr-1" />
                          {(project.submissions?.length || 0) > 0 ? "Add More Clips" : "Upload Clips"}
                        </Button>
                        {(project.submissions?.length || 0) >= 2 && (
                          <Button 
                            size="sm"
                            variant="outline"
                            className="border-pink-400 text-pink-600"
                            onClick={() => requireAuth(async () => {
                              setIsCompiling(true);
                              try {
                                const response = await fetch(`/api/projects/${id}/compile-valentine`, { method: "POST" });
                                const data = await response.json();
                                if (response.ok) {
                                  setPreviewUrl(data.previewUrl);
                                  queryClient.invalidateQueries({ queryKey: ["/api/projects", id] });
                                  toast({ title: "Valentine compilation complete!", description: "Click play on the cover to watch it" });
                                } else {
                                  toast({ title: "Compilation failed", description: data.message, variant: "destructive" });
                                }
                              } catch (err) {
                                toast({ title: "Compilation failed", variant: "destructive" });
                              } finally {
                                setIsCompiling(false);
                              }
                            })}
                            disabled={isCompiling}
                            data-testid="button-compile-valentine"
                          >
                            {isCompiling ? (
                              <Loader2 className="w-4 h-4 mr-1 animate-spin" />
                            ) : (
                              <Play className="w-4 h-4 mr-1" />
                            )}
                            {project.compiledVideoUrl ? "Recompile Video" : "Compile Video"}
                          </Button>
                        )}
                        <Button 
                          size="sm"
                          variant="ghost"
                          className="text-pink-600"
                          onClick={() => requireAuth(() => updateProject.mutate({ useValentineTemplate: false }))}
                          data-testid="button-disable-template"
                        >
                          Disable Template
                        </Button>
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>
            )}

            {/* Why Section - Message to contributors - Clickable */}
            <button
              onClick={() => requireAuth(() => {
                setEditMessageValue(project.message || "");
                setEditMessageOpen(true);
              })}
              className={`w-full text-left p-3 rounded-lg ${theme.cardBgLight} dark:bg-muted/20 border-2 transition-colors cursor-pointer hover:shadow-md order-5 lg:order-none ${
                project.message ? 'border-green-500/50' : 'border-red-400/50'
              }`}
              data-testid="button-edit-why"
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className={`text-xs font-medium ${theme.textSecondary} uppercase tracking-wide`}>Why we're making this video</span>
                </div>
                <div className="flex items-center gap-1">
                  {!project.message && (
                    <span 
                      className="h-6 px-2 text-xs text-muted-foreground hover:text-foreground"
                      onClick={(e) => {
                        e.stopPropagation();
                        requireAuth(() => updateProject.mutate({ message: DEFAULT_WHY_MESSAGE }));
                      }}
                      data-testid="button-use-default-why"
                    >
                      Use Default
                    </span>
                  )}
                  <Edit3 className={`w-3 h-3 ${theme.textSecondary}`} />
                </div>
              </div>
              {project.message && (
                <p className={`text-sm mt-2 ${theme.textPrimary} ${theme.bodyFont} dark:text-foreground line-clamp-2`} data-testid="text-why-reason">
                  {project.message}
                </p>
              )}
            </button>

            {/* Prompt Questions Section - Clickable */}
            <button
              onClick={() => requireAuth(() => {
                const currentPrompts = project.promptQuestions?.map((p: any) => p.question) || [];
                setSelectedPrompts(currentPrompts);
                setEditPromptsOpen(true);
              })}
              className={`w-full text-left p-3 rounded-lg ${theme.cardBgLight} dark:bg-muted/20 border-2 transition-colors cursor-pointer hover:shadow-md order-6 lg:order-none ${
                project.promptQuestions && project.promptQuestions.length > 0 ? 'border-green-500/50' : 'border-red-400/50'
              }`}
              data-testid="button-edit-prompts"
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className={`text-xs font-medium ${theme.textSecondary} uppercase tracking-wide`}>Prompt questions</span>
                  {project.promptQuestions && project.promptQuestions.length > 0 && (
                    <Badge variant="secondary" className="text-xs h-5">{project.promptQuestions.length} selected</Badge>
                  )}
                </div>
                <Edit3 className={`w-3 h-3 ${theme.textSecondary}`} />
              </div>
              {project.promptQuestions && project.promptQuestions.length > 0 && (
                <div className="flex flex-wrap gap-1 mt-2">
                  {project.promptQuestions.slice(0, 3).map((prompt: any, index: number) => (
                    <Badge key={prompt.id || index} variant="outline" className="text-xs">
                      {prompt.question.length > 25 ? prompt.question.slice(0, 25) + "..." : prompt.question}
                    </Badge>
                  ))}
                  {project.promptQuestions.length > 3 && (
                    <Badge variant="outline" className="text-xs">+{project.promptQuestions.length - 3} more</Badge>
                  )}
                </div>
              )}
            </button>

            {/* Expected Contributors Input */}
            <div className={`p-3 rounded-lg ${theme.cardBgLight} dark:bg-muted/20 border border-border/40 order-7 lg:order-none`}>
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className={`text-xs font-medium ${theme.textSecondary} uppercase tracking-wide`}>Expected contributors</span>
                </div>
              </div>
              <div className="flex items-center gap-2 mt-2">
                <Input
                  type="number"
                  min="1"
                  max="100"
                  placeholder="e.g. 10"
                  value={project.expectedContributors || ""}
                  onChange={(e) => {
                    const value = e.target.value ? parseInt(e.target.value) : null;
                    requireAuth(() => updateProject.mutate({ expectedContributors: value }));
                  }}
                  className="w-24 h-8 text-sm"
                  data-testid="input-expected-contributors"
                />
                <span className="text-xs text-muted-foreground">people will record</span>
              </div>
            </div>

            {/* Share Link - Highlighted when ready */}
            {(() => {
              const isReady = project.message && project.promptQuestions && project.promptQuestions.length > 0;
              return (
                <div className={`p-3 rounded-lg transition-all order-8 lg:order-none ${isReady ? 'bg-[#C9A36A]/10 border-2 border-[#C9A36A] shadow-lg' : 'bg-muted/20 border border-border/40'}`}>
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <div className={`w-8 h-8 rounded-full flex items-center justify-center ${isReady ? 'bg-[#C9A36A]' : 'bg-muted'}`}>
                        <Link2 className={`w-4 h-4 ${isReady ? 'text-white' : 'text-muted-foreground'}`} />
                      </div>
                      <div>
                        <p className={`text-sm font-medium ${isReady ? 'text-[#C9A36A]' : theme.textSecondary}`}>
                          {isReady ? 'Ready to Share!' : 'Share Link'}
                        </p>
                        <code className="text-xs text-muted-foreground">
                          {shareLink.replace(window.location.origin, "").slice(0, 25)}...
                        </code>
                      </div>
                    </div>
                    <Button 
                      size="sm" 
                      className={isReady ? 'bg-[#C9A36A] hover:bg-[#C9A36A]/90 text-white' : ''}
                      variant={isReady ? 'default' : 'outline'}
                      onClick={handleOpenInvite}
                      data-testid="button-copy-link"
                    >
                      <Send className="w-4 h-4 mr-2" />
                      Invite
                    </Button>
                  </div>
                  {!isReady && (
                    <p className="text-xs text-muted-foreground mt-2">
                      Complete the "Why" message and prompts above to unlock sharing
                    </p>
                  )}
                </div>
              );
            })()}

            <div className="space-y-4 order-11 lg:order-none">

              {/* Contributors List */}
              <ContributorsList 
                smsMembers={project.smsGroupMembers || []}
                submissions={project.submissions || []}
                themeCardBg={theme.cardBg}
                themeTextPrimary={theme.textPrimary}
                themeTextSecondary={theme.textSecondary}
                themeBodyFont={theme.bodyFont}
                themeAccent={theme.accent}
              />
            </div>

            {/* Quick Actions */}
            <div className="flex flex-wrap gap-2 order-9 lg:order-none">
              <Button 
                variant="outline" 
                size="sm" 
                className="rounded-full"
                onClick={copyLinkOnly}
                data-testid="button-share-link"
              >
                <Link2 className="w-4 h-4 mr-2" />
                Copy Link
              </Button>
              <Button 
                variant="outline" 
                size="sm" 
                className="rounded-full"
                onClick={async () => {
                  const vocalLink = `${window.location.origin}/vocal/${project.token}`;
                  await navigator.clipboard.writeText(vocalLink);
                  toast({ title: "Vocal Video link copied!", description: "Share this simplified recorder link" });
                }}
                data-testid="button-vocal-link"
              >
                <Video className="w-4 h-4 mr-2" />
                Vocal Video Link
              </Button>
              <Button 
                variant="outline" 
                size="sm" 
                className="rounded-full"
                data-testid="button-send-reminders"
              >
                <Bell className="w-4 h-4 mr-2" />
                Reminders
              </Button>
              <Button 
                variant="outline" 
                size="sm" 
                className="rounded-full"
                data-testid="button-add-message"
              >
                <Mail className="w-4 h-4 mr-2" />
                Add Message
              </Button>
            </div>

            {/* Submissions List */}
            <div className="order-12 lg:order-none">
              <div className="flex items-center justify-between mb-4">
                <h3 className={`text-lg font-medium ${theme.textPrimary} ${theme.bodyFont} dark:text-foreground transition-all duration-300`}>
                  Video Submissions ({project.submissions?.length || 0})
                </h3>
                {project.submissions?.length > 1 && (
                  <Button 
                    size="sm" 
                    variant="outline"
                    onClick={handleCompilePreview}
                    disabled={isCompiling}
                    data-testid="button-compile-preview"
                  >
                    {isCompiling ? (
                      <>
                        <Loader2 className="w-4 h-4 mr-1 animate-spin" />
                        Compiling...
                      </>
                    ) : (
                      <>
                        <Play className="w-4 h-4 mr-1" />
                        Compile Preview
                      </>
                    )}
                  </Button>
                )}
              </div>
              
              {previewUrl && (
                <Card className="mb-4 overflow-hidden">
                  <div className="p-3 bg-muted/50">
                    <p className="text-sm font-medium">Preview Compilation</p>
                  </div>
                  <video 
                    src={previewUrl} 
                    controls 
                    className="w-full aspect-video bg-black"
                    data-testid="video-preview-compilation"
                  />
                </Card>
              )}
              
              {project.submissions?.length > 0 ? (
                <div className="space-y-3">
                  {project.submissions.map((sub: any, index: number) => (
                    <Card 
                      key={sub.id} 
                      className={`overflow-hidden ${theme.cardBg} dark:bg-card border-border/40 transition-colors duration-300`}
                      data-testid={`submission-${sub.id}`}
                    >
                      <div className="p-3 flex items-center justify-between gap-3">
                        <div className="flex items-center gap-3">
                          <div className="flex flex-col gap-1">
                            <Button 
                              size="icon" 
                              variant="ghost" 
                              className="h-6 w-6"
                              disabled={index === 0}
                              onClick={() => moveSubmission(sub.id, 'up')}
                              data-testid={`button-move-up-${sub.id}`}
                            >
                              <ChevronUp className="w-4 h-4" />
                            </Button>
                            <Button 
                              size="icon" 
                              variant="ghost" 
                              className="h-6 w-6"
                              disabled={index === project.submissions.length - 1}
                              onClick={() => moveSubmission(sub.id, 'down')}
                              data-testid={`button-move-down-${sub.id}`}
                            >
                              <ChevronDown className="w-4 h-4" />
                            </Button>
                          </div>
                          <span className={`text-sm font-medium ${theme.textSecondary} w-6`}>#{index + 1}</span>
                          <div>
                            <p className={`font-medium ${theme.textPrimary} ${theme.bodyFont} dark:text-foreground transition-all duration-300`}>{sub.contributorName}</p>
                            <p className={`text-xs ${theme.textSecondary} ${theme.bodyFont} transition-all duration-300`}>
                              {format(new Date(sub.createdAt), "MMM d, h:mm a")}
                              {sub.durationSeconds && ` • ${Math.floor(sub.durationSeconds / 60)}:${(sub.durationSeconds % 60).toString().padStart(2, '0')}`}
                            </p>
                          </div>
                        </div>
                        <Badge variant="outline" className="rounded-full">
                          <CheckCircle className="h-3 w-3 mr-1 text-green-500" />
                          Received
                        </Badge>
                      </div>
                      {sub.videoUrl && (
                        <video 
                          src={sub.videoUrl} 
                          controls 
                          className="w-full aspect-video bg-black"
                          data-testid={`video-player-${sub.id}`}
                        />
                      )}
                    </Card>
                  ))}
                </div>
              ) : (
                <div className={`text-center py-8 px-4 rounded-xl ${theme.cardBgLight} dark:bg-muted/20 border border-dashed border-border/60 transition-colors duration-300`}>
                  <div className={`w-12 h-12 mx-auto mb-3 rounded-full ${theme.cardBg} flex items-center justify-center`}>
                    <Video className={`w-6 h-6 ${theme.textSecondary}`} />
                  </div>
                  <p className={`${theme.textSecondary} ${theme.bodyFont} mb-1 transition-all duration-300`}>No videos yet</p>
                  <p className={`text-sm ${theme.textSecondary} ${theme.bodyFont} transition-all duration-300`}>
                    Share your invite link to start collecting
                  </p>
                </div>
              )}
            </div>
          </motion.div>

          {/* Right Column - Preview Card */}
          <motion.div 
            className="contents lg:block lg:space-y-6"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1 }}
          >
            {/* Video Preview Player */}
            <div className="order-3 lg:order-none px-8 lg:px-0 aspect-square">
              <VideoPreviewPlayer
                submissions={project.submissions || []}
                recipientName={project.recipientFullName}
                occasionType={project.occasionType}
                cardImage={cardImage}
                onUploadImage={() => cardImageInputRef.current?.click()}
                theme={theme}
                useValentineTemplate={project.useValentineTemplate || false}
                compiledVideoUrl={project.compiledVideoUrl}
              />
              <input
                type="file"
                accept="image/*"
                ref={cardImageInputRef}
                onChange={handleCardImageUpload}
                className="hidden"
              />
            </div>

            {/* Video & Photo Collector */}
            <div className="order-10 lg:order-none">
              <MediaCollector 
                projectId={project.id}
                theme={theme}
                onUploadComplete={() => {
                  queryClient.invalidateQueries({ queryKey: ["/api/projects", id] });
                }}
                isAuthenticated={isAuthenticated}
                onAuthRequired={() => setShowSignupPrompt(true)}
              />
            </div>

            {/* Package Selection - Only show when there are submissions */}
            <div className="order-4 lg:order-none">
            {submissionCount > 0 && (
              <Card className="border-[#C9A36A]/30 bg-white dark:bg-card">
                <CardContent className="pt-6 space-y-4">
                  <div className="flex items-center gap-3 mb-2">
                    <Checkbox 
                      id="ready-to-finalize"
                      checked={readyToFinalize}
                      onCheckedChange={(checked) => setReadyToFinalize(checked === true)}
                      className="border-[#C9A36A] data-[state=checked]:bg-[#C9A36A] data-[state=checked]:border-[#C9A36A]"
                      data-testid="checkbox-ready-to-finalize"
                    />
                    <label 
                      htmlFor="ready-to-finalize" 
                      className="flex items-center gap-2 cursor-pointer"
                    >
                      <Package className="w-5 h-5 text-[#C9A36A]" />
                      <span className="font-medium text-[#0B0B0B] dark:text-foreground">Ready to finalize?</span>
                    </label>
                  </div>

                  {readyToFinalize && (
                    <>
                      <div className="space-y-3">
                        <PackageOption 
                          selected={selectedPackage === "standard"}
                          onClick={() => setSelectedPackage("standard")}
                          title="Standard"
                          price="$20"
                          description="Vertical montage compilation"
                          testId="button-select-standard"
                        />
                        <PackageOption 
                          selected={selectedPackage === "pro"}
                          onClick={() => setSelectedPackage("pro")}
                          title="Pro Edit"
                          price="$35"
                          description="Captions, music & transitions"
                          popular
                          testId="button-select-pro"
                        />
                        <PackageOption 
                          selected={selectedPackage === "card"}
                          onClick={() => setSelectedPackage("card")}
                          title="Physical Video Card"
                          price="$100"
                          description="Premium linen card with 1080p screen"
                          testId="button-select-card"
                        />
                      </div>

                      <div className="pt-2 space-y-2 text-sm text-muted-foreground">
                        {selectedPackage === "card" && (
                          <>
                            <p className="flex items-center gap-2">
                              <Check className="w-4 h-4 text-[#C9A36A]" />
                              Includes Pro Edit (captions & music)
                            </p>
                            <p className="flex items-center gap-2">
                              <Check className="w-4 h-4 text-[#C9A36A]" />
                              1080p embedded screen
                            </p>
                            <p className="flex items-center gap-2">
                              <Check className="w-4 h-4 text-[#C9A36A]" />
                              Free shipping included
                            </p>
                          </>
                        )}
                        {selectedPackage === "pro" && (
                          <p className="flex items-center gap-2">
                            <Check className="w-4 h-4 text-[#C9A36A]" />
                            Professional captions & background music
                          </p>
                        )}
                        {selectedPackage === "standard" && (
                          <p className="flex items-center gap-2">
                            <Check className="w-4 h-4 text-[#C9A36A]" />
                            Digital download ready to share
                          </p>
                        )}
                      </div>

                      <Button 
                        className="w-full bg-[#C9A36A] hover:bg-[#C9A36A]/90 text-white rounded-lg h-10 text-sm"
                        onClick={() => {
                          toast({
                            title: "Payment coming soon",
                            description: "Stripe checkout will be integrated here.",
                          });
                        }}
                        data-testid="button-finalize-order"
                      >
                        <CreditCard className="mr-2 h-3.5 w-3.5" />
                        Finalize & Pay
                        <ArrowRight className="ml-2 h-3.5 w-3.5" />
                      </Button>
                      <p className="text-center text-xs text-muted-foreground">
                        Secure checkout powered by Stripe
                      </p>
                    </>
                  )}
                </CardContent>
              </Card>
            )}
            </div>

            
          </motion.div>
        </div>
      </div>
      {/* Edit Recipient Dialog */}
      <Dialog open={editRecipientOpen} onOpenChange={setEditRecipientOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Edit Recipient Name</DialogTitle>
          </DialogHeader>
          <div className="py-4">
            <Label htmlFor="recipient-name">Who is this gift for?</Label>
            <Input
              id="recipient-name"
              value={editRecipientValue}
              onChange={(e) => {
                setEditRecipientValue(e.target.value);
                debouncedSave({ recipientFullName: e.target.value });
              }}
              placeholder="Enter recipient's name"
              className="mt-2"
              data-testid="input-edit-recipient"
            />
            <p className="text-xs text-muted-foreground mt-2">Changes save automatically</p>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditRecipientOpen(false)}>
              Done
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      {/* Edit Occasion Dialog */}
      <Dialog open={editOccasionOpen} onOpenChange={setEditOccasionOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Edit Occasion</DialogTitle>
          </DialogHeader>
          <div className="py-4">
            <Label>What's the occasion?</Label>
            <Select 
              value={editOccasionValue} 
              onValueChange={(value) => {
                setEditOccasionValue(value);
                updateProject.mutate({ occasionType: value });
              }}
            >
              <SelectTrigger className="mt-2" data-testid="select-occasion">
                <SelectValue placeholder="Select an occasion" />
              </SelectTrigger>
              <SelectContent>
                {OCCASION_OPTIONS.map((occasion) => (
                  <SelectItem key={occasion} value={occasion}>
                    {occasion}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <p className="text-xs text-muted-foreground mt-2">Changes save automatically</p>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditOccasionOpen(false)}>
              Done
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      {/* Edit Deadline Dialog */}
      <Dialog open={editDeadlineOpen} onOpenChange={setEditDeadlineOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Set Delivery Deadline</DialogTitle>
          </DialogHeader>
          <div className="py-4">
            <Label>When do you need this gift by?</Label>
            <div className="mt-2 flex justify-center">
              <Calendar
                mode="single"
                selected={editDeadlineValue}
                onSelect={(date) => {
                  setEditDeadlineValue(date);
                  if (date) {
                    updateProject.mutate({ deliveryDeadline: date.toISOString() });
                  }
                }}
                disabled={(date) => date < startOfDay(new Date())}
                className="rounded-md border"
                data-testid="calendar-deadline"
              />
            </div>
            {editDeadlineValue && (
              <p className="text-center text-sm text-muted-foreground mt-2">
                Selected: {format(editDeadlineValue, "MMMM d, yyyy")}
              </p>
            )}
            <p className="text-xs text-muted-foreground mt-2 text-center">Changes save automatically</p>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditDeadlineOpen(false)}>
              Done
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      {/* Edit Message Dialog */}
      <Dialog open={editMessageOpen} onOpenChange={setEditMessageOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Why are we making this video?</DialogTitle>
          </DialogHeader>
          <div className="py-4">
            <Label htmlFor="message">Share the reason with contributors</Label>
            <Textarea
              id="message"
              value={editMessageValue}
              onChange={(e) => {
                setEditMessageValue(e.target.value);
                debouncedSave({ message: e.target.value });
              }}
              placeholder="e.g., We're celebrating Mom's 60th birthday and want to surprise her with video messages from family and friends!"
              className="mt-2 min-h-[100px]"
              data-testid="input-edit-message"
            />
            <p className="text-xs text-muted-foreground mt-2">Changes save automatically</p>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditMessageOpen(false)}>
              Done
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      
      {/* Delete Clip Confirmation Dialog */}
      <Dialog open={!!deleteClipId} onOpenChange={(open) => !open && setDeleteClipId(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Delete this clip?</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-muted-foreground py-2">
            This will permanently remove the clip from your project. This action cannot be undone.
          </p>
          <DialogFooter className="flex gap-2">
            <Button variant="outline" onClick={() => setDeleteClipId(null)}>
              Cancel
            </Button>
            <Button 
              variant="destructive" 
              onClick={() => deleteClipId && deleteSubmission.mutate(deleteClipId)}
              disabled={deleteSubmission.isPending}
              data-testid="button-confirm-delete-clip"
            >
              {deleteSubmission.isPending ? (
                <Loader2 className="w-4 h-4 mr-1 animate-spin" />
              ) : (
                <Trash2 className="w-4 h-4 mr-1" />
              )}
              Delete
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Edit Prompts Dialog - Multi-select */}
      <Dialog open={editPromptsOpen} onOpenChange={setEditPromptsOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Select Prompt Questions</DialogTitle>
          </DialogHeader>
          <div className="py-4">
            <p className="text-sm text-muted-foreground mb-4">
              Choose questions to guide contributors on what to say. Select multiple options.
            </p>
            <div className="space-y-2">
              {PREDEFINED_PROMPTS.map((prompt) => (
                <div 
                  key={prompt}
                  className={`flex items-center gap-3 p-3 rounded-lg border-2 cursor-pointer transition-all ${
                    selectedPrompts.includes(prompt) 
                      ? 'border-[#C9A36A] bg-[#C9A36A]/10' 
                      : 'border-border hover:border-[#C9A36A]/50'
                  }`}
                  onClick={() => {
                    if (selectedPrompts.includes(prompt)) {
                      setSelectedPrompts(selectedPrompts.filter(p => p !== prompt));
                    } else {
                      setSelectedPrompts([...selectedPrompts, prompt]);
                    }
                  }}
                  data-testid={`prompt-option-${prompt.replace(/\s+/g, '-').toLowerCase()}`}
                >
                  <Checkbox 
                    checked={selectedPrompts.includes(prompt)}
                    onCheckedChange={(checked) => {
                      if (checked) {
                        setSelectedPrompts([...selectedPrompts, prompt]);
                      } else {
                        setSelectedPrompts(selectedPrompts.filter(p => p !== prompt));
                      }
                    }}
                  />
                  <span className="text-sm">{prompt}</span>
                </div>
              ))}
              
              {/* Custom prompts that were added */}
              {selectedPrompts.filter(p => !PREDEFINED_PROMPTS.includes(p)).map((prompt) => (
                <div 
                  key={prompt}
                  className="flex items-center gap-3 p-3 rounded-lg border-2 border-[#C9A36A] bg-[#C9A36A]/10 cursor-pointer transition-all"
                  onClick={() => setSelectedPrompts(selectedPrompts.filter(p => p !== prompt))}
                  data-testid={`prompt-option-custom-${prompt.replace(/\s+/g, '-').toLowerCase()}`}
                >
                  <Checkbox checked={true} onCheckedChange={() => setSelectedPrompts(selectedPrompts.filter(p => p !== prompt))} />
                  <span className="text-sm">{prompt}</span>
                  <Badge variant="secondary" className="text-xs ml-auto">Custom</Badge>
                </div>
              ))}
              
              {/* Create your own... */}
              <div className="pt-2 border-t border-border/50">
                <p className="text-xs text-muted-foreground mb-2">Create your own...</p>
                <div className="flex gap-2">
                  <Input
                    placeholder="Write a custom prompt"
                    value={customPromptInput}
                    onChange={(e) => setCustomPromptInput(e.target.value)}
                    className="flex-1 text-sm"
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && customPromptInput.trim()) {
                        e.preventDefault();
                        if (!selectedPrompts.includes(customPromptInput.trim())) {
                          setSelectedPrompts([...selectedPrompts, customPromptInput.trim()]);
                        }
                        setCustomPromptInput("");
                      }
                    }}
                    data-testid="input-custom-prompt"
                  />
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      if (customPromptInput.trim() && !selectedPrompts.includes(customPromptInput.trim())) {
                        setSelectedPrompts([...selectedPrompts, customPromptInput.trim()]);
                        setCustomPromptInput("");
                      }
                    }}
                    disabled={!customPromptInput.trim()}
                    data-testid="button-add-custom-prompt"
                  >
                    <Plus className="w-4 h-4" />
                  </Button>
                </div>
              </div>
            </div>
            {selectedPrompts.length > 0 && (
              <p className="text-sm text-[#C9A36A] mt-3 font-medium">
                {selectedPrompts.length} prompt{selectedPrompts.length !== 1 ? 's' : ''} selected
              </p>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditPromptsOpen(false)}>
              Cancel
            </Button>
            <Button 
              onClick={async () => {
                const promptQuestions = selectedPrompts.map((q, i) => ({
                  id: `prompt-${i}`,
                  question: q,
                  order: i + 1
                }));
                await apiRequest("PATCH", `/api/projects/${id}`, { promptQuestions });
                queryClient.invalidateQueries({ queryKey: ["/api/projects", id] });
                setEditPromptsOpen(false);
                toast({ title: "Prompts saved!" });
              }}
              className="bg-[#C9A36A] hover:bg-[#C9A36A]/90 text-white"
              data-testid="button-save-prompts"
            >
              Save Prompts
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Text Blast Dialog */}
      <Dialog open={textBlastOpen} onOpenChange={setTextBlastOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Text Blast</DialogTitle>
          </DialogHeader>
          <div className="py-4">
            <p className="text-sm text-muted-foreground mb-4">
              Set up auto-invites and notifications via SMS to keep contributors engaged.
            </p>
            <div className="space-y-3">
              <div className="p-4 bg-muted/30 rounded-lg border">
                <div className="flex items-center gap-3 mb-3">
                  <Phone className="w-5 h-5 text-[#C9A36A]" />
                  <span className="font-medium">SMS Notifications</span>
                </div>
                <p className="text-sm text-muted-foreground">
                  Automatically send reminders and updates to contributors who have joined via SMS.
                </p>
              </div>
              <p className="text-xs text-muted-foreground">
                Twilio integration required. Contact support to enable SMS features.
              </p>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setTextBlastOpen(false)}>
              Close
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Invite Dialog - Message Crafting */}
      <Dialog open={inviteOpen} onOpenChange={setInviteOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Craft Your Invite</DialogTitle>
          </DialogHeader>
          <div className="py-4 space-y-4">
            <div className="p-4 bg-muted/30 rounded-lg">
              <p className="text-sm font-medium mb-2">Message Preview</p>
              <div className="text-sm">
                <p className="mb-2">Hey [Name], {user?.fullName || 'You'} invited you to record a video for {project?.recipientFullName}'s {project?.occasionType?.toLowerCase() || 'special occasion'}!</p>
                <div className="border-l-2 border-[#C9A36A] pl-3 my-3">
                  {aiSummaryLoading ? (
                    <div className="flex items-center gap-2 py-4 text-sm text-muted-foreground">
                      <Loader2 className="w-4 h-4 animate-spin" />
                      Generating a personalized message...
                    </div>
                  ) : (
                    <Textarea
                      value={customInviteMessage}
                      onChange={(e) => setCustomInviteMessage(e.target.value)}
                      placeholder="(Optional) Add a custom note..."
                      className="min-h-[80px] bg-transparent border-0 p-0 resize-none focus-visible:ring-0"
                      maxLength={480}
                      data-testid="input-custom-invite-message"
                    />
                  )}
                </div>
                {project?.message && !aiSummaryLoading && (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={fetchAiSummary}
                    className="text-xs text-[#C9A36A] hover:text-[#C9A36A]/80"
                    data-testid="button-regenerate-ai"
                  >
                    <RefreshCw className="w-3 h-3 mr-1" />
                    Regenerate with AI
                  </Button>
                )}
                <p className="text-muted-foreground">Record at {shareLink.replace(window.location.origin, '[link]')}</p>
              </div>
              <p className="text-xs text-muted-foreground mt-2 text-right">
                {customInviteMessage.length}/480
              </p>
            </div>

            <div className="p-4 bg-muted/30 rounded-lg">
              <p className="text-sm font-medium mb-2">Invitees ({project?.smsGroupMembers?.length || 0})</p>
              {project?.smsGroupMembers && project.smsGroupMembers.length > 0 ? (
                <div className="space-y-2 max-h-32 overflow-y-auto">
                  {project.smsGroupMembers.map((member: any) => (
                    <div key={member.id} className="flex items-center gap-2 text-sm">
                      <div className="w-6 h-6 rounded-full bg-[#C9A36A]/20 flex items-center justify-center text-xs font-medium">
                        {member.name.charAt(0)}
                      </div>
                      <span>{member.name}</span>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-sm text-muted-foreground">No invitees added yet</p>
              )}
            </div>
          </div>
          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={() => setInviteOpen(false)}>
              Cancel
            </Button>
            <Button 
              variant="outline"
              onClick={async () => {
                const fullMessage = `Hey, ${user?.fullName || 'We'} invited you to record a video for ${project?.recipientFullName}'s ${project?.occasionType?.toLowerCase() || 'special occasion'}!${customInviteMessage ? '\n\n' + customInviteMessage : ''}\n\nRecord at ${shareLink}`;
                await navigator.clipboard.writeText(fullMessage);
                toast({ title: "Message copied!", description: "Paste it in your group chat or text" });
              }}
              data-testid="button-copy-invite"
            >
              <Copy className="w-4 h-4 mr-2" />
              Copy Message
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      {/* Auth Modal - Inline signup/login */}
      <Dialog open={showSignupPrompt} onOpenChange={(open) => {
        setShowSignupPrompt(open);
        if (!open) {
          setAuthStep("info");
          setAuthName("");
          setAuthPhone("");
          setAuthCode("");
          setAuthError("");
        }
      }}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>
              {authStep === "info" ? "Create your account" : "Enter verification code"}
            </DialogTitle>
          </DialogHeader>
          <div className="py-4">
            {authStep === "info" ? (
              <div className="space-y-4">
                <p className="text-muted-foreground text-sm">
                  Enter your name and phone number to save your project.
                </p>
                <div className="space-y-3">
                  <div>
                    <Label htmlFor="auth-name">Your name</Label>
                    <Input
                      id="auth-name"
                      placeholder="Enter your name"
                      value={authName}
                      onChange={(e) => setAuthName(e.target.value)}
                      data-testid="input-auth-name"
                    />
                  </div>
                  <div>
                    <Label htmlFor="auth-phone">Phone number</Label>
                    <Input
                      id="auth-phone"
                      type="tel"
                      placeholder="+1 (555) 123-4567"
                      value={authPhone}
                      onChange={(e) => setAuthPhone(e.target.value)}
                      data-testid="input-auth-phone"
                    />
                  </div>
                </div>
                {authError && (
                  <p className="text-destructive text-sm">{authError}</p>
                )}
                <Button
                  className="w-full bg-[#C9A36A] hover:bg-[#C9A36A]/90 text-white"
                  disabled={authSubmitting || !authName.trim() || !authPhone.trim()}
                  onClick={async () => {
                    setAuthSubmitting(true);
                    setAuthError("");
                    try {
                      // Try signup first
                      let response = await fetch("/api/auth/signup", {
                        method: "POST",
                        headers: { "Content-Type": "application/json" },
                        body: JSON.stringify({ name: authName.trim(), phone: authPhone.trim() }),
                      });
                      
                      if (!response.ok) {
                        const data = await response.json();
                        // If user exists, try login instead
                        if (data.message?.includes("already exists")) {
                          response = await fetch("/api/auth/login", {
                            method: "POST",
                            headers: { "Content-Type": "application/json" },
                            body: JSON.stringify({ phone: authPhone.trim() }),
                          });
                          if (!response.ok) {
                            const loginData = await response.json();
                            throw new Error(loginData.message || "Failed to send code");
                          }
                        } else {
                          throw new Error(data.message || "Failed to send code");
                        }
                      }
                      
                      setAuthStep("verify");
                    } catch (err: any) {
                      setAuthError(err.message || "Something went wrong");
                    } finally {
                      setAuthSubmitting(false);
                    }
                  }}
                  data-testid="button-auth-continue"
                >
                  {authSubmitting ? (
                    <>
                      <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                      Sending code...
                    </>
                  ) : (
                    "Continue"
                  )}
                </Button>
              </div>
            ) : (
              <div className="space-y-4">
                <p className="text-muted-foreground text-sm">
                  Enter the 6-digit code sent to {authPhone}
                </p>
                <p className="text-xs text-muted-foreground bg-muted/50 p-2 rounded">
                  Hint: The code is <span className="font-mono font-bold">000000</span> until SMS is configured
                </p>
                <div>
                  <Label htmlFor="auth-code">Verification code</Label>
                  <Input
                    id="auth-code"
                    placeholder="000000"
                    value={authCode}
                    onChange={(e) => setAuthCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
                    maxLength={6}
                    className="text-center text-2xl tracking-widest font-mono"
                    data-testid="input-auth-code"
                  />
                </div>
                {authError && (
                  <p className="text-destructive text-sm">{authError}</p>
                )}
                <Button
                  className="w-full bg-[#C9A36A] hover:bg-[#C9A36A]/90 text-white"
                  disabled={authSubmitting || authCode.length !== 6}
                  onClick={async () => {
                    setAuthSubmitting(true);
                    setAuthError("");
                    try {
                      const response = await fetch("/api/auth/verify", {
                        method: "POST",
                        headers: { "Content-Type": "application/json" },
                        body: JSON.stringify({ 
                          phone: authPhone.trim(), 
                          code: authCode,
                          name: authName.trim()
                        }),
                      });
                      
                      if (!response.ok) {
                        const data = await response.json();
                        throw new Error(data.message || "Invalid code");
                      }
                      
                      // Success! Refresh auth state and close dialog
                      queryClient.invalidateQueries({ queryKey: ["/api/auth/me"] });
                      setShowSignupPrompt(false);
                      toast({ title: "Welcome!", description: "You're now logged in" });
                    } catch (err: any) {
                      setAuthError(err.message || "Invalid code");
                    } finally {
                      setAuthSubmitting(false);
                    }
                  }}
                  data-testid="button-auth-verify"
                >
                  {authSubmitting ? (
                    <>
                      <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                      Verifying...
                    </>
                  ) : (
                    "Verify & Continue"
                  )}
                </Button>
                <Button
                  variant="ghost"
                  className="w-full"
                  onClick={() => setAuthStep("info")}
                  data-testid="button-auth-back"
                >
                  Back
                </Button>
              </div>
            )}
          </div>
        </DialogContent>
      </Dialog>

      {/* Valentine Preview Dialog */}
      <Dialog open={valentinePreviewOpen} onOpenChange={setValentinePreviewOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Heart className="w-5 h-5 text-pink-500" />
              Valentine's Template Preview
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="aspect-[9/16] bg-black rounded-lg overflow-hidden">
              <video 
                src={valentinePreviewVideo} 
                controls 
                autoPlay 
                loop
                muted
                playsInline
                className="w-full h-full object-contain"
                data-testid="video-valentine-preview"
              />
            </div>
            <Button 
              className="w-full bg-gradient-to-r from-pink-500 to-red-500 hover:from-pink-600 hover:to-red-600 text-white"
              onClick={() => {
                setValentinePreviewOpen(false);
                setValentineUploadOpen(true);
              }}
              data-testid="button-use-template-from-preview"
            >
              <Music className="w-4 h-4 mr-2" />
              Use This Template
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Valentine Upload Dialog */}
      <Dialog open={valentineUploadOpen} onOpenChange={(open) => {
        setValentineUploadOpen(open);
        if (!open) {
          setValentineContributorMode(null);
          setValentineVideos([]);
        }
      }}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Heart className="w-5 h-5 text-pink-500" />
              Upload Your Valentine Clips
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            {/* Step 1: Ask about contributor count */}
            {!valentineContributorMode ? (
              <>
                <p className="text-sm text-muted-foreground">
                  Are these clips from one person or multiple people?
                </p>
                <div className="grid grid-cols-2 gap-3">
                  <button
                    className="p-4 rounded-lg border-2 border-pink-300 hover:border-pink-500 hover:bg-pink-50 dark:hover:bg-pink-950/30 transition-all text-center"
                    onClick={() => setValentineContributorMode("single")}
                    data-testid="button-contributor-single"
                  >
                    <div className="w-10 h-10 mx-auto mb-2 rounded-full bg-pink-100 dark:bg-pink-900/50 flex items-center justify-center">
                      <Users className="w-5 h-5 text-pink-500" />
                    </div>
                    <p className="font-medium text-sm">One Person</p>
                    <p className="text-xs text-muted-foreground mt-1">All clips are from me</p>
                  </button>
                  <button
                    className="p-4 rounded-lg border-2 border-pink-300 hover:border-pink-500 hover:bg-pink-50 dark:hover:bg-pink-950/30 transition-all text-center"
                    onClick={() => setValentineContributorMode("multiple")}
                    data-testid="button-contributor-multiple"
                  >
                    <div className="w-10 h-10 mx-auto mb-2 rounded-full bg-pink-100 dark:bg-pink-900/50 flex items-center justify-center">
                      <Users className="w-5 h-5 text-pink-500" />
                    </div>
                    <p className="font-medium text-sm">Multiple People</p>
                    <p className="text-xs text-muted-foreground mt-1">Each clip is from different people</p>
                  </button>
                </div>
              </>
            ) : (
              /* Step 2: Upload clips */
              (() => {
                const existingClips = project?.submissions?.length || 0;
                const totalClips = existingClips + valentineVideos.length;
                const remainingSlots = 13 - existingClips - valentineVideos.length;
                
                return (
                  <>
                    <div className="flex items-center justify-between">
                      <p className="text-sm text-muted-foreground">
                        Select up to {13 - existingClips} short video clips from your camera roll.
                      </p>
                      <button 
                        className="text-xs text-pink-500 hover:underline"
                        onClick={() => setValentineContributorMode(null)}
                      >
                        Change
                      </button>
                    </div>
                    <div className="text-xs text-muted-foreground bg-muted/50 rounded px-2 py-1 inline-block">
                      {valentineContributorMode === "single" ? "All clips from one person" : "Each clip from a different person"}
                    </div>
                    
                    {/* Upload progress */}
                    <div className="bg-muted/50 rounded-lg p-3">
                      <div className="flex items-center gap-2 mb-2">
                        <Music className="w-4 h-4 text-pink-500" />
                        <span className="text-sm font-medium">{totalClips} / 13 clips</span>
                      </div>
                      <div className="flex gap-1">
                        {Array.from({ length: 13 }).map((_, i) => (
                          <div 
                            key={i} 
                            className={`h-6 flex-1 rounded ${
                              i < existingClips
                                ? 'bg-gradient-to-b from-pink-600 to-red-600'
                                : i < totalClips
                                  ? 'bg-gradient-to-b from-pink-400 to-red-400' 
                                  : 'bg-gray-300 dark:bg-gray-600'
                            }`}
                          />
                        ))}
                      </div>
                      {existingClips > 0 && (
                        <p className="text-xs text-muted-foreground mt-2">
                          {existingClips} clip{existingClips !== 1 ? 's' : ''} already uploaded
                        </p>
                      )}
                    </div>

                    {/* File input area */}
                    {remainingSlots > 0 ? (
                      <div 
                        className="border-2 border-dashed border-pink-300 dark:border-pink-700 rounded-lg p-8 text-center cursor-pointer hover:bg-pink-50 dark:hover:bg-pink-950/30 transition-colors"
                        onClick={() => document.getElementById('valentine-video-input')?.click()}
                      >
                        <Upload className="w-10 h-10 mx-auto mb-3 text-pink-400" />
                        <p className="text-sm font-medium mb-1">Tap to select videos</p>
                        <p className="text-xs text-muted-foreground">Choose from your camera roll ({remainingSlots} slot{remainingSlots !== 1 ? 's' : ''} available)</p>
                        <input 
                          id="valentine-video-input"
                          type="file"
                          accept="video/*"
                          multiple
                          className="hidden"
                          onChange={(e) => {
                            const files = Array.from(e.target.files || []);
                            const maxNew = 13 - existingClips - valentineVideos.length;
                            const newVideos = files.slice(0, maxNew);
                            setValentineVideos(prev => [...prev, ...newVideos]);
                            if (files.length > maxNew) {
                              toast({ title: `Added ${newVideos.length} clips`, description: `Maximum ${13 - existingClips} new clips allowed` });
                            }
                            e.target.value = '';
                          }}
                          data-testid="input-valentine-videos"
                        />
                      </div>
                    ) : (
                      <div className="bg-green-50 dark:bg-green-950/30 border border-green-200 dark:border-green-800 rounded-lg p-4 text-center">
                        <p className="text-sm text-green-700 dark:text-green-300 font-medium">All 13 slots filled!</p>
                      </div>
                    )}

                    {/* Preview thumbnails of newly selected videos */}
                    {valentineVideos.length > 0 && (
                      <div className="grid grid-cols-4 gap-2">
                        {valentineVideos.map((video, i) => (
                          <div key={i} className="relative aspect-square bg-muted rounded-lg overflow-hidden">
                            <video 
                              src={URL.createObjectURL(video)} 
                              className="w-full h-full object-cover"
                            />
                            <button
                              className="absolute top-1 right-1 w-5 h-5 bg-red-500 rounded-full flex items-center justify-center text-white"
                              onClick={() => setValentineVideos(prev => prev.filter((_, idx) => idx !== i))}
                              data-testid={`button-remove-clip-${i}`}
                            >
                              <X className="w-3 h-3" />
                            </button>
                            <span className="absolute bottom-1 left-1 text-xs bg-black/60 text-white px-1 rounded">
                              {existingClips + i + 1}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </>
                );
              })()
            )}

            <DialogFooter className="gap-2">
              <Button 
                variant="outline" 
                onClick={() => {
                  setValentineUploadOpen(false);
                  setValentineContributorMode(null);
                  setValentineVideos([]);
                }}
                disabled={valentineUploading}
              >
                Cancel
              </Button>
              {valentineContributorMode && (
                <Button 
                  className="bg-gradient-to-r from-pink-500 to-red-500 hover:from-pink-600 hover:to-red-600 text-white"
                  disabled={valentineVideos.length === 0 || valentineUploading}
                  onClick={async () => {
                    setValentineUploading(true);
                    try {
                      const uploadedSubmissions: { id: string; videoUrl: string; name: string; duration: number }[] = [];
                      
                      // Generate a single contributor key for single-contributor mode
                      const batchKey = valentineContributorMode === "single" 
                        ? crypto.randomUUID() 
                        : null;
                      
                      // Upload each video using the upload-media endpoint
                      for (let i = 0; i < valentineVideos.length; i++) {
                        const video = valentineVideos[i];
                        const formData = new FormData();
                        formData.append("video", video);
                        formData.append("contributorName", `Valentine Clip ${i + 1}`);
                        
                        // For single contributor mode, all clips share the same key
                        // For multiple contributor mode, each clip gets its own key
                        const contributorKey = batchKey || crypto.randomUUID();
                        formData.append("manualContributorKey", contributorKey);
                        
                        const response = await fetch(`/api/projects/${id}/upload-media`, {
                          method: "POST",
                          body: formData,
                        });
                        
                        if (!response.ok) {
                          throw new Error(`Upload failed for clip ${i + 1}`);
                        }
                        
                        const submission = await response.json();
                        uploadedSubmissions.push({
                          id: submission.id,
                          videoUrl: submission.videoUrl,
                          name: `Clip ${i + 1}`,
                          duration: submission.durationSeconds || 5,
                        });
                      }
                      
                      // Enable the template
                      await apiRequest("PATCH", `/api/projects/${id}`, { useValentineTemplate: true });
                      
                      queryClient.invalidateQueries({ queryKey: ["/api/projects", id] });
                      setValentineUploadOpen(false);
                      setValentineVideos([]);
                      setValentineContributorMode(null);
                      
                      // Open trim dialog with uploaded submissions
                      if (uploadedSubmissions.length > 0) {
                        setTrimQueue(uploadedSubmissions);
                        setCurrentTrimIndex(0);
                        setTrimDialogOpen(true);
                        toast({ 
                          title: "Videos uploaded!", 
                          description: "Now select the best 1 second from each clip" 
                        });
                      }
                    } catch (err) {
                      console.error("Valentine upload error:", err);
                      toast({ title: "Upload failed", description: "Please try again", variant: "destructive" });
                    } finally {
                      setValentineUploading(false);
                    }
                  }}
                  data-testid="button-confirm-valentine-template"
                >
                  {valentineUploading ? (
                    <>
                      <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                      Uploading...
                    </>
                  ) : (
                    "Confirm & Use Template"
                  )}
                </Button>
              )}
            </DialogFooter>
          </div>
        </DialogContent>
      </Dialog>

      {/* Trim Dialog */}
      <Dialog open={trimDialogOpen} onOpenChange={(open) => {
        if (!open) {
          setTrimDialogOpen(false);
          setTrimQueue([]);
          setCurrentTrimIndex(0);
          // Refresh to show any saved trims
          queryClient.invalidateQueries({ queryKey: ["/api/projects", id] });
        }
      }}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center justify-between">
              <span className="flex items-center gap-2">
                <Heart className="w-5 h-5 text-pink-500" />
                Select Your Moment
              </span>
              <Badge variant="secondary">
                {currentTrimIndex + 1} / {trimQueue.length}
              </Badge>
            </DialogTitle>
          </DialogHeader>
          
          {trimQueue[currentTrimIndex] && (
            <VideoTrimmer
              videoUrl={trimQueue[currentTrimIndex].videoUrl}
              videoDuration={trimQueue[currentTrimIndex].duration}
              clipDuration={1000}
              onTrimConfirm={async (trimStartMs) => {
                try {
                  const response = await fetch(`/api/submissions/${trimQueue[currentTrimIndex].id}/trim`, {
                    method: "PATCH",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ trimStartMs, trimDurationMs: 1000 }),
                  });
                  
                  if (!response.ok) {
                    throw new Error("Failed to save trim");
                  }
                  
                  // Invalidate after each successful trim
                  queryClient.invalidateQueries({ queryKey: ["/api/projects", id] });
                  
                  if (currentTrimIndex < trimQueue.length - 1) {
                    setCurrentTrimIndex(prev => prev + 1);
                    toast({ title: `Clip ${currentTrimIndex + 1} saved!`, description: `${trimQueue.length - currentTrimIndex - 1} clips remaining` });
                  } else {
                    setTrimDialogOpen(false);
                    setTrimQueue([]);
                    setCurrentTrimIndex(0);
                    toast({ 
                      title: "All clips trimmed!", 
                      description: "Your Valentine video is ready to compile" 
                    });
                  }
                } catch (err) {
                  toast({ title: "Failed to save trim", description: "Please try again", variant: "destructive" });
                }
              }}
              onCancel={() => {
                // Invalidate to show any already-saved trims
                queryClient.invalidateQueries({ queryKey: ["/api/projects", id] });
                
                if (currentTrimIndex < trimQueue.length - 1) {
                  setCurrentTrimIndex(prev => prev + 1);
                } else {
                  setTrimDialogOpen(false);
                  setTrimQueue([]);
                  setCurrentTrimIndex(0);
                }
              }}
            />
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}

function MediaCollector({
  projectId,
  theme,
  onUploadComplete,
  isAuthenticated,
  onAuthRequired,
}: {
  projectId: string;
  theme: {
    bg: string;
    accentBg: string;
    accentBgLight: string;
    accent: string;
    textPrimary: string;
    textSecondary: string;
    cardBg: string;
    bodyFont: string;
  };
  onUploadComplete: () => void;
  isAuthenticated: boolean;
  onAuthRequired: () => void;
}) {
  const { toast } = useToast();
  const [uploadingVideo, setUploadingVideo] = useState(false);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [contributorName, setContributorName] = useState("");
  const [showNameInput, setShowNameInput] = useState<"video" | "photo" | null>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const videoInputRef = React.useRef<HTMLInputElement>(null);
  const photoInputRef = React.useRef<HTMLInputElement>(null);

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      const type = file.type.startsWith("video/") ? "video" : file.type.startsWith("image/") ? "photo" : null;
      if (type) {
        handleFileSelect(file, type);
      } else {
        toast({
          title: "Invalid file type",
          description: "Please drop a video or image file.",
          variant: "destructive",
        });
      }
    }
  };

  const handleFileSelect = (file: File, type: "video" | "photo") => {
    if (!isAuthenticated) {
      onAuthRequired();
      return;
    }
    setSelectedFile(file);
    setShowNameInput(type);
  };

  const handleUpload = async () => {
    if (!selectedFile || !contributorName.trim()) return;
    
    const isVideo = showNameInput === "video";
    isVideo ? setUploadingVideo(true) : setUploadingPhoto(true);

    try {
      const formData = new FormData();
      formData.append(isVideo ? "video" : "photo", selectedFile);
      formData.append("contributorName", contributorName.trim());
      formData.append("projectId", projectId);

      const response = await fetch(`/api/projects/${projectId}/upload-media`, {
        method: "POST",
        body: formData,
      });

      if (!response.ok) {
        throw new Error("Upload failed");
      }

      toast({
        title: isVideo ? "Video uploaded" : "Photo uploaded",
        description: `${contributorName}'s ${isVideo ? "video" : "photo"} has been added.`,
      });

      setContributorName("");
      setSelectedFile(null);
      setShowNameInput(null);
      onUploadComplete();
    } catch (error) {
      toast({
        title: "Upload failed",
        description: "Please try again.",
        variant: "destructive",
      });
    } finally {
      setUploadingVideo(false);
      setUploadingPhoto(false);
    }
  };

  const cancelUpload = () => {
    setSelectedFile(null);
    setShowNameInput(null);
    setContributorName("");
  };

  return (
    <Card className={`border-border/40 ${theme.cardBg} dark:bg-card transition-colors duration-300`}>
      <CardContent className="p-4">
        <p className={`text-sm font-medium ${theme.textPrimary} dark:text-foreground mb-3`}>Add to submissions</p>
        
        {showNameInput ? (
          <div className="space-y-3">
            <div className="flex items-center gap-2 p-2 bg-muted/50 rounded-lg">
              {showNameInput === "video" ? (
                <Video className="w-4 h-4 text-muted-foreground" />
              ) : (
                <Image className="w-4 h-4 text-muted-foreground" />
              )}
              <span className="text-sm text-muted-foreground truncate flex-1">
                {selectedFile?.name}
              </span>
              <Button 
                size="icon" 
                variant="ghost" 
                className="h-6 w-6"
                onClick={cancelUpload}
              >
                <X className="w-4 h-4" />
              </Button>
            </div>
            <Input
              placeholder="Contributor's name"
              value={contributorName}
              onChange={(e) => setContributorName(e.target.value)}
              data-testid="input-contributor-name"
            />
            <div className="flex gap-2">
              <Button 
                variant="outline" 
                size="sm" 
                className="flex-1"
                onClick={cancelUpload}
              >
                Cancel
              </Button>
              <Button 
                size="sm" 
                className="flex-1 bg-[#C9A36A] hover:bg-[#C9A36A]/90 text-white"
                onClick={handleUpload}
                disabled={!contributorName.trim() || uploadingVideo || uploadingPhoto}
                data-testid="button-confirm-upload"
              >
                {(uploadingVideo || uploadingPhoto) ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <>
                    <Upload className="w-4 h-4 mr-1" />
                    Upload
                  </>
                )}
              </Button>
            </div>
          </div>
        ) : (
          <div className="space-y-3">
            <div className="flex gap-2">
              <input
                type="file"
                accept="video/*"
                ref={videoInputRef}
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) handleFileSelect(file, "video");
                  e.target.value = "";
                }}
                className="hidden"
              />
              <input
                type="file"
                accept="image/*"
                ref={photoInputRef}
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) handleFileSelect(file, "photo");
                  e.target.value = "";
                }}
                className="hidden"
              />
              <Button 
                variant="outline" 
                size="sm" 
                className="flex-1"
                onClick={() => {
                  if (!isAuthenticated) {
                    onAuthRequired();
                    return;
                  }
                  videoInputRef.current?.click();
                }}
                data-testid="button-add-video"
              >
                <Video className="w-4 h-4 mr-1" />
                Video
              </Button>
              <Button 
                variant="outline" 
                size="sm" 
                className="flex-1"
                onClick={() => {
                  if (!isAuthenticated) {
                    onAuthRequired();
                    return;
                  }
                  photoInputRef.current?.click();
                }}
                data-testid="button-add-photo"
              >
                <Image className="w-4 h-4 mr-1" />
                Photo
              </Button>
            </div>
            
            <div 
              className={`border-2 border-dashed rounded-lg p-4 text-center transition-all cursor-pointer ${
                isDragging 
                  ? 'border-[#C9A36A] bg-[#C9A36A]/10' 
                  : 'border-border/60 hover:border-[#C9A36A]/50'
              }`}
              onDragOver={handleDragOver}
              onDragLeave={handleDragLeave}
              onDrop={handleDrop}
              onClick={() => {
                if (!isAuthenticated) {
                  onAuthRequired();
                  return;
                }
                videoInputRef.current?.click();
              }}
              data-testid="dropzone"
            >
              <Upload className={`w-6 h-6 mx-auto mb-2 ${isDragging ? 'text-[#C9A36A]' : 'text-muted-foreground'}`} />
              <p className={`text-sm ${isDragging ? 'text-[#C9A36A]' : 'text-muted-foreground'}`}>
                {isDragging ? 'Drop file here' : 'Or drag and drop files here'}
              </p>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

function generateOccasionMessage(occasionType: string | null, recipientName: string): string {
  const name = recipientName ? recipientName.split(' ')[0] : "You";
  switch (occasionType) {
    case "Birthday":
      return `Happy Birthday, ${name}!`;
    case "Anniversary":
      return `Happy Anniversary, ${name}!`;
    case "Valentines":
      return `Happy Valentine's Day, ${name}!`;
    case "Graduation":
      return `Congratulations, ${name}!`;
    case "Retirement":
      return `Happy Retirement, ${name}!`;
    case "Wedding":
      return `Congratulations on Your Wedding, ${name}!`;
    case "Baby Shower":
      return `Welcome Baby, ${name}!`;
    case "Farewell":
      return `We'll Miss You, ${name}!`;
    case "Get Well Soon":
      return `Get Well Soon, ${name}!`;
    case "Thank You":
      return `Thank You, ${name}!`;
    default:
      return `For ${name}`;
  }
}

function VideoPreviewPlayer({
  submissions,
  recipientName,
  occasionType,
  cardImage,
  onUploadImage,
  theme,
  useValentineTemplate,
  compiledVideoUrl,
}: {
  submissions: Array<{ id: string; videoUrl?: string; contributorName: string }>;
  recipientName: string;
  occasionType: string | null;
  cardImage: string | null;
  onUploadImage: () => void;
  theme: {
    bg: string;
    accentBg: string;
    accentBgLight: string;
    accent: string;
    textPrimary: string;
    textSecondary: string;
    titleFont: string;
    bodyFont: string;
    cardBg: string;
  };
  useValentineTemplate?: boolean;
  compiledVideoUrl?: string | null;
}) {
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentVideoIndex, setCurrentVideoIndex] = useState(-1);
  const [showTitleCard, setShowTitleCard] = useState(true);
  const [isFading, setIsFading] = useState(false);
  const [titleCardOpacity, setTitleCardOpacity] = useState(1);
  const [playingCompiled, setPlayingCompiled] = useState(false);
  const videoRef = React.useRef<HTMLVideoElement>(null);

  const videosWithUrls = submissions.filter(s => s.videoUrl);
  const occasionMessage = generateOccasionMessage(occasionType, recipientName);
  
  // For Valentine template: only show play if compiled video exists
  // For regular projects: show play if any videos exist
  const canPlay = useValentineTemplate 
    ? Boolean(compiledVideoUrl) 
    : videosWithUrls.length > 0;

  const handlePlay = () => {
    if (!canPlay) return;
    setIsFading(true);
    
    if (useValentineTemplate && compiledVideoUrl) {
      // Play compiled video
      setPlayingCompiled(true);
    } else {
      setCurrentVideoIndex(0);
    }
    
    setTimeout(() => {
      setTitleCardOpacity(0);
      
      setTimeout(() => {
        setShowTitleCard(false);
        setIsPlaying(true);
        setIsFading(false);
        setTitleCardOpacity(1);
      }, 500);
    }, 1000);
  };

  const handleVideoEnd = () => {
    if (playingCompiled) {
      // Compiled video ended
      setIsPlaying(false);
      setShowTitleCard(true);
      setPlayingCompiled(false);
    } else if (currentVideoIndex < videosWithUrls.length - 1) {
      setCurrentVideoIndex(currentVideoIndex + 1);
    } else {
      setIsPlaying(false);
      setShowTitleCard(true);
      setCurrentVideoIndex(-1);
    }
  };

  const handleStop = () => {
    setIsPlaying(false);
    setShowTitleCard(true);
    setCurrentVideoIndex(-1);
    setPlayingCompiled(false);
    setIsFading(false);
    setTitleCardOpacity(1);
    if (videoRef.current) {
      videoRef.current.pause();
    }
  };

  React.useEffect(() => {
    if (isPlaying && videoRef.current) {
      videoRef.current.play().catch(() => {});
    }
  }, [isPlaying, playingCompiled, currentVideoIndex]);

  return (
    <Card className={`overflow-hidden border-border/40 ${theme.cardBg} dark:bg-card transition-colors duration-300`}>
      <div className={`aspect-[9/16] ${theme.bg} dark:from-muted dark:to-muted/50 relative flex items-center justify-center transition-colors duration-300`}>
        {showTitleCard ? (
          <div 
            className="absolute inset-0 transition-opacity duration-500"
            style={{ opacity: titleCardOpacity }}
          >
            <img 
              src={cardImage || defaultTitleCard} 
              alt="Title card"
              className="absolute inset-0 w-full h-full object-cover"
            />
            
            <div className={`absolute inset-0 flex flex-col items-center justify-center`}>
              <div className="text-center px-6 relative z-10 bg-black/40 py-8 px-8 rounded-xl backdrop-blur-sm">
                <p className="text-2xl font-bold text-white mb-2 transition-all duration-300" data-testid="text-occasion-message">
                  {occasionMessage}
                </p>
                <p className="text-sm text-white/80 transition-all duration-300">
                  {videosWithUrls.length} video{videosWithUrls.length !== 1 ? 's' : ''} submitted so far
                </p>
              </div>
              
              {canPlay && !isFading && (
                <Button 
                  size="lg"
                  className="mt-6 rounded-full shadow-lg bg-white/90 text-[#0B0B0B] hover:bg-white w-16 h-16"
                  onClick={handlePlay}
                  data-testid="button-play-preview"
                >
                  <Play className="w-8 h-8 ml-1" fill="#0B0B0B" />
                </Button>
              )}
            </div>

            <div className="absolute top-4 right-4 z-20">
              <div className={`px-3 py-2 rounded-full ${theme.accentBg} flex items-center gap-1.5 shadow-lg border-2 border-white dark:border-gray-800`}>
                <Video className="w-4 h-4 text-white" />
                <span className="text-white font-bold text-lg" data-testid="badge-video-count">
                  {videosWithUrls.length}
                </span>
              </div>
            </div>

            <div className="absolute bottom-4 left-4 z-20">
              <Button 
                size="sm" 
                variant="secondary"
                className="rounded-full shadow-lg"
                onClick={onUploadImage}
                data-testid="button-upload-card-image"
              >
                <Edit3 className="w-4 h-4 mr-1" />
                Change Cover Photo
              </Button>
            </div>
          </div>
        ) : (
          <>
            {playingCompiled && compiledVideoUrl ? (
              <video
                ref={videoRef}
                src={compiledVideoUrl}
                className="absolute inset-0 w-full h-full object-cover"
                onEnded={handleVideoEnd}
                playsInline
                data-testid="video-preview-player"
              />
            ) : currentVideoIndex >= 0 && videosWithUrls[currentVideoIndex]?.videoUrl && (
              <video
                ref={videoRef}
                src={videosWithUrls[currentVideoIndex].videoUrl}
                className="absolute inset-0 w-full h-full object-cover"
                onEnded={handleVideoEnd}
                playsInline
                data-testid="video-preview-player"
              />
            )}
            
            <div className="absolute top-4 left-4 right-4 flex justify-between z-20">
              {playingCompiled ? (
                <Badge className="bg-black/60 text-white border-0">
                  Valentine Video
                </Badge>
              ) : (
                <>
                  <Badge className="bg-black/60 text-white border-0">
                    {currentVideoIndex + 1} / {videosWithUrls.length}
                  </Badge>
                  <Badge className="bg-black/60 text-white border-0">
                    {videosWithUrls[currentVideoIndex]?.contributorName}
                  </Badge>
                </>
              )}
            </div>
            
            <div className="absolute bottom-4 right-4 z-20">
              <Button 
                size="sm" 
                variant="secondary"
                className="rounded-full shadow-lg"
                onClick={handleStop}
                data-testid="button-stop-preview"
              >
                Stop
              </Button>
            </div>
          </>
        )}
      </div>
    </Card>
  );
}

function DetailRow({ 
  icon, 
  label, 
  value, 
  editable,
  onEdit,
  testId,
  themeCardBg,
  themeTextPrimary,
  themeTextSecondary,
  themeBodyFont,
}: { 
  icon: ReactNode; 
  label: string; 
  value: ReactNode;
  editable?: boolean;
  onEdit?: () => void;
  testId?: string;
  themeCardBg?: string;
  themeTextPrimary?: string;
  themeTextSecondary?: string;
  themeBodyFont?: string;
}) {
  return (
    <div className="flex items-center gap-4 py-2 group">
      <div className={`w-10 h-10 rounded-full ${themeCardBg || 'bg-white'} dark:bg-muted flex items-center justify-center ${themeTextSecondary || 'text-muted-foreground'} flex-shrink-0 transition-colors duration-300`}>
        {icon}
      </div>
      <div className="flex-1 min-w-0">
        <p className={`text-sm ${themeTextSecondary || 'text-muted-foreground'} ${themeBodyFont || ''} transition-all duration-300`}>{label}</p>
        <div 
          className={`${themeTextPrimary || 'text-[#0B0B0B]'} ${themeBodyFont || ''} dark:text-foreground font-medium truncate transition-all duration-300`}
          data-testid={testId}
        >
          {value}
        </div>
      </div>
      {editable && onEdit && (
        <Button 
          size="sm" 
          variant="ghost" 
          className={`h-8 px-2 ${themeTextSecondary || 'text-muted-foreground'} opacity-0 group-hover:opacity-100 transition-opacity`}
          onClick={onEdit}
          data-testid={`button-edit-${testId?.replace('text-', '')}`}
        >
          <Edit3 className="w-4 h-4" />
        </Button>
      )}
    </div>
  );
}

function PackageOption({
  selected,
  onClick,
  title,
  price,
  description,
  popular,
  testId,
}: {
  selected: boolean;
  onClick: () => void;
  title: string;
  price: string;
  description: string;
  popular?: boolean;
  testId: string;
}) {
  return (
    <button
      onClick={onClick}
      className={`w-full p-3 rounded-xl border-2 text-left transition-all ${
        selected 
          ? "border-[#C9A36A] bg-[#C9A36A]/5" 
          : "border-border hover:border-[#C9A36A]/50"
      }`}
      data-testid={testId}
    >
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span className="font-medium text-[#0B0B0B] dark:text-foreground">{title}</span>
          {popular && (
            <Badge className="bg-[#C9A36A] text-white text-xs h-5">Popular</Badge>
          )}
        </div>
        {selected && <Check className="w-5 h-5 text-[#C9A36A]" />}
      </div>
      <p className="text-lg font-bold text-[#0B0B0B] dark:text-foreground">{price}</p>
      <p className="text-sm text-muted-foreground">{description}</p>
    </button>
  );
}

function ContributorsList({
  smsMembers,
  submissions,
  themeCardBg,
  themeTextPrimary,
  themeTextSecondary,
  themeBodyFont,
  themeAccent,
}: {
  smsMembers: Array<{ id: string; name: string; phone: string; hasSubmitted: boolean; consentStatus: string }>;
  submissions: Array<{ id: string; contributorName: string; smsMemberId?: string | null }>;
  themeCardBg?: string;
  themeTextPrimary?: string;
  themeTextSecondary?: string;
  themeBodyFont?: string;
  themeAccent?: string;
}) {
  const contributors: Array<{
    id: string;
    name: string;
    phone?: string;
    source: "sms" | "link";
    hasSubmitted: boolean;
    consentStatus?: string;
  }> = [];

  const smsSubmitterIds = new Set(
    submissions.filter(s => s.smsMemberId).map(s => s.smsMemberId)
  );

  smsMembers.forEach(member => {
    contributors.push({
      id: member.id,
      name: member.name,
      phone: member.phone,
      source: "sms",
      hasSubmitted: member.hasSubmitted || smsSubmitterIds.has(member.id),
      consentStatus: member.consentStatus,
    });
  });

  submissions
    .filter(s => !s.smsMemberId)
    .forEach(sub => {
      contributors.push({
        id: sub.id,
        name: sub.contributorName,
        source: "link",
        hasSubmitted: true,
      });
    });

  if (contributors.length === 0) {
    return null;
  }

  const maskPhone = (phone: string) => {
    if (phone.length < 4) return "•••";
    return `•••${phone.slice(-4)}`;
  };

  return (
    <div className={`p-4 rounded-xl ${themeCardBg || 'bg-white'} dark:bg-card border border-border/40 transition-colors duration-300`}>
      <div className="flex items-center gap-3 mb-4">
        <div className={`w-10 h-10 rounded-full ${themeCardBg || 'bg-white'} dark:bg-muted flex items-center justify-center ${themeTextSecondary || 'text-muted-foreground'} flex-shrink-0`}>
          <Users className="w-5 h-5" />
        </div>
        <div>
          <p className={`font-medium ${themeTextPrimary || 'text-[#0B0B0B]'} dark:text-foreground ${themeBodyFont || ''}`}>
            Contributors ({contributors.length})
          </p>
          <p className={`text-sm ${themeTextSecondary || 'text-muted-foreground'} ${themeBodyFont || ''}`}>
            {contributors.filter(c => c.hasSubmitted).length} videos received
          </p>
        </div>
      </div>
      
      <div className="space-y-2">
        {contributors.map(contributor => (
          <div 
            key={contributor.id}
            className={`flex items-center justify-between py-2 px-3 rounded-lg ${contributor.hasSubmitted ? 'bg-green-50 dark:bg-green-900/20' : 'bg-muted/30'}`}
            data-testid={`contributor-${contributor.id}`}
          >
            <div className="flex items-center gap-3">
              <div className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-medium ${contributor.hasSubmitted ? 'bg-green-100 text-green-700 dark:bg-green-900 dark:text-green-300' : 'bg-muted text-muted-foreground'}`}>
                {contributor.name.charAt(0).toUpperCase()}
              </div>
              <div>
                <p className={`font-medium text-sm ${themeTextPrimary || 'text-[#0B0B0B]'} dark:text-foreground ${themeBodyFont || ''}`}>
                  {contributor.name}
                </p>
                <p className={`text-xs ${themeTextSecondary || 'text-muted-foreground'}`}>
                  {contributor.source === "sms" ? (
                    <>Invited via text {contributor.phone && `· ${maskPhone(contributor.phone)}`}</>
                  ) : (
                    "Joined via link"
                  )}
                </p>
              </div>
            </div>
            <div>
              {contributor.hasSubmitted ? (
                <span className="flex items-center gap-1 text-green-600 dark:text-green-400 text-sm font-medium">
                  <CheckCircle className="w-4 h-4" />
                  Submitted
                </span>
              ) : (
                <span className={`text-sm ${themeTextSecondary || 'text-muted-foreground'}`}>
                  Pending
                </span>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
