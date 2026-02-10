import { useParams, useSearch } from "wouter";
import { useQuery } from "@tanstack/react-query";
import { getQueryFn } from "@/lib/queryClient";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { 
  Video, Users, CheckCircle, 
  Play, Heart, Link2, Clock, ChevronDown, ChevronUp, Settings, EyeOff
} from "lucide-react";
import { format } from "date-fns";
import { motion } from "framer-motion";
import { useState, useMemo, useEffect, useRef } from "react";
import { Link } from "wouter";
import { VideoThumbnail } from "@/components/VideoThumbnail";
import { useVideoThumbnail } from "@/hooks/useVideoThumbnail";
import { 
  THEME_STYLES,
  type ThemeStyle,
  VideoPreviewPlayer,
  getDefaultCoverForOccasion,
  isBundledCover
} from "@/components/dashboard";
import defaultTitleCard from "@assets/Screenshot_2026-01-10_at_3.47.55_PM_1768088887014.png";
import { GiftWrapAnimation } from "@/components/GiftWrapAnimation";

interface VideoGalleryItem {
  id: string;
  contributorName: string;
  videoUrl: string;
  thumbnailUrl: string | null;
  durationSeconds: number | null;
  createdAt: string;
}

interface ProjectData {
  project: {
    id: string;
    recipientFullName: string;
    occasionType: string;
    occasionDate: string | null;
    deliveryDeadline: string | null;
    message: string;
    useValentineTemplate: boolean;
    status: string;
    compiledVideoUrl: string | null;
    compiledSubmissionCount: number | null;
    coverImageUrl: string | null;
    ownerId: string | null;
    organizationId: string | null;
  };
  hasSubmitted: boolean;
  submissionCount: number;
  videoGallery: VideoGalleryItem[];
  hiddenSubmissions: Array<{
    id: string;
    contributorName: string;
    thumbnailUrl: string | null;
    videoUrl: string | null;
  }>;
  contributors: Array<{
    id: string;
    name: string;
    hasSubmitted: boolean;
    type: string;
  }>;
  organization?: {
    id: string;
    name: string;
    logoUrl: string | null;
    defaultCoverImageUrl: string | null;
    primaryColor: string | null;
    secondaryColor: string | null;
    welcomeMessage: string | null;
  } | null;
}

function BlurredThumbnail({ videoUrl, thumbnailUrl, contributorName }: { 
  videoUrl: string | null; 
  thumbnailUrl: string | null; 
  contributorName: string;
}) {
  const extractedThumb = useVideoThumbnail(!thumbnailUrl ? videoUrl : null);
  const thumb = thumbnailUrl || extractedThumb;
  const videoRef = useRef<HTMLVideoElement>(null);
  const [fallbackReady, setFallbackReady] = useState(false);

  return (
    <div 
      className="relative aspect-[9/16] rounded-lg overflow-hidden bg-muted"
      data-testid={`blurred-thumbnail-${contributorName}`}
    >
      {thumb ? (
        <img 
          src={thumb} 
          alt="" 
          className="w-full h-full object-cover blur-lg scale-110"
        />
      ) : videoUrl ? (
        <video
          ref={videoRef}
          className={`w-full h-full object-cover blur-lg scale-110 ${fallbackReady ? '' : 'invisible'}`}
          muted
          playsInline
          preload="metadata"
          poster={videoUrl?.startsWith('/objects/') || videoUrl?.startsWith('/public-objects/') ? `/api/video-poster${videoUrl}` : undefined}
          onLoadedData={() => {
            if (videoRef.current) {
              videoRef.current.currentTime = 0.1;
            }
          }}
          onSeeked={() => setFallbackReady(true)}
        >
          <source src={videoUrl} type="video/mp4" />
        </video>
      ) : null}
      <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/20">
        <EyeOff className="w-5 h-5 text-white/70 mb-1.5" />
        <span className="text-xs text-white/70 font-medium">{contributorName}</span>
      </div>
    </div>
  );
}

export default function PublicProjectDashboard() {
  const { token } = useParams<{ token: string }>();
  const searchString = useSearch();
  const searchParams = new URLSearchParams(searchString);
  const submissionToken = searchParams.get("s");
  const memberToken = searchParams.get("m");
  
  const [themeStyle] = useState<ThemeStyle>("classic");
  const [showContributors, setShowContributors] = useState(false);
  const [selectedVideo, setSelectedVideo] = useState<VideoGalleryItem | null>(null);
  const [giftUnwrapped, setGiftUnwrapped] = useState(false);
  
  const theme = THEME_STYLES[themeStyle];

  const { data: currentUser } = useQuery<{ id: string } | null>({
    queryKey: ["/api/auth/me"],
    queryFn: getQueryFn({ on401: "returnNull" }),
  });

  const { data: projectData, isLoading, error } = useQuery<ProjectData>({
    queryKey: ["/api/public/projects", token, submissionToken || null, memberToken || null],
    queryFn: async () => {
      if (!token) throw new Error("No token");
      // Build URL properly - token should be clean from route params
      let url = `/api/public/projects/${token}`;
      const queryParams: string[] = [];
      if (memberToken) queryParams.push(`m=${encodeURIComponent(memberToken)}`);
      if (submissionToken) queryParams.push(`s=${encodeURIComponent(submissionToken)}`);
      if (queryParams.length > 0) url += `?${queryParams.join("&")}`;
      
      console.log("Fetching public project:", url);
      const res = await fetch(url);
      if (!res.ok) throw new Error("Project not found");
      return res.json();
    },
    enabled: !!token,
  });

  const hasSubmitted = useMemo(() => {
    return projectData?.hasSubmitted || !!submissionToken || !!memberToken;
  }, [projectData, submissionToken, memberToken]);

  const myVideo = useMemo(() => {
    if (!hasSubmitted || !projectData?.videoGallery) return null;
    if (submissionToken) {
      return projectData.videoGallery.find(v => v.id === submissionToken) || projectData.videoGallery[0];
    }
    return projectData.videoGallery[0];
  }, [projectData, submissionToken, hasSubmitted]);

  const [orgCoverImage, setOrgCoverImage] = useState<string | null>(null);
  const coverImageLoaded = useRef(false);

  useEffect(() => {
    const org = projectData?.organization;
    const coverUrl = projectData?.project?.coverImageUrl;
    if (coverImageLoaded.current) return;
    if (!org) return;
    const hasCustomCover = coverUrl && !isBundledCover(coverUrl);
    if (hasCustomCover) return;

    coverImageLoaded.current = true;

    if (org.defaultCoverImageUrl) {
      setOrgCoverImage(org.defaultCoverImageUrl);
    } else if (org.logoUrl) {
      const canvas = document.createElement('canvas');
      canvas.width = 1080;
      canvas.height = 1920;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        const img = document.createElement('img');
        img.crossOrigin = 'anonymous';
        img.onload = () => {
          const maxLogoWidth = 400;
          const maxLogoHeight = 300;
          let logoWidth = img.width;
          let logoHeight = img.height;
          if (logoWidth > maxLogoWidth) {
            const ratio = maxLogoWidth / logoWidth;
            logoWidth = maxLogoWidth;
            logoHeight = logoHeight * ratio;
          }
          if (logoHeight > maxLogoHeight) {
            const ratio = maxLogoHeight / logoHeight;
            logoHeight = maxLogoHeight;
            logoWidth = logoWidth * ratio;
          }
          const x = (canvas.width - logoWidth) / 2;
          const y = (canvas.height - logoHeight) / 2;
          ctx.drawImage(img, x, y, logoWidth, logoHeight);
          setOrgCoverImage(canvas.toDataURL('image/png'));
        };
        img.src = org.logoUrl;
      }
    }
  }, [projectData?.organization, projectData?.project?.coverImageUrl]);

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-amber-50 via-white to-orange-50 dark:from-background dark:via-background dark:to-background">
        <div className="flex flex-col items-center gap-4">
          <div className="w-12 h-12 border-4 border-[#C9A36A] border-t-transparent rounded-full animate-spin" />
          <p className="text-muted-foreground">Loading project...</p>
        </div>
      </div>
    );
  }

  if (error || !projectData) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-amber-50 via-white to-orange-50 dark:from-background dark:via-background dark:to-background">
        <Card className="max-w-md mx-4">
          <CardContent className="pt-6 text-center">
            <Heart className="w-12 h-12 mx-auto mb-4 text-muted-foreground" />
            <h2 className="text-xl font-semibold mb-2">Project Not Found</h2>
            <p className="text-muted-foreground mb-4">
              This project may have been removed or the link is invalid.
            </p>
            <Link href="/">
              <Button className="bg-[#C9A36A] hover:bg-[#C9A36A]/90 text-white">
                Go Home
              </Button>
            </Link>
          </CardContent>
        </Card>
      </div>
    );
  }

  const { project, videoGallery, hiddenSubmissions = [], contributors, submissionCount } = projectData;
  const isOwner = !!(currentUser?.id && project.ownerId && currentUser.id === project.ownerId);

  const statusLabels: Record<string, string> = {
    draft: "Collecting",
    collecting: "Collecting",
    pending_compilation: "Ready to Compile",
    compiling: "Compiling",
    ready: "Ready",
    delivered: "Delivered"
  };

  const totalContributors = contributors?.length || 0;
  const submittedCount = submissionCount || 0;

  return (
    <div className="min-h-screen bg-gradient-to-br from-amber-50 via-white to-orange-50 dark:from-background dark:via-background dark:to-background">
      {/* Header */}
      <header className="sticky top-0 z-30 border-b bg-white/80 dark:bg-background/80 backdrop-blur-lg">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-3 flex items-center justify-between">
          <Link href="/" className="flex items-center gap-2">
            <Heart className="w-5 h-5 text-[#C9A36A]" />
            <span className="font-semibold text-[#C9A36A]">103Legacy</span>
          </Link>
          <div className="flex items-center gap-3">
            {isOwner && (
              <Link 
                href={`/dashboard/projects/${project.id}`}
                className="flex items-center gap-1 text-xs text-muted-foreground/70 hover:text-muted-foreground transition-colors"
                data-testid="link-manage-project"
              >
                <Settings className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Manage</span>
              </Link>
            )}
            <Badge 
              variant="outline" 
              className="bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/30 dark:text-amber-300 dark:border-amber-800"
              data-testid="badge-status"
            >
              {statusLabels[project.status] || project.status}
            </Badge>
          </div>
        </div>
      </header>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 lg:py-12">
        <div className="flex flex-col lg:grid lg:grid-cols-[1fr,400px] gap-6 lg:gap-12">
          
          {/* Left Column - Project Details */}
          <motion.div 
            className="contents lg:block lg:space-y-8"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
          >
            {/* Project Title + Deadline */}
            <div className="order-1 lg:order-none pl-1">
              <h1 className={`text-2xl sm:text-4xl lg:text-5xl font-bold ${theme.titleFont} tracking-tight leading-tight mb-2`}>
                <span className={`${theme.textPrimary} dark:text-foreground`} data-testid="text-project-title">
                  {project.recipientFullName}'s
                </span>{" "}
                <span className={theme.accent} data-testid="text-occasion-type">
                  {project.occasionType || "Special Occasion"}
                </span>{" "}
                <span className={`${theme.textPrimary} dark:text-foreground`}>Gift</span>
              </h1>
              
              <div className="flex items-baseline gap-1.5">
                <span className={`${theme.textSecondary} ${theme.bodyFont} text-sm sm:text-base`}>Submit videos by</span>
                <span className={`text-sm sm:text-lg font-medium ${theme.textPrimary} ${theme.bodyFont} dark:text-foreground`}>
                  {project.deliveryDeadline 
                    ? format(new Date(project.deliveryDeadline), "MMMM d, yyyy")
                    : "No deadline set"}
                </span>
              </div>
            </div>

            {/* Contributors Section */}
            <div className="order-5 lg:order-none">
              <button
                onClick={() => setShowContributors(!showContributors)}
                className="flex items-center justify-between w-full mb-3"
                data-testid="button-toggle-contributors"
              >
                <div className="flex items-center gap-2">
                  <Users className={`w-5 h-5 ${theme.accent}`} />
                  <h3 className={`font-medium ${theme.textPrimary} ${theme.bodyFont} dark:text-foreground`}>
                    Contributors ({totalContributors})
                  </h3>
                </div>
                {showContributors ? (
                  <ChevronUp className="w-4 h-4 text-muted-foreground" />
                ) : (
                  <ChevronDown className="w-4 h-4 text-muted-foreground" />
                )}
              </button>
              
              {showContributors && (
                <motion.div
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: "auto" }}
                  exit={{ opacity: 0, height: 0 }}
                >
                  <Card className={`${theme.cardBg} dark:bg-card border-border/40`}>
                    <CardContent className="pt-4">
                      <div className="space-y-2">
                        {contributors?.map(contributor => (
                          <div key={contributor.id} className="flex items-center justify-between py-2 border-b border-border/30 last:border-0">
                            <span className={`${theme.textPrimary} ${theme.bodyFont} dark:text-foreground`}>
                              {contributor.name}
                            </span>
                            {contributor.hasSubmitted ? (
                              <Badge variant="outline" className="text-green-600 border-green-300 text-xs">
                                <CheckCircle className="w-3 h-3 mr-1" />
                                Submitted
                              </Badge>
                            ) : (
                              <Badge variant="outline" className="text-amber-600 border-amber-300 text-xs">
                                <Clock className="w-3 h-3 mr-1" />
                                Pending
                              </Badge>
                            )}
                          </div>
                        ))}
                        {totalContributors === 0 && (
                          <p className={`text-sm ${theme.textSecondary} text-center py-4`}>
                            No contributors yet
                          </p>
                        )}
                      </div>
                    </CardContent>
                  </Card>
                </motion.div>
              )}
            </div>

            {/* Submissions List - Read Only */}
            {((videoGallery && videoGallery.length > 0) || hiddenSubmissions.length > 0) && (
              <div className="order-6 lg:order-none">
                <div className="flex items-center justify-between mb-4">
                  <h3 className={`text-lg font-medium ${theme.textPrimary} ${theme.bodyFont} dark:text-foreground`}>
                    Video Submissions ({(videoGallery?.length || 0) + hiddenSubmissions.length})
                  </h3>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                  {videoGallery?.map((video) => (
                    <VideoThumbnail
                      key={video.id}
                      videoUrl={video.videoUrl}
                      contributorName={video.contributorName}
                      durationSeconds={video.durationSeconds ?? undefined}
                      onClick={() => setSelectedVideo(video)}
                      testId={`video-thumbnail-${video.id}`}
                    />
                  ))}
                  {hiddenSubmissions.map((hidden) => (
                    <BlurredThumbnail
                      key={hidden.id}
                      videoUrl={hidden.videoUrl}
                      thumbnailUrl={hidden.thumbnailUrl}
                      contributorName={hidden.contributorName}
                    />
                  ))}
                </div>
              </div>
            )}

            {/* Add Video CTA */}
            {!hasSubmitted && (
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.4 }}
                className="order-7 lg:order-none text-center"
              >
                <Link href={`/c/${token}`}>
                  <Button 
                    size="lg" 
                    className="w-full h-14 rounded-xl bg-[#C9A36A] hover:bg-[#C9A36A]/90 text-white font-semibold"
                    data-testid="button-add-video"
                  >
                    <Video className="w-5 h-5 mr-2" />
                    Add Your Video
                  </Button>
                </Link>
                <p className="text-xs text-muted-foreground mt-4">
                  Your video will be part of a beautiful compilation gift
                </p>
              </motion.div>
            )}
          </motion.div>

          {/* Right Column - Preview Card */}
          <motion.div 
            className="contents lg:block lg:space-y-6"
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: 0.2 }}
          >
            <div className="order-2 lg:order-none lg:sticky lg:top-24">
              <h3 className={`font-medium ${theme.textPrimary} ${theme.bodyFont} dark:text-foreground mb-3`}>
                Video Preview:
              </h3>
              <GiftWrapAnimation
                isReady={Boolean(project.compiledVideoUrl)}
                onUnwrap={() => setGiftUnwrapped(true)}
                recipientName={project.recipientFullName}
                compiledVideoUrl={project.compiledVideoUrl}
              >
                <VideoPreviewPlayer
                  submissions={videoGallery?.map(v => ({
                    id: v.id,
                    videoUrl: v.videoUrl,
                    contributorName: v.contributorName
                  })) || []}
                  recipientName={project.recipientFullName}
                  occasionType={project.occasionType}
                  cardImage={
                    orgCoverImage
                      ? orgCoverImage
                      : project.coverImageUrl || getDefaultCoverForOccasion(project.occasionType) || null
                  }
                  onUploadImage={() => {}}
                  theme={theme}
                  useValentineTemplate={project.useValentineTemplate || false}
                  compiledVideoUrl={project.compiledVideoUrl}
                  compiledSubmissionCount={project.compiledSubmissionCount}
                  projectId={project.id}
                  isOrgProject={!!project.organizationId}
                  isOrgCoverLoading={!!project.organizationId && !orgCoverImage && !!(projectData?.organization?.logoUrl || projectData?.organization?.defaultCoverImageUrl)}
                  showEditButton={false}
                />
              </GiftWrapAnimation>
            </div>
          </motion.div>
        </div>
      </div>

      {/* Video Modal */}
      {selectedVideo && (
        <div 
          className="fixed inset-0 bg-black/90 z-50 flex items-center justify-center p-4"
          onClick={() => setSelectedVideo(null)}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            className="relative max-w-lg w-full max-h-[90vh]"
            onClick={e => e.stopPropagation()}
          >
            <video
              className="w-full rounded-lg"
              controls
              autoPlay
              playsInline
              preload="metadata"
              data-testid="video-player-modal"
              poster={selectedVideo.videoUrl?.startsWith('/objects/') || selectedVideo.videoUrl?.startsWith('/public-objects/') ? `/api/video-poster${selectedVideo.videoUrl}` : undefined}
            >
              <source src={selectedVideo.videoUrl} type="video/mp4" />
            </video>
            <div className="mt-3 text-center">
              <p className="text-white font-medium">{selectedVideo.contributorName}</p>
              <p className="text-white/60 text-sm">
                {format(new Date(selectedVideo.createdAt), "MMM d, yyyy")}
              </p>
            </div>
            <button
              onClick={() => setSelectedVideo(null)}
              className="absolute -top-10 right-0 text-white/80 hover:text-white text-sm"
              data-testid="button-close-video"
            >
              Close
            </button>
          </motion.div>
        </div>
      )}
    </div>
  );
}
