import { useState, useMemo, useEffect, useRef } from "react";
import { Link } from "wouter";
import { useQuery, useMutation } from "@tanstack/react-query";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { Progress } from "@/components/ui/progress";
import { useToast } from "@/hooks/use-toast";
import { 
  LayoutDashboard, Video, Users, Clock, Database, Eye, Plus, Play, Upload,
  ArrowRight, CheckCircle, AlertCircle, Megaphone, Pencil, ExternalLink, Filter, Trash2,
  Download, ShoppingCart, DollarSign, Package, ArrowUpDown, ChevronUp, ChevronDown, Lock, Loader2,
  BarChart3, TrendingUp, Calendar
} from "lucide-react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { format, subDays, subMonths, subYears, isAfter, parseISO, startOfDay, endOfDay } from "date-fns";
import type { Campaign, ReactionVideo, DefaultCoverPhoto } from "@shared/schema";

type TimeRange = "1d" | "1w" | "1m" | "1y" | "lifetime" | "custom";

interface AnalyticsMetrics {
  pageViews: number;
  uniqueVisitors: number;
  projectsCreated: number;
  projectsPaid: number;
  revenue: number;
  avgOrderValue: number;
}

interface ProjectWithOwner {
  id: string;
  recipientFullName: string;
  occasionType: string;
  status: string;
  createdAt: string;
  deliveryDeadline: string | null;
  owner?: { email: string } | null;
}

interface OrderData {
  id: string;
  orderNumber: string;
  createdAt: string;
  recipientFullName: string;
  occasionType: string;
  status: string;
  paymentStatus: string;
  packageTier: string | null;
  paidAt: string | null;
  deliveryDeadline: string | null;
  submissionCount: number;
  ownerEmail: string | null;
  ownerName: string | null;
  organizationId: string | null;
  compiledVideoUrl: string | null;
}

type SortField = "createdAt" | "recipientFullName" | "paymentStatus" | "status" | "ownerEmail";
type SortDirection = "asc" | "desc";

const OCCASION_OPTIONS = [
  { value: "Birthday", label: "Birthday" },
  { value: "Valentines", label: "Valentine's Day" },
  { value: "Wedding", label: "Wedding" },
  { value: "Engagement", label: "Engagement" },
  { value: "Retirement", label: "Retirement" },
  { value: "Anniversary", label: "Anniversary" },
  { value: "Graduation", label: "Graduation" },
  { value: "Baby Shower", label: "Baby Shower" },
  { value: "Farewell", label: "Farewell" },
  { value: "Get Well Soon", label: "Get Well Soon" },
  { value: "Thank You", label: "Thank You" },
  { value: "Special Occasion", label: "Special Occasion" },
  { value: "Other", label: "Other" },
];

interface DatabaseStats {
  database: { pretty_size: string; total_size: string };
  tables: Array<{ tablename: string; pretty_size: string; total_size: string }>;
  rowCounts: { profiles: number; projects: number; submissions: number; verification_codes: number };
  limit: string;
}

export default function AdminDashboard() {
  const { toast } = useToast();
  
  // Admin password protection
  const [adminPassword, setAdminPassword] = useState("");
  const [isVerifying, setIsVerifying] = useState(false);
  const [passwordError, setPasswordError] = useState("");
  
  const { data: accessData, isLoading: checkingAccess } = useQuery<{ verified: boolean }>({
    queryKey: ["/api/admin/check-access"],
  });
  
  const verifyPassword = async () => {
    setIsVerifying(true);
    setPasswordError("");
    try {
      const response = await fetch("/api/admin/verify-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ password: adminPassword }),
      });
      
      if (response.ok) {
        queryClient.invalidateQueries({ queryKey: ["/api/admin/check-access"] });
        toast({ title: "Access granted" });
      } else {
        setPasswordError("Invalid password");
      }
    } catch (error) {
      setPasswordError("Verification failed");
    } finally {
      setIsVerifying(false);
    }
  };
  
  const [editingCampaign, setEditingCampaign] = useState<Campaign | null>(null);
  const [creatingCampaign, setCreatingCampaign] = useState(false);
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [dateFilter, setDateFilter] = useState<string>("all");
  const [editForm, setEditForm] = useState({
    title: "",
    subtitle: "",
    description: "",
    ctaText: "",
    occasionType: "",
    heroImageUrl: "",
    isActive: true,
  });
  const [newCampaignForm, setNewCampaignForm] = useState({
    slug: "",
    title: "",
    subtitle: "",
    description: "",
    ctaText: "Start Your Project",
    occasionType: "Birthday",
    heroImageUrl: "",
    isActive: true,
  });
  const [creatingReactionVideo, setCreatingReactionVideo] = useState(false);
  const [newReactionVideoForm, setNewReactionVideoForm] = useState({
    thumbnailUrl: "",
    videoUrl: "",
    occasionType: "birthday",
    label: "",
    displayOrder: 0,
    isActive: true,
  });
  const [thumbnailFile, setThumbnailFile] = useState<File | null>(null);
  const [videoFile, setVideoFile] = useState<File | null>(null);
  const [uploadProgress, setUploadProgress] = useState<string | null>(null);
  const thumbnailInputRef = useRef<HTMLInputElement>(null);
  const videoInputRef = useRef<HTMLInputElement>(null);
  
  const [addingCoverPhoto, setAddingCoverPhoto] = useState(false);
  const [coverPhotoForm, setCoverPhotoForm] = useState({ occasionType: "Birthday", imageUrl: "" });
  const [coverPhotoFile, setCoverPhotoFile] = useState<File | null>(null);
  const coverPhotoInputRef = useRef<HTMLInputElement>(null);

  // Orders tab state
  const [ordersPaymentFilter, setOrdersPaymentFilter] = useState<string>("all");
  const [ordersSortField, setOrdersSortField] = useState<SortField>("createdAt");
  const [ordersSortDirection, setOrdersSortDirection] = useState<SortDirection>("desc");

  // Analytics tab state
  const [activeTab, setActiveTab] = useState<string>("overview");
  const [analyticsTimeRange, setAnalyticsTimeRange] = useState<TimeRange>("1m");
  const [customDateStart, setCustomDateStart] = useState<string>("");
  const [customDateEnd, setCustomDateEnd] = useState<string>("");
  
  const getDateRangeForTimeRange = (range: TimeRange): { start: Date; end: Date } | null => {
    const now = new Date();
    const end = endOfDay(now);
    
    switch (range) {
      case "1d":
        return { start: startOfDay(subDays(now, 1)), end };
      case "1w":
        return { start: startOfDay(subDays(now, 7)), end };
      case "1m":
        return { start: startOfDay(subMonths(now, 1)), end };
      case "1y":
        return { start: startOfDay(subYears(now, 1)), end };
      case "lifetime":
        return null; // No date filter
      case "custom":
        if (customDateStart && customDateEnd) {
          return { 
            start: startOfDay(new Date(customDateStart)), 
            end: endOfDay(new Date(customDateEnd)) 
          };
        }
        return null;
      default:
        return null;
    }
  };
  
  const analyticsDateRange = getDateRangeForTimeRange(analyticsTimeRange);
  
  const { data: analyticsData, isLoading: analyticsLoading } = useQuery<{ metrics: AnalyticsMetrics }>({
    queryKey: ["/api/admin/analytics", analyticsDateRange?.start?.toISOString(), analyticsDateRange?.end?.toISOString()],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (analyticsDateRange) {
        params.set("startDate", analyticsDateRange.start.toISOString());
        params.set("endDate", analyticsDateRange.end.toISOString());
      }
      const response = await fetch(`/api/admin/analytics?${params.toString()}`, {
        credentials: "include",
      });
      if (!response.ok) throw new Error("Failed to fetch analytics");
      return response.json();
    },
    enabled: activeTab === "analytics",
  });

  const uploadFile = async (file: File, fileType: "thumbnail" | "video"): Promise<string> => {
    const response = await fetch("/api/admin/reaction-videos/request-upload-url", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify({
        name: file.name,
        size: file.size,
        contentType: file.type,
        fileType,
      }),
    });
    
    if (!response.ok) {
      throw new Error("Failed to get upload URL");
    }
    
    const { uploadURL, objectPath } = await response.json();
    
    const uploadResponse = await fetch(uploadURL, {
      method: "PUT",
      body: file,
      headers: { "Content-Type": file.type },
    });
    
    if (!uploadResponse.ok) {
      throw new Error("Failed to upload file");
    }
    
    return objectPath;
  };

  const uploadPublicFile = async (file: File): Promise<string> => {
    const response = await fetch("/api/admin/default-cover-photos/request-upload-url", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify({
        name: file.name,
        size: file.size,
        contentType: file.type,
      }),
    });
    
    if (!response.ok) {
      throw new Error("Failed to get upload URL");
    }
    
    const { uploadURL, objectPath } = await response.json();
    
    const uploadResponse = await fetch(uploadURL, {
      method: "PUT",
      body: file,
      headers: { "Content-Type": file.type },
    });
    
    if (!uploadResponse.ok) {
      throw new Error("Failed to upload file");
    }
    
    return objectPath;
  };

  const { data: projects, isLoading } = useQuery<ProjectWithOwner[]>({
    queryKey: ["/api/admin/projects"],
  });

  const { data: orders, isLoading: ordersLoading } = useQuery<OrderData[]>({
    queryKey: ["/api/admin/orders"],
    queryFn: async () => {
      const response = await fetch("/api/admin/orders", { credentials: "include" });
      if (!response.ok) throw new Error("Failed to fetch orders");
      return response.json();
    },
  });

  const { data: reactionVideos, isLoading: reactionVideosLoading } = useQuery<ReactionVideo[]>({
    queryKey: ["/api/admin/reaction-videos"],
    queryFn: async () => {
      const response = await fetch("/api/admin/reaction-videos");
      if (!response.ok) throw new Error("Failed to fetch reaction videos");
      return response.json();
    },
  });

  const createReactionVideoMutation = useMutation({
    mutationFn: async (data: typeof newReactionVideoForm) => {
      return apiRequest("POST", "/api/admin/reaction-videos", data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/reaction-videos"] });
      queryClient.invalidateQueries({ queryKey: ["/api/reaction-videos"] });
      setCreatingReactionVideo(false);
      setNewReactionVideoForm({
        thumbnailUrl: "",
        videoUrl: "",
        occasionType: "birthday",
        label: "",
        displayOrder: 0,
        isActive: true,
      });
      toast({ title: "Video added", description: "Customer reaction video has been added." });
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to add reaction video.", variant: "destructive" });
    },
  });

  const deleteReactionVideoMutation = useMutation({
    mutationFn: async (id: string) => {
      return apiRequest("DELETE", `/api/admin/reaction-videos/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/reaction-videos"] });
      queryClient.invalidateQueries({ queryKey: ["/api/reaction-videos"] });
      toast({ title: "Video removed", description: "Reaction video has been deleted." });
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to delete reaction video.", variant: "destructive" });
    },
  });

  const { data: coverPhotos, isLoading: coverPhotosLoading } = useQuery<DefaultCoverPhoto[]>({
    queryKey: ["/api/admin/default-cover-photos"],
    queryFn: async () => {
      const response = await fetch("/api/admin/default-cover-photos", { credentials: "include" });
      if (!response.ok) throw new Error("Failed to fetch cover photos");
      return response.json();
    },
  });

  const saveCoverPhotoMutation = useMutation({
    mutationFn: async (data: { occasionType: string; imageUrl: string }) => {
      return apiRequest("POST", "/api/admin/default-cover-photos", data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/default-cover-photos"] });
      setAddingCoverPhoto(false);
      setCoverPhotoForm({ occasionType: "Birthday", imageUrl: "" });
      setCoverPhotoFile(null);
      toast({ title: "Cover photo saved", description: "Default cover photo has been updated." });
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to save cover photo.", variant: "destructive" });
    },
  });

  const deleteCoverPhotoMutation = useMutation({
    mutationFn: async (id: string) => {
      return apiRequest("DELETE", `/api/admin/default-cover-photos/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/default-cover-photos"] });
      toast({ title: "Cover photo removed", description: "Default cover photo has been deleted." });
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to delete cover photo.", variant: "destructive" });
    },
  });

  const { data: dbStats } = useQuery<DatabaseStats>({
    queryKey: ["/api/admin/database-stats"],
    queryFn: async () => {
      const response = await fetch("/api/admin/database-stats");
      if (!response.ok) throw new Error("Failed to fetch database stats");
      return response.json();
    },
    refetchInterval: 60000,
  });

  const { data: campaigns, isLoading: campaignsLoading } = useQuery<Campaign[]>({
    queryKey: ["/api/campaigns"],
    queryFn: async () => {
      const response = await fetch("/api/campaigns");
      if (!response.ok) throw new Error("Failed to fetch campaigns");
      return response.json();
    },
  });

  const updateCampaignMutation = useMutation({
    mutationFn: async ({ slug, data }: { slug: string; data: typeof editForm }) => {
      return apiRequest("PATCH", `/api/campaigns/${slug}`, data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/campaigns"] });
      setEditingCampaign(null);
      toast({ title: "Campaign updated", description: "Your changes have been saved." });
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to update campaign.", variant: "destructive" });
    },
  });

  const createCampaignMutation = useMutation({
    mutationFn: async (data: typeof newCampaignForm) => {
      return apiRequest("POST", "/api/campaigns", data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/campaigns"] });
      setCreatingCampaign(false);
      setNewCampaignForm({
        slug: "",
        title: "",
        subtitle: "",
        description: "",
        ctaText: "Start Your Project",
        occasionType: "Birthday",
        heroImageUrl: "",
        isActive: true,
      });
      toast({ title: "Campaign created", description: "Your new campaign is ready." });
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to create campaign. The slug may already exist.", variant: "destructive" });
    },
  });

  const openEditModal = (campaign: Campaign) => {
    setEditForm({
      title: campaign.title,
      subtitle: campaign.subtitle || "",
      description: campaign.description || "",
      ctaText: campaign.ctaText || "Start Your Project",
      occasionType: campaign.occasionType || "",
      heroImageUrl: campaign.heroImageUrl || "",
      isActive: campaign.isActive ?? true,
    });
    setEditingCampaign(campaign);
  };

  const handleSaveCampaign = () => {
    if (!editingCampaign) return;
    if (!editForm.title.trim()) {
      toast({ title: "Title required", description: "Please enter a campaign title.", variant: "destructive" });
      return;
    }
    updateCampaignMutation.mutate({ slug: editingCampaign.slug, data: editForm });
  };

  const handleCreateCampaign = () => {
    if (!newCampaignForm.slug.trim()) {
      toast({ title: "Slug required", description: "Please enter a URL slug for the campaign.", variant: "destructive" });
      return;
    }
    if (!newCampaignForm.title.trim()) {
      toast({ title: "Title required", description: "Please enter a campaign title.", variant: "destructive" });
      return;
    }
    const slug = newCampaignForm.slug.toLowerCase().replace(/[^a-z0-9-]/g, "-");
    createCampaignMutation.mutate({ ...newCampaignForm, slug });
  };

  const dbUsagePercent = useMemo(() => {
    if (!dbStats?.database?.total_size) return 0;
    const sizeBytes = parseInt(dbStats.database.total_size);
    const limitBytes = 10 * 1024 * 1024 * 1024;
    return Math.min((sizeBytes / limitBytes) * 100, 100);
  }, [dbStats]);

  const totalCampaignViews = useMemo(() => {
    return campaigns?.reduce((sum, c) => sum + (c.viewCount || 0), 0) || 0;
  }, [campaigns]);

  const filteredProjects = useMemo(() => {
    let result = projects || [];
    if (statusFilter !== "all") {
      result = result.filter((p) => p.status === statusFilter);
    }
    if (dateFilter !== "all") {
      const now = new Date();
      const cutoff = dateFilter === "7days" ? subDays(now, 7) :
                     dateFilter === "30days" ? subDays(now, 30) :
                     dateFilter === "90days" ? subDays(now, 90) : null;
      if (cutoff) {
        result = result.filter((p) => isAfter(parseISO(p.createdAt), cutoff));
      }
    }
    return result;
  }, [projects, statusFilter, dateFilter]);

  const statusColors: Record<string, string> = {
    collecting: "bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-300",
    ready_to_finalize: "bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-300",
    compiling: "bg-purple-100 text-purple-800 dark:bg-purple-900/30 dark:text-purple-300",
    review_sent: "bg-orange-100 text-orange-800 dark:bg-orange-900/30 dark:text-orange-300",
    approved: "bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-300",
    shipped: "bg-teal-100 text-teal-800 dark:bg-teal-900/30 dark:text-teal-300",
    completed: "bg-gray-100 text-gray-800 dark:bg-gray-800/30 dark:text-gray-300",
  };

  const projectList = projects || [];
  const stats = {
    total: projectList.length,
    collecting: projectList.filter((p) => p.status === "collecting").length,
    needsAction: projectList.filter((p) => 
      ["ready_to_finalize", "approved"].includes(p.status)
    ).length,
  };

  // Orders filtering and sorting
  const filteredOrders = useMemo(() => {
    let result = orders || [];
    
    // Filter by payment status or status
    if (ordersPaymentFilter === "status_completed") {
      result = result.filter((o) => o.status === "completed");
    } else if (ordersPaymentFilter !== "all") {
      result = result.filter((o) => o.paymentStatus === ordersPaymentFilter);
    }
    
    // Sort
    result = [...result].sort((a, b) => {
      let aVal: string | number = "";
      let bVal: string | number = "";
      
      switch (ordersSortField) {
        case "createdAt":
          aVal = new Date(a.createdAt).getTime();
          bVal = new Date(b.createdAt).getTime();
          break;
        case "recipientFullName":
          aVal = a.recipientFullName.toLowerCase();
          bVal = b.recipientFullName.toLowerCase();
          break;
        case "paymentStatus":
          aVal = a.paymentStatus;
          bVal = b.paymentStatus;
          break;
        case "status":
          aVal = a.status;
          bVal = b.status;
          break;
        case "ownerEmail":
          aVal = (a.ownerEmail || "").toLowerCase();
          bVal = (b.ownerEmail || "").toLowerCase();
          break;
      }
      
      if (aVal < bVal) return ordersSortDirection === "asc" ? -1 : 1;
      if (aVal > bVal) return ordersSortDirection === "asc" ? 1 : -1;
      return 0;
    });
    
    return result;
  }, [orders, ordersPaymentFilter, ordersSortField, ordersSortDirection]);

  const orderStats = useMemo(() => {
    const all = orders || [];
    return {
      total: all.length,
      unpaid: all.filter((o) => o.paymentStatus === "pending").length,
      paid: all.filter((o) => o.paymentStatus === "paid").length,
      completed: all.filter((o) => o.status === "completed").length,
    };
  }, [orders]);

  const handleSortOrders = (field: SortField) => {
    if (ordersSortField === field) {
      setOrdersSortDirection(ordersSortDirection === "asc" ? "desc" : "asc");
    } else {
      setOrdersSortField(field);
      setOrdersSortDirection("desc");
    }
  };

  const exportOrdersToCSV = () => {
    const headers = ["Order #", "Date", "Recipient", "Customer Email", "Occasion", "Videos", "Package", "Payment Status", "Project Status"];
    const rows = filteredOrders.map((o) => [
      o.orderNumber,
      format(new Date(o.createdAt), "MMM d, yyyy h:mm a"),
      o.recipientFullName,
      o.ownerEmail || "Guest",
      o.occasionType,
      o.submissionCount.toString(),
      o.packageTier || "None",
      o.paymentStatus,
      o.status,
    ]);
    
    const csvContent = [headers, ...rows]
      .map((row) => row.map((cell) => `"${cell.replace(/"/g, '""')}"`).join(","))
      .join("\n");
    
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = `orders_${format(new Date(), "yyyy-MM-dd")}.csv`;
    link.click();
    URL.revokeObjectURL(link.href);
    
    toast({ title: "Exported", description: `${filteredOrders.length} orders exported to CSV` });
  };

  const SortIcon = ({ field }: { field: SortField }) => {
    if (ordersSortField !== field) return <ArrowUpDown className="h-3.5 w-3.5 ml-1 opacity-50" />;
    return ordersSortDirection === "asc" 
      ? <ChevronUp className="h-3.5 w-3.5 ml-1" />
      : <ChevronDown className="h-3.5 w-3.5 ml-1" />;
  };

  const paymentStatusColors: Record<string, string> = {
    pending: "bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-300",
    paid: "bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-300",
    failed: "bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-300",
    refunded: "bg-gray-100 text-gray-800 dark:bg-gray-800/30 dark:text-gray-300",
  };

  // Show password gate if not verified
  if (checkingAccess) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  }
  
  if (!accessData?.verified) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center p-4">
        <Card className="w-full max-w-md">
          <CardHeader className="text-center">
            <div className="mx-auto w-12 h-12 rounded-full bg-primary/10 flex items-center justify-center mb-4">
              <Lock className="h-6 w-6 text-primary" />
            </div>
            <CardTitle>Admin Access Required</CardTitle>
            <CardDescription>Enter the admin password to continue</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="admin-password">Password</Label>
              <Input
                id="admin-password"
                type="password"
                placeholder="Enter admin password"
                value={adminPassword}
                onChange={(e) => setAdminPassword(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && adminPassword) {
                    verifyPassword();
                  }
                }}
                data-testid="input-admin-password"
              />
            </div>
            {passwordError && (
              <p className="text-sm text-destructive">{passwordError}</p>
            )}
            <Button 
              className="w-full" 
              onClick={verifyPassword}
              disabled={!adminPassword || isVerifying}
              data-testid="button-admin-login"
            >
              {isVerifying ? (
                <>
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  Verifying...
                </>
              ) : (
                "Access Dashboard"
              )}
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <div className="border-b bg-card">
        <div className="max-w-6xl mx-auto px-4 py-4 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <LayoutDashboard className="h-6 w-6 text-primary" />
            <h1 className="text-xl font-bold">Admin Dashboard</h1>
          </div>
          <Link href="/">
            <Button variant="outline" size="sm">View Site</Button>
          </Link>
        </div>
      </div>

      <div className="max-w-6xl mx-auto p-4 py-8 space-y-6">
        {/* Main Tabs Navigation */}
        <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
          <TabsList className="grid w-full grid-cols-2 max-w-xs">
            <TabsTrigger value="overview" className="flex items-center gap-2" data-testid="tab-overview">
              <LayoutDashboard className="h-4 w-4" />
              Overview
            </TabsTrigger>
            <TabsTrigger value="analytics" className="flex items-center gap-2" data-testid="tab-analytics">
              <BarChart3 className="h-4 w-4" />
              Analytics
            </TabsTrigger>
          </TabsList>
          
          <TabsContent value="analytics" className="mt-6 space-y-6">
            {/* Time Range Selector */}
            <div className="flex flex-wrap items-center gap-3">
              <div className="flex items-center gap-2">
                <Calendar className="h-4 w-4 text-muted-foreground" />
                <span className="text-sm font-medium">Time Range:</span>
              </div>
              <div className="flex flex-wrap gap-2">
                {[
                  { value: "1d", label: "1 Day" },
                  { value: "1w", label: "1 Week" },
                  { value: "1m", label: "1 Month" },
                  { value: "1y", label: "1 Year" },
                  { value: "lifetime", label: "Lifetime" },
                  { value: "custom", label: "Custom" },
                ].map((option) => (
                  <Button
                    key={option.value}
                    variant={analyticsTimeRange === option.value ? "default" : "outline"}
                    size="sm"
                    onClick={() => setAnalyticsTimeRange(option.value as TimeRange)}
                    data-testid={`button-time-${option.value}`}
                  >
                    {option.label}
                  </Button>
                ))}
              </div>
              {analyticsTimeRange === "custom" && (
                <div className="flex flex-wrap items-center gap-2">
                  <Input
                    type="date"
                    value={customDateStart}
                    onChange={(e) => setCustomDateStart(e.target.value)}
                    className="w-36"
                    data-testid="input-date-start"
                  />
                  <span className="text-muted-foreground">to</span>
                  <Input
                    type="date"
                    value={customDateEnd}
                    onChange={(e) => setCustomDateEnd(e.target.value)}
                    className="w-36"
                    data-testid="input-date-end"
                  />
                  {customDateStart && customDateEnd && new Date(customDateStart) > new Date(customDateEnd) && (
                    <span className="text-xs text-destructive">Start date must be before end date</span>
                  )}
                </div>
              )}
            </div>

            {/* Analytics Metrics Grid */}
            {analyticsLoading ? (
              <div className="flex justify-center py-12">
                <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
              </div>
            ) : (
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {/* Page Views */}
                <Card>
                  <CardContent className="pt-6">
                    <div className="flex items-center gap-3">
                      <div className="p-2 rounded-full bg-blue-100 dark:bg-blue-900/30">
                        <Eye className="h-5 w-5 text-blue-600 dark:text-blue-400" />
                      </div>
                      <div>
                        <p className="text-2xl font-bold" data-testid="metric-page-views">
                          {analyticsData?.metrics.pageViews?.toLocaleString() || 0}
                        </p>
                        <p className="text-sm text-muted-foreground">Page Views</p>
                      </div>
                    </div>
                  </CardContent>
                </Card>
                
                {/* Unique Visitors */}
                <Card>
                  <CardContent className="pt-6">
                    <div className="flex items-center gap-3">
                      <div className="p-2 rounded-full bg-purple-100 dark:bg-purple-900/30">
                        <Users className="h-5 w-5 text-purple-600 dark:text-purple-400" />
                      </div>
                      <div>
                        <p className="text-2xl font-bold" data-testid="metric-unique-visitors">
                          {analyticsData?.metrics.uniqueVisitors?.toLocaleString() || 0}
                        </p>
                        <p className="text-sm text-muted-foreground">Unique Visitors</p>
                      </div>
                    </div>
                  </CardContent>
                </Card>
                
                {/* Projects Created */}
                <Card>
                  <CardContent className="pt-6">
                    <div className="flex items-center gap-3">
                      <div className="p-2 rounded-full bg-green-100 dark:bg-green-900/30">
                        <Video className="h-5 w-5 text-green-600 dark:text-green-400" />
                      </div>
                      <div>
                        <p className="text-2xl font-bold" data-testid="metric-projects-created">
                          {analyticsData?.metrics.projectsCreated?.toLocaleString() || 0}
                        </p>
                        <p className="text-sm text-muted-foreground">Projects Created</p>
                      </div>
                    </div>
                  </CardContent>
                </Card>
                
                {/* Projects Paid */}
                <Card>
                  <CardContent className="pt-6">
                    <div className="flex items-center gap-3">
                      <div className="p-2 rounded-full bg-emerald-100 dark:bg-emerald-900/30">
                        <CheckCircle className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />
                      </div>
                      <div>
                        <p className="text-2xl font-bold" data-testid="metric-projects-paid">
                          {analyticsData?.metrics.projectsPaid?.toLocaleString() || 0}
                        </p>
                        <p className="text-sm text-muted-foreground">Projects Paid</p>
                      </div>
                    </div>
                  </CardContent>
                </Card>
                
                {/* Revenue */}
                <Card>
                  <CardContent className="pt-6">
                    <div className="flex items-center gap-3">
                      <div className="p-2 rounded-full bg-yellow-100 dark:bg-yellow-900/30">
                        <DollarSign className="h-5 w-5 text-yellow-600 dark:text-yellow-400" />
                      </div>
                      <div>
                        <p className="text-2xl font-bold" data-testid="metric-revenue">
                          ${((analyticsData?.metrics.revenue || 0) / 100).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                        </p>
                        <p className="text-sm text-muted-foreground">Revenue</p>
                      </div>
                    </div>
                  </CardContent>
                </Card>
                
                {/* Average Order Value */}
                <Card>
                  <CardContent className="pt-6">
                    <div className="flex items-center gap-3">
                      <div className="p-2 rounded-full bg-orange-100 dark:bg-orange-900/30">
                        <TrendingUp className="h-5 w-5 text-orange-600 dark:text-orange-400" />
                      </div>
                      <div>
                        <p className="text-2xl font-bold" data-testid="metric-aov">
                          ${((analyticsData?.metrics.avgOrderValue || 0) / 100).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                        </p>
                        <p className="text-sm text-muted-foreground">Avg Order Value</p>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </div>
            )}
            
            <p className="text-xs text-muted-foreground">
              Tip: To add new metrics, update the analytics endpoint and add a new card above.
            </p>
          </TabsContent>
          
          <TabsContent value="overview" className="mt-6 space-y-6">
        <div className="grid gap-4 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5">
          <Card>
            <CardContent className="pt-6">
              <div className="flex items-center gap-3">
                <div className="p-2 rounded-full bg-primary/10">
                  <Video className="h-5 w-5 text-primary" />
                </div>
                <div>
                  <p className="text-2xl font-bold" data-testid="text-total-projects">{stats.total}</p>
                  <p className="text-sm text-muted-foreground">Total Projects</p>
                </div>
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-6">
              <div className="flex items-center gap-3">
                <div className="p-2 rounded-full bg-blue-100 dark:bg-blue-900/30">
                  <Users className="h-5 w-5 text-blue-600 dark:text-blue-400" />
                </div>
                <div>
                  <p className="text-2xl font-bold">{stats.collecting}</p>
                  <p className="text-sm text-muted-foreground">Collecting</p>
                </div>
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-6">
              <div className="flex items-center gap-3">
                <div className="p-2 rounded-full bg-yellow-100 dark:bg-yellow-900/30">
                  <AlertCircle className="h-5 w-5 text-yellow-600 dark:text-yellow-400" />
                </div>
                <div>
                  <p className="text-2xl font-bold">{stats.needsAction}</p>
                  <p className="text-sm text-muted-foreground">Needs Action</p>
                </div>
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-6">
              <div className="flex items-center gap-3">
                <div className="p-2 rounded-full bg-green-100 dark:bg-green-900/30">
                  <Megaphone className="h-5 w-5 text-green-600 dark:text-green-400" />
                </div>
                <div>
                  <p className="text-2xl font-bold">{campaigns?.filter(c => c.isActive).length || 0}</p>
                  <p className="text-sm text-muted-foreground">Active Campaigns</p>
                </div>
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-6">
              <div className="space-y-2">
                <div className="flex items-center gap-3">
                  <div className="p-2 rounded-full bg-purple-100 dark:bg-purple-900/30">
                    <Database className="h-5 w-5 text-purple-600 dark:text-purple-400" />
                  </div>
                  <div>
                    <p className="text-lg font-bold" data-testid="text-db-size">{dbStats?.database?.pretty_size || "..."}</p>
                    <p className="text-sm text-muted-foreground">of 10 GiB</p>
                  </div>
                </div>
                <Progress value={dbUsagePercent} className="h-1.5" />
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Orders Table - Shopify Style */}
        <Card>
          <CardHeader className="flex flex-col gap-4">
            <div className="flex flex-row items-center justify-between gap-4">
              <div>
                <CardTitle className="flex items-center gap-2">
                  <ShoppingCart className="h-5 w-5" />
                  Orders
                </CardTitle>
                <CardDescription>
                  Track all projects and their payment status
                </CardDescription>
              </div>
              <Button onClick={exportOrdersToCSV} variant="outline" data-testid="button-export-csv">
                <Download className="h-4 w-4 mr-2" />
                Export
              </Button>
            </div>
            
            {/* Filter Tabs */}
            <Tabs value={ordersPaymentFilter} onValueChange={setOrdersPaymentFilter} className="w-full">
              <TabsList className="grid w-full grid-cols-4 max-w-md">
                <TabsTrigger value="all" className="text-sm" data-testid="tab-all">
                  All ({orderStats.total})
                </TabsTrigger>
                <TabsTrigger value="pending" className="text-sm" data-testid="tab-unpaid">
                  Unpaid ({orderStats.unpaid})
                </TabsTrigger>
                <TabsTrigger value="paid" className="text-sm" data-testid="tab-paid">
                  Paid ({orderStats.paid})
                </TabsTrigger>
                <TabsTrigger value="status_completed" className="text-sm" data-testid="tab-completed">
                  Completed ({orderStats.completed})
                </TabsTrigger>
              </TabsList>
            </Tabs>
          </CardHeader>
          <CardContent>
            {ordersLoading ? (
              <div className="flex justify-center py-8">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
              </div>
            ) : filteredOrders.length > 0 ? (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b">
                      <th className="text-left py-3 px-2 font-medium">
                        <button 
                          className="flex items-center hover:text-foreground text-muted-foreground"
                          onClick={() => handleSortOrders("createdAt")}
                          data-testid="sort-date"
                        >
                          Order
                          <SortIcon field="createdAt" />
                        </button>
                      </th>
                      <th className="text-left py-3 px-2 font-medium">
                        <button 
                          className="flex items-center hover:text-foreground text-muted-foreground"
                          onClick={() => handleSortOrders("recipientFullName")}
                          data-testid="sort-recipient"
                        >
                          Recipient
                          <SortIcon field="recipientFullName" />
                        </button>
                      </th>
                      <th className="text-left py-3 px-2 font-medium">
                        <button 
                          className="flex items-center hover:text-foreground text-muted-foreground"
                          onClick={() => handleSortOrders("ownerEmail")}
                          data-testid="sort-customer"
                        >
                          Customer
                          <SortIcon field="ownerEmail" />
                        </button>
                      </th>
                      <th className="text-left py-3 px-2 font-medium text-muted-foreground">Videos</th>
                      <th className="text-left py-3 px-2 font-medium text-muted-foreground">Package</th>
                      <th className="text-left py-3 px-2 font-medium">
                        <button 
                          className="flex items-center hover:text-foreground text-muted-foreground"
                          onClick={() => handleSortOrders("paymentStatus")}
                          data-testid="sort-payment"
                        >
                          Payment
                          <SortIcon field="paymentStatus" />
                        </button>
                      </th>
                      <th className="text-left py-3 px-2 font-medium">
                        <button 
                          className="flex items-center hover:text-foreground text-muted-foreground"
                          onClick={() => handleSortOrders("status")}
                          data-testid="sort-status"
                        >
                          Status
                          <SortIcon field="status" />
                        </button>
                      </th>
                      <th className="text-left py-3 px-2 font-medium text-muted-foreground"></th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredOrders.map((order) => (
                      <tr 
                        key={order.id} 
                        className="border-b hover:bg-muted/50 transition-colors"
                        data-testid={`order-row-${order.id}`}
                      >
                        <td className="py-3 px-2">
                          <div>
                            <span className="font-medium">#{order.orderNumber}</span>
                            <p className="text-xs text-muted-foreground">
                              {format(new Date(order.createdAt), "MMM d, h:mm a")}
                            </p>
                          </div>
                        </td>
                        <td className="py-3 px-2">
                          <div>
                            <span className="font-medium">{order.recipientFullName}</span>
                            <p className="text-xs text-muted-foreground">{order.occasionType}</p>
                          </div>
                        </td>
                        <td className="py-3 px-2">
                          <span className="text-muted-foreground">{order.ownerEmail || "Guest"}</span>
                        </td>
                        <td className="py-3 px-2">
                          <span>{order.submissionCount} videos</span>
                        </td>
                        <td className="py-3 px-2">
                          {order.packageTier ? (
                            <Badge variant="outline" className="capitalize">
                              {order.packageTier.replace(/_/g, " ")}
                            </Badge>
                          ) : (
                            <span className="text-muted-foreground">—</span>
                          )}
                        </td>
                        <td className="py-3 px-2">
                          <Badge className={paymentStatusColors[order.paymentStatus] || ""}>
                            {order.paymentStatus === "paid" ? (
                              <><DollarSign className="h-3 w-3 mr-1" /> Paid</>
                            ) : (
                              order.paymentStatus
                            )}
                          </Badge>
                        </td>
                        <td className="py-3 px-2">
                          <Badge className={statusColors[order.status] || ""} variant="secondary">
                            {order.status.replace(/_/g, " ")}
                          </Badge>
                        </td>
                        <td className="py-3 px-2">
                          <Link href={`/p/${order.id}`}>
                            <Button variant="ghost" size="sm" data-testid={`button-view-order-${order.id}`}>
                              View
                              <ArrowRight className="ml-1 h-4 w-4" />
                            </Button>
                          </Link>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="text-center text-muted-foreground py-8">
                No orders found.
              </p>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between gap-4">
            <div>
              <CardTitle className="flex items-center gap-2">
                <Megaphone className="h-5 w-5" />
                Campaign Landing Pages
              </CardTitle>
              <CardDescription>
                Manage landing pages for marketing campaigns. 
                {totalCampaignViews > 0 && <span className="ml-2 font-medium">{totalCampaignViews.toLocaleString()} total views</span>}
              </CardDescription>
            </div>
            <Button onClick={() => setCreatingCampaign(true)} data-testid="button-new-campaign">
              <Plus className="h-4 w-4 mr-1" />
              New Campaign
            </Button>
          </CardHeader>
          <CardContent>
            {campaignsLoading ? (
              <div className="flex justify-center py-8">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
              </div>
            ) : campaigns && campaigns.length > 0 ? (
              <div className="space-y-3">
                {campaigns.map((campaign) => (
                  <div
                    key={campaign.id}
                    className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 rounded-md border bg-card hover-elevate"
                    data-testid={`campaign-row-${campaign.slug}`}
                  >
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <h3 className="font-medium truncate">{campaign.title}</h3>
                        <Badge variant={campaign.isActive ? "default" : "secondary"}>
                          {campaign.isActive ? "Active" : "Inactive"}
                        </Badge>
                        {campaign.occasionType && (
                          <Badge variant="outline">{campaign.occasionType}</Badge>
                        )}
                        <div className="flex items-center gap-1 text-sm text-muted-foreground">
                          <Eye className="h-3.5 w-3.5" />
                          {(campaign.viewCount || 0).toLocaleString()}
                        </div>
                      </div>
                      <p className="text-sm text-muted-foreground mt-1 truncate">
                        /lp/{campaign.slug}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <a
                        href={`/lp/${campaign.slug}`}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        <Button variant="ghost" size="sm" data-testid={`button-preview-${campaign.slug}`}>
                          <ExternalLink className="h-4 w-4" />
                        </Button>
                      </a>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => openEditModal(campaign)}
                        data-testid={`button-edit-${campaign.slug}`}
                      >
                        <Pencil className="h-4 w-4 mr-1" />
                        Edit
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-center text-muted-foreground py-8">
                No campaigns created yet.
              </p>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between gap-4">
            <div>
              <CardTitle className="flex items-center gap-2">
                <Eye className="h-5 w-5" />
                Default Cover Photos
              </CardTitle>
              <CardDescription>
                Set default cover photos for the video preview by occasion type
              </CardDescription>
            </div>
            <Button onClick={() => setAddingCoverPhoto(true)} data-testid="button-new-cover-photo">
              <Plus className="h-4 w-4 mr-1" />
              Add Cover Photo
            </Button>
          </CardHeader>
          <CardContent>
            {coverPhotosLoading ? (
              <div className="flex justify-center py-8">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
              </div>
            ) : coverPhotos && coverPhotos.length > 0 ? (
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-4">
                {coverPhotos.map((photo) => (
                  <div
                    key={photo.id}
                    className="relative group rounded-lg overflow-hidden border bg-card"
                    data-testid={`cover-photo-${photo.occasionType}`}
                  >
                    <div className="aspect-[9/16] relative">
                      <img
                        src={photo.imageUrl}
                        alt={photo.occasionType}
                        className="w-full h-full object-cover"
                      />
                      <div className="absolute bottom-0 left-0 right-0 p-2 bg-gradient-to-t from-black/80 to-transparent">
                        <p className="text-white text-xs font-medium truncate">{photo.occasionType}</p>
                      </div>
                    </div>
                    <Button
                      variant="destructive"
                      size="icon"
                      className="absolute top-2 right-2 h-7 w-7"
                      onClick={() => deleteCoverPhotoMutation.mutate(photo.id)}
                      data-testid={`button-delete-cover-${photo.id}`}
                      disabled={deleteCoverPhotoMutation.isPending}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-center text-muted-foreground py-8">
                No default cover photos set. Add cover photos for each occasion type.
              </p>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between gap-4">
            <div>
              <CardTitle className="flex items-center gap-2">
                <Play className="h-5 w-5" />
                Customer Reaction Videos
              </CardTitle>
              <CardDescription>
                Manage videos shown in the Customer Reactions carousel on the homepage
              </CardDescription>
            </div>
            <Button onClick={() => setCreatingReactionVideo(true)} data-testid="button-new-reaction-video">
              <Plus className="h-4 w-4 mr-1" />
              Add Video
            </Button>
          </CardHeader>
          <CardContent>
            {reactionVideosLoading ? (
              <div className="flex justify-center py-8">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
              </div>
            ) : reactionVideos && reactionVideos.length > 0 ? (
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-4">
                {reactionVideos.map((video) => (
                  <div
                    key={video.id}
                    className="relative group rounded-lg overflow-hidden border bg-card"
                    data-testid={`reaction-video-${video.id}`}
                  >
                    <div className="aspect-[3/4] relative">
                      <img
                        src={video.thumbnailUrl}
                        alt={video.label}
                        className="w-full h-full object-cover"
                      />
                      {!video.isActive && (
                        <div className="absolute inset-0 bg-black/50 flex items-center justify-center">
                          <Badge variant="secondary">Inactive</Badge>
                        </div>
                      )}
                      <div className="absolute bottom-0 left-0 right-0 p-2 bg-gradient-to-t from-black/80 to-transparent">
                        <p className="text-white text-xs font-medium truncate">{video.label}</p>
                        <p className="text-white/70 text-xs">{video.occasionType}</p>
                      </div>
                    </div>
                    <Button
                      variant="destructive"
                      size="icon"
                      className="absolute top-2 right-2 h-7 w-7"
                      onClick={() => deleteReactionVideoMutation.mutate(video.id)}
                      data-testid={`button-delete-reaction-${video.id}`}
                      disabled={deleteReactionVideoMutation.isPending}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-center text-muted-foreground py-8">
                No reaction videos added yet. Add videos to show customer testimonials on the homepage.
              </p>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <CardTitle className="flex items-center gap-2">
                <Filter className="h-5 w-5" />
                All Projects
              </CardTitle>
              <CardDescription>
                Manage all video gift projects
                {(statusFilter !== "all" || dateFilter !== "all") && (
                  <span className="ml-2">({filteredProjects.length} of {projectList.length})</span>
                )}
              </CardDescription>
            </div>
            <div className="flex items-center gap-2 flex-wrap">
              <Select value={statusFilter} onValueChange={setStatusFilter}>
                <SelectTrigger className="w-[140px]" data-testid="select-status-filter">
                  <SelectValue placeholder="All statuses" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All statuses</SelectItem>
                  <SelectItem value="collecting">Collecting</SelectItem>
                  <SelectItem value="ready_to_finalize">Ready to Finalize</SelectItem>
                  <SelectItem value="compiling">Compiling</SelectItem>
                  <SelectItem value="review_sent">Review Sent</SelectItem>
                  <SelectItem value="approved">Approved</SelectItem>
                  <SelectItem value="shipped">Shipped</SelectItem>
                  <SelectItem value="completed">Completed</SelectItem>
                </SelectContent>
              </Select>
              <Select value={dateFilter} onValueChange={setDateFilter}>
                <SelectTrigger className="w-[130px]" data-testid="select-date-filter">
                  <SelectValue placeholder="All time" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All time</SelectItem>
                  <SelectItem value="7days">Last 7 days</SelectItem>
                  <SelectItem value="30days">Last 30 days</SelectItem>
                  <SelectItem value="90days">Last 90 days</SelectItem>
                </SelectContent>
              </Select>
              {(statusFilter !== "all" || dateFilter !== "all") && (
                <Button 
                  variant="ghost" 
                  size="sm" 
                  onClick={() => { setStatusFilter("all"); setDateFilter("all"); }}
                  data-testid="button-clear-filters"
                >
                  Clear
                </Button>
              )}
            </div>
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <div className="flex justify-center py-8">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
              </div>
            ) : filteredProjects.length > 0 ? (
              <div className="space-y-3">
                {filteredProjects.map((project) => (
                  <div 
                    key={project.id}
                    className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 rounded-md border bg-card hover-elevate"
                    data-testid={`project-row-${project.id}`}
                  >
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <h3 className="font-medium truncate">
                          {project.recipientFullName}
                        </h3>
                        <Badge className={statusColors[project.status] || ""} variant="secondary">
                          {project.status?.replace(/_/g, " ")}
                        </Badge>
                      </div>
                      <div className="flex items-center gap-4 mt-1 text-sm text-muted-foreground">
                        <span>{project.occasionType}</span>
                        {project.owner && (
                          <span>Owner: {project.owner.email}</span>
                        )}
                        <span>
                          Created: {format(new Date(project.createdAt), "MMM d, yyyy")}
                        </span>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      {project.deliveryDeadline && (
                        <div className="flex items-center gap-1 text-sm text-muted-foreground">
                          <Clock className="h-4 w-4" />
                          {format(new Date(project.deliveryDeadline), "MMM d")}
                        </div>
                      )}
                      <Link href={`/p/${project.id}`}>
                        <Button variant="ghost" size="sm" data-testid={`button-view-${project.id}`}>
                          View
                          <ArrowRight className="ml-1 h-4 w-4" />
                        </Button>
                      </Link>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-center text-muted-foreground py-8">
                No projects yet.
              </p>
            )}
          </CardContent>
        </Card>

        <Dialog open={!!editingCampaign} onOpenChange={(open) => !open && setEditingCampaign(null)}>
          <DialogContent className="max-w-lg">
            <DialogHeader>
              <DialogTitle>Edit Campaign</DialogTitle>
              <DialogDescription>
                Update the landing page for /lp/{editingCampaign?.slug}
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-4 py-4">
              <div className="space-y-2">
                <Label htmlFor="title">Title</Label>
                <Input
                  id="title"
                  value={editForm.title}
                  onChange={(e) => setEditForm({ ...editForm, title: e.target.value })}
                  placeholder="Make Their 60th Unforgettable"
                  data-testid="input-campaign-title"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="subtitle">Subtitle</Label>
                <Input
                  id="subtitle"
                  value={editForm.subtitle}
                  onChange={(e) => setEditForm({ ...editForm, subtitle: e.target.value })}
                  placeholder="Collect heartfelt video messages..."
                  data-testid="input-campaign-subtitle"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="description">Description</Label>
                <Textarea
                  id="description"
                  value={editForm.description}
                  onChange={(e) => setEditForm({ ...editForm, description: e.target.value })}
                  placeholder="A milestone birthday deserves..."
                  className="min-h-[80px]"
                  data-testid="input-campaign-description"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="ctaText">Button Text</Label>
                <Input
                  id="ctaText"
                  value={editForm.ctaText}
                  onChange={(e) => setEditForm({ ...editForm, ctaText: e.target.value })}
                  placeholder="Start the Project"
                  data-testid="input-campaign-cta"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="occasionType">Occasion Type (pre-fills project creation)</Label>
                <Select
                  value={editForm.occasionType}
                  onValueChange={(value) => setEditForm({ ...editForm, occasionType: value })}
                >
                  <SelectTrigger data-testid="select-campaign-occasion">
                    <SelectValue placeholder="Select occasion" />
                  </SelectTrigger>
                  <SelectContent>
                    {OCCASION_OPTIONS.map((opt) => (
                      <SelectItem key={opt.value} value={opt.value}>
                        {opt.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="heroImageUrl">Hero Image URL (optional)</Label>
                <Input
                  id="heroImageUrl"
                  value={editForm.heroImageUrl}
                  onChange={(e) => setEditForm({ ...editForm, heroImageUrl: e.target.value })}
                  placeholder="https://..."
                  data-testid="input-campaign-hero"
                />
              </div>
              <div className="flex items-center gap-3">
                <Switch
                  id="isActive"
                  checked={editForm.isActive}
                  onCheckedChange={(checked) => setEditForm({ ...editForm, isActive: checked })}
                  data-testid="switch-campaign-active"
                />
                <Label htmlFor="isActive">Campaign is active and visible</Label>
              </div>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setEditingCampaign(null)}>
                Cancel
              </Button>
              <Button
                onClick={handleSaveCampaign}
                disabled={updateCampaignMutation.isPending}
                data-testid="button-save-campaign"
              >
                {updateCampaignMutation.isPending ? "Saving..." : "Save Changes"}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        <Dialog open={creatingCampaign} onOpenChange={setCreatingCampaign}>
          <DialogContent className="max-w-lg">
            <DialogHeader>
              <DialogTitle>Create New Campaign</DialogTitle>
              <DialogDescription>
                Create a new landing page for your marketing campaign
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-4 py-4">
              <div className="space-y-2">
                <Label htmlFor="new-slug">URL Slug</Label>
                <Input
                  id="new-slug"
                  value={newCampaignForm.slug}
                  onChange={(e) => setNewCampaignForm({ ...newCampaignForm, slug: e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, "-") })}
                  placeholder="mothers-day-2025"
                  data-testid="input-new-campaign-slug"
                />
                <p className="text-xs text-muted-foreground">Will be accessible at /lp/{newCampaignForm.slug || "your-slug"}</p>
              </div>
              <div className="space-y-2">
                <Label htmlFor="new-title">Title</Label>
                <Input
                  id="new-title"
                  value={newCampaignForm.title}
                  onChange={(e) => setNewCampaignForm({ ...newCampaignForm, title: e.target.value })}
                  placeholder="Make Mother's Day Unforgettable"
                  data-testid="input-new-campaign-title"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="new-subtitle">Subtitle</Label>
                <Input
                  id="new-subtitle"
                  value={newCampaignForm.subtitle}
                  onChange={(e) => setNewCampaignForm({ ...newCampaignForm, subtitle: e.target.value })}
                  placeholder="Collect heartfelt video messages..."
                  data-testid="input-new-campaign-subtitle"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="new-description">Description</Label>
                <Textarea
                  id="new-description"
                  value={newCampaignForm.description}
                  onChange={(e) => setNewCampaignForm({ ...newCampaignForm, description: e.target.value })}
                  placeholder="Show mom how much she means..."
                  className="min-h-[80px]"
                  data-testid="input-new-campaign-description"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="new-occasionType">Occasion Type</Label>
                <Select
                  value={newCampaignForm.occasionType}
                  onValueChange={(value) => setNewCampaignForm({ ...newCampaignForm, occasionType: value })}
                >
                  <SelectTrigger data-testid="select-new-campaign-occasion">
                    <SelectValue placeholder="Select occasion" />
                  </SelectTrigger>
                  <SelectContent>
                    {OCCASION_OPTIONS.map((opt) => (
                      <SelectItem key={opt.value} value={opt.value}>
                        {opt.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="flex items-center gap-3">
                <Switch
                  id="new-isActive"
                  checked={newCampaignForm.isActive}
                  onCheckedChange={(checked) => setNewCampaignForm({ ...newCampaignForm, isActive: checked })}
                  data-testid="switch-new-campaign-active"
                />
                <Label htmlFor="new-isActive">Launch campaign immediately</Label>
              </div>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setCreatingCampaign(false)}>
                Cancel
              </Button>
              <Button
                onClick={handleCreateCampaign}
                disabled={createCampaignMutation.isPending}
                data-testid="button-create-campaign"
              >
                {createCampaignMutation.isPending ? "Creating..." : "Create Campaign"}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        <Dialog open={creatingReactionVideo} onOpenChange={setCreatingReactionVideo}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Add Reaction Video</DialogTitle>
              <DialogDescription>
                Add a customer reaction video to display on the homepage carousel.
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-4 py-4">
              <div className="space-y-2">
                <Label htmlFor="rv-label">Label</Label>
                <Input
                  id="rv-label"
                  value={newReactionVideoForm.label}
                  onChange={(e) => setNewReactionVideoForm({ ...newReactionVideoForm, label: e.target.value })}
                  placeholder="60th Birthday"
                  data-testid="input-reaction-label"
                />
              </div>
              <div className="space-y-2">
                <Label>Thumbnail Image</Label>
                <input
                  ref={thumbnailInputRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) setThumbnailFile(file);
                  }}
                  data-testid="input-reaction-thumbnail-file"
                />
                <div 
                  className="border-2 border-dashed rounded-lg p-4 text-center cursor-pointer hover-elevate transition-colors"
                  onClick={() => thumbnailInputRef.current?.click()}
                >
                  {thumbnailFile ? (
                    <div className="flex items-center gap-3">
                      <div className="w-16 h-20 rounded overflow-hidden border flex-shrink-0">
                        <img src={URL.createObjectURL(thumbnailFile)} alt="Preview" className="w-full h-full object-cover" />
                      </div>
                      <div className="text-left">
                        <p className="font-medium text-sm truncate">{thumbnailFile.name}</p>
                        <p className="text-xs text-muted-foreground">{(thumbnailFile.size / 1024).toFixed(1)} KB</p>
                      </div>
                    </div>
                  ) : (
                    <div className="py-4">
                      <Upload className="h-8 w-8 mx-auto text-muted-foreground mb-2" />
                      <p className="text-sm text-muted-foreground">Click to upload thumbnail</p>
                      <p className="text-xs text-muted-foreground mt-1">Recommended: 3:4 aspect ratio</p>
                    </div>
                  )}
                </div>
              </div>
              <div className="space-y-2">
                <Label>Video File (optional)</Label>
                <input
                  ref={videoInputRef}
                  type="file"
                  accept="video/*"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) setVideoFile(file);
                  }}
                  data-testid="input-reaction-video-file"
                />
                <div 
                  className="border-2 border-dashed rounded-lg p-3 text-center cursor-pointer hover-elevate transition-colors"
                  onClick={() => videoInputRef.current?.click()}
                >
                  {videoFile ? (
                    <div className="flex items-center gap-3">
                      <Video className="h-8 w-8 text-muted-foreground flex-shrink-0" />
                      <div className="text-left">
                        <p className="font-medium text-sm truncate">{videoFile.name}</p>
                        <p className="text-xs text-muted-foreground">{(videoFile.size / (1024 * 1024)).toFixed(1)} MB</p>
                      </div>
                    </div>
                  ) : (
                    <div className="py-2">
                      <p className="text-sm text-muted-foreground">Click to upload video</p>
                    </div>
                  )}
                </div>
              </div>
              <div className="space-y-2">
                <Label htmlFor="rv-occasion">Occasion Type</Label>
                <Select
                  value={newReactionVideoForm.occasionType}
                  onValueChange={(value) => setNewReactionVideoForm({ ...newReactionVideoForm, occasionType: value })}
                >
                  <SelectTrigger data-testid="select-reaction-occasion">
                    <SelectValue placeholder="Select occasion" />
                  </SelectTrigger>
                  <SelectContent>
                    {OCCASION_OPTIONS.map((opt) => (
                      <SelectItem key={opt.value} value={opt.value.toLowerCase()}>
                        {opt.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="flex items-center gap-3">
                <Switch
                  id="rv-active"
                  checked={newReactionVideoForm.isActive}
                  onCheckedChange={(checked) => setNewReactionVideoForm({ ...newReactionVideoForm, isActive: checked })}
                  data-testid="switch-reaction-active"
                />
                <Label htmlFor="rv-active">Show on homepage</Label>
              </div>
            </div>
            {uploadProgress && (
              <div className="flex items-center gap-2 py-2 px-3 bg-muted/50 rounded-md">
                <div className="animate-spin rounded-full h-4 w-4 border-2 border-primary border-t-transparent" />
                <span className="text-sm">{uploadProgress}</span>
              </div>
            )}
            <DialogFooter>
              <Button variant="outline" onClick={() => {
                setCreatingReactionVideo(false);
                setThumbnailFile(null);
                setVideoFile(null);
                setUploadProgress(null);
              }}>
                Cancel
              </Button>
              <Button
                onClick={async () => {
                  if (!newReactionVideoForm.label.trim()) {
                    toast({ title: "Required field", description: "Please provide a label.", variant: "destructive" });
                    return;
                  }
                  if (!thumbnailFile) {
                    toast({ title: "Required field", description: "Please upload a thumbnail image.", variant: "destructive" });
                    return;
                  }
                  
                  try {
                    setUploadProgress("Uploading thumbnail...");
                    const thumbnailUrl = await uploadFile(thumbnailFile, "thumbnail");
                    
                    let videoUrl = "";
                    if (videoFile) {
                      setUploadProgress("Uploading video...");
                      videoUrl = await uploadFile(videoFile, "video");
                    }
                    
                    setUploadProgress("Saving...");
                    await createReactionVideoMutation.mutateAsync({
                      ...newReactionVideoForm,
                      thumbnailUrl,
                      videoUrl,
                    });
                    
                    setThumbnailFile(null);
                    setVideoFile(null);
                    setUploadProgress(null);
                  } catch (error) {
                    console.error("Upload error:", error);
                    toast({ title: "Upload failed", description: "Failed to upload files. Please try again.", variant: "destructive" });
                    setUploadProgress(null);
                  }
                }}
                disabled={createReactionVideoMutation.isPending || !!uploadProgress}
                data-testid="button-create-reaction"
              >
                {uploadProgress ? "Uploading..." : "Add Video"}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        <Dialog open={addingCoverPhoto} onOpenChange={setAddingCoverPhoto}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Add Default Cover Photo</DialogTitle>
              <DialogDescription>
                Set a default cover photo for video previews by occasion type.
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-4 py-4">
              <div className="space-y-2">
                <Label htmlFor="cp-occasion">Occasion Type</Label>
                <Select
                  value={coverPhotoForm.occasionType}
                  onValueChange={(value) => setCoverPhotoForm({ ...coverPhotoForm, occasionType: value })}
                >
                  <SelectTrigger data-testid="select-cover-photo-occasion">
                    <SelectValue placeholder="Select occasion" />
                  </SelectTrigger>
                  <SelectContent>
                    {OCCASION_OPTIONS.map((opt) => (
                      <SelectItem key={opt.value} value={opt.value}>
                        {opt.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>Cover Photo Image</Label>
                <input
                  ref={coverPhotoInputRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) setCoverPhotoFile(file);
                  }}
                  data-testid="input-cover-photo-file"
                />
                <div 
                  className="border-2 border-dashed rounded-lg p-4 text-center cursor-pointer hover-elevate transition-colors"
                  onClick={() => coverPhotoInputRef.current?.click()}
                >
                  {coverPhotoFile ? (
                    <div className="flex items-center gap-3">
                      <div className="w-16 h-28 rounded overflow-hidden border flex-shrink-0">
                        <img src={URL.createObjectURL(coverPhotoFile)} alt="Preview" className="w-full h-full object-cover" />
                      </div>
                      <div className="text-left">
                        <p className="font-medium text-sm truncate">{coverPhotoFile.name}</p>
                        <p className="text-xs text-muted-foreground">{(coverPhotoFile.size / 1024).toFixed(1)} KB</p>
                      </div>
                    </div>
                  ) : (
                    <div className="py-4">
                      <Upload className="h-8 w-8 mx-auto text-muted-foreground mb-2" />
                      <p className="text-sm text-muted-foreground">Click to upload image</p>
                      <p className="text-xs text-muted-foreground mt-1">Recommended: 9:16 aspect ratio (portrait)</p>
                    </div>
                  )}
                </div>
              </div>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => {
                setAddingCoverPhoto(false);
                setCoverPhotoFile(null);
              }}>
                Cancel
              </Button>
              <Button
                onClick={async () => {
                  if (!coverPhotoFile) {
                    toast({ title: "Required field", description: "Please upload an image.", variant: "destructive" });
                    return;
                  }
                  
                  try {
                    const imageUrl = await uploadPublicFile(coverPhotoFile);
                    await saveCoverPhotoMutation.mutateAsync({
                      occasionType: coverPhotoForm.occasionType,
                      imageUrl,
                    });
                  } catch (error) {
                    console.error("Upload error:", error);
                    toast({ title: "Upload failed", description: "Failed to upload image. Please try again.", variant: "destructive" });
                  }
                }}
                disabled={saveCoverPhotoMutation.isPending}
                data-testid="button-save-cover-photo"
              >
                {saveCoverPhotoMutation.isPending ? "Saving..." : "Save Cover Photo"}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        <Card>
          <CardHeader>
            <CardTitle>SOP Reference</CardTitle>
            <CardDescription>Standard Operating Procedures for fulfillment</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="p-4 rounded-md bg-muted/50">
                <h4 className="font-medium mb-2">SOP #1: Submission Monitoring</h4>
                <ul className="text-sm text-muted-foreground space-y-1">
                  <li>Verify video plays correctly</li>
                  <li>Email owner immediately</li>
                  <li>Update counts and log</li>
                </ul>
              </div>
              <div className="p-4 rounded-md bg-muted/50">
                <h4 className="font-medium mb-2">SOP #2: Add to Final Folder</h4>
                <ul className="text-sm text-muted-foreground space-y-1">
                  <li>Confirm project/recipient</li>
                  <li>Log operator and timestamp</li>
                  <li>Flag conversion if needed</li>
                </ul>
              </div>
              <div className="p-4 rounded-md bg-muted/50">
                <h4 className="font-medium mb-2">SOP #3: Finalization & Review</h4>
                <ul className="text-sm text-muted-foreground space-y-1">
                  <li>Owner ready check</li>
                  <li>Compile and send review</li>
                  <li>Mark approved or iterate</li>
                </ul>
              </div>
              <div className="p-4 rounded-md bg-muted/50">
                <h4 className="font-medium mb-2">SOP #4: Fulfillment</h4>
                <ul className="text-sm text-muted-foreground space-y-1">
                  <li>Confirm shipping details</li>
                  <li>Mark shipped and notify</li>
                  <li>Mark completed</li>
                </ul>
              </div>
            </div>
          </CardContent>
        </Card>
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
}
