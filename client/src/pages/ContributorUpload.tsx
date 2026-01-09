import { useState, useRef, useCallback } from "react";
import { useParams } from "wouter";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useDropzone } from "react-dropzone";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
import { Video, Upload, CheckCircle, AlertCircle } from "lucide-react";
import { apiRequest } from "@/lib/queryClient";
import { buildUrl } from "@shared/routes";

type Step = "intro" | "record" | "details" | "success";

export default function ContributorUpload() {
  const { token } = useParams<{ token: string }>();
  const [step, setStep] = useState<Step>("intro");
  const [videoFile, setVideoFile] = useState<File | null>(null);
  const [videoPreview, setVideoPreview] = useState<string | null>(null);
  const [contributorName, setContributorName] = useState("");
  const [contributorEmail, setContributorEmail] = useState("");
  const [isRecording, setIsRecording] = useState(false);
  const [recordedChunks, setRecordedChunks] = useState<Blob[]>([]);
  const videoRef = useRef<HTMLVideoElement>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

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
        video: { facingMode: "user" }, 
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
      };
      
      mediaRecorder.start();
      setIsRecording(true);
    } catch (err) {
      console.error("Failed to start recording:", err);
    }
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current) {
      mediaRecorderRef.current.stop();
      setIsRecording(false);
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

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="text-center">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mx-auto"></div>
          <p className="mt-4 text-muted-foreground">Loading...</p>
        </div>
      </div>
    );
  }

  if (error || !projectData) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background p-4">
        <Card className="max-w-md w-full">
          <CardContent className="pt-6 text-center">
            <AlertCircle className="h-12 w-12 text-destructive mx-auto mb-4" />
            <h2 className="text-xl font-semibold mb-2">Project Not Found</h2>
            <p className="text-muted-foreground">This link may be invalid or expired.</p>
          </CardContent>
        </Card>
      </div>
    );
  }

  const { project, questions } = projectData;

  return (
    <div className="min-h-screen bg-background">
      <div className="max-w-lg mx-auto p-4 py-8">
        {step === "intro" && (
          <div className="space-y-6">
            <div className="text-center">
              <div className="inline-flex items-center justify-center w-16 h-16 rounded-full bg-primary/10 mb-4">
                <Video className="h-8 w-8 text-primary" />
              </div>
              <h1 className="text-2xl font-bold mb-2" data-testid="text-recipient-name">
                Record a message for {project.recipientFullName}
              </h1>
              <p className="text-muted-foreground">
                {project.occasionType}
              </p>
            </div>

            <Card>
              <CardHeader>
                <CardTitle className="text-lg">Your Prompt</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-foreground">
                  {questions?.[0]?.questionText || "Say happy birthday! Share your favorite memory with them."}
                </p>
              </CardContent>
            </Card>

            <div className="space-y-3">
              <Button 
                className="w-full" 
                size="lg"
                onClick={() => setStep("record")}
                data-testid="button-start-recording"
              >
                <Video className="mr-2 h-5 w-5" />
                Record Video
              </Button>
              <div {...getRootProps()} className="cursor-pointer">
                <input {...getInputProps()} data-testid="input-file-upload" />
                <Button 
                  variant="outline" 
                  className="w-full" 
                  size="lg"
                  type="button"
                >
                  <Upload className="mr-2 h-5 w-5" />
                  {isDragActive ? "Drop the video here" : "Upload Video"}
                </Button>
              </div>
            </div>
          </div>
        )}

        {step === "record" && (
          <div className="space-y-6">
            <div className="text-center">
              <h2 className="text-xl font-bold mb-2">Record Your Message</h2>
              <p className="text-muted-foreground text-sm">
                {questions?.[0]?.questionText || "Say happy birthday!"}
              </p>
            </div>

            <Card className="overflow-hidden">
              <div className="aspect-[9/16] bg-muted relative">
                <video 
                  ref={videoRef} 
                  autoPlay 
                  muted 
                  playsInline
                  className="w-full h-full object-cover"
                />
                {isRecording && (
                  <div className="absolute top-4 left-4 flex items-center gap-2 bg-destructive text-destructive-foreground px-3 py-1 rounded-full text-sm">
                    <span className="w-2 h-2 bg-white rounded-full animate-pulse"></span>
                    Recording
                  </div>
                )}
              </div>
            </Card>

            <div className="flex gap-3">
              {!isRecording ? (
                <Button 
                  className="flex-1" 
                  size="lg"
                  onClick={startRecording}
                  data-testid="button-start"
                >
                  Start Recording
                </Button>
              ) : (
                <Button 
                  className="flex-1" 
                  size="lg"
                  variant="destructive"
                  onClick={stopRecording}
                  data-testid="button-stop"
                >
                  Stop Recording
                </Button>
              )}
              <Button 
                variant="outline" 
                size="lg"
                onClick={() => setStep("intro")}
              >
                Cancel
              </Button>
            </div>
          </div>
        )}

        {step === "details" && (
          <div className="space-y-6">
            <div className="text-center">
              <CheckCircle className="h-12 w-12 text-green-500 mx-auto mb-4" />
              <h2 className="text-xl font-bold mb-2">Great video!</h2>
              <p className="text-muted-foreground">Just add your name to complete.</p>
            </div>

            {videoPreview && (
              <Card className="overflow-hidden">
                <video 
                  src={videoPreview} 
                  controls 
                  className="w-full aspect-video"
                  data-testid="video-preview"
                />
              </Card>
            )}

            <div className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="name">Your Name *</Label>
                <Input
                  id="name"
                  placeholder="Enter your name"
                  value={contributorName}
                  onChange={(e) => setContributorName(e.target.value)}
                  data-testid="input-contributor-name"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="email">Email (optional)</Label>
                <Input
                  id="email"
                  type="email"
                  placeholder="your@email.com"
                  value={contributorEmail}
                  onChange={(e) => setContributorEmail(e.target.value)}
                  data-testid="input-contributor-email"
                />
              </div>
            </div>

            <div className="flex gap-3">
              <Button 
                className="flex-1" 
                size="lg"
                onClick={handleSubmit}
                disabled={!contributorName.trim() || submitMutation.isPending}
                data-testid="button-submit"
              >
                {submitMutation.isPending ? "Submitting..." : "Submit Video"}
              </Button>
              <Button 
                variant="outline" 
                size="lg"
                onClick={() => {
                  setVideoFile(null);
                  setVideoPreview(null);
                  setStep("intro");
                }}
              >
                Re-record
              </Button>
            </div>
          </div>
        )}

        {step === "success" && (
          <div className="text-center space-y-6">
            <div className="inline-flex items-center justify-center w-20 h-20 rounded-full bg-green-100 dark:bg-green-900/30">
              <CheckCircle className="h-10 w-10 text-green-500" />
            </div>
            <div>
              <h2 className="text-2xl font-bold mb-2" data-testid="text-success">You're all done!</h2>
              <p className="text-muted-foreground">
                Thank you for your video message for {project.recipientFullName}.
              </p>
            </div>
            <Card>
              <CardContent className="pt-6">
                <p className="text-sm text-muted-foreground">
                  Your video has been submitted successfully. The project owner will compile all videos into a special gift.
                </p>
              </CardContent>
            </Card>
          </div>
        )}
      </div>
    </div>
  );
}
