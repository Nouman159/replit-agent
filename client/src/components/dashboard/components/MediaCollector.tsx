import React, { useState } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Video, Image, X, Upload, Loader2 } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";

interface MediaCollectorProps {
  projectId: string;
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
}

export function MediaCollector({
  projectId,
  theme,
  onUploadComplete,
  isAuthenticated,
  onAuthRequired,
}: MediaCollectorProps) {
  const { toast } = useToast();
  const [uploadingVideo, setUploadingVideo] = useState(false);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [contributorName, setContributorName] = useState("");
  const [showNameInput, setShowNameInput] = useState<"video" | "photo" | null>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const videoInputRef = React.useRef<HTMLInputElement>(null);
  const photoInputRef = React.useRef<HTMLInputElement>(null);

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

    try {
      const urlResponse = await fetch(`/api/projects/${projectId}/request-upload-url`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: selectedFile.name,
          size: selectedFile.size,
          contentType: selectedFile.type || (isVideo ? "video/mp4" : "image/jpeg"),
        }),
      });
      
      if (!urlResponse.ok) {
        throw new Error("Failed to get upload URL");
      }
      
      const { uploadURL, objectPath } = await urlResponse.json();
      
      const uploadResponse = await fetch(uploadURL, {
        method: "PUT",
        body: selectedFile,
        headers: { "Content-Type": selectedFile.type || (isVideo ? "video/mp4" : "image/jpeg") },
      });
      
      if (!uploadResponse.ok) {
        throw new Error("Upload failed");
      }
      
      const response = await apiRequest("POST", `/api/projects/${projectId}/submissions`, {
        contributorName: contributorName.trim(),
        videoPath: isVideo ? objectPath : undefined,
        videoUrl: isVideo ? objectPath : undefined,
        photoUrl: !isVideo ? objectPath : undefined,
      });

      if (!response.ok) {
        throw new Error("Failed to create submission");
      }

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
    }
  };

  const cancelUpload = () => {
    setSelectedFile(null);
    setShowNameInput(null);
    setContributorName("");
  };

  return (
    <Card className={`border-border/40 ${theme.cardBg} dark:bg-card transition-colors duration-300`}>
      <CardContent className="p-4">
        <p className={`text-sm font-medium ${theme.textPrimary} dark:text-foreground mb-3`}>Add to submissions</p>
        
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
              >
                <X className="w-4 h-4" />
              </Button>
            </div>
            <Input
              placeholder="Contributor's name"
              value={contributorName}
              onChange={(e) => setContributorName(e.target.value)}
              data-testid="input-contributor-name"
            />
            <div className="flex gap-2">
              <Button 
                variant="outline" 
                size="sm" 
                className="flex-1"
                onClick={cancelUpload}
              >
                Cancel
              </Button>
              <Button 
                size="sm" 
                className="flex-1 bg-[#C9A36A] hover:bg-[#C9A36A]/90 text-white"
                onClick={handleUpload}
                disabled={!contributorName.trim() || uploadingVideo || uploadingPhoto}
                data-testid="button-confirm-upload"
              >
                {(uploadingVideo || uploadingPhoto) ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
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
            <div className="flex gap-2">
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
                size="sm" 
                className="flex-1"
                onClick={() => {
                  if (!isAuthenticated) {
                    onAuthRequired();
                    return;
                  }
                  videoInputRef.current?.click();
                }}
                data-testid="button-add-video"
              >
                <Video className="w-4 h-4 mr-1" />
                Video
              </Button>
              <Button 
                variant="outline" 
                size="sm" 
                className="flex-1"
                onClick={() => {
                  if (!isAuthenticated) {
                    onAuthRequired();
                    return;
                  }
                  photoInputRef.current?.click();
                }}
                data-testid="button-add-photo"
              >
                <Image className="w-4 h-4 mr-1" />
                Photo
              </Button>
            </div>
            
            <div 
              className={`border-2 border-dashed rounded-lg p-4 text-center transition-all cursor-pointer ${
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
      </CardContent>
    </Card>
  );
}
