import { Link } from "wouter";
import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { 
  LayoutDashboard, Video, Users, Clock, 
  ArrowRight, CheckCircle, AlertCircle
} from "lucide-react";
import { format } from "date-fns";

interface ProjectWithOwner {
  id: string;
  recipientFullName: string;
  occasionType: string;
  status: string;
  createdAt: string;
  deliveryDeadline: string | null;
  owner?: { email: string } | null;
}

export default function AdminDashboard() {
  const { data: projects, isLoading } = useQuery<ProjectWithOwner[]>({
    queryKey: ["/api/admin/projects"],
  });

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
        <div className="grid gap-4 sm:grid-cols-3">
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
        </div>

        <Card>
          <CardHeader>
            <CardTitle>All Projects</CardTitle>
            <CardDescription>Manage all video gift projects</CardDescription>
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <div className="flex justify-center py-8">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
              </div>
            ) : projectList.length > 0 ? (
              <div className="space-y-3">
                {projectList.map((project) => (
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
      </div>
    </div>
  );
}
