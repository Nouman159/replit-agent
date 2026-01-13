import { useEffect } from "react";
import { useLocation, Link } from "wouter";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ArrowRight, Video, Plus, Heart, User, LogOut } from "lucide-react";
import { useAuth, useLogout } from "@/hooks/use-auth";
import { motion } from "framer-motion";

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
        </motion.div>
      </main>
    </div>
  );
}
