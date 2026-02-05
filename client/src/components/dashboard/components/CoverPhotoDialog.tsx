import { useState, useMemo } from "react";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Upload, Check, Loader2, Search, Image } from "lucide-react";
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
  category?: string;
  contentType?: "poster" | "gif" | "photo";
}

const CATEGORY_BUBBLES = [
  "Trending",
  "Birthday",
  "Elegant",
  "Minimal",
  "Celebration",
  "Wedding",
  "Graduation",
  "Holiday",
];

const CONTENT_TABS = [
  { id: "posters", label: "Posters" },
  { id: "gifs", label: "GIFs" },
  { id: "photos", label: "Photos" },
] as const;

type ContentTab = typeof CONTENT_TABS[number]["id"];

export function CoverPhotoDialog({
  open,
  onOpenChange,
  onSelectTemplate,
  onUploadImage,
  currentImage,
  occasionType,
}: CoverPhotoDialogProps) {
  const [selectedTemplateId, setSelectedTemplateId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<ContentTab>("posters");

  const { data: defaultCovers, isLoading } = useQuery<DefaultCoverPhoto[]>({
    queryKey: ["/api/admin/default-cover-photos"],
    enabled: open,
  });

  const filteredCovers = useMemo(() => {
    if (!defaultCovers) return [];
    
    let filtered = defaultCovers;
    
    if (activeTab === "posters") {
      filtered = filtered.filter(cover => 
        !cover.contentType || cover.contentType === "poster"
      );
    } else if (activeTab === "gifs") {
      filtered = filtered.filter(cover => 
        cover.contentType === "gif" || cover.imageUrl.toLowerCase().endsWith(".gif")
      );
    } else if (activeTab === "photos") {
      filtered = filtered.filter(cover => 
        cover.contentType === "photo"
      );
    }
    
    if (searchQuery.trim()) {
      const query = searchQuery.toLowerCase();
      filtered = filtered.filter(cover => 
        cover.occasionType.toLowerCase().includes(query) ||
        (cover.category && cover.category.toLowerCase().includes(query))
      );
    }
    
    if (selectedCategory) {
      filtered = filtered.filter(cover => 
        cover.occasionType.toLowerCase().includes(selectedCategory.toLowerCase()) ||
        (cover.category && cover.category.toLowerCase() === selectedCategory.toLowerCase())
      );
    }
    
    return filtered;
  }, [defaultCovers, searchQuery, selectedCategory, activeTab]);

  const handleTemplateSelect = (template: DefaultCoverPhoto) => {
    setSelectedTemplateId(template.id);
    onSelectTemplate(template.imageUrl);
    onOpenChange(false);
  };

  const handleUploadClick = () => {
    onUploadImage();
    onOpenChange(false);
  };

  const handleCategoryClick = (category: string) => {
    if (selectedCategory === category) {
      setSelectedCategory(null);
    } else {
      setSelectedCategory(category);
      setSearchQuery("");
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg w-full h-[85vh] sm:h-[80vh] p-0 gap-0 flex flex-col dark bg-background border-border overflow-hidden">
        <div className="w-8 h-1 bg-muted-foreground/40 rounded-full mx-auto mt-2 mb-3" />
        
        <div className="px-4 pb-3 space-y-3 flex-shrink-0">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <Input
              placeholder="Find an image..."
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setSelectedCategory(null);
              }}
              className="pl-10 rounded-xl text-white placeholder:text-muted-foreground"
              data-testid="input-cover-search"
            />
          </div>
          
          <div className="flex gap-2 overflow-x-auto pb-1 scrollbar-hide -mx-4 px-4">
            {CATEGORY_BUBBLES.map((category) => (
              <Badge
                key={category}
                variant={selectedCategory === category ? "default" : "secondary"}
                className={`px-4 py-1.5 cursor-pointer whitespace-nowrap flex-shrink-0 ${
                  selectedCategory === category
                    ? "bg-foreground text-background"
                    : ""
                }`}
                onClick={() => handleCategoryClick(category)}
                data-testid={`category-${category.toLowerCase()}`}
              >
                {category}
              </Badge>
            ))}
          </div>
          
          <div className="flex justify-center gap-8 border-b border-border pb-2">
            {CONTENT_TABS.map((tab) => (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`text-sm font-medium pb-2 transition-colors relative ${
                  activeTab === tab.id
                    ? "text-foreground"
                    : "text-muted-foreground"
                }`}
                data-testid={`tab-${tab.id}`}
              >
                {tab.label}
                {activeTab === tab.id && (
                  <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-foreground rounded-full" />
                )}
              </button>
            ))}
          </div>
        </div>
        
        <div className="flex-1 overflow-y-auto px-4 pb-20">
          {isLoading ? (
            <div className="flex items-center justify-center py-16">
              <Loader2 className="w-8 h-8 animate-spin text-muted-foreground" />
            </div>
          ) : filteredCovers && filteredCovers.length > 0 ? (
            <div className="grid grid-cols-2 gap-2">
              {filteredCovers.map((cover) => (
                <button
                  key={cover.id}
                  onClick={() => handleTemplateSelect(cover)}
                  className={`relative aspect-square rounded-xl overflow-hidden transition-all hover-elevate active-elevate-2 ${
                    selectedTemplateId === cover.id
                      ? "ring-2 ring-foreground ring-offset-2 ring-offset-background"
                      : ""
                  }`}
                  data-testid={`template-${cover.occasionType.toLowerCase().replace(/\s+/g, '-')}`}
                >
                  <img
                    src={cover.imageUrl}
                    alt={cover.occasionType}
                    className="w-full h-full object-cover"
                    loading="lazy"
                  />
                  {selectedTemplateId === cover.id && (
                    <div className="absolute top-2 right-2 w-6 h-6 rounded-full bg-foreground flex items-center justify-center">
                      <Check className="w-4 h-4 text-background" />
                    </div>
                  )}
                </button>
              ))}
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center py-16 text-center">
              <Image className="w-16 h-16 mb-4 text-muted-foreground" />
              <p className="text-muted-foreground font-medium">No images found</p>
              <p className="text-sm text-muted-foreground mt-1">
                {searchQuery || selectedCategory 
                  ? "Try a different search or category"
                  : "Upload your own image below"
                }
              </p>
            </div>
          )}
        </div>
        
        <div className="absolute bottom-0 left-0 right-0 flex justify-center pb-6 pt-4 bg-gradient-to-t from-background via-background to-transparent pointer-events-none">
          <Button
            onClick={handleUploadClick}
            variant="secondary"
            className="rounded-full px-6 shadow-lg pointer-events-auto bg-foreground text-background"
            data-testid="button-upload-cover"
          >
            <Upload className="w-5 h-5 mr-2" />
            Upload image
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
