import { useParams, useSearch } from "wouter";
import { useQuery } from "@tanstack/react-query";
import { motion } from "framer-motion";
import { Heart, Calendar, Users, Video, Check, Clock, Gift, Sparkles, ChevronLeft, Play, Lock } from "lucide-react";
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

  const getOccasionIcon = () => {
    switch (project.occasionType) {
      case "Birthday":
        return <Gift className="w-6 h-6" />;
      case "Wedding":
        return <Heart className="w-6 h-6" />;
      case "Valentines":
        return <Heart className="w-6 h-6" />;
      default:
        return <Sparkles className="w-6 h-6" />;
    }
  };

  const getOccasionGradient = () => {
    switch (project.occasionType) {
      case "Birthday":
        return "from-purple-500 to-pink-500";
      case "Wedding":
        return "from-rose-400 to-pink-500";
      case "Valentines":
        return "from-pink-500 to-red-500";
      default:
        return "from-[#C9A36A] to-amber-500";
    }
  };

  return (
    <div className="min-h-screen bg-[#F7F3ED] dark:bg-[#0B0B0B]">
      <div className="max-w-lg mx-auto px-4 py-6">
        <motion.div
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          className="mb-6"
        >
          <Link href={`/c/${token}`}>
            <Button variant="ghost" size="sm" className="text-muted-foreground hover:text-foreground" data-testid="button-back-to-upload">
              <ChevronLeft className="w-4 h-4 mr-1" />
              Back to Upload
            </Button>
          </Link>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.4 }}
          className="text-center mb-8"
        >
          <div className={`w-20 h-20 mx-auto mb-4 rounded-full bg-gradient-to-br ${getOccasionGradient()} flex items-center justify-center shadow-lg`}>
            <div className="text-white">
              {getOccasionIcon()}
            </div>
          </div>
          
          <Badge variant="secondary" className="mb-3">
            {project.occasionType}
          </Badge>
          
          <h1 className="text-2xl font-bold mb-2 text-foreground" data-testid="text-recipient-name">
            A Gift for {project.recipientFullName}
          </h1>
          
          <p className="text-muted-foreground text-sm">
            Organized by {ownerName}
          </p>
        </motion.div>

        {project.message && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1 }}
          >
            <Card className="mb-6 border-[#C9A36A]/20">
              <CardContent className="pt-5">
                <p className="text-foreground italic text-center leading-relaxed">
                  "{project.message}"
                </p>
              </CardContent>
            </Card>
          </motion.div>
        )}

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.15 }}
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

        {project.deliveryDeadline && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.2 }}
          >
            <Card className="mb-6 border-amber-300/50 bg-amber-50 dark:bg-amber-900/20">
              <CardContent className="pt-5">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-full bg-amber-100 dark:bg-amber-800/50 flex items-center justify-center">
                    <Calendar className="w-5 h-5 text-amber-600 dark:text-amber-400" />
                  </div>
                  <div>
                    <p className="text-xs text-amber-700 dark:text-amber-400 font-medium">Deadline</p>
                    <p className="font-semibold text-amber-900 dark:text-amber-200">
                      {format(new Date(project.deliveryDeadline), "MMMM d, yyyy")}
                    </p>
                  </div>
                </div>
              </CardContent>
            </Card>
          </motion.div>
        )}

        {contributors.length > 0 && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.25 }}
          >
            <Card className="mb-6 border-[#C9A36A]/20">
              <CardContent className="pt-5">
                <div className="flex items-center justify-between mb-4">
                  <div className="flex items-center gap-2">
                    <Users className="w-5 h-5 text-[#C9A36A]" />
                    <h3 className="font-semibold text-foreground">Contributors</h3>
                  </div>
                  <div className="flex gap-2">
                    <Badge variant="secondary" className="bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400">
                      {submittedCount} done
                    </Badge>
                    {pendingCount > 0 && (
                      <Badge variant="secondary" className="bg-gray-100 text-gray-600 dark:bg-gray-800 dark:text-gray-400">
                        {pendingCount} pending
                      </Badge>
                    )}
                  </div>
                </div>
                
                <div className="space-y-2">
                  {contributors.map((contributor, index) => (
                    <motion.div
                      key={contributor.id}
                      initial={{ opacity: 0, x: -10 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ delay: 0.3 + index * 0.05 }}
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
                    </motion.div>
                  ))}
                </div>
              </CardContent>
            </Card>
          </motion.div>
        )}

        {project.useValentineTemplate && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.3 }}
          >
            <Card className="mb-6 border-2 border-pink-400/50 bg-gradient-to-r from-pink-50 to-red-50 dark:from-pink-950/30 dark:to-red-950/30">
              <CardContent className="pt-5">
                <div className="flex items-center gap-3 mb-2">
                  <div className="w-10 h-10 rounded-full bg-gradient-to-br from-pink-500 to-red-500 flex items-center justify-center">
                    <Heart className="w-5 h-5 text-white" />
                  </div>
                  <div>
                    <Badge className="bg-pink-500 text-white">Valentine's Template</Badge>
                  </div>
                </div>
                <p className="text-sm text-pink-700 dark:text-pink-300 mt-2">
                  This project uses a special music-synced Valentine's Day template
                </p>
              </CardContent>
            </Card>
          </motion.div>
        )}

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
                  <div className="grid grid-cols-2 gap-3">
                    {videoGallery.map((video, index) => (
                      <motion.div
                        key={video.id}
                        initial={{ opacity: 0, scale: 0.9 }}
                        animate={{ opacity: 1, scale: 1 }}
                        transition={{ delay: 0.4 + index * 0.05 }}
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
                      </motion.div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </motion.div>
        )}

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

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.35 }}
          className="text-center"
        >
          <Link href={`/c/${token}`}>
            <Button 
              size="lg" 
              className="w-full h-14 rounded-xl gold-bg hover:opacity-90 text-white font-semibold"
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
      </div>
    </div>
  );
}
