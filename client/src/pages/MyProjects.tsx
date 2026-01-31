import { useEffect, useState } from "react";
import { useLocation, Link } from "wouter";
import { useMutation, useQuery } from "@tanstack/react-query";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from "@/components/ui/dialog";
import { ArrowRight, Video, Plus, Heart, User, LogOut, Trash2, Loader2, Settings, Phone, Building2, ChevronRight, Pencil, Mail, CheckCircle } from "lucide-react";
import { useAuth, useLogout } from "@/hooks/use-auth";
import { motion } from "framer-motion";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";

interface Organization {
  id: string;
  name: string;
  slug: string;
  logoUrl: string | null;
  primaryColor: string;
  secondaryColor: string;
}

const statusLabels: Record<string, string> = {
  collecting: "Collecting Videos",
  ready_to_finalize: "Ready to Finalize",
  compiling: "Being Compiled",
  review_sent: "Review Sent",
  approved: "Approved",
  shipped: "Shipped",
  completed: "Completed",
};

export default function MyProjects() {
  const [, setLocation] = useLocation();
  const { user, projects, isAuthenticated, isLoading } = useAuth();
  const logout = useLogout();
  const { toast } = useToast();
  
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [projectToDelete, setProjectToDelete] = useState<{ id: string; name: string } | null>(null);
  const [showCreateOrgDialog, setShowCreateOrgDialog] = useState(false);
  const [newOrgName, setNewOrgName] = useState("");
  const [newOrgSlug, setNewOrgSlug] = useState("");
  const [editNameDialogOpen, setEditNameDialogOpen] = useState(false);
  const [editedName, setEditedName] = useState("");

  // Fetch user's organizations (API returns membership records with nested organization)
  const { data: organizationMemberships } = useQuery<Array<{ organization: Organization }>>({
    queryKey: ["/api/organizations"],
    enabled: isAuthenticated,
  });
  
  // Extract organizations from membership records
  const organizations = organizationMemberships?.map(m => m.organization).filter(Boolean);

  const createOrgMutation = useMutation({
    mutationFn: async (data: { name: string; slug: string }) => {
      const res = await apiRequest("POST", "/api/organizations", data);
      return res.json();
    },
    onSuccess: (org) => {
      queryClient.invalidateQueries({ queryKey: ["/api/organizations"] });
      setShowCreateOrgDialog(false);
      setNewOrgName("");
      setNewOrgSlug("");
      toast({ title: "Organization created!" });
      setLocation(`/org/${org.slug}`);
    },
    onError: (err: Error) => {
      toast({ title: "Failed to create organization", description: err.message, variant: "destructive" });
    }
  });

  const deleteMutation = useMutation({
    mutationFn: async (projectId: string) => {
      return apiRequest("DELETE", `/api/projects/${projectId}`);
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["/api/auth/me"] });
      toast({
        title: "Project deleted",
        description: "The project has been permanently removed.",
      });
      setDeleteDialogOpen(false);
      setProjectToDelete(null);
    },
    onError: (error: Error) => {
      toast({
        title: "Failed to delete",
        description: error.message || "Something went wrong. Please try again.",
        variant: "destructive",
      });
    },
  });

  const updateNameMutation = useMutation({
    mutationFn: async (fullName: string) => {
      const res = await apiRequest("PATCH", "/api/auth/profile", { fullName });
      return res.json();
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["/api/auth/me"] });
      toast({
        title: "Name updated",
        description: "Your name has been updated successfully.",
      });
      setEditNameDialogOpen(false);
    },
    onError: (error: Error) => {
      toast({
        title: "Failed to update name",
        description: error.message || "Something went wrong. Please try again.",
        variant: "destructive",
      });
    },
  });

  const handleDeleteClick = (e: React.MouseEvent, project: { id: string; recipientFullName: string; occasionType: string }) => {
    e.preventDefault();
    e.stopPropagation();
    setProjectToDelete({ id: project.id, name: `${project.recipientFullName}'s ${project.occasionType}` });
    setDeleteDialogOpen(true);
  };

  const confirmDelete = () => {
    if (projectToDelete) {
      deleteMutation.mutate(projectToDelete.id);
    }
  };

  // Redirect to login if not authenticated
  useEffect(() => {
    if (!isLoading && !isAuthenticated) {
      setLocation("/login?redirect=/my-projects");
    }
  }, [isLoading, isAuthenticated, setLocation]);

  if (isLoading) {
    return (
      <div className="min-h-screen bg-[#F7F3ED] dark:bg-[#0B0B0B] flex items-center justify-center">
        <motion.div 
          className="text-center"
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
        >
          <div className="w-16 h-16 mx-auto mb-4 rounded-full bg-[#C9A36A] flex items-center justify-center">
            <Heart className="w-8 h-8 text-white animate-pulse" />
          </div>
          <p className="text-gray-600 dark:text-gray-400">Loading your projects...</p>
        </motion.div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return null; // Will redirect
  }

  return (
    <div className="min-h-screen bg-[#F7F3ED] dark:bg-[#0B0B0B]">
      {/* Header */}
      <header className="sticky top-0 z-50 bg-[#F7F3ED]/95 dark:bg-[#0B0B0B]/95 backdrop-blur-md border-b border-[#C9A36A]/20">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 py-4 flex items-center justify-between">
          <Link href="/">
            <span className="text-xl font-semibold tracking-tight text-[#0B0B0B] dark:text-[#F7F3ED] cursor-pointer" data-testid="logo-header">
              103Legacy
            </span>
          </Link>
          
          {user && (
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
                onClick={() => {
                  logout.mutate();
                  setLocation("/");
                }}
                data-testid="button-logout"
              >
                <LogOut className="w-4 h-4" />
              </Button>
            </div>
          )}
        </div>
      </header>

      <main className="max-w-4xl mx-auto px-4 sm:px-6 py-8">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
        >
          {/* Page Title */}
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-8">
            <div>
              <h1 className="text-2xl sm:text-3xl font-bold text-[#0B0B0B] dark:text-[#F7F3ED]" data-testid="text-page-title">
                My Projects
              </h1>
              <p className="text-gray-600 dark:text-gray-400 mt-1">
                Select a project to continue or start a new one
              </p>
            </div>
            <Link href="/create">
              <Button 
                className="bg-[#C9A36A] hover:bg-[#B8925A] text-white shadow-lg"
                data-testid="button-create-new"
              >
                <Plus className="w-4 h-4 mr-2" />
                New Project
              </Button>
            </Link>
          </div>

          {/* Projects List */}
          {projects && projects.length > 0 ? (
            <div className="space-y-4">
              {projects.map((project, index) => (
                <motion.div
                  key={project.id}
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: index * 0.05 }}
                >
                  <Card className="bg-white dark:bg-[#1a1a1a] border-[#C9A36A]/20 hover-elevate cursor-pointer group">
                    <Link href={`/p/${project.id}`}>
                      <CardContent className="p-5">
                        <div className="flex items-center justify-between gap-4">
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-3">
                              <div className="w-10 h-10 rounded-full bg-[#C9A36A]/10 flex items-center justify-center flex-shrink-0">
                                <Heart className="w-5 h-5 text-[#C9A36A]" />
                              </div>
                              <div className="min-w-0">
                                <h3 className="font-semibold text-[#0B0B0B] dark:text-[#F7F3ED] truncate" data-testid={`text-project-name-${project.id}`}>
                                  {project.recipientFullName}'s {project.occasionType}
                                </h3>
                                <div className="flex items-center gap-3 mt-1 text-sm text-gray-500 dark:text-gray-400">
                                  <Badge 
                                    variant="outline" 
                                    className="text-xs bg-[#C9A36A]/10 text-[#C9A36A] border-[#C9A36A]/30"
                                    data-testid={`badge-status-${project.id}`}
                                  >
                                    {(project.status && statusLabels[project.status]) || project.status || "Collecting"}
                                  </Badge>
                                </div>
                              </div>
                            </div>
                          </div>
                          
                          <div className="flex items-center gap-2">
                            <Button
                              size="icon"
                              variant="ghost"
                              className="text-gray-400 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-950/30 opacity-0 group-hover:opacity-100 transition-opacity"
                              onClick={(e) => handleDeleteClick(e, project)}
                              data-testid={`button-delete-${project.id}`}
                            >
                              <Trash2 className="w-4 h-4" />
                            </Button>
                            <Button 
                              size="sm" 
                              className="bg-[#C9A36A] hover:bg-[#B8925A] text-white opacity-80 group-hover:opacity-100 transition-opacity"
                              data-testid={`button-open-${project.id}`}
                            >
                              <Video className="w-4 h-4 mr-1" />
                              Open
                              <ArrowRight className="w-4 h-4 ml-1" />
                            </Button>
                          </div>
                        </div>
                      </CardContent>
                    </Link>
                  </Card>
                </motion.div>
              ))}
            </div>
          ) : (
            <Card className="bg-white dark:bg-[#1a1a1a] border-[#C9A36A]/20">
              <CardContent className="p-12 text-center">
                <div className="w-16 h-16 mx-auto mb-4 rounded-full bg-[#C9A36A]/10 flex items-center justify-center">
                  <Video className="w-8 h-8 text-[#C9A36A]" />
                </div>
                <h3 className="text-lg font-semibold text-[#0B0B0B] dark:text-[#F7F3ED] mb-2">
                  No projects yet
                </h3>
                <p className="text-gray-600 dark:text-gray-400 mb-6">
                  Create your first video gift project to get started
                </p>
                <Link href="/create">
                  <Button className="bg-[#C9A36A] hover:bg-[#B8925A] text-white" data-testid="button-create-first">
                    <Plus className="w-4 h-4 mr-2" />
                    Create Your First Project
                  </Button>
                </Link>
              </CardContent>
            </Card>
          )}

          {/* Organizations Section */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.15 }}
            className="mt-12"
          >
            <div className="flex items-center justify-between mb-6">
              <div className="flex items-center gap-2">
                <Building2 className="w-5 h-5 text-[#C9A36A]" />
                <h2 className="text-xl font-semibold text-[#0B0B0B] dark:text-[#F7F3ED]" data-testid="text-organizations-title">
                  Organizations
                </h2>
              </div>
              <Button 
                variant="outline"
                size="sm"
                onClick={() => setShowCreateOrgDialog(true)}
                data-testid="button-create-org"
              >
                <Plus className="w-4 h-4 mr-2" />
                Create Organization
              </Button>
            </div>

            {organizations && organizations.length > 0 ? (
              <div className="space-y-3">
                {organizations.map((org, index) => (
                  <motion.div
                    key={org.id}
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: index * 0.05 }}
                  >
                    <Link href={`/org/${org.slug}`}>
                      <Card className="bg-white dark:bg-[#1a1a1a] border-[#C9A36A]/20 hover-elevate cursor-pointer">
                        <CardContent className="p-5">
                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-3">
                              {org.logoUrl ? (
                                <img src={org.logoUrl} alt={org.name} className="w-10 h-10 rounded-lg object-cover" />
                              ) : (
                                <div 
                                  className="w-10 h-10 rounded-lg flex items-center justify-center"
                                  style={{ background: `linear-gradient(135deg, ${org.primaryColor}, ${org.secondaryColor})` }}
                                >
                                  <Building2 className="w-5 h-5 text-white" />
                                </div>
                              )}
                              <div>
                                <h3 className="font-semibold text-[#0B0B0B] dark:text-[#F7F3ED]" data-testid={`text-org-name-${org.id}`}>
                                  {org.name}
                                </h3>
                                <p className="text-sm text-gray-500 dark:text-gray-400">
                                  Team Dashboard
                                </p>
                              </div>
                            </div>
                            <ChevronRight className="w-5 h-5 text-gray-400" />
                          </div>
                        </CardContent>
                      </Card>
                    </Link>
                  </motion.div>
                ))}
              </div>
            ) : (
              <Card className="bg-white dark:bg-[#1a1a1a] border-[#C9A36A]/20">
                <CardContent className="py-8 text-center">
                  <Building2 className="w-12 h-12 mx-auto mb-4 text-gray-300 dark:text-gray-600" />
                  <h3 className="font-medium text-[#0B0B0B] dark:text-[#F7F3ED] mb-2">No organizations yet</h3>
                  <p className="text-gray-500 dark:text-gray-400 text-sm mb-4">
                    Create an organization to manage team projects with consistent branding
                  </p>
                  <Button 
                    onClick={() => setShowCreateOrgDialog(true)}
                    className="bg-[#C9A36A] hover:bg-[#B8925A] text-white"
                    data-testid="button-create-first-org"
                  >
                    <Plus className="w-4 h-4 mr-2" />
                    Create Organization
                  </Button>
                </CardContent>
              </Card>
            )}
          </motion.div>

          {/* Account Settings Section */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.2 }}
            className="mt-12"
          >
            <div className="flex items-center gap-2 mb-6">
              <Settings className="w-5 h-5 text-[#C9A36A]" />
              <h2 className="text-xl font-semibold text-[#0B0B0B] dark:text-[#F7F3ED]" data-testid="text-account-settings">
                Account Settings
              </h2>
            </div>
            
            <Card className="bg-white dark:bg-[#1a1a1a] border-[#C9A36A]/20">
              <CardContent className="p-6">
                <div className="space-y-6">
                  {/* User Info */}
                  <div className="flex items-center gap-4">
                    <div className="w-16 h-16 rounded-full bg-[#C9A36A]/10 flex items-center justify-center">
                      <User className="w-8 h-8 text-[#C9A36A]" />
                    </div>
                    <div className="flex-1">
                      <div className="flex items-center gap-2">
                        <h3 className="text-lg font-semibold text-[#0B0B0B] dark:text-[#F7F3ED]" data-testid="text-settings-name">
                          {user?.fullName || "User"}
                        </h3>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-7 w-7"
                          onClick={() => {
                            setEditedName(user?.fullName || "");
                            setEditNameDialogOpen(true);
                          }}
                          data-testid="button-edit-name"
                        >
                          <Pencil className="w-3.5 h-3.5 text-muted-foreground" />
                        </Button>
                      </div>
                      <p className="text-sm text-gray-500 dark:text-gray-400">Account Owner</p>
                    </div>
                  </div>

                  {/* Contact Information */}
                  <div className="border-t border-[#C9A36A]/10 pt-6 space-y-4">
                    {user?.phone && (
                      <div className="flex items-center gap-3">
                        <Phone className="w-5 h-5 text-gray-400" />
                        <div className="flex-1">
                          <p className="text-xs text-gray-500 dark:text-gray-400">Phone</p>
                          <p className="text-sm text-[#0B0B0B] dark:text-[#F7F3ED]" data-testid="text-settings-phone">
                            {user.phone}
                          </p>
                        </div>
                        <CheckCircle className="w-4 h-4 text-green-500" />
                      </div>
                    )}
                    
                    {user?.email && !user.email.endsWith("@phone.local") ? (
                      <div className="flex items-center gap-3">
                        <Mail className="w-5 h-5 text-gray-400" />
                        <div className="flex-1">
                          <p className="text-xs text-gray-500 dark:text-gray-400">Email</p>
                          <p className="text-sm text-[#0B0B0B] dark:text-[#F7F3ED]" data-testid="text-settings-email">
                            {user.email}
                          </p>
                        </div>
                        <CheckCircle className="w-4 h-4 text-green-500" />
                      </div>
                    ) : (
                      <Link href="/settings">
                        <button className="flex items-center gap-3 w-full p-3 border border-dashed border-[#C9A36A]/30 rounded-lg hover-elevate text-left" data-testid="button-add-email">
                          <Mail className="w-5 h-5 text-[#C9A36A]" />
                          <div className="flex-1">
                            <p className="text-sm font-medium text-[#0B0B0B] dark:text-[#F7F3ED]">Add Email Address</p>
                            <p className="text-xs text-gray-500 dark:text-gray-400">Add an email to receive notifications</p>
                          </div>
                          <ChevronRight className="w-4 h-4 text-gray-400" />
                        </button>
                      </Link>
                    )}
                    
                    {!user?.phone && (
                      <Link href="/settings">
                        <button className="flex items-center gap-3 w-full p-3 border border-dashed border-[#C9A36A]/30 rounded-lg hover-elevate text-left" data-testid="button-add-phone">
                          <Phone className="w-5 h-5 text-[#C9A36A]" />
                          <div className="flex-1">
                            <p className="text-sm font-medium text-[#0B0B0B] dark:text-[#F7F3ED]">Add Phone Number</p>
                            <p className="text-xs text-gray-500 dark:text-gray-400">Add a phone for SMS notifications</p>
                          </div>
                          <ChevronRight className="w-4 h-4 text-gray-400" />
                        </button>
                      </Link>
                    )}
                  </div>

                  {/* Manage Account Link */}
                  <div className="border-t border-[#C9A36A]/10 pt-6">
                    <Link href="/settings">
                      <Button
                        variant="outline"
                        className="w-full justify-between"
                        data-testid="button-manage-account"
                      >
                        <span className="flex items-center gap-2">
                          <Settings className="w-4 h-4" />
                          Manage Account Settings
                        </span>
                        <ChevronRight className="w-4 h-4" />
                      </Button>
                    </Link>
                  </div>

                  {/* Logout Button */}
                  <div className="border-t border-[#C9A36A]/10 pt-6">
                    <Button
                      variant="outline"
                      className="text-red-500 border-red-200 hover:bg-red-50 dark:border-red-900 dark:hover:bg-red-950/30"
                      onClick={() => {
                        logout.mutate();
                        setLocation("/");
                      }}
                      data-testid="button-settings-logout"
                    >
                      <LogOut className="w-4 h-4 mr-2" />
                      Sign Out
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>
          </motion.div>
        </motion.div>
      </main>

      {/* Delete Confirmation Dialog */}
      <Dialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="text-[#0B0B0B] dark:text-[#F7F3ED]">Delete Project?</DialogTitle>
            <DialogDescription className="text-gray-600 dark:text-gray-400">
              Are you sure you want to delete "{projectToDelete?.name}"? This will permanently remove all videos and data associated with this project. This action cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="flex gap-2 sm:gap-0">
            <Button
              variant="outline"
              onClick={() => setDeleteDialogOpen(false)}
              disabled={deleteMutation.isPending}
              data-testid="button-cancel-delete"
            >
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={confirmDelete}
              disabled={deleteMutation.isPending}
              data-testid="button-confirm-delete"
            >
              {deleteMutation.isPending ? (
                <>
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  Deleting...
                </>
              ) : (
                <>
                  <Trash2 className="w-4 h-4 mr-2" />
                  Delete Project
                </>
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Create Organization Dialog */}
      <Dialog open={showCreateOrgDialog} onOpenChange={setShowCreateOrgDialog}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="text-[#0B0B0B] dark:text-[#F7F3ED]">Create Organization</DialogTitle>
            <DialogDescription className="text-gray-600 dark:text-gray-400">
              Create an organization to manage team projects with consistent branding
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <Label htmlFor="org-name">Organization Name</Label>
              <Input
                id="org-name"
                value={newOrgName}
                onChange={(e) => {
                  setNewOrgName(e.target.value);
                  // Auto-generate slug from name
                  setNewOrgSlug(e.target.value.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, ""));
                }}
                placeholder="Acme Corporation"
                data-testid="input-org-name"
              />
            </div>
            <div>
              <Label htmlFor="org-slug">URL Slug</Label>
              <Input
                id="org-slug"
                value={newOrgSlug}
                onChange={(e) => setNewOrgSlug(e.target.value.toLowerCase().replace(/[^a-z0-9-]+/g, ""))}
                placeholder="acme-corp"
                data-testid="input-org-slug"
              />
              <p className="text-xs text-gray-500 mt-1">Your dashboard URL: /org/{newOrgSlug || "your-slug"}</p>
            </div>
          </div>
          <DialogFooter className="flex gap-2 sm:gap-0">
            <Button
              variant="outline"
              onClick={() => setShowCreateOrgDialog(false)}
              disabled={createOrgMutation.isPending}
              data-testid="button-cancel-create-org"
            >
              Cancel
            </Button>
            <Button
              onClick={() => createOrgMutation.mutate({ name: newOrgName, slug: newOrgSlug })}
              disabled={createOrgMutation.isPending || !newOrgName || !newOrgSlug}
              className="bg-[#C9A36A] hover:bg-[#B8925A] text-white"
              data-testid="button-confirm-create-org"
            >
              {createOrgMutation.isPending ? (
                <>
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  Creating...
                </>
              ) : (
                <>
                  <Building2 className="w-4 h-4 mr-2" />
                  Create Organization
                </>
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Edit Name Dialog */}
      <Dialog open={editNameDialogOpen} onOpenChange={setEditNameDialogOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="text-[#0B0B0B] dark:text-[#F7F3ED]">Edit Your Name</DialogTitle>
            <DialogDescription className="text-gray-600 dark:text-gray-400">
              Update your display name that appears on your projects and account.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div>
              <Label htmlFor="edit-name">Full Name</Label>
              <Input
                id="edit-name"
                value={editedName}
                onChange={(e) => setEditedName(e.target.value)}
                placeholder="Enter your name"
                data-testid="input-edit-name"
              />
            </div>
          </div>
          <DialogFooter className="flex gap-2 sm:gap-0">
            <Button
              variant="outline"
              onClick={() => setEditNameDialogOpen(false)}
              disabled={updateNameMutation.isPending}
              data-testid="button-cancel-edit-name"
            >
              Cancel
            </Button>
            <Button
              onClick={() => updateNameMutation.mutate(editedName)}
              disabled={updateNameMutation.isPending || !editedName.trim()}
              className="bg-[#C9A36A] hover:bg-[#B8925A] text-white"
              data-testid="button-save-name"
            >
              {updateNameMutation.isPending ? (
                <>
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  Saving...
                </>
              ) : (
                "Save"
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
