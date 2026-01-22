import { useEffect, useState } from "react";
import { useLocation, Link } from "wouter";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { CheckCircle, Loader2, Heart, ArrowRight, Download, Copy, Share2, Check, Play, ExternalLink, Sparkles } from "lucide-react";
import { motion } from "framer-motion";
import confetti from "canvas-confetti";
import { useToast } from "@/hooks/use-toast";
import { queryClient } from "@/lib/queryClient";

export default function CheckoutSuccess() {
  const [, setLocation] = useLocation();
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [projectId, setProjectId] = useState<string | null>(null);
  const [showConfetti, setShowConfetti] = useState(false);
  const [copied, setCopied] = useState(false);
  const [isCompiling, setIsCompiling] = useState(false);
  const [compilationStarted, setCompilationStarted] = useState(false);
  const [localPreviewUrl, setLocalPreviewUrl] = useState<string | null>(null);
  const { toast } = useToast();

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const sid = params.get("session_id");
    const pid = params.get("project_id");
    if (sid) {
      setSessionId(sid);
    }
    if (pid) {
      setProjectId(pid);
      setShowConfetti(true);
    }
  }, []);

  const { data: sessionData, isLoading: sessionLoading } = useQuery({
    queryKey: ["/api/checkout/session", sessionId],
    queryFn: async () => {
      if (!sessionId) return null;
      const response = await fetch(`/api/checkout/session/${sessionId}`);
      if (!response.ok) throw new Error("Failed to verify session");
      return response.json();
    },
    enabled: !!sessionId,
  });

  const { data: projectData, isLoading: projectLoading, refetch: refetchProject } = useQuery({
    queryKey: ["/api/projects", projectId],
    queryFn: async () => {
      if (!projectId) return null;
      const response = await fetch(`/api/projects/${projectId}`);
      if (!response.ok) throw new Error("Failed to load project");
      return response.json();
    },
    enabled: !!projectId,
  });

  const compileMutation = useMutation({
    mutationFn: async (id: string) => {
      const response = await fetch(`/api/projects/${id}/compile-preview`, {
        method: "POST",
      });
      if (!response.ok) throw new Error("Failed to compile video");
      return response.json();
    },
    onSuccess: (data) => {
      setIsCompiling(false);
      if (data.previewUrl) {
        setLocalPreviewUrl(data.previewUrl);
      }
      refetchProject();
      toast({
        title: "Video compiled!",
        description: "Your video gift is ready to download.",
      });
    },
    onError: () => {
      setIsCompiling(false);
      toast({
        title: "Compilation failed",
        description: "Please try again from your project dashboard.",
        variant: "destructive",
      });
    },
  });

  useEffect(() => {
    if (projectData && !projectData.compiledVideoUrl && !compilationStarted && projectId) {
      const submissions = projectData.submissions || [];
      const hasVideos = submissions.some((s: any) => s.videoUrl);
      if (hasVideos) {
        setCompilationStarted(true);
        setIsCompiling(true);
        compileMutation.mutate(projectId);
      }
    }
  }, [projectData, projectId, compilationStarted]);

  useEffect(() => {
    if (sessionData?.projectId && !projectId) {
      setProjectId(sessionData.projectId);
    }
    if (sessionData?.status === "paid" && !showConfetti) {
      setShowConfetti(true);
    }
  }, [sessionData, projectId, showConfetti]);

  useEffect(() => {
    if (showConfetti) {
      confetti({
        particleCount: 100,
        spread: 70,
        origin: { y: 0.6 },
        colors: ["#C9A36A", "#F7F3ED", "#0B0B0B"],
      });
    }
  }, [showConfetti]);

  const isLoading = sessionLoading || (projectId && projectLoading);

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F7F3ED] dark:bg-[#0B0B0B]">
        <Loader2 className="w-8 h-8 animate-spin text-[#C9A36A]" />
      </div>
    );
  }

  const displayProjectId = sessionData?.projectId || projectId;
  const displayPackageTier = sessionData?.packageTier || projectData?.packageTier;
  const compiledVideoUrl = localPreviewUrl || projectData?.compiledVideoUrl;
  const recipientName = projectData?.recipientFullName || projectData?.recipientName || "your loved one";
  const projectToken = projectData?.token;

  const packageNames: Record<string, string> = {
    standard: "Standard Digital Package",
    pro: "Pro Edit Package",
    video_card: "Video Card Keepsake",
  };

  const shareUrl = projectToken
    ? `${window.location.origin}/preview/${projectToken}`
    : '';

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      toast({
        title: "Link copied!",
        description: "Share this link with the recipient to let them view their gift.",
      });
      setTimeout(() => setCopied(false), 2000);
    } catch (err) {
      toast({
        title: "Failed to copy",
        description: "Please try copying the link manually.",
        variant: "destructive",
      });
    }
  };

  const handleDownload = async () => {
    if (!compiledVideoUrl) return;
    
    try {
      const response = await fetch(compiledVideoUrl);
      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `video-gift-for-${recipientName.replace(/\s+/g, '-').toLowerCase()}.mp4`;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);
      toast({
        title: "Download started!",
        description: "Your video gift is being downloaded.",
      });
    } catch (err) {
      toast({
        title: "Download failed",
        description: "Please try again or right-click the video to save.",
        variant: "destructive",
      });
    }
  };

  const handleShare = async () => {
    if (navigator.share) {
      try {
        await navigator.share({
          title: `A special video gift for ${recipientName}`,
          text: `Someone made a heartfelt video gift for ${recipientName}!`,
          url: shareUrl,
        });
      } catch (err) {
        if ((err as Error).name !== 'AbortError') {
          handleCopyLink();
        }
      }
    } else {
      handleCopyLink();
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F7F3ED] dark:bg-[#0B0B0B]">
      <header className="fixed top-0 left-0 right-0 z-50 bg-[#F7F3ED]/95 dark:bg-[#0B0B0B]/95 backdrop-blur-md border-b border-[#0B0B0B]/5 dark:border-[#F7F3ED]/5">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 flex items-center justify-between h-16">
          <Link href="/">
            <div className="flex items-center gap-2 cursor-pointer">
              <div className="w-8 h-8 rounded-full bg-[#C9A36A] flex items-center justify-center">
                <Heart className="w-4 h-4 text-white fill-white" />
              </div>
              <span className="text-xl font-semibold tracking-tight text-[#0B0B0B] dark:text-[#F7F3ED]">
                103Legacy
              </span>
            </div>
          </Link>
        </div>
      </header>

      <main className="flex-1 flex items-center justify-center px-4 pt-24 pb-12">
        <motion.div
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.5 }}
          className="w-full max-w-lg"
        >
          <Card className="border-[#C9A36A]/30 bg-white dark:bg-card shadow-xl">
            <CardContent className="pt-8 pb-6 space-y-6">
              <div className="text-center">
                <motion.div
                  initial={{ scale: 0 }}
                  animate={{ scale: 1 }}
                  transition={{ delay: 0.2, type: "spring", stiffness: 200 }}
                  className="w-20 h-20 mx-auto rounded-full bg-[#C9A36A]/10 flex items-center justify-center mb-4"
                >
                  <CheckCircle className="w-12 h-12 text-[#C9A36A]" />
                </motion.div>

                <h1 className="text-2xl font-bold text-[#0B0B0B] dark:text-foreground">
                  Payment Successful!
                </h1>
                <p className="text-muted-foreground mt-2">
                  Thank you for your order. We'll start working on your video gift right away.
                </p>
              </div>

              {displayPackageTier && (
                <div className="bg-[#C9A36A]/5 rounded-lg p-4 text-center">
                  <p className="text-sm text-muted-foreground">Package selected</p>
                  <p className="text-lg font-semibold text-[#0B0B0B] dark:text-foreground">
                    {packageNames[displayPackageTier] || displayPackageTier}
                  </p>
                </div>
              )}

              {compiledVideoUrl && (
                <div className="space-y-4">
                  <div className="relative rounded-xl overflow-hidden bg-black aspect-[9/16] max-h-[500px] mx-auto">
                    <video
                      src={compiledVideoUrl}
                      controls
                      className="w-full h-full object-contain"
                      poster="/api/placeholder/video-poster"
                      data-testid="video-preview"
                    >
                      Your browser does not support the video tag.
                    </video>
                    <div className="absolute inset-0 flex items-center justify-center pointer-events-none opacity-0 hover:opacity-100 transition-opacity">
                      <div className="w-16 h-16 rounded-full bg-white/20 backdrop-blur-sm flex items-center justify-center">
                        <Play className="w-8 h-8 text-white fill-white" />
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <Button
                      onClick={handleDownload}
                      className="bg-[#C9A36A] hover:bg-[#C9A36A]/90 text-white"
                      data-testid="button-download-video"
                    >
                      <Download className="w-4 h-4 mr-2" />
                      Download
                    </Button>
                    <Button
                      onClick={handleShare}
                      variant="outline"
                      className="border-[#C9A36A] text-[#C9A36A] hover:bg-[#C9A36A]/10"
                      data-testid="button-share-video"
                    >
                      <Share2 className="w-4 h-4 mr-2" />
                      Share
                    </Button>
                  </div>

                  {projectToken && (
                    <div className="bg-gradient-to-r from-[#C9A36A]/10 to-[#C9A36A]/5 border border-[#C9A36A]/20 rounded-lg p-4">
                      <div className="flex items-center gap-3 mb-3">
                        <div className="w-10 h-10 rounded-full bg-[#C9A36A]/20 flex items-center justify-center">
                          <Sparkles className="w-5 h-5 text-[#C9A36A]" />
                        </div>
                        <div>
                          <p className="text-sm font-medium text-[#0B0B0B] dark:text-foreground">
                            Send as a Gift
                          </p>
                          <p className="text-xs text-muted-foreground">
                            Share a special animated reveal experience
                          </p>
                        </div>
                      </div>
                      <Button
                        onClick={() => {
                          const giftUrl = `${window.location.origin}/gift/${projectToken}`;
                          navigator.clipboard.writeText(giftUrl);
                          toast({
                            title: "Gift link copied!",
                            description: "Share this magical link with the recipient.",
                          });
                        }}
                        className="w-full bg-[#C9A36A] hover:bg-[#C9A36A]/90 text-white"
                        data-testid="button-copy-gift-link"
                      >
                        <Copy className="w-4 h-4 mr-2" />
                        Copy Gift Link
                      </Button>
                    </div>
                  )}
                </div>
              )}

              {isCompiling && (
                <div className="bg-[#C9A36A]/5 border border-[#C9A36A]/20 rounded-lg p-6 text-center">
                  <Loader2 className="w-8 h-8 text-[#C9A36A] mx-auto mb-3 animate-spin" />
                  <p className="text-sm font-medium text-[#0B0B0B] dark:text-foreground">
                    Compiling your video gift...
                  </p>
                  <p className="text-xs text-muted-foreground mt-1">
                    This may take a moment
                  </p>
                </div>
              )}

              {!compiledVideoUrl && !isCompiling && (
                <div className="bg-[#C9A36A]/5 border border-[#C9A36A]/20 rounded-lg p-4 text-center">
                  <Sparkles className="w-6 h-6 text-[#C9A36A] mx-auto mb-2" />
                  <p className="text-sm text-muted-foreground">
                    Your video will be compiled automatically once contributors submit their videos. We'll notify you via text with updates!
                  </p>
                </div>
              )}

              <div className="space-y-3 pt-2">
                {displayProjectId && (
                  <Button
                    onClick={() => setLocation(`/project/${displayProjectId}`)}
                    className="w-full bg-[#0B0B0B] dark:bg-white dark:text-[#0B0B0B] hover:bg-[#0B0B0B]/90 dark:hover:bg-white/90 text-white"
                    data-testid="button-back-to-project"
                  >
                    Back to Your Project
                    <ArrowRight className="ml-2 h-4 w-4" />
                  </Button>
                )}

                {projectToken && (
                  <Button
                    onClick={() => setLocation(`/preview/${projectToken}`)}
                    variant="outline"
                    className="w-full border-[#C9A36A]/30 hover:bg-[#C9A36A]/5"
                    data-testid="button-view-gift"
                  >
                    <ExternalLink className="mr-2 h-4 w-4" />
                    Preview Gift Experience
                  </Button>
                )}

                <Link href="/">
                  <Button
                    variant="ghost"
                    className="w-full text-muted-foreground hover:text-foreground"
                    data-testid="button-go-home"
                  >
                    Go to Homepage
                  </Button>
                </Link>
              </div>
            </CardContent>
          </Card>
        </motion.div>
      </main>
    </div>
  );
}
