import { useParams, useLocation, Link } from "wouter";
import { copyToClipboard } from "@/lib/clipboard";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useRef, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { 
  Building2, Users, Video, Plus, Settings, 
  Calendar, ChevronRight, Loader2, UserPlus,
  Mail, Trash2, Upload, ImageIcon, Package, CreditCard, AlertTriangle, Copy, Check, MapPin, Network
} from "lucide-react";
import { Progress } from "@/components/ui/progress";
import { format, startOfDay, parseISO } from "date-fns";
import { Calendar as CalendarComponent } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";

function getOrdinalSuffix(n: number): string {
  const s = ["th", "st", "nd", "rd"];
  const v = n % 100;
  return s[(v - 20) % 10] || s[v] || s[0];
}

interface Organization {
  id: string;
  name: string;
  slug: string;
  logoUrl: string | null;
  primaryColor: string;
  secondaryColor: string;
  backgroundColor: string;
  textColor: string;
  useGradientBackground: boolean;
  welcomeMessage: string | null;
  requireAdminAddress: boolean;
  cardCreditsEnabled: boolean;
  cardCreditsTotal: number;
  cardCreditsUsed: number;
  hideVideoCardUpsell: boolean;
  parentOrganizationId?: string | null;
  createdAt: string;
}

interface ChildOrganization {
  id: string;
  name: string;
  slug: string;
  logoUrl: string | null;
  primaryColor: string;
  secondaryColor: string;
  cardCreditsTotal: number;
  cardCreditsUsed: number;
  cardCreditsEnabled: boolean;
  parentOrganizationId: string;
  projectCount: number;
  memberCount: number;
}

interface ParentOrganization {
  id: string;
  name: string;
  slug: string;
}

interface Quota {
  prepaidVideos: number;
  usedVideos: number;
  prepaidKeepsakes: number;
  usedKeepsakes: number;
  remainingVideos: number;
  remainingKeepsakes: number;
}

interface Project {
  id: string;
  recipientFullName: string;
  occasionType: string;
  deliveryDeadline: string | null;
  status: string;
  submissionCount: number;
  createdAt: string;
  recipientAddressStreet: string | null;
  recipientAddressCity: string | null;
  recipientAddressState: string | null;
  recipientAddressZip: string | null;
  recipientAddressCountry: string | null;
  addressEnteredAt: string | null;
  creditDeductedAt: string | null;
  fulfilledAt: string | null;
  fulfilledByProfileId: string | null;
}

interface Member {
  id: string;
  organizationId: string;
  profileId: string;
  role: string;
  profile: {
    id: string;
    fullName: string | null;
    email: string;
    phone: string | null;
  };
}

export default function OrganizationDashboard() {
  const { slug } = useParams<{ slug: string }>();
  const [, navigate] = useLocation();
  const { toast } = useToast();
  const [showInviteDialog, setShowInviteDialog] = useState(false);
  const [showSettingsDialog, setShowSettingsDialog] = useState(false);
  const [showNewProjectDialog, setShowNewProjectDialog] = useState(false);
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteRole, setInviteRole] = useState("member");
  
  const [newProject, setNewProject] = useState({
    recipientFullName: "",
    occasionType: "Birthday",
    deliveryDeadline: "",
    message: "",
    years: ""
  });
  const [linkCopied, setLinkCopied] = useState(false);
  const [addressProject, setAddressProject] = useState<Project | null>(null);
  const [addressForm, setAddressForm] = useState({
    street: "",
    city: "",
    state: "",
    zip: "",
    country: "US"
  });

  const { data: org, isLoading: orgLoading } = useQuery<Organization>({
    queryKey: ["/api/organizations", slug],
  });

  const { data: projects, isLoading: projectsLoading } = useQuery<Project[]>({
    queryKey: ["/api/organizations", org?.id, "projects"],
    enabled: !!org?.id,
  });

  const { data: members } = useQuery<Member[]>({
    queryKey: ["/api/organizations", org?.id, "members"],
    enabled: !!org?.id,
  });

  const { data: quota } = useQuery<Quota>({
    queryKey: ["/api/organizations", org?.id, "quota"],
    enabled: !!org?.id,
  });

  // Get current user info for role checking
  const { data: authData } = useQuery<{ user: { id: string; fullName: string | null; email: string } }>({
    queryKey: ["/api/auth/me"],
  });
  const currentUser = authData?.user;

  // Determine if current user is an admin
  const currentMember = members?.find(m => m.profileId === currentUser?.id);
  const isAdmin = currentMember?.role === "admin";

  // Sub-organizations state
  const [showCreateSubOrgDialog, setShowCreateSubOrgDialog] = useState(false);
  const [showCreditAllocationDialog, setShowCreditAllocationDialog] = useState(false);
  const [newSubOrg, setNewSubOrg] = useState({ name: "", slug: "", adminEmail: "" });
  const [creditAllocation, setCreditAllocation] = useState({ childId: "", credits: 0 });

  const generateSlug = (name: string) => {
    return name.toLowerCase().replace(/\s+/g, "-").replace(/[^a-z0-9-]/g, "");
  };

  // Query child organizations (only for parent orgs)
  const { data: childOrgs, isLoading: childOrgsLoading } = useQuery<ChildOrganization[]>({
    queryKey: ["/api/organizations", org?.id, "children"],
    enabled: !!org?.id && !org?.parentOrganizationId,
  });

  // Query parent organization (only for child orgs)
  const { data: parentOrg } = useQuery<ParentOrganization>({
    queryKey: ["/api/organizations", org?.id, "parent"],
    enabled: !!org?.id && !!org?.parentOrganizationId,
  });

  // Create sub-org mutation
  const createSubOrgMutation = useMutation({
    mutationFn: async (data: { name: string; slug: string; adminEmail?: string }) => {
      const payload: any = { name: data.name, slug: data.slug };
      if (data.adminEmail) payload.adminEmail = data.adminEmail;
      return apiRequest("POST", `/api/organizations/${org?.id}/children`, payload);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/organizations", org?.id, "children"] });
      setShowCreateSubOrgDialog(false);
      setNewSubOrg({ name: "", slug: "", adminEmail: "" });
      toast({ title: "Sub-organization created successfully" });
    },
    onError: (err: Error) => {
      toast({ title: "Failed to create sub-organization", description: err.message, variant: "destructive" });
    }
  });

  // Allocate credits mutation
  const allocateCreditsMutation = useMutation({
    mutationFn: async ({ childId, credits }: { childId: string; credits: number }) => {
      return apiRequest("POST", `/api/organizations/${org?.id}/children/${childId}/allocate-credits`, { credits });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/organizations", org?.id, "children"] });
      queryClient.invalidateQueries({ queryKey: ["/api/organizations", slug] });
      setShowCreditAllocationDialog(false);
      setCreditAllocation({ childId: "", credits: 0 });
      toast({ title: "Credits allocated successfully" });
    },
    onError: (err: Error) => {
      toast({ title: "Failed to allocate credits", description: err.message, variant: "destructive" });
    }
  });

  // Revoke credits mutation
  const revokeCreditsMutation = useMutation({
    mutationFn: async ({ childId, credits }: { childId: string; credits: number }) => {
      return apiRequest("POST", `/api/organizations/${org?.id}/children/${childId}/revoke-credits`, { credits });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/organizations", org?.id, "children"] });
      queryClient.invalidateQueries({ queryKey: ["/api/organizations", slug] });
      setShowCreditAllocationDialog(false);
      setCreditAllocation({ childId: "", credits: 0 });
      toast({ title: "Credits revoked successfully" });
    },
    onError: (err: Error) => {
      toast({ title: "Failed to revoke credits", description: err.message, variant: "destructive" });
    }
  });

  const inviteMutation = useMutation({
    mutationFn: async (data: { email: string; role: string }) => {
      return apiRequest("POST", `/api/organizations/${org?.id}/members`, data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/organizations", org?.id, "members"] });
      setShowInviteDialog(false);
      setInviteEmail("");
      toast({ title: "Member invited successfully" });
    },
    onError: (err: Error) => {
      toast({ title: "Failed to invite member", description: err.message, variant: "destructive" });
    }
  });

  const removeMemberMutation = useMutation({
    mutationFn: async (profileId: string) => {
      return apiRequest("DELETE", `/api/organizations/${org?.id}/members/${profileId}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/organizations", org?.id, "members"] });
      toast({ title: "Member removed" });
    }
  });

  const createProjectMutation = useMutation({
    mutationFn: async (data: typeof newProject) => {
      // Format occasion type with years if applicable
      let occasionType = data.occasionType;
      if (data.years && (data.occasionType === "Birthday" || data.occasionType === "Anniversary" || data.occasionType === "Work Anniversary")) {
        const yearNum = parseInt(data.years, 10);
        if (yearNum > 0) {
          const suffix = getOrdinalSuffix(yearNum);
          occasionType = `${yearNum}${suffix} ${data.occasionType}`;
        }
      }
      const payload = { ...data, occasionType };
      const res = await apiRequest("POST", `/api/organizations/${org?.id}/projects`, payload);
      return res.json() as Promise<Project>;
    },
    onSuccess: (project) => {
      queryClient.invalidateQueries({ queryKey: ["/api/organizations", org?.id, "projects"] });
      setShowNewProjectDialog(false);
      setNewProject({ recipientFullName: "", occasionType: "Birthday", deliveryDeadline: "", message: "", years: "" });
      navigate(`/p/${project.id}`);
    },
    onError: (err: Error) => {
      toast({ title: "Failed to create project", description: err.message, variant: "destructive" });
    }
  });

  const updateOrgMutation = useMutation({
    mutationFn: async (data: Partial<Organization>) => {
      return apiRequest("PATCH", `/api/organizations/${org?.id}`, data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/organizations", slug] });
      setShowSettingsDialog(false);
      toast({ title: "Organization updated" });
    }
  });

  const [projectToDelete, setProjectToDelete] = useState<Project | null>(null);
  
  const deleteProjectMutation = useMutation({
    mutationFn: async (projectId: string) => {
      return apiRequest("DELETE", `/api/organizations/${org?.id}/projects/${projectId}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/organizations", org?.id, "projects"] });
      setProjectToDelete(null);
      toast({ title: "Project deleted successfully" });
    },
    onError: (err: Error) => {
      toast({ title: "Failed to delete project", description: err.message, variant: "destructive" });
    }
  });

  const updateAddressMutation = useMutation({
    mutationFn: async ({ projectId, address }: { projectId: string; address: typeof addressForm }) => {
      return apiRequest("PATCH", `/api/projects/${projectId}/recipient-address`, address);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/organizations", org?.id, "projects"] });
      setAddressProject(null);
      setAddressForm({ street: "", city: "", state: "", zip: "", country: "US" });
      toast({ title: "Address saved successfully" });
    },
    onError: (err: Error) => {
      toast({ title: "Failed to save address", description: err.message, variant: "destructive" });
    }
  });

  const markFulfilledMutation = useMutation({
    mutationFn: async (projectId: string) => {
      return apiRequest("POST", `/api/projects/${projectId}/fulfill`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/organizations", org?.id, "projects"] });
      toast({ title: "Project marked as fulfilled" });
    },
    onError: (err: Error) => {
      toast({ title: "Failed to mark as fulfilled", description: err.message, variant: "destructive" });
    }
  });

  // Helper to check if project needs address
  const projectNeedsAddress = (project: Project) => {
    // Project needs address if:
    // 1. Organization requires admin address
    // 2. Project is finalized (status = finalized/completed OR has creditDeductedAt)
    // 3. Address is incomplete (missing any required field)
    // 4. Not already fulfilled
    if (project.fulfilledAt) return false;
    const isFinalized = project.status === "finalized" || 
                        project.status === "completed" || 
                        !!project.creditDeductedAt;
    const hasCompleteAddress = project.recipientAddressStreet && 
                               project.recipientAddressCity && 
                               project.recipientAddressState && 
                               project.recipientAddressZip;
    return isFinalized && !hasCompleteAddress && org?.requireAdminAddress;
  };

  // Helper to check if project is awaiting fulfillment
  const projectAwaitingFulfillment = (project: Project) => {
    if (project.fulfilledAt) return false;
    const isFinalized = project.status === "finalized" || 
                        project.status === "completed" || 
                        !!project.creditDeductedAt;
    const hasCompleteAddress = project.recipientAddressStreet && 
                               project.recipientAddressCity && 
                               project.recipientAddressState && 
                               project.recipientAddressZip;
    return isFinalized && hasCompleteAddress;
  };

  // Projects needing attention (finalized without address)
  const projectsNeedingAttention = projects?.filter(projectNeedsAddress) || [];

  // Logo upload state and ref
  const logoInputRef = useRef<HTMLInputElement>(null);
  const [logoPreview, setLogoPreview] = useState<string | null>(null);
  const [isUploadingLogo, setIsUploadingLogo] = useState(false);
  
  // Settings form state
  const [settingsForm, setSettingsForm] = useState({
    name: "",
    primaryColor: "#0066FF",
    secondaryColor: "#00D4FF",
    backgroundColor: "#FFFFFF",
    textColor: "#000000",
    useGradientBackground: false,
    welcomeMessage: "",
    requireAdminAddress: false,
    cardCreditsEnabled: false,
    cardCreditsTotal: 0,
    cardCreditsUsed: 0,
    defaultCoverImageUrl: "",
    hideVideoCardUpsell: false
  });
  
  // Default cover upload state
  const coverInputRef = useRef<HTMLInputElement>(null);
  const [isUploadingCover, setIsUploadingCover] = useState(false);
  
  // Buy credits state
  const [showBuyCreditsDialog, setShowBuyCreditsDialog] = useState(false);
  const [buyCreditsAmount, setBuyCreditsAmount] = useState(100);
  
  const purchaseCreditsMutation = useMutation({
    mutationFn: async (credits: number) => {
      const res = await apiRequest("POST", `/api/organizations/${org?.id}/purchase-credits`, { credits });
      return res.json();
    },
    onSuccess: (data) => {
      if (data.granted) {
        toast({ title: "Credits granted", description: data.message });
        setShowBuyCreditsDialog(false);
        queryClient.invalidateQueries({ queryKey: ["/api/organizations", slug] });
      } else if (data.url) {
        window.location.href = data.url;
      }
    },
    onError: (error: Error) => {
      toast({ title: "Failed to initiate purchase", description: error.message, variant: "destructive" });
    }
  });
  
  // Initialize form when org loads or settings dialog opens
  const initializeSettingsForm = () => {
    if (org) {
      setSettingsForm({
        name: org.name,
        primaryColor: org.primaryColor || "#0066FF",
        secondaryColor: org.secondaryColor || "#00D4FF",
        backgroundColor: org.backgroundColor || "#FFFFFF",
        textColor: org.textColor || "#000000",
        useGradientBackground: org.useGradientBackground || false,
        welcomeMessage: org.welcomeMessage || "",
        requireAdminAddress: org.requireAdminAddress || false,
        cardCreditsEnabled: org.cardCreditsEnabled || false,
        cardCreditsTotal: org.cardCreditsTotal || 0,
        cardCreditsUsed: org.cardCreditsUsed || 0,
        defaultCoverImageUrl: (org as any).defaultCoverImageUrl || "",
        hideVideoCardUpsell: org.hideVideoCardUpsell || false
      });
    }
  };

  const handleLogoUpload = async (file: File) => {
    if (!org?.id) return;
    
    setIsUploadingLogo(true);
    try {
      const formData = new FormData();
      formData.append("logo", file);
      
      const response = await fetch(`/api/organizations/${org.id}/logo`, {
        method: "POST",
        body: formData,
        credentials: "include"
      });
      
      if (!response.ok) {
        throw new Error("Failed to upload logo");
      }
      
      const data = await response.json();
      queryClient.invalidateQueries({ queryKey: ["/api/organizations", slug] });
      setLogoPreview(null);
      toast({ title: "Logo uploaded successfully" });
    } catch (err) {
      toast({ title: "Failed to upload logo", variant: "destructive" });
    } finally {
      setIsUploadingLogo(false);
    }
  };

  const handleCoverUpload = async (file: File) => {
    if (!org?.id) return;
    
    setIsUploadingCover(true);
    try {
      const formData = new FormData();
      formData.append("cover", file);
      
      const response = await fetch(`/api/organizations/${org.id}/default-cover`, {
        method: "POST",
        body: formData,
        credentials: "include"
      });
      
      if (!response.ok) {
        throw new Error("Failed to upload cover");
      }
      
      const data = await response.json();
      queryClient.invalidateQueries({ queryKey: ["/api/organizations", slug] });
      setSettingsForm(s => ({ ...s, defaultCoverImageUrl: data.imageUrl }));
      toast({ title: "Default cover uploaded successfully" });
    } catch (err) {
      toast({ title: "Failed to upload cover", variant: "destructive" });
    } finally {
      setIsUploadingCover(false);
    }
  };

  if (orgLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <Loader2 className="w-8 h-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (!org) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="text-center">
          <h1 className="text-2xl font-bold mb-2">Organization not found</h1>
          <p className="text-muted-foreground mb-4">You may not have access to this organization.</p>
          <Link href="/">
            <Button>Go Home</Button>
          </Link>
        </div>
      </div>
    );
  }

  const statusColors: Record<string, string> = {
    collecting: "bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200",
    ready_to_finalize: "bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-200",
    finalized: "bg-purple-100 text-purple-800 dark:bg-purple-900 dark:text-purple-200",
    completed: "bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200",
  };

  const occasionTypes = [
    "Birthday", "Anniversary", "Work Anniversary", "Wedding", "Graduation", 
    "Retirement", "Baby Shower", "Valentines", "Mother's Day", "Father's Day",
    "Thank You", "Get Well Soon", "Farewell", "Other"
  ];

  return (
    <div className="min-h-screen bg-background">
      <header 
        className="border-b"
        style={{ 
          background: `linear-gradient(135deg, ${org.primaryColor}10, ${org.secondaryColor}10)` 
        }}
      >
        <div className="max-w-6xl mx-auto px-4 py-6">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-4">
              {org.logoUrl ? (
                <img src={org.logoUrl} alt={org.name} className="w-12 h-12 rounded-lg object-cover" />
              ) : (
                <div 
                  className="w-12 h-12 rounded-lg flex items-center justify-center"
                  style={{ background: `linear-gradient(135deg, ${org.primaryColor}, ${org.secondaryColor})` }}
                >
                  <Building2 className="w-6 h-6 text-white" />
                </div>
              )}
              <div>
                <h1 className="text-2xl font-bold">{org.name}</h1>
                <p className="text-muted-foreground text-sm">Organization Dashboard</p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              {isAdmin && (
              <Dialog open={showSettingsDialog} onOpenChange={(open) => {
                if (open) initializeSettingsForm();
                setShowSettingsDialog(open);
              }}>
                <DialogTrigger asChild>
                  <Button variant="outline" size="icon" data-testid="button-org-settings">
                    <Settings className="w-4 h-4" />
                  </Button>
                </DialogTrigger>
                <DialogContent className="sm:max-w-2xl max-h-[85dvh] flex flex-col overflow-hidden max-sm:top-auto max-sm:bottom-[env(safe-area-inset-bottom,0px)] max-sm:translate-y-0 max-sm:rounded-b-none max-sm:rounded-t-2xl max-sm:pt-[max(1.5rem,env(safe-area-inset-top,0px))]">
                  <DialogHeader>
                    <DialogTitle>Organization Settings</DialogTitle>
                    <DialogDescription>Update your organization branding and settings</DialogDescription>
                  </DialogHeader>
                  <div className="space-y-6 overflow-y-auto flex-1 pr-1">
                    <div>
                      <Label>Organization Logo</Label>
                      <div className="flex items-center gap-4 mt-2">
                        {(logoPreview || org.logoUrl) ? (
                          <img 
                            src={logoPreview || org.logoUrl || ""} 
                            alt="Logo preview" 
                            className="w-12 h-12 rounded-lg object-cover border"
                          />
                        ) : (
                          <div 
                            className="w-12 h-12 rounded-lg flex items-center justify-center border-2 border-dashed"
                            style={{ borderColor: org.primaryColor }}
                          >
                            <ImageIcon className="w-5 h-5 text-muted-foreground" />
                          </div>
                        )}
                        <div className="flex-1">
                          <input
                            ref={logoInputRef}
                            type="file"
                            accept="image/*"
                            className="hidden"
                            onChange={(e) => {
                              const file = e.target.files?.[0];
                              if (file) {
                                setLogoPreview(URL.createObjectURL(file));
                                handleLogoUpload(file);
                              }
                            }}
                          />
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => logoInputRef.current?.click()}
                            disabled={isUploadingLogo}
                            data-testid="button-upload-logo"
                          >
                            {isUploadingLogo ? (
                              <><Loader2 className="w-4 h-4 mr-2 animate-spin" /> Uploading...</>
                            ) : (
                              <><Upload className="w-4 h-4 mr-2" /> Upload Logo</>
                            )}
                          </Button>
                          <p className="text-xs text-muted-foreground mt-1">Recommended: 200x200px, PNG or JPG</p>
                        </div>
                      </div>
                    </div>
                    
                    <div className="border-t pt-4 mt-4">
                      <Label className="text-sm font-medium">Default Project Cover</Label>
                      <p className="text-xs text-muted-foreground mb-3">
                        This image will be used as the default cover for all projects created in your organization
                      </p>
                      <div className="flex items-center gap-4">
                        <div className="w-20 h-36 rounded-lg border bg-muted/30 flex items-center justify-center overflow-hidden">
                          {settingsForm.defaultCoverImageUrl ? (
                            <img 
                              src={settingsForm.defaultCoverImageUrl} 
                              alt="Default cover" 
                              className="w-full h-full object-cover"
                            />
                          ) : org?.logoUrl ? (
                            <div className="w-full h-full bg-white flex items-center justify-center p-2">
                              <img src={org.logoUrl} alt="Logo" className="max-w-full max-h-12" />
                            </div>
                          ) : (
                            <span className="text-xs text-muted-foreground text-center px-2">No cover set</span>
                          )}
                        </div>
                        <div>
                          <input
                            ref={coverInputRef}
                            type="file"
                            accept="image/*"
                            className="hidden"
                            onChange={(e) => {
                              const file = e.target.files?.[0];
                              if (file) {
                                handleCoverUpload(file);
                              }
                            }}
                          />
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => coverInputRef.current?.click()}
                            disabled={isUploadingCover}
                            data-testid="button-upload-cover"
                          >
                            {isUploadingCover ? (
                              <><Loader2 className="w-4 h-4 mr-2 animate-spin" /> Uploading...</>
                            ) : (
                              <><Upload className="w-4 h-4 mr-2" /> Upload Cover</>
                            )}
                          </Button>
                          <p className="text-xs text-muted-foreground mt-1">Recommended: 1080x1920px (9:16 ratio)</p>
                        </div>
                      </div>
                    </div>

                    <div>
                      <Label>Organization Name</Label>
                      <Input 
                        value={settingsForm.name} 
                        onChange={(e) => setSettingsForm(s => ({ ...s, name: e.target.value }))}
                      />
                    </div>
                    
                    <div className="space-y-3">
                      <Label className="text-sm font-medium">Contributor Page Colors</Label>
                      <div className="grid grid-cols-3 gap-2 sm:gap-3">
                        <div className="space-y-1">
                          <Label className="text-xs text-muted-foreground">Background</Label>
                          <Input 
                            type="color" 
                            value={settingsForm.backgroundColor} 
                            onChange={(e) => setSettingsForm(s => ({ ...s, backgroundColor: e.target.value }))}
                            className="h-14 w-full cursor-pointer" 
                          />
                        </div>
                        <div className="space-y-1">
                          <Label className="text-xs text-muted-foreground">Text</Label>
                          <Input 
                            type="color" 
                            value={settingsForm.textColor} 
                            onChange={(e) => setSettingsForm(s => ({ ...s, textColor: e.target.value }))}
                            className="h-14 w-full cursor-pointer" 
                          />
                        </div>
                        <div className="space-y-1">
                          <Label className="text-xs text-muted-foreground">Accent</Label>
                          <Input 
                            type="color" 
                            value={settingsForm.primaryColor} 
                            onChange={(e) => setSettingsForm(s => ({ ...s, primaryColor: e.target.value }))}
                            className="h-14 w-full cursor-pointer" 
                          />
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <Checkbox 
                          id="org-use-gradient" 
                          checked={settingsForm.useGradientBackground}
                          onCheckedChange={(checked) => setSettingsForm(s => ({ ...s, useGradientBackground: !!checked }))}
                        />
                        <Label htmlFor="org-use-gradient" className="text-sm cursor-pointer">
                          Use gradient background
                        </Label>
                      </div>
                    </div>
                    
                    <div>
                      <Label>Welcome Message</Label>
                      <Textarea 
                        value={settingsForm.welcomeMessage} 
                        onChange={(e) => setSettingsForm(s => ({ ...s, welcomeMessage: e.target.value }))}
                        placeholder="Custom message shown to contributors"
                      />
                    </div>
                    
                    <div className="border-t pt-4 mt-4 space-y-4">
                      <Label className="text-sm font-medium">Fulfillment Settings</Label>
                      
                      <div className="flex items-center gap-2">
                        <Checkbox 
                          id="require-admin-address" 
                          checked={settingsForm.requireAdminAddress}
                          onCheckedChange={(checked) => setSettingsForm(s => ({ ...s, requireAdminAddress: !!checked }))}
                        />
                        <Label htmlFor="require-admin-address" className="text-sm cursor-pointer">
                          Require admin to enter recipient address before fulfillment
                        </Label>
                      </div>
                      
                      <div className="flex items-center gap-2">
                        <Checkbox 
                          id="hide-video-card-upsell" 
                          checked={settingsForm.hideVideoCardUpsell}
                          onCheckedChange={(checked) => setSettingsForm(s => ({ ...s, hideVideoCardUpsell: !!checked }))}
                          data-testid="checkbox-hide-video-card-upsell"
                        />
                        <Label htmlFor="hide-video-card-upsell" className="text-sm cursor-pointer">
                          Hide Video Card preorder step during project creation
                        </Label>
                      </div>
                      
                      <div className="space-y-3">
                        <div className="flex items-start gap-3">
                          <Checkbox 
                            id="card-credits-enabled" 
                            checked={settingsForm.cardCreditsEnabled}
                            onCheckedChange={(checked) => setSettingsForm(s => ({ ...s, cardCreditsEnabled: !!checked }))}
                            className="mt-0.5"
                          />
                          <div>
                            <Label htmlFor="card-credits-enabled" className="text-sm cursor-pointer">
                              Enable credit balance
                            </Label>
                            <p className="text-xs text-muted-foreground mt-0.5">
                              1 credit = $1 (Video Card = 100 credits)
                            </p>
                          </div>
                        </div>
                        
                        {settingsForm.cardCreditsEnabled && (
                          <div className="ml-7 space-y-3 p-3 bg-muted/30 rounded-lg">
                            <div className="flex flex-col gap-2 text-sm">
                              <div className="flex justify-between">
                                <span className="text-muted-foreground">Total Credits:</span>
                                <span className="font-medium">${settingsForm.cardCreditsTotal}</span>
                              </div>
                              <div className="flex justify-between">
                                <span className="text-muted-foreground">Used:</span>
                                <span className="font-medium">${settingsForm.cardCreditsUsed}</span>
                              </div>
                              <div className="flex justify-between">
                                <span className="text-muted-foreground">Remaining:</span>
                                <span className={`font-medium ${Math.max(0, settingsForm.cardCreditsTotal - settingsForm.cardCreditsUsed) > 0 ? 'text-green-600' : 'text-red-600'}`}>
                                  ${Math.max(0, settingsForm.cardCreditsTotal - settingsForm.cardCreditsUsed)}
                                </span>
                              </div>
                            </div>
                            <Button 
                              type="button"
                              variant="outline"
                              size="sm"
                              className="w-full"
                              onClick={() => {
                                setShowSettingsDialog(false);
                                setShowBuyCreditsDialog(true);
                              }}
                              data-testid="button-buy-credits-settings"
                            >
                              <CreditCard className="w-4 h-4 mr-2" />
                              Buy More Credits
                            </Button>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                  <DialogFooter className="border-t pt-4 flex-shrink-0">
                    <Button 
                      onClick={() => {
                        updateOrgMutation.mutate({
                          name: settingsForm.name,
                          primaryColor: settingsForm.primaryColor,
                          secondaryColor: settingsForm.secondaryColor,
                          backgroundColor: settingsForm.backgroundColor,
                          textColor: settingsForm.textColor,
                          useGradientBackground: settingsForm.useGradientBackground,
                          welcomeMessage: settingsForm.welcomeMessage,
                          requireAdminAddress: settingsForm.requireAdminAddress,
                          cardCreditsEnabled: settingsForm.cardCreditsEnabled,
                          hideVideoCardUpsell: settingsForm.hideVideoCardUpsell
                        });
                      }}
                      disabled={updateOrgMutation.isPending}
                    >
                      {updateOrgMutation.isPending && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
                      Save Changes
                    </Button>
                  </DialogFooter>
                </DialogContent>
              </Dialog>
              )}
            </div>
          </div>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 py-8 pb-24">
        {/* Parent Org Banner - shown when this is a child org */}
        {org.parentOrganizationId && parentOrg && (
          <div className="mb-6 p-3 bg-muted/50 rounded-lg flex items-center gap-3" data-testid="banner-parent-org">
            <Network className="w-4 h-4 text-muted-foreground" />
            <span className="text-sm text-muted-foreground">
              Part of{" "}
              <Link href={`/org/${parentOrg.slug}`}>
                <span className="font-medium text-foreground underline underline-offset-2 cursor-pointer" data-testid="link-parent-org">
                  {parentOrg.name}
                </span>
              </Link>
            </span>
          </div>
        )}

        {/* Needs Attention Section - Finalized projects without shipping address */}
        {isAdmin && projectsNeedingAttention.length > 0 && (
          <div className="mb-8">
            <div className="flex items-center gap-2 mb-4">
              <AlertTriangle className="w-5 h-5 text-orange-500" />
              <h2 className="text-xl font-semibold">Needs Attention</h2>
              <Badge variant="outline" className="border-orange-500 text-orange-600">
                {projectsNeedingAttention.length} project{projectsNeedingAttention.length !== 1 ? "s" : ""}
              </Badge>
            </div>
            <Card className="border-orange-300 bg-orange-50 dark:bg-orange-950/20">
              <CardContent className="p-4">
                <p className="text-sm text-muted-foreground mb-4">
                  These finalized projects need shipping addresses before cards can be sent.
                </p>
                <div className="space-y-3">
                  {projectsNeedingAttention.map((project) => (
                    <div 
                      key={project.id} 
                      className="flex items-center justify-between p-3 bg-background rounded-lg border"
                    >
                      <div className="flex items-center gap-3">
                        <MapPin className="w-5 h-5 text-orange-500" />
                        <div>
                          <h3 className="font-medium">{project.recipientFullName}</h3>
                          <p className="text-sm text-muted-foreground">{project.occasionType}</p>
                        </div>
                      </div>
                      <Button
                        onClick={() => {
                          setAddressProject(project);
                          setAddressForm({
                            street: project.recipientAddressStreet || "",
                            city: project.recipientAddressCity || "",
                            state: project.recipientAddressState || "",
                            zip: project.recipientAddressZip || "",
                            country: project.recipientAddressCountry || "US"
                          });
                        }}
                        data-testid={`button-add-address-${project.id}`}
                      >
                        <MapPin className="w-4 h-4 mr-2" />
                        Add Address
                      </Button>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          </div>
        )}

        {/* Sub-Organizations Section - only for parent orgs with admin access */}
        {isAdmin && !org.parentOrganizationId && (
          <div className="mb-8">
            <div className="flex items-center justify-between mb-4 flex-wrap gap-2">
              <div className="flex items-center gap-2">
                <Network className="w-5 h-5 text-muted-foreground" />
                <h2 className="text-xl font-semibold">Sub-Organizations</h2>
                {childOrgs && childOrgs.length > 0 && (
                  <Badge variant="secondary">{childOrgs.length}</Badge>
                )}
              </div>
              <Button
                onClick={() => setShowCreateSubOrgDialog(true)}
                data-testid="button-create-sub-org"
              >
                <Plus className="w-4 h-4 mr-2" />
                Create Sub-Org
              </Button>
            </div>

            {childOrgsLoading ? (
              <div className="flex items-center justify-center py-8">
                <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
              </div>
            ) : childOrgs && childOrgs.length > 0 ? (
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {childOrgs.map((child) => {
                  const creditsAvailable = Math.max(0, child.cardCreditsTotal - child.cardCreditsUsed);
                  const creditPercent = child.cardCreditsTotal > 0 ? (child.cardCreditsUsed / child.cardCreditsTotal) * 100 : 0;
                  return (
                    <Card key={child.id} className="hover-elevate" data-testid={`card-child-org-${child.id}`}>
                      <CardContent className="p-4">
                        <div className="flex items-start justify-between gap-2 mb-3">
                          <Link href={`/org/${child.slug}`}>
                            <div className="cursor-pointer">
                              <div className="flex items-center gap-2">
                                {child.logoUrl ? (
                                  <img src={child.logoUrl} alt={child.name} className="w-8 h-8 rounded-md object-cover" />
                                ) : (
                                  <div
                                    className="w-8 h-8 rounded-md flex items-center justify-center"
                                    style={{ background: `linear-gradient(135deg, ${child.primaryColor}, ${child.secondaryColor})` }}
                                  >
                                    <Building2 className="w-4 h-4 text-white" />
                                  </div>
                                )}
                                <div>
                                  <h3 className="font-medium text-sm" data-testid={`text-child-org-name-${child.id}`}>{child.name}</h3>
                                  <p className="text-xs text-muted-foreground">/{child.slug}</p>
                                </div>
                              </div>
                            </div>
                          </Link>
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => {
                              setCreditAllocation({ childId: child.id, credits: 0 });
                              setShowCreditAllocationDialog(true);
                            }}
                            data-testid={`button-manage-credits-${child.id}`}
                          >
                            <CreditCard className="w-3 h-3 mr-1" />
                            Credits
                          </Button>
                        </div>

                        <div className="flex items-center gap-3 text-xs text-muted-foreground mb-3">
                          <span className="flex items-center gap-1" data-testid={`text-child-members-${child.id}`}>
                            <Users className="w-3 h-3" />
                            {child.memberCount} members
                          </span>
                          <span className="flex items-center gap-1" data-testid={`text-child-projects-${child.id}`}>
                            <Video className="w-3 h-3" />
                            {child.projectCount} projects
                          </span>
                        </div>

                        {child.cardCreditsEnabled && (
                          <div className="space-y-1.5">
                            <div className="flex items-center justify-between text-xs">
                              <span className="text-muted-foreground" data-testid={`text-child-credits-${child.id}`}>
                                {child.cardCreditsUsed} / {child.cardCreditsTotal} credits used
                              </span>
                              <span className="font-medium">{creditsAvailable} available</span>
                            </div>
                            <Progress value={creditPercent} className="h-1.5" />
                          </div>
                        )}

                        <div className="mt-3 pt-3 border-t">
                          <Link href={`/org/${child.slug}`}>
                            <Button variant="ghost" size="sm" className="w-full" data-testid={`button-view-child-org-${child.id}`}>
                              View Dashboard
                              <ChevronRight className="w-4 h-4 ml-1" />
                            </Button>
                          </Link>
                        </div>
                      </CardContent>
                    </Card>
                  );
                })}
              </div>
            ) : (
              <Card>
                <CardContent className="p-6 text-center">
                  <Network className="w-8 h-8 mx-auto text-muted-foreground mb-2" />
                  <p className="text-sm text-muted-foreground">No sub-organizations yet</p>
                  <p className="text-xs text-muted-foreground mt-1">Create a sub-organization to manage teams and allocate credits</p>
                </CardContent>
              </Card>
            )}
          </div>
        )}

        {/* Create Sub-Org Dialog */}
        <Dialog open={showCreateSubOrgDialog} onOpenChange={setShowCreateSubOrgDialog}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Create Sub-Organization</DialogTitle>
              <DialogDescription>Create a new sub-organization under {org.name}</DialogDescription>
            </DialogHeader>
            <div className="space-y-4">
              <div>
                <Label>Organization Name</Label>
                <Input
                  value={newSubOrg.name}
                  onChange={(e) => {
                    const name = e.target.value;
                    setNewSubOrg(s => ({ ...s, name, slug: generateSlug(name) }));
                  }}
                  placeholder="e.g. Marketing Team"
                  data-testid="input-sub-org-name"
                />
              </div>
              <div>
                <Label>Slug</Label>
                <Input
                  value={newSubOrg.slug}
                  onChange={(e) => setNewSubOrg(s => ({ ...s, slug: e.target.value }))}
                  placeholder="e.g. marketing-team"
                  data-testid="input-sub-org-slug"
                />
                <p className="text-xs text-muted-foreground mt-1">URL-friendly identifier (auto-generated from name)</p>
              </div>
              <div>
                <Label>Admin Email (optional)</Label>
                <Input
                  type="email"
                  value={newSubOrg.adminEmail}
                  onChange={(e) => setNewSubOrg(s => ({ ...s, adminEmail: e.target.value }))}
                  placeholder="admin@example.com"
                  data-testid="input-sub-org-admin-email"
                />
                <p className="text-xs text-muted-foreground mt-1">Invite an admin for this sub-organization</p>
              </div>
            </div>
            <DialogFooter>
              <Button
                variant="outline"
                onClick={() => setShowCreateSubOrgDialog(false)}
                data-testid="button-cancel-sub-org"
              >
                Cancel
              </Button>
              <Button
                onClick={() => createSubOrgMutation.mutate({
                  name: newSubOrg.name,
                  slug: newSubOrg.slug,
                  adminEmail: newSubOrg.adminEmail || undefined,
                })}
                disabled={!newSubOrg.name || !newSubOrg.slug || createSubOrgMutation.isPending}
                data-testid="button-submit-sub-org"
              >
                {createSubOrgMutation.isPending && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
                Create Sub-Org
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {/* Credit Allocation Dialog */}
        <Dialog open={showCreditAllocationDialog} onOpenChange={setShowCreditAllocationDialog}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Manage Credits</DialogTitle>
              <DialogDescription>Allocate or revoke credits for a sub-organization</DialogDescription>
            </DialogHeader>
            <div className="space-y-4">
              <div className="p-3 bg-muted/30 rounded-lg text-sm">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Parent Available Balance:</span>
                  <span className="font-medium" data-testid="text-parent-available-credits">
                    {Math.max(0, (org.cardCreditsTotal || 0) - (org.cardCreditsUsed || 0))} credits
                  </span>
                </div>
              </div>
              <div>
                <Label>Sub-Organization</Label>
                <Select
                  value={creditAllocation.childId}
                  onValueChange={(v) => setCreditAllocation(s => ({ ...s, childId: v }))}
                >
                  <SelectTrigger data-testid="select-credit-child-org">
                    <SelectValue placeholder="Select sub-organization" />
                  </SelectTrigger>
                  <SelectContent>
                    {childOrgs?.map((child) => (
                      <SelectItem key={child.id} value={child.id}>{child.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              {creditAllocation.childId && (() => {
                const selectedChild = childOrgs?.find(c => c.id === creditAllocation.childId);
                if (!selectedChild) return null;
                return (
                  <div className="p-3 bg-muted/30 rounded-lg text-sm space-y-1">
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Current Total:</span>
                      <span>{selectedChild.cardCreditsTotal} credits</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Used:</span>
                      <span>{selectedChild.cardCreditsUsed} credits</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Available:</span>
                      <span className="font-medium">{Math.max(0, selectedChild.cardCreditsTotal - selectedChild.cardCreditsUsed)} credits</span>
                    </div>
                  </div>
                );
              })()}
              <div>
                <Label>Credit Amount</Label>
                <Input
                  type="number"
                  min="1"
                  value={creditAllocation.credits || ""}
                  onChange={(e) => setCreditAllocation(s => ({ ...s, credits: parseInt(e.target.value, 10) || 0 }))}
                  placeholder="Enter credit amount"
                  data-testid="input-credit-amount"
                />
              </div>
            </div>
            <DialogFooter className="flex-wrap gap-2">
              <Button
                variant="outline"
                onClick={() => {
                  if (!creditAllocation.childId || creditAllocation.credits <= 0) return;
                  revokeCreditsMutation.mutate({
                    childId: creditAllocation.childId,
                    credits: creditAllocation.credits,
                  });
                }}
                disabled={!creditAllocation.childId || creditAllocation.credits <= 0 || revokeCreditsMutation.isPending}
                data-testid="button-revoke-credits"
              >
                {revokeCreditsMutation.isPending && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
                Revoke Credits
              </Button>
              <Button
                onClick={() => {
                  if (!creditAllocation.childId || creditAllocation.credits <= 0) return;
                  allocateCreditsMutation.mutate({
                    childId: creditAllocation.childId,
                    credits: creditAllocation.credits,
                  });
                }}
                disabled={!creditAllocation.childId || creditAllocation.credits <= 0 || allocateCreditsMutation.isPending}
                data-testid="button-allocate-credits"
              >
                {allocateCreditsMutation.isPending && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
                Allocate Credits
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {/* Projects Section - At Top */}
        <div className="mb-8">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-xl font-semibold">Projects</h2>
            {isAdmin && (
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                onClick={() => {
                  const link = `${window.location.origin}/create?org=${org.slug}`;
                  copyToClipboard(link);
                  setLinkCopied(true);
                  toast({ title: "Link copied!", description: "Share this with your team to create projects" });
                  setTimeout(() => setLinkCopied(false), 2000);
                }}
                data-testid="button-copy-org-link"
              >
                {linkCopied ? <Check className="w-4 h-4 mr-2" /> : <Copy className="w-4 h-4 mr-2" />}
                {linkCopied ? "Copied!" : "Copy Link"}
              </Button>
            <Dialog open={showNewProjectDialog} onOpenChange={setShowNewProjectDialog}>
              <DialogTrigger asChild>
                <Button data-testid="button-new-org-project">
                  <Plus className="w-4 h-4 mr-2" />
                  New Project
                </Button>
              </DialogTrigger>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>Create New Project</DialogTitle>
                  <DialogDescription>Create a new video gift project for this organization</DialogDescription>
                </DialogHeader>
                <div className="space-y-4">
                  <div>
                    <Label>Recipient Name</Label>
                    <Input 
                      value={newProject.recipientFullName}
                      onChange={(e) => setNewProject({ ...newProject, recipientFullName: e.target.value })}
                      placeholder="Who is this gift for?"
                    />
                  </div>
                  <div>
                    <Label>Occasion</Label>
                    <Select 
                      value={newProject.occasionType}
                      onValueChange={(v) => setNewProject({ ...newProject, occasionType: v, years: "" })}
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {occasionTypes.map(type => (
                          <SelectItem key={type} value={type}>{type}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  {(newProject.occasionType === "Birthday" || newProject.occasionType === "Anniversary" || newProject.occasionType === "Work Anniversary") && (
                    <div>
                      <Label>How many years?</Label>
                      <Input
                        type="number"
                        min="1"
                        max="150"
                        value={newProject.years}
                        onChange={(e) => setNewProject({ ...newProject, years: e.target.value })}
                        placeholder={newProject.occasionType === "Birthday" ? "e.g., 50" : "e.g., 25"}
                        data-testid="input-years"
                      />
                      <p className="text-xs text-muted-foreground mt-1">
                        {newProject.occasionType === "Birthday" 
                          ? "Enter the age being celebrated" 
                          : "Enter the number of years being celebrated"}
                      </p>
                    </div>
                  )}
                  <div>
                    <Label>Deadline</Label>
                    <Popover>
                      <PopoverTrigger asChild>
                        <Button
                          variant="outline"
                          size="sm"
                          className="w-full justify-start text-left font-normal h-9"
                          data-testid="button-deadline-picker"
                        >
                          <Calendar className="mr-2 h-4 w-4 shrink-0" />
                          <span className="truncate">
                            {newProject.deliveryDeadline 
                              ? format(parseISO(newProject.deliveryDeadline), "PPP")
                              : "Pick a date"}
                          </span>
                        </Button>
                      </PopoverTrigger>
                      <PopoverContent className="w-auto p-0" align="start">
                        <CalendarComponent
                          mode="single"
                          selected={newProject.deliveryDeadline ? parseISO(newProject.deliveryDeadline) : undefined}
                          onSelect={(date) => setNewProject({ 
                            ...newProject, 
                            deliveryDeadline: date ? format(date, "yyyy-MM-dd") : "" 
                          })}
                          disabled={(date) => date < startOfDay(new Date())}
                          initialFocus
                          className="text-sm scale-90 origin-top-left"
                        />
                      </PopoverContent>
                    </Popover>
                  </div>
                  <div>
                    <Label>Message to Contributors</Label>
                    <Textarea 
                      value={newProject.message}
                      onChange={(e) => setNewProject({ ...newProject, message: e.target.value })}
                      placeholder="Optional message for contributors"
                    />
                  </div>
                </div>
                <DialogFooter>
                  <Button 
                    onClick={() => createProjectMutation.mutate(newProject)}
                    disabled={createProjectMutation.isPending || !newProject.recipientFullName}
                  >
                    {createProjectMutation.isPending && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
                    Create Project
                  </Button>
                </DialogFooter>
              </DialogContent>
            </Dialog>
            </div>
            )}
          </div>

          {projectsLoading ? (
            <div className="flex items-center justify-center py-12">
              <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
            </div>
          ) : projects?.length === 0 ? (
            <Card>
              <CardContent className="py-12 text-center">
                <Video className="w-12 h-12 mx-auto mb-4 text-muted-foreground" />
                <h3 className="font-medium mb-2">No projects yet</h3>
                <p className="text-muted-foreground text-sm mb-4">
                  {isAdmin ? "Create your first project to start collecting videos" : "No projects have been created yet"}
                </p>
                {isAdmin && (
                <Button onClick={() => setShowNewProjectDialog(true)}>
                  <Plus className="w-4 h-4 mr-2" />
                  Create Project
                </Button>
                )}
              </CardContent>
            </Card>
          ) : (
            <div className="space-y-3">
              {projects?.map((project) => (
                <Card key={project.id} className="hover-elevate">
                  <CardContent className="p-4">
                    <div className="flex items-center justify-between gap-2">
                      <Link href={`/project/${project.id}`} className="flex-1 min-w-0 cursor-pointer">
                        <div className="flex items-center gap-2 mb-1">
                          <h3 className="font-medium truncate">{project.recipientFullName}</h3>
                          <Badge variant="secondary" className="text-xs">
                            {project.occasionType}
                          </Badge>
                          <Badge className={statusColors[project.status] || "bg-gray-100"}>
                            {project.status.replace(/_/g, " ")}
                          </Badge>
                          {projectNeedsAddress(project) ? (
                            <Badge variant="outline" className="border-orange-500 text-orange-600 text-xs">
                              <MapPin className="w-3 h-3 mr-1" />
                              Needs Address
                            </Badge>
                          ) : project.fulfilledAt ? (
                            <Badge variant="outline" className="border-green-500 text-green-600 text-xs">
                              <Check className="w-3 h-3 mr-1" />
                              Fulfilled
                            </Badge>
                          ) : projectAwaitingFulfillment(project) ? (
                            <Badge variant="outline" className="border-purple-500 text-purple-600 text-xs">
                              Awaiting Fulfillment
                            </Badge>
                          ) : null}
                        </div>
                        <div className="flex items-center gap-4 text-sm text-muted-foreground">
                          <span className="flex items-center gap-1">
                            <Video className="w-3 h-3" />
                            {project.submissionCount} videos
                          </span>
                          {project.deliveryDeadline && (
                            <span className="flex items-center gap-1">
                              <Calendar className="w-3 h-3" />
                              {format(parseISO(project.deliveryDeadline), "MMM d, yyyy")}
                            </span>
                          )}
                        </div>
                      </Link>
                      <div className="flex items-center gap-2">
                        {isAdmin && projectAwaitingFulfillment(project) && (
                          <Button
                            size="sm"
                            variant="outline"
                            className="text-green-600 border-green-500 hover:bg-green-50"
                            onClick={(e) => {
                              e.preventDefault();
                              e.stopPropagation();
                              markFulfilledMutation.mutate(project.id);
                            }}
                            disabled={markFulfilledMutation.isPending}
                            data-testid={`button-fulfill-project-${project.id}`}
                          >
                            {markFulfilledMutation.isPending ? (
                              <Loader2 className="w-3 h-3 mr-1 animate-spin" />
                            ) : (
                              <Check className="w-3 h-3 mr-1" />
                            )}
                            Mark Fulfilled
                          </Button>
                        )}
                        {isAdmin && (
                          <Button
                            size="icon"
                            variant="ghost"
                            className="text-muted-foreground hover:text-destructive"
                            onClick={(e) => {
                              e.preventDefault();
                              e.stopPropagation();
                              setProjectToDelete(project);
                            }}
                            data-testid={`button-delete-project-${project.id}`}
                          >
                            <Trash2 className="w-4 h-4" />
                          </Button>
                        )}
                        <Link href={`/project/${project.id}`}>
                          <ChevronRight className="w-5 h-5 text-muted-foreground" />
                        </Link>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </div>

        {/* Stats Cards */}
        <div className="grid md:grid-cols-3 gap-6 mb-8">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between gap-2 pb-2">
              <CardTitle className="text-sm font-medium">Total Projects</CardTitle>
              <Video className="w-4 h-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{projects?.length || 0}</div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between gap-2 pb-2">
              <CardTitle className="text-sm font-medium">Total Videos</CardTitle>
              <Video className="w-4 h-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">
                {projects?.reduce((sum, p) => sum + p.submissionCount, 0) || 0}
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between gap-2 pb-2">
              <CardTitle className="text-sm font-medium">Team Members</CardTitle>
              <Users className="w-4 h-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{members?.length || 0}</div>
            </CardContent>
          </Card>
        </div>

        {/* Prepaid Quota Section */}
        {quota && (quota.prepaidVideos > 0 || quota.prepaidKeepsakes > 0) && (
          <div className="grid md:grid-cols-2 gap-6 mb-8">
            <Card className={quota.remainingVideos <= 10 && quota.remainingVideos > 0 ? "border-yellow-500" : quota.remainingVideos === 0 && quota.prepaidVideos > 0 ? "border-red-500" : ""}>
              <CardHeader className="flex flex-row items-center justify-between gap-2 pb-2">
                <CardTitle className="text-sm font-medium flex items-center gap-2">
                  <Package className="w-4 h-4" />
                  Prepaid Video Compilations
                </CardTitle>
                {quota.remainingVideos <= 10 && quota.remainingVideos > 0 && (
                  <Badge variant="outline" className="border-yellow-500 text-yellow-600">
                    <AlertTriangle className="w-3 h-3 mr-1" />
                    Low
                  </Badge>
                )}
                {quota.remainingVideos === 0 && quota.prepaidVideos > 0 && (
                  <Badge variant="destructive">
                    <AlertTriangle className="w-3 h-3 mr-1" />
                    Depleted
                  </Badge>
                )}
              </CardHeader>
              <CardContent>
                <div className="space-y-2">
                  <div className="flex justify-between text-sm">
                    <span className="text-2xl font-bold">{quota.remainingVideos}</span>
                    <span className="text-muted-foreground">of {quota.prepaidVideos} remaining</span>
                  </div>
                  <Progress 
                    value={(quota.remainingVideos / quota.prepaidVideos) * 100} 
                    className="h-2"
                  />
                  <p className="text-xs text-muted-foreground">
                    {quota.usedVideos} used
                  </p>
                </div>
              </CardContent>
            </Card>

            <Card className={quota.remainingKeepsakes <= 10 && quota.remainingKeepsakes > 0 ? "border-yellow-500" : quota.remainingKeepsakes === 0 && quota.prepaidKeepsakes > 0 ? "border-red-500" : ""}>
              <CardHeader className="flex flex-row items-center justify-between gap-2 pb-2">
                <CardTitle className="text-sm font-medium flex items-center gap-2">
                  <CreditCard className="w-4 h-4" />
                  Prepaid Keepsake Cards
                </CardTitle>
                {quota.remainingKeepsakes <= 10 && quota.remainingKeepsakes > 0 && (
                  <Badge variant="outline" className="border-yellow-500 text-yellow-600">
                    <AlertTriangle className="w-3 h-3 mr-1" />
                    Low
                  </Badge>
                )}
                {quota.remainingKeepsakes === 0 && quota.prepaidKeepsakes > 0 && (
                  <Badge variant="destructive">
                    <AlertTriangle className="w-3 h-3 mr-1" />
                    Depleted
                  </Badge>
                )}
              </CardHeader>
              <CardContent>
                <div className="space-y-2">
                  <div className="flex justify-between text-sm">
                    <span className="text-2xl font-bold">{quota.remainingKeepsakes}</span>
                    <span className="text-muted-foreground">of {quota.prepaidKeepsakes} remaining</span>
                  </div>
                  <Progress 
                    value={(quota.remainingKeepsakes / quota.prepaidKeepsakes) * 100} 
                    className="h-2"
                  />
                  <p className="text-xs text-muted-foreground">
                    {quota.usedKeepsakes} used
                  </p>
                </div>
              </CardContent>
            </Card>
          </div>
        )}

        {/* Team Section */}
        <div className="mb-8">
          <div className="space-y-6">
            <div className="flex items-center justify-between">
              <h2 className="text-xl font-semibold">Team</h2>
              {isAdmin && (
              <Dialog open={showInviteDialog} onOpenChange={setShowInviteDialog}>
                <DialogTrigger asChild>
                  <Button variant="outline" size="sm" data-testid="button-invite-member">
                    <UserPlus className="w-4 h-4 mr-2" />
                    Invite
                  </Button>
                </DialogTrigger>
                <DialogContent>
                  <DialogHeader>
                    <DialogTitle>Invite Team Member</DialogTitle>
                    <DialogDescription>Add a new member to your organization</DialogDescription>
                  </DialogHeader>
                  <div className="space-y-4">
                    <div>
                      <Label>Email Address</Label>
                      <Input 
                        type="email"
                        value={inviteEmail}
                        onChange={(e) => setInviteEmail(e.target.value)}
                        placeholder="colleague@company.com"
                      />
                    </div>
                    <div>
                      <Label>Role</Label>
                      <Select value={inviteRole} onValueChange={setInviteRole}>
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="admin">Admin</SelectItem>
                          <SelectItem value="member">Member</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                  <DialogFooter>
                    <Button 
                      onClick={() => inviteMutation.mutate({ email: inviteEmail, role: inviteRole })}
                      disabled={inviteMutation.isPending || !inviteEmail}
                    >
                      {inviteMutation.isPending && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
                      Send Invite
                    </Button>
                  </DialogFooter>
                </DialogContent>
              </Dialog>
              )}
            </div>

            <Card>
              <CardContent className="p-4">
                <div className="space-y-3">
                  {members?.map((member) => (
                    <div key={member.id} className="flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-full bg-muted flex items-center justify-center">
                          <span className="text-sm font-medium">
                            {member.profile.fullName?.[0] || member.profile.email[0].toUpperCase()}
                          </span>
                        </div>
                        <div>
                          <p className="text-sm font-medium" data-testid={`text-member-name-${member.profileId}`}>
                            {member.profile.fullName || member.profile.email}
                          </p>
                          <div className="flex items-center gap-2">
                            <Badge variant="outline" className="text-xs" data-testid={`badge-member-role-${member.profileId}`}>
                              {member.role}
                            </Badge>
                          </div>
                        </div>
                      </div>
                      {isAdmin && member.profileId !== currentUser?.id && (
                        <Button
                          variant="ghost"
                          size="icon"
                          className="text-muted-foreground hover:text-destructive"
                          onClick={() => removeMemberMutation.mutate(member.profileId)}
                          data-testid={`button-remove-member-${member.profileId}`}
                        >
                          <Trash2 className="w-4 h-4" />
                        </Button>
                      )}
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      </main>

      {/* Delete Project Confirmation Dialog */}
      <Dialog open={!!projectToDelete} onOpenChange={(open) => !open && setProjectToDelete(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <AlertTriangle className="w-5 h-5 text-destructive" />
              Delete Project
            </DialogTitle>
            <DialogDescription>
              Are you sure you want to delete the project for <strong>{projectToDelete?.recipientFullName}</strong>? 
              This will permanently remove all videos and data associated with this project. This action cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2">
            <Button
              variant="outline"
              onClick={() => setProjectToDelete(null)}
              data-testid="button-cancel-delete"
            >
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={() => projectToDelete && deleteProjectMutation.mutate(projectToDelete.id)}
              disabled={deleteProjectMutation.isPending}
              data-testid="button-confirm-delete"
            >
              {deleteProjectMutation.isPending ? (
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
              ) : (
                <Trash2 className="w-4 h-4 mr-2" />
              )}
              Delete Project
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Add Shipping Address Dialog */}
      <Dialog open={!!addressProject} onOpenChange={(open) => !open && setAddressProject(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <MapPin className="w-5 h-5 text-primary" />
              Shipping Address
            </DialogTitle>
            <DialogDescription>
              Enter the shipping address for {addressProject?.recipientFullName}'s keepsake card.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <Label>Street Address</Label>
              <Input
                value={addressForm.street}
                onChange={(e) => setAddressForm({ ...addressForm, street: e.target.value })}
                placeholder="123 Main St"
                data-testid="input-address-street"
              />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label>City</Label>
                <Input
                  value={addressForm.city}
                  onChange={(e) => setAddressForm({ ...addressForm, city: e.target.value })}
                  placeholder="City"
                  data-testid="input-address-city"
                />
              </div>
              <div>
                <Label>State</Label>
                <Input
                  value={addressForm.state}
                  onChange={(e) => setAddressForm({ ...addressForm, state: e.target.value })}
                  placeholder="CA"
                  data-testid="input-address-state"
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label>ZIP Code</Label>
                <Input
                  value={addressForm.zip}
                  onChange={(e) => setAddressForm({ ...addressForm, zip: e.target.value })}
                  placeholder="90210"
                  data-testid="input-address-zip"
                />
              </div>
              <div>
                <Label>Country</Label>
                <Select 
                  value={addressForm.country} 
                  onValueChange={(v) => setAddressForm({ ...addressForm, country: v })}
                >
                  <SelectTrigger data-testid="select-address-country">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="US">United States</SelectItem>
                    <SelectItem value="CA">Canada</SelectItem>
                    <SelectItem value="UK">United Kingdom</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
          </div>
          <DialogFooter className="gap-2">
            <Button
              variant="outline"
              onClick={() => setAddressProject(null)}
              data-testid="button-cancel-address"
            >
              Cancel
            </Button>
            <Button
              onClick={() => addressProject && updateAddressMutation.mutate({
                projectId: addressProject.id,
                address: addressForm
              })}
              disabled={updateAddressMutation.isPending || !addressForm.street || !addressForm.city || !addressForm.state || !addressForm.zip}
              data-testid="button-save-address"
            >
              {updateAddressMutation.isPending ? (
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
              ) : (
                <Check className="w-4 h-4 mr-2" />
              )}
              Save Address
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Buy Credits Dialog */}
      {(() => {
        const superAdminEmails = ["info@103legacy.com", "support@103legacy.com"];
        const isSuperAdmin = currentUser?.email ? superAdminEmails.includes(currentUser.email.toLowerCase()) : false;
        console.log("[Credits UI] email:", currentUser?.email, "isSuperAdmin:", isSuperAdmin);
        return (
      <Dialog open={showBuyCreditsDialog} onOpenChange={setShowBuyCreditsDialog}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>{isSuperAdmin ? "Grant Credits" : "Purchase Credits"}</DialogTitle>
            <DialogDescription>
              {isSuperAdmin 
                ? "Grant free credits to this organization."
                : "Add credits to your organization balance. 1 credit = $1."}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label>Amount (credits)</Label>
              <Input 
                type="number"
                min={20}
                step={10}
                value={buyCreditsAmount}
                onChange={(e) => setBuyCreditsAmount(Math.max(20, parseInt(e.target.value) || 20))}
                className="w-full"
                data-testid="input-buy-credits-amount"
              />
              <p className="text-xs text-muted-foreground">Minimum 20 credits ($20)</p>
            </div>
            {!isSuperAdmin && (
            <div className="flex justify-between items-center p-3 bg-muted/50 rounded-lg">
              <span className="text-sm text-muted-foreground">Total charge:</span>
              <span className="text-lg font-bold">${buyCreditsAmount}</span>
            </div>
            )}
            {isSuperAdmin && (
            <div className="flex justify-between items-center p-3 bg-green-50 dark:bg-green-950/30 rounded-lg border border-green-200 dark:border-green-800">
              <span className="text-sm text-green-700 dark:text-green-400">Free grant (no charge)</span>
              <span className="text-lg font-bold text-green-600">{buyCreditsAmount} credits</span>
            </div>
            )}
            <div className="text-xs text-muted-foreground">
              <p>Credit pricing:</p>
              <ul className="list-disc ml-4 mt-1 space-y-0.5">
                <li>Standard Video = 20 credits</li>
                <li>Pro Edit = 35 credits</li>
                <li>Video Card = 100 credits</li>
              </ul>
            </div>
          </div>
          <DialogFooter>
            <Button 
              variant="outline" 
              onClick={() => setShowBuyCreditsDialog(false)}
              data-testid="button-cancel-buy-credits"
            >
              Cancel
            </Button>
            <Button 
              onClick={() => purchaseCreditsMutation.mutate(buyCreditsAmount)}
              disabled={purchaseCreditsMutation.isPending || buyCreditsAmount < 20}
              data-testid="button-confirm-buy-credits"
            >
              {purchaseCreditsMutation.isPending ? (
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
              ) : (
                <CreditCard className="w-4 h-4 mr-2" />
              )}
              {isSuperAdmin ? `Grant ${buyCreditsAmount} Credits` : `Pay $${buyCreditsAmount}`}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
        );
      })()}
    </div>
  );
}
