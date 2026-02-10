import type { ReactNode } from "react";
import { useParams, Link, useLocation } from "wouter";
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
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Switch } from "@/components/ui/switch";
import { 
  Video, Users, Copy, CheckCircle, 
  Mail, Play, Heart, Calendar as CalendarIcon, Link2, 
  MessageSquare, Bell, CreditCard, Package, ArrowRight, Check, Edit3, Loader2, ChevronUp, ChevronDown,
  Phone, Send, UserPlus, Upload, Image, X, RefreshCw, Plus, Music, Sparkles, User, LogOut, GripVertical, Trash2, Timer,
  Eye, EyeOff, Lock, MapPin, Gift, Settings2, Share2
} from "lucide-react";
import { SiWhatsapp } from "react-icons/si";
import { buildUrl } from "@shared/routes";
import { copyToClipboard } from "@/lib/clipboard";
import { format, startOfDay } from "date-fns";
import { useToast } from "@/hooks/use-toast";
import { motion, AnimatePresence } from "framer-motion";
import React, { useState, useCallback, useMemo, useEffect } from "react";

// Helper function to parse date string as local date (avoids timezone issues)
function parseLocalDate(dateStr: string): Date {
  // Handle ISO strings with time component
  const datePart = dateStr.split('T')[0];
  const [year, month, day] = datePart.split('-').map(Number);
  return new Date(year, month - 1, day);
}

// Helper function to get ordinal suffix (1st, 2nd, 3rd, etc.)
function getOrdinalSuffix(n: number): string {
  const s = ["th", "st", "nd", "rd"];
  const v = n % 100;
  return s[(v - 20) % 10] || s[v] || s[0];
}

import { apiRequest, queryClient } from "@/lib/queryClient";
import {
  DndContext,
  closestCenter,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { useDropzone } from "react-dropzone";
import { useAuth, useLogout } from "@/hooks/use-auth";
import { useDebouncedCallback } from "@/hooks/use-debounce";
import { VideoTrimmer } from "@/components/VideoTrimmer";
import { GiftWrapAnimation } from "@/components/GiftWrapAnimation";
import { 
  OCCASION_OPTIONS, 
  PREDEFINED_PROMPTS, 
  getDefaultWhyMessage, 
  isBundledCover,
  getDefaultCoverForOccasion,
  THEME_STYLES,
  type ThemeStyle 
} from "@/components/dashboard";
import { 
  MediaCollector, 
  VideoPreviewPlayer, 
  ContributorsList, 
  CoverPhotoDialog,
  LogoResizeDialog,
  detectImageTransparency,
} from "@/components/dashboard/components";
import defaultTitleCard from "@assets/Screenshot_2026-01-10_at_3.47.55_PM_1768088887014.png";
import valentinePreviewVideo from "@assets/Vid_2_1768253191183.mp4";

function TestUploadSection({ projectToken, projectId, theme }: { projectToken: string; projectId: string; theme: any }) {
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [uploadedUrl, setUploadedUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [fileInfo, setFileInfo] = useState<{ name: string; size: string; type: string } | null>(null);
  const [estimatedTimeLeft, setEstimatedTimeLeft] = useState<string | null>(null);
  const fileInputRef = React.useRef<HTMLInputElement>(null);
  const { toast } = useToast();

  const MAX_DURATION_SECONDS = 120;
  const MAX_FILE_SIZE_MB = 500;

  const validateVideoDuration = (file: File): Promise<number> => {
    return new Promise((resolve, reject) => {
      const video = document.createElement("video");
      video.preload = "metadata";
      video.onloadedmetadata = () => {
        URL.revokeObjectURL(video.src);
        if (video.duration > MAX_DURATION_SECONDS) {
          reject(new Error(`Video is ${Math.round(video.duration)}s long. Maximum is ${MAX_DURATION_SECONDS}s (2 minutes).`));
        } else {
          resolve(video.duration);
        }
      };
      video.onerror = () => {
        URL.revokeObjectURL(video.src);
        resolve(0);
      };
      video.src = URL.createObjectURL(file);
    });
  };

  const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setError(null);
    setUploadedUrl(null);
    setFileInfo(null);

    const sizeMB = file.size / (1024 * 1024);
    if (sizeMB > MAX_FILE_SIZE_MB) {
      setError(`File is ${sizeMB.toFixed(1)}MB. Maximum size is ${MAX_FILE_SIZE_MB}MB.`);
      return;
    }

    if (!file.type.startsWith("video/") && !file.name.match(/\.(mov|mp4|m4v|webm|avi|mkv)$/i)) {
      setError("Please select a video file.");
      return;
    }

    setFileInfo({
      name: file.name,
      size: `${sizeMB.toFixed(1)} MB`,
      type: file.type || "unknown",
    });

    try {
      await validateVideoDuration(file);
    } catch (err: any) {
      setError(err.message);
      return;
    }

    setUploading(true);
    setUploadProgress(0);
    setEstimatedTimeLeft("Calculating...");

    try {
      const urlRes = await fetch("/api/videos/request-upload-url", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          projectToken,
          name: file.name,
          size: file.size,
          contentType: file.type || "video/mp4",
        }),
      });

      if (!urlRes.ok) {
        const errData = await urlRes.json().catch(() => ({}));
        throw new Error(errData.error || `Upload URL request failed (${urlRes.status})`);
      }

      const { uploadURL, objectPath } = await urlRes.json();

      const startTime = Date.now();
      await new Promise<void>((resolve, reject) => {
        const xhr = new XMLHttpRequest();
        xhr.open("PUT", uploadURL);
        xhr.setRequestHeader("Content-Type", file.type || "video/mp4");

        xhr.upload.onprogress = (ev) => {
          if (ev.lengthComputable) {
            const pct = Math.round((ev.loaded / ev.total) * 100);
            setUploadProgress(pct);
            const elapsed = (Date.now() - startTime) / 1000;
            if (pct > 0 && elapsed > 1) {
              const totalEstimated = elapsed / (pct / 100);
              const remaining = Math.max(0, Math.round(totalEstimated - elapsed));
              if (remaining < 60) {
                setEstimatedTimeLeft(`~${remaining}s remaining`);
              } else {
                setEstimatedTimeLeft(`~${Math.ceil(remaining / 60)}m remaining`);
              }
            }
          }
        };

        xhr.onload = () => {
          if (xhr.status >= 200 && xhr.status < 300) resolve();
          else reject(new Error(`Upload failed with status ${xhr.status}`));
        };
        xhr.onerror = () => reject(new Error("Network error during upload"));
        xhr.send(file);
      });

      setUploadProgress(100);
      setEstimatedTimeLeft("Transcoding...");

      let finalPath = objectPath;
      const transcodeRes = await fetch("/api/videos/transcode", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ objectPath, projectToken }),
      });

      if (transcodeRes.ok) {
        const data = await transcodeRes.json();
        finalPath = data.transcodedPath || objectPath;
      }

      setEstimatedTimeLeft("Saving...");

      const subRes = await fetch(`/api/projects/${projectId}/submissions`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contributorName: "Test Upload",
          videoPath: finalPath,
        }),
      });

      if (!subRes.ok) {
        const subErr = await subRes.json().catch(() => ({}));
        throw new Error(subErr.message || `Failed to save submission (${subRes.status})`);
      }

      setUploadedUrl(finalPath);
      setEstimatedTimeLeft(null);
      queryClient.invalidateQueries({ queryKey: ["/api/projects", projectId] });
      toast({ title: "Upload complete!" });
    } catch (err: any) {
      setError(err.message || "Upload failed");
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  return (
    <Card className="p-4">
      <h3 className={`text-lg font-medium ${theme.textPrimary} ${theme.bodyFont} dark:text-foreground mb-3`}>
        Test Upload
      </h3>
      <p className={`text-sm ${theme.textSecondary} dark:text-muted-foreground mb-4`}>
        Use this to test uploading a video from your phone. Supports iPhone videos up to 2 minutes.
      </p>

      <input
        ref={fileInputRef}
        type="file"
        accept="video/*"
        capture={undefined}
        className="hidden"
        onChange={handleFileSelect}
        data-testid="input-test-upload-file"
      />

      <div className="flex flex-col gap-3">
        <Button
          onClick={() => fileInputRef.current?.click()}
          disabled={uploading}
          variant="outline"
          className="w-full"
          data-testid="button-test-upload"
        >
          {uploading ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin mr-2" />
              Uploading... {uploadProgress}%
            </>
          ) : (
            <>
              <Upload className="w-4 h-4 mr-2" />
              Choose Video File
            </>
          )}
        </Button>

        {uploading && (
          <div className="space-y-1">
            <div className="w-full bg-muted rounded-full h-2 overflow-hidden">
              <div
                className="bg-primary h-2 rounded-full transition-all duration-300"
                style={{ width: `${uploadProgress}%` }}
              />
            </div>
            {estimatedTimeLeft && (
              <p className="text-xs text-muted-foreground text-center">{estimatedTimeLeft}</p>
            )}
          </div>
        )}

        {error && (
          <div className="bg-destructive/10 text-destructive text-sm p-3 rounded-md" data-testid="text-test-upload-error">
            {error}
          </div>
        )}

        {fileInfo && !error && (
          <div className="text-xs text-muted-foreground space-y-0.5" data-testid="text-test-upload-info">
            <p>File: {fileInfo.name}</p>
            <p>Size: {fileInfo.size}</p>
            <p>Type: {fileInfo.type}</p>
          </div>
        )}

        {uploadedUrl && (
          <div className="space-y-2" data-testid="div-test-upload-result">
            <p className="text-sm font-medium text-green-600 dark:text-green-400">Upload successful!</p>
            <video
              src={uploadedUrl}
              poster={uploadedUrl.startsWith("/objects/") ? `/api/video-poster${uploadedUrl}` : undefined}
              controls
              playsInline
              preload="metadata"
              className="w-full rounded-md"
              data-testid="video-test-upload-preview"
            />
            <p className="text-xs text-muted-foreground break-all">Path: {uploadedUrl}</p>
          </div>
        )}
      </div>
    </Card>
  );
}

interface SortableVideoCardProps {
  sub: any;
  index: number;
  theme: any;
  onDelete?: (id: string) => void;
}

function SortableVideoCard({ sub, index, theme, onDelete }: SortableVideoCardProps) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: sub.id });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.5 : 1,
    zIndex: isDragging ? 50 : 'auto',
  };

  return (
    <Card 
      ref={setNodeRef}
      style={style}
      className={`overflow-hidden ${theme.cardBg} dark:bg-card border-border/40 transition-colors duration-300 ${isDragging ? 'shadow-lg ring-2 ring-[#C9A36A]' : ''}`}
      data-testid={`submission-${sub.id}`}
    >
      <div className="p-3 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div 
            {...attributes} 
            {...listeners}
            className="cursor-grab active:cursor-grabbing p-1 hover:bg-muted/50 rounded"
            data-testid={`drag-handle-${sub.id}`}
          >
            <GripVertical className="w-5 h-5 text-muted-foreground" />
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
        <div className="flex items-center gap-2">
          <Badge variant="outline" className="rounded-full">
            <CheckCircle className="h-3 w-3 mr-1 text-green-500" />
            Received
          </Badge>
          {onDelete && (
            <Button 
              size="icon" 
              variant="ghost" 
              className="h-8 w-8 text-muted-foreground hover:text-destructive"
              onClick={() => onDelete(sub.id)}
              data-testid={`button-delete-${sub.id}`}
            >
              <Trash2 className="w-4 h-4" />
            </Button>
          )}
        </div>
      </div>
      {sub.videoUrl && (
        <video 
          controls 
          playsInline
          preload="metadata"
          className="w-full aspect-video bg-black"
          data-testid={`video-player-${sub.id}`}
          poster={sub.videoUrl?.startsWith('/objects/') || sub.videoUrl?.startsWith('/public-objects/') ? `/api/video-poster${sub.videoUrl}` : undefined}
        >
          <source src={sub.videoUrl} type="video/mp4" />
        </video>
      )}
    </Card>
  );
}

export default function ProjectDashboard() {
  const { id } = useParams<{ id: string }>();
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const { user, isAuthenticated, isLoading: authStateLoading } = useAuth();
  const logout = useLogout();
  const [copied, setCopied] = useState(false);
  const [readyToFinalize, setReadyToFinalize] = useState(false);
  const [themeStyle, setThemeStyle] = useState<ThemeStyle>("classic");
  const [cardImage, setCardImage] = useState<string | null>(null);
  const [showSignupPrompt, setShowSignupPrompt] = useState(false);
  const [coverPhotoDialogOpen, setCoverPhotoDialogOpen] = useState(false);
  const [logoResizeOpen, setLogoResizeOpen] = useState(false);
  const [logoResizeFile, setLogoResizeFile] = useState<File | null>(null);
  const cardImageInputRef = React.useRef<HTMLInputElement>(null);
  
  // Auto-save status
  const [saveStatus, setSaveStatus] = useState<"idle" | "saving" | "saved" | "error">("idle");
  const saveStatusTimeoutRef = React.useRef<NodeJS.Timeout | null>(null);
  
  // Auth modal states
  const [authStep, setAuthStep] = useState<"info" | "verify">("info");
  const [authName, setAuthName] = useState("");
  const [authEmail, setAuthEmail] = useState("");
  const [authPassword, setAuthPassword] = useState("");
  const [authUsePassword, setAuthUsePassword] = useState(true);
  const [authShowPassword, setAuthShowPassword] = useState(false);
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
  const [editPromptsOpen, setEditPromptsOpen] = useState(false);
  const [editRecipientValue, setEditRecipientValue] = useState("");
  const [editOccasionValue, setEditOccasionValue] = useState("");
  const [editDeadlineValue, setEditDeadlineValue] = useState<Date | undefined>(undefined);
  const [editMessageValue, setEditMessageValue] = useState("");
  const [expectedContributorsValue, setExpectedContributorsValue] = useState<string>("");
  
  // New dialog states
  const [textBlastOpen, setTextBlastOpen] = useState(false);
  const [inviteOpen, setInviteOpen] = useState(false);
  const [inviteMessage, setInviteMessage] = useState("");
  const [selectedPrompts, setSelectedPrompts] = useState<string[]>([]);
  const [customPromptInput, setCustomPromptInput] = useState("");
  const [customInviteMessage, setCustomInviteMessage] = useState("");
  const [aiSummaryLoading, setAiSummaryLoading] = useState(false);
  const [aiSummaryError, setAiSummaryError] = useState(false);
  
  // Email invite states
  const [inviteTab, setInviteTab] = useState<"link" | "email">("link");
  const [emailListInput, setEmailListInput] = useState("");
  const [emailSubject, setEmailSubject] = useState("");
  const [emailBody, setEmailBody] = useState("");
  const [sendingEmails, setSendingEmails] = useState(false);
  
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
  
  // Gift wrap animation state
  const [giftUnwrapped, setGiftUnwrapped] = useState(false);
  
  // Keepsake card order states
  const [cardOrderDialogOpen, setCardOrderDialogOpen] = useState(false);
  const [cardOrderShipping, setCardOrderShipping] = useState({
    name: "",
    address1: "",
    address2: "",
    city: "",
    state: "",
    zip: "",
    country: "US"
  });
  const [cardOrderSubmitting, setCardOrderSubmitting] = useState(false);
  
  // Organization project states
  const [recipientAddressOpen, setRecipientAddressOpen] = useState(false);
  const [recipientAddress, setRecipientAddress] = useState({
    street: "",
    city: "",
    state: "",
    zip: "",
    country: "US"
  });
  const [savingAddress, setSavingAddress] = useState(false);
  const [finalizeOrgDialogOpen, setFinalizeOrgDialogOpen] = useState(false);
  const [finalizingOrg, setFinalizingOrg] = useState(false);
  const [orgFinalizeStep, setOrgFinalizeStep] = useState<"confirm" | "address">("confirm");
  const [orgFinalizeAddress, setOrgFinalizeAddress] = useState({ street: "", city: "", state: "", zip: "", country: "US" });
  const [savingOrgAddress, setSavingOrgAddress] = useState(false);

  const { data: project, isLoading, error } = useQuery({
    queryKey: ["/api/projects", id],
    queryFn: () => fetch(buildUrl("/api/projects/:id", { id: id! })).then(res => {
      if (!res.ok) throw new Error("Project not found");
      return res.json();
    }),
    enabled: !!id,
  });

  // Set default email body when project loads
  useEffect(() => {
    if (project?.recipientFullName && !emailBody) {
      setEmailBody(`We're collecting video messages for ${project.recipientFullName}! Would you add yours?`);
    }
  }, [project?.recipientFullName]);

  // Fetch organization quota if project belongs to an organization
  const { data: orgQuota } = useQuery({
    queryKey: ["/api/organizations", project?.organizationId, "quota"],
    queryFn: async () => {
      const res = await fetch(`/api/organizations/${project?.organizationId}/quota`);
      if (!res.ok) return null;
      return res.json();
    },
    enabled: !!project?.organizationId && isAuthenticated,
  });

  // Fetch organization details for address requirement settings
  const { data: organization, error: orgError, isLoading: isOrgLoading } = useQuery<{
    id: string;
    name: string;
    requireAdminAddress: boolean;
    cardCreditsEnabled: boolean;
    cardCreditsTotal: number;
    cardCreditsUsed: number;
    defaultCoverImageUrl?: string;
    logoUrl?: string;
  }>({
    queryKey: ["/api/organizations", project?.organizationId],
    queryFn: async () => {
      const res = await fetch(`/api/organizations/${project?.organizationId}`);
      if (!res.ok) {
        throw new Error("Failed to load organization details");
      }
      return res.json();
    },
    enabled: !!project?.organizationId && isAuthenticated,
    retry: 1,
  });

  // Fetch organization members to check if user is admin
  const { data: orgMembers, error: membersError } = useQuery<Array<{ profileId: string; role: string }>>({
    queryKey: ["/api/organizations", project?.organizationId, "members"],
    queryFn: async () => {
      const res = await fetch(`/api/organizations/${project?.organizationId}/members`);
      if (!res.ok) {
        throw new Error("Failed to load organization members");
      }
      return res.json();
    },
    enabled: !!project?.organizationId && isAuthenticated,
    retry: 1,
  });
  
  // Show toast if org queries fail - only for org projects
  useEffect(() => {
    if (project?.organizationId && orgError) {
      toast({ 
        title: "Organization data unavailable", 
        description: "Some admin controls may be hidden",
        variant: "destructive" 
      });
    }
    if (project?.organizationId && membersError) {
      toast({ 
        title: "Member data unavailable", 
        description: "Could not verify your admin status",
        variant: "destructive" 
      });
    }
  }, [project?.organizationId, orgError, membersError]);

  const coverImageLoaded = React.useRef(false);
  const orgLogoApplied = React.useRef(false);
  useEffect(() => {
    if (!project) return;

    const hasCustomCover = project.coverImageUrl && !isBundledCover(project.coverImageUrl);
    const isOrgProject = !!project.organizationId;

    if (hasCustomCover && !coverImageLoaded.current) {
      coverImageLoaded.current = true;
      setCardImage(project.coverImageUrl!);
      return;
    }

    if (isOrgProject && organization && !orgLogoApplied.current) {
      const hasOrgCover = organization.defaultCoverImageUrl || organization.logoUrl;
      if (hasOrgCover) {
        orgLogoApplied.current = true;
        coverImageLoaded.current = true;
        if (organization.defaultCoverImageUrl) {
          setCardImage(organization.defaultCoverImageUrl);
        } else if (organization.logoUrl) {
          const canvas = document.createElement('canvas');
          canvas.width = 1080;
          canvas.height = 1920;
          const ctx = canvas.getContext('2d');
          if (ctx) {
            ctx.fillStyle = '#FFFFFF';
            ctx.fillRect(0, 0, canvas.width, canvas.height);
            const img = document.createElement('img');
            img.crossOrigin = 'anonymous';
            img.onload = () => {
              const maxLogoWidth = 400;
              const maxLogoHeight = 300;
              let logoWidth = img.width;
              let logoHeight = img.height;
              if (logoWidth > maxLogoWidth) {
                const ratio = maxLogoWidth / logoWidth;
                logoWidth = maxLogoWidth;
                logoHeight = logoHeight * ratio;
              }
              if (logoHeight > maxLogoHeight) {
                const ratio = maxLogoHeight / logoHeight;
                logoHeight = maxLogoHeight;
                logoWidth = logoWidth * ratio;
              }
              const x = (canvas.width - logoWidth) / 2;
              const y = (canvas.height - logoHeight) / 2;
              ctx.drawImage(img, x, y, logoWidth, logoHeight);
              setCardImage(canvas.toDataURL('image/png'));
            };
            img.src = organization.logoUrl;
          }
        }
        return;
      }
    }

    if (isOrgProject && !organization && !orgError && isOrgLoading) {
      return;
    }

    if (coverImageLoaded.current) return;

    if (project.coverImageUrl) {
      coverImageLoaded.current = true;
      setCardImage(project.coverImageUrl);
      return;
    }

    if (project.occasionType) {
      const occasionCover = getDefaultCoverForOccasion(project.occasionType);
      if (occasionCover) {
        coverImageLoaded.current = true;
        setCardImage(occasionCover);
      }
    }
  }, [project, organization, isOrgLoading, orgError]);

  // Get current user to check if they're an org admin
  const { data: authData } = useQuery<{ user: { id: string } }>({
    queryKey: ["/api/auth/me"],
    enabled: isAuthenticated,
  });
  
  const currentUserId = authData?.user?.id;
  const isOrgAdmin = orgMembers?.some(m => m.profileId === currentUserId && m.role === "admin") || false;
  const isProjectOwner = project?.ownerId === currentUserId;
  
  // Can finalize org project: project owner or org admin
  const canFinalizeOrgProject = isProjectOwner || isOrgAdmin;
  
  // Can manage address: only org admins (address is admin-controlled)
  const canManageAddress = isOrgAdmin;
  
  // Check if project has recipient address
  const hasRecipientAddress = !!(project?.recipientAddressStreet && project?.recipientAddressCity && 
                                 project?.recipientAddressState && project?.recipientAddressZip);
  
  // Calculate remaining card credits
  const remainingCardCredits = organization?.cardCreditsEnabled 
    ? (organization.cardCreditsTotal || 0) - (organization.cardCreditsUsed || 0) 
    : 0;

  // Mutation to finalize project using organization credits
  const finalizeWithCredits = useMutation({
    mutationFn: async (packageTier: string) => {
      return apiRequest("POST", `/api/projects/${id}/finalize-with-credits`, { packageTier });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/projects", id] });
      queryClient.invalidateQueries({ queryKey: ["/api/organizations", project?.organizationId, "quota"] });
      toast({ title: "Project finalized! Redirecting to your video..." });
      // Redirect to success page (same as payment flow)
      setLocation(`/checkout/success?project_id=${id}&credits=true`);
    },
    onError: (error: any) => {
      toast({ 
        title: "Failed to finalize", 
        description: error?.message || "Could not finalize project with credits",
        variant: "destructive" 
      });
    },
  });

  // Save recipient address (for org admins)
  const handleSaveRecipientAddress = async () => {
    if (!recipientAddress.street || !recipientAddress.city || !recipientAddress.state || !recipientAddress.zip) {
      toast({ title: "Please fill in all required fields", variant: "destructive" });
      return;
    }
    
    setSavingAddress(true);
    try {
      await apiRequest("PATCH", `/api/projects/${id}/recipient-address`, recipientAddress);
      queryClient.invalidateQueries({ queryKey: ["/api/projects", id] });
      toast({ title: "Shipping address saved" });
      setRecipientAddressOpen(false);
    } catch (err: any) {
      toast({ title: "Failed to save address", description: err.message, variant: "destructive" });
    } finally {
      setSavingAddress(false);
    }
  };

  // Finalize org project (locks submissions, charges credits)
  const handleFinalizeOrgProject = async () => {
    setFinalizingOrg(true);
    try {
      const response = await apiRequest("POST", `/api/projects/${id}/finalize-org-project`, { packageTier: "video_card" });
      const result = await response.json() as { addressRequired?: boolean };
      queryClient.invalidateQueries({ queryKey: ["/api/projects", id] });
      queryClient.invalidateQueries({ queryKey: ["/api/organizations"] });
      
      if (result.addressRequired) {
        toast({ 
          title: "Credits charged successfully!",
          description: "100 credits have been deducted. Now please enter the shipping address."
        });
        setOrgFinalizeStep("address");
      } else {
        setFinalizeOrgDialogOpen(false);
        toast({ 
          title: "Video finalized!",
          description: "Your video compilation is being prepared. Redirecting..."
        });
        setTimeout(() => {
          setLocation(`/checkout/success?project_id=${id}`);
        }, 1000);
      }
    } catch (err: any) {
      toast({ title: "Failed to finalize", description: err.message, variant: "destructive" });
    } finally {
      setFinalizingOrg(false);
    }
  };

  // Save address after org finalization
  const handleSaveOrgFinalizeAddress = async () => {
    setSavingOrgAddress(true);
    try {
      await apiRequest("PATCH", `/api/projects/${id}/recipient-address`, orgFinalizeAddress);
      queryClient.invalidateQueries({ queryKey: ["/api/projects", id] });
      setFinalizeOrgDialogOpen(false);
      setOrgFinalizeStep("confirm");
      setOrgFinalizeAddress({ street: "", city: "", state: "", zip: "", country: "US" });
      
      toast({ 
        title: "Video finalized!",
        description: "Your video compilation is being prepared. Redirecting..."
      });
      
      setTimeout(() => {
        setLocation(`/checkout/success?project_id=${id}`);
      }, 1000);
    } catch (err: any) {
      toast({ title: "Failed to save address", description: err.message, variant: "destructive" });
    } finally {
      setSavingOrgAddress(false);
    }
  };

  const updateProject = useMutation({
    mutationFn: async (updates: { recipientFullName?: string; occasionType?: string; deliveryDeadline?: string; message?: string; allowGifts?: boolean; partyMode?: boolean; useValentineTemplate?: boolean; expectedContributors?: number | null; coverImageUrl?: string | null }) => {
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
      setDeleteClipId(null);
      toast({ title: "Failed to delete clip", variant: "destructive" });
    },
    onSuccess: () => {
      setDeleteClipId(null);
      toast({ title: "Clip deleted" });
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/projects", id] });
    },
  });

  // Query for existing card orders
  const { data: cardOrders } = useQuery({
    queryKey: ["/api/card-orders/project", id],
    queryFn: async () => {
      const res = await fetch(`/api/card-orders/project/${id}`);
      if (!res.ok) return [];
      return res.json();
    },
    enabled: !!id && isAuthenticated,
  });

  // Query for email invites
  const { data: emailInvites = [], refetch: refetchEmailInvites } = useQuery<any[]>({
    queryKey: [`/api/projects/${id}/email-invites`],
    enabled: !!id && isAuthenticated,
  });

  // Add email invites mutation
  const addEmailInvites = useMutation({
    mutationFn: async (emails: Array<{ email: string; name?: string }>) => {
      const res = await apiRequest("POST", `/api/projects/${id}/email-invites`, { emails });
      return res.json();
    },
    onSuccess: () => {
      refetchEmailInvites();
      toast({ title: "Invites added!" });
    },
    onError: (err: Error) => {
      toast({ title: "Failed to add invites", description: err.message, variant: "destructive" });
    },
  });

  // Send email invites mutation
  const sendEmailInvites = useMutation({
    mutationFn: async ({ subject, body }: { subject?: string; body?: string }) => {
      const res = await apiRequest("POST", `/api/projects/${id}/email-invites/send`, { subject, body });
      return res.json();
    },
    onSuccess: (data) => {
      refetchEmailInvites();
      if (data.sent > 0) {
        toast({ title: `${data.sent} invite${data.sent > 1 ? 's' : ''} sent!`, description: data.failed > 0 ? `${data.failed} failed to send` : undefined });
      } else {
        toast({ title: "No new invites to send", description: "All contributors have already been emailed" });
      }
      setSendingEmails(false);
    },
    onError: (err: Error) => {
      toast({ title: "Failed to send invites", description: err.message, variant: "destructive" });
      setSendingEmails(false);
    },
  });

  // Delete email invite mutation
  const deleteEmailInvite = useMutation({
    mutationFn: async (inviteId: string) => {
      const res = await apiRequest("DELETE", `/api/projects/${id}/email-invites/${inviteId}`);
      return res.json();
    },
    onSuccess: () => {
      refetchEmailInvites();
    },
  });

  // Email settings query for reminders
  const { data: emailSettings, refetch: refetchEmailSettings } = useQuery<{
    reminderEnabled: boolean;
    reminder72hEnabled: boolean;
    reminder48hEnabled: boolean;
    reminder24hEnabled: boolean;
    reminder3hEnabled: boolean;
    reminderOnSubmissionEnabled: boolean;
  }>({
    queryKey: [`/api/projects/${id}/email-settings`],
    enabled: !!id && isAuthenticated,
  });

  // Update email settings mutation
  const updateEmailSettings = useMutation({
    mutationFn: async (settings: Partial<{
      reminderEnabled: boolean;
      reminder72hEnabled: boolean;
      reminder48hEnabled: boolean;
      reminder24hEnabled: boolean;
      reminder3hEnabled: boolean;
      reminderOnSubmissionEnabled: boolean;
    }>) => {
      const res = await apiRequest("PUT", `/api/projects/${id}/email-settings`, settings);
      return res.json();
    },
    onSuccess: () => {
      refetchEmailSettings();
    },
    onError: (err: Error) => {
      toast({ title: "Failed to update settings", description: err.message, variant: "destructive" });
    },
  });

  // Card order checkout mutation
  const cardOrderCheckout = useMutation({
    mutationFn: async (shipping: typeof cardOrderShipping) => {
      const res = await apiRequest("POST", "/api/card-orders/checkout", {
        projectId: id,
        shippingName: shipping.name,
        shippingAddress1: shipping.address1,
        shippingAddress2: shipping.address2,
        shippingCity: shipping.city,
        shippingState: shipping.state,
        shippingZip: shipping.zip,
        shippingCountry: shipping.country,
      });
      return res.json();
    },
    onSuccess: (data) => {
      if (data.url) {
        window.location.href = data.url;
      }
    },
    onError: (error: Error) => {
      toast({ title: "Failed to create order", description: error.message, variant: "destructive" });
      setCardOrderSubmitting(false);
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
    (updates: { recipientFullName?: string; occasionType?: string; deliveryDeadline?: string; message?: string; expectedContributors?: number | null }) => {
      // Allow saving for both authenticated users and draft projects (unauthenticated)
      // The backend handles authorization via session
      updateProject.mutate(updates);
    },
    600
  );

  const shareLink = project?.token 
    ? `${window.location.origin}/c/${project.token}`
    : `${window.location.origin}/c/${id}`;

  // Personalize prompt by replacing generic pronouns with recipient's first name
  const personalizePrompt = (prompt: string) => {
    const firstName = project?.recipientFullName?.split(" ")[0] || "them";
    if (firstName === "them") return prompt; // Don't replace if no name available
    return prompt
      .replace(/\bthem\b/gi, firstName)
      .replace(/\bthey have\b/gi, `${firstName} has`)
      .replace(/\bthey\b/gi, firstName)
      .replace(/\btheir\b/gi, `${firstName}'s`);
  };

  const copyContributeLink = async () => {
    if (!isAuthenticated) {
      setShowSignupPrompt(true);
      return;
    }
    await copyToClipboard(shareLink);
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
      ? `${shareLink}\n\n${project.message}`
      : `${shareLink}\n\nYou're invited to record a video for ${project?.recipientFullName}!`;
    
    await copyToClipboard(message);
    setCopied(true);
    toast({ title: "Message & link copied!", description: "Paste this into your group chat" });
    setTimeout(() => setCopied(false), 2000);
  };

  const copyLinkOnly = async () => {
    if (!isAuthenticated) {
      setShowSignupPrompt(true);
      return;
    }
    await copyToClipboard(shareLink);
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
    // Initialize the editable invite message
    const deadline = project?.deliveryDeadline 
      ? parseLocalDate(project.deliveryDeadline).toLocaleDateString('en-US', { month: 'long', day: 'numeric' }) 
      : '[Deadline]';
    const defaultMessage = `${shareLink}\n\n---\n\nWe are creating a ${project?.occasionType || 'Special Occasion'} Gift for ${project?.recipientFullName}. It will be a compiled video of their favorite people answering a prompt or sharing their wishes using this one click link. Record your videos by ${deadline}!\n\nThanks`;
    setInviteMessage(defaultMessage);
    setInviteTab(project?.organizationId ? "email" : "link");
    setInviteOpen(true);
    if (project?.message && !customInviteMessage) {
      fetchAiSummary();
    }
  });

  const handleCardImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const isTransparent = await detectImageTransparency(file);
    if (isTransparent) {
      setLogoResizeFile(file);
      setLogoResizeOpen(true);
      if (cardImageInputRef.current) cardImageInputRef.current.value = "";
      return;
    }

    const reader = new FileReader();
    reader.onload = async (event) => {
      const dataUrl = event.target?.result as string;
      setCardImage(dataUrl);
      try {
        await updateProject.mutateAsync({ coverImageUrl: dataUrl });
        toast({ title: "Image saved!", description: "Your card image has been set" });
      } catch (err) {
        console.error("[CoverPhoto] Failed to save uploaded image:", err);
        toast({ title: "Image not saved", description: "Try again", variant: "destructive" });
      }
    };
    reader.readAsDataURL(file);
    if (cardImageInputRef.current) cardImageInputRef.current.value = "";
  };

  const handleLogoResizeConfirm = async (compositeDataUrl: string) => {
    setCardImage(compositeDataUrl);
    try {
      await updateProject.mutateAsync({ coverImageUrl: compositeDataUrl });
      toast({ title: "Cover photo saved!", description: "Your logo has been set as the cover" });
    } catch (err) {
      console.error("[CoverPhoto] Failed to save resized logo:", err);
      toast({ title: "Image not saved", description: "Try again", variant: "destructive" });
    }
    setLogoResizeFile(null);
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

  // Drag and drop sensors
  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: {
        distance: 8,
      },
    }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    })
  );

  // Submission IDs for sortable context
  const submissionIds = useMemo(() => 
    project?.submissions?.map((s: any) => s.id) || [], 
    [project?.submissions]
  );

  // Drag end handler
  const handleDragEnd = async (event: DragEndEvent) => {
    const { active, over } = event;
    
    if (!over || active.id === over.id || !project?.submissions) return;
    
    const oldIndex = project.submissions.findIndex((s: any) => s.id === active.id);
    const newIndex = project.submissions.findIndex((s: any) => s.id === over.id);
    
    if (oldIndex === -1 || newIndex === -1) return;

    const reorderedSubmissions = arrayMove(project.submissions, oldIndex, newIndex);
    
    // Update order on backend
    const newOrder = reorderedSubmissions.map((s: any, i: number) => ({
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
    setEditDeadlineValue(project?.deliveryDeadline ? parseLocalDate(project.deliveryDeadline) : undefined);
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
    
    // Auto-select a matching cover for the new occasion (only if no custom cover is set)
    const isAutoSelectableCover = !cardImage || isBundledCover(cardImage) || cardImage === organization?.defaultCoverImageUrl;
    if (isAutoSelectableCover) {
      const matchingCover = getDefaultCoverForOccasion(editOccasionValue);
      if (matchingCover) {
        setCardImage(matchingCover);
        updateProject.mutate({ coverImageUrl: matchingCover });
        toast({ title: "Cover updated!", description: `Matched cover for ${editOccasionValue}` });
      }
    }
  };

  const saveDeadline = async () => {
    const deadline = editDeadlineValue ? format(editDeadlineValue, "yyyy-MM-dd") : "";
    await updateProject.mutateAsync({ deliveryDeadline: deadline });
    setEditDeadlineOpen(false);
  };

  // Sync expected contributors from server to local state
  React.useEffect(() => {
    if (project?.expectedContributors !== undefined) {
      setExpectedContributorsValue(project.expectedContributors?.toString() || "");
    }
  }, [project?.expectedContributors]);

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
    finalized: "Finalized",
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
                <Link href="/my-projects" data-testid="link-my-projects">
                  <div className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-[#C9A36A]/10 border border-[#C9A36A]/30 cursor-pointer hover:bg-[#C9A36A]/20 transition-colors">
                    <User className="w-4 h-4 text-[#C9A36A]" />
                    <span className="text-sm font-medium text-[#C9A36A]" data-testid="text-user-name">
                      {user.fullName || "User"}
                    </span>
                  </div>
                </Link>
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
              <Button
                size="sm"
                variant="outline"
                className="border-[#C9A36A] text-[#C9A36A]"
                onClick={() => setLocation(`/login?redirect=/p/${id}`)}
                data-testid="button-sign-in"
              >
                <User className="w-4 h-4 mr-1" />
                Sign In
              </Button>
            )}
          </div>
        </div>
      </header>
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 lg:py-12">
        <div className="flex flex-col lg:grid lg:grid-cols-[1fr,400px] gap-6 lg:gap-12">
          
          {/* Left Column - Project Details (Desktop: standard order, Mobile: specific order) */}
          <motion.div 
            className="contents lg:block lg:space-y-8"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
          >
            {/* Project Title + Deadline */}
            <div className="order-1 lg:order-none pl-1">
              <h1 className={`text-2xl sm:text-4xl lg:text-5xl font-bold ${theme.titleFont} tracking-tight leading-tight mb-2`}>
                <span 
                  onClick={openEditRecipient}
                  className={`${theme.textPrimary} dark:text-foreground cursor-pointer hover:opacity-70 transition-opacity`}
                  data-testid="text-project-title"
                >{project.recipientFullName}'s</span>{" "}
                <span 
                  onClick={openEditOccasion}
                  className={`${theme.accent} cursor-pointer hover:opacity-70 transition-opacity ${
                    project.occasionType === "Special Occasion" || !project.occasionType 
                      ? 'border-b-2 border-amber-400' 
                      : ''
                  }`}
                  data-testid="button-edit-occasion-inline"
                >{project.occasionType === "Birthday" && project.birthdayAge 
                  ? `${project.birthdayAge}${getOrdinalSuffix(project.birthdayAge)} Birthday` 
                  : (project.occasionType || "Select Occasion")}</span>{" "}
                <span className={`${theme.textPrimary} dark:text-foreground`}>Gift</span>
              </h1>
              
              <button 
                onClick={openEditDeadline}
                className="text-left group flex items-baseline gap-1.5"
                data-testid="button-edit-deadline"
              >
                <span className={`${theme.textSecondary} ${theme.bodyFont} text-sm sm:text-base`}>Submit videos by</span>
                <span className={`text-sm sm:text-lg font-medium ${theme.textPrimary} ${theme.bodyFont} dark:text-foreground`}>
                  {project.deliveryDeadline 
                    ? format(parseLocalDate(project.deliveryDeadline), "MMMM d, yyyy")
                    : "Set a deadline..."}
                </span>
                <Edit3 className={`w-3 h-3 ${theme.textSecondary} opacity-0 group-hover:opacity-100 transition-opacity`} />
              </button>
              
              {/* Organization Project Status & Admin Controls */}
              {project.organizationId && (
                <div className="mt-4 space-y-3">
                  {/* Status badges */}
                  <div className="flex flex-wrap items-center gap-2">
                    {project.status === "finalized" && (
                      <Badge variant="secondary" className="bg-amber-100 text-amber-700 dark:bg-amber-900/50 dark:text-amber-300">
                        Finalized - Awaiting Fulfillment
                      </Badge>
                    )}
                    {organization?.requireAdminAddress && !hasRecipientAddress && project.status === "finalized" && (
                      <Badge variant="secondary" className="bg-red-100 text-red-700 dark:bg-red-900/50 dark:text-red-300">
                        Address Required
                      </Badge>
                    )}
                    {hasRecipientAddress && (
                      <Badge variant="secondary" className="bg-green-100 text-green-700 dark:bg-green-900/50 dark:text-green-300">
                        Address Entered
                      </Badge>
                    )}
                  </div>
                  
                  {/* Address entry button - show for org admins when project is finalized and address required */}
                  {canManageAddress && organization?.requireAdminAddress && project.status === "finalized" && (
                    <div className="flex flex-wrap gap-2">
                      <Button
                        variant={hasRecipientAddress ? "outline" : "default"}
                        size="sm"
                        onClick={() => setRecipientAddressOpen(true)}
                        data-testid="button-enter-recipient-address"
                      >
                        <MapPin className="w-4 h-4 mr-1" />
                        {hasRecipientAddress ? "Edit Shipping Address" : "Enter Shipping Address"}
                      </Button>
                    </div>
                  )}
                  
                  {/* Show address details if entered */}
                  {hasRecipientAddress && canManageAddress && (
                    <div className="text-sm text-muted-foreground bg-muted/50 rounded-lg p-3">
                      <p className="font-medium mb-1">Shipping Address:</p>
                      <p>{project.recipientAddressStreet}</p>
                      <p>{project.recipientAddressCity}, {project.recipientAddressState} {project.recipientAddressZip}</p>
                      {project.recipientAddressCountry !== "US" && <p>{project.recipientAddressCountry}</p>}
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Valentine's Template Section - Moved above Why section */}
            {project.occasionType === "Valentines" && !project.useValentineTemplate && (
              <div className="order-4 lg:order-none">
              {valentineDismissed ? (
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
                            onClick={() => setValentineUploadOpen(true)}
                            data-testid="button-use-valentine-template"
                          >
                            <Music className="w-4 h-4 mr-1" />
                            Use This Template
                          </Button>
                          <Button 
                            size="sm"
                            variant="outline"
                            className="border-pink-400 text-pink-600"
                            onClick={() => setValentinePreviewOpen(true)}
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
              )}
              </div>
            )}
            
            {/* Valentine Template Active Card */}
            {project.useValentineTemplate && (
              <div className="order-4 lg:order-none">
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
                                      className="w-full h-full object-cover"
                                      muted
                                      playsInline
                                      preload="metadata"
                                      poster={sub.videoUrl?.startsWith('/objects/') || sub.videoUrl?.startsWith('/public-objects/') ? `/api/video-poster${sub.videoUrl}` : undefined}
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
                                    >
                                      <source src={sub.videoUrl} type="video/mp4" />
                                    </video>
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
                          onClick={() => setValentineUploadOpen(true)}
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
                            onClick={async () => {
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
                            }}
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
                          onClick={() => updateProject.mutate({ useValentineTemplate: false })}
                          data-testid="button-disable-template"
                        >
                          Disable Template
                        </Button>
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>
              </div>
            )}

            {/* Collect Videos Section - Desktop */}
            <div className="order-4 lg:order-none hidden lg:block">
              <MediaCollector 
                projectId={project.id}
                projectToken={project.token}
                theme={theme}
                onUploadComplete={() => {
                  queryClient.invalidateQueries({ queryKey: ["/api/projects", id] });
                }}
                isAuthenticated={isAuthenticated}
                onAuthRequired={() => setShowSignupPrompt(true)}
                shareLink={shareLink}
                onShareLink={handleOpenInvite}
                submissions={project.submissions?.map((s: any) => ({ id: s.id, contributorName: s.contributorName, thumbnailUrl: s.thumbnailUrl })) || []}
              />
            </div>

            {/* Customize Prompts - Combined prompts & why message */}
            <button
              onClick={() => {
                const currentPrompts = project.promptQuestions?.map((p: any) => p.question) || [];
                setSelectedPrompts(currentPrompts);
                setEditMessageValue(project.message || getDefaultWhyMessage(project.recipientFullName, project.occasionType));
                setEditPromptsOpen(true);
              }}
              className={`w-full text-left p-3 rounded-lg ${theme.cardBgLight} dark:bg-muted/20 border border-border transition-colors cursor-pointer hover:shadow-md order-7 lg:order-none`}
              data-testid="button-customize-prompts"
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Settings2 className={`w-4 h-4 ${theme.textSecondary}`} />
                  <span className={`text-xs font-medium ${theme.textSecondary} uppercase tracking-wide`}>Customize Prompts</span>
                  {project.promptQuestions && project.promptQuestions.length > 0 && (
                    <Badge variant="secondary" className="text-xs h-5">{project.promptQuestions.length} selected</Badge>
                  )}
                </div>
                <Edit3 className={`w-3 h-3 ${theme.textSecondary}`} />
              </div>
              {project.promptQuestions && project.promptQuestions.length > 0 && (
                <div className="flex flex-wrap gap-1 mt-2">
                  {project.promptQuestions.slice(0, 3).map((prompt: any, index: number) => {
                    const personalized = personalizePrompt(prompt.question);
                    return (
                      <Badge key={prompt.id || index} variant="outline" className="text-xs">
                        {personalized.length > 25 ? personalized.slice(0, 25) + "..." : personalized}
                      </Badge>
                    );
                  })}
                  {project.promptQuestions.length > 3 && (
                    <Badge variant="outline" className="text-xs">+{project.promptQuestions.length - 3} more</Badge>
                  )}
                </div>
              )}
              {project.message && (
                <p className="text-xs text-muted-foreground mt-2 truncate">
                  {project.message.length > 60 ? project.message.slice(0, 60) + "..." : project.message}
                </p>
              )}
            </button>


            <div className="space-y-4 order-10 lg:order-none">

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

            {/* Submissions List - only shown when there are videos */}
            {project.submissions?.length > 0 && (
            <div className="order-12 lg:order-none">
              <div className="flex items-center justify-between mb-4">
                <h3 className={`text-lg font-medium ${theme.textPrimary} ${theme.bodyFont} dark:text-foreground transition-all duration-300`}>
                  Arrange Videos
                </h3>
              </div>
              
              {project.submissions?.length > 0 ? (
                <DndContext 
                  sensors={sensors}
                  collisionDetection={closestCenter}
                  onDragEnd={handleDragEnd}
                >
                  <SortableContext 
                    items={submissionIds}
                    strategy={verticalListSortingStrategy}
                  >
                    <div className="space-y-3">
                      {project.submissions.map((sub: any, index: number) => (
                        <SortableVideoCard
                          key={sub.id}
                          sub={sub}
                          index={index}
                          theme={theme}
                          onDelete={(id) => setDeleteClipId(id)}
                        />
                      ))}
                    </div>
                  </SortableContext>
                </DndContext>
              ) : null}
            </div>
            )}

            {/* Test Upload Section - standalone fresh upload for debugging */}
            <div className="order-13 lg:order-none">
              <TestUploadSection projectToken={project.token} projectId={project.id} theme={theme} />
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
            <div className="order-3 lg:order-none mx-4 lg:mx-0">
              {submissionCount > 0 && (
                <h3 className={`text-lg font-medium ${theme.textPrimary} ${theme.bodyFont} dark:text-foreground transition-all duration-300 mb-3`}>
                  Video Preview:
                </h3>
              )}
              <GiftWrapAnimation
                isReady={Boolean(project.compiledVideoUrl)}
                onUnwrap={() => setGiftUnwrapped(true)}
                recipientName={project.recipientFullName}
                compiledVideoUrl={project.compiledVideoUrl}
              >
                <VideoPreviewPlayer
                  submissions={project.submissions || []}
                  recipientName={project.recipientFullName}
                  occasionType={project.occasionType}
                  cardImage={cardImage}
                  onUploadImage={() => cardImageInputRef.current?.click()}
                  onOpenCoverDialog={() => setCoverPhotoDialogOpen(true)}
                  theme={theme}
                  useValentineTemplate={project.useValentineTemplate || false}
                  compiledVideoUrl={project.compiledVideoUrl}
                  compiledSubmissionCount={project.compiledSubmissionCount}
                  projectId={id}
                  isOrgProject={!!project.organizationId}
                  isOrgCoverLoading={!!project.organizationId && isOrgLoading && !orgError}
                />
              </GiftWrapAnimation>
              <input
                type="file"
                accept="image/*"
                ref={cardImageInputRef}
                onChange={handleCardImageUpload}
                className="hidden"
              />
            </div>

            {/* Package Selection - Right below preview */}
            <div className="order-4 lg:order-none">
            {submissionCount > 0 && (
              <Card className="border-2 shadow-lg transition-all border-[#C9A36A] bg-gradient-to-br from-[#C9A36A]/10 to-[#C9A36A]/5">
                <CardContent className="pt-6 space-y-4">
                  {/* Organization Credits UI - Single button opens confirmation */}
                  {project?.organizationId && organization?.cardCreditsEnabled && remainingCardCredits > 0 ? (
                    <>
                      <div className="p-3 bg-[#C9A36A]/10 rounded-lg">
                        <div className="flex items-center gap-2 mb-1">
                          <Package className="w-5 h-5 text-[#C9A36A]" />
                          <span className="font-semibold text-[#0B0B0B] dark:text-foreground">Video Card Package</span>
                        </div>
                        <p className="text-sm text-muted-foreground ml-7">100 credits &middot; {remainingCardCredits} credits remaining</p>
                      </div>

                      <Button 
                        className="w-full bg-[#C9A36A] hover:bg-[#C9A36A]/90 text-white rounded-lg h-12 text-base font-medium"
                        onClick={() => setFinalizeOrgDialogOpen(true)}
                        disabled={finalizingOrg}
                        data-testid="button-finalize-checkout"
                      >
                        {finalizingOrg ? (
                          <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                        ) : (
                          <CreditCard className="mr-2 h-4 w-4" />
                        )}
                        Finalize & Checkout
                        <ArrowRight className="ml-2 h-4 w-4" />
                      </Button>
                      <p className="text-center text-xs text-muted-foreground">
                        No payment required &middot; Using organization credits
                      </p>
                    </>
                  ) : (
                    <>
                      {/* Non-org or no credits: Standard checkout */}
                      <Button 
                        className="w-full bg-[#C9A36A] hover:bg-[#C9A36A]/90 text-white rounded-lg h-12 text-base font-medium"
                        onClick={() => requireAuth(() => setLocation(`/packages/${id}`))}
                        data-testid="button-finalize-checkout"
                      >
                        <CreditCard className="mr-2 h-4 w-4" />
                        Finalize & Checkout
                        <ArrowRight className="ml-2 h-4 w-4" />
                      </Button>
                      <p className="text-center text-xs text-muted-foreground mt-2">
                        Starting at $20 &middot; Secure checkout with Apple Pay, Google Pay & card
                      </p>
                    </>
                  )}
                </CardContent>
              </Card>
            )}
            </div>

            {/* Collect Videos Section - Mobile only (under video preview) */}
            <div className="order-5 lg:hidden">
              <MediaCollector 
                projectId={project.id}
                projectToken={project.token}
                theme={theme}
                onUploadComplete={() => {
                  queryClient.invalidateQueries({ queryKey: ["/api/projects", id] });
                }}
                isAuthenticated={isAuthenticated}
                onAuthRequired={() => setShowSignupPrompt(true)}
                shareLink={shareLink}
                onShareLink={handleOpenInvite}
                submissions={project.submissions?.map((s: any) => ({ id: s.id, contributorName: s.contributorName, thumbnailUrl: s.thumbnailUrl })) || []}
              />
            </div>

            </motion.div>
        </div>
      </div>
      
      {/* Cover Photo Selection Dialog */}
      <CoverPhotoDialog
        open={coverPhotoDialogOpen}
        onOpenChange={setCoverPhotoDialogOpen}
        onSelectTemplate={async (imageUrl) => {
          setCardImage(imageUrl);
          try {
            await updateProject.mutateAsync({ coverImageUrl: imageUrl });
            toast({ title: "Cover photo saved!", description: "Your cover photo has been changed" });
          } catch (err) {
            console.error("[CoverPhoto] Failed to save cover image:", err);
            toast({ title: "Cover photo not saved", description: "The image is shown but couldn't be saved. Try again.", variant: "destructive" });
          }
        }}
        onUploadImage={() => cardImageInputRef.current?.click()}
        currentImage={cardImage}
        occasionType={project?.occasionType || null}
      />

      {/* Logo Resize Dialog */}
      {logoResizeFile && (
        <LogoResizeDialog
          open={logoResizeOpen}
          onOpenChange={(open) => {
            setLogoResizeOpen(open);
            if (!open) setLogoResizeFile(null);
          }}
          imageFile={logoResizeFile}
          onConfirm={handleLogoResizeConfirm}
          onSkip={async () => {
            if (!logoResizeFile) return;
            const reader = new FileReader();
            reader.onload = async (event) => {
              const dataUrl = event.target?.result as string;
              setCardImage(dataUrl);
              try {
                await updateProject.mutateAsync({ coverImageUrl: dataUrl });
                toast({ title: "Image saved!", description: "Your card image has been set" });
              } catch (err) {
                console.error("[CoverPhoto] Failed to save uploaded image:", err);
                toast({ title: "Image not saved", description: "Try again", variant: "destructive" });
              }
            };
            reader.readAsDataURL(logoResizeFile);
            setLogoResizeFile(null);
          }}
        />
      )}

      {/* Keepsake Card Order Dialog */}
      <Dialog open={cardOrderDialogOpen} onOpenChange={setCardOrderDialogOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <CreditCard className="w-5 h-5 text-[#C9A36A]" />
              Order Keepsake Card
            </DialogTitle>
            <DialogDescription>
              Enter shipping details for your physical video card
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="ship-name">Full Name</Label>
              <Input
                id="ship-name"
                value={cardOrderShipping.name}
                onChange={(e) => setCardOrderShipping({ ...cardOrderShipping, name: e.target.value })}
                placeholder="John Smith"
                data-testid="input-shipping-name"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="ship-address1">Address Line 1</Label>
              <Input
                id="ship-address1"
                value={cardOrderShipping.address1}
                onChange={(e) => setCardOrderShipping({ ...cardOrderShipping, address1: e.target.value })}
                placeholder="123 Main Street"
                data-testid="input-shipping-address1"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="ship-address2">Address Line 2 (Optional)</Label>
              <Input
                id="ship-address2"
                value={cardOrderShipping.address2}
                onChange={(e) => setCardOrderShipping({ ...cardOrderShipping, address2: e.target.value })}
                placeholder="Apt 4B"
                data-testid="input-shipping-address2"
              />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="ship-city">City</Label>
                <Input
                  id="ship-city"
                  value={cardOrderShipping.city}
                  onChange={(e) => setCardOrderShipping({ ...cardOrderShipping, city: e.target.value })}
                  placeholder="New York"
                  data-testid="input-shipping-city"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="ship-state">State</Label>
                <Input
                  id="ship-state"
                  value={cardOrderShipping.state}
                  onChange={(e) => setCardOrderShipping({ ...cardOrderShipping, state: e.target.value })}
                  placeholder="NY"
                  data-testid="input-shipping-state"
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="ship-zip">ZIP Code</Label>
                <Input
                  id="ship-zip"
                  value={cardOrderShipping.zip}
                  onChange={(e) => setCardOrderShipping({ ...cardOrderShipping, zip: e.target.value })}
                  placeholder="10001"
                  data-testid="input-shipping-zip"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="ship-country">Country</Label>
                <Input
                  id="ship-country"
                  value={cardOrderShipping.country}
                  onChange={(e) => setCardOrderShipping({ ...cardOrderShipping, country: e.target.value })}
                  placeholder="US"
                  data-testid="input-shipping-country"
                />
              </div>
            </div>
            <div className="pt-2 border-t">
              <div className="flex justify-between items-center">
                <span className="text-sm text-muted-foreground">Total</span>
                <span className="text-xl font-semibold text-[#C9A36A]">$100</span>
              </div>
              <p className="text-xs text-muted-foreground mt-1">Includes free shipping</p>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setCardOrderDialogOpen(false)}>
              Cancel
            </Button>
            <Button 
              className="bg-[#C9A36A] hover:bg-[#C9A36A]/90 text-white"
              disabled={cardOrderSubmitting || !cardOrderShipping.name || !cardOrderShipping.address1 || !cardOrderShipping.city || !cardOrderShipping.state || !cardOrderShipping.zip}
              onClick={() => {
                setCardOrderSubmitting(true);
                cardOrderCheckout.mutate(cardOrderShipping);
              }}
              data-testid="button-submit-card-order"
            >
              {cardOrderSubmitting ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Processing...
                </>
              ) : (
                <>
                  <CreditCard className="mr-2 h-4 w-4" />
                  Continue to Payment
                </>
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      
      {/* Recipient Address Dialog (for org admins) */}
      <Dialog open={recipientAddressOpen} onOpenChange={(open) => {
        if (open && project) {
          setRecipientAddress({
            street: project.recipientAddressStreet || "",
            city: project.recipientAddressCity || "",
            state: project.recipientAddressState || "",
            zip: project.recipientAddressZip || "",
            country: project.recipientAddressCountry || "US"
          });
        }
        setRecipientAddressOpen(open);
      }}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Recipient Shipping Address</DialogTitle>
            <DialogDescription>
              Enter the shipping address for {project?.recipientFullName}'s video gift
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="recipient-street">Street Address</Label>
              <Input
                id="recipient-street"
                value={recipientAddress.street}
                onChange={(e) => setRecipientAddress({ ...recipientAddress, street: e.target.value })}
                placeholder="123 Main Street"
                data-testid="input-recipient-street"
              />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="recipient-city">City</Label>
                <Input
                  id="recipient-city"
                  value={recipientAddress.city}
                  onChange={(e) => setRecipientAddress({ ...recipientAddress, city: e.target.value })}
                  placeholder="New York"
                  data-testid="input-recipient-city"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="recipient-state">State</Label>
                <Input
                  id="recipient-state"
                  value={recipientAddress.state}
                  onChange={(e) => setRecipientAddress({ ...recipientAddress, state: e.target.value })}
                  placeholder="NY"
                  data-testid="input-recipient-state"
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="recipient-zip">ZIP Code</Label>
                <Input
                  id="recipient-zip"
                  value={recipientAddress.zip}
                  onChange={(e) => setRecipientAddress({ ...recipientAddress, zip: e.target.value })}
                  placeholder="10001"
                  data-testid="input-recipient-zip"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="recipient-country">Country</Label>
                <Input
                  id="recipient-country"
                  value={recipientAddress.country}
                  onChange={(e) => setRecipientAddress({ ...recipientAddress, country: e.target.value })}
                  placeholder="US"
                  data-testid="input-recipient-country"
                />
              </div>
            </div>
          </div>
          <DialogFooter className="flex flex-col gap-2 sm:flex-col">
            <div className="flex gap-2 justify-center">
              <Button variant="outline" onClick={() => setRecipientAddressOpen(false)}>
                Cancel
              </Button>
              <Button 
                onClick={handleSaveRecipientAddress}
                disabled={savingAddress || !recipientAddress.street || !recipientAddress.city || !recipientAddress.state || !recipientAddress.zip}
                data-testid="button-save-recipient-address"
              >
                {savingAddress ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Saving...
                  </>
                ) : (
                  "Save Address"
                )}
              </Button>
            </div>
            <Button
              variant="ghost"
              className="w-full"
              onClick={() => setRecipientAddressOpen(false)}
              data-testid="button-skip-recipient-address"
            >
              I don't have the shipping address yet
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Finalize Org Project Confirmation Dialog (2-step: confirm → address) */}
      <Dialog open={finalizeOrgDialogOpen} onOpenChange={(open) => {
        if (!open && orgFinalizeStep === "address") {
          return;
        }
        setFinalizeOrgDialogOpen(open);
        if (!open) {
          setOrgFinalizeStep("confirm");
          setOrgFinalizeAddress({ street: "", city: "", state: "", zip: "", country: "US" });
        }
      }}>
        <DialogContent className="max-w-md">
          {orgFinalizeStep === "confirm" ? (
            <>
              <DialogHeader>
                <DialogTitle>Finalize Video Gift</DialogTitle>
                <DialogDescription>
                  Are you sure you want to finalize this video gift?
                </DialogDescription>
              </DialogHeader>
              <div className="py-4 space-y-4">
                <div className="p-4 bg-amber-50 dark:bg-amber-950 border border-amber-200 dark:border-amber-800 rounded-lg">
                  <p className="text-sm text-amber-800 dark:text-amber-200">
                    <strong>Important:</strong> Once finalized, no more video submissions can be added to this project. This action cannot be undone.
                  </p>
                </div>
                <div className="p-4 bg-muted/50 rounded-lg space-y-2">
                  <div className="flex justify-between text-sm">
                    <span className="text-muted-foreground">Package</span>
                    <span className="font-medium">Video Card</span>
                  </div>
                  <div className="flex justify-between text-sm">
                    <span className="text-muted-foreground">Credits to be charged</span>
                    <span className="font-medium">100 credits</span>
                  </div>
                  <div className="flex justify-between text-sm border-t pt-2 mt-2">
                    <span className="text-muted-foreground">Remaining after</span>
                    <span className="font-medium">{Math.max(0, remainingCardCredits - 100)} credits</span>
                  </div>
                </div>
              </div>
              <DialogFooter>
                <Button variant="outline" onClick={() => setFinalizeOrgDialogOpen(false)} data-testid="button-cancel-finalize-org">
                  Cancel
                </Button>
                <Button 
                  onClick={handleFinalizeOrgProject}
                  disabled={finalizingOrg}
                  data-testid="button-confirm-finalize-org"
                >
                  {finalizingOrg ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      Charging credits...
                    </>
                  ) : (
                    "Confirm & Finalize"
                  )}
                </Button>
              </DialogFooter>
            </>
          ) : (
            <>
              <DialogHeader>
                <DialogTitle>Shipping Address</DialogTitle>
                <DialogDescription>
                  Enter the shipping address for {project?.recipientFullName}'s video card
                </DialogDescription>
              </DialogHeader>
              <div className="space-y-4 py-4">
                <div className="p-3 bg-green-50 dark:bg-green-950 border border-green-200 dark:border-green-800 rounded-lg">
                  <p className="text-sm text-green-700 dark:text-green-300 flex items-center gap-2">
                    <Check className="w-4 h-4" />
                    100 credits charged successfully
                  </p>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="org-ship-street">Street Address</Label>
                  <Input
                    id="org-ship-street"
                    value={orgFinalizeAddress.street}
                    onChange={(e) => setOrgFinalizeAddress(a => ({ ...a, street: e.target.value }))}
                    placeholder="123 Main Street"
                    data-testid="input-org-ship-street"
                  />
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="org-ship-city">City</Label>
                    <Input
                      id="org-ship-city"
                      value={orgFinalizeAddress.city}
                      onChange={(e) => setOrgFinalizeAddress(a => ({ ...a, city: e.target.value }))}
                      placeholder="New York"
                      data-testid="input-org-ship-city"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="org-ship-state">State</Label>
                    <Input
                      id="org-ship-state"
                      value={orgFinalizeAddress.state}
                      onChange={(e) => setOrgFinalizeAddress(a => ({ ...a, state: e.target.value }))}
                      placeholder="NY"
                      data-testid="input-org-ship-state"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="org-ship-zip">ZIP Code</Label>
                    <Input
                      id="org-ship-zip"
                      value={orgFinalizeAddress.zip}
                      onChange={(e) => setOrgFinalizeAddress(a => ({ ...a, zip: e.target.value }))}
                      placeholder="10001"
                      data-testid="input-org-ship-zip"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="org-ship-country">Country</Label>
                    <Input
                      id="org-ship-country"
                      value={orgFinalizeAddress.country}
                      onChange={(e) => setOrgFinalizeAddress(a => ({ ...a, country: e.target.value }))}
                      placeholder="US"
                      data-testid="input-org-ship-country"
                    />
                  </div>
                </div>
              </div>
              <DialogFooter className="flex flex-col gap-2 sm:flex-col">
                <Button 
                  onClick={handleSaveOrgFinalizeAddress}
                  disabled={savingOrgAddress || !orgFinalizeAddress.street || !orgFinalizeAddress.city || !orgFinalizeAddress.state || !orgFinalizeAddress.zip}
                  data-testid="button-submit-org-address"
                >
                  {savingOrgAddress ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      Saving...
                    </>
                  ) : (
                    <>
                      <Check className="mr-2 h-4 w-4" />
                      Complete Order
                    </>
                  )}
                </Button>
                <Button
                  variant="ghost"
                  onClick={() => {
                    setFinalizeOrgDialogOpen(false);
                    setOrgFinalizeStep("confirm");
                    setOrgFinalizeAddress({ street: "", city: "", state: "", zip: "", country: "US" });
                    toast({
                      title: "Video finalized!",
                      description: "Your video compilation is being prepared. Redirecting..."
                    });
                    setTimeout(() => {
                      setLocation(`/checkout/success?project_id=${id}`);
                    }, 1000);
                  }}
                  disabled={savingOrgAddress}
                  data-testid="button-skip-shipping"
                >
                  I don't have the shipping address yet
                </Button>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>

      {/* Edit Recipient Dialog */}
      <Dialog open={editRecipientOpen} onOpenChange={setEditRecipientOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Edit Recipient Name</DialogTitle>
            <DialogDescription>Update who this video gift is for.</DialogDescription>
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
            <DialogDescription>Choose the type of celebration.</DialogDescription>
          </DialogHeader>
          <div className="py-4">
            <Label>What's the occasion?</Label>
            <Select 
              value={editOccasionValue} 
              onValueChange={(value) => {
                setEditOccasionValue(value);
                updateProject.mutate({ occasionType: value });
                const isAutoSelectableCover = !cardImage || isBundledCover(cardImage) || cardImage === organization?.defaultCoverImageUrl;
                if (isAutoSelectableCover) {
                  const matchingCover = getDefaultCoverForOccasion(value);
                  if (matchingCover) {
                    setCardImage(matchingCover);
                    coverImageLoaded.current = true;
                    updateProject.mutate({ coverImageUrl: matchingCover });
                  }
                }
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
            <DialogDescription>Pick when you need the final video ready.</DialogDescription>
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
      {/* Delete Clip Confirmation Dialog */}
      <Dialog open={!!deleteClipId} onOpenChange={(open) => !open && setDeleteClipId(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Delete this clip?</DialogTitle>
            <DialogDescription>This action cannot be undone.</DialogDescription>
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
      {/* Customize Prompts Dialog - Combined prompts & why message */}
      <Dialog open={editPromptsOpen} onOpenChange={setEditPromptsOpen}>
        <DialogContent className="sm:max-w-lg max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Customize Prompts</DialogTitle>
            <DialogDescription>Choose what contributors will be asked, and optionally update the message explaining why you're making this video.</DialogDescription>
          </DialogHeader>
          <div className="space-y-6 pt-2">
            <div className="space-y-3">
              <label className="text-sm font-medium">Prompt Questions</label>
              <p className="text-xs text-muted-foreground">Each contributor will choose one to answer</p>
              <div className="space-y-2 max-h-[30vh] overflow-y-auto">
                {PREDEFINED_PROMPTS.map((prompt) => (
                  <div 
                    key={prompt}
                    className={`flex items-center gap-2 p-3 rounded-lg border-2 cursor-pointer transition-all ${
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
                    <div className={`w-5 h-5 shrink-0 rounded border-2 flex items-center justify-center transition-colors ${
                      selectedPrompts.includes(prompt)
                        ? 'bg-[#C9A36A] border-[#C9A36A]' 
                        : 'border-[#C9A36A]'
                    }`}>
                      {selectedPrompts.includes(prompt) && <Check className="w-3 h-3 text-white" />}
                    </div>
                    <span className="text-sm">{personalizePrompt(prompt)}</span>
                  </div>
                ))}
                
                {selectedPrompts.filter(p => !PREDEFINED_PROMPTS.includes(p)).map((prompt) => (
                  <div 
                    key={prompt}
                    className="flex items-center gap-2 p-3 rounded-lg border-2 border-[#C9A36A] bg-[#C9A36A]/10"
                    data-testid={`prompt-option-custom-${prompt.replace(/\s+/g, '-').toLowerCase()}`}
                  >
                    <div className="w-5 h-5 shrink-0 rounded border-2 bg-[#C9A36A] border-[#C9A36A] flex items-center justify-center">
                      <Check className="w-3 h-3 text-white" />
                    </div>
                    <span className="text-sm flex-1">{personalizePrompt(prompt)}</span>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setSelectedPrompts(selectedPrompts.filter(p => p !== prompt));
                      }}
                      className="p-1 hover:bg-muted rounded"
                    >
                      <X className="w-4 h-4 text-muted-foreground" />
                    </button>
                  </div>
                ))}
              </div>

              <div className="flex gap-2">
                <Input
                  placeholder="Add your own prompt..."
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
                  size="icon"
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

              {selectedPrompts.length > 0 && (
                <p className="text-xs text-[#C9A36A] font-medium">
                  {selectedPrompts.length} prompt{selectedPrompts.length !== 1 ? 's' : ''} selected
                </p>
              )}
            </div>

            <div className="space-y-3">
              <label className="text-sm font-medium" htmlFor="why-message-dashboard">Why we're making this video</label>
              <p className="text-xs text-muted-foreground">This message will be shown to contributors so they understand the occasion</p>
              <Textarea
                id="why-message-dashboard"
                value={editMessageValue}
                onChange={(e) => setEditMessageValue(e.target.value)}
                placeholder={getDefaultWhyMessage(project?.recipientFullName || 'the recipient', project?.occasionType || 'special occasion')}
                className="resize-none text-sm"
                rows={3}
                data-testid="dialog-textarea-why-message"
              />
              <button
                type="button"
                className="text-xs text-[#C9A36A] hover:underline"
                onClick={() => {
                  const defaultMsg = getDefaultWhyMessage(project?.recipientFullName || 'the recipient', project?.occasionType || 'special occasion');
                  setEditMessageValue(defaultMsg);
                }}
                data-testid="button-use-default-message"
              >
                Use default message
              </button>
            </div>

            <Button 
              type="button"
              className="w-full bg-[#C9A36A] hover:bg-[#C9A36A]/90 text-white"
              onClick={async () => {
                try {
                  const promptQuestions = selectedPrompts.map((q, i) => ({
                    id: `prompt-${i}`,
                    question: q,
                    order: i + 1
                  }));
                  await apiRequest("PATCH", `/api/projects/${id}`, { promptQuestions, message: editMessageValue });
                  queryClient.invalidateQueries({ queryKey: ["/api/projects", id] });
                  setEditPromptsOpen(false);
                  toast({ title: "Changes saved!" });
                } catch (error) {
                  console.error("Failed to save:", error);
                  toast({ title: "Failed to save changes", variant: "destructive" });
                }
              }}
              data-testid="button-save-prompts"
            >
              Save Changes
            </Button>
          </div>
        </DialogContent>
      </Dialog>
      {/* Text Blast Dialog */}
      <Dialog open={textBlastOpen} onOpenChange={setTextBlastOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Text Blast</DialogTitle>
            <DialogDescription>Set up auto-invites and SMS notifications.</DialogDescription>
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
      {/* Invite Dialog - Enhanced with Link and Email tabs */}
      <Dialog open={inviteOpen} onOpenChange={setInviteOpen}>
        <DialogContent className="max-w-[95vw] sm:max-w-xl max-h-[85vh] overflow-y-auto p-4 sm:p-6">
          <DialogHeader className="pb-2">
            <DialogTitle className="text-lg">Share Your Project</DialogTitle>
            <DialogDescription className="text-sm">Invite friends and family to record a video message.</DialogDescription>
          </DialogHeader>
          <Tabs value={inviteTab} onValueChange={(v) => setInviteTab(v as "link" | "email")} className="w-full">
            <TabsList className="grid w-full grid-cols-2">
              <TabsTrigger value="link" data-testid="tab-invite-link" className="text-xs sm:text-sm px-2 sm:px-4">
                <Link2 className="w-4 h-4 mr-1 sm:mr-2 shrink-0" />
                <span>Share Link</span>
              </TabsTrigger>
              <TabsTrigger value="email" data-testid="tab-invite-email" className="text-xs sm:text-sm px-2 sm:px-4">
                <Mail className="w-4 h-4 mr-1 sm:mr-2 shrink-0" />
                <span>Email</span>
              </TabsTrigger>
            </TabsList>
            
            <TabsContent value="link" className="space-y-3 sm:space-y-4 mt-3 sm:mt-4">
              <div className="space-y-2">
                <Label htmlFor="invite-message" className="text-sm">Your Message</Label>
                <Textarea
                  id="invite-message"
                  value={inviteMessage}
                  onChange={(e) => setInviteMessage(e.target.value)}
                  className="min-h-[120px] sm:min-h-[160px] text-sm"
                  placeholder="Enter your invite message..."
                  data-testid="textarea-invite-message"
                />
                <p className="text-xs text-muted-foreground">Edit the message above, then share it</p>
              </div>
              <div className="flex items-center justify-center gap-5 pt-1">
                <button
                  onClick={() => {
                    const encoded = encodeURIComponent(inviteMessage);
                    window.open(`sms:?&body=${encoded}`, '_self');
                  }}
                  className="flex flex-col items-center gap-1.5"
                  data-testid="button-share-sms"
                >
                  <div className="w-12 h-12 rounded-full bg-[#34C759] flex items-center justify-center">
                    <MessageSquare className="w-5 h-5 text-white" />
                  </div>
                  <span className="text-[11px] text-muted-foreground">Text</span>
                </button>
                <button
                  onClick={() => {
                    const encoded = encodeURIComponent(inviteMessage);
                    window.open(`https://wa.me/?text=${encoded}`, '_blank');
                  }}
                  className="flex flex-col items-center gap-1.5"
                  data-testid="button-share-whatsapp"
                >
                  <div className="w-12 h-12 rounded-full bg-[#25D366] flex items-center justify-center">
                    <SiWhatsapp className="w-5 h-5 text-white" />
                  </div>
                  <span className="text-[11px] text-muted-foreground">WhatsApp</span>
                </button>
                <button
                  onClick={async () => {
                    await copyToClipboard(inviteMessage);
                    toast({ title: "Message copied!", description: "Paste it in your group chat" });
                  }}
                  className="flex flex-col items-center gap-1.5"
                  data-testid="button-copy-invite"
                >
                  <div className="w-12 h-12 rounded-full bg-muted flex items-center justify-center">
                    <Copy className="w-5 h-5 text-foreground" />
                  </div>
                  <span className="text-[11px] text-muted-foreground">Copy</span>
                </button>
                <button
                  onClick={async () => {
                    if (navigator.share) {
                      try {
                        await navigator.share({ text: inviteMessage });
                      } catch (err) {
                        await copyToClipboard(inviteMessage);
                        toast({ title: "Message copied!" });
                      }
                    } else {
                      await copyToClipboard(inviteMessage);
                      toast({ title: "Message copied!", description: "Paste it wherever you'd like to share" });
                    }
                  }}
                  className="flex flex-col items-center gap-1.5"
                  data-testid="button-share-more"
                >
                  <div className="w-12 h-12 rounded-full bg-muted flex items-center justify-center">
                    <Share2 className="w-5 h-5 text-foreground" />
                  </div>
                  <span className="text-[11px] text-muted-foreground">More</span>
                </button>
              </div>
            </TabsContent>
            
            <TabsContent value="email" className="space-y-3 sm:space-y-4 mt-3 sm:mt-4">
              <div className="space-y-2">
                <Label htmlFor="email-list" className="text-sm">Add Contributors (one email per line)</Label>
                <Textarea
                  id="email-list"
                  value={emailListInput}
                  onChange={(e) => setEmailListInput(e.target.value)}
                  className="min-h-[80px] sm:min-h-[100px] text-sm font-mono"
                  placeholder="john@example.com&#10;jane@example.com&#10;friend@example.com"
                  data-testid="textarea-email-list"
                />
                <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center gap-2">
                  <p className="text-xs text-muted-foreground">
                    {emailListInput.split(/[\n,;\s]+/).filter(e => e.trim() && e.includes('@') && e.includes('.')).length} valid email(s)
                  </p>
                  <Button
                    variant="outline"
                    size="sm"
                    className="w-full sm:w-auto"
                    onClick={() => {
                      const emails = emailListInput.split(/[\n,;\s]+/)
                        .map(e => e.trim().toLowerCase())
                        .filter(e => e && e.includes('@') && e.includes('.'))
                        .map(email => ({ email }));
                      if (emails.length > 0) {
                        addEmailInvites.mutate(emails);
                        setEmailListInput("");
                      }
                    }}
                    disabled={addEmailInvites.isPending || !emailListInput.trim()}
                    data-testid="button-add-emails"
                  >
                    {addEmailInvites.isPending ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Plus className="w-4 h-4 mr-2" />}
                    Add to List
                  </Button>
                </div>
              </div>
              
              {emailInvites.length > 0 && (
                <div className="space-y-2">
                  <Label className="text-sm">Contributors ({emailInvites.length})</Label>
                  <div className="max-h-[120px] sm:max-h-[140px] overflow-y-auto border rounded-md p-2 space-y-1">
                    {emailInvites.map((invite: any) => (
                      <div 
                        key={invite.id} 
                        className="flex items-center justify-between py-1.5 px-2 hover:bg-muted/50 rounded text-xs sm:text-sm gap-2"
                        data-testid={`email-invite-${invite.id}`}
                      >
                        <div className="flex items-center gap-1 sm:gap-2 flex-1 min-w-0">
                          <span className="truncate text-xs sm:text-sm">{invite.email}</span>
                          {invite.status === 'sent' && (
                            <Badge variant="outline" className="text-[10px] sm:text-xs shrink-0 px-1 sm:px-2">
                              <Check className="w-2.5 h-2.5 sm:w-3 sm:h-3 mr-0.5 sm:mr-1" />
                              <span className="hidden sm:inline">Sent</span>
                            </Badge>
                          )}
                          {invite.hasSubmitted && (
                            <Badge variant="default" className="text-[10px] sm:text-xs shrink-0 bg-green-600 px-1 sm:px-2">
                              <Video className="w-2.5 h-2.5 sm:w-3 sm:h-3 mr-0.5 sm:mr-1" />
                              <span className="hidden sm:inline">Submitted</span>
                            </Badge>
                          )}
                        </div>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-6 w-6 shrink-0"
                          onClick={() => deleteEmailInvite.mutate(invite.id)}
                          data-testid={`delete-invite-${invite.id}`}
                        >
                          <X className="w-3 h-3" />
                        </Button>
                      </div>
                    ))}
                  </div>
                  <div className="text-xs text-muted-foreground">
                    {emailInvites.filter((i: any) => i.status === 'pending' && !i.unsubscribed).length} pending, {' '}
                    {emailInvites.filter((i: any) => i.status === 'sent').length} sent, {' '}
                    {emailInvites.filter((i: any) => i.hasSubmitted).length} submitted
                  </div>
                </div>
              )}
              
              <div className="space-y-2 pt-2 border-t">
                <Label htmlFor="email-body" className="text-sm">Personalize Your Email (optional)</Label>
                <Textarea
                  id="email-body"
                  value={emailBody}
                  onChange={(e) => setEmailBody(e.target.value)}
                  className="min-h-[60px] sm:min-h-[80px] text-sm"
                  placeholder={`We're collecting video messages for ${project?.recipientFullName || 'someone special'}! Would you add yours?`}
                  data-testid="textarea-email-body"
                />
              </div>
              
              <div className="flex justify-end">
                <Button
                  className="w-full sm:w-auto"
                  onClick={() => {
                    setSendingEmails(true);
                    sendEmailInvites.mutate({ body: emailBody || undefined });
                  }}
                  disabled={sendingEmails || sendEmailInvites.isPending || emailInvites.filter((i: any) => i.status === 'pending' && !i.unsubscribed).length === 0}
                  data-testid="button-send-emails"
                >
                  {(sendingEmails || sendEmailInvites.isPending) ? (
                    <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  ) : (
                    <Send className="w-4 h-4 mr-2" />
                  )}
                  Send {emailInvites.filter((i: any) => i.status === 'pending' && !i.unsubscribed).length} Invite{emailInvites.filter((i: any) => i.status === 'pending' && !i.unsubscribed).length !== 1 ? 's' : ''}
                </Button>
              </div>

              <div className="space-y-2 sm:space-y-3 pt-3 sm:pt-4 border-t">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Bell className="w-4 h-4 text-muted-foreground shrink-0" />
                    <Label className="font-medium text-sm">Auto Reminders</Label>
                  </div>
                  <Switch
                    checked={emailSettings?.reminderEnabled ?? true}
                    onCheckedChange={(checked) => updateEmailSettings.mutate({ reminderEnabled: checked })}
                    data-testid="switch-reminders-master"
                  />
                </div>
                
                {(emailSettings?.reminderEnabled ?? true) && (
                  <div className="ml-0 sm:ml-6 space-y-1.5 sm:space-y-2 text-xs sm:text-sm">
                    <p className="text-xs text-muted-foreground mb-2 sm:mb-3">
                      Reminders include a link, deadline, and who has submitted.
                    </p>
                    
                    <div className="flex items-center justify-between py-1 gap-2">
                      <span className="text-xs sm:text-sm">72h before deadline</span>
                      <Switch
                        checked={emailSettings?.reminder72hEnabled ?? true}
                        onCheckedChange={(checked) => updateEmailSettings.mutate({ reminder72hEnabled: checked })}
                        data-testid="switch-reminder-72h"
                      />
                    </div>
                    
                    <div className="flex items-center justify-between py-1 gap-2">
                      <span className="text-xs sm:text-sm">48h before deadline</span>
                      <Switch
                        checked={emailSettings?.reminder48hEnabled ?? true}
                        onCheckedChange={(checked) => updateEmailSettings.mutate({ reminder48hEnabled: checked })}
                        data-testid="switch-reminder-48h"
                      />
                    </div>
                    
                    <div className="flex items-center justify-between py-1 gap-2">
                      <span className="text-xs sm:text-sm">24h before deadline</span>
                      <Switch
                        checked={emailSettings?.reminder24hEnabled ?? true}
                        onCheckedChange={(checked) => updateEmailSettings.mutate({ reminder24hEnabled: checked })}
                        data-testid="switch-reminder-24h"
                      />
                    </div>
                    
                    <div className="flex items-center justify-between py-1 gap-2">
                      <span className="text-xs sm:text-sm">3h before deadline</span>
                      <Switch
                        checked={emailSettings?.reminder3hEnabled ?? true}
                        onCheckedChange={(checked) => updateEmailSettings.mutate({ reminder3hEnabled: checked })}
                        data-testid="switch-reminder-3h"
                      />
                    </div>
                    
                    <div className="flex items-center justify-between py-1 gap-2">
                      <span className="text-xs sm:text-sm">On new submission</span>
                      <Switch
                        checked={emailSettings?.reminderOnSubmissionEnabled ?? true}
                        onCheckedChange={(checked) => updateEmailSettings.mutate({ reminderOnSubmissionEnabled: checked })}
                        data-testid="switch-reminder-on-submission"
                      />
                    </div>
                  </div>
                )}
              </div>
            </TabsContent>
          </Tabs>
          <DialogFooter className="mt-2 sm:mt-3">
            <Button variant="outline" onClick={() => setInviteOpen(false)} className="w-full sm:w-auto">
              Close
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
          setAuthEmail("");
          setAuthPassword("");
          setAuthUsePassword(true);
          setAuthShowPassword(false);
          setAuthCode("");
          setAuthError("");
        }
      }}>
        <DialogContent className="sm:max-w-[400px]">
          {authStep === "info" ? (
            <div className="space-y-6">
              <div className="text-center space-y-2">
                <div className="w-12 h-12 mx-auto rounded-full bg-[#C9A36A]/10 flex items-center justify-center">
                  <User className="w-6 h-6 text-[#C9A36A]" />
                </div>
                <DialogHeader className="space-y-1">
                  <DialogTitle className="text-center text-xl">Claim Your Project</DialogTitle>
                  <DialogDescription className="text-center">
                    Create a free account to save your project, track who's contributed, and download the final video.
                  </DialogDescription>
                </DialogHeader>
              </div>
              
              <div className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="auth-name">Name</Label>
                  <Input
                    id="auth-name"
                    placeholder="Your name"
                    value={authName}
                    onChange={(e) => setAuthName(e.target.value)}
                    data-testid="input-auth-name"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="auth-email">Email</Label>
                  <Input
                    id="auth-email"
                    type="email"
                    placeholder="you@example.com"
                    value={authEmail}
                    onChange={(e) => setAuthEmail(e.target.value)}
                    data-testid="input-auth-email"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="auth-password">Password</Label>
                  <div className="relative">
                    <Input
                      id="auth-password"
                      type={authShowPassword ? "text" : "password"}
                      placeholder="At least 6 characters"
                      value={authPassword}
                      onChange={(e) => setAuthPassword(e.target.value)}
                      className="pr-10"
                      data-testid="input-auth-password"
                    />
                    <button
                      type="button"
                      onClick={() => setAuthShowPassword(!authShowPassword)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                      data-testid="button-auth-toggle-password"
                    >
                      {authShowPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>
              </div>
              
              {authError && (
                <p className="text-destructive text-sm text-center">{authError}</p>
              )}
              
              <Button
                className="w-full"
                  disabled={authSubmitting || !authName.trim() || !authEmail.trim() || authPassword.length < 6}
                  onClick={async () => {
                    setAuthSubmitting(true);
                    setAuthError("");
                    try {
                      // Try email signup - will send verification code
                      const response = await fetch("/api/auth/email-signup", {
                        method: "POST",
                        headers: { "Content-Type": "application/json" },
                        body: JSON.stringify({ 
                          name: authName.trim(), 
                          email: authEmail.trim().toLowerCase(),
                          password: authPassword
                        }),
                      });
                      
                      const data = await response.json();
                      
                      if (!response.ok) {
                        // If user exists, try login instead
                        if (data.message?.includes("already exists") || data.message?.includes("already registered")) {
                          const loginResponse = await fetch("/api/auth/email-login", {
                            method: "POST",
                            headers: { "Content-Type": "application/json" },
                            body: JSON.stringify({ 
                              email: authEmail.trim().toLowerCase(),
                              password: authPassword
                            }),
                          });
                          const loginData = await loginResponse.json();
                          if (!loginResponse.ok) {
                            throw new Error(loginData.message || "Failed to log in");
                          }
                          // Login success
                          queryClient.invalidateQueries({ queryKey: ["/api/auth/me"] });
                          setShowSignupPrompt(false);
                          toast({ title: "Welcome back!", description: "You're now logged in" });
                          return;
                        } else {
                          throw new Error(data.message || "Failed to create account");
                        }
                      }
                      
                      // Always require email verification
                      if (data.requiresEmailVerification || data.success) {
                        setAuthStep("verify");
                        toast({ title: "Check your email", description: "We sent you a verification link" });
                      }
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
          ) : authStep === "verify" ? (
            <div className="space-y-6">
              <div className="text-center space-y-2">
                <div className="w-12 h-12 mx-auto rounded-full bg-[#C9A36A]/10 flex items-center justify-center">
                  <Mail className="w-6 h-6 text-[#C9A36A]" />
                </div>
                <DialogHeader className="space-y-1">
                  <DialogTitle className="text-center text-xl">Check your email</DialogTitle>
                  <DialogDescription className="text-center">
                    We sent a verification link to<br />
                    <span className="font-medium text-foreground">{authEmail}</span>
                  </DialogDescription>
                </DialogHeader>
              </div>
              
              {authError && (
                <p className="text-destructive text-sm text-center">{authError}</p>
              )}
              
              <div className="space-y-3">
                <Button
                  variant="outline"
                  className="w-full"
                  disabled={authSubmitting}
                  onClick={async () => {
                    setAuthSubmitting(true);
                    setAuthError("");
                    try {
                      const response = await fetch("/api/auth/email-signup/resend", {
                        method: "POST",
                        headers: { "Content-Type": "application/json" },
                        body: JSON.stringify({ email: authEmail.trim().toLowerCase() }),
                      });
                      const data = await response.json();
                      if (!response.ok) {
                        throw new Error(data.message || "Failed to resend email");
                      }
                      toast({ title: "Email sent!", description: "Check your inbox for the verification link" });
                    } catch (err: any) {
                      setAuthError(err.message || "Failed to resend email");
                    } finally {
                      setAuthSubmitting(false);
                    }
                  }}
                  data-testid="button-resend-email"
                >
                  {authSubmitting ? (
                    <>
                      <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                      Sending...
                    </>
                  ) : (
                    "Resend verification email"
                  )}
                </Button>
                <Button
                  variant="ghost"
                  className="w-full text-muted-foreground"
                  onClick={() => {
                    setAuthStep("info");
                    setAuthError("");
                  }}
                  data-testid="button-auth-back"
                >
                  Use a different email
                </Button>
              </div>
              
              <p className="text-xs text-muted-foreground text-center">
                Didn't receive it? Check your spam folder.
              </p>
            </div>
          ) : null}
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
            <DialogDescription>Preview the music-synced Valentine template.</DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="aspect-[9/16] bg-black rounded-lg overflow-hidden">
              <video 
                controls 
                autoPlay 
                loop
                muted
                playsInline
                className="w-full h-full object-contain"
                data-testid="video-valentine-preview"
                poster={valentinePreviewVideo?.startsWith('/objects/') || valentinePreviewVideo?.startsWith('/public-objects/') ? `/api/video-poster${valentinePreviewVideo}` : undefined}
              >
                <source src={valentinePreviewVideo} type="video/mp4" />
              </video>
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
            <DialogDescription>Add video clips for your Valentine compilation.</DialogDescription>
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
              ((() => {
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
              })())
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
                      
                      // Upload each video to cloud storage
                      for (let i = 0; i < valentineVideos.length; i++) {
                        const video = valentineVideos[i];
                        
                        // Step 1: Get presigned URL for cloud upload
                        const urlResponse = await fetch(`/api/projects/${id}/request-upload-url`, {
                          method: "POST",
                          headers: { "Content-Type": "application/json" },
                          body: JSON.stringify({
                            name: video.name,
                            size: video.size,
                            contentType: video.type || "video/mp4",
                          }),
                        });
                        
                        if (!urlResponse.ok) {
                          throw new Error(`Failed to get upload URL for clip ${i + 1}`);
                        }
                        
                        const { uploadURL, objectPath } = await urlResponse.json();
                        
                        // Step 2: Upload directly to cloud storage
                        const uploadResponse = await fetch(uploadURL, {
                          method: "PUT",
                          body: video,
                          headers: { "Content-Type": video.type || "video/mp4" },
                        });
                        
                        if (!uploadResponse.ok) {
                          throw new Error(`Upload failed for clip ${i + 1}`);
                        }
                        
                        // Step 3: Create submission with cloud object path
                        const contributorKey = batchKey || crypto.randomUUID();
                        const response = await apiRequest("POST", `/api/projects/${id}/submissions`, {
                          contributorName: `Valentine Clip ${i + 1}`,
                          videoPath: objectPath,
                          videoUrl: objectPath,
                          manualContributorKey: contributorKey,
                        });
                        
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
            <DialogDescription>Choose a 1-second highlight from this clip.</DialogDescription>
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
