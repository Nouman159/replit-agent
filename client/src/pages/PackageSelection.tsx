import { useState, useEffect } from "react";
import { useParams, useLocation } from "wouter";
import { useQuery } from "@tanstack/react-query";
import { motion } from "framer-motion";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { 
  ArrowLeft, 
  ArrowRight, 
  Check, 
  Sparkles, 
  Play, 
  Loader2,
  Gift
} from "lucide-react";

type PackageTier = "standard" | "pro" | "video_card";

interface Organization {
  id: number;
  cardCreditsEnabled?: boolean;
}

interface Project {
  id: string;
  recipientFullName: string;
  occasionType: string;
  submissions?: any[];
  organizationId?: number | null;
}

export default function PackageSelection() {
  const { projectId } = useParams<{ projectId: string }>();
  const [, setLocation] = useLocation();
  const [selectedPackage, setSelectedPackage] = useState<PackageTier>("video_card");

  const { data: project, isLoading } = useQuery<Project>({
    queryKey: ["/api/projects", projectId],
  });

  const { data: organization } = useQuery<Organization>({
    queryKey: ["/api/organizations", project?.organizationId],
    enabled: !!project?.organizationId,
  });

  useEffect(() => {
    if (project?.organizationId && organization?.cardCreditsEnabled) {
      setLocation(`/project/${projectId}`);
    }
  }, [project, organization, projectId, setLocation]);

  const submissionCount = project?.submissions?.length || 0;

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F7F3ED] dark:bg-background">
        <Loader2 className="w-8 h-8 animate-spin text-[#C9A36A]" />
      </div>
    );
  }

  if (!project) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F7F3ED] dark:bg-background">
        <p className="text-muted-foreground">Project not found</p>
      </div>
    );
  }

  const handleContinue = () => {
    const tier = selectedPackage === "video_card" ? "video_card" : selectedPackage;
    setLocation(`/checkout/${projectId}/${tier}`);
  };

  return (
    <div className="min-h-screen bg-[#F7F3ED] dark:bg-background">
      <div className="max-w-4xl mx-auto px-4 py-8">
        <Button 
          variant="ghost"
          onClick={() => setLocation(`/project/${projectId}`)}
          className="mb-6"
          data-testid="button-back-to-project"
        >
          <ArrowLeft className="w-4 h-4 mr-2" />
          Back to project
        </Button>

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="text-center mb-8"
        >
          <div className="w-16 h-16 mx-auto mb-4 rounded-full bg-[#C9A36A]/20 flex items-center justify-center">
            <Gift className="w-8 h-8 text-[#C9A36A]" />
          </div>
          <h1 className="text-3xl sm:text-4xl font-bold text-[#0B0B0B] dark:text-foreground mb-2">
            Choose Your Package
          </h1>
          <p className="text-muted-foreground">
            {project.recipientFullName}'s {project.occasionType} Gift • {submissionCount} video{submissionCount !== 1 ? 's' : ''} collected
          </p>
        </motion.div>

        <div className="grid gap-6 md:grid-cols-3 mb-8">
          <PackageCard
            title="Standard"
            price={20}
            selected={selectedPackage === "standard"}
            onClick={() => setSelectedPackage("standard")}
            features={[
              "Vertical 9:16 montage",
              "Smooth transitions",
              "Digital download",
              "Share anywhere"
            ]}
            testId="card-package-standard"
          />

          <PackageCard
            title="Pro Edit"
            price={35}
            selected={selectedPackage === "pro"}
            onClick={() => setSelectedPackage("pro")}
            popular
            features={[
              "Everything in Standard",
              "Auto-generated captions",
              "Background music",
              "Professional polish"
            ]}
            testId="card-package-pro"
          />

          <PackageCard
            title="Physical Video Card"
            price={100}
            selected={selectedPackage === "video_card"}
            onClick={() => setSelectedPackage("video_card")}
            premium
            features={[
              "Everything in Pro Edit",
              "Premium linen card",
              "Built-in 1080p screen",
              "Free shipping included"
            ]}
            testId="card-package-video-card"
          />
        </div>

        <div className="bg-white dark:bg-card rounded-2xl border-2 border-[#C9A36A] p-6 mb-8">
          <div className="flex flex-col lg:flex-row gap-6">
            <div className="flex-1">
              <h3 className="text-xl font-semibold text-[#0B0B0B] dark:text-foreground mb-4 flex items-center gap-2">
                <Sparkles className="w-5 h-5 text-[#C9A36A]" />
                The Physical Video Card Experience
              </h3>
              <p className="text-muted-foreground mb-4">
                Imagine their face when they open a beautiful linen card and see a video playing just for them. 
                It's not just a gift—it's a keepsake they'll treasure forever.
              </p>
              <ul className="space-y-2 text-sm">
                <li className="flex items-center gap-2 text-muted-foreground">
                  <Check className="w-4 h-4 text-[#C9A36A]" />
                  High-quality 1080p embedded screen
                </li>
                <li className="flex items-center gap-2 text-muted-foreground">
                  <Check className="w-4 h-4 text-[#C9A36A]" />
                  Rechargeable with included USB cable
                </li>
                <li className="flex items-center gap-2 text-muted-foreground">
                  <Check className="w-4 h-4 text-[#C9A36A]" />
                  Arrives in 5-7 business days
                </li>
              </ul>
            </div>
            <div className="lg:w-72 aspect-[4/3] rounded-xl bg-gradient-to-br from-[#C9A36A]/20 to-[#8B7355]/20 flex items-center justify-center overflow-hidden">
              <div className="text-center p-6">
                <div className="w-40 h-32 mx-auto bg-white dark:bg-card rounded-lg shadow-xl flex items-center justify-center mb-3 relative">
                  <div className="absolute inset-2 bg-gradient-to-br from-[#C9A36A]/30 to-[#C9A36A]/10 rounded flex items-center justify-center">
                    <Play className="w-8 h-8 text-[#C9A36A]" />
                  </div>
                </div>
                <p className="text-xs text-muted-foreground">Premium Linen Video Card</p>
              </div>
            </div>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row gap-4 justify-center">
          <Button
            variant="outline"
            size="lg"
            onClick={() => setLocation(`/project/${projectId}`)}
            data-testid="button-cancel"
          >
            <ArrowLeft className="w-4 h-4 mr-2" />
            Go Back
          </Button>
          <Button
            size="lg"
            onClick={handleContinue}
            className="bg-[#C9A36A] text-white"
            data-testid="button-continue-to-checkout"
          >
            Continue to Checkout
            <ArrowRight className="w-4 h-4 ml-2" />
          </Button>
        </div>

        <p className="text-center text-sm text-muted-foreground mt-4">
          Secure checkout with Apple Pay, Google Pay & card
        </p>
      </div>
    </div>
  );
}

function PackageCard({
  title,
  price,
  selected,
  onClick,
  features,
  popular,
  premium,
  testId,
}: {
  title: string;
  price: number;
  selected: boolean;
  onClick: () => void;
  features: string[];
  popular?: boolean;
  premium?: boolean;
  testId: string;
}) {
  return (
    <Card 
      className={`relative cursor-pointer transition-all h-full ${
        selected 
          ? 'border-2 border-[#C9A36A] shadow-lg ring-2 ring-[#C9A36A]/20' 
          : 'border-2 border-border'
      } ${premium ? 'bg-gradient-to-br from-[#C9A36A]/5 to-[#C9A36A]/10' : ''}`}
      onClick={onClick}
      data-testid={testId}
    >
        {popular && (
          <Badge className="absolute -top-3 left-1/2 -translate-x-1/2 bg-[#C9A36A] text-white">
            Most Popular
          </Badge>
        )}
        {premium && (
          <Badge className="absolute -top-3 left-1/2 -translate-x-1/2 bg-gradient-to-r from-[#C9A36A] to-[#8B7355] text-white">
            <Sparkles className="w-3 h-3 mr-1" />
            Best Value
          </Badge>
        )}
        <CardContent className="pt-8 pb-6">
          <div className="text-center mb-4">
            <h3 className="text-lg font-semibold text-[#0B0B0B] dark:text-foreground mb-1">
              {title}
            </h3>
            <div className="flex items-baseline justify-center gap-1">
              <span className="text-3xl font-bold text-[#C9A36A]">${price}</span>
            </div>
          </div>
          
          <ul className="space-y-2">
            {features.map((feature, i) => (
              <li key={i} className="flex items-start gap-2 text-sm text-muted-foreground">
                <Check className="w-4 h-4 text-[#C9A36A] flex-shrink-0 mt-0.5" />
                {feature}
              </li>
            ))}
          </ul>

          <div className={`mt-4 py-2 rounded-lg flex items-center justify-center ${
            selected 
              ? 'bg-[#C9A36A] text-white' 
              : 'bg-muted text-muted-foreground'
          }`}>
            {selected ? (
              <span className="flex items-center gap-2 font-medium text-sm">
                <Check className="w-4 h-4" />
                Selected
              </span>
            ) : (
              <span className="text-sm">Click to select</span>
            )}
          </div>
        </CardContent>
      </Card>
  );
}
