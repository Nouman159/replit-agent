import { useParams, Link } from "wouter";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { 
  Video, Users, Clock, Copy, CheckCircle, 
  Mail, Play, Heart, Sparkles, Share2, Quote, Check,
  MessageSquare, Zap, Bell, CreditCard, Package, ArrowRight
} from "lucide-react";
import { buildUrl } from "@shared/routes";
import { format } from "date-fns";
import { useToast } from "@/hooks/use-toast";
import { motion, AnimatePresence } from "framer-motion";
import { useState } from "react";
import { SmsGroupSetup } from "@/components/SmsGroupSetup";
import { apiRequest, queryClient } from "@/lib/queryClient";

export default function ProjectDashboard() {
  const { id } = useParams<{ id: string }>();
  const { toast } = useToast();
  const [copied, setCopied] = useState(false);
  const [showSmsSetup, setShowSmsSetup] = useState(false);
  const [selectedPackage, setSelectedPackage] = useState<"standard" | "pro">("standard");

  const { data: project, isLoading, error } = useQuery({
    queryKey: ["/api/projects", id],
    queryFn: () => fetch(buildUrl("/api/projects/:id", { id: id! })).then(res => {
      if (!res.ok) throw new Error("Project not found");
      return res.json();
    }),
    enabled: !!id,
  });

  const shareLink = `${window.location.origin}/c/${id}`;

  const copyContributeLink = async () => {
    await navigator.clipboard.writeText(shareLink);
    setCopied(true);
    toast({ title: "Link copied!" });
    setTimeout(() => setCopied(false), 2000);
  };

  const copyWithMessage = async () => {
    const message = project?.message 
      ? `${project.message}\n\nRecord your video here: ${shareLink}`
      : `You're invited to record a video for ${project?.recipientFullName}'s ${project?.occasionType}!\n\nRecord your video here: ${shareLink}`;
    
    await navigator.clipboard.writeText(message);
    setCopied(true);
    toast({ title: "Message & link copied!", description: "Paste this into your group chat" });
    setTimeout(() => setCopied(false), 2000);
  };

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <motion.div 
          className="text-center"
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
        >
          <div className="w-16 h-16 mx-auto mb-4 rounded-full gold-bg flex items-center justify-center">
            <Sparkles className="w-8 h-8 text-white animate-pulse" />
          </div>
          <p className="text-muted-foreground">Loading your project...</p>
        </motion.div>
      </div>
    );
  }

  if (error || !project) {
    return (
      <div className="min-h-screen flex items-center justify-center p-4 bg-background">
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
      <header className="border-b border-border/50">
        <div className="max-w-4xl mx-auto px-4 flex items-center justify-between h-16">
          <Link href="/">
            <span className="text-xl font-semibold tracking-tight">103Legacy</span>
          </Link>
          <Badge className={statusColors[project.status] || ""} data-testid="badge-status">
            {project.status?.replace(/_/g, " ")}
          </Badge>
        </div>
      </header>

      <div className="max-w-4xl mx-auto p-4 py-8">
        <div className="space-y-8">
          <motion.div 
            className="text-center"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
          >
            <div className="w-20 h-20 mx-auto mb-4 rounded-full gold-bg flex items-center justify-center">
              <Heart className="w-10 h-10 text-white" />
            </div>
            <h1 className="text-3xl sm:text-4xl font-bold mb-2" data-testid="text-project-title">
              {project.recipientFullName}'s {project.occasionType}
            </h1>
            <p className="text-muted-foreground">
              {project.occasionDate 
                ? `Event: ${format(new Date(project.occasionDate), "MMMM d, yyyy")}`
                : project.deliveryDeadline 
                  ? `Deadline: ${format(new Date(project.deliveryDeadline), "MMMM d, yyyy")}`
                  : "Collecting videos"}
            </p>
          </motion.div>

          <motion.div
            className="relative bg-gradient-to-br from-muted/50 to-muted/30 rounded-2xl p-8 border border-border/50"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1 }}
          >
            <div className="absolute -top-4 left-1/2 -translate-x-1/2">
              <div className="px-4 py-1.5 rounded-full gold-bg text-white text-sm font-medium flex items-center gap-2">
                <Share2 className="w-4 h-4" />
                Share This
              </div>
            </div>

            {project.message && (
              <div className="mb-6 pt-2">
                <div className="flex items-start gap-3">
                  <div className="w-8 h-8 rounded-full gold-bg flex items-center justify-center flex-shrink-0">
                    <Quote className="w-4 h-4 text-white" />
                  </div>
                  <p className="text-foreground leading-relaxed italic text-lg" data-testid="text-why-message">
                    "{project.message}"
                  </p>
                </div>
              </div>
            )}

            <div className="bg-background rounded-xl p-4 mb-4 border border-border/50">
              <p className="text-xs text-muted-foreground mb-2 uppercase tracking-wide font-medium">Invite Link</p>
              <div className="font-mono text-sm break-all text-foreground">
                {shareLink}
              </div>
            </div>

            <div className="flex flex-col sm:flex-row gap-3">
              <Button 
                className="flex-1 h-12 btn-primary-solid rounded-xl" 
                onClick={copyWithMessage}
                data-testid="button-copy-with-message"
              >
                {copied ? (
                  <>
                    <Check className="mr-2 h-5 w-5" />
                    Copied!
                  </>
                ) : (
                  <>
                    <Copy className="mr-2 h-5 w-5" />
                    Copy Message & Link
                  </>
                )}
              </Button>
              <Button 
                variant="outline" 
                className="h-12 rounded-xl"
                onClick={copyContributeLink}
                data-testid="button-copy-link"
              >
                <Copy className="mr-2 h-4 w-4" />
                Link Only
              </Button>
            </div>

            <p className="text-center text-xs text-muted-foreground mt-4">
              Paste this into your group chat, text, or email
            </p>
          </motion.div>

          <motion.div
            className="relative overflow-visible"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.15 }}
          >
            <Card className="border-2 border-dashed border-[#C9A36A]/30 bg-gradient-to-br from-[#C9A36A]/5 to-transparent">
              <CardContent className="pt-6">
                <div className="flex flex-col sm:flex-row items-start sm:items-center gap-4">
                  <div className="w-14 h-14 rounded-full gold-bg flex items-center justify-center flex-shrink-0">
                    <MessageSquare className="w-7 h-7 text-white" />
                  </div>
                  <div className="flex-1">
                    <div className="flex items-center gap-2 mb-1">
                      <h3 className="text-lg font-semibold">AI-Powered Group Texts</h3>
                      <Badge variant="outline" className="text-xs gold-accent border-[#C9A36A]/30">
                        <Zap className="w-3 h-3 mr-1" />
                        New
                      </Badge>
                    </div>
                    <p className="text-muted-foreground text-sm mb-3">
                      Let our AI handle the reminders. We'll text your group when someone submits, 
                      send FOMO updates, and remind them about the deadline — so you don't have to.
                    </p>
                    <div className="flex flex-wrap gap-2 text-xs text-muted-foreground mb-4">
                      <span className="flex items-center gap-1">
                        <Bell className="w-3 h-3" /> Auto reminders
                      </span>
                      <span className="flex items-center gap-1">
                        <Users className="w-3 h-3" /> Group updates
                      </span>
                      <span className="flex items-center gap-1">
                        <Sparkles className="w-3 h-3" /> FOMO nudges
                      </span>
                    </div>
                    {project.smsGroupEnabled ? (
                      <div className="flex items-center gap-2">
                        <Badge className="bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-300">
                          <Check className="w-3 h-3 mr-1" />
                          Enabled
                        </Badge>
                        <span className="text-sm text-muted-foreground">
                          {project.smsGroupMembers?.length || 0} members in group
                        </span>
                      </div>
                    ) : (
                      <Button 
                        className="btn-primary-solid rounded-xl"
                        onClick={() => setShowSmsSetup(true)}
                        data-testid="button-enable-ai-texts"
                      >
                        <MessageSquare className="mr-2 h-4 w-4" />
                        Enable AI Group Texts
                      </Button>
                    )}
                  </div>
                </div>
              </CardContent>
            </Card>
          </motion.div>

          <div className="grid gap-4 sm:grid-cols-3">
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.2 }}
            >
              <Card>
                <CardContent className="pt-6">
                  <div className="flex items-center gap-3">
                    <div className="p-2 rounded-full gold-bg/10">
                      <Video className="h-5 w-5 gold-accent" />
                    </div>
                    <div>
                      <p className="text-2xl font-bold" data-testid="text-submission-count">{submissionCount}</p>
                      <p className="text-sm text-muted-foreground">Videos Received</p>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </motion.div>
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.25 }}
            >
              <Card>
                <CardContent className="pt-6">
                  <div className="flex items-center gap-3">
                    <div className="p-2 rounded-full gold-bg/10">
                      <Users className="h-5 w-5 gold-accent" />
                    </div>
                    <div>
                      <p className="text-2xl font-bold">{inviteeCount || "—"}</p>
                      <p className="text-sm text-muted-foreground">Invitees</p>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </motion.div>
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.3 }}
            >
              <Card>
                <CardContent className="pt-6">
                  <div className="flex items-center gap-3">
                    <div className="p-2 rounded-full gold-bg/10">
                      <Clock className="h-5 w-5 gold-accent" />
                    </div>
                    <div>
                      <p className="text-2xl font-bold">
                        {project.deliveryDeadline 
                          ? format(new Date(project.deliveryDeadline), "MMM d") 
                          : "—"}
                      </p>
                      <p className="text-sm text-muted-foreground">Deadline</p>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </motion.div>
          </div>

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

          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.35 }}
          >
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
                        className="flex items-center justify-between p-4 rounded-xl bg-muted/50 border border-border/50"
                        data-testid={`submission-${sub.id}`}
                      >
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 rounded-full gold-bg flex items-center justify-center">
                            <Play className="h-4 w-4 text-white fill-white" />
                          </div>
                          <div>
                            <p className="font-medium">{sub.contributorName}</p>
                            <p className="text-sm text-muted-foreground">
                              {format(new Date(sub.createdAt), "MMM d, h:mm a")}
                            </p>
                          </div>
                        </div>
                        <Badge variant="outline" className="rounded-full">
                          <CheckCircle className="h-3 w-3 mr-1 text-green-500" />
                          {sub.status}
                        </Badge>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="text-center py-12">
                    <div className="w-16 h-16 mx-auto mb-4 rounded-full bg-muted flex items-center justify-center">
                      <Video className="w-8 h-8 text-muted-foreground" />
                    </div>
                    <p className="text-muted-foreground mb-2">No submissions yet</p>
                    <p className="text-sm text-muted-foreground">
                      Share the link above to start collecting videos!
                    </p>
                  </div>
                )}
              </CardContent>
            </Card>
          </motion.div>

          {submissionCount > 0 && (
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.4 }}
            >
              <Card className="border-2 border-[#C9A36A]/30 bg-gradient-to-br from-[#C9A36A]/5 to-transparent">
                <CardHeader>
                  <div className="flex items-center gap-3">
                    <div className="p-2 rounded-full bg-[#C9A36A]/10">
                      <Package className="h-5 w-5 text-[#C9A36A]" />
                    </div>
                    <div>
                      <CardTitle className="text-lg">Ready to finalize?</CardTitle>
                      <CardDescription>Choose your package and complete your order</CardDescription>
                    </div>
                  </div>
                </CardHeader>
                <CardContent className="space-y-6">
                  <div className="grid sm:grid-cols-2 gap-4">
                    <button
                      onClick={() => setSelectedPackage("standard")}
                      className={`p-4 rounded-xl border-2 text-left transition-all ${
                        selectedPackage === "standard" 
                          ? "border-[#C9A36A] bg-[#C9A36A]/5" 
                          : "border-border hover:border-[#C9A36A]/50"
                      }`}
                      data-testid="button-select-standard"
                    >
                      <div className="flex items-center justify-between mb-2">
                        <span className="font-semibold">Standard</span>
                        {selectedPackage === "standard" && (
                          <Check className="w-5 h-5 text-[#C9A36A]" />
                        )}
                      </div>
                      <p className="text-2xl font-bold mb-1">$95 – $145</p>
                      <p className="text-sm text-muted-foreground">Vertical montage compilation</p>
                    </button>
                    <button
                      onClick={() => setSelectedPackage("pro")}
                      className={`p-4 rounded-xl border-2 text-left transition-all ${
                        selectedPackage === "pro" 
                          ? "border-[#C9A36A] bg-[#C9A36A]/5" 
                          : "border-border hover:border-[#C9A36A]/50"
                      }`}
                      data-testid="button-select-pro"
                    >
                      <div className="flex items-center justify-between mb-2">
                        <div className="flex items-center gap-2">
                          <span className="font-semibold">Pro Edit</span>
                          <Badge className="bg-[#C9A36A] text-white text-xs">Popular</Badge>
                        </div>
                        {selectedPackage === "pro" && (
                          <Check className="w-5 h-5 text-[#C9A36A]" />
                        )}
                      </div>
                      <p className="text-2xl font-bold mb-1">$145 – $245</p>
                      <p className="text-sm text-muted-foreground">Captions, music & transitions</p>
                    </button>
                  </div>

                  <div className="bg-muted/50 rounded-xl p-4">
                    <h4 className="font-medium mb-2">What's included:</h4>
                    <ul className="space-y-2 text-sm text-muted-foreground">
                      <li className="flex items-center gap-2">
                        <Check className="w-4 h-4 text-[#C9A36A]" />
                        Premium linen video card with 1080p screen
                      </li>
                      <li className="flex items-center gap-2">
                        <Check className="w-4 h-4 text-[#C9A36A]" />
                        {submissionCount} video{submissionCount !== 1 ? "s" : ""} compiled into vertical montage
                      </li>
                      <li className="flex items-center gap-2">
                        <Check className="w-4 h-4 text-[#C9A36A]" />
                        Digital preview before shipping
                      </li>
                      {selectedPackage === "pro" && (
                        <>
                          <li className="flex items-center gap-2">
                            <Check className="w-4 h-4 text-[#C9A36A]" />
                            Professional captions & background music
                          </li>
                          <li className="flex items-center gap-2">
                            <Check className="w-4 h-4 text-[#C9A36A]" />
                            Smooth transitions & color correction
                          </li>
                        </>
                      )}
                      <li className="flex items-center gap-2">
                        <Check className="w-4 h-4 text-[#C9A36A]" />
                        Free shipping
                      </li>
                    </ul>
                  </div>

                  <Button 
                    size="lg" 
                    className="w-full bg-[#C9A36A] hover:bg-[#C9A36A]/90 text-white h-14 font-semibold rounded-xl"
                    onClick={() => {
                      toast({
                        title: "Payment coming soon",
                        description: "Stripe checkout will be integrated here to complete your order.",
                      });
                    }}
                    data-testid="button-finalize-order"
                  >
                    <CreditCard className="mr-2 h-5 w-5" />
                    Finalize & Pay
                    <ArrowRight className="ml-2 h-5 w-5" />
                  </Button>
                  <p className="text-center text-xs text-muted-foreground">
                    Secure checkout powered by Stripe
                  </p>
                </CardContent>
              </Card>
            </motion.div>
          )}

          <div className="flex flex-wrap gap-3">
            <Button variant="outline" className="rounded-xl" data-testid="button-send-reminders">
              <Mail className="mr-2 h-4 w-4" />
              Send Reminders
            </Button>
          </div>
        </div>
      </div>

      <AnimatePresence>
        {showSmsSetup && (
          <SmsGroupSetup
            projectId={id!}
            recipientName={project.recipientFullName}
            onClose={() => setShowSmsSetup(false)}
            onComplete={async (members) => {
              try {
                await apiRequest("POST", `/api/projects/${id}/sms-group`, { members });
                queryClient.invalidateQueries({ queryKey: ["/api/projects", id] });
                setShowSmsSetup(false);
                toast({ 
                  title: "Group texts enabled!", 
                  description: `${members.length} people will receive updates.` 
                });
              } catch (err) {
                toast({ 
                  title: "Something went wrong", 
                  description: "Please try again.",
                  variant: "destructive" 
                });
              }
            }}
          />
        )}
      </AnimatePresence>
    </div>
  );
}
