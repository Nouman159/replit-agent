import { useState, useEffect } from "react";
import { useParams, useLocation } from "wouter";
import { useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Check, ArrowRight, Loader2 } from "lucide-react";

import packageStandardVideo from "@/assets/videos/package-standard-preview.mp4";
import packageProVideo from "@/assets/videos/package-pro-preview.mp4";
import packageVideoCardVideo from "@/assets/videos/package-videocard-preview.mp4";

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
    setLocation(`/checkout/${projectId}/${selectedPackage}`);
  };

  return (
    <div className="min-h-screen bg-[#F7F3ED] dark:bg-background py-8 px-4">
      <div className="max-w-5xl mx-auto">
        <div className="text-center mb-10">
          <h1 className="text-2xl sm:text-3xl font-semibold text-[#0B0B0B] dark:text-foreground mb-2">
            Choose Your Package
          </h1>
          <p className="text-muted-foreground">
            {project.recipientFullName}'s gift
          </p>
        </div>

        <div className="grid gap-6 md:grid-cols-3 mb-10">
          <PackageCard
            video={packageStandardVideo}
            title="Standard"
            price={20}
            subtitle="Digital video"
            selected={selectedPackage === "standard"}
            onClick={() => setSelectedPackage("standard")}
            testId="card-package-standard"
          />

          <PackageCard
            video={packageProVideo}
            title="Pro Edit"
            price={35}
            subtitle="Captions & music"
            selected={selectedPackage === "pro"}
            onClick={() => setSelectedPackage("pro")}
            testId="card-package-pro"
          />

          <PackageCard
            video={packageVideoCardVideo}
            title="Video Card"
            price={100}
            subtitle="Physical keepsake"
            selected={selectedPackage === "video_card"}
            onClick={() => setSelectedPackage("video_card")}
            recommended
            testId="card-package-video-card"
          />
        </div>

        <div className="flex justify-center">
          <Button
            size="lg"
            onClick={handleContinue}
            className="bg-[#C9A36A] text-white px-12"
            data-testid="button-continue-to-checkout"
          >
            Continue
            <ArrowRight className="w-4 h-4 ml-2" />
          </Button>
        </div>
      </div>
    </div>
  );
}

function PackageCard({
  video,
  title,
  price,
  subtitle,
  selected,
  onClick,
  recommended,
  testId,
}: {
  video: string;
  title: string;
  price: number;
  subtitle: string;
  selected: boolean;
  onClick: () => void;
  recommended?: boolean;
  testId: string;
}) {
  return (
    <div
      onClick={onClick}
      className={`relative cursor-pointer rounded-2xl overflow-hidden transition-all bg-white dark:bg-card ${
        selected
          ? "ring-3 ring-[#C9A36A] shadow-lg"
          : "ring-1 ring-border"
      }`}
      data-testid={testId}
    >
      {recommended && (
        <div className="absolute top-3 right-3 bg-[#C9A36A] text-white text-xs font-medium px-3 py-1 rounded-full z-10">
          Recommended
        </div>
      )}

      <div className="aspect-[3/4] bg-[#F7F3ED] dark:bg-muted/50 flex items-center justify-center overflow-hidden">
        <video
          src={video}
          autoPlay
          loop
          muted
          playsInline
          className="w-full h-full object-cover"
        />
      </div>

      <div className="p-5 text-center">
        <h3 className="text-lg font-semibold text-[#0B0B0B] dark:text-foreground">
          {title}
        </h3>
        <p className="text-sm text-muted-foreground mb-3">{subtitle}</p>
        <div className="flex items-center justify-center gap-2">
          <span className="text-2xl font-bold text-[#C9A36A]">${price}</span>
          {selected && (
            <div className="w-6 h-6 rounded-full bg-[#C9A36A] flex items-center justify-center">
              <Check className="w-4 h-4 text-white" />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
