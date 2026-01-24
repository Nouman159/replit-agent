import { useEffect, useState } from "react";
import { useLocation, Link } from "wouter";
import { useMutation } from "@tanstack/react-query";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from "@/components/ui/dialog";
import { ArrowRight, Video, Plus, Heart, User, LogOut, Trash2, Loader2, Settings, Phone } from "lucide-react";
import { useAuth, useLogout } from "@/hooks/use-auth";
import { motion } from "framer-motion";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";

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
                    <div>
                      <h3 className="text-lg font-semibold text-[#0B0B0B] dark:text-[#F7F3ED]" data-testid="text-settings-name">
                        {user?.fullName || "User"}
                      </h3>
                      <p className="text-sm text-gray-500 dark:text-gray-400">Account Owner</p>
                    </div>
                  </div>

                  {user?.phone && (
                    <div className="border-t border-[#C9A36A]/10 pt-6 space-y-4">
                      <div className="flex items-center gap-3">
                        <Phone className="w-5 h-5 text-gray-400" />
                        <div>
                          <p className="text-xs text-gray-500 dark:text-gray-400">Phone</p>
                          <p className="text-sm text-[#0B0B0B] dark:text-[#F7F3ED]" data-testid="text-settings-phone">
                            {user.phone}
                          </p>
                        </div>
                      </div>
                    </div>
                  )}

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
    </div>
  );
}
