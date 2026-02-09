import { useState, useRef, useCallback, useEffect } from "react";
import { motion, AnimatePresence, type PanInfo } from "framer-motion";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import {
  ChevronLeft,
  ChevronRight,
  Trash2,
  GripVertical,
  CheckCircle,
  List,
  Layers,
} from "lucide-react";
import { format } from "date-fns";
import {
  DndContext,
  closestCenter,
  PointerSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import {
  arrayMove,
  SortableContext,
  useSortable,
  horizontalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";

interface Submission {
  id: string;
  contributorName: string;
  videoUrl?: string;
  thumbnailUrl?: string;
  createdAt: string;
  durationSeconds?: number;
}

interface SwipeStackProps {
  submissions: Submission[];
  theme: any;
  onDelete: (id: string) => void;
  onReorder: (newOrder: { submissionId: string; displayOrder: number }[]) => void;
}

function SortableThumbnail({
  sub,
  index,
  isActive,
  onClick,
}: {
  sub: Submission;
  index: number;
  isActive: boolean;
  onClick: () => void;
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } =
    useSortable({ id: sub.id });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.5 : 1,
    zIndex: isDragging ? 50 : "auto",
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      className="flex-shrink-0 flex flex-col items-center gap-1 select-none"
      data-testid={`scrubber-thumb-${sub.id}`}
    >
      <button
        type="button"
        className={`relative w-14 h-14 rounded-md overflow-hidden cursor-pointer border-2 transition-all duration-200 ${
          isActive
            ? "border-primary ring-2 ring-primary/30 scale-105"
            : "border-border/40"
        }`}
        onClick={onClick}
        aria-label={`Go to video ${index + 1} by ${sub.contributorName}`}
        data-testid={`button-scrubber-jump-${sub.id}`}
      >
        {sub.videoUrl ? (
          <video
            src={sub.videoUrl}
            className="w-full h-full object-cover pointer-events-none"
            muted
            preload="metadata"
          />
        ) : (
          <div className="w-full h-full bg-muted flex items-center justify-center">
            <span className="text-xs text-muted-foreground">{index + 1}</span>
          </div>
        )}
        <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black/60 to-transparent p-0.5">
          <span className="text-[10px] text-white font-medium">#{index + 1}</span>
        </div>
      </button>
      <div
        {...attributes}
        {...listeners}
        className="cursor-grab active:cursor-grabbing p-0.5 rounded"
        data-testid={`scrubber-drag-${sub.id}`}
        aria-label={`Drag to reorder video ${index + 1}`}
      >
        <GripVertical className="w-3 h-3 text-muted-foreground" />
      </div>
    </div>
  );
}

const SWIPE_THRESHOLD = 50;

export default function SwipeStack({
  submissions,
  theme,
  onDelete,
  onReorder,
}: SwipeStackProps) {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [direction, setDirection] = useState(0);
  const [viewMode, setViewMode] = useState<"stack" | "list">("stack");
  const [localOrder, setLocalOrder] = useState<Submission[]>(submissions);
  const scrubberRef = useRef<HTMLDivElement>(null);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } })
  );

  useEffect(() => {
    const incomingIds = submissions.map(s => s.id).join(",");
    const localIds = localOrder.map(s => s.id).join(",");
    if (incomingIds !== localIds) {
      setLocalOrder(submissions);
    }
  }, [submissions]);

  const orderedSubs = localOrder;

  const safeIndex = Math.min(currentIndex, orderedSubs.length - 1);

  useEffect(() => {
    if (currentIndex >= orderedSubs.length && orderedSubs.length > 0) {
      setCurrentIndex(orderedSubs.length - 1);
    }
  }, [orderedSubs.length, currentIndex]);

  const goTo = useCallback(
    (index: number) => {
      if (index < 0 || index >= orderedSubs.length) return;
      setDirection(index > currentIndex ? 1 : -1);
      setCurrentIndex(index);
    },
    [currentIndex, orderedSubs.length]
  );

  const goNext = useCallback(() => goTo(safeIndex + 1), [goTo, safeIndex]);
  const goPrev = useCallback(() => goTo(safeIndex - 1), [goTo, safeIndex]);

  const handleSwipe = useCallback(
    (_event: MouseEvent | TouchEvent | PointerEvent, info: PanInfo) => {
      const { offset } = info;
      if (offset.x < -SWIPE_THRESHOLD) {
        goNext();
      } else if (offset.x > SWIPE_THRESHOLD) {
        goPrev();
      }
    },
    [goNext, goPrev]
  );

  useEffect(() => {
    if (!scrubberRef.current) return;
    const activeThumb = scrubberRef.current.querySelector(
      `[data-testid="scrubber-thumb-${orderedSubs[safeIndex]?.id}"]`
    );
    if (activeThumb) {
      activeThumb.scrollIntoView({
        behavior: "smooth",
        block: "nearest",
        inline: "center",
      });
    }
  }, [safeIndex, orderedSubs]);

  const handleScrubberDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over || active.id === over.id) return;

    const oldIndex = orderedSubs.findIndex((s) => s.id === active.id);
    const newIndex = orderedSubs.findIndex((s) => s.id === over.id);
    if (oldIndex === -1 || newIndex === -1) return;

    const reordered = arrayMove(orderedSubs, oldIndex, newIndex);
    setLocalOrder(reordered);

    const newOrder = reordered.map((s, i) => ({
      submissionId: s.id,
      displayOrder: i + 1,
    }));
    onReorder(newOrder);

    if (safeIndex === oldIndex) {
      setCurrentIndex(newIndex);
    } else if (safeIndex > oldIndex && safeIndex <= newIndex) {
      setCurrentIndex(safeIndex - 1);
    } else if (safeIndex < oldIndex && safeIndex >= newIndex) {
      setCurrentIndex(safeIndex + 1);
    }
  };

  const slideVariants = {
    enter: (dir: number) => ({
      x: dir > 0 ? 300 : -300,
      opacity: 0,
      scale: 0.95,
    }),
    center: {
      x: 0,
      opacity: 1,
      scale: 1,
    },
    exit: (dir: number) => ({
      x: dir > 0 ? -300 : 300,
      opacity: 0,
      scale: 0.95,
    }),
  };

  const currentSub = orderedSubs[safeIndex];

  if (viewMode === "list") {
    return (
      <div>
        <div className="flex items-center justify-between mb-4">
          <h3
            className={`text-lg font-medium ${theme.textPrimary} ${theme.bodyFont} dark:text-foreground transition-all duration-300`}
            data-testid="text-arrange-videos-header"
          >
            Arrange Videos
          </h3>
          <Button
            size="sm"
            variant="outline"
            onClick={() => setViewMode("stack")}
            data-testid="button-view-stack"
          >
            <Layers className="w-4 h-4 mr-1" />
            Stack View
          </Button>
        </div>
        <div className="space-y-2">
          {orderedSubs.map((sub, index) => (
            <Card
              key={sub.id}
              className={`${theme.cardBg} dark:bg-card border-border/40 transition-colors duration-300`}
              data-testid={`list-item-${sub.id}`}
            >
              <div className="p-3 flex items-center gap-3">
                <span
                  className={`text-sm font-medium ${theme.textSecondary} w-6 text-center`}
                  data-testid={`text-list-order-${sub.id}`}
                >
                  #{index + 1}
                </span>
                <div className="w-10 h-10 rounded-md overflow-hidden flex-shrink-0 bg-muted">
                  {sub.videoUrl ? (
                    <video
                      src={sub.videoUrl}
                      className="w-full h-full object-cover"
                      muted
                      preload="metadata"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center">
                      <span className="text-xs text-muted-foreground">
                        {index + 1}
                      </span>
                    </div>
                  )}
                </div>
                <div className="flex-1 min-w-0">
                  <p
                    className={`font-medium text-sm ${theme.textPrimary} ${theme.bodyFont} dark:text-foreground truncate`}
                    data-testid={`text-list-contributor-${sub.id}`}
                  >
                    {sub.contributorName}
                  </p>
                  <p
                    className={`text-xs ${theme.textSecondary} ${theme.bodyFont}`}
                    data-testid={`text-list-date-${sub.id}`}
                  >
                    {format(new Date(sub.createdAt), "MMM d, h:mm a")}
                    {sub.durationSeconds != null &&
                      ` · ${Math.floor(sub.durationSeconds / 60)}:${(sub.durationSeconds % 60).toString().padStart(2, "0")}`}
                  </p>
                </div>
                <Badge variant="outline" className="rounded-full flex-shrink-0" data-testid={`badge-list-status-${sub.id}`}>
                  <CheckCircle className="h-3 w-3 mr-1 text-green-500" />
                  Received
                </Badge>
                <Button
                  size="icon"
                  variant="ghost"
                  className="text-muted-foreground"
                  onClick={() => onDelete(sub.id)}
                  data-testid={`button-list-delete-${sub.id}`}
                  aria-label={`Delete video by ${sub.contributorName}`}
                >
                  <Trash2 className="w-4 h-4" />
                </Button>
              </div>
            </Card>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div>
      <div className="flex items-center justify-between mb-4">
        <h3
          className={`text-lg font-medium ${theme.textPrimary} ${theme.bodyFont} dark:text-foreground transition-all duration-300`}
          data-testid="text-arrange-videos-header"
        >
          Arrange Videos
        </h3>
        <Button
          size="sm"
          variant="outline"
          onClick={() => setViewMode("list")}
          data-testid="button-view-list"
        >
          <List className="w-4 h-4 mr-1" />
          List View
        </Button>
      </div>

      {orderedSubs.length === 0 ? (
        <div className="text-center py-10 px-6 rounded-2xl bg-muted/30 border-2 border-border" data-testid="text-no-videos">
          <p className="text-sm text-muted-foreground">No videos yet</p>
        </div>
      ) : (
        <>
          <div className="relative">
            <div className="relative w-full aspect-video rounded-xl overflow-hidden bg-black">
              <AnimatePresence initial={false} custom={direction} mode="wait">
                <motion.div
                  key={currentSub?.id}
                  custom={direction}
                  variants={slideVariants}
                  initial="enter"
                  animate="center"
                  exit="exit"
                  transition={{ duration: 0.35, ease: [0.25, 0.46, 0.45, 0.94] }}
                  className="absolute inset-0"
                  drag="x"
                  dragConstraints={{ left: 0, right: 0 }}
                  dragElastic={0.3}
                  onDragEnd={handleSwipe}
                >
                  {currentSub?.videoUrl ? (
                    <video
                      src={currentSub.videoUrl}
                      controls
                      className="w-full h-full object-contain bg-black"
                      data-testid={`stack-video-${currentSub.id}`}
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center bg-muted" data-testid="text-video-unavailable">
                      <p className="text-muted-foreground">Video unavailable</p>
                    </div>
                  )}
                </motion.div>
              </AnimatePresence>

              {orderedSubs.length > 1 && safeIndex > 0 && (
                <div className="absolute left-0 top-0 bottom-0 w-12 flex items-center justify-center z-10">
                  <Button
                    size="icon"
                    variant="ghost"
                    className="bg-black/40 text-white rounded-full"
                    onClick={goPrev}
                    data-testid="button-stack-prev"
                    aria-label="Previous video"
                  >
                    <ChevronLeft className="w-5 h-5" />
                  </Button>
                </div>
              )}
              {orderedSubs.length > 1 && safeIndex < orderedSubs.length - 1 && (
                <div className="absolute right-0 top-0 bottom-0 w-12 flex items-center justify-center z-10">
                  <Button
                    size="icon"
                    variant="ghost"
                    className="bg-black/40 text-white rounded-full"
                    onClick={goNext}
                    data-testid="button-stack-next"
                    aria-label="Next video"
                  >
                    <ChevronRight className="w-5 h-5" />
                  </Button>
                </div>
              )}

              {orderedSubs.length > 1 && (
                <>
                  <div
                    className="absolute -bottom-1 left-1/2 -translate-x-1/2 w-[94%] h-2 rounded-b-xl bg-muted/60 dark:bg-muted/30"
                    style={{ zIndex: 1 }}
                  />
                  <div
                    className="absolute -bottom-2 left-1/2 -translate-x-1/2 w-[88%] h-2 rounded-b-xl bg-muted/40 dark:bg-muted/15"
                    style={{ zIndex: 0 }}
                  />
                </>
              )}
            </div>

            {currentSub && (
              <div className="mt-3 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <Badge
                    variant="secondary"
                    className="flex-shrink-0"
                    data-testid="badge-stack-position"
                  >
                    #{safeIndex + 1}
                  </Badge>
                  <span
                    className={`font-medium truncate ${theme.textPrimary} ${theme.bodyFont} dark:text-foreground`}
                    data-testid="text-stack-contributor"
                  >
                    {currentSub.contributorName}
                  </span>
                </div>
                <div className="flex items-center gap-2 flex-shrink-0">
                  <span
                    className={`text-xs ${theme.textSecondary}`}
                    data-testid="text-stack-date"
                  >
                    {format(new Date(currentSub.createdAt), "MMM d")}
                    {currentSub.durationSeconds != null &&
                      ` · ${Math.floor(currentSub.durationSeconds / 60)}:${(currentSub.durationSeconds % 60).toString().padStart(2, "0")}`}
                  </span>
                  <Button
                    size="icon"
                    variant="ghost"
                    className="text-muted-foreground"
                    onClick={() => onDelete(currentSub.id)}
                    data-testid={`button-stack-delete-${currentSub.id}`}
                    aria-label={`Delete video by ${currentSub.contributorName}`}
                  >
                    <Trash2 className="w-4 h-4" />
                  </Button>
                </div>
              </div>
            )}

            <div className="flex items-center justify-center mt-1">
              <span
                className="text-xs text-muted-foreground"
                data-testid="text-stack-counter"
              >
                {safeIndex + 1} of {orderedSubs.length}
              </span>
            </div>
          </div>

          <div className="mt-4">
            <p className="text-xs text-muted-foreground mb-2">
              Swipe video or drag thumbnails to reorder
            </p>
            <DndContext
              sensors={sensors}
              collisionDetection={closestCenter}
              onDragEnd={handleScrubberDragEnd}
            >
              <SortableContext
                items={orderedSubs.map((s) => s.id)}
                strategy={horizontalListSortingStrategy}
              >
                <div
                  ref={scrubberRef}
                  className="flex gap-2 overflow-x-auto pb-2 scrollbar-thin"
                  style={{ scrollSnapType: "x mandatory" }}
                  data-testid="scrubber-bar"
                >
                  {orderedSubs.map((sub, index) => (
                    <SortableThumbnail
                      key={sub.id}
                      sub={sub}
                      index={index}
                      isActive={index === safeIndex}
                      onClick={() => goTo(index)}
                    />
                  ))}
                </div>
              </SortableContext>
            </DndContext>
          </div>
        </>
      )}
    </div>
  );
}
