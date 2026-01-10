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
  Phone, Send, UserPlus, Settings, Eye, Palette, Gift, PartyPopper, Plus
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

type ThemeStyle = "classic" | "eclectic" | "fancy" | "literary" | "digital" | "elegant";

const THEME_STYLES: Record<ThemeStyle, { name: string }> = {
  classic: { name: "Classic" },
  eclectic: { name: "Eclectic" },
  fancy: { name: "Fancy" },
  literary: { name: "Literary" },
  digital: { name: "Digital" },
  elegant: { name: "Elegant" },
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
    
    [submissions[currentIndex], submissions[newIndex]] = [submissions[newIndex], submissions[currentIndex]];
    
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
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-[#1a1a2e] via-[#16213e] to-[#0f0f1a]">
        <motion.div 
          className="text-center"
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
        >
          <div className="w-16 h-16 mx-auto mb-4 rounded-full bg-[#C9A36A] flex items-center justify-center">
            <Heart className="w-8 h-8 text-white animate-pulse" />
          </div>
          <p className="text-white/60">Loading your project...</p>
        </motion.div>
      </div>
    );
  }

  if (error || !project) {
    return (
      <div className="min-h-screen flex items-center justify-center p-4 bg-gradient-to-br from-[#1a1a2e] via-[#16213e] to-[#0f0f1a]">
        <div className="max-w-md w-full bg-white/10 backdrop-blur-xl rounded-2xl border border-white/10 p-6 text-center">
          <h2 className="text-xl font-semibold mb-2 text-white">Project Not Found</h2>
          <p className="text-white/60 mb-4">This project may not exist.</p>
          <Link href="/">
            <Button variant="outline" className="border-white/20 text-white hover:bg-white/10">Go Home</Button>
          </Link>
        </div>
      </div>
    );
  }

  const submissionCount = project.submissions?.length || 0;

  return (
    <div className="min-h-screen bg-gradient-to-br from-[#2d1f3d] via-[#1a1a2e] to-[#0f1419] relative overflow-hidden">
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top_right,_var(--tw-gradient-stops))] from-pink-900/20 via-transparent to-transparent pointer-events-none" />
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_bottom_left,_var(--tw-gradient-stops))] from-orange-900/10 via-transparent to-transparent pointer-events-none" />
      
      <header className="sticky top-0 z-50 bg-black/20 backdrop-blur-xl border-b border-white/5">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex items-center justify-between h-14">
          <Link href="/">
            <span className="text-lg font-semibold tracking-tight text-white">103Legacy</span>
          </Link>
          <div className="flex items-center gap-3">
            <Badge 
              variant="outline" 
              className="bg-[#C9A36A]/10 text-[#C9A36A] border-[#C9A36A]/30"
              data-testid="badge-status"
            >
              {project?.status === "collecting" ? "Collecting" : 
               project?.status === "ready_to_finalize" ? "Ready to Finalize" :
               project?.status === "compiling" ? "Compiling" :
               project?.status === "completed" ? "Completed" : project?.status}
            </Badge>
            <Link href="/">
              <Button variant="ghost" size="sm" className="text-white/70 hover:text-white hover:bg-white/10 rounded-full">
                Home
              </Button>
            </Link>
            <Link href="/login">
              <Button variant="outline" size="sm" className="border-white/20 text-white hover:bg-white/10 rounded-full">
                Login
              </Button>
            </Link>
          </div>
        </div>
      </header>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 relative">
        <div className="flex gap-8">
          <motion.div 
            className="flex-1 max-w-2xl space-y-6"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
          >
            <div className="flex items-center gap-2 flex-wrap">
              <button 
                onClick={openEditRecipient}
                className="group inline-flex items-center gap-1"
                data-testid="button-edit-recipient-inline"
              >
                <h1 className="text-4xl sm:text-5xl font-bold text-white tracking-tight" data-testid="text-project-title">
                  {project.recipientFullName}'s
                </h1>
                <Edit3 className="w-4 h-4 text-white/40 opacity-0 group-hover:opacity-100 transition-opacity" />
              </button>
              <button 
                onClick={openEditOccasion}
                className="group inline-flex items-center gap-1"
                data-testid="button-edit-occasion-inline"
              >
                <h1 className="text-4xl sm:text-5xl font-bold text-[#C9A36A] tracking-tight">
                  {project.occasionType || "Gift"}
                </h1>
                <Edit3 className="w-4 h-4 text-white/40 opacity-0 group-hover:opacity-100 transition-opacity" />
              </button>
            </div>

            <div className="flex flex-wrap gap-2">
              {(Object.keys(THEME_STYLES) as ThemeStyle[]).map((key) => (
                <Badge 
                  key={key}
                  variant="outline"
                  className={`cursor-pointer rounded-full px-4 py-1.5 text-sm transition-all border ${
                    themeStyle === key 
                      ? "bg-white text-[#1a1a2e] border-white" 
                      : "bg-white/10 text-white border-white/20 hover:bg-white/20"
                  }`}
                  onClick={() => setThemeStyle(key)}
                  data-testid={`button-theme-${key}`}
                >
                  {THEME_STYLES[key].name}
                </Badge>
              ))}
            </div>

            <button 
              onClick={openEditDeadline}
              className="text-left group"
              data-testid="button-edit-deadline"
            >
              <div className="text-2xl font-semibold text-white">
                {project.deliveryDeadline 
                  ? format(new Date(project.deliveryDeadline), "EEEE, MMM d")
                  : "Set a deadline"}
              </div>
              <div className="text-white/60">
                {project.deliveryDeadline 
                  ? format(new Date(project.deliveryDeadline), "h:mm a")
                  : "Click to set date"}
              </div>
            </button>

            <div className="text-[#C9A36A] text-sm cursor-pointer hover:underline">
              Can't decide when? Poll your guests
            </div>

            <div className="bg-white/5 backdrop-blur-xl rounded-2xl border border-white/10 divide-y divide-white/10">
              <DetailRow 
                icon={<Users className="w-5 h-5" />}
                label="Hosted by"
                value={user?.fullName || "(your name)"}
                placeholder="(optional) host nickname"
              />
              <DetailRow 
                icon={<Video className="w-5 h-5" />}
                label="Video submissions"
                value={`${submissionCount} received`}
              />
              <DetailRow 
                icon={<MessageSquare className="w-5 h-5" />}
                label="Contributors"
                value={`${project.smsGroupMembers?.length || 0} invited`}
              />
              <DetailRow 
                icon={<Gift className="w-5 h-5" />}
                label="Allow Gifts"
                value="Let participants contribute gift cards"
                toggle
                checked={project.allowGifts ?? true}
                onToggle={(checked) => updateProject.mutate({ allowGifts: checked })}
                testId="switch-allow-gifts"
              />
              <DetailRow 
                icon={<PartyPopper className="w-5 h-5" />}
                label="Party Mode"
                value="Let everyone watch as videos are added"
                toggle
                checked={project.partyMode ?? false}
                onToggle={(checked) => updateProject.mutate({ partyMode: checked })}
                testId="switch-party-mode"
              />
            </div>

            <div className="flex flex-wrap gap-2">
              <PillButton icon={<Link2 className="w-4 h-4" />} onClick={copyContributeLink}>
                Link
              </PillButton>
              <PillButton icon={<MessageSquare className="w-4 h-4" />} onClick={() => setEditMessageOpen(true)}>
                Message
              </PillButton>
              <PillButton icon={<Bell className="w-4 h-4" />}>
                Reminders
              </PillButton>
              <PillButton icon={<Users className="w-4 h-4" />}>
                Contributors
              </PillButton>
              <span className="text-white/40 text-sm self-center cursor-pointer hover:text-white/60">Show more</span>
            </div>

            <div className="bg-white/5 backdrop-blur-xl rounded-2xl border border-white/10 p-4">
              <button 
                onClick={() => {
                  setEditMessageValue(project.message || "");
                  setEditMessageOpen(true);
                }}
                className="w-full text-left"
              >
                <p className="text-white/40 text-sm">
                  {project.message || "Add a description of your event"}
                </p>
              </button>
            </div>

            <div className="bg-white/5 backdrop-blur-xl rounded-2xl border border-white/10 p-4">
              <div className="flex items-center gap-3 mb-3">
                <div className="w-8 h-8 rounded-lg bg-white/10 flex items-center justify-center text-white/60">
                  <Link2 className="w-5 h-5" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm text-white/50">Share link</p>
                  <code className="text-white text-sm block truncate" data-testid="text-share-link">
                    {shareLink}
                  </code>
                </div>
                <Button 
                  size="sm" 
                  variant="ghost" 
                  onClick={copyContributeLink}
                  className="text-white/60 hover:text-white hover:bg-white/10"
                  data-testid="button-copy-link"
                >
                  {copied ? <Check className="w-4 h-4 text-green-400" /> : <Copy className="w-4 h-4" />}
                </Button>
              </div>
              <Button 
                variant="outline" 
                size="sm" 
                className="w-full border-white/20 text-white hover:bg-white/10"
                onClick={copyWithMessage}
                data-testid="button-copy-with-message"
              >
                <Copy className="w-4 h-4 mr-2" />
                Copy Invite with Message
              </Button>
            </div>

            <SmsInviteForm 
              projectId={id!}
              recipientName={project.recipientFullName}
            />
            
            <ContributorsList 
              smsMembers={project.smsGroupMembers || []}
              submissions={project.submissions || []}
            />

            <div className="pt-4">
              <p className="text-white/60 text-sm mb-3">Quick actions for hosts</p>
              <div className="flex flex-wrap gap-2">
                <ActionButton icon={<Copy className="w-4 h-4" />} onClick={copyContributeLink} testId="button-copy-link-action">
                  Copy Link
                </ActionButton>
                <ActionButton icon={<Bell className="w-4 h-4" />} testId="button-send-reminders">
                  Reminders
                </ActionButton>
                <ActionButton icon={<Mail className="w-4 h-4" />} testId="button-add-message">
                  Add Message
                </ActionButton>
              </div>
            </div>

            {submissionCount > 0 && (
              <div className="pt-4">
                <div className="flex items-center justify-between mb-4">
                  <h3 className="text-lg font-medium text-white">
                    Submissions ({submissionCount})
                  </h3>
                  {submissionCount > 1 && (
                    <Button 
                      size="sm" 
                      variant="outline"
                      onClick={handleCompilePreview}
                      disabled={isCompiling}
                      className="border-white/20 text-white hover:bg-white/10"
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
                          Preview
                        </>
                      )}
                    </Button>
                  )}
                </div>
                
                {previewUrl && (
                  <div className="mb-4 rounded-xl overflow-hidden border border-white/10">
                    <video 
                      src={previewUrl} 
                      controls 
                      className="w-full aspect-video bg-black"
                      data-testid="video-preview-compilation"
                    />
                  </div>
                )}
                
                <div className="space-y-2">
                  {project.submissions.map((sub: any, index: number) => (
                    <div 
                      key={sub.id}
                      className="flex items-center justify-between p-3 bg-white/5 backdrop-blur rounded-xl border border-white/10"
                      data-testid={`submission-${sub.id}`}
                    >
                      <div className="flex items-center gap-3">
                        <div className="flex flex-col gap-0.5">
                          <Button 
                            size="icon" 
                            variant="ghost" 
                            className="h-5 w-5 text-white/40 hover:text-white hover:bg-white/10"
                            disabled={index === 0}
                            onClick={() => moveSubmission(sub.id, 'up')}
                          >
                            <ChevronUp className="w-3 h-3" />
                          </Button>
                          <Button 
                            size="icon" 
                            variant="ghost" 
                            className="h-5 w-5 text-white/40 hover:text-white hover:bg-white/10"
                            disabled={index === project.submissions.length - 1}
                            onClick={() => moveSubmission(sub.id, 'down')}
                          >
                            <ChevronDown className="w-3 h-3" />
                          </Button>
                        </div>
                        <div>
                          <p className="font-medium text-white">{sub.contributorName}</p>
                          <p className="text-xs text-white/50">
                            {format(new Date(sub.createdAt), "MMM d, h:mm a")}
                            {sub.durationSeconds && ` • ${Math.floor(sub.durationSeconds / 60)}:${(sub.durationSeconds % 60).toString().padStart(2, '0')}`}
                          </p>
                        </div>
                      </div>
                      <Badge variant="outline" className="rounded-full border-green-500/30 text-green-400">
                        <CheckCircle className="h-3 w-3 mr-1" />
                        Received
                      </Badge>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </motion.div>

          <motion.div 
            className="w-80 lg:w-96 space-y-4 flex-shrink-0"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1 }}
          >
            <div className="relative aspect-square rounded-2xl overflow-hidden border border-white/10 bg-gradient-to-br from-blue-400/20 to-blue-600/20">
              {cardImage ? (
                <img 
                  src={cardImage} 
                  alt="Card preview"
                  className="absolute inset-0 w-full h-full object-cover"
                />
              ) : (
                <div className="absolute inset-0 flex items-center justify-center">
                  <div className="text-center">
                    <Heart className="w-16 h-16 text-white/30 mx-auto mb-4" />
                    <p className="text-white/50">Preview image</p>
                  </div>
                </div>
              )}
              
              <div className="absolute top-3 right-3">
                <Badge className="bg-green-500 text-white text-xs">New!</Badge>
              </div>
              
              <div className="absolute top-3 left-1/2 -translate-x-1/2">
                <Badge variant="outline" className="bg-black/40 backdrop-blur text-white border-white/20 text-xs">
                  {submissionCount} videos
                </Badge>
              </div>
              
              <input
                type="file"
                accept="image/*"
                ref={cardImageInputRef}
                onChange={handleCardImageUpload}
                className="hidden"
              />
              
              <div className="absolute bottom-4 right-4">
                <Button 
                  size="sm"
                  className="bg-white text-[#1a1a2e] hover:bg-white/90 rounded-full shadow-lg"
                  onClick={() => cardImageInputRef.current?.click()}
                  data-testid="button-upload-card-image"
                >
                  <Edit3 className="w-4 h-4 mr-1" />
                  Edit
                </Button>
              </div>
            </div>

            {submissionCount > 0 && (
              <div className="bg-white/5 backdrop-blur-xl rounded-2xl border border-white/10 p-4">
                <div className="flex items-center gap-3 mb-4">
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
                    <span className="font-medium text-white">Ready to finalize?</span>
                  </label>
                </div>
                
                {readyToFinalize && (
                  <>
                    <div className="space-y-2">
                      <PackageOption 
                        selected={selectedPackage === "standard"}
                        onClick={() => setSelectedPackage("standard")}
                        title="Standard"
                        price="$20"
                        description="Vertical montage"
                        testId="button-select-standard"
                      />
                      <PackageOption 
                        selected={selectedPackage === "pro"}
                        onClick={() => setSelectedPackage("pro")}
                        title="Pro Edit"
                        price="$35"
                        description="Captions & music"
                        popular
                        testId="button-select-pro"
                      />
                      <PackageOption 
                        selected={selectedPackage === "card"}
                        onClick={() => setSelectedPackage("card")}
                        title="Video Card"
                        price="$100"
                        description="Physical keepsake"
                        testId="button-select-card"
                      />
                    </div>

                    <Button 
                      className="w-full mt-4 bg-[#C9A36A] hover:bg-[#B8925A] text-white rounded-xl h-11"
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
                    </Button>
                  </>
                )}
              </div>
            )}
          </motion.div>

          <div className="hidden xl:flex flex-col gap-2 w-16 items-center py-4">
            <SidebarButton icon={<Palette className="w-5 h-5" />} label="Theme" active />
            <SidebarButton icon={<Settings className="w-5 h-5" />} label="Settings" />
            <SidebarButton icon={<Eye className="w-5 h-5" />} label="Preview" />
          </div>
        </div>
      </div>

      <Dialog open={editRecipientOpen} onOpenChange={setEditRecipientOpen}>
        <DialogContent className="bg-[#1a1a2e] border-white/10 text-white">
          <DialogHeader>
            <DialogTitle>Edit Recipient Name</DialogTitle>
          </DialogHeader>
          <div className="py-4">
            <Label htmlFor="recipient-name" className="text-white/70">Who is this gift for?</Label>
            <Input
              id="recipient-name"
              value={editRecipientValue}
              onChange={(e) => setEditRecipientValue(e.target.value)}
              placeholder="Enter recipient's name"
              className="mt-2 bg-white/5 border-white/10 text-white placeholder:text-white/40"
              data-testid="input-edit-recipient"
            />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditRecipientOpen(false)} className="border-white/20 text-white hover:bg-white/10">
              Cancel
            </Button>
            <Button 
              onClick={saveRecipient}
              disabled={updateProject.isPending}
              className="bg-[#C9A36A] hover:bg-[#B8925A] text-white"
              data-testid="button-save-recipient"
            >
              {updateProject.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : "Save"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={editOccasionOpen} onOpenChange={setEditOccasionOpen}>
        <DialogContent className="bg-[#1a1a2e] border-white/10 text-white">
          <DialogHeader>
            <DialogTitle>Edit Occasion</DialogTitle>
          </DialogHeader>
          <div className="py-4">
            <Label className="text-white/70">What's the occasion?</Label>
            <Select value={editOccasionValue} onValueChange={setEditOccasionValue}>
              <SelectTrigger className="mt-2 bg-white/5 border-white/10 text-white" data-testid="select-occasion">
                <SelectValue placeholder="Select an occasion" />
              </SelectTrigger>
              <SelectContent className="bg-[#1a1a2e] border-white/10">
                {OCCASION_OPTIONS.map((occasion) => (
                  <SelectItem key={occasion} value={occasion} className="text-white focus:bg-white/10">
                    {occasion}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditOccasionOpen(false)} className="border-white/20 text-white hover:bg-white/10">
              Cancel
            </Button>
            <Button 
              onClick={saveOccasion}
              disabled={updateProject.isPending}
              className="bg-[#C9A36A] hover:bg-[#B8925A] text-white"
              data-testid="button-save-occasion"
            >
              {updateProject.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : "Save"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={editDeadlineOpen} onOpenChange={setEditDeadlineOpen}>
        <DialogContent className="bg-[#1a1a2e] border-white/10 text-white">
          <DialogHeader>
            <DialogTitle>Set Delivery Deadline</DialogTitle>
          </DialogHeader>
          <div className="py-4">
            <Label className="text-white/70">When do you need this gift by?</Label>
            <div className="mt-2 flex justify-center">
              <Calendar
                mode="single"
                selected={editDeadlineValue}
                onSelect={setEditDeadlineValue}
                disabled={(date) => date < startOfDay(new Date())}
                className="rounded-md border border-white/10 bg-white/5"
                data-testid="calendar-deadline"
              />
            </div>
            {editDeadlineValue && (
              <p className="text-center text-sm text-white/60 mt-2">
                Selected: {format(editDeadlineValue, "MMMM d, yyyy")}
              </p>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditDeadlineOpen(false)} className="border-white/20 text-white hover:bg-white/10">
              Cancel
            </Button>
            <Button 
              onClick={saveDeadline}
              disabled={updateProject.isPending}
              className="bg-[#C9A36A] hover:bg-[#B8925A] text-white"
              data-testid="button-save-deadline"
            >
              {updateProject.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : "Save"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={editMessageOpen} onOpenChange={setEditMessageOpen}>
        <DialogContent className="bg-[#1a1a2e] border-white/10 text-white">
          <DialogHeader>
            <DialogTitle>Event Description</DialogTitle>
          </DialogHeader>
          <div className="py-4">
            <Label htmlFor="message" className="text-white/70">Share details with contributors</Label>
            <Textarea
              id="message"
              value={editMessageValue}
              onChange={(e) => setEditMessageValue(e.target.value)}
              placeholder="e.g., We're celebrating Mom's 60th birthday and want to surprise her with video messages!"
              className="mt-2 min-h-[100px] bg-white/5 border-white/10 text-white placeholder:text-white/40"
              data-testid="input-edit-message"
            />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditMessageOpen(false)} className="border-white/20 text-white hover:bg-white/10">
              Cancel
            </Button>
            <Button 
              onClick={() => {
                updateProject.mutate({ message: editMessageValue });
                setEditMessageOpen(false);
              }}
              disabled={updateProject.isPending}
              className="bg-[#C9A36A] hover:bg-[#B8925A] text-white"
              data-testid="button-save-message"
            >
              {updateProject.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : "Save"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={showSignupPrompt} onOpenChange={setShowSignupPrompt}>
        <DialogContent className="bg-[#1a1a2e] border-white/10 text-white sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Save your project</DialogTitle>
          </DialogHeader>
          <div className="py-4">
            <p className="text-white/60 mb-4">
              Create a free account to save your project and share the invite link.
            </p>
            <div className="space-y-3">
              <Link href={`/signup?redirect=/p/${id}`}>
                <Button 
                  className="w-full bg-[#C9A36A] hover:bg-[#B8925A] text-white"
                  data-testid="button-signup-prompt"
                >
                  Sign up to continue
                </Button>
              </Link>
              <Link href={`/login?redirect=/p/${id}`}>
                <Button 
                  variant="outline" 
                  className="w-full border-white/20 text-white hover:bg-white/10"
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
  placeholder,
  toggle,
  checked,
  onToggle,
  testId,
}: { 
  icon: ReactNode; 
  label: string; 
  value: string;
  placeholder?: string;
  toggle?: boolean;
  checked?: boolean;
  onToggle?: (checked: boolean) => void;
  testId?: string;
}) {
  return (
    <div className="flex items-center gap-4 p-4">
      <div className="w-8 h-8 rounded-lg bg-white/10 flex items-center justify-center text-white/60 flex-shrink-0">
        {icon}
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-sm text-white/50">{label}</p>
        <p className="text-white truncate">{value}</p>
      </div>
      {toggle && (
        <Switch 
          checked={checked} 
          onCheckedChange={onToggle}
          className="data-[state=checked]:bg-blue-500"
          data-testid={testId}
        />
      )}
    </div>
  );
}

function PillButton({ 
  icon, 
  children, 
  onClick 
}: { 
  icon: ReactNode; 
  children: ReactNode;
  onClick?: () => void;
}) {
  return (
    <button 
      onClick={onClick}
      className="flex items-center gap-2 px-4 py-2 rounded-full bg-white/10 border border-white/20 text-white text-sm hover:bg-white/20 transition-colors"
    >
      <Plus className="w-4 h-4" />
      {children}
    </button>
  );
}

function ActionButton({ 
  icon, 
  children,
  onClick,
  testId,
}: { 
  icon: ReactNode; 
  children: ReactNode;
  onClick?: () => void;
  testId?: string;
}) {
  return (
    <button 
      onClick={onClick}
      className="flex items-center gap-2 px-4 py-2 rounded-full bg-white/10 border border-white/20 text-white text-sm hover:bg-white/20 transition-colors"
      data-testid={testId}
    >
      {icon}
      {children}
    </button>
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
      className={`w-full p-3 rounded-xl border text-left transition-all ${
        selected 
          ? "border-[#C9A36A] bg-[#C9A36A]/10" 
          : "border-white/10 hover:border-white/30 bg-white/5"
      }`}
      data-testid={testId}
    >
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span className="font-medium text-white">{title}</span>
          {popular && (
            <Badge className="bg-[#C9A36A] text-white text-xs h-5">Popular</Badge>
          )}
        </div>
        {selected && <Check className="w-4 h-4 text-[#C9A36A]" />}
      </div>
      <p className="text-lg font-bold text-white">{price}</p>
      <p className="text-sm text-white/50">{description}</p>
    </button>
  );
}

function SidebarButton({ 
  icon, 
  label, 
  active 
}: { 
  icon: ReactNode; 
  label: string; 
  active?: boolean;
}) {
  return (
    <button 
      className={`flex flex-col items-center gap-1 p-3 rounded-xl transition-colors ${
        active 
          ? "bg-white/10 text-white" 
          : "text-white/50 hover:text-white hover:bg-white/5"
      }`}
    >
      {icon}
      <span className="text-xs">{label}</span>
    </button>
  );
}

function SmsInviteForm({
  projectId,
  recipientName,
}: {
  projectId: string;
  recipientName: string;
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
    <div className="bg-white/5 backdrop-blur-xl rounded-2xl border border-white/10 p-4">
      <div className="flex items-center gap-3 mb-4">
        <div className="w-8 h-8 rounded-lg bg-white/10 flex items-center justify-center text-white/60">
          <UserPlus className="w-5 h-5" />
        </div>
        <div>
          <p className="font-medium text-white">Invite via Text</p>
          <p className="text-sm text-white/50">Send an invite to record a video</p>
        </div>
      </div>
      
      <div className="space-y-3">
        <div>
          <Label htmlFor="invite-name" className="text-sm text-white/50">Their Name</Label>
          <Input
            id="invite-name"
            placeholder="e.g. John"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="mt-1 bg-white/5 border-white/10 text-white placeholder:text-white/40"
            data-testid="input-invite-name"
          />
        </div>
        <div>
          <Label htmlFor="invite-phone" className="text-sm text-white/50">Phone Number</Label>
          <Input
            id="invite-phone"
            placeholder="(555) 123-4567"
            type="tel"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            className="mt-1 bg-white/5 border-white/10 text-white placeholder:text-white/40"
            data-testid="input-invite-phone"
          />
        </div>
        <Button
          onClick={handleSendInvite}
          disabled={isSubmitting}
          className="w-full bg-[#C9A36A] hover:bg-[#B8925A] text-white"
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
      
      <p className="text-xs text-white/40 mt-3 text-center">
        They'll receive an opt-in text before getting the invite link
      </p>
    </div>
  );
}

function ContributorsList({
  smsMembers,
  submissions,
}: {
  smsMembers: Array<{ id: string; name: string; phone: string; hasSubmitted: boolean; consentStatus: string }>;
  submissions: Array<{ id: string; contributorName: string; smsMemberId?: string | null }>;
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
    <div className="bg-white/5 backdrop-blur-xl rounded-2xl border border-white/10 p-4">
      <div className="flex items-center gap-3 mb-4">
        <div className="w-8 h-8 rounded-lg bg-white/10 flex items-center justify-center text-white/60">
          <Users className="w-5 h-5" />
        </div>
        <div>
          <p className="font-medium text-white">Contributors ({contributors.length})</p>
          <p className="text-sm text-white/50">{contributors.filter(c => c.hasSubmitted).length} videos received</p>
        </div>
      </div>
      
      <div className="space-y-2">
        {contributors.map(contributor => (
          <div 
            key={contributor.id}
            className={`flex items-center justify-between py-2 px-3 rounded-lg ${contributor.hasSubmitted ? 'bg-green-500/10' : 'bg-white/5'}`}
            data-testid={`contributor-${contributor.id}`}
          >
            <div className="flex items-center gap-3">
              <div className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-medium ${contributor.hasSubmitted ? 'bg-green-500/20 text-green-400' : 'bg-white/10 text-white/60'}`}>
                {contributor.name.charAt(0).toUpperCase()}
              </div>
              <div>
                <p className="font-medium text-sm text-white">{contributor.name}</p>
                <p className="text-xs text-white/50">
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
                <span className="flex items-center gap-1 text-green-400 text-sm font-medium">
                  <CheckCircle className="w-4 h-4" />
                  Submitted
                </span>
              ) : (
                <span className="text-sm text-white/50">Pending</span>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
