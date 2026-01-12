import { useState, useRef, useCallback, useMemo, useEffect } from "react";
import { useParams, Link, useSearch } from "wouter";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useDropzone } from "react-dropzone";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { 
  Video, Upload, CheckCircle, AlertCircle, Play, Square, 
  RotateCcw, Heart, Camera, ChevronRight, Star, Sparkles, Quote, Users, Check, Clock, ChevronDown, Music
} from "lucide-react";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { buildUrl } from "@shared/routes";
import { useToast } from "@/hooks/use-toast";
import { motion, AnimatePresence } from "framer-motion";
import { VideoTrimmer } from "@/components/VideoTrimmer";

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
  const [isRecording, setIsRecording] = useState(false);
  const [recordingTime, setRecordingTime] = useState(0);
  const [selectedPromptIndex, setSelectedPromptIndex] = useState(0);
  const [countdownValue, setCountdownValue] = useState<number | "Go!" | null>(null);
  const [isCountingDown, setIsCountingDown] = useState(false);
  const videoRef = useRef<HTMLVideoElement>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const timerRef = useRef<NodeJS.Timeout | null>(null);
  const [cameraReady, setCameraReady] = useState(false);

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
      return apiRequest("POST", buildUrl("/api/public/submissions/:token", { token: token! }), data);
    },
    onSuccess: () => {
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

  // Actually start the recording after countdown
  const actuallyStartRecording = () => {
    if (!streamRef.current) return;
    
    const mimeType = getSupportedMimeType();
    const options: MediaRecorderOptions = {};
    if (MediaRecorder.isTypeSupported(mimeType)) {
      options.mimeType = mimeType;
    }
    
    const mediaRecorder = new MediaRecorder(streamRef.current, options);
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

  const { project, questions, submissionCount = 0 } = projectData;
  
  // Get selected prompts from project.promptQuestions (JSONB array)
  const selectedPrompts: { id: string; question: string }[] = project.promptQuestions || [];
  const hasMultiplePrompts = selectedPrompts.length > 1;
  const currentPrompt = selectedPrompts[selectedPromptIndex]?.question || 
    project.message || 
    "Say happy birthday! Then share your favorite thing about them -OR- Your favorite memory with them";

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b border-border/50">
        <div className="container-width flex items-center justify-center h-14">
          <span className="text-lg font-semibold">103Legacy</span>
        </div>
      </header>

      <main className="container-width max-w-lg py-8">
        <AnimatePresence mode="wait">
          {step === "intro" && (
            <motion.div
              key="intro"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              className="space-y-8"
            >
              <motion.div 
                className="relative bg-gradient-to-br from-muted/50 to-muted/30 rounded-2xl p-6 border border-border/50"
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.3 }}
              >
                <div className="absolute -top-3 left-6">
                  <div className="w-6 h-6 rounded-full gold-bg flex items-center justify-center">
                    <Quote className="w-3 h-3 text-white" />
                  </div>
                </div>
                
                {hasMultiplePrompts ? (
                  <div className="pt-2 space-y-3">
                    <p className="text-sm text-muted-foreground">Choose a prompt to answer:</p>
                    <Select 
                      value={selectedPromptIndex.toString()} 
                      onValueChange={(val) => setSelectedPromptIndex(parseInt(val))}
                    >
                      <SelectTrigger className="w-full" data-testid="select-prompt">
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
                  </div>
                ) : (
                  <p className="text-foreground leading-relaxed italic pt-2" data-testid="text-why-message">
                    "{currentPrompt}"
                  </p>
                )}
              </motion.div>

              <motion.div
                className="text-center py-4"
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ delay: 0.35 }}
              >
                {submissionCount === 0 ? (
                  <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-gradient-to-r from-amber-500/10 to-orange-500/10 border border-amber-500/20">
                    <Star className="w-4 h-4 gold-accent" />
                    <span className="text-sm font-medium gold-accent" data-testid="text-be-first">Be #1 to record a message!</span>
                  </div>
                ) : (
                  <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-muted/50 border border-border/50">
                    <Video className="w-4 h-4 gold-accent" />
                    <span className="text-sm text-muted-foreground" data-testid="text-submission-count">
                      {submissionCount} {submissionCount === 1 ? "video" : "videos"} already submitted
                    </span>
                  </div>
                )}
              </motion.div>

              <motion.div 
                className="flex items-center justify-center gap-8 text-sm text-muted-foreground"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ delay: 0.4 }}
              >
                <div className="flex flex-col items-center gap-1">
                  <Video className="w-5 h-5 gold-accent" />
                  <span>15-60 sec</span>
                </div>
                <div className="flex flex-col items-center gap-1">
                  <Heart className="w-5 h-5 gold-accent" />
                  <span>Be yourself</span>
                </div>
                <div className="flex flex-col items-center gap-1">
                  <Sparkles className="w-5 h-5 gold-accent" />
                  <span>Make it special</span>
                </div>
              </motion.div>

              <motion.div 
                className="space-y-3"
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.5 }}
              >
                <Button 
                  className="w-full h-14 text-base btn-primary-solid rounded-xl" 
                  size="lg"
                  onClick={() => setStep("record")}
                  data-testid="button-start-recording"
                >
                  <Camera className="mr-2 h-5 w-5" />
                  Record My Video
                  <ChevronRight className="ml-2 h-5 w-5" />
                </Button>
                
                <div {...getRootProps()} className="cursor-pointer">
                  <input {...getInputProps()} data-testid="input-file-upload" />
                  <Button 
                    variant="outline" 
                    className="w-full h-14 text-base rounded-xl" 
                    size="lg"
                    type="button"
                  >
                    <Upload className="mr-2 h-5 w-5" />
                    {isDragActive ? "Drop your video here!" : "Upload from device"}
                  </Button>
                </div>
              </motion.div>

              <motion.p 
                className="text-center text-xs text-muted-foreground"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ delay: 0.6 }}
              >
                No app needed. Your video stays private until the gift is ready.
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
              {/* Full screen video */}
              <video 
                ref={videoRef} 
                autoPlay 
                muted 
                playsInline
                className="absolute inset-0 w-full h-full object-cover"
                style={{ transform: "scaleX(-1)" }}
              />
              
              {/* 9:16 Framing Guidelines */}
              {cameraReady && !isCountingDown && (
                <div className="absolute inset-0 z-[5] pointer-events-none flex items-center justify-center">
                  {/* Dimmed areas outside the frame */}
                  <div className="absolute inset-0 flex items-center justify-center">
                    {/* Left dim */}
                    <div className="absolute left-0 top-0 bottom-0 bg-black/40" style={{ width: 'calc((100% - min(56vh, 100vw - 2rem)) / 2)' }} />
                    {/* Right dim */}
                    <div className="absolute right-0 top-0 bottom-0 bg-black/40" style={{ width: 'calc((100% - min(56vh, 100vw - 2rem)) / 2)' }} />
                  </div>
                  
                  {/* 9:16 Frame with corner brackets */}
                  <div 
                    className="relative border-2 border-[#C9A36A]/60 rounded-lg"
                    style={{ 
                      width: 'min(56vh, calc(100vw - 2rem))',
                      height: 'min(100vh - 12rem, calc((100vw - 2rem) * 16 / 9))',
                      maxHeight: 'calc(100vh - 12rem)'
                    }}
                  >
                    {/* Corner brackets */}
                    <div className="absolute -top-0.5 -left-0.5 w-6 h-6 border-t-[3px] border-l-[3px] border-[#C9A36A] rounded-tl-lg" />
                    <div className="absolute -top-0.5 -right-0.5 w-6 h-6 border-t-[3px] border-r-[3px] border-[#C9A36A] rounded-tr-lg" />
                    <div className="absolute -bottom-0.5 -left-0.5 w-6 h-6 border-b-[3px] border-l-[3px] border-[#C9A36A] rounded-bl-lg" />
                    <div className="absolute -bottom-0.5 -right-0.5 w-6 h-6 border-b-[3px] border-r-[3px] border-[#C9A36A] rounded-br-lg" />
                    
                    {/* Guidance text at bottom of frame */}
                    <div className="absolute -bottom-8 left-0 right-0 text-center">
                      <p className="text-xs text-white/70 drop-shadow">
                        Stay within the gold frame
                      </p>
                    </div>
                  </div>
                </div>
              )}
              
              {/* Top overlay with back button, timer, and hide question */}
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
                
                <div className="w-10" /> {/* Spacer for alignment */}
              </div>
              
              {/* Prompt text - centered and large */}
              <div className="absolute inset-0 z-10 flex items-center justify-center px-6 pointer-events-none">
                <p className="text-white text-3xl md:text-4xl font-bold leading-tight text-center drop-shadow-lg max-w-md">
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
                  <label className="text-sm font-medium mb-2 block text-muted-foreground">Email (optional)</label>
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
                <p className="text-muted-foreground mb-6">
                  Your video for {project.recipientFullName} has been submitted.
                </p>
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
