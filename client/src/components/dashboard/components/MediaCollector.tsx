import React, { useState, useCallback, useRef } from "react";
import { Button } from "@/components/ui/button";
import { Video, UserPlus, Copy, Upload, Loader2, CheckCircle } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { useLocation } from "wouter";
import { queryClient } from "@/lib/queryClient";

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

const ACCEPTED_VIDEO_TYPES = [
  "video/mp4",
  "video/quicktime",
  "video/webm",
  "video/x-msvideo",
  "video/x-matroska",
  "video/3gpp",
];
const ACCEPTED_EXTENSIONS = ".mp4,.mov,.webm,.avi,.mkv,.3gp";
const MAX_FILE_SIZE = 500 * 1024 * 1024;

export function MediaCollector({
  projectId,
  projectToken,
  isAuthenticated,
  onAuthRequired,
  onUploadComplete,
  shareLink,
  onShareLink,
}: MediaCollectorProps) {
  const { toast } = useToast();
  const [, setLocation] = useLocation();
  const [isDragging, setIsDragging] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [uploadSuccess, setUploadSuccess] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const dragCounter = useRef(0);

  const handleUpload = useCallback(async (file: File) => {
    if (!isAuthenticated) {
      onAuthRequired();
      return;
    }

    if (!ACCEPTED_VIDEO_TYPES.includes(file.type) && !file.name.match(/\.(mp4|mov|webm|avi|mkv|3gp)$/i)) {
      toast({
        title: "Unsupported file type",
        description: "Please upload a video file (MP4, MOV, WebM, AVI, MKV, or 3GP).",
        variant: "destructive",
      });
      return;
    }

    if (file.size > MAX_FILE_SIZE) {
      toast({
        title: "File too large",
        description: "Please upload a video under 500MB.",
        variant: "destructive",
      });
      return;
    }

    setUploading(true);
    setUploadProgress(0);
    setUploadSuccess(false);

    try {
      const formData = new FormData();
      formData.append("video", file);
      formData.append("contributorName", "Project Owner");

      const xhr = new XMLHttpRequest();
      xhr.upload.addEventListener("progress", (e) => {
        if (e.lengthComputable) {
          setUploadProgress(Math.round((e.loaded / e.total) * 100));
        }
      });

      await new Promise<void>((resolve, reject) => {
        xhr.onload = () => {
          if (xhr.status >= 200 && xhr.status < 300) {
            resolve();
          } else {
            try {
              const err = JSON.parse(xhr.responseText);
              reject(new Error(err.message || "Upload failed"));
            } catch {
              reject(new Error("Upload failed"));
            }
          }
        };
        xhr.onerror = () => reject(new Error("Network error"));
        xhr.open("POST", `/api/projects/${projectId}/upload-media`);
        xhr.send(formData);
      });

      setUploadSuccess(true);
      toast({
        title: "Video uploaded",
        description: "Your video has been added to the project.",
      });
      queryClient.invalidateQueries({ queryKey: ["/api/projects", projectId] });
      onUploadComplete();

      setTimeout(() => {
        setUploadSuccess(false);
      }, 3000);
    } catch (err: any) {
      toast({
        title: "Upload failed",
        description: err.message || "Something went wrong. Please try again.",
        variant: "destructive",
      });
    } finally {
      setUploading(false);
      setUploadProgress(0);
    }
  }, [isAuthenticated, onAuthRequired, projectId, onUploadComplete, toast]);

  const handleDragEnter = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    dragCounter.current++;
    setIsDragging(true);
  }, []);

  const handleDragLeave = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    dragCounter.current--;
    if (dragCounter.current === 0) {
      setIsDragging(false);
    }
  }, []);

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
  }, []);

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    dragCounter.current = 0;
    setIsDragging(false);

    const files = e.dataTransfer.files;
    if (files.length > 0) {
      handleUpload(files[0]);
    }
  }, [handleUpload]);

  const handleFileSelect = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (files && files.length > 0) {
      handleUpload(files[0]);
    }
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  }, [handleUpload]);

  return (
    <div className="p-6 rounded-2xl bg-[#C9A36A]/15 border-2 border-[#C9A36A] shadow-lg">
      <div className="flex items-center gap-4 mb-5">
        <div className="w-14 h-14 rounded-full bg-[#C9A36A]/20 flex items-center justify-center flex-shrink-0">
          <Video className="w-7 h-7 text-[#8B7355]" />
        </div>
        <div>
          <p className="text-xl font-bold text-foreground">Collect Videos Now</p>
          <p className="text-sm text-muted-foreground">
            Share the link or record a video directly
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

      <div className="relative mt-4">
        <div className="flex items-center gap-2 mb-3">
          <div className="flex-1 h-px bg-[#C9A36A]/30" />
          <span className="text-xs text-muted-foreground font-medium uppercase tracking-wider">or upload a file</span>
          <div className="flex-1 h-px bg-[#C9A36A]/30" />
        </div>

        <input
          ref={fileInputRef}
          type="file"
          accept={ACCEPTED_EXTENSIONS}
          onChange={handleFileSelect}
          className="hidden"
          data-testid="input-file-upload"
        />

        <div
          onDragEnter={handleDragEnter}
          onDragLeave={handleDragLeave}
          onDragOver={handleDragOver}
          onDrop={handleDrop}
          onClick={() => {
            if (!uploading) {
              if (!isAuthenticated) {
                onAuthRequired();
                return;
              }
              fileInputRef.current?.click();
            }
          }}
          className={`
            relative cursor-pointer rounded-xl border-2 border-dashed p-6 text-center transition-all
            ${isDragging
              ? "border-[#C9A36A] bg-[#C9A36A]/10 scale-[1.02]"
              : "border-[#C9A36A]/40 hover:border-[#C9A36A]/70 hover:bg-[#C9A36A]/5"
            }
            ${uploading ? "pointer-events-none opacity-70" : ""}
          `}
          data-testid="dropzone-upload"
        >
          {uploading ? (
            <div className="flex flex-col items-center gap-3">
              <Loader2 className="w-8 h-8 text-[#C9A36A] animate-spin" />
              <div className="w-full">
                <div className="flex items-center justify-between text-xs text-muted-foreground mb-1">
                  <span>Uploading...</span>
                  <span>{uploadProgress}%</span>
                </div>
                <div className="w-full h-2 bg-[#C9A36A]/20 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-[#C9A36A] rounded-full transition-all duration-300"
                    style={{ width: `${uploadProgress}%` }}
                  />
                </div>
              </div>
            </div>
          ) : uploadSuccess ? (
            <div className="flex flex-col items-center gap-2">
              <CheckCircle className="w-8 h-8 text-green-500" />
              <p className="text-sm font-medium text-green-600 dark:text-green-400">
                Video uploaded successfully
              </p>
            </div>
          ) : (
            <div className="flex flex-col items-center gap-2">
              <Upload className="w-8 h-8 text-[#C9A36A]/60" />
              <p className="text-sm font-medium text-foreground">
                Drag & drop a video here
              </p>
              <p className="text-xs text-muted-foreground">
                or click to browse — MP4, MOV, WebM up to 500MB
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
