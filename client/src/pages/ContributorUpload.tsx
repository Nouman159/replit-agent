import { useState, useRef, useCallback, useMemo, useEffect } from "react";
import { useParams, Link, useSearch } from "wouter";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useDropzone } from "react-dropzone";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { 
  Video, Upload, CheckCircle, AlertCircle, Play, Square, 
  RotateCcw, Heart, Camera, ChevronRight, Star, Sparkles, Quote, Users, Check, Clock, ChevronDown, Music, Gift, Film, Send, Lightbulb, Loader2
} from "lucide-react";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { buildUrl } from "@shared/routes";
import { useToast } from "@/hooks/use-toast";
import { motion, AnimatePresence } from "framer-motion";
import { VideoTrimmer } from "@/components/VideoTrimmer";
import { loadFaceMeshModel, extractFaceRegions, applyBeautyFilter, drawFaceDebug } from "@/lib/faceMesh";
import type { FaceLandmarksDetector } from '@tensorflow-models/face-landmarks-detection';

type Step = "intro" | "record" | "trim" | "details" | "success";

export default function ContributorUpload() {
  const { token } = useParams<{ token: string }>();
  const searchString = useSearch();
  const memberToken = useMemo(() => {
    const params = new URLSearchParams(searchString);
    return params.get("m") || undefined;
  }, [searchString]);
  const { toast } = useToast();
  const [step, setStep] = useState<Step>("intro");
  const [videoFile, setVideoFile] = useState<File | null>(null);
  const [videoPreview, setVideoPreview] = useState<string | null>(null);
  const [videoDuration, setVideoDuration] = useState<number>(0);
  const [trimStartMs, setTrimStartMs] = useState<number | null>(null);
  const [contributorName, setContributorName] = useState("");
  const [contributorEmail, setContributorEmail] = useState("");
  const [galleryAccessToken, setGalleryAccessToken] = useState<string | null>(null);
  const [isRecording, setIsRecording] = useState(false);
  const [recordingTime, setRecordingTime] = useState(0);
  const [selectedPromptIndex, setSelectedPromptIndex] = useState(0);
  const [countdownValue, setCountdownValue] = useState<number | "Go!" | null>(null);
  const [isCountingDown, setIsCountingDown] = useState(false);
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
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
    mutationFn: async (data: { contributorName: string; contributorEmail?: string; videoPath: string; videoUrl?: string; durationSeconds?: number; memberToken?: string; trimStartMs?: number; trimDurationMs?: number }) => {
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
    
    const mediaRecorder = new MediaRecorder(recordingStream, options);
    mediaRecorderRef.current = mediaRecorder;
    const chunks: Blob[] = [];
    
    mediaRecorder.ondataavailable = (e) => {
      if (e.data.size > 0) chunks.push(e.data);
    };
    
    mediaRecorder.onstop = () => {
      const actualMimeType = mediaRecorder.mimeType || mimeType;
      const blob = new Blob(chunks, { type: actualMimeType });
      const extension = actualMimeType.includes('mp4') ? 'mp4' : 'webm';
      setVideoFile(new File([blob], `recording.${extension}`, { type: actualMimeType }));
      const previewUrl = URL.createObjectURL(blob);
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
      
      if (streamRef.current) {
        streamRef.current.getTracks().forEach(track => track.stop());
        streamRef.current = null;
      }
      setCameraReady(false);
      if (timerRef.current) clearInterval(timerRef.current);
    };
    
    mediaRecorder.start(1000); // Request data every 1 second for better compatibility
    setIsRecording(true);
    setRecordingTime(0);
    timerRef.current = setInterval(() => {
      setRecordingTime(t => t + 1);
    }, 1000);
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current) {
      mediaRecorderRef.current.stop();
      setIsRecording(false);
      stopCanvasRendering();
      if (timerRef.current) clearInterval(timerRef.current);
    }
  };

  const [isUploading, setIsUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);

  const handleSubmit = async () => {
    if (!contributorName.trim() || !videoFile) return;
    
    setIsUploading(true);
    setUploadProgress(0);
    
    try {
      // First upload the video file
      const formData = new FormData();
      formData.append("video", videoFile);
      
      const uploadResponse = await fetch(`/api/public/upload/${token}`, {
        method: "POST",
        body: formData,
      });
      
      if (!uploadResponse.ok) {
        throw new Error("Failed to upload video");
      }
      
      const uploadResult = await uploadResponse.json();
      setUploadProgress(100);
      
      // Then submit the metadata
      submitMutation.mutate({
        contributorName: contributorName.trim(),
        contributorEmail: contributorEmail.trim() || undefined,
        videoPath: uploadResult.videoPath,
        videoUrl: uploadResult.videoUrl,
        durationSeconds: uploadResult.durationSeconds,
        memberToken,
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

  const { project, questions, submissionCount = 0, ownerName, contributors = [] } = projectData;
  
  // Get submitted contributors with their data (sorted by most recent first from API)
  type Contributor = { hasSubmitted: boolean; name: string; submittedAt?: string | null };
  const submittedContributors = contributors
    .filter((c: Contributor) => c.hasSubmitted)
    .map((c: Contributor) => ({ 
      firstName: c.name.split(" ")[0],
      submittedAt: c.submittedAt 
    }));
  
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
  
  // Generate FOMO message based on count
  // 0: "Be the first to record!"
  // 1-6: "Join Sarah [and others] who recorded [x day(s) ago, today]!"
  // 6+: "Don't be the only one missing!"
  const getFomoMessage = () => {
    if (submissionCount === 0) {
      return { type: "first", message: "Be the first to record!" };
    }
    
    if (submissionCount >= 7) {
      return { type: "urgency", message: "Don't be the only one missing!" };
    }
    
    // 1-6 submissions: "Join [Name] [and others] who recorded [time]!"
    const firstName = submittedContributors[0]?.firstName || "someone";
    const timeAgo = formatRelativeTime(submittedContributors[0]?.submittedAt);
    const othersCount = submissionCount - 1;
    
    let message = `Join ${firstName}`;
    if (othersCount > 0) {
      message += ` and ${othersCount} other${othersCount > 1 ? "s" : ""}`;
    }
    message += ` who recorded`;
    if (timeAgo) {
      message += ` ${timeAgo}`;
    }
    message += "!";
    
    return { type: "join", message };
  };
  
  const fomoData = getFomoMessage();
  
  // Get selected prompts from project.promptQuestions (JSONB array)
  const selectedPrompts: { id: string; question: string }[] = project.promptQuestions || [];
  const hasMultiplePrompts = selectedPrompts.length > 1;
  const currentPrompt = selectedPrompts[selectedPromptIndex]?.question || 
    project.message || 
    "Say happy birthday! Then share your favorite thing about them -OR- Your favorite memory with them";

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

  return (
    <div className="min-h-screen bg-background">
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
              {/* Hero Section */}
              <motion.div 
                className="text-center space-y-3 pt-2"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.1 }}
              >
                <div className="w-14 h-14 mx-auto rounded-full gold-bg flex items-center justify-center mb-3">
                  <Gift className="w-7 h-7 text-white" />
                </div>
                <h1 className="text-2xl font-bold text-foreground" data-testid="text-recipient-name">
                  For {project.recipientFullName}'s {project.occasionType}
                </h1>
                <p className="text-sm text-muted-foreground" data-testid="text-invited-due">
                  {formattedDeadline && `Due ${formattedDeadline}`}
                  {ownerName && formattedDeadline && " · "}
                  {ownerName && `Made by ${ownerName}`}
                </p>
                
                {/* Progress Bar (only show if expectedContributors is set) */}
                {project.expectedContributors && project.expectedContributors > 0 && (
                  <div className="space-y-1.5 pt-2">
                    <div className="flex justify-between items-center text-xs">
                      <span className="text-muted-foreground">Progress</span>
                      <span className="font-medium gold-accent" data-testid="text-progress-count">
                        {submissionCount}/{project.expectedContributors} clips
                      </span>
                    </div>
                    <div className="h-2 bg-muted/30 rounded-full overflow-hidden">
                      <div 
                        className="h-full bg-gradient-to-r from-amber-500 to-orange-500 rounded-full transition-all duration-500"
                        style={{ width: `${Math.min(100, (submissionCount / project.expectedContributors) * 100)}%` }}
                        data-testid="progress-bar-fill"
                      />
                    </div>
                  </div>
                )}
                
                {/* FOMO Message */}
                <div className="flex justify-center pt-2">
                  {fomoData.type === "first" ? (
                    <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-gradient-to-r from-amber-500/10 to-orange-500/10 border border-amber-500/20">
                      <Star className="w-4 h-4 gold-accent" />
                      <span className="text-sm font-medium gold-accent" data-testid="text-be-first">{fomoData.message}</span>
                    </div>
                  ) : fomoData.type === "urgency" ? (
                    <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-gradient-to-r from-red-500/10 to-orange-500/10 border border-red-500/20">
                      <Clock className="w-4 h-4 text-red-500" />
                      <span className="text-sm font-medium text-red-500" data-testid="text-urgency">{fomoData.message}</span>
                    </div>
                  ) : (
                    <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-muted/50 border border-border/50">
                      <Users className="w-4 h-4 gold-accent" />
                      <span className="text-sm text-muted-foreground" data-testid="text-fomo-message">
                        {fomoData.message}
                      </span>
                    </div>
                  )}
                </div>
              </motion.div>

              {/* Prompt Section */}
              <motion.div 
                className="bg-muted/40 rounded-xl p-4 border border-border/50"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.35 }}
              >
                <p className="text-xs uppercase tracking-wide text-muted-foreground mb-2 font-medium">
                  {hasMultiplePrompts ? "Choose prompt" : "Prompt"}
                </p>
                
                {hasMultiplePrompts ? (
                  <Select 
                    value={selectedPromptIndex.toString()} 
                    onValueChange={(val) => setSelectedPromptIndex(parseInt(val))}
                  >
                    <SelectTrigger className="w-full bg-background" data-testid="select-prompt">
                      <SelectValue placeholder="Select a prompt" />
                    </SelectTrigger>
                    <SelectContent>
                      {selectedPrompts.map((prompt, index) => (
                        <SelectItem key={prompt.id || index} value={index.toString()}>
                          {prompt.question}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                ) : (
                  <p className="text-foreground leading-relaxed text-xl font-semibold" data-testid="text-why-message">
                    {currentPrompt}
                  </p>
                )}
              </motion.div>

              {/* Face Tune Teaser */}
              <motion.div 
                className="flex justify-center"
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ delay: 0.4 }}
              >
                <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-gradient-to-r from-orange-500/20 to-amber-500/20 border border-orange-400/30">
                  <Sparkles className="w-4 h-4 text-orange-500" />
                  <span className="text-sm font-medium text-orange-600 dark:text-orange-400">Record now to unlock face tune filter</span>
                </div>
              </motion.div>

              {/* Action Buttons */}
              <motion.div 
                className="space-y-3 pt-1"
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.45 }}
              >
                <Button 
                  className="w-full h-14 text-base btn-primary-solid rounded-xl" 
                  size="lg"
                  onClick={() => setStep("record")}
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
                  >
                    <Upload className="mr-2 h-5 w-5" />
                    {isDragActive ? "Drop your video here!" : "Upload from device"}
                  </Button>
                </div>

                <Link href={`/vocal/${token}`}>
                  <Button 
                    variant="ghost" 
                    className="w-full h-10 text-sm text-muted-foreground hover:text-foreground rounded-xl" 
                    data-testid="button-vocal-video"
                  >
                    <Video className="mr-2 h-4 w-4" />
                    Try Simple Recorder
                  </Button>
                </Link>

                {/* 3-Step Visual Flow */}
                <div className="grid grid-cols-3 gap-2 text-center pt-2">
                  <div className="bg-muted/20 rounded-lg p-3 border border-border/30">
                    <div className="w-8 h-8 mx-auto rounded-full bg-muted/50 flex items-center justify-center mb-2">
                      <Camera className="w-4 h-4 gold-accent" />
                    </div>
                    <p className="text-xs font-medium text-foreground">1. Record</p>
                    <p className="text-xs text-muted-foreground">60 sec video</p>
                  </div>
                  <div className="bg-muted/20 rounded-lg p-3 border border-border/30">
                    <div className="w-8 h-8 mx-auto rounded-full bg-muted/50 flex items-center justify-center mb-2">
                      <Film className="w-4 h-4 gold-accent" />
                    </div>
                    <p className="text-xs font-medium text-foreground">2. We Edit</p>
                    <p className="text-xs text-muted-foreground">Compile all clips</p>
                  </div>
                  <div className="bg-muted/20 rounded-lg p-3 border border-border/30">
                    <div className="w-8 h-8 mx-auto rounded-full bg-muted/50 flex items-center justify-center mb-2">
                      <Send className="w-4 h-4 gold-accent" />
                    </div>
                    <p className="text-xs font-medium text-foreground">3. Delivered</p>
                    <p className="text-xs text-muted-foreground">They receive it</p>
                  </div>
                </div>
              </motion.div>

              {/* Personal Note from Organizer */}
              {project.message && project.message !== currentPrompt && (
                <motion.div 
                  className="bg-gradient-to-br from-amber-50 to-orange-50 dark:from-amber-950/20 dark:to-orange-950/20 rounded-xl p-4 border border-amber-200/50 dark:border-amber-800/30"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  transition={{ delay: 0.5 }}
                >
                  <div className="flex gap-3">
                    <Quote className="w-4 h-4 gold-accent flex-shrink-0 mt-0.5" />
                    <div>
                      <p className="text-sm text-foreground italic">"{project.message}"</p>
                      <p className="text-xs text-muted-foreground mt-1">— {ownerName || "The organizer"}</p>
                    </div>
                  </div>
                </motion.div>
              )}

              {/* Footer Note */}
              <motion.p 
                className="text-center text-xs text-muted-foreground"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ delay: 0.55 }}
              >
                Your video stays private until the gift is ready.
              </motion.p>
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
                
                {/* Timer display */}
                <div className="bg-black/60 px-4 py-1.5 rounded-full">
                  <span className="text-white font-medium text-sm">
                    {formatTime(recordingTime)}
                  </span>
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
              
              {/* Recording indicator */}
              {isRecording && (
                <div className="absolute top-20 left-1/2 -translate-x-1/2 z-10 flex items-center gap-2">
                  <span className="w-3 h-3 bg-red-500 rounded-full animate-pulse" />
                  <span className="text-white text-sm font-medium">REC</span>
                </div>
              )}
              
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
                  setStep("details");
                }}
                onCancel={() => {
                  setVideoFile(null);
                  setVideoPreview(null);
                  setStep("intro");
                }}
              />
            </motion.div>
          )}

          {step === "details" && (
            <motion.div
              key="details"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              className="space-y-6"
            >
              <div className="text-center">
                <div className="w-14 h-14 mx-auto mb-3 rounded-full bg-green-100 dark:bg-green-900/30 flex items-center justify-center">
                  <CheckCircle className="h-7 w-7 text-green-500" />
                </div>
                <h2 className="text-xl font-bold">Looking great!</h2>
                <p className="text-sm text-muted-foreground">Add your name to finish</p>
              </div>

              {videoPreview && !projectData?.useValentineTemplate && (
                <div className="bg-card rounded-xl border border-border overflow-hidden relative">
                  <video 
                    src={videoPreview} 
                    controls 
                    playsInline
                    className="w-full aspect-video"
                    data-testid="video-preview"
                  />
                  <p className="text-xs text-center text-muted-foreground py-2">
                    Tap to play your video
                  </p>
                </div>
              )}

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
                  <label className="text-sm font-medium mb-2 block text-muted-foreground">Email</label>
                  <Input
                    type="email"
                    placeholder="you@email.com"
                    value={contributorEmail}
                    onChange={(e) => setContributorEmail(e.target.value)}
                    className="h-12 text-base rounded-xl"
                    data-testid="input-contributor-email"
                  />
                </div>
              </div>

              <div className="flex gap-3">
                <Button 
                  className="flex-1 h-14 text-base btn-primary-solid rounded-xl" 
                  size="lg"
                  onClick={handleSubmit}
                  disabled={!contributorName.trim() || isUploading || submitMutation.isPending}
                  data-testid="button-submit"
                >
                  {isUploading ? (
                    "Uploading video..."
                  ) : submitMutation.isPending ? (
                    "Submitting..."
                  ) : (
                    <>
                      Submit Video
                      <ChevronRight className="ml-2 h-5 w-5" />
                    </>
                  )}
                </Button>
                <Button 
                  variant="outline" 
                  size="lg"
                  className="h-14 px-4 rounded-xl"
                  onClick={() => {
                    setVideoFile(null);
                    setVideoPreview(null);
                    setStep("intro");
                  }}
                >
                  <RotateCcw className="h-5 w-5" />
                </Button>
              </div>
            </motion.div>
          )}

          {step === "success" && (
            <motion.div
              key="success"
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              className="text-center py-8"
            >
              <motion.div 
                className="w-24 h-24 mx-auto mb-6 rounded-full gold-bg flex items-center justify-center"
                initial={{ scale: 0 }}
                animate={{ scale: 1 }}
                transition={{ type: "spring", delay: 0.2 }}
              >
                <Heart className="h-12 w-12 text-white" />
              </motion.div>
              
              <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.4 }}
              >
                <h2 className="text-2xl font-bold mb-2" data-testid="text-success">Thank you!</h2>
                <p className="text-muted-foreground mb-4">
                  Your video for {project.recipientFullName} has been submitted.
                </p>
                <Link href={memberToken ? `/preview/${token}?m=${memberToken}` : galleryAccessToken ? `/preview/${token}?s=${galleryAccessToken}` : `/preview/${token}`}>
                  <Button 
                    variant="outline" 
                    className="mb-6 rounded-xl border-[#C9A36A] text-[#C9A36A] hover:bg-[#C9A36A]/10"
                    data-testid="button-view-project"
                  >
                    <Users className="w-4 h-4 mr-2" />
                    View Project
                  </Button>
                </Link>
              </motion.div>

              {/* Contributors List */}
              {projectData?.contributors && projectData.contributors.length > 0 && (
                <motion.div 
                  className="bg-card rounded-xl p-5 mb-6 border border-border/50 text-left"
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

              <motion.div 
                className="bg-muted/30 rounded-xl p-6 text-sm text-muted-foreground border border-border/50"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.6 }}
              >
                <Sparkles className="w-6 h-6 mx-auto mb-3 gold-accent" />
                <p className="leading-relaxed">
                  Your heartfelt message will be part of a beautiful video gift that {project.recipientFullName} will treasure forever.
                </p>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>
      </main>
    </div>
  );
}
