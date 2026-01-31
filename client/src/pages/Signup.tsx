import { useState, useMemo } from "react";
import { useLocation, Link, useSearch } from "wouter";
import { useMutation } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { X, Loader2, Eye, EyeOff, Mail, Smartphone } from "lucide-react";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { motion } from "framer-motion";

export default function Signup() {
  const [, setLocation] = useLocation();
  const searchString = useSearch();
  const redirectUrl = useMemo(() => {
    const params = new URLSearchParams(searchString);
    return params.get("redirect") || "";
  }, [searchString]);
  const { toast } = useToast();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [verificationSent, setVerificationSent] = useState(false);

  const signupMutation = useMutation({
    mutationFn: async (data: { name: string; email: string; password: string }) => {
      const response = await apiRequest("POST", "/api/auth/email-signup", data);
      return response.json();
    },
    onSuccess: (data) => {
      if (data.requiresEmailVerification) {
        setVerificationSent(true);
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
        description: error.message || "Something went wrong",
        variant: "destructive",
      });
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      toast({
        title: "Required field",
        description: "Please enter your name",
        variant: "destructive",
      });
      return;
    }
    if (!email.trim()) {
      toast({
        title: "Required field",
        description: "Please enter your email address",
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
      email: email.trim().toLowerCase(),
      password
    });
  };

  // Show verification sent screen
  if (verificationSent) {
    return (
      <div className="min-h-screen bg-background flex flex-col">
        <header className="p-4">
          <Link href="/">
            <button 
              className="p-2 hover-elevate rounded-md"
              data-testid="button-close"
            >
              <X className="w-6 h-6" />
            </button>
          </Link>
        </header>

        <main className="flex-1 flex flex-col items-center justify-center px-6">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="w-full max-w-md text-center"
          >
            <div className="w-20 h-20 bg-[#C9A36A]/20 rounded-full flex items-center justify-center mx-auto mb-6">
              <Mail className="w-10 h-10 text-[#C9A36A]" />
            </div>
            
            <h1 className="text-2xl font-bold mb-3" data-testid="text-verification-title">
              Check your email
            </h1>
            <p className="text-muted-foreground mb-2">
              We sent a verification link to
            </p>
            <p className="font-medium text-lg mb-6" data-testid="text-email-address">
              {email}
            </p>
            <p className="text-muted-foreground text-sm mb-8">
              Click the link in your email to verify your account and start creating your video gift.
            </p>
            
            <div className="space-y-4">
              <p className="text-sm text-muted-foreground">
                Didn't receive the email? Check your spam folder or{" "}
                <button
                  type="button"
                  onClick={() => setVerificationSent(false)}
                  className="gold-accent hover:underline"
                  data-testid="button-try-again"
                >
                  try again
                </button>
              </p>
            </div>
          </motion.div>
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background flex flex-col">
      <header className="p-4">
        <Link href="/">
          <button 
            className="p-2 hover-elevate rounded-md"
            data-testid="button-close"
          >
            <X className="w-6 h-6" />
          </button>
        </Link>
      </header>

      <main className="flex-1 flex flex-col items-center px-6 pt-8">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="w-full max-w-md"
        >
          <h1 className="text-2xl font-bold text-center mb-3" data-testid="text-title">
            Sign up to save your event
          </h1>
          <p className="text-muted-foreground text-center mb-8 text-sm">
            Create an account to manage your video gift projects
          </p>

          <form onSubmit={handleSubmit} className="space-y-6">
            <div className="space-y-2">
              <label className="text-sm font-medium">
                Name <span className="text-destructive">*</span>
              </label>
              <Input
                type="text"
                placeholder="Your name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="h-14 text-base bg-muted/50 border-border/50"
                data-testid="input-name"
              />
            </div>

            <div className="space-y-2">
              <label className="text-sm font-medium">
                Email <span className="text-destructive">*</span>
              </label>
              <Input
                type="email"
                placeholder="you@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="h-14 text-base bg-muted/50 border-border/50"
                data-testid="input-email"
              />
            </div>

            <div className="space-y-2">
              <label className="text-sm font-medium">
                Password <span className="text-destructive">*</span>
              </label>
              <div className="relative">
                <Input
                  type={showPassword ? "text" : "password"}
                  placeholder="Create a password (min 6 characters)"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="h-14 text-base bg-muted/50 border-border/50 pr-12"
                  data-testid="input-password"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                  data-testid="button-toggle-password-visibility"
                >
                  {showPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                </button>
              </div>
            </div>

            <Button
              type="submit"
              className="w-full h-14 text-base gold-bg hover:opacity-90 mt-8"
              disabled={signupMutation.isPending || !name.trim() || !email.trim() || password.length < 6}
              data-testid="button-submit"
            >
              {signupMutation.isPending ? (
                <Loader2 className="w-5 h-5 animate-spin" />
              ) : (
                "Create Account"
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

          <Link href="/phone-signup">
            <Button
              variant="outline"
              className="w-full h-14 text-base"
              data-testid="button-sms-signup"
            >
              <Smartphone className="w-5 h-5 mr-2" />
              Sign up with SMS
            </Button>
          </Link>

          <p className="text-center text-sm text-muted-foreground mt-6">
            Already have an account?{" "}
            <Link href="/login">
              <span className="gold-accent hover:underline cursor-pointer">Log in</span>
            </Link>
          </p>
        </motion.div>
      </main>
    </div>
  );
}
