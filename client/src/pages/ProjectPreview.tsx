import { useParams, useSearch } from "wouter";
import { useQuery } from "@tanstack/react-query";
import { motion } from "framer-motion";
import { Heart, Users, Video, Check, Clock, Sparkles, Play, Lock, ChevronDown, ChevronUp } from "lucide-react";
import { useState, useMemo } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Link } from "wouter";
import { format } from "date-fns";
import { buildUrl } from "@shared/routes";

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
  };
  ownerName: string;
  submissionCount: number;
  contributors: Array<{
    id: string;
    name: string;
    hasSubmitted: boolean;
    type: string;
  }>;
  videoGallery: VideoGalleryItem[];
  hasSubmitted: boolean;
}

export default function ProjectPreview() {
  const { token } = useParams<{ token: string }>();
  const searchString = useSearch();
  const { memberToken, submissionToken } = useMemo(() => {
    const params = new URLSearchParams(searchString);
    return {
      memberToken: params.get("m") || undefined,
      submissionToken: params.get("s") || undefined
    };
  }, [searchString]);

  const { data: projectData, isLoading, error } = useQuery<ProjectData>({
    queryKey: ["/api/public/projects", token, memberToken, submissionToken],
    queryFn: () => {
      let url = buildUrl("/api/public/projects/:token", { token: token! });
      const params = new URLSearchParams();
      if (memberToken) params.set("m", memberToken);
      if (submissionToken) params.set("s", submissionToken);
      const queryString = params.toString();
      if (queryString) url += `?${queryString}`;
      
      return fetch(url).then(res => {
        if (!res.ok) throw new Error("Project not found");
        return res.json();
      });
    },
    enabled: !!token,
  });

  const [selectedVideo, setSelectedVideo] = useState<VideoGalleryItem | null>(null);
  const [showContributors, setShowContributors] = useState(false);

  // Find the contributor's submitted video if they have one
  const myVideo = useMemo(() => {
    if (!projectData?.hasSubmitted || !submissionToken) return null;
    return projectData.videoGallery.find(v => v.id === submissionToken) || projectData.videoGallery[0];
  }, [projectData, submissionToken]);

  if (isLoading) {
    return (
      <div className="min-h-screen bg-[#F7F3ED] dark:bg-[#0B0B0B] flex items-center justify-center">
        <div className="w-8 h-8 border-2 border-[#C9A36A] border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (error || !projectData) {
    return (
      <div className="min-h-screen bg-[#F7F3ED] dark:bg-[#0B0B0B] flex items-center justify-center p-4">
        <Card className="max-w-md w-full text-center p-8">
          <Heart className="w-12 h-12 mx-auto mb-4 text-muted-foreground" />
          <h2 className="text-xl font-semibold mb-2">Project Not Found</h2>
          <p className="text-muted-foreground">This project link may be invalid or expired.</p>
        </Card>
      </div>
    );
  }

  const { project, ownerName, submissionCount, contributors, videoGallery, hasSubmitted } = projectData;
  const submittedCount = contributors.filter(c => c.hasSubmitted).length;
  const pendingCount = contributors.filter(c => !c.hasSubmitted).length;

  return (
    <div className="min-h-screen bg-[#F7F3ED] dark:bg-[#0B0B0B]">
      {/* Header - Logo only */}
      <header className="bg-[#F7F3ED]/80 dark:bg-[#0B0B0B]/80 backdrop-blur-sm border-b border-border/40 sticky top-0 z-50">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 flex items-center justify-between h-14">
          <Link href="/">
            <span className="text-lg font-semibold tracking-tight text-[#0B0B0B] dark:text-foreground">103Legacy</span>
          </Link>
        </div>
      </header>

      <div className="max-w-4xl mx-auto px-4 py-8">
        {/* Project Title - Dashboard Style */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="mb-8"
        >
          <h1 className="text-3xl sm:text-4xl lg:text-5xl font-bold font-serif tracking-tight leading-tight mb-2">
            <span className="text-[#0B0B0B] dark:text-foreground" data-testid="text-recipient-name">
              {project.recipientFullName}'s
            </span>{" "}
            <span className="text-[#C9A36A]" data-testid="text-occasion-type">
              {project.occasionType || "Special Occasion"}
            </span>{" "}
            <span className="text-[#0B0B0B] dark:text-foreground">Gift</span>
          </h1>
          
          {project.deliveryDeadline && (
            <p className="text-muted-foreground">
              <span>Submit videos by </span>
              <span className="font-medium text-foreground" data-testid="text-deadline">
                {format(new Date(project.deliveryDeadline), "MMMM d, yyyy")}
              </span>
            </p>
          )}
        </motion.div>

        {/* My Video Preview - if they submitted */}
        {hasSubmitted && myVideo && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1 }}
            className="mb-8"
          >
            <div className="flex items-center gap-2 mb-3">
              <Check className="w-5 h-5 text-green-600" />
              <h2 className="text-lg font-semibold text-foreground">Your Video</h2>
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
                  <Badge className="bg-green-600 text-white">Submitted</Badge>
                </div>
              </CardContent>
            </Card>
          </motion.div>
        )}

        {/* Project Message */}
        {project.message && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.15 }}
          >
            <Card className="mb-6 border-[#C9A36A]/20">
              <CardContent className="pt-5">
                <p className="text-foreground italic text-center leading-relaxed">
                  "{project.message}"
                </p>
                <p className="text-muted-foreground text-xs text-center mt-3">
                  — Organized by {ownerName}
                </p>
              </CardContent>
            </Card>
          </motion.div>
        )}

        {/* Stats Row */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2 }}
          className="grid grid-cols-2 gap-4 mb-6"
        >
          <Card className="border-[#C9A36A]/20">
            <CardContent className="pt-5 text-center">
              <div className="w-10 h-10 mx-auto mb-2 rounded-full bg-green-100 dark:bg-green-900/30 flex items-center justify-center">
                <Video className="w-5 h-5 text-green-600 dark:text-green-400" />
              </div>
              <p className="text-2xl font-bold text-foreground" data-testid="text-submission-count">{submissionCount}</p>
              <p className="text-xs text-muted-foreground">Videos Submitted</p>
            </CardContent>
          </Card>
          
          <Card className="border-[#C9A36A]/20">
            <CardContent className="pt-5 text-center">
              <div className="w-10 h-10 mx-auto mb-2 rounded-full bg-blue-100 dark:bg-blue-900/30 flex items-center justify-center">
                <Users className="w-5 h-5 text-blue-600 dark:text-blue-400" />
              </div>
              <p className="text-2xl font-bold text-foreground" data-testid="text-contributor-count">{contributors.length}</p>
              <p className="text-xs text-muted-foreground">Contributors</p>
            </CardContent>
          </Card>
        </motion.div>

        {/* Valentine Template Badge */}
        {project.useValentineTemplate && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.25 }}
          >
            <Card className="mb-6 border-2 border-pink-400/50 bg-gradient-to-r from-pink-50 to-red-50 dark:from-pink-950/30 dark:to-red-950/30">
              <CardContent className="pt-5">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-full bg-gradient-to-br from-pink-500 to-red-500 flex items-center justify-center">
                    <Heart className="w-5 h-5 text-white" />
                  </div>
                  <div>
                    <Badge className="bg-pink-500 text-white">Valentine's Template</Badge>
                    <p className="text-sm text-pink-700 dark:text-pink-300 mt-1">
                      This project uses a special music-synced template
                    </p>
                  </div>
                </div>
              </CardContent>
            </Card>
          </motion.div>
        )}

        {/* Contributors List - Collapsible */}
        {contributors.length > 0 && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.3 }}
          >
            <Card className="mb-6 border-[#C9A36A]/20">
              <CardContent className="pt-5">
                <button
                  onClick={() => setShowContributors(!showContributors)}
                  className="w-full flex items-center justify-between"
                  data-testid="button-toggle-contributors"
                >
                  <div className="flex items-center gap-2">
                    <Users className="w-5 h-5 text-[#C9A36A]" />
                    <h3 className="font-semibold text-foreground">Contributors</h3>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge variant="secondary" className="bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400">
                      {submittedCount} done
                    </Badge>
                    {pendingCount > 0 && (
                      <Badge variant="secondary" className="bg-gray-100 text-gray-600 dark:bg-gray-800 dark:text-gray-400">
                        {pendingCount} pending
                      </Badge>
                    )}
                    {showContributors ? (
                      <ChevronUp className="w-4 h-4 text-muted-foreground" />
                    ) : (
                      <ChevronDown className="w-4 h-4 text-muted-foreground" />
                    )}
                  </div>
                </button>
                
                {showContributors && (
                  <motion.div
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: "auto" }}
                    className="mt-4 space-y-2"
                  >
                    {contributors.map((contributor) => (
                      <div
                        key={contributor.id}
                        className="flex items-center justify-between py-2 border-b border-border/50 last:border-0"
                      >
                        <div className="flex items-center gap-3">
                          <div className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-medium ${
                            contributor.hasSubmitted 
                              ? 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400' 
                              : 'bg-gray-100 text-gray-500 dark:bg-gray-800 dark:text-gray-400'
                          }`}>
                            {contributor.name.charAt(0).toUpperCase()}
                          </div>
                          <span className="text-foreground font-medium">{contributor.name}</span>
                        </div>
                        {contributor.hasSubmitted ? (
                          <div className="flex items-center gap-1 text-green-600 dark:text-green-400">
                            <Check className="w-4 h-4" />
                            <span className="text-xs">Submitted</span>
                          </div>
                        ) : (
                          <div className="flex items-center gap-1 text-muted-foreground">
                            <Clock className="w-4 h-4" />
                            <span className="text-xs">Pending</span>
                          </div>
                        )}
                      </div>
                    ))}
                  </motion.div>
                )}
              </CardContent>
            </Card>
          </motion.div>
        )}

        {/* Video Gallery - Only if submitted */}
        {submissionCount > 0 && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.35 }}
          >
            <Card className="mb-6 border-[#C9A36A]/20">
              <CardContent className="pt-5">
                <div className="flex items-center gap-2 mb-4">
                  {hasSubmitted ? (
                    <Play className="w-5 h-5 text-[#C9A36A]" />
                  ) : (
                    <Lock className="w-5 h-5 text-muted-foreground" />
                  )}
                  <h3 className="font-semibold text-foreground">Video Gallery</h3>
                  <Badge variant="secondary" className="ml-auto">
                    {submissionCount} {submissionCount === 1 ? 'video' : 'videos'}
                  </Badge>
                </div>
                
                {!hasSubmitted ? (
                  <div className="text-center py-6">
                    <Lock className="w-10 h-10 mx-auto mb-3 text-muted-foreground/50" />
                    <p className="text-muted-foreground text-sm">
                      Submit your video to unlock the gallery
                    </p>
                    <p className="text-muted-foreground/70 text-xs mt-1">
                      See what others have shared after you contribute
                    </p>
                  </div>
                ) : (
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
                )}
              </CardContent>
            </Card>
          </motion.div>
        )}

        {/* CTA Button */}
        {!hasSubmitted && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.4 }}
            className="text-center"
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

        {/* Thank you message if submitted */}
        {hasSubmitted && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.4 }}
            className="text-center"
          >
            <Card className="border-[#C9A36A]/30 bg-[#C9A36A]/5">
              <CardContent className="pt-6">
                <Sparkles className="w-8 h-8 mx-auto mb-3 text-[#C9A36A]" />
                <h3 className="font-semibold text-foreground mb-2">Thank you for contributing!</h3>
                <p className="text-sm text-muted-foreground">
                  Your heartfelt message will be part of a beautiful video gift 
                  that {project.recipientFullName} will treasure forever.
                </p>
              </CardContent>
            </Card>
          </motion.div>
        )}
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
