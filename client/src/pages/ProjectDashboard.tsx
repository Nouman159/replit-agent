import type { ReactNode } from "react";
import { useParams, Link } from "wouter";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { Switch } from "@/components/ui/switch";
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
  Phone, Send, UserPlus
} from "lucide-react";
import { buildUrl } from "@shared/routes";
import { format, startOfDay } from "date-fns";
import { useToast } from "@/hooks/use-toast";
import { motion, AnimatePresence } from "framer-motion";
import React, { useState } from "react";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useAuth } from "@/hooks/use-auth";

const OCCASION_OPTIONS = [
  "Birthday",
  "Anniversary", 
  "Graduation",
  "Retirement",
  "Wedding",
  "Baby Shower",
  "Farewell",
  "Get Well Soon",
  "Thank You",
  "Special Occasion",
];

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
  const { user, isAuthenticated, isLoading: authLoading } = useAuth();
  const [copied, setCopied] = useState(false);
  const [selectedPackage, setSelectedPackage] = useState<"standard" | "pro" | "card">("standard");
  const [readyToFinalize, setReadyToFinalize] = useState(false);
  const [themeStyle, setThemeStyle] = useState<ThemeStyle>("classic");
  const [cardImage, setCardImage] = useState<string | null>(null);
  const [showSignupPrompt, setShowSignupPrompt] = useState(false);
  const cardImageInputRef = React.useRef<HTMLInputElement>(null);
  
  const theme = THEME_STYLES[themeStyle];
  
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

  const { data: project, isLoading, error } = useQuery({
    queryKey: ["/api/projects", id],
    queryFn: () => fetch(buildUrl("/api/projects/:id", { id: id! })).then(res => {
      if (!res.ok) throw new Error("Project not found");
      return res.json();
    }),
    enabled: !!id,
  });

  const updateProject = useMutation({
    mutationFn: async (updates: { recipientFullName?: string; occasionType?: string; deliveryDeadline?: string; message?: string; allowGifts?: boolean; partyMode?: boolean }) => {
      return apiRequest("PATCH", `/api/projects/${id}`, updates);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/projects", id] });
      toast({ title: "Updated successfully" });
    },
    onError: () => {
      toast({ title: "Failed to update", variant: "destructive" });
    },
  });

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

  const handleCompilePreview = async () => {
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
  };

  const moveSubmission = async (submissionId: string, direction: 'up' | 'down') => {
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
  };

  const openEditRecipient = () => {
    setEditRecipientValue(project?.recipientFullName || "");
    setEditRecipientOpen(true);
  };

  const openEditOccasion = () => {
    setEditOccasionValue(project?.occasionType || "Special Occasion");
    setEditOccasionOpen(true);
  };

  const openEditDeadline = () => {
    setEditDeadlineValue(project?.deliveryDeadline ? new Date(project.deliveryDeadline) : undefined);
    setEditDeadlineOpen(true);
  };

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

  if (isLoading) {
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
          <Badge 
            variant="outline" 
            className={`${theme.accentBgLight} ${theme.accent} ${theme.accentBorder}`}
            data-testid="badge-status"
          >
            {statusLabels[project.status] || project.status}
          </Badge>
        </div>
      </header>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 lg:py-12">
        <div className="grid lg:grid-cols-[1fr,400px] gap-8 lg:gap-12">
          
          {/* Left Column - Project Details */}
          <motion.div 
            className="space-y-8"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
          >
            {/* Project Title - Combined Name + Occasion */}
            <div>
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
                  className="group inline-flex items-center gap-1"
                  data-testid="button-edit-occasion-inline"
                >
                  <h1 className={`text-4xl sm:text-5xl font-bold ${theme.accent} ${theme.titleFont} dark:text-foreground tracking-tight transition-all duration-300`}>
                    {project.occasionType || "Special Occasion"}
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
              className="text-left w-full group"
              data-testid="button-edit-deadline"
            >
              <div className="flex items-center gap-2">
                <span className={`${theme.textSecondary} ${theme.bodyFont} text-lg`}>Submit by</span>
                <h2 className={`text-2xl font-medium ${theme.textPrimary} ${theme.bodyFont} dark:text-foreground transition-all duration-300`}>
                  {project.deliveryDeadline 
                    ? format(new Date(project.deliveryDeadline), "MMMM d, yyyy")
                    : "Set a deadline..."}
                </h2>
                <Edit3 className={`w-4 h-4 ${theme.textSecondary} opacity-0 group-hover:opacity-100 transition-opacity`} />
              </div>
            </button>

            {/* Why Section - Message to contributors */}
            <div className={`p-4 rounded-xl ${theme.cardBgLight} dark:bg-muted/20 border border-border/40`}>
              <div className="flex items-center justify-between mb-2">
                <h3 className={`text-sm font-medium ${theme.textSecondary} ${theme.bodyFont} uppercase tracking-wide`}>Why we're making this video</h3>
                <Button 
                  size="sm" 
                  variant="ghost" 
                  className="h-7 px-2"
                  onClick={() => {
                    setEditMessageValue(project.message || "");
                    setEditMessageOpen(true);
                  }}
                  data-testid="button-edit-why"
                >
                  <Edit3 className="w-4 h-4" />
                </Button>
              </div>
              <p className={`${theme.textPrimary} ${theme.bodyFont} dark:text-foreground`} data-testid="text-why-reason">
                {project.message || "Add a message explaining why you're collecting videos..."}
              </p>
            </div>

            {/* Prompt Questions Section */}
            <div className={`p-4 rounded-xl ${theme.cardBgLight} dark:bg-muted/20 border border-border/40`}>
              <div className="flex items-center justify-between mb-2">
                <h3 className={`text-sm font-medium ${theme.textSecondary} ${theme.bodyFont} uppercase tracking-wide`}>Prompt questions</h3>
                <Button 
                  size="sm" 
                  variant="ghost" 
                  className="h-7 px-2"
                  onClick={() => setEditPromptsOpen(true)}
                  data-testid="button-edit-prompts"
                >
                  <Edit3 className="w-4 h-4" />
                </Button>
              </div>
              {project.promptQuestions && project.promptQuestions.length > 0 ? (
                <ul className="space-y-2">
                  {project.promptQuestions.map((prompt: any, index: number) => (
                    <li key={prompt.id || index} className={`flex items-start gap-2 ${theme.textPrimary} ${theme.bodyFont} dark:text-foreground`}>
                      <span className={`${theme.accent} font-medium`}>{index + 1}.</span>
                      <span>{prompt.question}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className={`${theme.textSecondary} ${theme.bodyFont} italic`}>
                  No prompts set yet. Add questions to guide contributors on what to say.
                </p>
              )}
            </div>

            {/* Settings Section */}
            <div className={`p-4 rounded-xl ${theme.cardBgLight} dark:bg-muted/20 border border-border/40`}>
              <h3 className={`text-sm font-medium ${theme.textSecondary} ${theme.bodyFont} uppercase tracking-wide mb-4`}>Settings</h3>
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <p className={`font-medium ${theme.textPrimary} ${theme.bodyFont} dark:text-foreground`}>Allow Gifts</p>
                    <p className={`text-sm ${theme.textSecondary} ${theme.bodyFont}`}>Let participants contribute gift cards</p>
                  </div>
                  <Switch
                    checked={project.allowGifts ?? true}
                    onCheckedChange={(checked) => updateProject.mutate({ allowGifts: checked })}
                    data-testid="switch-allow-gifts"
                  />
                </div>
                <div className="flex items-center justify-between">
                  <div>
                    <p className={`font-medium ${theme.textPrimary} ${theme.bodyFont} dark:text-foreground`}>Party Mode</p>
                    <p className={`text-sm ${theme.textSecondary} ${theme.bodyFont}`}>Let everyone watch as videos are added</p>
                  </div>
                  <Switch
                    checked={project.partyMode ?? false}
                    onCheckedChange={(checked) => updateProject.mutate({ partyMode: checked })}
                    data-testid="switch-party-mode"
                  />
                </div>
              </div>
            </div>

            {/* Share Link & SMS Invite */}
            <div className="space-y-4">
              <DetailRow 
                icon={<Link2 className="w-5 h-5" />}
                label="Share link"
                themeCardBg={theme.cardBg}
                themeTextPrimary={theme.textPrimary}
                themeTextSecondary={theme.textSecondary}
                themeBodyFont={theme.bodyFont}
                value={
                  <div className="flex items-center gap-2">
                    <code className={`text-sm ${theme.cardBg} dark:bg-muted px-2 py-1 rounded`}>
                      {shareLink.replace(window.location.origin, "").slice(0, 20)}...
                    </code>
                    <Button 
                      size="sm" 
                      variant="ghost" 
                      onClick={copyContributeLink}
                      className="h-7 px-2"
                      data-testid="button-copy-link"
                    >
                      {copied ? <Check className="w-4 h-4 text-green-500" /> : <Copy className="w-4 h-4" />}
                    </Button>
                  </div>
                }
              />

              {/* SMS Invite Form */}
              <SmsInviteForm 
                projectId={id!}
                recipientName={project.recipientFullName}
                inviterName="You"
                themeCardBg={theme.cardBg}
                themeTextPrimary={theme.textPrimary}
                themeTextSecondary={theme.textSecondary}
                themeBodyFont={theme.bodyFont}
                themeAccent={theme.accent}
                themeAccentBg={theme.accentBg}
              />
              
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
            <div className="flex flex-wrap gap-2">
              <Button 
                variant="outline" 
                size="sm" 
                className="rounded-full"
                onClick={copyWithMessage}
                data-testid="button-copy-with-message"
              >
                <Copy className="w-4 h-4 mr-2" />
                Copy Invite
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
            <div>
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
            className="space-y-6"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1 }}
          >
            {/* Visual Preview Card */}
            <Card className={`overflow-hidden border-border/40 ${theme.cardBg} dark:bg-card transition-colors duration-300`}>
              <div className={`aspect-[4/5] ${theme.bg} dark:from-muted dark:to-muted/50 relative flex items-center justify-center transition-colors duration-300`}>
                {cardImage ? (
                  <img 
                    src={cardImage} 
                    alt="Generated greeting card"
                    className="absolute inset-0 w-full h-full object-cover"
                  />
                ) : null}
                
                {/* Video Count Badge - Top Right */}
                <div className="absolute top-4 right-4 z-20">
                  <div className={`w-12 h-12 rounded-full ${theme.accentBg} flex items-center justify-center shadow-lg border-2 border-white dark:border-gray-800`}>
                    <span className="text-white font-bold text-lg" data-testid="badge-video-count">
                      {submissionCount}
                    </span>
                  </div>
                </div>
                
                <div className={`text-center px-6 relative z-10 ${cardImage ? 'bg-black/30 py-6 rounded-xl backdrop-blur-sm' : ''}`}>
                  {!cardImage && (
                    <div className={`w-20 h-20 mx-auto mb-4 rounded-full ${theme.accentBgLight} flex items-center justify-center`}>
                      <Heart className={`w-10 h-10 ${theme.accent}`} />
                    </div>
                  )}
                  <p className={`text-xl font-medium ${cardImage ? 'text-white' : theme.textPrimary} ${theme.titleFont} dark:text-foreground mb-1 transition-all duration-300`}>
                    For {project.recipientFullName}
                  </p>
                  <p className={`text-sm ${cardImage ? 'text-white/80' : theme.textSecondary} ${theme.bodyFont} mb-2 transition-all duration-300`}>
                    {project.occasionType || "A Special Gift"}
                  </p>
                </div>
                
                <div className="absolute bottom-4 right-4 flex gap-2">
                  <input
                    type="file"
                    accept="image/*"
                    ref={cardImageInputRef}
                    onChange={handleCardImageUpload}
                    className="hidden"
                  />
                  <Button 
                    size="sm" 
                    variant="secondary"
                    className="rounded-full shadow-lg"
                    onClick={() => cardImageInputRef.current?.click()}
                    data-testid="button-upload-card-image"
                  >
                    <Edit3 className="w-4 h-4 mr-1" />
                    {cardImage ? "Change Image" : "Upload Image"}
                  </Button>
                </div>
              </div>
            </Card>

            {/* Package Selection - Only show when there are submissions */}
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
                        className="w-full bg-[#C9A36A] hover:bg-[#C9A36A]/90 text-white rounded-xl h-12"
                        onClick={() => {
                          toast({
                            title: "Payment coming soon",
                            description: "Stripe checkout will be integrated here.",
                          });
                        }}
                        data-testid="button-finalize-order"
                      >
                        <CreditCard className="mr-2 h-4 w-4" />
                        Finalize & Pay
                        <ArrowRight className="ml-2 h-4 w-4" />
                      </Button>
                      <p className="text-center text-xs text-muted-foreground">
                        Secure checkout powered by Stripe
                      </p>
                    </>
                  )}
                </CardContent>
              </Card>
            )}

            {/* Prompt to collect more if no submissions */}
            {submissionCount === 0 && (
              <Card className="border-dashed border-2 border-[#C9A36A]/30 bg-[#C9A36A]/5 dark:bg-[#C9A36A]/10">
                <CardContent className="pt-6 text-center">
                  <p className="text-[#0B0B0B] dark:text-foreground font-medium mb-2">
                    Start collecting videos
                  </p>
                  <p className="text-sm text-muted-foreground mb-4">
                    Share your invite link and watch the videos come in
                  </p>
                  <Button 
                    className="bg-[#C9A36A] hover:bg-[#C9A36A]/90 text-white rounded-xl"
                    onClick={copyWithMessage}
                    data-testid="button-share-invite"
                  >
                    <Copy className="mr-2 h-4 w-4" />
                    Copy Invite Link
                  </Button>
                </CardContent>
              </Card>
            )}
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
              onChange={(e) => setEditRecipientValue(e.target.value)}
              placeholder="Enter recipient's name"
              className="mt-2"
              data-testid="input-edit-recipient"
            />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditRecipientOpen(false)}>
              Cancel
            </Button>
            <Button 
              onClick={saveRecipient}
              disabled={updateProject.isPending}
              className="bg-[#C9A36A] hover:bg-[#C9A36A]/90 text-white"
              data-testid="button-save-recipient"
            >
              {updateProject.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : "Save"}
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
            <Select value={editOccasionValue} onValueChange={setEditOccasionValue}>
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
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditOccasionOpen(false)}>
              Cancel
            </Button>
            <Button 
              onClick={saveOccasion}
              disabled={updateProject.isPending}
              className="bg-[#C9A36A] hover:bg-[#C9A36A]/90 text-white"
              data-testid="button-save-occasion"
            >
              {updateProject.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : "Save"}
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
                onSelect={setEditDeadlineValue}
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
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditDeadlineOpen(false)}>
              Cancel
            </Button>
            <Button 
              onClick={saveDeadline}
              disabled={updateProject.isPending}
              className="bg-[#C9A36A] hover:bg-[#C9A36A]/90 text-white"
              data-testid="button-save-deadline"
            >
              {updateProject.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : "Save"}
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
              onChange={(e) => setEditMessageValue(e.target.value)}
              placeholder="e.g., We're celebrating Mom's 60th birthday and want to surprise her with video messages from family and friends!"
              className="mt-2 min-h-[100px]"
              data-testid="input-edit-message"
            />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditMessageOpen(false)}>
              Cancel
            </Button>
            <Button 
              onClick={() => {
                updateProject.mutate({ message: editMessageValue });
                setEditMessageOpen(false);
              }}
              disabled={updateProject.isPending}
              className="bg-[#C9A36A] hover:bg-[#C9A36A]/90 text-white"
              data-testid="button-save-message"
            >
              {updateProject.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : "Save"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Edit Prompts Dialog */}
      <Dialog open={editPromptsOpen} onOpenChange={setEditPromptsOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Prompt Questions</DialogTitle>
          </DialogHeader>
          <div className="py-4">
            <p className="text-sm text-muted-foreground mb-4">
              These questions help guide contributors on what to say in their videos.
            </p>
            <div className="space-y-3">
              <div className="p-3 bg-muted/50 rounded-lg">
                <p className="text-sm font-medium">Example prompts:</p>
                <ul className="text-sm text-muted-foreground mt-2 space-y-1">
                  <li>- Share a favorite memory with the recipient</li>
                  <li>- What do you wish for them in the coming year?</li>
                  <li>- What makes them special to you?</li>
                </ul>
              </div>
              <p className="text-sm text-muted-foreground italic">
                Custom prompt editing coming soon. Default prompts will be shown to contributors.
              </p>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditPromptsOpen(false)}>
              Close
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Signup Prompt Dialog */}
      <Dialog open={showSignupPrompt} onOpenChange={setShowSignupPrompt}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Save your project</DialogTitle>
          </DialogHeader>
          <div className="py-4">
            <p className="text-muted-foreground mb-4">
              Create a free account to save your project and share the invite link with contributors.
            </p>
            <div className="space-y-3">
              <Link href={`/signup?redirect=/p/${id}`}>
                <Button 
                  className="w-full bg-[#C9A36A] hover:bg-[#C9A36A]/90 text-white"
                  data-testid="button-signup-prompt"
                >
                  Sign up to continue
                </Button>
              </Link>
              <Link href={`/login?redirect=/p/${id}`}>
                <Button 
                  variant="outline" 
                  className="w-full"
                  data-testid="button-login-prompt"
                >
                  Already have an account? Log in
                </Button>
              </Link>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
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

function SmsInviteForm({
  projectId,
  recipientName,
  inviterName,
  themeCardBg,
  themeTextPrimary,
  themeTextSecondary,
  themeBodyFont,
  themeAccent,
  themeAccentBg,
}: {
  projectId: string;
  recipientName: string;
  inviterName: string;
  themeCardBg?: string;
  themeTextPrimary?: string;
  themeTextSecondary?: string;
  themeBodyFont?: string;
  themeAccent?: string;
  themeAccentBg?: string;
}) {
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const { toast } = useToast();

  const handleSendInvite = async () => {
    if (!name.trim() || !phone.trim()) {
      toast({
        title: "Please fill in all fields",
        description: "Both name and phone number are required",
        variant: "destructive",
      });
      return;
    }

    // Basic phone validation
    const cleanPhone = phone.replace(/\D/g, "");
    if (cleanPhone.length < 10) {
      toast({
        title: "Invalid phone number",
        description: "Please enter a valid phone number",
        variant: "destructive",
      });
      return;
    }

    setIsSubmitting(true);
    try {
      await apiRequest("POST", `/api/projects/${projectId}/sms-invite`, {
        name: name.trim(),
        phone: cleanPhone,
      });
      
      toast({
        title: "Invite sent!",
        description: `${name} will receive an opt-in request to join.`,
      });
      setName("");
      setPhone("");
      queryClient.invalidateQueries({ queryKey: ["/api/projects", projectId] });
    } catch (error) {
      toast({
        title: "Failed to send invite",
        description: "Please try again",
        variant: "destructive",
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className={`p-4 rounded-xl ${themeCardBg || 'bg-white'} dark:bg-card border border-border/40 transition-colors duration-300`}>
      <div className="flex items-center gap-3 mb-4">
        <div className={`w-10 h-10 rounded-full ${themeCardBg || 'bg-white'} dark:bg-muted flex items-center justify-center ${themeTextSecondary || 'text-muted-foreground'} flex-shrink-0`}>
          <UserPlus className="w-5 h-5" />
        </div>
        <div>
          <p className={`font-medium ${themeTextPrimary || 'text-[#0B0B0B]'} dark:text-foreground ${themeBodyFont || ''}`}>
            Invite via Text
          </p>
          <p className={`text-sm ${themeTextSecondary || 'text-muted-foreground'} ${themeBodyFont || ''}`}>
            Send an invite to record a video
          </p>
        </div>
      </div>
      
      <div className="space-y-3">
        <div>
          <Label htmlFor="invite-name" className={`text-sm ${themeTextSecondary || 'text-muted-foreground'}`}>
            Their Name
          </Label>
          <Input
            id="invite-name"
            placeholder="e.g. John"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="mt-1"
            data-testid="input-invite-name"
          />
        </div>
        <div>
          <Label htmlFor="invite-phone" className={`text-sm ${themeTextSecondary || 'text-muted-foreground'}`}>
            Phone Number
          </Label>
          <Input
            id="invite-phone"
            placeholder="(555) 123-4567"
            type="tel"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            className="mt-1"
            data-testid="input-invite-phone"
          />
        </div>
        <Button
          onClick={handleSendInvite}
          disabled={isSubmitting}
          className={`w-full ${themeAccentBg || 'bg-[#C9A36A]'} hover:opacity-90 text-white`}
          data-testid="button-send-sms-invite"
        >
          {isSubmitting ? (
            <Loader2 className="w-4 h-4 animate-spin mr-2" />
          ) : (
            <Send className="w-4 h-4 mr-2" />
          )}
          Send Invite
        </Button>
      </div>
      
      <p className={`text-xs ${themeTextSecondary || 'text-muted-foreground'} mt-3 text-center`}>
        They'll receive an opt-in text before getting the invite link
      </p>
    </div>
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
