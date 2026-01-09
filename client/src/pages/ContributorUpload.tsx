import { useState, useRef, useCallback } from "react";
import { useParams, Link } from "wouter";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useDropzone } from "react-dropzone";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { 
  Video, Upload, CheckCircle, AlertCircle, Play, Square, 
  RotateCcw, Sparkles, Heart, Camera, Mic, ChevronRight,
  PartyPopper, Gift, Star
} from "lucide-react";
import { apiRequest } from "@/lib/queryClient";
import { buildUrl } from "@shared/routes";
import { motion, AnimatePresence } from "framer-motion";
import logoUrl from "@assets/logo.png";

type Step = "intro" | "record" | "details" | "success";

export default function ContributorUpload() {
  const { token } = useParams<{ token: string }>();
  const [step, setStep] = useState<Step>("intro");
  const [videoFile, setVideoFile] = useState<File | null>(null);
  const [videoPreview, setVideoPreview] = useState<string | null>(null);
  const [contributorName, setContributorName] = useState("");
  const [contributorEmail, setContributorEmail] = useState("");
  const [isRecording, setIsRecording] = useState(false);
  const [recordingTime, setRecordingTime] = useState(0);
  const videoRef = useRef<HTMLVideoElement>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const timerRef = useRef<NodeJS.Timeout | null>(null);

  const { data: projectData, isLoading, error } = useQuery({
    queryKey: ["/api/public/projects", token],
    queryFn: () => fetch(buildUrl("/api/public/projects/:token", { token: token! })).then(res => {
      if (!res.ok) throw new Error("Project not found");
      return res.json();
    }),
    enabled: !!token,
  });

  const submitMutation = useMutation({
    mutationFn: async (data: { contributorName: string; contributorEmail?: string; videoPath: string }) => {
      return apiRequest("POST", buildUrl("/api/public/submissions/:token", { token: token! }), data);
    },
    onSuccess: () => {
      setStep("success");
    },
  });

  const onDrop = useCallback((acceptedFiles: File[]) => {
    const file = acceptedFiles[0];
    if (file) {
      setVideoFile(file);
      setVideoPreview(URL.createObjectURL(file));
      setStep("details");
    }
  }, []);

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: { "video/*": [".mp4", ".mov", ".webm", ".avi"] },
    maxFiles: 1,
  });

  const startRecording = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ 
        video: { facingMode: "user", width: { ideal: 1280 }, height: { ideal: 720 } }, 
        audio: true 
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
      }
      const mediaRecorder = new MediaRecorder(stream);
      mediaRecorderRef.current = mediaRecorder;
      const chunks: Blob[] = [];
      
      mediaRecorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunks.push(e.data);
      };
      
      mediaRecorder.onstop = () => {
        const blob = new Blob(chunks, { type: "video/webm" });
        setVideoFile(new File([blob], "recording.webm", { type: "video/webm" }));
        setVideoPreview(URL.createObjectURL(blob));
        setStep("details");
        stream.getTracks().forEach(track => track.stop());
        if (timerRef.current) clearInterval(timerRef.current);
      };
      
      mediaRecorder.start();
      setIsRecording(true);
      setRecordingTime(0);
      timerRef.current = setInterval(() => {
        setRecordingTime(t => t + 1);
      }, 1000);
    } catch (err) {
      console.error("Failed to start recording:", err);
    }
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current) {
      mediaRecorderRef.current.stop();
      setIsRecording(false);
      if (timerRef.current) clearInterval(timerRef.current);
    }
  };

  const handleSubmit = () => {
    if (!contributorName.trim()) return;
    submitMutation.mutate({
      contributorName: contributorName.trim(),
      contributorEmail: contributorEmail.trim() || undefined,
      videoPath: videoFile?.name || "uploaded_video.mp4",
    });
  };

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center hero-gradient">
        <motion.div 
          className="text-center"
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
        >
          <div className="w-16 h-16 mx-auto mb-4 rounded-full bg-white/80 flex items-center justify-center">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
          </div>
          <p className="text-muted-foreground">Loading your invitation...</p>
        </motion.div>
      </div>
    );
  }

  if (error || !projectData) {
    return (
      <div className="min-h-screen flex items-center justify-center hero-gradient p-4">
        <motion.div 
          className="max-w-md w-full bg-white/95 dark:bg-zinc-900/95 backdrop-blur-xl rounded-2xl p-8 text-center shadow-2xl"
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
        >
          <div className="w-16 h-16 mx-auto mb-4 rounded-full bg-red-100 dark:bg-red-900/30 flex items-center justify-center">
            <AlertCircle className="h-8 w-8 text-red-500" />
          </div>
          <h2 className="text-xl font-bold mb-2">Oops! Link Not Found</h2>
          <p className="text-muted-foreground mb-6">This invitation link may be invalid or expired.</p>
          <Link href="/">
            <Button variant="outline">Go to Homepage</Button>
          </Link>
        </motion.div>
      </div>
    );
  }

  const { project, questions } = projectData;
  const promptText = questions?.[0]?.questionText || "Share a favorite memory or heartfelt message!";

  return (
    <div className="min-h-screen hero-gradient">
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div className="absolute -top-40 -right-40 w-80 h-80 bg-white/10 rounded-full blur-3xl animate-pulse" />
        <div className="absolute top-1/2 -left-20 w-60 h-60 bg-white/10 rounded-full blur-3xl animate-pulse" style={{ animationDelay: "1s" }} />
      </div>

      <header className="relative z-10 flex items-center justify-center px-6 py-4">
        <img src={logoUrl} alt="103Legacy" className="h-6 opacity-70" />
      </header>

      <div className="relative z-10 max-w-lg mx-auto px-4 pb-8">
        <AnimatePresence mode="wait">
          {step === "intro" && (
            <motion.div
              key="intro"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              className="space-y-6"
            >
              <div className="bg-white/95 dark:bg-zinc-900/95 backdrop-blur-xl rounded-2xl p-8 shadow-2xl text-center">
                <motion.div 
                  className="w-20 h-20 mx-auto mb-6 rounded-full bg-gradient-to-br from-pink-500 to-purple-600 flex items-center justify-center shadow-lg"
                  animate={{ scale: [1, 1.05, 1] }}
                  transition={{ repeat: Infinity, duration: 2 }}
                >
                  <Gift className="h-10 w-10 text-white" />
                </motion.div>
                
                <h1 className="text-2xl sm:text-3xl font-bold mb-2" data-testid="text-recipient-name">
                  You're invited to celebrate
                </h1>
                <p className="text-3xl sm:text-4xl font-bold text-legacy-blue mb-2">
                  {project.recipientFullName}
                </p>
                <p className="text-muted-foreground mb-6">
                  {project.occasionType} Video Gift
                </p>

                <div className="bg-muted/50 rounded-xl p-4 mb-6 text-left">
                  <p className="text-sm font-medium text-muted-foreground mb-1">Your prompt:</p>
                  <p className="text-foreground font-medium">{promptText}</p>
                </div>

                <div className="flex items-center justify-center gap-4 text-sm text-muted-foreground mb-6">
                  <div className="flex items-center gap-1">
                    <Video className="w-4 h-4" />
                    <span>1-2 min</span>
                  </div>
                  <div className="flex items-center gap-1">
                    <Heart className="w-4 h-4" />
                    <span>Be yourself!</span>
                  </div>
                </div>
              </div>

              <div className="space-y-3">
                <Button 
                  className="w-full h-14 text-lg btn-accent-gradient rounded-xl shadow-lg" 
                  size="lg"
                  onClick={() => setStep("record")}
                  data-testid="button-start-recording"
                >
                  <Camera className="mr-2 h-5 w-5" />
                  Record Video
                  <ChevronRight className="ml-2 h-5 w-5" />
                </Button>
                
                <div {...getRootProps()} className="cursor-pointer">
                  <input {...getInputProps()} data-testid="input-file-upload" />
                  <Button 
                    variant="outline" 
                    className="w-full h-14 text-lg bg-white/80 hover:bg-white rounded-xl border-2" 
                    size="lg"
                    type="button"
                  >
                    <Upload className="mr-2 h-5 w-5" />
                    {isDragActive ? "Drop your video here!" : "Upload from device"}
                  </Button>
                </div>
              </div>

              <p className="text-center text-xs text-muted-foreground">
                No app needed. Your video stays private until the gift is ready.
              </p>
            </motion.div>
          )}

          {step === "record" && (
            <motion.div
              key="record"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              className="space-y-4"
            >
              <div className="bg-white/95 dark:bg-zinc-900/95 backdrop-blur-xl rounded-2xl overflow-hidden shadow-2xl">
                <div className="p-4 border-b border-border/50">
                  <p className="text-sm text-muted-foreground text-center">{promptText}</p>
                </div>
                
                <div className="aspect-[9/16] sm:aspect-video bg-black relative">
                  <video 
                    ref={videoRef} 
                    autoPlay 
                    muted 
                    playsInline
                    className="w-full h-full object-cover mirror"
                    style={{ transform: "scaleX(-1)" }}
                  />
                  
                  {isRecording && (
                    <div className="absolute top-4 left-1/2 -translate-x-1/2 flex items-center gap-2 bg-red-500 text-white px-4 py-2 rounded-full text-sm font-medium shadow-lg">
                      <span className="w-2 h-2 bg-white rounded-full animate-pulse"></span>
                      REC {formatTime(recordingTime)}
                    </div>
                  )}
                  
                  {!isRecording && !streamRef.current && (
                    <div className="absolute inset-0 flex items-center justify-center bg-black/50">
                      <div className="text-center text-white">
                        <Camera className="w-12 h-12 mx-auto mb-2 opacity-50" />
                        <p className="text-sm opacity-70">Camera preview will appear here</p>
                      </div>
                    </div>
                  )}
                </div>

                <div className="p-4 flex items-center justify-center gap-4">
                  {!isRecording ? (
                    <Button 
                      size="lg"
                      className="h-16 w-16 rounded-full bg-red-500 hover:bg-red-600 shadow-lg"
                      onClick={startRecording}
                      data-testid="button-start"
                    >
                      <div className="w-6 h-6 rounded-full bg-white" />
                    </Button>
                  ) : (
                    <Button 
                      size="lg"
                      className="h-16 w-16 rounded-full bg-red-500 hover:bg-red-600 shadow-lg"
                      onClick={stopRecording}
                      data-testid="button-stop"
                    >
                      <Square className="w-6 h-6 fill-white text-white" />
                    </Button>
                  )}
                </div>
              </div>

              <Button 
                variant="ghost" 
                className="w-full text-muted-foreground"
                onClick={() => {
                  if (streamRef.current) {
                    streamRef.current.getTracks().forEach(track => track.stop());
                    streamRef.current = null;
                  }
                  setStep("intro");
                }}
              >
                Cancel
              </Button>
            </motion.div>
          )}

          {step === "details" && (
            <motion.div
              key="details"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              className="space-y-4"
            >
              <div className="bg-white/95 dark:bg-zinc-900/95 backdrop-blur-xl rounded-2xl overflow-hidden shadow-2xl">
                <div className="p-6 text-center border-b border-border/50">
                  <div className="w-12 h-12 mx-auto mb-3 rounded-full bg-green-100 dark:bg-green-900/30 flex items-center justify-center">
                    <CheckCircle className="h-6 w-6 text-green-500" />
                  </div>
                  <h2 className="text-xl font-bold">Looking great!</h2>
                  <p className="text-sm text-muted-foreground">Just add your name to finish</p>
                </div>

                {videoPreview && (
                  <div className="aspect-video bg-black">
                    <video 
                      src={videoPreview} 
                      controls 
                      className="w-full h-full"
                      data-testid="video-preview"
                    />
                  </div>
                )}

                <div className="p-6 space-y-4">
                  <div>
                    <label className="text-sm font-medium mb-2 block">Your Name *</label>
                    <Input
                      placeholder="Enter your name"
                      value={contributorName}
                      onChange={(e) => setContributorName(e.target.value)}
                      className="h-12 text-base"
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
                      className="h-12 text-base"
                      data-testid="input-contributor-email"
                    />
                  </div>
                </div>
              </div>

              <div className="flex gap-3">
                <Button 
                  className="flex-1 h-14 text-lg btn-accent-gradient rounded-xl shadow-lg" 
                  size="lg"
                  onClick={handleSubmit}
                  disabled={!contributorName.trim() || submitMutation.isPending}
                  data-testid="button-submit"
                >
                  {submitMutation.isPending ? (
                    <>
                      <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-white mr-2" />
                      Submitting...
                    </>
                  ) : (
                    <>
                      <Sparkles className="mr-2 h-5 w-5" />
                      Submit Video
                    </>
                  )}
                </Button>
                <Button 
                  variant="outline" 
                  size="lg"
                  className="h-14 px-4 rounded-xl bg-white/80"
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
              className="text-center"
            >
              <div className="bg-white/95 dark:bg-zinc-900/95 backdrop-blur-xl rounded-2xl p-8 shadow-2xl">
                <motion.div 
                  className="w-24 h-24 mx-auto mb-6 rounded-full bg-gradient-to-br from-green-400 to-emerald-600 flex items-center justify-center shadow-lg"
                  initial={{ scale: 0 }}
                  animate={{ scale: 1 }}
                  transition={{ type: "spring", delay: 0.2 }}
                >
                  <PartyPopper className="h-12 w-12 text-white" />
                </motion.div>
                
                <motion.div
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.4 }}
                >
                  <h2 className="text-2xl font-bold mb-2" data-testid="text-success">You're amazing!</h2>
                  <p className="text-muted-foreground mb-6">
                    Your video for {project.recipientFullName} has been submitted.
                  </p>
                </motion.div>

                <motion.div 
                  className="bg-muted/50 rounded-xl p-4 text-sm text-muted-foreground"
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.6 }}
                >
                  <Star className="w-5 h-5 mx-auto mb-2 text-yellow-500" />
                  <p>
                    The project organizer will compile all videos into a beautiful gift. 
                    Thank you for being part of this special moment!
                  </p>
                </motion.div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
