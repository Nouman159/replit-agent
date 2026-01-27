import { useState, useEffect } from "react";
import { useParams, useLocation } from "wouter";
import { useQuery, useMutation } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Loader2, ArrowRight, Check, Gift, Sparkles, Star, X } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import confetti from "canvas-confetti";

const PACKAGE_FEATURES = {
  standard: {
    name: "Standard Digital",
    price: "$20",
    features: ["Digital vertical montage", "720p resolution", "Basic transitions"],
  },
  pro: {
    name: "Pro Edit",
    price: "$35",
    features: ["Professional captions", "Background music", "Smooth transitions", "1080p resolution"],
  },
  video_card: {
    name: "Video Card Keepsake",
    price: "$100",
    features: ["Premium linen card", "Built-in 1080p screen", "Physical keepsake", "Gift-ready packaging"],
  },
};

function formatPrice(cents: number): string {
  return `$${(cents / 100).toFixed(0)}`;
}

export default function UpsellPage() {
  const params = useParams<{ projectId: string }>();
  const [, setLocation] = useLocation();
  const [countdown, setCountdown] = useState(120); // 2 minute countdown
  const [isProcessing, setIsProcessing] = useState(false);
  const { toast } = useToast();

  // Fetch upsell offer
  const { data: upsellData, isLoading } = useQuery({
    queryKey: ["/api/checkout/upsell", params.projectId],
    queryFn: async () => {
      const res = await fetch(`/api/checkout/upsell/${params.projectId}`);
      if (!res.ok) throw new Error("Failed to load upsell");
      return res.json();
    },
    enabled: !!params.projectId,
  });

  // Countdown timer
  useEffect(() => {
    if (countdown <= 0) return;
    
    const timer = setInterval(() => {
      setCountdown((prev) => {
        if (prev <= 1) {
          clearInterval(timer);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(timer);
  }, []);

  // Process upsell mutation
  const processUpsell = useMutation({
    mutationFn: async () => {
      const res = await apiRequest("POST", "/api/checkout/upsell", {
        projectId: params.projectId,
        newPackageTier: upsellData?.upsellTier,
      });
      return res.json();
    },
    onSuccess: (data) => {
      if (data.success) {
        // Trigger confetti
        confetti({
          particleCount: 100,
          spread: 70,
          origin: { y: 0.6 },
          colors: ["#C9A36A", "#F7F3ED", "#0B0B0B"],
        });

        toast({
          title: "Upgrade successful!",
          description: `You've upgraded to ${upsellData?.upsellTierName}`,
        });

        // Redirect to success page after brief delay
        setTimeout(() => {
          setLocation(`/checkout/success?project_id=${params.projectId}&upgraded=true`);
        }, 2000);
      }
    },
    onError: (error: Error) => {
      toast({
        title: "Upgrade failed",
        description: error.message || "Could not process upgrade",
        variant: "destructive",
      });
      setIsProcessing(false);
    },
  });

  const handleUpgrade = () => {
    setIsProcessing(true);
    processUpsell.mutate();
  };

  const handleDecline = () => {
    setLocation(`/checkout/success?project_id=${params.projectId}`);
  };

  // Format countdown as MM:SS
  const formatCountdown = () => {
    const mins = Math.floor(countdown / 60);
    const secs = countdown % 60;
    return `${mins}:${secs.toString().padStart(2, "0")}`;
  };

  // Handle redirect when no upsell is available
  useEffect(() => {
    if (!isLoading && upsellData && !upsellData.hasUpsell) {
      setLocation(`/checkout/success?project_id=${params.projectId}`);
    }
  }, [isLoading, upsellData, params.projectId, setLocation]);

  if (isLoading) {
    return (
      <div className="min-h-screen bg-[#F7F3ED] dark:bg-[#0B0B0B] flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-[#C9A36A]" />
      </div>
    );
  }

  // No upsell available (already at highest tier) - will redirect in useEffect
  if (!upsellData?.hasUpsell) {
    return (
      <div className="min-h-screen bg-[#F7F3ED] dark:bg-[#0B0B0B] flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-[#C9A36A]" />
      </div>
    );
  }

  const upsellInfo = PACKAGE_FEATURES[upsellData.upsellTier as keyof typeof PACKAGE_FEATURES];
  const currentInfo = PACKAGE_FEATURES[upsellData.currentTier as keyof typeof PACKAGE_FEATURES];

  // Defensive check - if package info not found, redirect to success
  if (!upsellInfo || !currentInfo) {
    console.error("Missing package info:", { upsellTier: upsellData.upsellTier, currentTier: upsellData.currentTier });
    setLocation(`/checkout/success?project_id=${params.projectId}`);
    return (
      <div className="min-h-screen bg-[#F7F3ED] dark:bg-[#0B0B0B] flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-[#C9A36A]" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-b from-[#0B0B0B] to-[#1a1a1a] py-8 px-4">
      <div className="max-w-lg mx-auto">
        {/* Timer badge */}
        <div className="text-center mb-6">
          <div className="inline-flex items-center gap-2 bg-red-500/10 text-red-400 px-4 py-2 rounded-full text-sm font-medium">
            <span className="animate-pulse w-2 h-2 bg-red-400 rounded-full" />
            Special offer expires in {formatCountdown()}
          </div>
        </div>

        {/* Main card */}
        <Card className="bg-[#1a1a1a] border-[#C9A36A]/30 overflow-hidden">
          {/* Header */}
          <div className="bg-gradient-to-r from-[#C9A36A] to-[#D4AF71] p-6 text-center">
            <div className="flex items-center justify-center gap-2 mb-2">
              <Sparkles className="w-6 h-6 text-white" />
              <span className="text-white/90 font-medium">EXCLUSIVE ONE-TIME OFFER</span>
              <Sparkles className="w-6 h-6 text-white" />
            </div>
            <h1 className="text-2xl font-bold text-white mb-1">
              Upgrade to {upsellInfo.name}
            </h1>
            <p className="text-white/80">
              Make {upsellData.recipientName}'s gift even more special!
            </p>
          </div>

          <CardContent className="p-6">
            {/* Current vs Upgrade */}
            <div className="flex items-center justify-center gap-4 mb-6">
              <div className="text-center">
                <p className="text-xs text-[#F7F3ED]/50 mb-1">CURRENT</p>
                <p className="text-sm text-[#F7F3ED]/70">{currentInfo.name}</p>
              </div>
              <ArrowRight className="w-5 h-5 text-[#C9A36A]" />
              <div className="text-center">
                <p className="text-xs text-[#C9A36A] mb-1">UPGRADE TO</p>
                <p className="text-sm font-semibold text-[#F7F3ED]">{upsellInfo.name}</p>
              </div>
            </div>

            {/* Price highlight */}
            <div className="bg-[#C9A36A]/10 border border-[#C9A36A]/30 rounded-lg p-4 mb-6 text-center">
              <p className="text-[#F7F3ED]/70 text-sm mb-1">Pay just the difference</p>
              <p className="text-4xl font-bold text-[#C9A36A]">
                +{formatPrice(upsellData.upsellAmount)}
              </p>
              <p className="text-[#F7F3ED]/50 text-xs mt-1">
                (normally {upsellInfo.price} for {upsellInfo.name})
              </p>
            </div>

            {/* Features */}
            <div className="mb-6">
              <p className="text-[#F7F3ED]/70 text-sm mb-3 text-center">
                What you'll get with {upsellInfo.name}:
              </p>
              <ul className="space-y-2">
                {upsellInfo.features.map((feature, index) => (
                  <li key={index} className="flex items-center gap-2 text-[#F7F3ED]">
                    <Check className="w-4 h-4 text-[#C9A36A] flex-shrink-0" />
                    <span>{feature}</span>
                  </li>
                ))}
              </ul>
            </div>

            {/* Trust badge */}
            <div className="flex items-center justify-center gap-2 text-[#F7F3ED]/50 text-xs mb-6">
              <Gift className="w-4 h-4" />
              <span>One-click payment using your saved card</span>
            </div>

            {/* Buttons */}
            <div className="space-y-3">
              <Button
                onClick={handleUpgrade}
                disabled={isProcessing || countdown === 0}
                className="w-full bg-[#C9A36A] hover:bg-[#C9A36A]/90 text-white py-6 text-lg font-semibold"
                data-testid="button-upgrade"
              >
                {isProcessing ? (
                  <>
                    <Loader2 className="w-5 h-5 mr-2 animate-spin" />
                    Processing...
                  </>
                ) : (
                  <>
                    <Star className="w-5 h-5 mr-2" />
                    Yes! Upgrade for +{formatPrice(upsellData.upsellAmount)}
                  </>
                )}
              </Button>

              <button
                onClick={handleDecline}
                disabled={isProcessing}
                className="w-full text-[#F7F3ED]/50 hover:text-[#F7F3ED]/70 text-sm py-3 transition-colors"
                data-testid="button-decline"
              >
                No thanks, I'll stick with {currentInfo.name}
              </button>
            </div>

            {countdown === 0 && (
              <div className="mt-4 text-center text-[#F7F3ED]/50 text-sm">
                <p>This special offer has expired.</p>
                <button
                  onClick={handleDecline}
                  className="text-[#C9A36A] hover:underline mt-1"
                >
                  Continue to your project
                </button>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Security note */}
        <p className="text-center text-xs text-[#F7F3ED]/30 mt-6">
          Secure payment powered by Stripe. Your card will be charged immediately.
        </p>
      </div>
    </div>
  );
}
