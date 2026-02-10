import { useState, useRef, useCallback, useMemo, useEffect } from "react";
import { useParams, Link, useSearch } from "wouter";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useDropzone } from "react-dropzone";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { 
  Video, Upload, CheckCircle, AlertCircle, Play, Square, 
  RotateCcw, Heart, Camera, ChevronRight, ChevronLeft, Star, Sparkles, Quote, Users, Check, Clock, ChevronDown, Music, Gift, Film, Send, Lightbulb, Loader2, HelpCircle, X, Pause, Mail
} from "lucide-react";
import legacyLogo from "@assets/logo.png";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { buildUrl } from "@shared/routes";
import { useToast } from "@/hooks/use-toast";
import { motion, AnimatePresence } from "framer-motion";
import { VideoTrimmer } from "@/components/VideoTrimmer";
import { RecordingFrameOverlay } from "@/components/RecordingFrameOverlay";
import { loadFaceMeshModel, extractFaceRegions, applyBeautyFilter, drawFaceDebug } from "@/lib/faceMesh";
import { uploadWithProgress, formatFileSize, compressVideo, isCompressionSupported } from "@/lib/videoCompressor";
import { useVideoThumbnails, type ThumbnailItem } from "@/hooks/useVideoThumbnail";
import type { FaceLandmarksDetector } from '@tensorflow-models/face-landmarks-detection';

type Step = "intro" | "record" | "review" | "uploading" | "trim" | "details" | "success";

export default function ContributorUpload() {
  const { token } = useParams<{ token: string }>();
  const searchString = useSearch();
  const memberToken = useMemo(() => {
    const params = new URLSearchParams(searchString);
    return params.get("m") || undefined;
  }, [searchString]);
  const inviteToken = useMemo(() => {
    const params = new URLSearchParams(searchString);
    return params.get("inv") || "";
  }, [searchString]);
  const { toast } = useToast();
  const [step, setStep] = useState<Step>("intro");

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [step]);
  const [videoFile, setVideoFile] = useState<File | null>(null);
  const [videoPreview, setVideoPreview] = useState<string | null>(null);
  const [videoDuration, setVideoDuration] = useState<number>(0);
  const [trimStartMs, setTrimStartMs] = useState<number | null>(null);
  const [contributorName, setContributorName] = useState("");
  const [contributorEmail, setContributorEmail] = useState("");
  const [allowViewByOthers, setAllowViewByOthers] = useState(false);
  const [prefillApplied, setPrefillApplied] = useState(false);

  // Fetch invitee data by token to pre-fill form (only once on mount)
  useEffect(() => {
    if (inviteToken && !prefillApplied) {
      fetch(`/api/public/invitee/${inviteToken}`)
        .then(res => res.json())
        .then(data => {
          if (data.name) setContributorName(data.name);
          if (data.email) setContributorEmail(data.email);
          setPrefillApplied(true);
        })
        .catch(err => {
          console.error("Error fetching invitee:", err);
          setPrefillApplied(true);
        });
    }
  }, [inviteToken, prefillApplied]);
  const [galleryAccessToken, setGalleryAccessToken] = useState<string | null>(null);
  const [showFaqDialog, setShowFaqDialog] = useState(false);
  const [isReviewPlaying, setIsReviewPlaying] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [uploadStatusMessage, setUploadStatusMessage] = useState("Uploading your video...");
  const [uploadedVideoPath, setUploadedVideoPath] = useState<string | null>(null);
  const [backgroundUploadStarted, setBackgroundUploadStarted] = useState(false);
  const [backgroundUploadComplete, setBackgroundUploadComplete] = useState(false);
  const backgroundUploadRef = useRef<Promise<string | null> | null>(null);
  const uploadStartTimeRef = useRef<number>(0);
  const [estimatedTimeLeft, setEstimatedTimeLeft] = useState<string>("");
  
  // Reset video and upload state for re-recording
  const resetVideoState = useCallback(() => {
    setVideoFile(null);
    setVideoPreview(null);
    setUploadedVideoPath(null);
    setBackgroundUploadStarted(false);
    setBackgroundUploadComplete(false);
    backgroundUploadRef.current = null;
    uploadStartTimeRef.current = 0;
    setEstimatedTimeLeft("");
    setUploadProgress(0);
  }, []);
  const reviewVideoRef = useRef<HTMLVideoElement>(null);
  const [isRecording, setIsRecording] = useState(false);
  const [recordingTime, setRecordingTime] = useState(0);
  const [selectedPromptIndex, setSelectedPromptIndex] = useState(0);
  const [countdownValue, setCountdownValue] = useState<number | "Go!" | null>(null);
  const [isCountingDown, setIsCountingDown] = useState(false);
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const recordingRejectedRef = useRef(false);
  const streamRef = useRef<MediaStream | null>(null);
  const canvasStreamRef = useRef<MediaStream | null>(null);
  const animationFrameRef = useRef<number | null>(null);
  const timerRef = useRef<NodeJS.Timeout | null>(null);
  const [cameraReady, setCameraReady] = useState(false);
  const [beautyFilterEnabled, setBeautyFilterEnabled] = useState(false);
  const [isLoadingFaceModel, setIsLoadingFaceModel] = useState(false);
  const [faceModelLoaded, setFaceModelLoaded] = useState(false);
  const faceDetectorRef = useRef<FaceLandmarksDetector | null>(null);
  const tempCanvasRef = useRef<HTMLCanvasElement | null>(null);

  // Initialize camera when entering record step
  useEffect(() => {
    if (step === "record" && !streamRef.current) {
      const initCameraOnMount = async () => {
        try {
          const stream = await navigator.mediaDevices.getUserMedia({ 
            video: { facingMode: "user", width: { ideal: 1280 }, height: { ideal: 720 } }, 
            audio: true 
          });
          streamRef.current = stream;
          if (videoRef.current) {
            videoRef.current.srcObject = stream;
          }
          setCameraReady(true);
        } catch (err) {
          console.error("Failed to access camera:", err);
          toast({
            title: "Camera access denied",
            description: "Please allow camera access to record a video",
            variant: "destructive"
          });
        }
      };
      initCameraOnMount();
    }
    
    // Cleanup when leaving record step
    return () => {
      if (step !== "record" && streamRef.current) {
        streamRef.current.getTracks().forEach(track => track.stop());
        streamRef.current = null;
        setCameraReady(false);
      }
    };
  }, [step, toast]);

  const { data: projectData, isLoading, error } = useQuery({
    queryKey: ["/api/public/projects", token],
    queryFn: () => fetch(buildUrl("/api/public/projects/:token", { token: token! })).then(res => {
      if (!res.ok) throw new Error("Project not found");
      return res.json();
    }),
    enabled: !!token,
  });

  const submitMutation = useMutation({
    mutationFn: async (data: { contributorName: string; contributorEmail?: string; videoPath: string; videoUrl?: string; durationSeconds?: number; memberToken?: string; trimStartMs?: number; trimDurationMs?: number; allowViewByOthers?: boolean }) => {
      const response = await apiRequest("POST", buildUrl("/api/public/submissions/:token", { token: token! }), data);
      return response.json();
    },
    onSuccess: (data: { galleryAccessToken?: string }) => {
      // Store gallery access token for direct link contributors
      if (data?.galleryAccessToken) {
        setGalleryAccessToken(data.galleryAccessToken);
      }
      // Refetch project data to get updated contributors list
      queryClient.invalidateQueries({ queryKey: ["/api/public/projects", token] });
      setStep("success");
      setIsUploading(false);
    },
    onError: (error: Error) => {
      console.error("Submission error:", error);
      toast({ 
        title: "Submission failed", 
        description: error.message || "Please try again",
        variant: "destructive" 
      });
      setIsUploading(false);
    },
  });

  const onDrop = useCallback((acceptedFiles: File[]) => {
    const file = acceptedFiles[0];
    if (file) {
      if (file.size > 100 * 1024 * 1024) {
        toast({
          title: "File too large",
          description: "Please upload a video under 100MB. Try recording a shorter video or reducing quality.",
          variant: "destructive",
        });
        return;
      }
      setVideoFile(file);
      const previewUrl = URL.createObjectURL(file);
      setVideoPreview(previewUrl);
      
      const videoEl = document.createElement("video");
      videoEl.src = previewUrl;
      videoEl.onloadedmetadata = () => {
        setVideoDuration(videoEl.duration);
        if (projectData?.useValentineTemplate) {
          setStep("trim");
        } else {
          setStep("details");
        }
      };
      videoEl.onerror = () => {
        if (projectData?.useValentineTemplate) {
          setStep("trim");
        } else {
          setStep("details");
        }
      };
    }
  }, [projectData?.useValentineTemplate]);

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: { "video/*": [".mp4", ".mov", ".webm", ".avi"] },
    maxFiles: 1,
    maxSize: 100 * 1024 * 1024,
  });

  // Start countdown then begin recording
  const startCountdown = () => {
    if (!cameraReady || !streamRef.current) return;
    
    setIsCountingDown(true);
    setCountdownValue(3);
    
    const countdownInterval = setInterval(() => {
      setCountdownValue(prev => {
        if (prev === 3) return 2;
        if (prev === 2) return 1;
        if (prev === 1) {
          clearInterval(countdownInterval);
          // Show "Go!" briefly then start recording
          setTimeout(() => {
            setCountdownValue(null);
            setIsCountingDown(false);
            actuallyStartRecording();
          }, 600);
          return "Go!";
        }
        return null;
      });
    }, 1000);
  };

  // Get the best supported MIME type for recording
  const getSupportedMimeType = () => {
    const types = [
      'video/mp4',
      'video/webm;codecs=vp9',
      'video/webm;codecs=vp8',
      'video/webm',
    ];
    for (const type of types) {
      if (MediaRecorder.isTypeSupported(type)) {
        return type;
      }
    }
    return 'video/webm'; // fallback
  };

  // Load face mesh model when beauty filter is enabled
  useEffect(() => {
    if (beautyFilterEnabled && !faceModelLoaded && !isLoadingFaceModel) {
      setIsLoadingFaceModel(true);
      loadFaceMeshModel().then((detector) => {
        if (detector) {
          faceDetectorRef.current = detector;
          setFaceModelLoaded(true);
        }
        setIsLoadingFaceModel(false);
      });
    }
  }, [beautyFilterEnabled, faceModelLoaded, isLoadingFaceModel]);

  // Start canvas rendering for beauty filter
  const startCanvasRendering = useCallback(() => {
    if (!videoRef.current || !canvasRef.current || !streamRef.current) return;
    
    const video = videoRef.current;
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    
    // Create temp canvas for face mesh processing
    if (!tempCanvasRef.current) {
      tempCanvasRef.current = document.createElement('canvas');
    }
    const tempCanvas = tempCanvasRef.current;
    const tempCtx = tempCanvas.getContext('2d');
    
    const initializeCanvas = () => {
      const width = video.videoWidth || 1280;
      const height = video.videoHeight || 720;
      canvas.width = width;
      canvas.height = height;
      tempCanvas.width = width;
      tempCanvas.height = height;
      
      let cachedRegions: ReturnType<typeof extractFaceRegions> = null;
      let isDetecting = false;
      let lastDetectionTime = 0;
      
      // Async face detection that runs off the render loop
      const runFaceDetection = () => {
        if (isDetecting) return;
        if (!faceDetectorRef.current) {
          console.log('No face detector available');
          return;
        }
        if (!beautyFilterEnabled) return;
        
        const now = Date.now();
        if (now - lastDetectionTime < 100) return;
        
        console.log('Running face detection...');
        isDetecting = true;
        lastDetectionTime = now;
        
        // Fire-and-forget detection - updates cachedRegions when ready
        // Use flipHorizontal: true since our video preview is mirrored
        faceDetectorRef.current.estimateFaces(video, { flipHorizontal: true })
          .then((faces) => {
            // Log detection result (every ~2 seconds)
            if (Math.random() < 0.1) {
              console.log('Face detection result:', faces.length, 'faces found');
            }
            if (faces.length > 0 && faces[0].keypoints) {
              cachedRegions = extractFaceRegions(faces[0].keypoints);
              console.log('Face regions extracted, keypoints:', faces[0].keypoints.length);
            }
          })
          .catch((err) => {
            console.warn('Face detection error:', err);
          })
          .finally(() => {
            isDetecting = false;
          });
      };
      
      // Synchronous render frame - never blocks on detection
      const renderFrame = () => {
        if (!videoRef.current || !ctx || !tempCtx) return;
        
        // Schedule next frame immediately
        animationFrameRef.current = requestAnimationFrame(renderFrame);
        
        // Draw base video frame to main canvas
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
        
        // Apply simple beauty filter effect (no face detection needed)
        if (beautyFilterEnabled) {
          // Draw original to temp canvas
          tempCtx.clearRect(0, 0, tempCanvas.width, tempCanvas.height);
          tempCtx.drawImage(canvas, 0, 0);
          
          // Layer 1: Soft blur overlay for skin smoothing
          ctx.filter = 'blur(3px)';
          ctx.globalAlpha = 0.35;
          ctx.drawImage(tempCanvas, 0, 0);
          
          // Layer 2: Brightness/warmth boost
          ctx.filter = 'brightness(1.08) saturate(1.1) contrast(0.96)';
          ctx.globalAlpha = 0.2;
          ctx.drawImage(tempCanvas, 0, 0);
          
          // Reset
          ctx.filter = 'none';
          ctx.globalAlpha = 1;
        }
      };
      
      renderFrame();
      
      // Create canvas stream and combine with cloned audio track
      const canvasStream = canvas.captureStream(30);
      const audioTracks = streamRef.current?.getAudioTracks();
      if (audioTracks && audioTracks.length > 0) {
        const clonedAudioTrack = audioTracks[0].clone();
        canvasStream.addTrack(clonedAudioTrack);
      }
      canvasStreamRef.current = canvasStream;
    };
    
    // Wait for video metadata if not ready
    if (video.videoWidth > 0 && video.videoHeight > 0) {
      initializeCanvas();
    } else {
      video.addEventListener('loadedmetadata', initializeCanvas, { once: true });
    }
  }, [beautyFilterEnabled]);

  // Stop canvas rendering
  const stopCanvasRendering = useCallback(() => {
    if (animationFrameRef.current) {
      cancelAnimationFrame(animationFrameRef.current);
      animationFrameRef.current = null;
    }
    if (canvasStreamRef.current) {
      canvasStreamRef.current.getTracks().forEach(track => track.stop());
      canvasStreamRef.current = null;
    }
  }, []);

  // Start/stop canvas rendering when beauty filter is toggled (for live preview)
  useEffect(() => {
    console.log('Canvas effect check:', { beautyFilterEnabled, faceModelLoaded, step, cameraReady, isRecording });
    if (beautyFilterEnabled && faceModelLoaded && step === "record" && cameraReady && !isRecording) {
      console.log('Starting canvas rendering for beauty filter preview');
      startCanvasRendering();
    } else if (!beautyFilterEnabled && !isRecording) {
      stopCanvasRendering();
    }
  }, [beautyFilterEnabled, faceModelLoaded, step, cameraReady, isRecording, startCanvasRendering, stopCanvasRendering]);

  // Actually start the recording after countdown
  const actuallyStartRecording = () => {
    if (!streamRef.current) return;
    
    // Verify all tracks are still active before starting
    const tracks = streamRef.current.getTracks();
    const inactiveTracks = tracks.filter(t => !t.enabled || t.readyState !== 'live');
    if (inactiveTracks.length > 0) {
      toast({
        title: "Camera connection lost",
        description: "Please refresh the page and try again",
        variant: "destructive"
      });
      return;
    }
    
    // Start canvas rendering for filtered video
    if (beautyFilterEnabled && canvasRef.current) {
      startCanvasRendering();
    }
    
    const mimeType = getSupportedMimeType();
    const options: MediaRecorderOptions = {};
    if (MediaRecorder.isTypeSupported(mimeType)) {
      options.mimeType = mimeType;
    }
    
    // Use canvas stream if beauty filter is enabled, otherwise use direct stream
    const recordingStream = (beautyFilterEnabled && canvasStreamRef.current) 
      ? canvasStreamRef.current 
      : streamRef.current;
    
    let mediaRecorder: MediaRecorder;
    try {
      mediaRecorder = new MediaRecorder(recordingStream, options);
    } catch (err) {
      console.error("MediaRecorder initialization failed:", err);
      toast({
        title: "Recording not supported",
        description: "Your browser may not support video recording. Try using Chrome or Safari.",
        variant: "destructive"
      });
      return;
    }
    
    mediaRecorderRef.current = mediaRecorder;
    const chunks: Blob[] = [];
    
    // Monitor stream tracks for unexpected stops
    const handleTrackEnded = () => {
      console.error("Track ended unexpectedly during recording");
      if (isRecording && mediaRecorderRef.current?.state === 'recording') {
        toast({
          title: "Recording interrupted",
          description: "Your camera or microphone was disconnected. The recording has been saved.",
          variant: "destructive"
        });
        stopRecording();
      }
    };
    tracks.forEach(track => {
      track.addEventListener('ended', handleTrackEnded);
    });
    
    mediaRecorder.ondataavailable = (e) => {
      if (e.data.size > 0) chunks.push(e.data);
    };
    
    mediaRecorder.onerror = (event: Event) => {
      const error = (event as ErrorEvent).error || event;
      console.error("MediaRecorder error:", error);
      setIsRecording(false);
      if (timerRef.current) clearInterval(timerRef.current);
      toast({
        title: "Recording failed",
        description: "An error occurred during recording. Please try again.",
        variant: "destructive"
      });
    };
    
    mediaRecorder.onstop = () => {
      // Clean up track listeners
      tracks.forEach(track => {
        track.removeEventListener('ended', handleTrackEnded);
      });
      
      if (recordingRejectedRef.current) {
        recordingRejectedRef.current = false;
        if (streamRef.current) {
          streamRef.current.getTracks().forEach(track => track.stop());
          streamRef.current = null;
        }
        setCameraReady(false);
        setStep("record");
        return;
      }
      
      if (chunks.length === 0) {
        toast({
          title: "Recording failed",
          description: "No video data was captured. Please try again.",
          variant: "destructive"
        });
        return;
      }
      
      const actualMimeType = mediaRecorder.mimeType || mimeType;
      const blob = new Blob(chunks, { type: actualMimeType });
      
      if (blob.size === 0) {
        toast({
          title: "Recording failed",
          description: "The recorded video is empty. Please try again.",
          variant: "destructive"
        });
        return;
      }
      
      const extension = actualMimeType.includes('mp4') ? 'mp4' : 'webm';
      const previewUrl = URL.createObjectURL(blob);
      
      const videoEl = document.createElement("video");
      videoEl.src = previewUrl;
      videoEl.onloadedmetadata = () => {
        const duration = videoEl.duration;
        if (!isFinite(duration) || duration < 2) {
          URL.revokeObjectURL(previewUrl);
          toast({
            title: "Recording too short",
            description: "Please record for at least 2 seconds. Try again!",
            variant: "destructive"
          });
          setVideoFile(null);
          setVideoPreview(null);
          setStep("record");
          return;
        }
        videoEl.muted = true;
        videoEl.playsInline = true;
        const playPromise = videoEl.play();
        if (playPromise) {
          playPromise.then(() => {
            videoEl.pause();
            videoEl.currentTime = 0;
            setVideoFile(new File([blob], `recording.${extension}`, { type: actualMimeType }));
            setVideoPreview(previewUrl);
            setVideoDuration(duration);
            setStep("review");
          }).catch(() => {
            URL.revokeObjectURL(previewUrl);
            toast({
              title: "Recording failed",
              description: "The video couldn't be played back. Please try recording again.",
              variant: "destructive"
            });
            setVideoFile(null);
            setVideoPreview(null);
            setStep("record");
          });
        } else {
          setVideoFile(new File([blob], `recording.${extension}`, { type: actualMimeType }));
          setVideoPreview(previewUrl);
          setVideoDuration(duration);
          setStep("review");
        }
      };
      videoEl.onerror = () => {
        URL.revokeObjectURL(previewUrl);
        toast({
          title: "Recording failed",
          description: "The video couldn't be processed. Please try recording again.",
          variant: "destructive"
        });
        setVideoFile(null);
        setVideoPreview(null);
        setStep("record");
      };
      
      if (streamRef.current) {
        streamRef.current.getTracks().forEach(track => track.stop());
        streamRef.current = null;
      }
      setCameraReady(false);
      if (timerRef.current) clearInterval(timerRef.current);
    };
    
    recordingRejectedRef.current = false;
    mediaRecorder.start(1000); // Request data every 1 second for better compatibility
    setIsRecording(true);
    setRecordingTime(0);
    timerRef.current = setInterval(() => {
      setRecordingTime(t => t + 1);
    }, 1000);
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current) {
      if (recordingTime < 2) {
        recordingRejectedRef.current = true;
        toast({
          title: "Recording too short",
          description: "Please record for at least 2 seconds. Try again!",
          variant: "destructive"
        });
        mediaRecorderRef.current.stop();
        setIsRecording(false);
        stopCanvasRendering();
        if (timerRef.current) clearInterval(timerRef.current);
        return;
      }
      recordingRejectedRef.current = false;
      mediaRecorderRef.current.stop();
      setIsRecording(false);
      stopCanvasRendering();
      if (timerRef.current) clearInterval(timerRef.current);
    }
  };

  const [isUploading, setIsUploading] = useState(false);

  const updateTimeEstimate = useCallback((currentProgress: number) => {
    if (!uploadStartTimeRef.current || currentProgress <= 5) {
      setEstimatedTimeLeft("");
      return;
    }
    const elapsed = (Date.now() - uploadStartTimeRef.current) / 1000;
    const remaining = currentProgress < 100 
      ? (elapsed / currentProgress) * (100 - currentProgress) 
      : 0;
    
    if (remaining < 3) {
      setEstimatedTimeLeft("Almost done");
    } else if (remaining < 60) {
      setEstimatedTimeLeft(`About ${Math.ceil(remaining)} seconds left`);
    } else {
      const mins = Math.ceil(remaining / 60);
      setEstimatedTimeLeft(`About ${mins} minute${mins > 1 ? 's' : ''} left`);
    }
  }, []);

  const startBackgroundUpload = useCallback(async (file: File): Promise<string | null> => {
    try {
      uploadStartTimeRef.current = Date.now();
      setEstimatedTimeLeft("Estimating...");
      let fileToUpload: File | Blob = file;
      let uploadContentType = file.type || "video/mp4";
      let uploadFileName = file.name;

      const isAlreadyMP4 = file.type === "video/mp4" || file.name.toLowerCase().endsWith(".mp4");
      const compressionThreshold = isAlreadyMP4 ? 100 * 1024 * 1024 : 20 * 1024 * 1024;
      
      if (isCompressionSupported() && !isAlreadyMP4 && file.size > compressionThreshold) {
        setUploadStatusMessage("Optimizing video for faster upload...");
        setUploadProgress(2);
        
        try {
          const compressed = await compressVideo({
            file,
            maxWidth: 1280,
            maxHeight: 720,
            onProgress: (progress, stage) => {
              const pct = Math.round(progress * 0.3);
              setUploadProgress(pct);
              setUploadStatusMessage(stage);
              updateTimeEstimate(pct);
            },
          });

          fileToUpload = compressed.blob;
          uploadContentType = compressed.blob.type || "video/webm";
          uploadFileName = file.name.replace(/\.[^.]+$/, ".webm");

          const savedPct = Math.round((1 - compressed.compressedSize / compressed.originalSize) * 100);
          if (savedPct > 5) {
            setUploadStatusMessage(`Optimized! ${formatFileSize(compressed.compressedSize)} (saved ${savedPct}%)`);
          }
        } catch (compressErr) {
          console.warn("Client compression failed, uploading original:", compressErr);
          fileToUpload = file;
        }
      }

      setUploadStatusMessage(`Uploading video (${formatFileSize(fileToUpload.size)})...`);
      setUploadProgress(32);
      
      const urlResponse = await fetch("/api/videos/request-upload-url", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          projectToken: token,
          name: uploadFileName,
          size: fileToUpload.size,
          contentType: uploadContentType,
        }),
      });
      
      if (!urlResponse.ok) {
        throw new Error("Failed to get upload URL");
      }
      
      const { uploadURL, objectPath } = await urlResponse.json();
      setUploadProgress(35);
      
      await uploadWithProgress({
        url: uploadURL,
        file: fileToUpload,
        contentType: uploadContentType,
        onProgress: (loaded, total) => {
          const pct = 35 + Math.round((loaded / total) * 45);
          setUploadProgress(pct);
          setUploadStatusMessage(`Uploading... ${formatFileSize(loaded)} / ${formatFileSize(total)}`);
          updateTimeEstimate(pct);
        },
      });
      
      setUploadProgress(85);
      updateTimeEstimate(85);
      
      let finalPath = objectPath;
      setUploadStatusMessage("Processing video...");
      try {
        const transcodeResponse = await fetch("/api/videos/transcode", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            objectPath,
            projectToken: token,
          }),
        });
        
        if (transcodeResponse.ok) {
          const data = await transcodeResponse.json();
          finalPath = data.transcodedPath || objectPath;
        } else {
          console.warn("Processing failed, using uploaded video directly");
        }
      } catch (transcodeErr) {
        console.warn("Processing error, using uploaded video directly:", transcodeErr);
      }
      
      setUploadProgress(100);
      setUploadStatusMessage("Video ready!");
      setEstimatedTimeLeft("");
      setUploadedVideoPath(finalPath);
      setBackgroundUploadComplete(true);
      return finalPath;
    } catch (err) {
      console.error("Background upload error:", err);
      return null;
    }
  }, [token, updateTimeEstimate]);

  // Start background upload as soon as we have a video (review step for recordings, details step for file drops)
  useEffect(() => {
    if ((step === "review" || step === "details") && videoFile && !backgroundUploadStarted) {
      setBackgroundUploadStarted(true);
      setUploadProgress(10);
      backgroundUploadRef.current = startBackgroundUpload(videoFile);
    }
  }, [step, videoFile, backgroundUploadStarted, startBackgroundUpload]);

  // Upload video to cloud storage (called from Save button in review step)
  const uploadVideoToCloud = async () => {
    if (!videoFile) return;
    
    // If background upload is complete, skip to details immediately
    if (backgroundUploadComplete && uploadedVideoPath) {
      setStep("details");
      return;
    }
    
    // If background upload started but not complete, show progress and wait
    if (backgroundUploadStarted && backgroundUploadRef.current) {
      setStep("uploading");
      setUploadStatusMessage("Finishing upload...");
      
      try {
        const path = await backgroundUploadRef.current;
        if (path) {
          setUploadProgress(100);
          setUploadStatusMessage("Video ready!");
          setTimeout(() => setStep("details"), 500);
        } else {
          throw new Error("Upload failed");
        }
      } catch (err) {
        console.error("Upload error:", err);
        toast({ 
          title: "Upload failed", 
          description: "Please try again",
          variant: "destructive" 
        });
        setStep("review");
        setBackgroundUploadStarted(false);
      }
      return;
    }
    
    // Fallback: start fresh upload if background upload didn't start
    setStep("uploading");
    setUploadProgress(0);
    setUploadStatusMessage("Uploading your video...");
    
    try {
      const path = await startBackgroundUpload(videoFile);
      if (path) {
        setUploadProgress(100);
        setUploadStatusMessage("Video ready!");
        setTimeout(() => setStep("details"), 800);
      } else {
        throw new Error("Upload failed");
      }
    } catch (err) {
      console.error("Upload error:", err);
      toast({ 
        title: "Upload failed", 
        description: "Please try again",
        variant: "destructive" 
      });
      setStep("review");
    }
  };

  // Submit form data
  const handleSubmit = async () => {
    if (!contributorName.trim() || !videoFile) return;
    
    setIsUploading(true);
    
    try {
      let videoPath = uploadedVideoPath;
      
      if (!videoPath && backgroundUploadStarted && backgroundUploadRef.current) {
        setUploadStatusMessage("Finishing upload...");
        videoPath = await Promise.race([
          backgroundUploadRef.current,
          new Promise<null>((resolve) => setTimeout(() => resolve(null), 180000)),
        ]);
      }
      
      if (!videoPath) {
        setUploadProgress(0);
        setUploadStatusMessage("Uploading your video...");
        videoPath = await startBackgroundUpload(videoFile);
      }
      
      if (!videoPath) {
        throw new Error("Upload failed");
      }
      
      setUploadStatusMessage("Submitting...");
      submitMutation.mutate({
        contributorName: contributorName.trim(),
        contributorEmail: contributorEmail.trim() || undefined,
        videoPath: videoPath,
        videoUrl: videoPath,
        durationSeconds: Math.round(videoDuration) || recordingTime || 1,
        memberToken,
        allowViewByOthers,
        ...(projectData?.useValentineTemplate && trimStartMs !== null ? {
          trimStartMs,
          trimDurationMs: 1500,
        } : {}),
      });
    } catch (err) {
      console.error("Upload error:", err);
      toast({ 
        title: "Upload failed", 
        description: "Please try again",
        variant: "destructive" 
      });
      setIsUploading(false);
    }
  };

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  type RawContributor = { id: string; hasSubmitted: boolean; name: string; submittedAt?: string | null; thumbnailUrl?: string | null; videoUrl?: string | null };
  const rawContributors: RawContributor[] = (projectData as any)?.contributors || [];
  const submittedContributors = useMemo(() =>
    rawContributors
      .filter((c) => c.hasSubmitted)
      .map((c) => ({
        key: c.id,
        firstName: c.name.split(" ")[0],
        submittedAt: c.submittedAt,
        thumbnailUrl: c.thumbnailUrl || null,
        videoUrl: c.videoUrl || null,
      })),
    [rawContributors]
  );
  const thumbnailItems: ThumbnailItem[] = useMemo(() =>
    submittedContributors.map((c) => ({ key: c.key, thumbnailUrl: c.thumbnailUrl, videoUrl: c.videoUrl })),
    [submittedContributors]
  );
  const thumbnailMap = useVideoThumbnails(thumbnailItems);

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <motion.div 
          className="text-center"
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
        >
          <div className="w-16 h-16 mx-auto mb-4 rounded-full gold-bg flex items-center justify-center">
            <Sparkles className="w-8 h-8 text-white animate-pulse" />
          </div>
          <p className="text-muted-foreground">Loading something special...</p>
        </motion.div>
      </div>
    );
  }

  if (error || !projectData) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background p-4">
        <motion.div 
          className="max-w-md w-full bg-card rounded-xl border border-border p-8 text-center"
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
        >
          <div className="w-16 h-16 mx-auto mb-4 rounded-full bg-red-100 dark:bg-red-900/30 flex items-center justify-center">
            <AlertCircle className="h-8 w-8 text-red-500" />
          </div>
          <h2 className="text-xl font-bold mb-2">Link Not Found</h2>
          <p className="text-muted-foreground mb-6">This invitation link may be invalid or expired.</p>
          <Link href="/">
            <Button variant="outline">Go to Homepage</Button>
          </Link>
        </motion.div>
      </div>
    );
  }

  const { project, questions, submissionCount = 0, ownerName, contributors = [], organization } = projectData;
  
  // Format relative time (e.g., "today", "2 days ago")
  const formatRelativeTime = (dateStr: string | null | undefined) => {
    if (!dateStr) return null;
    const date = new Date(dateStr);
    const now = new Date();
    const diffMs = now.getTime() - date.getTime();
    const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));
    
    if (diffDays === 0) return "today";
    if (diffDays === 1) return "yesterday";
    return `${diffDays} days ago`;
  };
  
  // Get selected prompts from project.promptQuestions (JSONB array)
  const selectedPrompts: { id: string; question: string }[] = project.promptQuestions || [];
  const hasMultiplePrompts = selectedPrompts.length > 1;
  
  // Personalize prompt by replacing generic pronouns with recipient's name
  const personalizePrompt = (prompt: string) => {
    const name = project.recipientName || "them";
    return prompt
      .replace(/\bthem\b/gi, name)
      .replace(/\bthey have\b/gi, `${name} has`)
      .replace(/\bthey\b/gi, name)
      .replace(/\btheir\b/gi, `${name}'s`);
  };
  
  const rawPrompt = selectedPrompts[selectedPromptIndex]?.question || 
    project.message || 
    `Share your wishes with ${project.recipientFullName || "them"}`;
  const currentPrompt = personalizePrompt(rawPrompt);

  // Format deadline for display
  const formatDeadline = (dateStr: string | null) => {
    if (!dateStr) return null;
    const date = new Date(dateStr);
    return date.toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" });
  };

  const formattedDeadline = formatDeadline(project.deliveryDeadline);
  
  // Calculate countdown to deadline
  const getCountdown = (dateStr: string | null) => {
    if (!dateStr) return null;
    const deadline = new Date(dateStr);
    const now = new Date();
    const diffMs = deadline.getTime() - now.getTime();
    if (diffMs <= 0) return { expired: true, days: 0, hours: 0 };
    const days = Math.floor(diffMs / (1000 * 60 * 60 * 24));
    const hours = Math.floor((diffMs % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
    return { expired: false, days, hours };
  };
  
  const countdown = getCountdown(project.deliveryDeadline);

  // Compute background style based on organization settings
  const getBackgroundStyle = () => {
    if (!organization) return {};
    const bgColor = organization.backgroundColor || '#FFFFFF';
    if (organization.useGradientBackground) {
      // Create a subtle gradient from the background color to a slightly lighter version
      return {
        background: `linear-gradient(180deg, ${bgColor} 0%, ${bgColor}ee 50%, ${bgColor}dd 100%)`
      };
    }
    return { backgroundColor: bgColor };
  };

  // Get text color style
  const textColor = organization?.textColor || '#000000';
  const accentColor = organization?.primaryColor || '#0066FF';

  return (
    <div 
      className={`min-h-screen ${!organization ? 'bg-background' : ''}`}
      style={organization ? getBackgroundStyle() : undefined}
    >
      <main className="container-width max-w-md py-6 px-4">
        <AnimatePresence mode="wait">
          {step === "intro" && (
            <motion.div
              key="intro"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              className="space-y-5"
            >
              {/* Organization Branding Header */}
              {organization && (
                <motion.div
                  className="text-center pt-2"
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.05 }}
                >
                  <div className="flex justify-center mb-3">
                    {organization.logoUrl ? (
                      <img 
                        src={organization.logoUrl} 
                        alt={organization.name} 
                        className="w-10 h-10 rounded-lg object-cover"
                      />
                    ) : (
                      <div 
                        className="w-10 h-10 rounded-lg flex items-center justify-center"
                        style={{ 
                          background: `linear-gradient(135deg, ${organization.primaryColor}, ${organization.secondaryColor})` 
                        }}
                      >
                        <span className="text-white font-bold text-lg">
                          {organization.name.charAt(0)}
                        </span>
                      </div>
                    )}
                  </div>
                </motion.div>
              )}
              
              {/* Hero Section */}
              <motion.div 
                className="text-center space-y-3 pt-2"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.1 }}
              >
                <h1 
                  className="text-xl font-bold" 
                  style={organization ? { color: textColor } : undefined}
                  data-testid="text-recipient-name"
                >
                  For {project.recipientFullName}'s {project.occasionType}
                </h1>
                <p 
                  className="text-sm" 
                  style={organization ? { color: `${textColor}99` } : undefined}
                  data-testid="text-invited-due"
                >
                  {formattedDeadline && `Due ${formattedDeadline}`}
                  {ownerName && formattedDeadline && " · "}
                  {ownerName && `Made by ${ownerName}`}
                </p>
                
                {/* Progress Bar (only show if expectedContributors is set) */}
                {project.expectedContributors && project.expectedContributors > 0 && (
                  <div className="space-y-1.5 pt-2">
                    <div className="flex justify-between items-center text-xs">
                      <span style={organization ? { color: `${textColor}70` } : undefined}>Progress</span>
                      <span 
                        className="font-medium" 
                        style={organization ? { color: accentColor } : undefined}
                        data-testid="text-progress-count"
                      >
                        {submissionCount}/{project.expectedContributors} clips
                      </span>
                    </div>
                    <div 
                      className="h-2 rounded-full overflow-hidden"
                      style={organization ? { backgroundColor: `${textColor}15` } : undefined}
                    >
                      <div 
                        className="h-full rounded-full transition-all duration-500"
                        style={{ 
                          width: `${Math.min(100, (submissionCount / project.expectedContributors) * 100)}%`,
                          backgroundColor: organization ? accentColor : undefined
                        }}
                        data-testid="progress-bar-fill"
                      />
                    </div>
                  </div>
                )}
                
              </motion.div>

              {/* Prompt Section */}
              <motion.div 
                className="rounded-xl p-4 border"
                style={organization ? { 
                  backgroundColor: `${textColor}08`,
                  borderColor: `${textColor}15`
                } : undefined}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.35 }}
              >
                <div className="flex items-center justify-between mb-3">
                  <p 
                    className="text-sm uppercase tracking-wide font-medium"
                    style={organization ? { color: accentColor } : undefined}
                  >
                    {hasMultiplePrompts ? "Choose prompt" : "Prompt"}
                  </p>
                  {hasMultiplePrompts && (
                    <div className="flex items-center gap-1">
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8"
                        onClick={() => setSelectedPromptIndex((prev) => 
                          prev === 0 ? selectedPrompts.length - 1 : prev - 1
                        )}
                        data-testid="button-prev-prompt"
                      >
                        <ChevronLeft className="h-5 w-5" />
                      </Button>
                      <span className="text-xs text-muted-foreground min-w-[40px] text-center">
                        {selectedPromptIndex + 1}/{selectedPrompts.length}
                      </span>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8"
                        onClick={() => setSelectedPromptIndex((prev) => 
                          prev === selectedPrompts.length - 1 ? 0 : prev + 1
                        )}
                        data-testid="button-next-prompt"
                      >
                        <ChevronRight className="h-5 w-5" />
                      </Button>
                    </div>
                  )}
                </div>
                
                <p 
                  className="leading-relaxed text-2xl font-semibold" 
                  style={organization ? { color: textColor } : undefined}
                  data-testid="text-why-message"
                >
                  {currentPrompt}
                </p>
              </motion.div>

              {/* Contributor status strip */}
              <motion.div
                className="flex items-center justify-center gap-2 px-1 pt-1"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.4 }}
                data-testid="contributor-status-strip"
              >
                {submittedContributors.length === 0 ? (
                  <>
                    <div 
                      className="w-6 h-6 rounded-full flex items-center justify-center flex-shrink-0"
                      style={organization ? { backgroundColor: `${accentColor}20` } : { backgroundColor: 'rgba(201, 163, 106, 0.15)' }}
                    >
                      <Video 
                        className="w-3 h-3"
                        style={organization ? { color: accentColor } : { color: '#C9A36A' }}
                      />
                    </div>
                    <p className="text-xs" style={organization ? { color: `${textColor}80` } : { color: 'var(--muted-foreground)' }}>
                      Be the first to record a video!
                    </p>
                  </>
                ) : (
                  <>
                    <div className="flex -space-x-1.5 flex-shrink-0">
                      {submittedContributors.slice(0, 4).map((c: typeof submittedContributors[0], i: number) => {
                        const thumb = thumbnailMap.get(c.key) || null;
                        return (
                          <div
                            key={i}
                            className="w-6 h-6 rounded-full flex items-center justify-center text-[10px] font-semibold border-[1.5px] overflow-hidden"
                            style={{ 
                              zIndex: 4 - i,
                              backgroundColor: organization ? accentColor : '#C9A36A',
                              color: '#fff',
                              borderColor: organization ? (organization.backgroundColor || '#FFFFFF') : 'var(--background)'
                            }}
                            title={c.firstName}
                          >
                            {thumb ? (
                              <img src={thumb} alt={c.firstName} className="w-full h-full object-cover" />
                            ) : (
                              c.firstName?.charAt(0)?.toUpperCase() || '?'
                            )}
                          </div>
                        );
                      })}
                      {submittedContributors.length > 4 && (
                        <div
                          className="w-6 h-6 rounded-full flex items-center justify-center text-[10px] font-semibold border-[1.5px]"
                          style={{ 
                            zIndex: 0,
                            backgroundColor: organization ? `${textColor}15` : 'hsl(var(--muted))',
                            color: organization ? `${textColor}70` : 'hsl(var(--muted-foreground))',
                            borderColor: organization ? (organization.backgroundColor || '#FFFFFF') : 'var(--background)'
                          }}
                        >
                          +{submittedContributors.length - 4}
                        </div>
                      )}
                    </div>
                    <p className="text-xs" style={organization ? { color: `${textColor}90` } : { color: 'var(--muted-foreground)' }}>
                      {submittedContributors.length === 1 ? (
                        <><span className="font-medium">{submittedContributors[0].firstName}</span> has recorded</>
                      ) : submittedContributors.length === 2 ? (
                        <><span className="font-medium">{submittedContributors[0].firstName}</span> & <span className="font-medium">{submittedContributors[1].firstName}</span> have recorded</>
                      ) : (
                        <><span className="font-medium">{submittedContributors[0].firstName}</span> & {submittedContributors.length - 1} others have recorded</>
                      )}
                    </p>
                  </>
                )}
              </motion.div>

              {/* Spacer for fixed bottom buttons */}
              <div className="h-36" />
            </motion.div>
          )}

          {/* Fixed Bottom Action Buttons - only show in intro step */}
          {step === "intro" && (
            <motion.div 
              className="fixed bottom-0 left-0 right-0 z-40 backdrop-blur-sm border-t p-4 pb-6"
              style={organization ? {
                backgroundColor: `${organization.backgroundColor || '#FFFFFF'}ee`,
                borderColor: `${textColor}15`
              } : undefined}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.45 }}
            >
              <div className="max-w-md mx-auto space-y-3">
                {/* FAQ Link */}
                <button
                  onClick={() => setShowFaqDialog(true)}
                  className="w-full text-center text-sm underline underline-offset-2 flex items-center justify-center gap-1.5 py-2"
                  style={organization ? { color: `${textColor}80` } : undefined}
                  data-testid="button-faq"
                >
                  <HelpCircle className="w-4 h-4" />
                  FAQs: What is this for and why are we making this?
                </button>
                
                <Button 
                  className="w-full h-14 text-base rounded-xl" 
                  size="lg"
                  onClick={() => setStep("record")}
                  style={organization ? { 
                    backgroundColor: accentColor, 
                    color: '#FFFFFF',
                    borderColor: accentColor
                  } : undefined}
                  data-testid="button-start-recording"
                >
                  <Camera className="mr-2 h-5 w-5" />
                  Record My Message
                  <ChevronRight className="ml-2 h-5 w-5" />
                </Button>
                
                <div {...getRootProps()} className="cursor-pointer">
                  <input {...getInputProps()} data-testid="input-file-upload" />
                  <Button 
                    variant="outline" 
                    className="w-full h-12 text-base rounded-xl" 
                    size="lg"
                    type="button"
                    style={organization ? { 
                      borderColor: `${textColor}30`,
                      color: textColor
                    } : undefined}
                  >
                    <Upload className="mr-2 h-5 w-5" />
                    {isDragActive ? "Drop your video here!" : "Upload from device"}
                  </Button>
                </div>
              </div>
            </motion.div>
          )}

          {step === "record" && (
            <motion.div
              key="record"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 z-50 bg-black flex flex-col"
            >
              {/* Full screen video - hidden when beauty filter shows canvas */}
              <video 
                ref={videoRef} 
                autoPlay 
                muted 
                playsInline
                className={`absolute inset-0 w-full h-full object-cover ${beautyFilterEnabled && faceModelLoaded ? 'invisible' : ''}`}
                style={{ transform: "scaleX(-1)" }}
              />
              
              {/* Canvas for filtered preview and recording */}
              <canvas 
                ref={canvasRef} 
                className={`absolute inset-0 w-full h-full object-cover ${beautyFilterEnabled && faceModelLoaded ? '' : 'invisible'}`}
                style={{ transform: "scaleX(-1)" }}
              />
              
              {/* Recording frame overlay - transparent center with dark surround and corner brackets */}
              <RecordingFrameOverlay className="z-[5]" />
              
              {/* Top overlay with back button, timer, and beauty filter toggle */}
              <div className="relative z-10 flex items-center justify-between px-4 pt-4">
                <Button
                  variant="ghost"
                  size="icon"
                  className="text-white hover:bg-white/20"
                  onClick={() => {
                    if (streamRef.current) {
                      streamRef.current.getTracks().forEach(track => track.stop());
                      streamRef.current = null;
                    }
                    stopCanvasRendering();
                    setIsRecording(false);
                    setIsCountingDown(false);
                    setCountdownValue(null);
                    setCameraReady(false);
                    setStep("intro");
                  }}
                  data-testid="button-back"
                >
                  <ChevronDown className="w-6 h-6 rotate-90" />
                </Button>
                
                {/* Timer display with REC indicator */}
                <div className="flex flex-col items-center gap-1">
                  <div className="bg-black/60 px-4 py-1.5 rounded-full">
                    <span className="text-white font-medium text-sm">
                      {formatTime(recordingTime)}
                    </span>
                  </div>
                  {isRecording && (
                    <div className="flex items-center gap-1.5">
                      <span className="w-2.5 h-2.5 bg-red-500 rounded-full animate-pulse" />
                      <span className="text-white text-xs font-medium">REC</span>
                    </div>
                  )}
                </div>
                
                {/* Beauty filter toggle */}
                <div className="relative">
                  <Button
                    variant="ghost"
                    size="icon"
                    className={`text-white hover:bg-white/20 ${beautyFilterEnabled ? 'bg-pink-500/30 ring-2 ring-pink-400' : ''}`}
                    onClick={() => setBeautyFilterEnabled(!beautyFilterEnabled)}
                    disabled={isRecording || isLoadingFaceModel}
                    data-testid="button-beauty-filter"
                  >
                    {isLoadingFaceModel ? (
                      <Loader2 className="w-5 h-5 text-white animate-spin" />
                    ) : (
                      <Sparkles className={`w-5 h-5 ${beautyFilterEnabled ? 'text-pink-400' : 'text-white'}`} />
                    )}
                  </Button>
                  {beautyFilterEnabled && !isLoadingFaceModel && (
                    <span className="absolute -bottom-5 left-1/2 -translate-x-1/2 text-xs text-pink-400 whitespace-nowrap">
                      Beauty On
                    </span>
                  )}
                  {isLoadingFaceModel && (
                    <span className="absolute -bottom-5 left-1/2 -translate-x-1/2 text-xs text-white/70 whitespace-nowrap">
                      Loading...
                    </span>
                  )}
                </div>
              </div>
              
              {/* Prompt text - at top below timer */}
              <div className="relative z-10 flex justify-center px-6 pt-6 pointer-events-none">
                <p className="text-white text-2xl md:text-3xl font-bold leading-tight text-center drop-shadow-lg max-w-md">
                  {currentPrompt}
                </p>
              </div>
              
              {/* Countdown overlay */}
              <AnimatePresence>
                {isCountingDown && countdownValue && (
                  <motion.div
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    className="absolute inset-0 z-20 flex items-center justify-center bg-black/40"
                  >
                    <div className="relative flex items-center justify-center">
                      {/* Countdown ring animation */}
                      <svg className="w-32 h-32 -rotate-90" viewBox="0 0 100 100">
                        <circle
                          cx="50"
                          cy="50"
                          r="45"
                          fill="none"
                          stroke="rgba(255,255,255,0.2)"
                          strokeWidth="4"
                        />
                        <motion.circle
                          cx="50"
                          cy="50"
                          r="45"
                          fill="none"
                          stroke="#86efac"
                          strokeWidth="4"
                          strokeLinecap="round"
                          strokeDasharray={283}
                          initial={{ strokeDashoffset: 0 }}
                          animate={{ strokeDashoffset: 283 }}
                          transition={{ duration: 1, ease: "linear" }}
                          key={countdownValue}
                        />
                      </svg>
                      {/* Countdown number/text */}
                      <motion.span
                        key={countdownValue}
                        initial={{ scale: 0.5, opacity: 0 }}
                        animate={{ scale: 1, opacity: 1 }}
                        exit={{ scale: 1.5, opacity: 0 }}
                        className="absolute text-5xl font-bold text-white drop-shadow-lg"
                      >
                        {countdownValue}
                      </motion.span>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
              
              {/* Bottom controls */}
              <div className="relative z-10 mt-auto pb-8">
                {/* Info text */}
                <div className="flex items-center justify-center gap-2 text-white/80 text-sm mb-6">
                  <Clock className="w-4 h-4" />
                  <span>30 seconds max</span>
                  <span className="mx-1">•</span>
                  <span>Unlimited redos</span>
                </div>
                
                {/* Record button */}
                <div className="flex items-center justify-center">
                  {!isRecording && !isCountingDown ? (
                    <button
                      onClick={startCountdown}
                      disabled={!cameraReady}
                      className="w-20 h-20 rounded-full bg-white/20 border-4 border-white flex items-center justify-center transition-transform hover:scale-105 active:scale-95 disabled:opacity-50"
                      data-testid="button-start"
                    >
                      <div className="w-14 h-14 rounded-full bg-red-500" />
                    </button>
                  ) : isRecording ? (
                    <button
                      onClick={stopRecording}
                      className="w-20 h-20 rounded-full bg-white/20 border-4 border-white flex items-center justify-center transition-transform hover:scale-105 active:scale-95"
                      data-testid="button-stop"
                    >
                      <Square className="w-8 h-8 fill-white text-white" />
                    </button>
                  ) : (
                    <div className="w-20 h-20 rounded-full bg-white/10 border-4 border-white/50 flex items-center justify-center">
                      <div className="w-14 h-14 rounded-full bg-red-500/50" />
                    </div>
                  )}
                </div>
              </div>
              
              {/* Camera loading state */}
              {!cameraReady && !isCountingDown && (
                <div className="absolute inset-0 z-5 flex items-center justify-center bg-black">
                  <div className="text-center text-white">
                    <Camera className="w-16 h-16 mx-auto mb-4 opacity-50 animate-pulse" />
                    <p className="text-lg opacity-70">Loading camera...</p>
                  </div>
                </div>
              )}
            </motion.div>
          )}

          {step === "trim" && videoPreview && (
            <motion.div
              key="trim"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              className="space-y-4"
            >
              <div className="text-center mb-4">
                <div className="w-14 h-14 mx-auto mb-3 rounded-full bg-gradient-to-br from-pink-500 to-red-500 flex items-center justify-center">
                  <Music className="h-7 w-7 text-white" />
                </div>
                <h2 className="text-xl font-bold">Valentine's Template</h2>
                <p className="text-sm text-muted-foreground">Pick your best 1.5 seconds</p>
              </div>

              <VideoTrimmer
                videoUrl={videoPreview}
                videoDuration={videoDuration || 10}
                clipDuration={1500}
                onTrimConfirm={(startMs) => {
                  setTrimStartMs(startMs);
                  // Start upload after trim
                  uploadVideoToCloud();
                }}
                onCancel={() => {
                  resetVideoState();
                  setStep("intro");
                }}
              />
            </motion.div>
          )}

          {/* Review Step - Full screen video replay with redo/save */}
          {step === "review" && videoPreview && (
            <motion.div
              key="review"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 z-50 bg-black flex flex-col"
            >
              {/* Full screen video preview */}
              <video 
                ref={reviewVideoRef}
                src={videoPreview}
                playsInline
                loop
                className="absolute inset-0 w-full h-full object-contain"
                style={{ transform: 'scaleX(-1)' }}
                onClick={() => {
                  if (reviewVideoRef.current) {
                    if (isReviewPlaying) {
                      reviewVideoRef.current.pause();
                    } else {
                      reviewVideoRef.current.play();
                    }
                    setIsReviewPlaying(!isReviewPlaying);
                  }
                }}
                onEnded={() => setIsReviewPlaying(false)}
                data-testid="video-review"
              />
              
              {/* Play/Pause overlay */}
              {!isReviewPlaying && (
                <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                  <div className="w-20 h-20 rounded-full bg-white/20 backdrop-blur-sm flex items-center justify-center">
                    <Play className="w-10 h-10 text-white fill-white ml-1" />
                  </div>
                </div>
              )}
              
              {/* Top bar with close */}
              <div className="relative z-10 flex items-center justify-between px-4 pt-4">
                <Button
                  variant="ghost"
                  size="icon"
                  className="text-white hover:bg-white/20"
                  onClick={() => {
                    resetVideoState();
                    setStep("intro");
                  }}
                  data-testid="button-close-review"
                >
                  <X className="w-6 h-6" />
                </Button>
                <span className="text-white/80 text-sm">Tap video to play</span>
                <div className="w-10" /> {/* Spacer */}
              </div>
              
              {/* Bottom controls */}
              <div className="relative z-10 mt-auto pb-8 px-4">
                <div className="max-w-md mx-auto flex gap-3">
                  <Button
                    variant="outline"
                    size="lg"
                    className="flex-1 h-14 rounded-xl border-white/30 text-white hover:bg-white/20"
                    onClick={() => {
                      resetVideoState();
                      setStep("record");
                    }}
                    data-testid="button-redo-review"
                  >
                    <RotateCcw className="w-5 h-5 mr-2" />
                    Redo
                  </Button>
                  <Button
                    size="lg"
                    className="flex-1 h-14 rounded-xl bg-[#C9A36A] hover:bg-[#C9A36A]/90 text-white"
                    onClick={() => {
                      // Check if Valentine template - go to trim, otherwise start upload
                      if (projectData?.useValentineTemplate) {
                        setStep("trim");
                      } else {
                        uploadVideoToCloud();
                      }
                    }}
                    data-testid="button-save-review"
                  >
                    <Check className="w-5 h-5 mr-2" />
                    Save
                  </Button>
                </div>
              </div>
            </motion.div>
          )}

          {/* Uploading Step - DO NOT EXIT screen */}
          {step === "uploading" && (
            <motion.div
              key="uploading"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 z-50 bg-black flex flex-col items-center justify-center"
            >
              <div className="text-center px-6">
                {/* Circular progress */}
                <div className="relative w-32 h-32 mx-auto mb-8">
                  <svg className="w-full h-full -rotate-90" viewBox="0 0 100 100">
                    <circle
                      cx="50"
                      cy="50"
                      r="45"
                      fill="none"
                      stroke="rgba(255,255,255,0.1)"
                      strokeWidth="6"
                    />
                    <motion.circle
                      cx="50"
                      cy="50"
                      r="45"
                      fill="none"
                      stroke="#22c55e"
                      strokeWidth="6"
                      strokeLinecap="round"
                      strokeDasharray={283}
                      initial={{ strokeDashoffset: 283 }}
                      animate={{ strokeDashoffset: 283 - (283 * uploadProgress / 100) }}
                      transition={{ duration: 0.3 }}
                    />
                  </svg>
                  <div className="absolute inset-0 flex items-center justify-center">
                    {uploadProgress > 0 && uploadProgress < 100 ? (
                      <span className="text-2xl font-bold text-green-500">{Math.round(uploadProgress)}%</span>
                    ) : (
                      <Loader2 className="w-12 h-12 text-green-500 animate-spin" />
                    )}
                  </div>
                </div>
                
                <h2 className="text-2xl font-bold text-white mb-2">DO NOT EXIT</h2>
                <p className="text-white/70 text-sm">
                  {uploadStatusMessage}
                </p>
                {estimatedTimeLeft && (
                  <p className="text-white/50 text-xs mt-2" data-testid="text-upload-time-estimate">
                    {estimatedTimeLeft}
                  </p>
                )}
              </div>
            </motion.div>
          )}

          {step === "details" && (
            <motion.div
              key="details"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              className="space-y-5"
            >
              {/* Header with urgency messaging */}
              <div className="text-center">
                <div className="w-14 h-14 mx-auto mb-3 rounded-full bg-[#C9A36A] flex items-center justify-center">
                  <CheckCircle className="h-7 w-7 text-white" />
                </div>
                <h2 className="text-xl font-bold">Fill Out To Save</h2>
                <p className="text-sm text-red-500 font-medium mt-1">Videos may not save without this form completed</p>
              </div>

              {videoPreview && projectData?.useValentineTemplate && trimStartMs !== null && (
                <div className="bg-gradient-to-r from-pink-50 to-red-50 dark:from-pink-950/30 dark:to-red-950/30 rounded-xl border-2 border-pink-400/50 p-4">
                  <div className="flex items-center gap-3 mb-2">
                    <div className="w-10 h-10 rounded-full bg-gradient-to-br from-pink-500 to-red-500 flex items-center justify-center">
                      <Check className="w-5 h-5 text-white" />
                    </div>
                    <div>
                      <p className="font-medium text-pink-600 dark:text-pink-400">Clip Selected</p>
                      <p className="text-sm text-muted-foreground">
                        {(trimStartMs / 1000).toFixed(1)}s - {((trimStartMs + 1500) / 1000).toFixed(1)}s
                      </p>
                    </div>
                  </div>
                  <Button 
                    variant="outline" 
                    size="sm"
                    className="w-full mt-2"
                    onClick={() => setStep("trim")}
                  >
                    Change Selection
                  </Button>
                </div>
              )}

              <div className="space-y-4">
                <div>
                  <label className="text-sm font-medium mb-2 block">Your Name *</label>
                  <Input
                    placeholder="Enter your name"
                    value={contributorName}
                    onChange={(e) => setContributorName(e.target.value)}
                    className="h-12 text-base rounded-xl"
                    data-testid="input-contributor-name"
                  />
                </div>
                <div>
                  <label className="text-sm font-medium mb-2 block">Email Address</label>
                  <div className="relative">
                    <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-muted-foreground" />
                    <Input
                      type="email"
                      placeholder="you@example.com"
                      value={contributorEmail}
                      onChange={(e) => setContributorEmail(e.target.value)}
                      className="h-12 text-base rounded-xl pl-10"
                      data-testid="input-contributor-email"
                    />
                  </div>
                  <p className="text-xs text-muted-foreground mt-2 flex items-start gap-1.5">
                    <span className="text-[#C9A36A]">*</span>
                    Your email will not be used for marketing. We will only contact you if there is an issue with your submission.
                  </p>
                </div>
                <div className="flex items-center space-x-3 pt-2">
                  <Checkbox 
                    id="allowViewByOthers" 
                    checked={allowViewByOthers}
                    onCheckedChange={(checked) => setAllowViewByOthers(checked === true)}
                    data-testid="checkbox-allow-view"
                  />
                  <label 
                    htmlFor="allowViewByOthers" 
                    className="text-sm text-muted-foreground cursor-pointer leading-tight"
                  >
                    Let other contributors see my video
                  </label>
                </div>
              </div>

              <div className="flex flex-col gap-2">
                <Button 
                  className="flex-1 h-14 text-base btn-primary-solid rounded-xl" 
                  size="lg"
                  onClick={handleSubmit}
                  disabled={!contributorName.trim() || isUploading || submitMutation.isPending}
                  data-testid="button-submit"
                >
                  {isUploading ? (
                    <>
                      <Loader2 className="mr-2 h-5 w-5 animate-spin" />
                      Uploading video...
                    </>
                  ) : submitMutation.isPending ? (
                    <>
                      <Loader2 className="mr-2 h-5 w-5 animate-spin" />
                      Submitting...
                    </>
                  ) : (
                    <>
                      Submit Video
                      <ChevronRight className="ml-2 h-5 w-5" />
                    </>
                  )}
                </Button>
                {isUploading && estimatedTimeLeft && (
                  <p className="text-center text-xs text-muted-foreground" data-testid="text-submit-time-estimate">
                    {estimatedTimeLeft}
                  </p>
                )}
                {backgroundUploadStarted && !backgroundUploadComplete && !isUploading && !submitMutation.isPending && (
                  <div className="flex items-center justify-center gap-2 text-xs text-muted-foreground">
                    <Loader2 className="h-3 w-3 animate-spin" />
                    <span data-testid="text-background-upload-progress">Preparing video{estimatedTimeLeft ? ` \u00B7 ${estimatedTimeLeft}` : '...'}</span>
                  </div>
                )}
              </div>
            </motion.div>
          )}

          {step === "success" && (
            <motion.div
              key="success"
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              className="py-4"
            >
              {/* Project Card Header */}
              <motion.div 
                className="bg-gradient-to-br from-[#C9A36A]/20 to-[#C9A36A]/5 rounded-2xl p-6 mb-6 border border-[#C9A36A]/30"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.2 }}
              >
                <div className="text-center">
                  <motion.div 
                    className="w-16 h-16 mx-auto mb-4 rounded-full bg-[#C9A36A] flex items-center justify-center"
                    initial={{ scale: 0 }}
                    animate={{ scale: 1 }}
                    transition={{ type: "spring", delay: 0.3 }}
                  >
                    <Check className="h-8 w-8 text-white" />
                  </motion.div>
                  
                  <h2 className="text-xl font-bold text-[#0B0B0B] dark:text-foreground mb-1" data-testid="text-success">
                    Video Submitted!
                  </h2>
                  <p className="text-muted-foreground text-sm mb-4">
                    Your message for {project.recipientFullName} has been received
                  </p>
                  <Link href={memberToken ? `/view/${token}?m=${memberToken}` : galleryAccessToken ? `/view/${token}?s=${galleryAccessToken}` : `/view/${token}`}>
                    <Button 
                      className="bg-[#0B0B0B] hover:bg-[#0B0B0B]/90 text-white rounded-xl"
                      data-testid="button-view-submissions-preview"
                    >
                      <Play className="w-4 h-4 mr-2" />
                      View Submissions & Preview Video
                    </Button>
                  </Link>
                </div>
              </motion.div>

              {/* Contributors List */}
              {projectData?.contributors && projectData.contributors.length > 0 && (
                <motion.div 
                  className="bg-card rounded-xl p-5 mb-6 border border-border/50"
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.5 }}
                >
                  <div className="flex items-center gap-2 mb-4">
                    <Users className="w-5 h-5 gold-accent" />
                    <h3 className="font-semibold text-sm">Contributors</h3>
                  </div>
                  <ul className="space-y-2">
                    {projectData.contributors.map((contributor: { id: string; name: string; hasSubmitted: boolean; type: string }) => (
                      <li key={contributor.id} className="flex items-center justify-between text-sm">
                        <span className="text-foreground">{contributor.name}</span>
                        {contributor.hasSubmitted ? (
                          <span className="flex items-center gap-1 text-green-600 dark:text-green-400 text-xs">
                            <Check className="w-3 h-3" />
                            Submitted
                          </span>
                        ) : (
                          <span className="flex items-center gap-1 text-muted-foreground text-xs">
                            <Clock className="w-3 h-3" />
                            Pending
                          </span>
                        )}
                      </li>
                    ))}
                  </ul>
                </motion.div>
              )}

              {/* Thank you message */}
              <motion.div 
                className="bg-[#C9A36A]/5 rounded-xl p-5 text-center border border-[#C9A36A]/20"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.6 }}
              >
                <Sparkles className="w-6 h-6 mx-auto mb-3 text-[#C9A36A]" />
                <p className="text-sm text-muted-foreground leading-relaxed">
                  Your heartfelt message will be part of a beautiful video gift that {project.recipientFullName} will treasure forever.
                </p>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>
      </main>

      {/* FAQ Dialog */}
      <Dialog open={showFaqDialog} onOpenChange={setShowFaqDialog}>
        <DialogContent className="max-w-md mx-4">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <HelpCircle className="w-5 h-5 text-[#C9A36A]" />
              Frequently Asked Questions
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-5 pt-2">
            <div>
              <h3 className="font-semibold text-sm mb-2">Why are we making this?</h3>
              <p className="text-sm text-muted-foreground leading-relaxed">
                {project?.message || `We're creating a special video gift for ${project?.recipientFullName || 'someone special'}! This is a collaborative project where friends and family can share their heartfelt messages.`}
              </p>
            </div>
            <div>
              <h3 className="font-semibold text-sm mb-2">What happens after I record?</h3>
              <p className="text-sm text-muted-foreground leading-relaxed">
                All the videos submitted will be compiled and edited together to be sent to {project?.recipientFullName || 'the recipient'} as a {project?.occasionType || 'special occasion'} gift.
              </p>
            </div>
            <Button 
              className="w-full bg-[#C9A36A] hover:bg-[#C9A36A]/90 text-white"
              onClick={() => setShowFaqDialog(false)}
            >
              Got it!
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
