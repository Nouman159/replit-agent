import { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Upload, Check, ExternalLink, Loader2, Cake, Heart, GraduationCap, PartyPopper, Image } from "lucide-react";
import { useQuery } from "@tanstack/react-query";

interface CoverPhotoDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSelectTemplate: (imageUrl: string) => void;
  onUploadImage: () => void;
  currentImage: string | null;
  occasionType: string | null;
}

interface DefaultCoverPhoto {
  id: string;
  occasionType: string;
  imageUrl: string;
}

export function CoverPhotoDialog({
  open,
  onOpenChange,
  onSelectTemplate,
  onUploadImage,
  currentImage,
  occasionType,
}: CoverPhotoDialogProps) {
  const [selectedTemplateId, setSelectedTemplateId] = useState<string | null>(null);

  const { data: defaultCovers, isLoading } = useQuery<DefaultCoverPhoto[]>({
    queryKey: ["/api/admin/default-cover-photos"],
    enabled: open,
  });

  const handleTemplateSelect = (template: DefaultCoverPhoto) => {
    setSelectedTemplateId(template.id);
    onSelectTemplate(template.imageUrl);
    onOpenChange(false);
  };

  const handleUploadClick = () => {
    onUploadImage();
    onOpenChange(false);
  };

  const openCanva = () => {
    const canvaUrl = "https://www.canva.com/create/videos/";
    window.open(canvaUrl, "_blank", "noopener,noreferrer");
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl max-h-[85vh] overflow-hidden">
        <DialogHeader>
          <DialogTitle>Choose Your Cover Photo</DialogTitle>
        </DialogHeader>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mt-4 overflow-y-auto max-h-[60vh] pr-2">
          <div className="space-y-4">
            <h3 className="text-sm font-medium text-muted-foreground uppercase tracking-wide">
              Templates
            </h3>
            
            {isLoading ? (
              <div className="flex items-center justify-center py-8">
                <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
              </div>
            ) : defaultCovers && defaultCovers.length > 0 ? (
              <div className="grid grid-cols-2 gap-3">
                {defaultCovers.map((cover) => (
                  <button
                    key={cover.id}
                    onClick={() => handleTemplateSelect(cover)}
                    className={`relative aspect-[9/16] rounded-lg overflow-hidden border-2 transition-colors ${
                      selectedTemplateId === cover.id
                        ? "border-[#C9A36A] ring-2 ring-[#C9A36A]/30"
                        : "border-border hover:border-[#C9A36A]/50"
                    }`}
                    data-testid={`template-${cover.occasionType.toLowerCase().replace(/\s+/g, '-')}`}
                  >
                    <img
                      src={cover.imageUrl}
                      alt={cover.occasionType}
                      className="w-full h-full object-cover"
                    />
                    {selectedTemplateId === cover.id && (
                      <div className="absolute top-2 right-2 w-6 h-6 rounded-full bg-[#C9A36A] flex items-center justify-center">
                        <Check className="w-4 h-4 text-white" />
                      </div>
                    )}
                    <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black/60 to-transparent p-2">
                      <span className="text-xs text-white font-medium">{cover.occasionType}</span>
                    </div>
                  </button>
                ))}
              </div>
            ) : (
              <div className="flex items-center justify-center py-12">
                <div className="text-center">
                  <Image className="w-12 h-12 mx-auto mb-3 text-muted-foreground" />
                  <p className="text-sm text-muted-foreground">
                    No templates available yet
                  </p>
                  <p className="text-xs text-muted-foreground mt-1">
                    Upload your own or design in Canva
                  </p>
                </div>
              </div>
            )}

            <div className="pt-2">
              <Button
                variant="outline"
                className="w-full gap-2"
                onClick={openCanva}
                data-testid="button-open-canva"
              >
                <ExternalLink className="w-4 h-4" />
                Design in Canva
              </Button>
              <p className="text-xs text-muted-foreground text-center mt-2">
                Create a custom design and upload it
              </p>
            </div>
          </div>

          <div className="space-y-4">
            <h3 className="text-sm font-medium text-muted-foreground uppercase tracking-wide">
              Upload Your Own
            </h3>
            
            <Card
              className="border-2 border-dashed border-border hover:border-[#C9A36A]/50 transition-colors cursor-pointer aspect-[9/16] flex flex-col items-center justify-center"
              onClick={handleUploadClick}
              data-testid="button-upload-cover"
            >
              <div className="text-center p-6">
                <div className="w-16 h-16 mx-auto mb-4 rounded-full bg-muted/50 flex items-center justify-center">
                  <Upload className="w-8 h-8 text-muted-foreground" />
                </div>
                <p className="text-sm font-medium text-foreground mb-1">
                  Upload an image
                </p>
                <p className="text-xs text-muted-foreground">
                  JPG, PNG or GIF
                </p>
                <p className="text-xs text-muted-foreground mt-1">
                  Recommended: 1080 x 1920px
                </p>
              </div>
            </Card>

            {currentImage && (
              <div className="space-y-2">
                <p className="text-xs text-muted-foreground">Current cover:</p>
                <div className="aspect-[9/16] rounded-lg overflow-hidden border-2 border-[#C9A36A]">
                  <img
                    src={currentImage}
                    alt="Current cover"
                    className="w-full h-full object-cover"
                  />
                </div>
              </div>
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
