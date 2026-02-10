import React from "react";
import { Button } from "@/components/ui/button";
import { Video, UserPlus, Copy } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { useLocation } from "wouter";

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
  projectToken,
  isAuthenticated,
  onAuthRequired,
  shareLink,
  onShareLink,
}: MediaCollectorProps) {
  const { toast } = useToast();
  const [, setLocation] = useLocation();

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
    </div>
  );
}
