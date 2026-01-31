import { useState, useMemo, useEffect } from "react";
import { useLocation, Link, useSearch } from "wouter";
import { useMutation } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { X, Loader2, ArrowLeft, Mail } from "lucide-react";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { motion } from "framer-motion";
import { useAuth } from "@/hooks/use-auth";

type Step = "phone" | "verify";

export default function PhoneLogin() {
  const [, setLocation] = useLocation();
  const { isAuthenticated, projects, isLoading: authLoading } = useAuth();
  const searchString = useSearch();
  const redirectUrl = useMemo(() => {
    const params = new URLSearchParams(searchString);
    return params.get("redirect") || "";
  }, [searchString]);
  const { toast } = useToast();
  const [step, setStep] = useState<Step>("phone");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");

  useEffect(() => {
    if (!authLoading && isAuthenticated) {
      if (redirectUrl) {
        setLocation(redirectUrl);
      } else if (projects.length > 1) {
        setLocation("/my-projects");
      } else if (projects.length === 1) {
        setLocation(`/p/${projects[0].id}`);
      } else {
        setLocation("/create");
      }
    }
  }, [authLoading, isAuthenticated, projects, redirectUrl, setLocation]);

  const loginMutation = useMutation({
    mutationFn: async (data: { phone: string; password: string }) => {
      const response = await apiRequest("POST", "/api/auth/login", data);
      return response.json();
    },
    onSuccess: (data) => {
      if (data.requiresVerification) {
        setStep("verify");
        toast({
          title: "Code sent",
          description: "Check your phone for the verification code",
        });
      } else {
        queryClient.invalidateQueries({ queryKey: ["/api/auth/me"] });
        if (redirectUrl) {
          setLocation(redirectUrl);
        } else if (data.firstProjectId) {
          setLocation(`/p/${data.firstProjectId}`);
        } else if (data.projectCount > 1) {
          setLocation("/my-projects");
        } else {
          setLocation("/create");
        }
      }
    },
    onError: (error: Error) => {
      toast({
        title: "Error",
        description: error.message || "Account not found. Please sign up first.",
        variant: "destructive",
      });
    },
  });

  const verifyMutation = useMutation({
    mutationFn: async (data: { phone: string; code: string }) => {
      const response = await apiRequest("POST", "/api/auth/verify", data);
      return response.json();
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["/api/auth/me"] });
      if (redirectUrl) {
        setLocation(redirectUrl);
      } else if (data.firstProjectId) {
        setLocation(`/p/${data.firstProjectId}`);
      } else if (data.projectCount > 1) {
        setLocation("/my-projects");
      } else {
        setLocation("/create");
      }
    },
    onError: (error: Error) => {
      toast({
        title: "Verification failed",
        description: error.message || "Invalid or expired code",
        variant: "destructive",
      });
    },
  });

  const handlePhoneSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!phone.trim()) {
      toast({
        title: "Required field",
        description: "Please enter your phone number",
        variant: "destructive",
      });
      return;
    }
    if (!password.trim()) {
      toast({
        title: "Required field",
        description: "Please enter your password",
        variant: "destructive",
      });
      return;
    }
    loginMutation.mutate({ phone: phone.trim(), password });
  };

  const handleVerifySubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!code.trim() || code.length !== 6) {
      toast({
        title: "Invalid code",
        description: "Please enter the 6-digit code",
        variant: "destructive",
      });
      return;
    }
    verifyMutation.mutate({ phone: phone.trim(), code: code.trim() });
  };

  return (
    <div className="min-h-screen bg-background flex flex-col">
      <header className="p-4">
        {step === "verify" ? (
          <button 
            onClick={() => setStep("phone")}
            className="p-2 hover-elevate rounded-md"
            data-testid="button-back"
          >
            <ArrowLeft className="w-6 h-6" />
          </button>
        ) : (
          <Link href="/login">
            <button 
              className="p-2 hover-elevate rounded-md"
              data-testid="button-close"
            >
              <X className="w-6 h-6" />
            </button>
          </Link>
        )}
      </header>

      <main className="flex-1 flex flex-col items-center px-6 pt-8">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="w-full max-w-md"
        >
          {step === "phone" && (
            <>
              <h1 className="text-2xl font-bold text-center mb-2" data-testid="text-title">
                Sign in with SMS
              </h1>
              <p className="text-center text-muted-foreground mb-8">
                Enter your phone number and password
              </p>

              <form onSubmit={handlePhoneSubmit} className="space-y-4">
                <div className="space-y-2">
                  <label className="text-sm font-medium" htmlFor="phone">Phone Number</label>
                  <Input
                    id="phone"
                    type="tel"
                    placeholder="+1 (555) 123-4567"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    className="h-14 text-base"
                    data-testid="input-phone"
                  />
                </div>

                <div className="space-y-2">
                  <label className="text-sm font-medium" htmlFor="password">Password</label>
                  <Input
                    id="password"
                    type="password"
                    placeholder="Enter your password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="h-14 text-base"
                    data-testid="input-password"
                  />
                </div>

                <Button
                  type="submit"
                  className="w-full h-14 text-base gold-bg hover:opacity-90 mt-4"
                  disabled={loginMutation.isPending || !phone.trim() || !password.trim()}
                  data-testid="button-submit"
                >
                  {loginMutation.isPending ? (
                    <Loader2 className="w-5 h-5 animate-spin" />
                  ) : (
                    "Send Verification Code"
                  )}
                </Button>
              </form>

              <div className="relative my-6">
                <div className="absolute inset-0 flex items-center">
                  <span className="w-full border-t" />
                </div>
                <div className="relative flex justify-center text-xs uppercase">
                  <span className="bg-background px-2 text-muted-foreground">Or</span>
                </div>
              </div>

              <Link href="/login">
                <Button
                  variant="outline"
                  className="w-full h-14 text-base"
                  data-testid="button-email-login"
                >
                  <Mail className="w-5 h-5 mr-2" />
                  Sign in with Email
                </Button>
              </Link>

              <p className="text-center text-sm text-muted-foreground mt-6">
                Don't have an account?{" "}
                <Link href="/phone-signup">
                  <span className="gold-accent hover:underline cursor-pointer">Sign up</span>
                </Link>
              </p>
            </>
          )}

          {step === "verify" && (
            <>
              <h1 className="text-2xl font-bold text-center mb-2" data-testid="text-verify-title">
                Enter verification code
              </h1>
              <p className="text-center text-muted-foreground mb-8">
                We sent a code to {phone}
              </p>

              <form onSubmit={handleVerifySubmit} className="space-y-4">
                <div className="space-y-2">
                  <label className="text-sm font-medium" htmlFor="code">6-Digit Code</label>
                  <Input
                    id="code"
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    placeholder="000000"
                    value={code}
                    onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
                    className="h-14 text-center text-2xl tracking-widest"
                    data-testid="input-code"
                  />
                </div>

                <Button
                  type="submit"
                  className="w-full h-14 text-base gold-bg hover:opacity-90 mt-4"
                  disabled={verifyMutation.isPending || code.length !== 6}
                  data-testid="button-verify"
                >
                  {verifyMutation.isPending ? (
                    <Loader2 className="w-5 h-5 animate-spin" />
                  ) : (
                    "Verify & Sign In"
                  )}
                </Button>
              </form>

              <p className="text-center text-sm text-muted-foreground mt-6">
                Didn't receive the code?{" "}
                <button
                  type="button"
                  onClick={() => loginMutation.mutate({ phone: phone.trim(), password })}
                  className="gold-accent hover:underline"
                  disabled={loginMutation.isPending}
                  data-testid="button-resend"
                >
                  {loginMutation.isPending ? "Sending..." : "Resend code"}
                </button>
              </p>
            </>
          )}
        </motion.div>
      </main>
    </div>
  );
}
