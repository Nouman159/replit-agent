import { useEffect, useState } from "react";
import { useLocation, useSearch, Link } from "wouter";
import { Loader2, CheckCircle, XCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { queryClient } from "@/lib/queryClient";
import { motion } from "framer-motion";

type VerificationStatus = "verifying" | "success" | "error";

export default function VerifyEmail() {
  const [, setLocation] = useLocation();
  const searchString = useSearch();
  const [status, setStatus] = useState<VerificationStatus>("verifying");
  const [errorMessage, setErrorMessage] = useState("");

  useEffect(() => {
    const params = new URLSearchParams(searchString);
    const token = params.get("token");

    if (!token) {
      setStatus("error");
      setErrorMessage("Invalid verification link");
      return;
    }

    const verifyEmail = async () => {
      try {
        const response = await fetch(`/api/auth/verify-email?token=${token}`);
        const data = await response.json();

        if (response.ok && data.success) {
          setStatus("success");
          queryClient.invalidateQueries({ queryKey: ["/api/auth/me"] });
          // Use dynamic redirect from server (project page if claimed, otherwise /create)
          const redirectTo = data.redirectTo || "/create";
          setTimeout(() => {
            setLocation(redirectTo);
          }, 2000);
        } else {
          setStatus("error");
          setErrorMessage(data.message || "Failed to verify email");
        }
      } catch {
        setStatus("error");
        setErrorMessage("Something went wrong. Please try again.");
      }
    };

    verifyEmail();
  }, [searchString, setLocation]);

  return (
    <div className="min-h-screen bg-background flex flex-col items-center justify-center px-6">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="w-full max-w-md text-center"
      >
        {status === "verifying" && (
          <>
            <div className="w-20 h-20 bg-muted rounded-full flex items-center justify-center mx-auto mb-6">
              <Loader2 className="w-10 h-10 text-[#C9A36A] animate-spin" />
            </div>
            <h1 className="text-2xl font-bold mb-3" data-testid="text-verifying">
              Verifying your email...
            </h1>
            <p className="text-muted-foreground">
              Please wait while we verify your email address.
            </p>
          </>
        )}

        {status === "success" && (
          <>
            <div className="w-20 h-20 bg-green-100 dark:bg-green-900/30 rounded-full flex items-center justify-center mx-auto mb-6">
              <CheckCircle className="w-10 h-10 text-green-600 dark:text-green-400" />
            </div>
            <h1 className="text-2xl font-bold mb-3" data-testid="text-success">
              Email verified!
            </h1>
            <p className="text-muted-foreground mb-6">
              Your account is ready. Redirecting you to create your first video gift...
            </p>
            <div className="flex items-center justify-center gap-2 text-sm text-muted-foreground">
              <Loader2 className="w-4 h-4 animate-spin" />
              Redirecting...
            </div>
          </>
        )}

        {status === "error" && (
          <>
            <div className="w-20 h-20 bg-red-100 dark:bg-red-900/30 rounded-full flex items-center justify-center mx-auto mb-6">
              <XCircle className="w-10 h-10 text-red-600 dark:text-red-400" />
            </div>
            <h1 className="text-2xl font-bold mb-3" data-testid="text-error">
              Verification failed
            </h1>
            <p className="text-muted-foreground mb-6">
              {errorMessage}
            </p>
            <div className="space-y-3">
              <Link href="/signup">
                <Button className="w-full gold-bg" data-testid="button-try-again">
                  Sign up again
                </Button>
              </Link>
              <Link href="/login">
                <Button variant="outline" className="w-full" data-testid="button-login">
                  Log in instead
                </Button>
              </Link>
            </div>
          </>
        )}
      </motion.div>
    </div>
  );
}
