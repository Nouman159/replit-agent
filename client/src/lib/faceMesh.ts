import * as tf from '@tensorflow/tfjs';
import * as faceLandmarksDetection from '@tensorflow-models/face-landmarks-detection';

let detector: faceLandmarksDetection.FaceLandmarksDetector | null = null;
let isLoading = false;

export async function loadFaceMeshModel(): Promise<faceLandmarksDetection.FaceLandmarksDetector | null> {
  if (detector) return detector;
  if (isLoading) {
    while (isLoading) {
      await new Promise(resolve => setTimeout(resolve, 100));
    }
    return detector;
  }
  
  isLoading = true;
  try {
    await tf.ready();
    
    const model = faceLandmarksDetection.SupportedModels.MediaPipeFaceMesh;
    detector = await faceLandmarksDetection.createDetector(model, {
      runtime: 'tfjs',
      refineLandmarks: false,
      maxFaces: 1,
    });
    
    console.log('Face mesh model loaded');
    return detector;
  } catch (error) {
    console.error('Failed to load face mesh model:', error);
    return null;
  } finally {
    isLoading = false;
  }
}

export function getFaceDetector(): faceLandmarksDetection.FaceLandmarksDetector | null {
  return detector;
}

const FACE_OVAL_INDICES = [
  10, 338, 297, 332, 284, 251, 389, 356, 454, 323, 361, 288,
  397, 365, 379, 378, 400, 377, 152, 148, 176, 149, 150, 136,
  172, 58, 132, 93, 234, 127, 162, 21, 54, 103, 67, 109
];

const LEFT_EYE_INDICES = [
  33, 7, 163, 144, 145, 153, 154, 155, 133, 173, 157, 158, 159, 160, 161, 246
];

const RIGHT_EYE_INDICES = [
  362, 382, 381, 380, 374, 373, 390, 249, 263, 466, 388, 387, 386, 385, 384, 398
];

const LIPS_INDICES = [
  61, 146, 91, 181, 84, 17, 314, 405, 321, 375, 291, 308, 324, 318, 402, 317,
  14, 87, 178, 88, 95, 185, 40, 39, 37, 0, 267, 269, 270, 409, 415, 310, 311,
  312, 13, 82, 81, 42, 183, 78
];

const LEFT_EYEBROW_INDICES = [70, 63, 105, 66, 107, 55, 65, 52, 53, 46];
const RIGHT_EYEBROW_INDICES = [300, 293, 334, 296, 336, 285, 295, 282, 283, 276];

export interface FaceRegions {
  faceOval: { x: number; y: number }[];
  leftEye: { x: number; y: number }[];
  rightEye: { x: number; y: number }[];
  lips: { x: number; y: number }[];
  leftEyebrow: { x: number; y: number }[];
  rightEyebrow: { x: number; y: number }[];
}

export function extractFaceRegions(
  keypoints: faceLandmarksDetection.Keypoint[]
): FaceRegions | null {
  if (!keypoints || keypoints.length < 468) return null;
  
  const getPoints = (indices: number[]) => 
    indices.map(i => ({ x: keypoints[i].x, y: keypoints[i].y }));
  
  return {
    faceOval: getPoints(FACE_OVAL_INDICES),
    leftEye: getPoints(LEFT_EYE_INDICES),
    rightEye: getPoints(RIGHT_EYE_INDICES),
    lips: getPoints(LIPS_INDICES),
    leftEyebrow: getPoints(LEFT_EYEBROW_INDICES),
    rightEyebrow: getPoints(RIGHT_EYEBROW_INDICES),
  };
}

export function drawFaceDebug(
  ctx: CanvasRenderingContext2D,
  regions: FaceRegions
): void {
  ctx.save();
  
  // Draw face oval outline
  ctx.strokeStyle = '#00ff00';
  ctx.lineWidth = 2;
  ctx.beginPath();
  if (regions.faceOval.length > 0) {
    ctx.moveTo(regions.faceOval[0].x, regions.faceOval[0].y);
    for (let i = 1; i < regions.faceOval.length; i++) {
      ctx.lineTo(regions.faceOval[i].x, regions.faceOval[i].y);
    }
    ctx.closePath();
  }
  ctx.stroke();
  
  // Draw eye regions
  ctx.strokeStyle = '#00ffff';
  const drawRegion = (points: { x: number; y: number }[]) => {
    if (points.length === 0) return;
    ctx.beginPath();
    ctx.moveTo(points[0].x, points[0].y);
    for (let i = 1; i < points.length; i++) {
      ctx.lineTo(points[i].x, points[i].y);
    }
    ctx.closePath();
    ctx.stroke();
  };
  
  drawRegion(regions.leftEye);
  drawRegion(regions.rightEye);
  
  // Draw lips
  ctx.strokeStyle = '#ff00ff';
  drawRegion(regions.lips);
  
  // Draw eyebrows
  ctx.strokeStyle = '#ffff00';
  drawRegion(regions.leftEyebrow);
  drawRegion(regions.rightEyebrow);
  
  ctx.restore();
}

export function applyBeautyFilter(
  ctx: CanvasRenderingContext2D,
  sourceCanvas: HTMLCanvasElement,
  regions: FaceRegions,
  intensity: number = 1,
  showDebug: boolean = false
): void {
  const { width, height } = sourceCanvas;
  
  // Subtle skin smoothing - blend tiny blur at very low opacity
  // This evens out skin texture without making face blurry
  ctx.save();
  
  // Create face mask path
  ctx.beginPath();
  if (regions.faceOval.length > 0) {
    ctx.moveTo(regions.faceOval[0].x, regions.faceOval[0].y);
    for (let i = 1; i < regions.faceOval.length; i++) {
      ctx.lineTo(regions.faceOval[i].x, regions.faceOval[i].y);
    }
    ctx.closePath();
  }
  
  // Cut out eyes, lips, and eyebrows - keep these sharp
  const cutOutRegion = (points: { x: number; y: number }[], expand: number = 5) => {
    if (points.length === 0) return;
    
    const centerX = points.reduce((sum, p) => sum + p.x, 0) / points.length;
    const centerY = points.reduce((sum, p) => sum + p.y, 0) / points.length;
    
    ctx.moveTo(
      points[0].x + (points[0].x - centerX) * (expand / 100),
      points[0].y + (points[0].y - centerY) * (expand / 100)
    );
    for (let i = points.length - 1; i >= 0; i--) {
      const p = points[i];
      ctx.lineTo(
        p.x + (p.x - centerX) * (expand / 100),
        p.y + (p.y - centerY) * (expand / 100)
      );
    }
    ctx.closePath();
  };
  
  cutOutRegion(regions.leftEye, 30);
  cutOutRegion(regions.rightEye, 30);
  cutOutRegion(regions.lips, 20);
  cutOutRegion(regions.leftEyebrow, 25);
  cutOutRegion(regions.rightEyebrow, 25);
  
  ctx.clip('evenodd');
  
  // Very subtle blur - just enough to smooth pores/texture, not blur features
  // Low opacity blend preserves sharpness while evening skin tone
  ctx.filter = 'blur(1.5px)';
  ctx.globalAlpha = 0.25;
  ctx.drawImage(sourceCanvas, 0, 0, width, height);
  
  ctx.restore();
  
  // Add subtle skin enhancement - slight warmth and glow
  ctx.save();
  ctx.filter = 'brightness(1.04) saturate(1.06) contrast(0.98)';
  ctx.globalAlpha = 0.12;
  ctx.drawImage(sourceCanvas, 0, 0, width, height);
  ctx.restore();
  
  // Draw debug overlay if enabled
  if (showDebug) {
    drawFaceDebug(ctx, regions);
  }
}
