import { useParams, useSearch } from "wouter";
import { useQuery } from "@tanstack/react-query";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { 
  Video, Users, CheckCircle, 
  Play, Heart, Link2, Clock, ChevronDown, ChevronUp
} from "lucide-react";
import { format } from "date-fns";
import { motion } from "framer-motion";
import { useState, useMemo } from "react";
import { Link } from "wouter";
import { 
  THEME_STYLES,
  type ThemeStyle 
} from "@/components/dashboard";
import defaultTitleCard from "@assets/Screenshot_2026-01-10_at_3.47.55_PM_1768088887014.png";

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
  };
  hasSubmitted: boolean;
  submissionCount: number;
  videoGallery: VideoGalleryItem[];
  contributors: Array<{
    id: string;
    name: string;
    hasSubmitted: boolean;
    type: string;
  }>;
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
  
  const theme = THEME_STYLES[themeStyle];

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

  const { project, videoGallery, contributors, submissionCount } = projectData;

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
          <div className="flex items-center gap-2">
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

            {/* Why Message - Read Only */}
            {project.message && (
              <div className="order-3 lg:order-none">
                <Card className={`${theme.cardBg} dark:bg-card border-border/40`}>
                  <CardContent className="pt-4">
                    <p className={`text-sm ${theme.textSecondary} ${theme.bodyFont} mb-2`}>A message from the organizer:</p>
                    <p className={`${theme.textPrimary} ${theme.bodyFont} dark:text-foreground italic`}>
                      "{project.message}"
                    </p>
                  </CardContent>
                </Card>
              </div>
            )}

            {/* My Video (if submitted) */}
            {hasSubmitted && myVideo && (
              <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                className="order-2 lg:order-none"
              >
                <div className="flex items-center gap-2 mb-3">
                  <CheckCircle className="w-5 h-5 text-green-500" />
                  <h3 className={`font-medium ${theme.textPrimary} ${theme.bodyFont} dark:text-foreground`}>
                    Your Submitted Video
                  </h3>
                </div>
                <Card className="border-green-200 dark:border-green-800/50 bg-green-50/50 dark:bg-green-950/20 overflow-hidden">
                  <CardContent className="p-0">
                    <div className="aspect-video bg-black relative">
                      <video
                        src={myVideo.videoUrl}
                        className="w-full h-full object-contain"
                        controls
                        playsInline
                        data-testid="video-my-submission"
                      />
                    </div>
                    <div className="p-4 flex items-center justify-between">
                      <div>
                        <p className="font-medium text-foreground">{myVideo.contributorName}</p>
                        <p className="text-sm text-muted-foreground">
                          Submitted {format(new Date(myVideo.createdAt), "MMM d, yyyy")}
                        </p>
                      </div>
                      <Badge variant="outline" className="text-green-600 border-green-300">
                        <CheckCircle className="w-3 h-3 mr-1" />
                        Received
                      </Badge>
                    </div>
                  </CardContent>
                </Card>
              </motion.div>
            )}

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

            {/* Stats Summary */}
            <div className="order-4 lg:order-none flex gap-3">
              <Card className={`flex-1 ${theme.cardBg} dark:bg-card border-border/40`}>
                <CardContent className="pt-4 text-center">
                  <div className={`text-2xl font-bold ${theme.accent}`}>{videoGallery?.length || 0}</div>
                  <p className={`text-sm ${theme.textSecondary}`}>Videos</p>
                </CardContent>
              </Card>
              <Card className={`flex-1 ${theme.cardBg} dark:bg-card border-border/40`}>
                <CardContent className="pt-4 text-center">
                  <div className={`text-2xl font-bold ${theme.accent}`}>{submittedCount}</div>
                  <p className={`text-sm ${theme.textSecondary}`}>Submitted</p>
                </CardContent>
              </Card>
              <Card className={`flex-1 ${theme.cardBg} dark:bg-card border-border/40`}>
                <CardContent className="pt-4 text-center">
                  <div className={`text-2xl font-bold ${theme.accent}`}>{totalContributors}</div>
                  <p className={`text-sm ${theme.textSecondary}`}>Total</p>
                </CardContent>
              </Card>
            </div>

            {/* Submissions List - Read Only */}
            <div className="order-6 lg:order-none">
              <div className="flex items-center justify-between mb-4">
                <h3 className={`text-lg font-medium ${theme.textPrimary} ${theme.bodyFont} dark:text-foreground`}>
                  Video Submissions ({videoGallery?.length || 0})
                </h3>
              </div>
              
              {videoGallery && videoGallery.length > 0 ? (
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                  {videoGallery.map((video) => (
                    <div
                      key={video.id}
                      className="relative aspect-[9/16] rounded-lg overflow-hidden bg-black cursor-pointer group"
                      onClick={() => setSelectedVideo(video)}
                      data-testid={`video-thumbnail-${video.id}`}
                    >
                      {video.thumbnailUrl ? (
                        <img 
                          src={video.thumbnailUrl} 
                          alt={`Video by ${video.contributorName}`}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <video
                          src={video.videoUrl}
                          className="w-full h-full object-cover"
                          muted
                          preload="metadata"
                        />
                      )}
                      <div className="absolute inset-0 bg-black/30 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                        <div className="w-12 h-12 rounded-full bg-white/90 flex items-center justify-center">
                          <Play className="w-6 h-6 text-[#0B0B0B] ml-1" />
                        </div>
                      </div>
                      <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black/80 to-transparent p-2">
                        <p className="text-white text-xs font-medium truncate">
                          {video.contributorName}
                        </p>
                        {video.durationSeconds && (
                          <p className="text-white/70 text-xs">
                            {Math.floor(video.durationSeconds / 60)}:{String(video.durationSeconds % 60).padStart(2, '0')}
                          </p>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className={`text-center py-8 px-4 rounded-xl ${theme.cardBgLight} dark:bg-muted/20 border border-dashed border-border/60`}>
                  <div className={`w-12 h-12 mx-auto mb-3 rounded-full ${theme.cardBg} flex items-center justify-center`}>
                    <Video className={`w-6 h-6 ${theme.textSecondary}`} />
                  </div>
                  <p className={`${theme.textSecondary} ${theme.bodyFont} mb-1`}>No videos yet</p>
                  <p className={`text-sm ${theme.textSecondary} ${theme.bodyFont}`}>
                    Be the first to contribute!
                  </p>
                </div>
              )}
            </div>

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
              <Card className="overflow-hidden shadow-xl">
                <div className="relative aspect-video bg-black">
                  {project.compiledVideoUrl ? (
                    <video
                      src={project.compiledVideoUrl}
                      className="w-full h-full object-contain"
                      controls
                      poster={defaultTitleCard}
                      data-testid="video-compiled-preview"
                    />
                  ) : (
                    <>
                      <img 
                        src={defaultTitleCard}
                        alt="Video Gift Preview"
                        className="w-full h-full object-cover"
                      />
                      <div className="absolute inset-0 flex items-center justify-center">
                        <div className="text-center">
                          <div className="w-16 h-16 rounded-full bg-white/20 backdrop-blur-sm flex items-center justify-center mx-auto mb-3">
                            <Heart className="w-8 h-8 text-white" />
                          </div>
                          <p className="text-white text-lg font-medium drop-shadow-lg">
                            {project.recipientFullName}'s Gift
                          </p>
                          <p className="text-white/70 text-sm mt-1">
                            Video compilation in progress...
                          </p>
                        </div>
                      </div>
                    </>
                  )}
                </div>
                <CardContent className="p-4 bg-gradient-to-b from-amber-50/50 to-white dark:from-card dark:to-card">
                  <div className="text-center space-y-3">
                    <p className={`text-sm ${theme.textSecondary}`}>
                      {videoGallery?.length || 0} video{(videoGallery?.length || 0) !== 1 ? 's' : ''} collected
                    </p>
                    <div className="flex items-center justify-center gap-2 text-xs text-muted-foreground">
                      <Clock className="w-3 h-3" />
                      {project.deliveryDeadline 
                        ? `Due ${format(new Date(project.deliveryDeadline), "MMM d")}`
                        : "No deadline set"}
                    </div>
                  </div>
                </CardContent>
              </Card>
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
              src={selectedVideo.videoUrl}
              className="w-full rounded-lg"
              controls
              autoPlay
              data-testid="video-player-modal"
            />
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
