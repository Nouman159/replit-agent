import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { 
  Heart, Music, Sparkles, Play, Upload, ChevronDown, X, Check, 
  Loader2, GripVertical, Trash2, Timer 
} from "lucide-react";

interface Submission {
  id: string;
  videoUrl?: string;
  trimStartMs?: number;
  displayOrder?: number;
  slowMotion?: boolean;
}

interface ValentineTemplateSectionProps {
  project: {
    id: string;
    occasionType?: string;
    useValentineTemplate?: boolean;
    submissions?: Submission[];
    compiledVideoUrl?: string;
  };
  valentineDismissed: boolean;
  setValentineDismissed: (value: boolean) => void;
  setValentineUploadOpen: (value: boolean) => void;
  setValentinePreviewOpen: (value: boolean) => void;
  reorderMode: boolean;
  setReorderMode: (value: boolean) => void;
  draggedClipId: string | null;
  setDraggedClipId: (id: string | null) => void;
  setDeleteClipId: (id: string | null) => void;
  isCompiling: boolean;
  onCompile: () => void;
  onDisableTemplate: () => void;
  onToggleSlowMotion: (submissionId: string, slowMotion: boolean) => void;
  onReorderSubmissions: (updates: { submissionId: string; displayOrder: number }[]) => void;
  reorderPending: boolean;
  requireAuth: (action: () => void) => void;
}

export function ValentineTemplateSection({
  project,
  valentineDismissed,
  setValentineDismissed,
  setValentineUploadOpen,
  setValentinePreviewOpen,
  reorderMode,
  setReorderMode,
  draggedClipId,
  setDraggedClipId,
  setDeleteClipId,
  isCompiling,
  onCompile,
  onDisableTemplate,
  onToggleSlowMotion,
  onReorderSubmissions,
  reorderPending,
  requireAuth,
}: ValentineTemplateSectionProps) {
  const submissions = project.submissions || [];
  const sortedSubmissions = [...submissions].sort(
    (a, b) => (a.displayOrder || 0) - (b.displayOrder || 0)
  );

  const handleDrop = (targetSub: Submission) => {
    if (!draggedClipId || draggedClipId === targetSub.id || reorderPending) return;

    const draggedIndex = sortedSubmissions.findIndex((s) => s.id === draggedClipId);
    const targetIndex = sortedSubmissions.findIndex((s) => s.id === targetSub.id);

    if (draggedIndex === -1 || targetIndex === -1) return;

    const newOrder = [...sortedSubmissions];
    const [removed] = newOrder.splice(draggedIndex, 1);
    newOrder.splice(targetIndex, 0, removed);

    const orderUpdates = newOrder.map((s, i) => ({
      submissionId: s.id,
      displayOrder: i + 1,
    }));

    onReorderSubmissions(orderUpdates);
    setDraggedClipId(null);
  };

  if (project.occasionType !== "Valentines") {
    return null;
  }

  if (!project.useValentineTemplate) {
    return (
      <div className="order-4 lg:order-none">
        {valentineDismissed ? (
          <Button
            size="sm"
            variant="outline"
            className="border-pink-400 text-pink-600 hover:bg-pink-50 dark:hover:bg-pink-950/30"
            onClick={() => setValentineDismissed(false)}
            data-testid="button-expand-valentine"
          >
            <Heart className="w-4 h-4 mr-2" />
            Valentine's Template
            <ChevronDown className="w-4 h-4 ml-2" />
          </Button>
        ) : (
          <Card className="border-2 border-pink-400/50 bg-gradient-to-r from-pink-50 to-red-50 dark:from-pink-950/30 dark:to-red-950/30 overflow-hidden relative">
            <button
              onClick={() => setValentineDismissed(true)}
              className="absolute top-2 right-2 w-6 h-6 rounded-full bg-black/10 dark:bg-white/10 flex items-center justify-center hover:bg-black/20 dark:hover:bg-white/20 transition-colors z-10"
              data-testid="button-minimize-valentine"
            >
              <X className="w-4 h-4 text-pink-600 dark:text-pink-400" />
            </button>
            <CardContent className="p-4">
              <div className="flex items-start gap-4">
                <div className="w-12 h-12 rounded-full bg-gradient-to-br from-pink-500 to-red-500 flex items-center justify-center flex-shrink-0">
                  <Heart className="w-6 h-6 text-white" />
                </div>
                <div className="flex-1 min-w-0 pr-6">
                  <div className="flex items-center gap-2 mb-1">
                    <Sparkles className="w-4 h-4 text-pink-500" />
                    <span className="text-sm font-semibold text-pink-600 dark:text-pink-400">
                      Valentine's Template Available
                    </span>
                  </div>
                  <h4 className="font-semibold text-[#0B0B0B] dark:text-foreground mb-1">
                    Create a music-synced love video
                  </h4>
                  <p className="text-sm text-muted-foreground mb-3">
                    Upload 13 short clips from your camera roll. We'll sync them to a
                    romantic soundtrack and create a beautiful 20-second love montage!
                  </p>

                  <div className="bg-black/10 dark:bg-white/10 rounded-lg p-3 mb-3">
                    <div className="flex items-center gap-2 mb-2">
                      <Music className="w-4 h-4 text-pink-500" />
                      <span className="text-xs font-medium text-pink-600 dark:text-pink-400">
                        ~20 seconds - 13 beat-synced clips
                      </span>
                    </div>
                    <div className="flex gap-1">
                      {Array.from({ length: 13 }).map((_, i) => (
                        <div
                          key={i}
                          className="h-8 flex-1 rounded bg-gray-300 dark:bg-gray-600"
                        />
                      ))}
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    <Button
                      size="sm"
                      className="bg-gradient-to-r from-pink-500 to-red-500 hover:from-pink-600 hover:to-red-600 text-white"
                      onClick={() => setValentineUploadOpen(true)}
                      data-testid="button-use-valentine-template"
                    >
                      <Music className="w-4 h-4 mr-1" />
                      Use This Template
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      className="border-pink-400 text-pink-600"
                      onClick={() => setValentinePreviewOpen(true)}
                      data-testid="button-show-preview"
                    >
                      <Play className="w-4 h-4 mr-1" />
                      Show Preview
                    </Button>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        )}
      </div>
    );
  }

  return (
    <div className="order-4 lg:order-none">
      <Card className="border-2 border-pink-400/50 bg-gradient-to-r from-pink-50 to-red-50 dark:from-pink-950/30 dark:to-red-950/30 overflow-hidden">
        <CardContent className="p-4">
          <div className="flex items-start gap-4">
            <div className="w-12 h-12 rounded-full bg-gradient-to-br from-pink-500 to-red-500 flex items-center justify-center flex-shrink-0">
              <Heart className="w-6 h-6 text-white" />
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 mb-2">
                <Badge className="bg-pink-500 text-white">
                  <Check className="w-3 h-3 mr-1" />
                  Valentine Template Active
                </Badge>
              </div>

              <div className="bg-black/10 dark:bg-white/10 rounded-lg p-3 mb-3">
                <div className="flex items-center justify-between mb-2">
                  <div className="flex items-center gap-2">
                    <Music className="w-4 h-4 text-pink-500" />
                    <span className="text-xs font-medium text-pink-600 dark:text-pink-400">
                      ~20 seconds - 13 beat-synced clips
                    </span>
                  </div>
                  {submissions.length > 1 && (
                    <Button
                      size="sm"
                      variant="ghost"
                      className="h-6 px-2 text-xs text-pink-600"
                      onClick={() => setReorderMode(!reorderMode)}
                      disabled={reorderPending}
                      data-testid="button-toggle-reorder"
                    >
                      {reorderPending ? (
                        <Loader2 className="w-3 h-3 mr-1 animate-spin" />
                      ) : (
                        <GripVertical className="w-3 h-3 mr-1" />
                      )}
                      {reorderMode ? "Done" : "Reorder"}
                    </Button>
                  )}
                </div>

                {submissions.length > 0 ? (
                  <div className="grid grid-cols-4 sm:grid-cols-5 gap-2 mb-2">
                    {sortedSubmissions.map((sub, index) => (
                      <div
                        key={sub.id}
                        draggable={reorderMode}
                        onDragStart={() => setDraggedClipId(sub.id)}
                        onDragEnd={() => setDraggedClipId(null)}
                        onDragOver={(e) => {
                          e.preventDefault();
                          if (draggedClipId && draggedClipId !== sub.id) {
                            e.currentTarget.classList.add("ring-2", "ring-pink-500");
                          }
                        }}
                        onDragLeave={(e) => {
                          e.currentTarget.classList.remove("ring-2", "ring-pink-500");
                        }}
                        onDrop={(e) => {
                          e.preventDefault();
                          e.currentTarget.classList.remove("ring-2", "ring-pink-500");
                          handleDrop(sub);
                        }}
                        className={`group relative aspect-square rounded-lg overflow-hidden bg-black/20 ${
                          reorderMode ? "cursor-grab active:cursor-grabbing" : ""
                        } ${draggedClipId === sub.id ? "opacity-50" : ""}`}
                        data-testid={`clip-${index}`}
                      >
                        {sub.videoUrl && (
                          <video
                            className="w-full h-full object-cover"
                            muted
                            playsInline
                            poster={sub.videoUrl?.startsWith('/objects/') || sub.videoUrl?.startsWith('/public-objects/') ? `/api/video-poster${sub.videoUrl}` : undefined}
                            onMouseEnter={(e) => {
                              if (!reorderMode) {
                                e.currentTarget.play().catch(() => {});
                              }
                            }}
                            onMouseLeave={(e) => {
                              e.currentTarget.pause();
                              e.currentTarget.currentTime = (sub.trimStartMs || 0) / 1000;
                            }}
                            onLoadedMetadata={(e) => {
                              e.currentTarget.currentTime = (sub.trimStartMs || 0) / 1000;
                            }}
                          >
                            <source src={sub.videoUrl} type="video/mp4" />
                          </video>
                        )}
                        <div className="absolute bottom-1 left-1 flex gap-1">
                          <span className="bg-black/60 text-white text-xs px-1.5 py-0.5 rounded">
                            {index + 1}
                          </span>
                          <span className="bg-black/60 text-white text-xs px-1.5 py-0.5 rounded">
                            1s
                          </span>
                        </div>
                        {reorderMode ? (
                          <div className="absolute inset-0 bg-black/30 flex items-center justify-center">
                            <GripVertical className="w-6 h-6 text-white" />
                          </div>
                        ) : (
                          <>
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                setDeleteClipId(sub.id);
                              }}
                              className="absolute top-1 left-1 p-1 bg-black/60 rounded opacity-0 group-hover:opacity-100 transition-opacity hover:bg-red-500/80"
                              data-testid={`button-delete-clip-${index}`}
                            >
                              <Trash2 className="w-3 h-3 text-white" />
                            </button>
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                requireAuth(() => {
                                  onToggleSlowMotion(sub.id, !sub.slowMotion);
                                });
                              }}
                              className={`absolute bottom-1 right-1 p-1 rounded transition-opacity ${
                                sub.slowMotion
                                  ? "bg-pink-500 opacity-100"
                                  : "bg-black/60 opacity-0 group-hover:opacity-100 hover:bg-pink-500/80"
                              }`}
                              title={sub.slowMotion ? "Slow motion enabled" : "Enable slow motion"}
                              data-testid={`button-slowmo-clip-${index}`}
                            >
                              <Timer className="w-3 h-3 text-white" />
                            </button>
                          </>
                        )}
                        {sub.trimStartMs !== null && sub.trimStartMs !== undefined && (
                          <div className="absolute top-1 right-1">
                            <Check className="w-3 h-3 text-green-400 drop-shadow" />
                          </div>
                        )}
                      </div>
                    ))}
                    {Array.from({ length: Math.max(0, 13 - submissions.length) }).map((_, i) => (
                      <div
                        key={`empty-${i}`}
                        className="aspect-square rounded-lg bg-gray-200/50 dark:bg-gray-700/30 border-2 border-dashed border-gray-300 dark:border-gray-600 flex items-center justify-center"
                      >
                        <span className="text-xs text-muted-foreground">
                          {submissions.length + i + 1}
                        </span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="flex gap-1">
                    {Array.from({ length: 13 }).map((_, i) => (
                      <div
                        key={i}
                        className="h-8 flex-1 rounded bg-gray-300 dark:bg-gray-600"
                      />
                    ))}
                  </div>
                )}

                <p className="text-xs text-center text-muted-foreground">
                  {submissions.length} / 13 clips uploaded
                  {reorderMode && " - Drag to reorder"}
                </p>
              </div>

              <div className="flex flex-wrap gap-2">
                <Button
                  size="sm"
                  className="bg-gradient-to-r from-pink-500 to-red-500 hover:from-pink-600 hover:to-red-600 text-white"
                  onClick={() => setValentineUploadOpen(true)}
                  data-testid="button-add-clips"
                >
                  <Upload className="w-4 h-4 mr-1" />
                  {submissions.length > 0 ? "Add More Clips" : "Upload Clips"}
                </Button>
                {submissions.length >= 2 && (
                  <Button
                    size="sm"
                    variant="outline"
                    className="border-pink-400 text-pink-600"
                    onClick={onCompile}
                    disabled={isCompiling}
                    data-testid="button-compile-valentine"
                  >
                    {isCompiling ? (
                      <Loader2 className="w-4 h-4 mr-1 animate-spin" />
                    ) : (
                      <Play className="w-4 h-4 mr-1" />
                    )}
                    {project.compiledVideoUrl ? "Recompile Video" : "Compile Video"}
                  </Button>
                )}
                <Button
                  size="sm"
                  variant="ghost"
                  className="text-pink-600"
                  onClick={onDisableTemplate}
                  data-testid="button-disable-template"
                >
                  Disable Template
                </Button>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
