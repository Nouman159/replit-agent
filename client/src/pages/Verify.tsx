import { useState, useEffect, useRef } from "react";
import { useLocation, useSearch, Link } from "wouter";
import { useMutation } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ArrowLeft, Loader2 } from "lucide-react";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { motion } from "framer-motion";

export default function Verify() {
  const [, setLocation] = useLocation();
  const searchString = useSearch();
  const params = new URLSearchParams(searchString);
  const phone = params.get("phone") || "";
  const name = params.get("name") || "";
  const redirectUrl = params.get("redirect") || "";
  const { toast } = useToast();
  
  const [code, setCode] = useState(["", "", "", "", "", ""]);
  const inputRefs = useRef<(HTMLInputElement | null)[]>([]);
  const [resendTimer, setResendTimer] = useState(30);

  useEffect(() => {
    if (resendTimer > 0) {
      const timer = setTimeout(() => setResendTimer(resendTimer - 1), 1000);
      return () => clearTimeout(timer);
    }
  }, [resendTimer]);

  const verifyMutation = useMutation({
    mutationFn: async (data: { phone: string; code: string; name: string }) => {
      return apiRequest("POST", "/api/auth/verify", data);
    },
    onSuccess: async (response) => {
      const data = await response.json();
      // Await cache invalidation before redirecting to ensure auth state is fresh
      await queryClient.invalidateQueries({ queryKey: ["/api/auth/me"] });
      toast({
        title: "Welcome!",
        description: "You're now signed in.",
      });
      // Redirect to the original page, my-projects page if multiple, or specific project
      if (redirectUrl) {
        setLocation(redirectUrl);
      } else if (data.projectCount > 1) {
        // User has multiple projects, let them choose
        setLocation("/my-projects");
      } else if (data.firstProjectId) {
        setLocation(`/p/${data.firstProjectId}`);
      } else {
        setLocation("/create");
      }
    },
    onError: (error: Error) => {
      toast({
        title: "Invalid code",
        description: error.message || "Please check your code and try again",
        variant: "destructive",
      });
      setCode(["", "", "", "", "", ""]);
      inputRefs.current[0]?.focus();
    },
  });

  const resendMutation = useMutation({
    mutationFn: async () => {
      return apiRequest("POST", "/api/auth/resend", { phone });
    },
    onSuccess: () => {
      setResendTimer(30);
      toast({
        title: "Code sent",
        description: "A new verification code has been sent to your phone.",
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Error",
        description: error.message || "Failed to resend code",
        variant: "destructive",
      });
    },
  });

  const handleInputChange = (index: number, value: string) => {
    if (value.length > 1) {
      // Handle paste
      const digits = value.replace(/\D/g, "").slice(0, 6);
      const newCode = [...code];
      digits.split("").forEach((d, i) => {
        if (index + i < 6) newCode[index + i] = d;
      });
      setCode(newCode);
      const nextIndex = Math.min(index + digits.length, 5);
      inputRefs.current[nextIndex]?.focus();
      
      if (newCode.every(c => c)) {
        verifyMutation.mutate({ phone, code: newCode.join(""), name });
      }
      return;
    }

    const digit = value.replace(/\D/g, "");
    const newCode = [...code];
    newCode[index] = digit;
    setCode(newCode);

    if (digit && index < 5) {
      inputRefs.current[index + 1]?.focus();
    }

    if (newCode.every(c => c)) {
      verifyMutation.mutate({ phone, code: newCode.join(""), name });
    }
  };

  const handleKeyDown = (index: number, e: React.KeyboardEvent) => {
    if (e.key === "Backspace" && !code[index] && index > 0) {
      inputRefs.current[index - 1]?.focus();
    }
  };

  const maskedPhone = phone ? `***-***-${phone.slice(-4)}` : "";

  return (
    <div className="min-h-screen bg-background flex flex-col">
      <header className="p-4">
        <button 
          onClick={() => setLocation("/signup")}
          className="p-2 hover-elevate rounded-md"
          data-testid="button-back"
        >
          <ArrowLeft className="w-6 h-6" />
        </button>
      </header>

      <main className="flex-1 flex flex-col items-center px-6 pt-8">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="w-full max-w-md"
        >
          <h1 className="text-2xl font-bold text-center mb-3" data-testid="text-title">
            Enter verification code
          </h1>
          <p className="text-muted-foreground text-center mb-8 text-sm">
            We sent a 6-digit code to {maskedPhone}
          </p>

          <div className="flex justify-center gap-2 mb-8">
            {code.map((digit, index) => (
              <Input
                key={index}
                ref={(el) => (inputRefs.current[index] = el)}
                type="text"
                inputMode="numeric"
                maxLength={6}
                value={digit}
                onChange={(e) => handleInputChange(index, e.target.value)}
                onKeyDown={(e) => handleKeyDown(index, e)}
                className="w-12 h-14 text-center text-xl font-semibold bg-muted/50 border-border/50"
                disabled={verifyMutation.isPending}
                data-testid={`input-code-${index}`}
              />
            ))}
          </div>

          {verifyMutation.isPending && (
            <div className="flex justify-center mb-6">
              <Loader2 className="w-6 h-6 animate-spin gold-accent" />
            </div>
          )}

          <div className="text-center">
            <p className="text-sm text-muted-foreground mb-2">
              Didn't receive a code?
            </p>
            <Button
              variant="ghost"
              onClick={() => resendMutation.mutate()}
              disabled={resendTimer > 0 || resendMutation.isPending}
              className="gold-accent"
              data-testid="button-resend"
            >
              {resendTimer > 0 ? `Resend in ${resendTimer}s` : "Resend code"}
            </Button>
          </div>
        </motion.div>
      </main>
    </div>
  );
}
