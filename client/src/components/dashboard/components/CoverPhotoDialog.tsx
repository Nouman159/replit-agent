import { useState, useMemo, useEffect, useRef, useCallback } from "react";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { VisuallyHidden } from "@radix-ui/react-visually-hidden";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Upload, Check, Loader2, Search, Image, AlertCircle } from "lucide-react";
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

interface GiphyGif {
  id: string;
  title: string;
  images: {
    fixed_height: {
      url: string;
      width: string;
      height: string;
    };
    original: {
      url: string;
    };
  };
}

const BUNDLED_COVERS: DefaultCoverPhoto[] = [
  { id: "birthday-1", occasionType: "Birthday", imageUrl: "/covers/birthday-1.png", category: "Birthday", contentType: "poster" },
  { id: "birthday-2", occasionType: "Birthday", imageUrl: "/covers/birthday-2.png", category: "Birthday", contentType: "poster" },
  { id: "wedding-1", occasionType: "Wedding", imageUrl: "/covers/wedding-1.png", category: "Wedding", contentType: "poster" },
  { id: "wedding-2", occasionType: "Wedding", imageUrl: "/covers/wedding-2.png", category: "Wedding", contentType: "poster" },
  { id: "graduation-1", occasionType: "Graduation", imageUrl: "/covers/graduation-1.png", category: "Graduation", contentType: "poster" },
  { id: "graduation-2", occasionType: "Graduation", imageUrl: "/covers/graduation-2.png", category: "Graduation", contentType: "poster" },
  { id: "holiday-1", occasionType: "Holiday", imageUrl: "/covers/holiday-1.png", category: "Holiday", contentType: "poster" },
  { id: "holiday-2", occasionType: "Holiday", imageUrl: "/covers/holiday-2.png", category: "Holiday", contentType: "poster" },
  { id: "celebration-1", occasionType: "Celebration", imageUrl: "/covers/celebration-1.png", category: "Celebration", contentType: "poster" },
  { id: "elegant-1", occasionType: "Elegant", imageUrl: "/covers/elegant-1.png", category: "Elegant", contentType: "poster" },
  { id: "mothers-day-1", occasionType: "Mother's Day", imageUrl: "/covers/mothers-day-1.png", category: "Mother's Day", contentType: "poster" },
  { id: "fathers-day-1", occasionType: "Father's Day", imageUrl: "/covers/fathers-day-1.png", category: "Father's Day", contentType: "poster" },
  { id: "baby-shower-1", occasionType: "Baby Shower", imageUrl: "/covers/baby-shower-1.png", category: "Baby Shower", contentType: "poster" },
  { id: "anniversary-1", occasionType: "Anniversary", imageUrl: "/covers/anniversary-1.png", category: "Anniversary", contentType: "poster" },
  { id: "retirement-1", occasionType: "Retirement", imageUrl: "/covers/retirement-1.png", category: "Retirement", contentType: "poster" },
  { id: "engagement-1", occasionType: "Engagement", imageUrl: "/covers/engagement-1.png", category: "Engagement", contentType: "poster" },
  { id: "valentines-1", occasionType: "Valentine's Day", imageUrl: "/covers/valentines-1.png", category: "Valentine's", contentType: "poster" },
  { id: "get-well-1", occasionType: "Get Well Soon", imageUrl: "/covers/get-well-1.png", category: "Get Well", contentType: "poster" },
  { id: "farewell-1", occasionType: "Farewell", imageUrl: "/covers/farewell-1.png", category: "Farewell", contentType: "poster" },
  { id: "work-anniversary-1", occasionType: "Work Anniversary", imageUrl: "/covers/work-anniversary-1.png", category: "Work", contentType: "poster" },
  { id: "thank-you-1", occasionType: "Thank You", imageUrl: "/covers/thank-you-1.png", category: "Thank You", contentType: "poster" },
];

const CATEGORY_BUBBLES = [
  "All",
  "Birthday",
  "Wedding",
  "Mother's Day",
  "Father's Day",
  "Baby Shower",
  "Anniversary",
  "Valentine's",
  "Graduation",
  "Retirement",
  "Engagement",
  "Farewell",
  "Thank You",
  "Get Well",
  "Holiday",
  "Work",
  "Celebration",
  "Elegant",
];

const CONTENT_TABS = [
  { id: "posters", label: "Posters" },
  { id: "gifs", label: "GIFs" },
  { id: "photos", label: "Photos" },
] as const;

type ContentTab = typeof CONTENT_TABS[number]["id"];

function useDebounce<T>(value: T, delay: number): T {
  const [debouncedValue, setDebouncedValue] = useState<T>(value);

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedValue(value), delay);
    return () => clearTimeout(timer);
  }, [value, delay]);

  return debouncedValue;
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
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<ContentTab>("posters");
  const [giphyResults, setGiphyResults] = useState<GiphyGif[]>([]);
  const [giphyLoading, setGiphyLoading] = useState(false);
  const [giphyError, setGiphyError] = useState<string | null>(null);

  const debouncedSearchQuery = useDebounce(searchQuery, 400);
  const debouncedCategory = useDebounce(selectedCategory, 400);

  const { data: adminCovers, isLoading: adminLoading } = useQuery<DefaultCoverPhoto[]>({
    queryKey: ["/api/admin/default-cover-photos"],
    enabled: open,
  });

  const allCovers = useMemo(() => {
    const covers = [...BUNDLED_COVERS];
    if (adminCovers) {
      covers.push(...adminCovers.map(c => ({ ...c, contentType: c.contentType || "poster" as const })));
    }
    return covers;
  }, [adminCovers]);

  const filteredCovers = useMemo(() => {
    let filtered = allCovers.filter(c => c.contentType === "poster" || !c.contentType);
    
    if (searchQuery.trim()) {
      const query = searchQuery.toLowerCase();
      filtered = filtered.filter(cover => 
        cover.occasionType.toLowerCase().includes(query) ||
        (cover.category && cover.category.toLowerCase().includes(query))
      );
    }
    
    if (selectedCategory && selectedCategory !== "All" && selectedCategory !== "Trending") {
      filtered = filtered.filter(cover => 
        cover.occasionType.toLowerCase().includes(selectedCategory.toLowerCase()) ||
        (cover.category && cover.category.toLowerCase() === selectedCategory.toLowerCase())
      );
    }
    
    return filtered;
  }, [allCovers, searchQuery, selectedCategory]);

  const fetchGiphy = useCallback(async (query: string) => {
    setGiphyLoading(true);
    setGiphyError(null);
    try {
      const searchTerm = query === "Trending" ? "celebration" : query;
      const response = await fetch(
        `/api/giphy/search?q=${encodeURIComponent(searchTerm)}&limit=20`
      );
      
      if (!response.ok) {
        throw new Error("Failed to load GIFs");
      }
      
      const data = await response.json();
      setGiphyResults(data.data || []);
    } catch (error) {
      console.error("Failed to fetch GIFs:", error);
      setGiphyError("Failed to load GIFs. Please try again.");
      setGiphyResults([]);
    } finally {
      setGiphyLoading(false);
    }
  }, []);

  useEffect(() => {
    if (activeTab === "gifs" && open) {
      const query = debouncedSearchQuery.trim() || debouncedCategory || "celebration";
      fetchGiphy(query);
    }
  }, [activeTab, open, debouncedSearchQuery, debouncedCategory, fetchGiphy]);

  const handleTemplateSelect = async (imageUrl: string, id: string) => {
    setSelectedTemplateId(id);
    onOpenChange(false);
    await onSelectTemplate(imageUrl);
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

  const isLoading = activeTab === "posters" ? adminLoading : giphyLoading;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg w-full h-[85vh] sm:h-[80vh] p-0 gap-0 flex flex-col dark bg-background border-border overflow-hidden my-12 sm:my-0">
        <VisuallyHidden>
          <DialogTitle>Choose Cover Photo</DialogTitle>
        </VisuallyHidden>
        <div className="w-8 h-1 bg-muted-foreground/40 rounded-full mx-auto mt-4 sm:mt-2 mb-3" />
        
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
          ) : activeTab === "posters" ? (
            filteredCovers.length > 0 ? (
              <div className="grid grid-cols-2 gap-2">
                {filteredCovers.map((cover) => (
                  <button
                    key={cover.id}
                    onClick={() => handleTemplateSelect(cover.imageUrl, cover.id)}
                    className={`relative aspect-[9/16] rounded-xl overflow-hidden transition-all hover-elevate active-elevate-2 ${
                      selectedTemplateId === cover.id
                        ? "ring-2 ring-foreground ring-offset-2 ring-offset-background"
                        : ""
                    }`}
                    data-testid={`template-${cover.id}`}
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
                    <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black/60 to-transparent p-2">
                      <span className="text-xs text-white font-medium">{cover.occasionType}</span>
                    </div>
                  </button>
                ))}
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center py-16 text-center">
                <Image className="w-16 h-16 mb-4 text-muted-foreground" />
                <p className="text-muted-foreground font-medium">No posters found</p>
                <p className="text-sm text-muted-foreground mt-1">
                  Try a different search or category
                </p>
              </div>
            )
          ) : activeTab === "gifs" ? (
            giphyError ? (
              <div className="flex flex-col items-center justify-center py-16 text-center">
                <AlertCircle className="w-16 h-16 mb-4 text-destructive" />
                <p className="text-muted-foreground font-medium">{giphyError}</p>
                <Button 
                  variant="outline" 
                  className="mt-4"
                  onClick={() => fetchGiphy(debouncedSearchQuery || debouncedCategory || "celebration")}
                >
                  Try Again
                </Button>
              </div>
            ) : giphyResults.length > 0 ? (
              <div className="grid grid-cols-2 gap-2">
                {giphyResults.map((gif) => (
                  <button
                    key={gif.id}
                    onClick={() => handleTemplateSelect(gif.images.original.url, gif.id)}
                    className={`relative aspect-square rounded-xl overflow-hidden transition-all hover-elevate active-elevate-2 ${
                      selectedTemplateId === gif.id
                        ? "ring-2 ring-foreground ring-offset-2 ring-offset-background"
                        : ""
                    }`}
                    data-testid={`gif-${gif.id}`}
                  >
                    <img
                      src={gif.images.fixed_height.url}
                      alt={gif.title}
                      className="w-full h-full object-cover"
                      loading="lazy"
                    />
                    {selectedTemplateId === gif.id && (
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
                <p className="text-muted-foreground font-medium">No GIFs found</p>
                <p className="text-sm text-muted-foreground mt-1">
                  Try a different search term
                </p>
              </div>
            )
          ) : (
            <div className="flex flex-col items-center justify-center py-16 text-center">
              <Image className="w-16 h-16 mb-4 text-muted-foreground" />
              <p className="text-muted-foreground font-medium">Photos coming soon</p>
              <p className="text-sm text-muted-foreground mt-1">
                Upload your own image for now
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
