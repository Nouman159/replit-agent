import { useEffect, useState } from "react";
import { useLocation, Link } from "wouter";
import { useQuery } from "@tanstack/react-query";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { CheckCircle, Loader2, Heart, ArrowRight } from "lucide-react";
import { motion } from "framer-motion";
import confetti from "canvas-confetti";

export default function CheckoutSuccess() {
  const [, setLocation] = useLocation();
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [projectId, setProjectId] = useState<string | null>(null);
  const [showConfetti, setShowConfetti] = useState(false);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const sid = params.get("session_id");
    const pid = params.get("project_id");
    if (sid) {
      setSessionId(sid);
    }
    if (pid) {
      setProjectId(pid);
      // Show confetti immediately for project_id redirects (from embedded checkout/upsell)
      setShowConfetti(true);
    }
  }, []);

  // Query for session-based redirects (from Stripe hosted checkout)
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

  // Query for project-based redirects (from embedded checkout/upsell)
  const { data: projectData, isLoading: projectLoading } = useQuery({
    queryKey: ["/api/projects", projectId],
    queryFn: async () => {
      if (!projectId) return null;
      const response = await fetch(`/api/projects/${projectId}`);
      if (!response.ok) throw new Error("Failed to load project");
      return response.json();
    },
    enabled: !!projectId && !sessionId,
  });

  useEffect(() => {
    if (sessionData?.status === "paid" || showConfetti) {
      confetti({
        particleCount: 100,
        spread: 70,
        origin: { y: 0.6 },
        colors: ["#C9A36A", "#F7F3ED", "#0B0B0B"],
      });
    }
  }, [sessionData?.status, showConfetti]);

  const isLoading = sessionId ? sessionLoading : (projectId ? projectLoading : false);
  const hasData = sessionId || projectId;

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F7F3ED] dark:bg-[#0B0B0B]">
        <Loader2 className="w-8 h-8 animate-spin text-[#C9A36A]" />
      </div>
    );
  }

  // Get data from either source
  const displayProjectId = sessionData?.projectId || projectId;
  const displayPackageTier = sessionData?.packageTier || projectData?.packageTier;

  const packageNames: Record<string, string> = {
    standard: "Standard Digital Package",
    pro: "Pro Edit Package",
    video_card: "Video Card Keepsake",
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
          className="w-full max-w-md"
        >
          <Card className="border-[#C9A36A]/30 bg-white dark:bg-card shadow-xl">
            <CardContent className="pt-8 pb-6 text-center space-y-6">
              <motion.div
                initial={{ scale: 0 }}
                animate={{ scale: 1 }}
                transition={{ delay: 0.2, type: "spring", stiffness: 200 }}
                className="w-20 h-20 mx-auto rounded-full bg-[#C9A36A]/10 flex items-center justify-center"
              >
                <CheckCircle className="w-12 h-12 text-[#C9A36A]" />
              </motion.div>

              <div className="space-y-2">
                <h1 className="text-2xl font-bold text-[#0B0B0B] dark:text-foreground">
                  Payment Successful!
                </h1>
                <p className="text-muted-foreground">
                  Thank you for your order. We'll start working on your video gift right away.
                </p>
              </div>

              {displayPackageTier && (
                <div className="bg-[#C9A36A]/5 rounded-lg p-4">
                  <p className="text-sm text-muted-foreground">Package selected</p>
                  <p className="text-lg font-semibold text-[#0B0B0B] dark:text-foreground">
                    {packageNames[displayPackageTier] || displayPackageTier}
                  </p>
                </div>
              )}

              <div className="space-y-3 pt-2">
                <p className="text-sm text-muted-foreground">
                  We'll send you updates via text as we work on your compilation.
                </p>
                
                {displayProjectId && (
                  <Button
                    onClick={() => setLocation(`/project/${displayProjectId}`)}
                    className="w-full bg-[#C9A36A] hover:bg-[#C9A36A]/90 text-white"
                    data-testid="button-back-to-project"
                  >
                    Back to Your Project
                    <ArrowRight className="ml-2 h-4 w-4" />
                  </Button>
                )}

                <Link href="/">
                  <Button
                    variant="outline"
                    className="w-full border-[#C9A36A]/30 hover:bg-[#C9A36A]/5"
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
