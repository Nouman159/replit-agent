import { useState, useRef, useCallback, useMemo } from "react";
import { useParams, Link, useSearch } from "wouter";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useDropzone } from "react-dropzone";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { 
  Video, Upload, CheckCircle, AlertCircle, Play, Square, 
  RotateCcw, Heart, Camera, ChevronRight, Star, Sparkles, Quote, Users, Check, Clock, ChevronDown
} from "lucide-react";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { buildUrl } from "@shared/routes";
import { useToast } from "@/hooks/use-toast";
import { motion, AnimatePresence } from "framer-motion";

type Step = "intro" | "record" | "details" | "success";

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
  const [contributorName, setContributorName] = useState("");
  const [contributorEmail, setContributorEmail] = useState("");
  const [isRecording, setIsRecording] = useState(false);
  const [recordingTime, setRecordingTime] = useState(0);
  const [selectedPromptIndex, setSelectedPromptIndex] = useState(0);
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
    mutationFn: async (data: { contributorName: string; contributorEmail?: string; videoPath: string; videoUrl?: string; durationSeconds?: number; memberToken?: string }) => {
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
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              className="space-y-4"
            >
              <div className="text-center mb-4">
                <p className="text-sm text-muted-foreground italic">"{currentPrompt}"</p>
              </div>
              
              <div className="bg-card rounded-xl border border-border overflow-hidden">
                <div className="aspect-[9/16] sm:aspect-video bg-black relative">
                  <video 
                    ref={videoRef} 
                    autoPlay 
                    muted 
                    playsInline
                    className="w-full h-full object-cover"
                    style={{ transform: "scaleX(-1)" }}
                  />
                  
                  {isRecording && (
                    <div className="absolute top-4 left-1/2 -translate-x-1/2 flex items-center gap-2 bg-red-500 text-white px-4 py-2 rounded-full text-sm font-medium">
                      <span className="w-2 h-2 bg-white rounded-full animate-pulse"></span>
                      REC {formatTime(recordingTime)}
                    </div>
                  )}
                  
                  {!isRecording && !streamRef.current && (
                    <div className="absolute inset-0 flex items-center justify-center bg-black/50">
                      <div className="text-center text-white">
                        <Camera className="w-12 h-12 mx-auto mb-2 opacity-50" />
                        <p className="text-sm opacity-70">Camera preview</p>
                      </div>
                    </div>
                  )}
                </div>

                <div className="p-4 flex items-center justify-center gap-4 bg-muted/30">
                  {!isRecording ? (
                    <Button 
                      size="lg"
                      className="h-16 w-16 rounded-full bg-red-500 hover:bg-red-600"
                      onClick={startRecording}
                      data-testid="button-start"
                    >
                      <div className="w-6 h-6 rounded-full bg-white" />
                    </Button>
                  ) : (
                    <Button 
                      size="lg"
                      className="h-16 w-16 rounded-full bg-red-500 hover:bg-red-600"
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
              className="space-y-6"
            >
              <div className="text-center">
                <div className="w-14 h-14 mx-auto mb-3 rounded-full bg-green-100 dark:bg-green-900/30 flex items-center justify-center">
                  <CheckCircle className="h-7 w-7 text-green-500" />
                </div>
                <h2 className="text-xl font-bold">Looking great!</h2>
                <p className="text-sm text-muted-foreground">Add your name to finish</p>
              </div>

              {videoPreview && (
                <div className="bg-card rounded-xl border border-border overflow-hidden">
                  <video 
                    src={videoPreview} 
                    controls 
                    className="w-full aspect-video"
                    data-testid="video-preview"
                  />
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
