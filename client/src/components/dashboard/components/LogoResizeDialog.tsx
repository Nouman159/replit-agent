import { useState, useRef, useEffect, useCallback } from "react";
import { Dialog, DialogContent, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Minus, Plus, Check } from "lucide-react";

interface LogoResizeDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  imageFile: File;
  onConfirm: (compositeDataUrl: string) => void;
  onSkip: () => void;
  backgroundColor?: string;
}

function hasTransparency(canvas: HTMLCanvasElement, ctx: CanvasRenderingContext2D): boolean {
  const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const data = imageData.data;
  let transparentPixels = 0;
  const totalPixels = data.length / 4;
  const sampleStep = Math.max(1, Math.floor(totalPixels / 10000));

  for (let i = 0; i < data.length; i += 4 * sampleStep) {
    if (data[i + 3] < 250) {
      transparentPixels++;
    }
  }

  const sampledPixels = Math.ceil(totalPixels / sampleStep);
  return (transparentPixels / sampledPixels) > 0.03;
}

export function detectImageTransparency(file: File): Promise<boolean> {
  return new Promise((resolve) => {
    if (!file.type.includes("png") && !file.type.includes("webp")) {
      resolve(false);
      return;
    }

    const reader = new FileReader();
    reader.onload = (e) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement("canvas");
        const size = Math.min(img.width, img.height, 200);
        const scaleVal = size / Math.max(img.width, img.height);
        canvas.width = Math.round(img.width * scaleVal);
        canvas.height = Math.round(img.height * scaleVal);
        const ctx = canvas.getContext("2d");
        if (!ctx) { resolve(false); return; }
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(hasTransparency(canvas, ctx));
      };
      img.onerror = () => resolve(false);
      img.src = e.target?.result as string;
    };
    reader.onerror = () => resolve(false);
    reader.readAsDataURL(file);
  });
}

const BG_COLORS = [
  "#1a1a2e",
  "#16213e",
  "#0f3460",
  "#2d132c",
  "#1b1b2f",
  "#232931",
  "#393e46",
  "#4a4e69",
  "#22223b",
  "#f2e9e4",
  "#ffffff",
  "#c9ada7",
];

export function LogoResizeDialog({
  open,
  onOpenChange,
  imageFile,
  onConfirm,
  onSkip,
  backgroundColor = "#1a1a2e",
}: LogoResizeDialogProps) {
  const [scale, setScale] = useState(60);
  const [bgColor, setBgColor] = useState(backgroundColor);
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const imageRef = useRef<HTMLImageElement | null>(null);

  useEffect(() => {
    if (!imageFile) return;
    const reader = new FileReader();
    reader.onload = (e) => {
      const url = e.target?.result as string;
      setImageUrl(url);
      const img = new Image();
      img.onload = () => {
        imageRef.current = img;
      };
      img.src = url;
    };
    reader.readAsDataURL(imageFile);
  }, [imageFile]);

  const drawPreview = useCallback(() => {
    const canvas = canvasRef.current;
    const img = imageRef.current;
    if (!canvas || !img) return;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const outputW = 720;
    const outputH = 1280;
    canvas.width = outputW;
    canvas.height = outputH;

    ctx.fillStyle = bgColor;
    ctx.fillRect(0, 0, outputW, outputH);

    const scaleFactor = scale / 100;
    const maxDim = Math.min(outputW, outputH) * 0.9;
    const imgAspect = img.width / img.height;
    let drawW: number, drawH: number;

    if (imgAspect > 1) {
      drawW = maxDim * scaleFactor;
      drawH = drawW / imgAspect;
    } else {
      drawH = maxDim * scaleFactor;
      drawW = drawH * imgAspect;
    }

    const x = (outputW - drawW) / 2;
    const y = (outputH - drawH) / 2;

    ctx.drawImage(img, x, y, drawW, drawH);
  }, [scale, bgColor]);

  useEffect(() => {
    if (imageRef.current) {
      drawPreview();
    }
  }, [drawPreview, imageUrl]);

  const handleConfirm = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    drawPreview();
    const dataUrl = canvas.toDataURL("image/png", 1.0);
    onConfirm(dataUrl);
    onOpenChange(false);
  };

  const handleSkip = () => {
    onSkip();
    onOpenChange(false);
  };

  const adjustScale = (delta: number) => {
    setScale((prev) => Math.max(10, Math.min(100, prev + delta)));
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-sm w-full p-4 gap-4 bg-background border-border">
        <DialogTitle className="text-base font-semibold text-foreground text-center">
          Resize Your Logo
        </DialogTitle>

        <p className="text-sm text-muted-foreground text-center -mt-2">
          This looks like a logo. Adjust the size so it fits nicely on the cover.
        </p>

        <div className="flex justify-center">
          <div className="relative w-48 rounded-xl overflow-hidden border border-border" style={{ aspectRatio: "9/16" }}>
            <canvas
              ref={canvasRef}
              className="w-full h-full"
              style={{ display: "block" }}
              data-testid="canvas-logo-preview"
            />
          </div>
        </div>

        <div className="space-y-3">
          <div className="flex items-center gap-3 justify-center">
            <Button
              size="icon"
              variant="outline"
              onClick={() => adjustScale(-10)}
              disabled={scale <= 10}
              data-testid="button-logo-smaller"
            >
              <Minus className="w-4 h-4" />
            </Button>
            <div className="flex-1 max-w-[180px]">
              <input
                type="range"
                min={10}
                max={100}
                value={scale}
                onChange={(e) => setScale(Number(e.target.value))}
                className="w-full accent-foreground h-2 rounded-full appearance-none cursor-pointer bg-muted"
                data-testid="slider-logo-size"
                aria-label="Logo size"
              />
            </div>
            <Button
              size="icon"
              variant="outline"
              onClick={() => adjustScale(10)}
              disabled={scale >= 100}
              data-testid="button-logo-larger"
            >
              <Plus className="w-4 h-4" />
            </Button>
            <span className="text-sm text-muted-foreground w-10 text-right tabular-nums" data-testid="text-scale-value">{scale}%</span>
          </div>

          <div className="space-y-1.5">
            <span className="text-xs text-muted-foreground">Background Color</span>
            <div className="flex gap-1.5 flex-wrap">
              {BG_COLORS.map((color) => (
                <button
                  key={color}
                  onClick={() => setBgColor(color)}
                  aria-label={`Background color ${color}`}
                  className={`w-7 h-7 rounded-md border-2 transition-all ${
                    bgColor === color ? "border-foreground scale-110" : "border-transparent"
                  }`}
                  style={{ backgroundColor: color }}
                  data-testid={`button-color-${color.replace("#", "")}`}
                />
              ))}
            </div>
          </div>
        </div>

        <DialogFooter className="flex-col gap-2 items-center sm:flex-col sm:items-center">
          <div className="flex gap-2">
            <Button variant="outline" onClick={() => onOpenChange(false)} data-testid="button-cancel-resize">
              Cancel
            </Button>
            <Button onClick={handleConfirm} data-testid="button-confirm-resize">
              <Check className="w-4 h-4 mr-1.5" />
              Use This
            </Button>
          </div>
          <button
            onClick={handleSkip}
            className="text-xs text-muted-foreground underline underline-offset-2"
            data-testid="button-skip-resize"
          >
            Use original image without resizing
          </button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
