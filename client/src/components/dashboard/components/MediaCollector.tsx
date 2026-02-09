import React, { useState, useRef, useCallback } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Video, Image, X, Upload, Loader2, UserPlus, Copy } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";
import { useLocation } from "wouter";
import { uploadWithProgress, formatFileSize } from "@/lib/videoCompressor";

interface MediaCollectorProps {
  projectId: string;
  projectToken?: string;
  theme: {
    bg: string;
    accentBg: string;
    accentBgLight: string;
    accent: string;
    textPrimary: string;
    textSecondary: string;
    cardBg: string;
    bodyFont: string;
  };
  onUploadComplete: () => void;
  isAuthenticated: boolean;
  onAuthRequired: () => void;
  shareLink?: string;
  onShareLink?: () => void;
  submissions?: Array<{ id: number; contributorName: string; thumbnailUrl?: string }>;
}

export function MediaCollector({
  projectId,
  projectToken,
  theme,
  onUploadComplete,
  isAuthenticated,
  onAuthRequired,
  shareLink,
  onShareLink,
  submissions = [],
}: MediaCollectorProps) {
  const { toast } = useToast();
  const [, setLocation] = useLocation();
  const [uploadingVideo, setUploadingVideo] = useState(false);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [contributorName, setContributorName] = useState("");
  const [showNameInput, setShowNameInput] = useState<"video" | "photo" | null>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [timeEstimate, setTimeEstimate] = useState("");
  const uploadStartTimeRef = useRef<number>(0);
  const videoInputRef = React.useRef<HTMLInputElement>(null);
  const photoInputRef = React.useRef<HTMLInputElement>(null);

  const updateTimeEstimate = useCallback((pct: number) => {
    if (!uploadStartTimeRef.current || pct <= 5) {
      setTimeEstimate("");
      return;
    }
    const elapsed = (Date.now() - uploadStartTimeRef.current) / 1000;
    const remaining = pct < 100 ? (elapsed / pct) * (100 - pct) : 0;

    if (remaining < 3) {
      setTimeEstimate("Almost done");
    } else if (remaining < 60) {
      setTimeEstimate(`~${Math.ceil(remaining)}s left`);
    } else {
      const mins = Math.ceil(remaining / 60);
      setTimeEstimate(`~${mins} min left`);
    }
  }, []);

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      const type = file.type.startsWith("video/") ? "video" : file.type.startsWith("image/") ? "photo" : null;
      if (type) {
        handleFileSelect(file, type);
      } else {
        toast({
          title: "Invalid file type",
          description: "Please drop a video or image file.",
          variant: "destructive",
        });
      }
    }
  };

  const handleFileSelect = (file: File, type: "video" | "photo") => {
    if (!isAuthenticated) {
      onAuthRequired();
      return;
    }
    setSelectedFile(file);
    setShowNameInput(type);
  };

  const handleUpload = async () => {
    if (!selectedFile || !contributorName.trim()) return;
    
    const isVideo = showNameInput === "video";
    isVideo ? setUploadingVideo(true) : setUploadingPhoto(true);
    setUploadProgress(0);
    setTimeEstimate("Preparing...");
    uploadStartTimeRef.current = Date.now();

    try {
      setUploadProgress(5);
      const contentType = selectedFile.type || (isVideo ? "video/mp4" : "image/jpeg");

      const urlResponse = await fetch(`/api/projects/${projectId}/request-upload-url`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: selectedFile.name,
          size: selectedFile.size,
          contentType,
        }),
      });
      
      if (!urlResponse.ok) {
        throw new Error("Failed to get upload URL");
      }
      
      const { uploadURL, objectPath } = await urlResponse.json();
      setUploadProgress(10);
      updateTimeEstimate(10);
      
      await uploadWithProgress({
        url: uploadURL,
        file: selectedFile,
        contentType,
        onProgress: (loaded, total) => {
          const pct = 10 + Math.round((loaded / total) * 75);
          setUploadProgress(pct);
          setTimeEstimate(`Uploading ${formatFileSize(loaded)} / ${formatFileSize(total)}`);
          updateTimeEstimate(pct);
        },
      });
      
      setUploadProgress(90);
      setTimeEstimate("Saving...");
      
      const response = await apiRequest("POST", `/api/projects/${projectId}/submissions`, {
        contributorName: contributorName.trim(),
        videoPath: isVideo ? objectPath : undefined,
        videoUrl: isVideo ? objectPath : undefined,
        photoUrl: !isVideo ? objectPath : undefined,
      });

      if (!response.ok) {
        throw new Error("Failed to create submission");
      }

      setUploadProgress(100);
      setTimeEstimate("");

      toast({
        title: isVideo ? "Video uploaded" : "Photo uploaded",
        description: `${contributorName}'s ${isVideo ? "video" : "photo"} has been added.`,
      });

      setContributorName("");
      setSelectedFile(null);
      setShowNameInput(null);
      onUploadComplete();
    } catch (error) {
      toast({
        title: "Upload failed",
        description: "Please try again.",
        variant: "destructive",
      });
    } finally {
      setUploadingVideo(false);
      setUploadingPhoto(false);
      setUploadProgress(0);
      setTimeEstimate("");
      uploadStartTimeRef.current = 0;
    }
  };

  const cancelUpload = () => {
    setSelectedFile(null);
    setShowNameInput(null);
    setContributorName("");
  };

  const isUploading = uploadingVideo || uploadingPhoto;

  return (
    <div className="p-6 rounded-2xl bg-[#C9A36A]/15 border-2 border-[#C9A36A] shadow-lg">
      <div className="flex items-center gap-4 mb-5">
        <div className="w-14 h-14 rounded-full bg-[#C9A36A]/20 flex items-center justify-center flex-shrink-0">
          <Video className="w-7 h-7 text-[#8B7355]" />
        </div>
        <div>
          <p className="text-xl font-bold text-foreground">
            Collect Videos
          </p>
          <p className="text-sm text-muted-foreground">
            Share the link or record and upload videos directly
          </p>
        </div>
      </div>

      {shareLink && onShareLink && (
        <div className="mb-4 space-y-2">
          <Button 
            size="lg"
            onClick={onShareLink}
            className="w-full"
            data-testid="button-share-link-collect"
          >
            <UserPlus className="w-5 h-5 mr-2" />
            Share Link w/ Message
          </Button>
          <Button 
            variant="outline"
            size="lg"
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(shareLink);
                toast({ title: "Link copied!", description: "Share it with friends & family" });
              } catch {
                toast({ title: "Couldn't copy", description: "Please copy the link manually", variant: "destructive" });
              }
            }}
            className="w-full"
            data-testid="button-copy-link-collect"
          >
            <Copy className="w-5 h-5 mr-2" />
            Copy Link
          </Button>
        </div>
      )}

      {showNameInput ? (
        <div className="space-y-3">
          <div className="flex items-center gap-2 p-2 bg-muted/50 rounded-lg">
            {showNameInput === "video" ? (
              <Video className="w-4 h-4 text-muted-foreground" />
            ) : (
              <Image className="w-4 h-4 text-muted-foreground" />
            )}
            <span className="text-sm text-muted-foreground truncate flex-1">
              {selectedFile?.name}
            </span>
            <Button 
              size="icon" 
              variant="ghost" 
              className="h-6 w-6"
              onClick={cancelUpload}
              disabled={isUploading}
            >
              <X className="w-4 h-4" />
            </Button>
          </div>

          {isUploading && (
            <div className="space-y-1.5" data-testid="upload-progress-section">
              <div className="w-full h-2 bg-muted rounded-full overflow-hidden">
                <div 
                  className="h-full bg-[#C9A36A] rounded-full transition-all duration-300"
                  style={{ width: `${uploadProgress}%` }}
                />
              </div>
              <div className="flex items-center justify-between">
                <span className="text-xs text-muted-foreground">{Math.round(uploadProgress)}%</span>
                {timeEstimate && (
                  <span className="text-xs text-muted-foreground" data-testid="text-dashboard-upload-estimate">{timeEstimate}</span>
                )}
              </div>
            </div>
          )}

          <Input
            placeholder="Contributor's name"
            value={contributorName}
            onChange={(e) => setContributorName(e.target.value)}
            disabled={isUploading}
            data-testid="input-contributor-name"
          />
          <div className="flex gap-2">
            <Button 
              variant="outline" 
              size="sm" 
              className="flex-1"
              onClick={cancelUpload}
              disabled={isUploading}
            >
              Cancel
            </Button>
            <Button 
              size="sm" 
              className="flex-1 bg-[#C9A36A] hover:bg-[#C9A36A]/90 text-white"
              onClick={handleUpload}
              disabled={!contributorName.trim() || isUploading}
              data-testid="button-confirm-upload"
            >
              {isUploading ? (
                <>
                  <Loader2 className="w-4 h-4 mr-1 animate-spin" />
                  {uploadProgress < 85 ? "Uploading..." : "Saving..."}
                </>
              ) : (
                <>
                  <Upload className="w-4 h-4 mr-1" />
                  Upload
                </>
              )}
            </Button>
          </div>
        </div>
      ) : (
        <div className="space-y-3">
          <input
            type="file"
            accept="video/*"
            ref={videoInputRef}
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) handleFileSelect(file, "video");
              e.target.value = "";
            }}
            className="hidden"
          />
          <input
            type="file"
            accept="image/*"
            ref={photoInputRef}
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) handleFileSelect(file, "photo");
              e.target.value = "";
            }}
            className="hidden"
          />
          <Button 
            variant="outline" 
            size="lg" 
            className="w-full"
            onClick={() => {
              if (!isAuthenticated) {
                onAuthRequired();
                return;
              }
              if (projectToken) {
                setLocation(`/c/${projectToken}`);
              }
            }}
            data-testid="button-record-my-video"
          >
            <Video className="w-4 h-4 mr-2" />
            Record My Video
          </Button>
          
          <div 
            className={`border-2 border-dashed rounded-lg p-6 text-center transition-all cursor-pointer ${
              isDragging 
                ? 'border-[#C9A36A] bg-[#C9A36A]/10' 
                : 'border-border/60 hover:border-[#C9A36A]/50'
            }`}
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            onDrop={handleDrop}
            onClick={() => {
              if (!isAuthenticated) {
                onAuthRequired();
                return;
              }
              videoInputRef.current?.click();
            }}
            data-testid="dropzone"
          >
            <Upload className={`w-6 h-6 mx-auto mb-2 ${isDragging ? 'text-[#C9A36A]' : 'text-muted-foreground'}`} />
            <p className={`text-sm ${isDragging ? 'text-[#C9A36A]' : 'text-muted-foreground'}`}>
              {isDragging ? 'Drop file here' : 'Or drag and drop files here'}
            </p>
          </div>
        </div>
      )}

      {/* Contributor status strip */}
      <div className="mt-4 flex items-center gap-3 p-3 rounded-xl bg-muted/40 border border-border/50" data-testid="contributor-status-strip">
        {submissions.length === 0 ? (
          <>
            <div className="w-8 h-8 rounded-full bg-[#C9A36A]/15 flex items-center justify-center flex-shrink-0">
              <Video className="w-4 h-4 text-[#C9A36A]" />
            </div>
            <p className="text-sm text-muted-foreground">
              Be the first to record a video!
            </p>
          </>
        ) : (
          <>
            <div className="flex -space-x-2 flex-shrink-0">
              {submissions.slice(0, 4).map((sub, i) => (
                <div
                  key={sub.id}
                  className="w-8 h-8 rounded-full bg-[#C9A36A] flex items-center justify-center text-white text-xs font-semibold border-2 border-background overflow-hidden"
                  style={{ zIndex: 4 - i }}
                  title={sub.contributorName}
                  data-testid={`avatar-contributor-${sub.id}`}
                >
                  {sub.thumbnailUrl ? (
                    <img src={sub.thumbnailUrl} alt={sub.contributorName} className="w-full h-full object-cover" />
                  ) : (
                    sub.contributorName?.charAt(0)?.toUpperCase() || '?'
                  )}
                </div>
              ))}
              {submissions.length > 4 && (
                <div
                  className="w-8 h-8 rounded-full bg-muted flex items-center justify-center text-xs font-semibold text-muted-foreground border-2 border-background"
                  style={{ zIndex: 0 }}
                >
                  +{submissions.length - 4}
                </div>
              )}
            </div>
            <p className="text-sm text-foreground">
              {submissions.length === 1 ? (
                <><span className="font-medium">{submissions[0].contributorName}</span> has recorded</>
              ) : submissions.length === 2 ? (
                <><span className="font-medium">{submissions[0].contributorName}</span> & <span className="font-medium">{submissions[1].contributorName}</span> have recorded</>
              ) : (
                <><span className="font-medium">{submissions[0].contributorName}</span> & {submissions.length - 1} others have recorded</>
              )}
            </p>
          </>
        )}
      </div>
    </div>
  );
}
