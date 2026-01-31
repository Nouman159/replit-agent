import { useState } from "react";
import { useLocation, Link } from "wouter";
import { useMutation } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { X, Loader2, ArrowLeft, Eye, EyeOff, Mail } from "lucide-react";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { motion } from "framer-motion";

type Step = "form" | "verify";

export default function PhoneSignup() {
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const [step, setStep] = useState<Step>("form");
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [code, setCode] = useState("");

  const signupMutation = useMutation({
    mutationFn: async (data: { name: string; phone: string; password: string }) => {
      const response = await apiRequest("POST", "/api/auth/signup", data);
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
        setLocation("/create");
      }
    },
    onError: (error: Error) => {
      toast({
        title: "Error",
        description: error.message || "Something went wrong",
        variant: "destructive",
      });
    },
  });

  const verifyMutation = useMutation({
    mutationFn: async (data: { phone: string; code: string; name: string }) => {
      const response = await apiRequest("POST", "/api/auth/verify", data);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/auth/me"] });
      toast({
        title: "Welcome!",
        description: "Your account is ready.",
      });
      setLocation("/create");
    },
    onError: (error: Error) => {
      toast({
        title: "Verification failed",
        description: error.message || "Invalid or expired code",
        variant: "destructive",
      });
    },
  });

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      toast({
        title: "Required field",
        description: "Please enter your name",
        variant: "destructive",
      });
      return;
    }
    if (!phone.trim()) {
      toast({
        title: "Required field",
        description: "Please enter your phone number",
        variant: "destructive",
      });
      return;
    }
    if (password.length < 6) {
      toast({
        title: "Password too short",
        description: "Password must be at least 6 characters",
        variant: "destructive",
      });
      return;
    }
    signupMutation.mutate({ 
      name: name.trim(), 
      phone: phone.trim(),
      password
    });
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
    verifyMutation.mutate({ phone: phone.trim(), code: code.trim(), name: name.trim() });
  };

  return (
    <div className="min-h-screen bg-background flex flex-col">
      <header className="p-4">
        {step === "verify" ? (
          <button 
            onClick={() => setStep("form")}
            className="p-2 hover-elevate rounded-md"
            data-testid="button-back"
          >
            <ArrowLeft className="w-6 h-6" />
          </button>
        ) : (
          <Link href="/signup">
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
          {step === "form" && (
            <>
              <h1 className="text-2xl font-bold text-center mb-2" data-testid="text-title">
                Sign up with SMS
              </h1>
              <p className="text-center text-muted-foreground mb-8">
                Create your account with phone verification
              </p>

              <form onSubmit={handleFormSubmit} className="space-y-4">
                <div className="space-y-2">
                  <label className="text-sm font-medium" htmlFor="name">Your Name</label>
                  <Input
                    id="name"
                    type="text"
                    placeholder="Enter your name"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="h-14 text-base"
                    data-testid="input-name"
                  />
                </div>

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
                  <div className="relative">
                    <Input
                      id="password"
                      type={showPassword ? "text" : "password"}
                      placeholder="Create a password (min 6 characters)"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      className="h-14 text-base pr-12"
                      data-testid="input-password"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                      data-testid="button-toggle-password"
                    >
                      {showPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                    </button>
                  </div>
                </div>

                <Button
                  type="submit"
                  className="w-full h-14 text-base gold-bg hover:opacity-90 mt-4"
                  disabled={signupMutation.isPending || !name.trim() || !phone.trim() || password.length < 6}
                  data-testid="button-submit"
                >
                  {signupMutation.isPending ? (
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

              <Link href="/signup">
                <Button
                  variant="outline"
                  className="w-full h-14 text-base"
                  data-testid="button-email-signup"
                >
                  <Mail className="w-5 h-5 mr-2" />
                  Sign up with Email
                </Button>
              </Link>

              <p className="text-center text-sm text-muted-foreground mt-6">
                Already have an account?{" "}
                <Link href="/phone-login">
                  <span className="gold-accent hover:underline cursor-pointer">Log in</span>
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
                    "Verify & Create Account"
                  )}
                </Button>
              </form>

              <p className="text-center text-sm text-muted-foreground mt-6">
                Didn't receive the code?{" "}
                <button
                  type="button"
                  onClick={() => signupMutation.mutate({ name: name.trim(), phone: phone.trim(), password })}
                  className="gold-accent hover:underline"
                  disabled={signupMutation.isPending}
                  data-testid="button-resend"
                >
                  {signupMutation.isPending ? "Sending..." : "Resend code"}
                </button>
              </p>
            </>
          )}
        </motion.div>
      </main>
    </div>
  );
}
