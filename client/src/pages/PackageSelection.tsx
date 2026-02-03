import { useState, useEffect, useRef } from "react";
import { useParams, useLocation } from "wouter";
import { useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Check, ArrowRight, Loader2, Play } from "lucide-react";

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

interface PackagePreviews {
  standard: string;
  pro: string;
  video_card: string;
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

  const { data: previews, isLoading: previewsLoading } = useQuery<PackagePreviews>({
    queryKey: ["/api/projects", projectId, "package-previews"],
    enabled: !!project && (project.submissions?.length ?? 0) > 0,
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

  const submissionCount = project.submissions?.length ?? 0;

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

        {previewsLoading && submissionCount > 0 ? (
          <div className="flex flex-col items-center justify-center py-20">
            <Loader2 className="w-8 h-8 animate-spin text-[#C9A36A] mb-4" />
            <p className="text-muted-foreground">Generating your previews...</p>
          </div>
        ) : (
          <div className="flex gap-4 md:gap-6 mb-10 overflow-x-auto pb-4 md:pb-0 md:overflow-visible md:grid md:grid-cols-3 snap-x snap-mandatory md:snap-none">
            <PackageCard
              videoUrl={previews?.standard}
              title="Standard"
              price={20}
              subtitle="Digital video"
              selected={selectedPackage === "standard"}
              onClick={() => setSelectedPackage("standard")}
              testId="card-package-standard"
              videoFit="contain"
            />

            <PackageCard
              videoUrl={previews?.video_card}
              title="Video Card"
              price={100}
              subtitle="Physical keepsake"
              selected={selectedPackage === "video_card"}
              onClick={() => setSelectedPackage("video_card")}
              mostPopular
              testId="card-package-video-card"
              videoFit="cover"
              whiteBackground
            />

            <PackageCard
              videoUrl={previews?.pro}
              title="Pro Edit"
              price={35}
              subtitle="Captions & music"
              selected={selectedPackage === "pro"}
              onClick={() => setSelectedPackage("pro")}
              testId="card-package-pro"
              videoFit="contain"
            />
          </div>
        )}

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
  videoUrl,
  title,
  price,
  subtitle,
  selected,
  onClick,
  mostPopular,
  testId,
  videoFit = "cover",
  whiteBackground = false,
}: {
  videoUrl?: string;
  title: string;
  price: number;
  subtitle: string;
  selected: boolean;
  onClick: () => void;
  mostPopular?: boolean;
  testId: string;
  videoFit?: "cover" | "contain";
  whiteBackground?: boolean;
}) {
  const [isPlaying, setIsPlaying] = useState(false);
  const videoRef = useRef<HTMLVideoElement>(null);

  const handlePlayClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (videoRef.current) {
      if (isPlaying) {
        videoRef.current.pause();
        setIsPlaying(false);
      } else {
        videoRef.current.play();
        setIsPlaying(true);
      }
    }
  };

  return (
    <div
      onClick={onClick}
      className={`relative cursor-pointer rounded-2xl overflow-visible bg-white dark:bg-card flex-shrink-0 w-[280px] md:w-full snap-center hover-elevate active-elevate-2 ${
        selected
          ? "ring-4 ring-[#C9A36A] shadow-lg"
          : "ring-1 ring-border"
      }`}
      data-testid={testId}
    >
      {mostPopular && (
        <div className="absolute top-3 left-1/2 -translate-x-1/2 bg-[#C9A36A] text-white text-xs font-medium px-3 py-1 rounded-full z-10">
          Most Popular
        </div>
      )}

      <div className={`aspect-square flex items-center justify-center overflow-hidden relative ${
        whiteBackground ? "bg-white" : "bg-[#F7F3ED] dark:bg-muted/50"
      }`}>
        {videoUrl ? (
          <>
            <video
              ref={videoRef}
              src={videoUrl}
              loop
              playsInline
              className={`w-full h-full ${videoFit === "contain" ? "object-contain" : "object-cover"}`}
              onEnded={() => setIsPlaying(false)}
            />
            {!isPlaying && (
              <div
                onClick={handlePlayClick}
                className="absolute inset-0 flex items-center justify-center bg-black/20 cursor-pointer"
                data-testid={`${testId}-play-button`}
              >
                <div className="w-14 h-14 rounded-full bg-white/90 flex items-center justify-center shadow-lg">
                  <Play className="w-6 h-6 text-[#0B0B0B] ml-1" fill="currentColor" />
                </div>
              </div>
            )}
            {isPlaying && (
              <div
                onClick={handlePlayClick}
                className="absolute inset-0 cursor-pointer"
              />
            )}
          </>
        ) : (
          <div className="flex flex-col items-center justify-center text-muted-foreground">
            <Loader2 className="w-6 h-6 animate-spin mb-2" />
            <span className="text-sm">Loading...</span>
          </div>
        )}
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
