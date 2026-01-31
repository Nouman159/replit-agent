import { useState } from "react";
import { useLocation, Link } from "wouter";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ArrowLeft, Loader2, Mail, Phone, CheckCircle, User } from "lucide-react";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { motion } from "framer-motion";

type UserData = {
  id: string;
  fullName: string;
  email?: string;
  phone?: string;
};

export default function AccountSettings() {
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const [email, setEmail] = useState("");
  const [verificationCode, setVerificationCode] = useState("");
  const [showVerification, setShowVerification] = useState(false);
  const [pendingEmail, setPendingEmail] = useState("");

  const { data: user, isLoading } = useQuery<UserData>({
    queryKey: ["/api/auth/me"],
  });

  const addEmailMutation = useMutation({
    mutationFn: async (data: { email: string }) => {
      const response = await apiRequest("POST", "/api/auth/add-email", data);
      return response.json();
    },
    onSuccess: (data) => {
      if (data.requiresVerification) {
        setPendingEmail(email);
        setShowVerification(true);
        toast({
          title: "Check your email",
          description: "We sent a verification code to your email",
        });
      } else {
        queryClient.invalidateQueries({ queryKey: ["/api/auth/me"] });
        toast({
          title: "Email added",
          description: "Your email has been added to your account",
        });
        setEmail("");
      }
    },
    onError: (error: Error) => {
      toast({
        title: "Error",
        description: error.message || "Failed to add email",
        variant: "destructive",
      });
    },
  });

  const verifyEmailMutation = useMutation({
    mutationFn: async (data: { email: string; code: string }) => {
      const response = await apiRequest("POST", "/api/auth/verify-add-email", data);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/auth/me"] });
      toast({
        title: "Email verified",
        description: "Your email has been added to your account",
      });
      setEmail("");
      setVerificationCode("");
      setShowVerification(false);
      setPendingEmail("");
    },
    onError: (error: Error) => {
      toast({
        title: "Verification failed",
        description: error.message || "Invalid or expired code",
        variant: "destructive",
      });
    },
  });

  const handleAddEmail = (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !email.includes("@")) {
      toast({
        title: "Invalid email",
        description: "Please enter a valid email address",
        variant: "destructive",
      });
      return;
    }
    addEmailMutation.mutate({ email: email.trim().toLowerCase() });
  };

  const handleVerifyEmail = (e: React.FormEvent) => {
    e.preventDefault();
    if (!verificationCode.trim() || verificationCode.length !== 6) {
      toast({
        title: "Invalid code",
        description: "Please enter the 6-digit verification code",
        variant: "destructive",
      });
      return;
    }
    verifyEmailMutation.mutate({ 
      email: pendingEmail, 
      code: verificationCode.trim() 
    });
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-[#C9A36A]" />
      </div>
    );
  }

  if (!user) {
    setLocation("/login");
    return null;
  }

  const hasRealEmail = user.email && !user.email.endsWith("@phone.local");

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b">
        <div className="container mx-auto px-4 py-4 flex items-center gap-4">
          <Link href="/my-projects">
            <button 
              className="p-2 hover-elevate rounded-md"
              data-testid="button-back"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
          </Link>
          <h1 className="text-xl font-semibold">Account Settings</h1>
        </div>
      </header>

      <main className="container mx-auto px-4 py-8 max-w-2xl">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="space-y-6"
        >
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <User className="w-5 h-5" />
                Profile Information
              </CardTitle>
              <CardDescription>Your account details</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-center gap-3 p-3 bg-muted/50 rounded-lg">
                <User className="w-5 h-5 text-muted-foreground" />
                <div>
                  <p className="text-sm text-muted-foreground">Name</p>
                  <p className="font-medium" data-testid="text-name">{user.fullName}</p>
                </div>
              </div>
              
              {user.phone && (
                <div className="flex items-center gap-3 p-3 bg-muted/50 rounded-lg">
                  <Phone className="w-5 h-5 text-muted-foreground" />
                  <div>
                    <p className="text-sm text-muted-foreground">Phone</p>
                    <p className="font-medium" data-testid="text-phone">{user.phone}</p>
                  </div>
                </div>
              )}

              {hasRealEmail ? (
                <div className="flex items-center gap-3 p-3 bg-muted/50 rounded-lg">
                  <Mail className="w-5 h-5 text-muted-foreground" />
                  <div className="flex-1">
                    <p className="text-sm text-muted-foreground">Email</p>
                    <p className="font-medium" data-testid="text-email">{user.email}</p>
                  </div>
                  <CheckCircle className="w-5 h-5 text-green-500" />
                </div>
              ) : (
                <Card className="border-dashed">
                  <CardHeader className="pb-3">
                    <CardTitle className="text-base flex items-center gap-2">
                      <Mail className="w-5 h-5" />
                      Add Email Address
                    </CardTitle>
                    <CardDescription>
                      Add an email to receive notifications and recover your account
                    </CardDescription>
                  </CardHeader>
                  <CardContent>
                    {!showVerification ? (
                      <form onSubmit={handleAddEmail} className="space-y-4">
                        <Input
                          type="email"
                          placeholder="Enter your email address"
                          value={email}
                          onChange={(e) => setEmail(e.target.value)}
                          className="h-12"
                          data-testid="input-email"
                        />
                        <Button
                          type="submit"
                          className="w-full gold-bg"
                          disabled={addEmailMutation.isPending || !email.trim()}
                          data-testid="button-add-email"
                        >
                          {addEmailMutation.isPending ? (
                            <Loader2 className="w-4 h-4 animate-spin" />
                          ) : (
                            "Add Email"
                          )}
                        </Button>
                      </form>
                    ) : (
                      <form onSubmit={handleVerifyEmail} className="space-y-4">
                        <p className="text-sm text-muted-foreground mb-2">
                          We sent a verification code to <strong>{pendingEmail}</strong>
                        </p>
                        <Input
                          type="text"
                          inputMode="numeric"
                          maxLength={6}
                          placeholder="Enter 6-digit code"
                          value={verificationCode}
                          onChange={(e) => setVerificationCode(e.target.value.replace(/\D/g, ""))}
                          className="h-12 text-center text-lg tracking-widest"
                          data-testid="input-code"
                        />
                        <div className="flex gap-2">
                          <Button
                            type="button"
                            variant="outline"
                            className="flex-1"
                            onClick={() => {
                              setShowVerification(false);
                              setVerificationCode("");
                            }}
                            data-testid="button-cancel"
                          >
                            Cancel
                          </Button>
                          <Button
                            type="submit"
                            className="flex-1 gold-bg"
                            disabled={verifyEmailMutation.isPending || verificationCode.length !== 6}
                            data-testid="button-verify"
                          >
                            {verifyEmailMutation.isPending ? (
                              <Loader2 className="w-4 h-4 animate-spin" />
                            ) : (
                              "Verify"
                            )}
                          </Button>
                        </div>
                        <button
                          type="button"
                          onClick={() => addEmailMutation.mutate({ email: pendingEmail })}
                          className="text-sm text-muted-foreground hover:text-foreground w-full text-center"
                          disabled={addEmailMutation.isPending}
                          data-testid="button-resend"
                        >
                          {addEmailMutation.isPending ? "Sending..." : "Resend code"}
                        </button>
                      </form>
                    )}
                  </CardContent>
                </Card>
              )}
            </CardContent>
          </Card>
        </motion.div>
      </main>
    </div>
  );
}
