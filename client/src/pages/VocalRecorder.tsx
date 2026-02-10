import { useState, useRef, useEffect, useMemo } from "react";
import { useParams, Link, useSearch } from "wouter";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Video, ChevronLeft, ChevronRight, Check, Play, RotateCcw, Square, Loader2 } from "lucide-react";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { buildUrl } from "@shared/routes";
import { useToast } from "@/hooks/use-toast";
import { motion, AnimatePresence } from "framer-motion";

type Step = "intro" | "record" | "review" | "success";

// Get the best supported MIME type for recording (iOS/Safari compatibility)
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
  return 'video/webm';
};

export default function VocalRecorder() {
  const { token } = useParams<{ token: string }>();
  const searchString = useSearch();
  const memberToken = useMemo(() => {
    const params = new URLSearchParams(searchString);
    return params.get("m") || undefined;
  }, [searchString]);
  const { toast } = useToast();
  
  const [step, setStep] = useState<Step>("intro");
  const [currentPromptIndex, setCurrentPromptIndex] = useState(0);
  const [isRecording, setIsRecording] = useState(false);
  const [recordingTime, setRecordingTime] = useState(0);
  const [countdownValue, setCountdownValue] = useState<number | null>(null);
  const [videoBlob, setVideoBlob] = useState<Blob | null>(null);
  const [videoUrl, setVideoUrl] = useState<string | null>(null);
  const [contributorName, setContributorName] = useState("");
  const [contributorEmail, setContributorEmail] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [cameraReady, setCameraReady] = useState(false);
  
  const videoRef = useRef<HTMLVideoElement>(null);
  const previewVideoRef = useRef<HTMLVideoElement>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<NodeJS.Timeout | null>(null);

  const { data: projectData, isLoading, error } = useQuery({
    queryKey: ["/api/public/projects", token],
    queryFn: () => fetch(buildUrl("/api/public/projects/:token", { token: token! })).then(res => {
      if (!res.ok) throw new Error("Project not found");
      return res.json();
    }),
    enabled: !!token,
  });

  const project = projectData?.project;
  const prompts = project?.promptQuestions || [];

  // Browser compatibility check
  const [browserSupported, setBrowserSupported] = useState(true);
  const [browserWarning, setBrowserWarning] = useState<string | null>(null);
  
  useEffect(() => {
    // Check for MediaRecorder support
    if (typeof MediaRecorder === 'undefined') {
      setBrowserSupported(false);
      setBrowserWarning("Your browser doesn't support video recording. Please use Chrome, Safari, or Firefox.");
      return;
    }
    
    // Check for getUserMedia support
    if (!navigator.mediaDevices?.getUserMedia) {
      setBrowserSupported(false);
      setBrowserWarning("Your browser doesn't support camera access. Please use a modern browser.");
      return;
    }
    
    // Check supported formats
    const supportedFormat = getSupportedMimeType();
    if (!supportedFormat || supportedFormat === 'video/webm') {
      // video/webm is fallback, might have issues on some devices
      const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent);
      const isSafari = /^((?!chrome|android).)*safari/i.test(navigator.userAgent);
      if (isIOS && !isSafari) {
        setBrowserWarning("For best results on iPhone/iPad, please use Safari instead of this browser.");
      }
    }
  }, []);

  // Initialize camera when entering record step
  useEffect(() => {
    if (step === "record" && !streamRef.current) {
      initCamera();
    }
    return () => {
      if (step !== "record" && step !== "review" && streamRef.current) {
        streamRef.current.getTracks().forEach(track => track.stop());
        streamRef.current = null;
        setCameraReady(false);
      }
    };
  }, [step]);

  const initCamera = async () => {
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

  const startCountdown = () => {
    setCountdownValue(3);
    let count = 3;
    const interval = setInterval(() => {
      count--;
      if (count > 0) {
        setCountdownValue(count);
      } else {
        clearInterval(interval);
        setCountdownValue(null);
        startRecording();
      }
    }, 1000);
  };

  const startRecording = () => {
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
    
    chunksRef.current = [];
    const mimeType = getSupportedMimeType();
    const options: MediaRecorderOptions = {};
    if (MediaRecorder.isTypeSupported(mimeType)) {
      options.mimeType = mimeType;
    }
    
    let mediaRecorder: MediaRecorder;
    try {
      mediaRecorder = new MediaRecorder(streamRef.current, options);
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
      if (e.data.size > 0) {
        chunksRef.current.push(e.data);
      }
    };
    
    mediaRecorder.onerror = (event: Event) => {
      const error = (event as ErrorEvent).error || event;
      console.error("MediaRecorder error:", error);
      setIsRecording(false);
      if (timerRef.current) {
        clearInterval(timerRef.current);
        timerRef.current = null;
      }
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
      
      if (chunksRef.current.length === 0) {
        toast({
          title: "Recording failed",
          description: "No video data was captured. Please try again.",
          variant: "destructive"
        });
        return;
      }
      
      const recordedMimeType = mediaRecorder.mimeType || getSupportedMimeType();
      const blob = new Blob(chunksRef.current, { type: recordedMimeType });
      
      if (blob.size === 0) {
        toast({
          title: "Recording failed",
          description: "The recorded video is empty. Please try again.",
          variant: "destructive"
        });
        return;
      }
      
      setVideoBlob(blob);
      const url = URL.createObjectURL(blob);
      setVideoUrl(url);
      setStep("review");
    };
    
    mediaRecorder.start();
    setIsRecording(true);
    setRecordingTime(0);
    
    timerRef.current = setInterval(() => {
      setRecordingTime(prev => prev + 1);
    }, 1000);
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current && isRecording) {
      mediaRecorderRef.current.stop();
      setIsRecording(false);
      if (timerRef.current) {
        clearInterval(timerRef.current);
        timerRef.current = null;
      }
    }
  };

  const handleRedo = () => {
    setVideoBlob(null);
    setVideoUrl(null);
    setRecordingTime(0);
    setStep("record");
  };

  const submitMutation = useMutation({
    mutationFn: async (data: { contributorName: string; contributorEmail?: string; videoBlob: Blob; memberToken?: string }) => {
      // Use appropriate file extension based on MIME type
      const mimeType = data.videoBlob.type;
      const extension = mimeType.includes('mp4') ? 'mp4' : 'webm';
      const contentType = mimeType || `video/${extension}`;
      
      // Step 1: Request presigned URL for cloud upload
      const urlResponse = await fetch("/api/videos/request-upload-url", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          projectToken: token,
          name: `recording.${extension}`,
          size: data.videoBlob.size,
          contentType,
        }),
      });
      
      if (!urlResponse.ok) {
        throw new Error("Failed to get upload URL");
      }
      
      const { uploadURL, objectPath } = await urlResponse.json();
      
      // Step 2: Upload directly to cloud storage
      const uploadResponse = await fetch(uploadURL, {
        method: "PUT",
        body: data.videoBlob,
        headers: { "Content-Type": contentType },
      });
      
      if (!uploadResponse.ok) {
        throw new Error("Failed to upload video");
      }
      
      // Step 3: Submit metadata with cloud object path
      const response = await apiRequest("POST", buildUrl("/api/public/submissions/:token", { token: token! }), {
        contributorName: data.contributorName,
        contributorEmail: data.contributorEmail,
        videoPath: objectPath,
        videoUrl: objectPath,
        memberToken: data.memberToken,
      });
      
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/public/projects", token] });
      // Clean up camera
      if (streamRef.current) {
        streamRef.current.getTracks().forEach(track => track.stop());
        streamRef.current = null;
      }
      setStep("success");
      setIsSaving(false);
    },
    onError: (error: Error) => {
      console.error("Submission error:", error);
      toast({ 
        title: "Submission failed", 
        description: error.message || "Please try again",
        variant: "destructive" 
      });
      setIsSaving(false);
    },
  });

  const handleSave = () => {
    if (!contributorName.trim()) {
      toast({
        title: "Name required",
        description: "Please enter your name",
        variant: "destructive"
      });
      return;
    }
    if (!videoBlob) return;
    
    setIsSaving(true);
    submitMutation.mutate({
      contributorName: contributorName.trim(),
      contributorEmail: contributorEmail.trim() || undefined,
      videoBlob,
      memberToken,
    });
  };

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins.toString().padStart(2, "0")}:${secs.toString().padStart(2, "0")}`;
  };

  const getCurrentPromptText = () => {
    if (prompts.length === 0) {
      return `Say something special for ${project?.recipientFullName || "the recipient"}!`;
    }
    return prompts[currentPromptIndex]?.question || prompts[currentPromptIndex] || "";
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-gradient-to-b from-[#0077B6] to-[#023E8A] flex items-center justify-center">
        <div className="w-8 h-8 border-2 border-white border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (error || !projectData) {
    return (
      <div className="min-h-screen bg-gradient-to-b from-[#0077B6] to-[#023E8A] flex items-center justify-center p-4">
        <div className="text-center text-white">
          <h2 className="text-xl font-semibold mb-2">Project Not Found</h2>
          <p className="opacity-80">This project link may be invalid or expired.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-b from-[#0077B6] to-[#023E8A]">
      <AnimatePresence mode="wait">
        {step === "intro" && (
          <motion.div
            key="intro"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="min-h-screen flex flex-col p-4"
          >
            {/* Back button */}
            <Link href={`/c/${token}`}>
              <button className="text-white/80 hover:text-white mb-4" data-testid="button-back">
                <ChevronLeft className="w-8 h-8" />
              </button>
            </Link>

            {/* Prompt section */}
            <div className="flex-1 flex flex-col">
              {/* Prompt header with navigation */}
              <div className="flex items-center gap-2 mb-4">
                <span className="text-white/80 text-sm">
                  {prompts.length > 1 ? "Prompts" : "Prompt"}
                </span>
                {prompts.length > 1 && (
                  <div className="flex items-center gap-1">
                    <button
                      onClick={() => setCurrentPromptIndex(prev => Math.max(0, prev - 1))}
                      disabled={currentPromptIndex === 0}
                      className="text-white/50 hover:text-white disabled:opacity-30"
                      data-testid="button-prev-prompt"
                    >
                      <ChevronLeft className="w-5 h-5" />
                    </button>
                    <button
                      onClick={() => setCurrentPromptIndex(prev => Math.min(prompts.length - 1, prev + 1))}
                      disabled={currentPromptIndex === prompts.length - 1}
                      className="text-white/50 hover:text-white disabled:opacity-30"
                      data-testid="button-next-prompt"
                    >
                      <ChevronRight className="w-5 h-5" />
                    </button>
                  </div>
                )}
              </div>

              {/* Prompt text */}
              <h1 className="text-2xl md:text-3xl font-bold text-white leading-tight mb-8">
                {getCurrentPromptText()}
              </h1>

              {/* Tips */}
              <div className="space-y-4 mb-auto">
                <p className="text-white/80 text-sm font-medium">Tips:</p>
                <div className="space-y-3">
                  <div className="flex items-start gap-3">
                    <div className="w-5 h-5 rounded-full bg-white/20 flex items-center justify-center flex-shrink-0 mt-0.5">
                      <Check className="w-3 h-3 text-white" />
                    </div>
                    <p className="text-white/90 text-sm">Pick a quiet and well-lit place</p>
                  </div>
                  <div className="flex items-start gap-3">
                    <div className="w-5 h-5 rounded-full bg-white/20 flex items-center justify-center flex-shrink-0 mt-0.5">
                      <Check className="w-3 h-3 text-white" />
                    </div>
                    <p className="text-white/90 text-sm">Relax & be yourself – it doesn't have to be perfect</p>
                  </div>
                  <div className="flex items-start gap-3">
                    <div className="w-5 h-5 rounded-full bg-white/20 flex items-center justify-center flex-shrink-0 mt-0.5">
                      <Check className="w-3 h-3 text-white" />
                    </div>
                    <p className="text-white/90 text-sm">You can redo your recording if you're not happy with it</p>
                  </div>
                </div>
              </div>

              {/* Browser warning */}
              {browserWarning && (
                <div className={`p-3 rounded-lg mb-4 ${browserSupported ? 'bg-yellow-500/20 border border-yellow-500/40' : 'bg-red-500/20 border border-red-500/40'}`}>
                  <p className="text-white text-sm text-center">{browserWarning}</p>
                </div>
              )}

              {/* Ready section */}
              <div className="mt-8 mb-4">
                <div className="flex items-center justify-center gap-2 mb-4">
                  <span className="text-white text-lg">Ready to respond?</span>
                </div>
                <Button
                  onClick={() => setStep("record")}
                  disabled={!browserSupported}
                  className="w-full h-14 bg-[#00B4D8] hover:bg-[#0096C7] text-white font-semibold rounded-full text-lg disabled:opacity-50 disabled:cursor-not-allowed"
                  data-testid="button-open-recorder"
                >
                  <Video className="w-5 h-5 mr-2" />
                  Open Video Recorder
                </Button>
                <p className="text-center text-white/60 text-sm mt-4">Need help?</p>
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
            className="min-h-screen bg-black relative"
          >
            {/* Camera view */}
            <video
              ref={videoRef}
              autoPlay
              playsInline
              muted
              className="absolute inset-0 w-full h-full object-cover"
              style={{ transform: "scaleX(-1)" }}
            />

            {/* Top overlay */}
            <div className="absolute top-0 left-0 right-0 p-4 bg-gradient-to-b from-black/60 to-transparent">
              {/* Header with back, timer, hide prompt */}
              <div className="flex items-center justify-between mb-4">
                <button
                  onClick={() => {
                    if (streamRef.current) {
                      streamRef.current.getTracks().forEach(track => track.stop());
                      streamRef.current = null;
                    }
                    setStep("intro");
                  }}
                  className="text-white"
                  data-testid="button-back-from-record"
                >
                  <ChevronLeft className="w-8 h-8" />
                </button>
                <span className={`text-white font-mono text-lg ${isRecording ? "text-red-500" : ""}`}>
                  {formatTime(recordingTime)}
                </span>
                <button className="text-white/60 text-sm" data-testid="button-hide-prompt">
                  Hide Prompt
                </button>
              </div>

              {/* Prompt text overlay */}
              <p className="text-white text-lg font-medium leading-snug">
                {getCurrentPromptText()}
              </p>
            </div>

            {/* Countdown overlay */}
            <AnimatePresence>
              {countdownValue !== null && (
                <motion.div
                  initial={{ scale: 0.5, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  exit={{ scale: 1.5, opacity: 0 }}
                  className="absolute inset-0 flex items-center justify-center"
                >
                  <div className="w-24 h-24 rounded-full border-4 border-white/30 flex items-center justify-center">
                    <span className="text-white text-5xl font-bold">{countdownValue}</span>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            {/* Bottom controls */}
            <div className="absolute bottom-0 left-0 right-0 p-6 bg-gradient-to-t from-black/60 to-transparent">
              {/* Recording info */}
              <div className="text-center mb-4">
                <p className="text-white/60 text-sm">30 seconds max</p>
              </div>

              {/* Record button */}
              <div className="flex items-center justify-center">
                {!isRecording ? (
                  <button
                    onClick={startCountdown}
                    disabled={!cameraReady || countdownValue !== null}
                    className="w-20 h-20 rounded-full bg-red-500 border-4 border-white flex items-center justify-center disabled:opacity-50"
                    data-testid="button-start-recording"
                  >
                    <div className="w-16 h-16 rounded-full bg-red-500" />
                  </button>
                ) : (
                  <button
                    onClick={stopRecording}
                    className="w-20 h-20 rounded-full bg-white/20 border-4 border-white flex items-center justify-center"
                    data-testid="button-stop-recording"
                  >
                    <Square className="w-8 h-8 text-red-500 fill-red-500" />
                  </button>
                )}
              </div>
            </div>
          </motion.div>
        )}

        {step === "review" && (
          <motion.div
            key="review"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="min-h-screen bg-gradient-to-b from-[#0077B6] to-[#023E8A] relative"
          >
            {/* Video preview */}
            <div className="relative">
              <video
                ref={previewVideoRef}
                className="w-full aspect-[9/16] max-h-[60vh] object-cover"
                controls
                playsInline
              >
                {videoUrl && <source src={videoUrl} type="video/mp4" />}
              </video>
              
              {/* Header badge */}
              <div className="absolute top-4 left-1/2 -translate-x-1/2">
                <span className="bg-purple-500 text-white px-4 py-2 rounded-full text-sm font-medium">
                  Here's your recording!
                </span>
              </div>
            </div>

            {/* Form and buttons */}
            <div className="p-4 space-y-4">
              {/* Name input */}
              <div>
                <label className="text-white/80 text-sm mb-1 block">Your Name *</label>
                <Input
                  value={contributorName}
                  onChange={(e) => setContributorName(e.target.value)}
                  placeholder="Enter your name"
                  className="bg-white/10 border-white/20 text-white placeholder:text-white/50"
                  data-testid="input-name"
                />
              </div>

              {/* Email input */}
              <div>
                <label className="text-white/80 text-sm mb-1 block">Email (optional)</label>
                <Input
                  type="email"
                  value={contributorEmail}
                  onChange={(e) => setContributorEmail(e.target.value)}
                  placeholder="Enter your email"
                  className="bg-white/10 border-white/20 text-white placeholder:text-white/50"
                  data-testid="input-email"
                />
              </div>

              {/* Action buttons */}
              <div className="flex gap-3 pt-2">
                <Button
                  variant="secondary"
                  onClick={handleRedo}
                  disabled={isSaving}
                  className="flex-1 h-12 bg-white/20 hover:bg-white/30 text-white rounded-full"
                  data-testid="button-redo"
                >
                  <RotateCcw className="w-4 h-4 mr-2" />
                  Redo
                </Button>
                <Button
                  onClick={handleSave}
                  disabled={isSaving || !contributorName.trim()}
                  className="flex-1 h-12 bg-[#00B4D8] hover:bg-[#0096C7] text-white rounded-full"
                  data-testid="button-save"
                >
                  {isSaving ? (
                    <>
                      <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                      Saving...
                    </>
                  ) : (
                    "Save"
                  )}
                </Button>
              </div>
            </div>
          </motion.div>
        )}

        {step === "success" && (
          <motion.div
            key="success"
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="min-h-screen bg-gradient-to-b from-[#0077B6] to-[#023E8A] flex items-center justify-center p-4"
          >
            <div className="text-center">
              <motion.div
                initial={{ scale: 0 }}
                animate={{ scale: 1 }}
                transition={{ type: "spring", delay: 0.2 }}
                className="w-20 h-20 rounded-full bg-green-500 flex items-center justify-center mx-auto mb-6"
              >
                <Check className="w-10 h-10 text-white" />
              </motion.div>
              <h2 className="text-2xl font-bold text-white mb-2">Video Submitted!</h2>
              <p className="text-white/80 mb-6">
                Thank you for your message for {project?.recipientFullName}.
              </p>
              <Link href={`/preview/${token}`}>
                <Button
                  variant="outline"
                  className="border-white/30 text-white hover:bg-white/10 rounded-full"
                  data-testid="button-view-project"
                >
                  View Project
                </Button>
              </Link>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
