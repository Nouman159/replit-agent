import { useParams, Link } from "wouter";
import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { 
  Video, Users, Clock, Copy, CheckCircle, 
  Mail, ArrowLeft, Play
} from "lucide-react";
import { buildUrl } from "@shared/routes";
import { format } from "date-fns";
import { useToast } from "@/hooks/use-toast";

export default function ProjectDashboard() {
  const { id } = useParams<{ id: string }>();
  const { toast } = useToast();

  const { data: project, isLoading, error } = useQuery({
    queryKey: ["/api/projects", id],
    queryFn: () => fetch(buildUrl("/api/projects/:id", { id: id! })).then(res => {
      if (!res.ok) throw new Error("Project not found");
      return res.json();
    }),
    enabled: !!id,
  });

  const copyContributeLink = async () => {
    const link = `${window.location.origin}/c/${id}`;
    await navigator.clipboard.writeText(link);
    toast({ title: "Link copied!", description: "Share this with contributors." });
  };

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
      </div>
    );
  }

  if (error || !project) {
    return (
      <div className="min-h-screen flex items-center justify-center p-4">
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
  const progressPercent = inviteeCount > 0 ? (submissionCount / inviteeCount) * 100 : 0;

  const statusColors: Record<string, string> = {
    collecting: "bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-300",
    ready_to_finalize: "bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-300",
    compiling: "bg-purple-100 text-purple-800 dark:bg-purple-900/30 dark:text-purple-300",
    completed: "bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-300",
  };

  return (
    <div className="min-h-screen bg-background">
      <div className="max-w-4xl mx-auto p-4 py-8">
        <div className="mb-6">
          <Link href="/">
            <Button variant="ghost" size="sm">
              <ArrowLeft className="mr-2 h-4 w-4" />
              Back to Home
            </Button>
          </Link>
        </div>

        <div className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div>
              <h1 className="text-2xl font-bold" data-testid="text-project-title">
                {project.recipientFullName}'s {project.occasionType}
              </h1>
              <p className="text-muted-foreground">
                {project.occasionDate && `Event: ${format(new Date(project.occasionDate), "MMMM d, yyyy")}`}
              </p>
            </div>
            <Badge className={statusColors[project.status] || ""} data-testid="badge-status">
              {project.status?.replace(/_/g, " ")}
            </Badge>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <Card>
              <CardContent className="pt-6">
                <div className="flex items-center gap-3">
                  <div className="p-2 rounded-full bg-primary/10">
                    <Video className="h-5 w-5 text-primary" />
                  </div>
                  <div>
                    <p className="text-2xl font-bold" data-testid="text-submission-count">{submissionCount}</p>
                    <p className="text-sm text-muted-foreground">Videos Received</p>
                  </div>
                </div>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="pt-6">
                <div className="flex items-center gap-3">
                  <div className="p-2 rounded-full bg-primary/10">
                    <Users className="h-5 w-5 text-primary" />
                  </div>
                  <div>
                    <p className="text-2xl font-bold">{inviteeCount}</p>
                    <p className="text-sm text-muted-foreground">Invitees</p>
                  </div>
                </div>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="pt-6">
                <div className="flex items-center gap-3">
                  <div className="p-2 rounded-full bg-primary/10">
                    <Clock className="h-5 w-5 text-primary" />
                  </div>
                  <div>
                    <p className="text-2xl font-bold">
                      {project.deliveryDeadline 
                        ? format(new Date(project.deliveryDeadline), "MMM d") 
                        : "TBD"}
                    </p>
                    <p className="text-sm text-muted-foreground">Deadline</p>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>

          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Share Link</CardTitle>
              <CardDescription>Send this link to friends and family</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="flex gap-2">
                <div className="flex-1 bg-muted p-3 rounded-md font-mono text-sm truncate">
                  {window.location.origin}/c/{id}
                </div>
                <Button onClick={copyContributeLink} data-testid="button-copy-link">
                  <Copy className="h-4 w-4" />
                </Button>
              </div>
            </CardContent>
          </Card>

          {inviteeCount > 0 && (
            <Card>
              <CardHeader>
                <CardTitle className="text-lg">Collection Progress</CardTitle>
              </CardHeader>
              <CardContent>
                <Progress value={progressPercent} className="h-2 mb-2" />
                <p className="text-sm text-muted-foreground">
                  {submissionCount} of {inviteeCount} videos received
                </p>
              </CardContent>
            </Card>
          )}

          <Card>
            <CardHeader className="flex flex-row items-center justify-between gap-4">
              <div>
                <CardTitle className="text-lg">Submissions</CardTitle>
                <CardDescription>Videos received from contributors</CardDescription>
              </div>
            </CardHeader>
            <CardContent>
              {project.submissions?.length > 0 ? (
                <div className="space-y-3">
                  {project.submissions.map((sub: any) => (
                    <div 
                      key={sub.id} 
                      className="flex items-center justify-between p-3 rounded-md bg-muted/50"
                      data-testid={`submission-${sub.id}`}
                    >
                      <div className="flex items-center gap-3">
                        <div className="p-2 rounded-full bg-primary/10">
                          <Play className="h-4 w-4 text-primary" />
                        </div>
                        <div>
                          <p className="font-medium">{sub.contributorName}</p>
                          <p className="text-sm text-muted-foreground">
                            {format(new Date(sub.createdAt), "MMM d, h:mm a")}
                          </p>
                        </div>
                      </div>
                      <Badge variant="outline">
                        <CheckCircle className="h-3 w-3 mr-1" />
                        {sub.status}
                      </Badge>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-center text-muted-foreground py-8">
                  No submissions yet. Share the link to start collecting videos!
                </p>
              )}
            </CardContent>
          </Card>

          <div className="flex flex-wrap gap-3">
            <Button variant="outline" data-testid="button-send-reminders">
              <Mail className="mr-2 h-4 w-4" />
              Send Reminders
            </Button>
            <Button data-testid="button-mark-ready">
              Mark Ready to Finalize
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
